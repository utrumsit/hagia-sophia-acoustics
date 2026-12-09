/**
 * Zero-dependency Standard MIDI File reader and organ score builder.
 *
 * Three layers:
 *   readMidiFile(bytes)              -> MidiData: every note of every track with exact ticks,
 *                                       the merged tempo map, time signatures and bar arithmetic.
 *   buildOrganScore(midiData, opts)  -> score { id, title, composer, duration, events } for the
 *                                       organ: track/channel -> manual mapping, transposition,
 *                                       tempo scaling and overrides, fermata holds, articulation,
 *                                       folding into each division's compass, one held key per
 *                                       (manual, pitch), registration timeline in bars.
 *   parseMidiFile(arrayBuffer, name) -> the same, with heuristic defaults, for drag-and-drop import.
 *
 * Handles formats 0, 1 and 2, PPQ and SMPTE time division, running status (cancelled by
 * meta and sysex events), tempo changes in any track, note-on with velocity 0 as note-off,
 * overlapping notes of the same pitch, sustain pedal (CC 64), truncated or padded chunks
 * and unterminated notes. GM percussion (channel 10) is ignored.
 */

/** Playable compass of each division (inclusive MIDI numbers), as built in the console and HUD. */
export const ORGAN_COMPASS = Object.freeze({
  great: Object.freeze([36, 96]),
  swell: Object.freeze([36, 96]),
  pedal: Object.freeze([24, 55]),
});

const MANUALS = ['great', 'swell', 'pedal'];
const DEFAULT_US_PER_QUARTER = 500000; // 120 BPM, the SMF default
// Same-time ordering: releases first, then registration, then new notes (as in src/scores/*.js).
const EVENT_ORDER = { off: 0, preset: 1, stops: 2, swell: 3, on: 4 };

// ---------------------------------------------------------------------------
// Layer 1: reading
// ---------------------------------------------------------------------------

function toBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  throw new Error('MIDI data must be an ArrayBuffer or a byte array');
}

function ascii(bytes, start, len) {
  let s = '';
  for (let i = start; i < start + len && i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

function decodeText(bytes) {
  // Track names are usually ASCII or Latin-1; accept UTF-8 when it decodes cleanly and
  // UTF-16 when the text starts with a byte-order mark (LilyPond writes non-ASCII names so).
  if (bytes.length >= 2 && ((bytes[0] === 0xfe && bytes[1] === 0xff) || (bytes[0] === 0xff && bytes[1] === 0xfe))) {
    try {
      return new TextDecoder(bytes[0] === 0xfe ? 'utf-16be' : 'utf-16le').decode(bytes.subarray(2)).replace(/\0/g, '').trim();
    } catch {
      // fall through
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).trim();
  } catch {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return s.trim();
  }
}

/**
 * Parse a Standard MIDI File.
 * @param {ArrayBuffer|Uint8Array} input
 * @returns {MidiData}
 */
export function readMidiFile(input) {
  const bytes = toBytes(input);
  if (bytes.length < 14 || ascii(bytes, 0, 4) !== 'MThd') {
    throw new Error('Not a Standard MIDI File (no MThd header)');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const hdrLen = view.getUint32(4);
  const format = view.getUint16(8);
  const declaredTracks = view.getUint16(10);
  const division = view.getUint16(12);
  let ticksPerQuarter = null;
  let smpteSecPerTick = null;
  if (division & 0x8000) {
    const fps = 256 - (division >> 8); // two's complement: -24, -25, -29 (29.97), -30
    const ticksPerFrame = division & 0xff;
    const realFps = fps === 29 ? 29.97 : fps;
    if (!ticksPerFrame || !realFps) throw new Error('Invalid SMPTE time division');
    smpteSecPerTick = 1 / (realFps * ticksPerFrame);
  } else {
    ticksPerQuarter = division;
    if (!ticksPerQuarter) throw new Error('Invalid MIDI time division (0 ticks per quarter note)');
  }

  const tracks = [];
  const tempos = [];
  const timeSignatures = [];
  const sustain = new Map(); // channel -> [{ tick, down }]
  let endTick = 0;
  let offset = 8 + hdrLen;
  let chunkIndex = 0;

  while (offset + 8 <= bytes.length && tracks.length < Math.max(declaredTracks, 1) + 64) {
    const id = ascii(bytes, offset, 4);
    const len = view.getUint32(offset + 4);
    const start = offset + 8;
    const end = Math.min(bytes.length, start + len);
    offset = start + len;
    if (id !== 'MTrk') continue;
    const track = readTrack(bytes, start, end, chunkIndex++, tempos, timeSignatures, sustain);
    tracks.push(track);
    endTick = Math.max(endTick, track.endTick);
  }
  if (!tracks.length) throw new Error('MIDI file contains no tracks');

  applySustain(tracks, sustain);

  // Tempo map: sorted by tick; at equal ticks the last event read wins.
  tempos.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const tempoMap = [];
  for (const t of tempos) {
    if (tempoMap.length && tempoMap[tempoMap.length - 1].tick === t.tick) tempoMap[tempoMap.length - 1] = { tick: t.tick, usPerQuarter: t.usPerQuarter };
    else tempoMap.push({ tick: t.tick, usPerQuarter: t.usPerQuarter });
  }
  if (!tempoMap.length || tempoMap[0].tick > 0) tempoMap.unshift({ tick: 0, usPerQuarter: DEFAULT_US_PER_QUARTER });

  timeSignatures.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const meters = [];
  for (const ts of timeSignatures) {
    const m = { tick: ts.tick, num: ts.num, den: ts.den };
    if (meters.length && meters[meters.length - 1].tick === ts.tick) meters[meters.length - 1] = m;
    else meters.push(m);
  }
  if (!meters.length || meters[0].tick > 0) meters.unshift({ tick: 0, num: 4, den: 4 });

  return finishMidiData({
    format,
    ticksPerQuarter,
    smpteSecPerTick,
    tracks,
    tempoMap,
    meters,
    endTick,
  });
}

/**
 * Attach the time and bar helpers (tickToSec, barToTick, tickToBar) to a MidiData object.
 * Used by readMidiFile and by src/scores/notation.js for transcribed scores.
 */
export function finishMidiData(data) {
  data.tickToSec = makeTickToSec(data.tempoMap, data.ticksPerQuarter, data.smpteSecPerTick || null);
  data.barToTick = (bar, beat = 1) => barToTick(data, bar, beat);
  data.tickToBar = (tick) => tickToBar(data, tick);
  return data;
}

function readVarLen(bytes, state, end) {
  let val = 0;
  for (let i = 0; i < 4 && state.pos < end; i++) {
    const b = bytes[state.pos++];
    val = (val << 7) | (b & 0x7f);
    if (!(b & 0x80)) return val;
  }
  return val;
}

function readTrack(bytes, start, end, index, tempos, timeSignatures, sustain) {
  const state = { pos: start };
  const notes = [];
  const open = new Map(); // `${ch}:${midi}` -> [{ tick, vel }]
  const channels = new Set();
  let name = '';
  let instrument = '';
  let tick = 0;
  let running = 0;
  let order = 0;

  while (state.pos < end) {
    tick += readVarLen(bytes, state, end);
    if (state.pos >= end) break;
    let status = bytes[state.pos];
    if (status & 0x80) {
      state.pos++;
    } else if (running) {
      status = running;
    } else {
      state.pos++; // stray data byte without running status: skip it
      continue;
    }

    if (status === 0xff) {
      running = 0;
      const type = bytes[state.pos++];
      const len = readVarLen(bytes, state, end);
      const d = state.pos;
      state.pos = Math.min(end, d + len);
      if (type === 0x2f) break; // end of track
      if (type === 0x03 && !name) name = decodeText(bytes.subarray(d, d + len));
      else if (type === 0x04 && !instrument) instrument = decodeText(bytes.subarray(d, d + len));
      else if (type === 0x51 && len >= 3) {
        const us = (bytes[d] << 16) | (bytes[d + 1] << 8) | bytes[d + 2];
        if (us > 0) tempos.push({ tick, usPerQuarter: us, order: index * 1e6 + order++ });
      } else if (type === 0x58 && len >= 2) {
        timeSignatures.push({ tick, num: bytes[d], den: 2 ** bytes[d + 1], order: index * 1e6 + order++ });
      }
      continue;
    }
    if (status === 0xf0 || status === 0xf7) {
      running = 0;
      const len = readVarLen(bytes, state, end);
      state.pos = Math.min(end, state.pos + len);
      continue;
    }
    if (status >= 0xf8) continue; // real-time byte: no data, running status kept
    if (status > 0xf0) {
      // System common messages: skip their data bytes.
      running = 0;
      state.pos += status === 0xf2 ? 2 : status === 0xf1 || status === 0xf3 ? 1 : 0;
      continue;
    }

    running = status;
    const type = status & 0xf0;
    const ch = status & 0x0f;
    if (type === 0xc0 || type === 0xd0) {
      state.pos += 1;
      continue;
    }
    const d1 = bytes[state.pos++] & 0x7f;
    const d2 = bytes[state.pos++] & 0x7f;
    if (type === 0xb0 && d1 === 64) {
      if (!sustain.has(ch)) sustain.set(ch, []);
      sustain.get(ch).push({ tick, down: d2 >= 64 });
      continue;
    }
    if (ch === 9) continue; // GM percussion
    const key = `${ch}:${d1}`;
    if (type === 0x90 && d2 > 0) {
      if (!open.has(key)) open.set(key, []);
      open.get(key).push({ tick, vel: d2 });
      channels.add(ch);
    } else if (type === 0x80 || type === 0x90) {
      const q = open.get(key);
      if (q && q.length) {
        const on = q.shift(); // first-in, first-out: the oldest sounding note of this pitch ends
        notes.push({ on: on.tick, off: tick, midi: d1, ch, vel: on.vel, track: index });
      }
    }
  }
  // Notes left open end with the track.
  for (const [key, q] of open) {
    const [ch, midi] = key.split(':').map(Number);
    for (const on of q) notes.push({ on: on.tick, off: Math.max(tick, on.tick), midi, ch, vel: on.vel, track: index });
  }
  notes.sort((a, b) => a.on - b.on || a.midi - b.midi);
  let lo = 128;
  let hi = -1;
  for (const n of notes) {
    if (n.midi < lo) lo = n.midi;
    if (n.midi > hi) hi = n.midi;
  }
  return { index, name, instrument, channels: [...channels].sort((a, b) => a - b), notes, lo, hi, endTick: tick };
}

/** Extend notes held through a sustain-pedal-down span to the pedal release. */
function applySustain(tracks, sustain) {
  for (const [ch, list] of sustain) {
    list.sort((a, b) => a.tick - b.tick);
    const spans = [];
    let downAt = null;
    for (const e of list) {
      if (e.down && downAt === null) downAt = e.tick;
      else if (!e.down && downAt !== null) {
        spans.push([downAt, e.tick]);
        downAt = null;
      }
    }
    if (!spans.length) continue;
    for (const track of tracks) {
      for (const n of track.notes) {
        if (n.ch !== ch) continue;
        for (const [a, b] of spans) {
          if (n.off >= a && n.off < b) {
            n.off = b;
            break;
          }
        }
      }
    }
  }
}

function makeTickToSec(tempoMap, ticksPerQuarter, smpteSecPerTick) {
  if (smpteSecPerTick) return (tick) => tick * smpteSecPerTick;
  const segs = [];
  let sec = 0;
  for (let i = 0; i < tempoMap.length; i++) {
    const t = tempoMap[i];
    if (i > 0) {
      const p = tempoMap[i - 1];
      sec += ((t.tick - p.tick) / ticksPerQuarter) * (p.usPerQuarter / 1e6);
    }
    segs.push({ tick: t.tick, sec, spt: t.usPerQuarter / 1e6 / ticksPerQuarter });
  }
  return (tick) => {
    let lo = 0;
    let hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segs[mid].tick <= tick) lo = mid;
      else hi = mid - 1;
    }
    const s = segs[lo];
    return s.sec + (tick - s.tick) * s.spt;
  };
}

function ticksPerBar(data, meter) {
  const tpq = data.ticksPerQuarter || 480;
  return Math.round(meter.num * tpq * (4 / meter.den));
}

/**
 * Bar arithmetic. Bar 1 starts at `data.barOrigin` (default tick 0); a pickup before it is
 * bar 0. Meter changes are assumed to fall on barlines.
 */
function meterSegments(data) {
  const origin = data.barOrigin || 0;
  const segs = [];
  let bar = 1;
  const meters = data.meters;
  for (let i = 0; i < meters.length; i++) {
    const m = meters[i];
    const start = i === 0 ? origin : Math.max(m.tick, origin);
    const next = i + 1 < meters.length ? Math.max(meters[i + 1].tick, origin) : Infinity;
    const len = ticksPerBar(data, m);
    const bars = Number.isFinite(next) ? Math.round((next - start) / len) : Infinity;
    segs.push({ start, len, den: m.den, bar, bars });
    if (Number.isFinite(bars)) bar += bars;
  }
  return segs;
}

/** Tick of bar `bar`, beat `beat` (1-based, in units of the meter's denominator). */
function barToTick(data, bar, beat = 1) {
  const tpq = data.ticksPerQuarter || 480;
  const segs = meterSegments(data);
  let seg = segs[0];
  for (const s of segs) {
    if (bar >= s.bar) seg = s;
    else break;
  }
  const tick = seg.start + (bar - seg.bar) * seg.len + (beat - 1) * tpq * (4 / seg.den);
  return Math.round(tick);
}

/** A copy of `data` whose bar 1 starts at `origin` ticks (the length of a pickup). */
export function withBarOrigin(data, origin) {
  const d = { ...data, barOrigin: origin };
  d.barToTick = (bar, beat = 1) => barToTick(d, bar, beat);
  d.tickToBar = (tick) => tickToBar(d, tick);
  return d;
}

/**
 * A copy of `data` with its bars played in another order: the way to unfold repeats that a
 * file stores only once (LilyPond writes `\repeat volta` without `\unfoldRepeats` that way,
 * first and second endings one after the other). `segments` lists the spans in performance
 * order, in the file's bar numbers (after any pickup): `[fromBar, toBar]` is a run of whole
 * bars, both included; `{ bar, beat?, toBar, toBeat? }` runs from that point up to, but not
 * including, the end point (for endings that do not fill whole bars). Notes still sounding at
 * the end of a span are cut there; the tempo and meter in force are carried into each span.
 * Bar numbers of the result count the music in performance order, from 1 at the start of
 * the first span (or from the pickup, when the first span starts before bar 1).
 */
export function unfoldBars(data, segments) {
  const spans = segments.map((s) => (Array.isArray(s)
    ? { a: data.barToTick(s[0]), b: data.barToTick(s[1] + 1) }
    : { a: data.barToTick(s.bar, s.beat ?? 1), b: data.barToTick(s.toBar, s.toBeat ?? 1) }));
  for (const s of spans) {
    if (!(s.b > s.a)) throw new Error('unfoldBars: a span must end after it starts');
  }
  const at = (list, tick) => {
    let cur = list[0];
    for (const x of list) {
      if (x.tick <= tick) cur = x;
      else break;
    }
    return cur;
  };
  const tracks = data.tracks.map((t) => ({ ...t, notes: [] }));
  const tempoMap = [];
  const meters = [];
  let cursor = 0;
  for (const { a, b } of spans) {
    const shift = cursor - a;
    tempoMap.push({ tick: cursor, usPerQuarter: at(data.tempoMap, a).usPerQuarter });
    for (const t of data.tempoMap) if (t.tick > a && t.tick < b) tempoMap.push({ tick: t.tick + shift, usPerQuarter: t.usPerQuarter });
    const m0 = at(data.meters, a);
    meters.push({ tick: cursor, num: m0.num, den: m0.den });
    for (const m of data.meters) if (m.tick > a && m.tick < b) meters.push({ tick: m.tick + shift, num: m.num, den: m.den });
    data.tracks.forEach((t, i) => {
      for (const n of t.notes) {
        if (n.on >= a && n.on < b) tracks[i].notes.push({ ...n, on: n.on + shift, off: Math.min(n.off, b) + shift });
      }
    });
    cursor += b - a;
  }
  const dedupe = (list, same) => list.filter((x, i) => i === 0 || !same(x, list[i - 1]));
  for (const t of tracks) {
    t.notes.sort((x, y) => x.on - y.on || x.midi - y.midi);
    t.endTick = cursor;
  }
  const origin = data.barOrigin || 0;
  return finishMidiData({
    ...data,
    tracks,
    tempoMap: dedupe(tempoMap, (x, p) => x.usPerQuarter === p.usPerQuarter),
    meters: dedupe(meters, (x, p) => x.num === p.num && x.den === p.den),
    endTick: cursor,
    barOrigin: spans[0].a < origin ? origin - spans[0].a : 0,
  });
}

/**
 * A copy of `data` with ornaments written out as notes. A sequenced file made from an engraving
 * plays the plain note under a mordent, trill or arpeggio sign; this realises the sign. Each
 * entry names the notes that start at `bar`, `beat` (all of them, or only those of `track`, a
 * track index or a list of them, and of pitch `midi`); lengths are in quarter notes, so the
 * ornament follows the tempo map like any other note. An entry that matches no note throws.
 *   { type: 'mordent', step = -2, len = 1/16 }  main, neighbour `step` semitones away, main:
 *                                               the first two last `len`, the third the rest
 *   { type: 'trill', step = 2, len = 1/8, tail = 0, from? }  upper neighbour and main note in
 *                                               turn, `len` each, from the upper note (from the
 *                                               main note with `from: 'main'`); the last main
 *                                               note is held for whatever is left (at least `tail`)
 *   { type: 'roll', spread = 1/8 }              the chord enters one note at a time from the
 *                                               bottom, `spread` apart; the releases stay put
 */
export function applyOrnaments(data, ornaments) {
  const tpq = data.ticksPerQuarter || 480;
  const tracks = data.tracks.map((t) => ({ ...t, notes: t.notes.map((n) => ({ ...n })) }));
  for (const o of ornaments) {
    const where = `${o.type} at bar ${o.bar}, beat ${o.beat ?? 1}`;
    const tick = data.barToTick(o.bar, o.beat ?? 1);
    const wanted = Array.isArray(o.track) ? o.track : o.track === undefined ? null : [o.track];
    const hits = [];
    for (const t of tracks) {
      if (wanted && !wanted.includes(t.index)) continue;
      for (const n of t.notes) {
        if (n.on === tick && (o.midi === undefined || n.midi === o.midi)) hits.push({ track: t, note: n });
      }
    }
    if (!hits.length) throw new Error(`${where}: no note starts there`);
    if (o.type === 'roll') {
      const step = Math.round((o.spread ?? 1 / 8) * tpq);
      hits.sort((a, b) => a.note.midi - b.note.midi);
      let k = 0;
      hits.forEach((h, i) => {
        // The same pitch in two tracks is one key: it enters once.
        if (i > 0 && h.note.midi !== hits[i - 1].note.midi) k++;
        if (h.note.on + k * step >= h.note.off) throw new Error(`${where}: the chord is shorter than the roll`);
        h.note.on += k * step;
      });
      continue;
    }
    for (const { track, note } of hits) {
      const { on, off, midi } = note;
      const piece = (a, b, m) => ({ ...note, on: a, off: b, midi: m });
      const out = [];
      if (o.type === 'mordent') {
        const len = Math.round((o.len ?? 1 / 16) * tpq);
        if (off - on < 3 * len) throw new Error(`${where}: the note is too short for the ornament`);
        out.push(piece(on, on + len, midi), piece(on + len, on + 2 * len, midi + (o.step ?? -2)), piece(on + 2 * len, off, midi));
      } else if (o.type === 'trill') {
        const len = Math.round((o.len ?? 1 / 8) * tpq);
        // From the main note (the note before it is already the upper one): one main note first.
        const start = o.from === 'main' ? on + len : on;
        const pairs = Math.floor((off - start - Math.round((o.tail ?? 0) * tpq)) / (2 * len));
        if (pairs < 1) throw new Error(`${where}: the note is too short for the ornament`);
        if (start > on) out.push(piece(on, start, midi));
        for (let i = 0; i < pairs; i++) {
          const a = start + 2 * i * len;
          out.push(piece(a, a + len, midi + (o.step ?? 2)), piece(a + len, i === pairs - 1 ? off : a + 2 * len, midi));
        }
      } else {
        throw new Error(`${where}: unknown ornament type`);
      }
      track.notes.splice(track.notes.indexOf(note), 1, ...out);
    }
  }
  for (const t of tracks) t.notes.sort((a, b) => a.on - b.on || a.midi - b.midi);
  return { ...data, tracks };
}

function tickToBar(data, tick) {
  const segs = meterSegments(data);
  let seg = segs[0];
  for (const s of segs) {
    if (tick >= s.start) seg = s;
    else break;
  }
  return seg.bar + (tick - seg.start) / seg.len;
}

// ---------------------------------------------------------------------------
// Layer 2: organ score
// ---------------------------------------------------------------------------

/** Heuristic manual for a track or channel when no explicit map is given (drag-and-drop import). */
export function inferManual(trackName, channel, midi) {
  const name = (trackName || '').toLowerCase();
  if (/ped|bass(?!o)|basse/.test(name)) return 'pedal';
  if (/swell|r[ée]cit|positi|choir|brust|r[üu]ck|manual ?ii|man\. ?ii|\bii\b|oberwerk/.test(name)) return 'swell';
  if (/great|grand|hauptwerk|manual ?i\b|man\. ?i\b|\bi\b|right|left|rh|lh|treble|soprano|alto|tenor|manual/.test(name)) return 'great';
  if (channel === 2) return 'pedal';
  if (channel === 1) return 'swell';
  if (typeof midi === 'number' && midi < 36) return 'pedal';
  return 'great';
}

function resolveTrackManual(track, opts, data) {
  const map = opts.tracks;
  if (typeof map === 'function') return map(track, data);
  if (map && typeof map === 'object') {
    if (Object.prototype.hasOwnProperty.call(map, track.index)) return map[track.index];
    if (track.name && Object.prototype.hasOwnProperty.call(map, track.name)) return map[track.name];
    if (Object.prototype.hasOwnProperty.call(map, '*')) return map['*'];
    return null;
  }
  return undefined; // decide per note
}

function resolveAt(data, at, timeOf) {
  if (typeof at.t === 'number') return { sec: at.t, tick: null };
  if (typeof at.bar === 'number') {
    const tick = data.barToTick(at.bar, at.beat ?? 1);
    return { sec: timeOf(tick), tick };
  }
  if (typeof at.tick === 'number') return { sec: timeOf(at.tick), tick: at.tick };
  return { sec: 0, tick: 0 };
}

/**
 * Seconds-per-tick function after tempo options:
 *   tempoScale  multiplies the file's speed (1.25 = 25 % faster)
 *   tempo       [{ bar, beat?, bpm }] quarter-note tempo from that point on (replaces the file's)
 *   rit         [{ bar, beat?, toBar, toBeat?, factor }] gradual slow-down to `factor` of the speed
 *   holds       [{ bar, beat?, sec }] extra time inserted at that point (a fermata ending there)
 */
function makeTimeline(data, opts) {
  const tpq = data.ticksPerQuarter || 480;
  const scale = opts.tempoScale || 1;
  // Base piecewise-constant tempo: the file's map, then explicit overrides.
  let points = data.tempoMap.map((t) => ({ tick: t.tick, spq: t.usPerQuarter / 1e6 / scale }));
  if (Array.isArray(opts.tempo) && opts.tempo.length) {
    const overrides = opts.tempo
      .map((o) => ({ tick: typeof o.tick === 'number' ? o.tick : data.barToTick(o.bar ?? 1, o.beat ?? 1), spq: 60 / o.bpm }))
      .sort((a, b) => a.tick - b.tick);
    // From the first override on, the file's own tempo events are ignored.
    points = points.filter((p) => p.tick < overrides[0].tick).concat(overrides);
    if (!points.length || points[0].tick > 0) points.unshift({ tick: 0, spq: overrides[0].spq });
  }
  // Ritardandi: split into short steps with gradually longer beats.
  for (const r of opts.rit || []) {
    const a = data.barToTick(r.bar, r.beat ?? 1);
    const b = typeof r.toBar === 'number' ? data.barToTick(r.toBar, r.toBeat ?? 1) : data.endTick;
    if (!(b > a)) continue;
    const steps = Math.max(2, Math.round((b - a) / (tpq / 4)));
    const baseAt = (tick) => {
      let spq = points[0].spq;
      for (const p of points) {
        if (p.tick <= tick) spq = p.spq;
        else break;
      }
      return spq;
    };
    const added = [];
    for (let i = 0; i < steps; i++) {
      const tick = Math.round(a + ((b - a) * i) / steps);
      const f = 1 + ((1 / (r.factor || 0.75)) - 1) * ((i + 0.5) / steps);
      added.push({ tick, spq: baseAt(tick) * f });
    }
    const after = baseAt(b);
    points = points.filter((p) => p.tick < a || p.tick > b).concat(added, [{ tick: b, spq: after }]);
    points.sort((x, y) => x.tick - y.tick);
  }
  const segs = [];
  let sec = 0;
  points.sort((x, y) => x.tick - y.tick);
  for (let i = 0; i < points.length; i++) {
    if (i > 0) sec += ((points[i].tick - points[i - 1].tick) / tpq) * points[i - 1].spq;
    if (segs.length && segs[segs.length - 1].tick === points[i].tick) segs[segs.length - 1] = { tick: points[i].tick, sec, spt: points[i].spq / tpq };
    else segs.push({ tick: points[i].tick, sec, spt: points[i].spq / tpq });
  }
  const holds = (opts.holds || [])
    .map((h) => ({ tick: typeof h.tick === 'number' ? h.tick : data.barToTick(h.bar, h.beat ?? 1), sec: h.sec || 0 }))
    .sort((a, b) => a.tick - b.tick);
  const smpte = !data.ticksPerQuarter;
  return (tick) => {
    let base;
    if (smpte) base = data.tickToSec(tick) / scale;
    else {
      let lo = 0;
      let hi = segs.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (segs[mid].tick <= tick) lo = mid;
        else hi = mid - 1;
      }
      base = segs[lo].sec + (tick - segs[lo].tick) * segs[lo].spt;
    }
    for (const h of holds) {
      if (h.tick <= tick) base += h.sec;
      else break;
    }
    return base;
  };
}

/**
 * Fold notes outside a division's compass back in by octaves. Runs of out-of-range notes
 * are moved together with their stepwise neighbours, so the octave break falls on a leap
 * and the line's contour survives; isolated chord tones are simply folded.
 */
function foldIntoCompass(notes, lo, hi, report) {
  if (!notes.length) return;
  const sorted = notes.slice().sort((a, b) => a.start - b.start || a.midi - b.midi);
  const inRange = (m) => m >= lo && m <= hi;
  const shiftFor = (m) => {
    let s = 0;
    while (m + s > hi) s -= 12;
    while (m + s < lo) s += 12;
    return s;
  };
  const moved = new Set();
  for (let i = 0; i < sorted.length; i++) {
    const n = sorted[i];
    if (inRange(n.midi) || moved.has(n)) continue;
    const shift = shiftFor(n.midi);
    // Grow the run left and right over consecutive out-of-range notes and stepwise neighbours.
    let a = i;
    let b = i;
    while (b + 1 < sorted.length && !inRange(sorted[b + 1].midi) && shiftFor(sorted[b + 1].midi) === shift) b++;
    for (let k = 0; k < 6 && a > 0; k++) {
      const prev = sorted[a - 1];
      if (moved.has(prev) || Math.abs(prev.midi - sorted[a].midi) > 2 || !inRange(prev.midi + shift)) break;
      a--;
    }
    for (let k = 0; k < 6 && b + 1 < sorted.length; k++) {
      const next = sorted[b + 1];
      if (moved.has(next) || Math.abs(next.midi - sorted[b].midi) > 2 || !inRange(next.midi + shift)) break;
      b++;
    }
    for (let k = a; k <= b; k++) {
      const m = sorted[k];
      if (moved.has(m)) continue;
      const s = inRange(m.midi + shift) ? shift : shiftFor(m.midi);
      if (s) {
        m.midi += s;
        report.folded++;
      }
      moved.add(m);
    }
  }
}

/**
 * Build an organ score from parsed MIDI data.
 *
 * Options (all optional):
 *   id, title, composer
 *   tracks       { [trackIndex | trackName | '*']: 'great'|'swell'|'pedal'|null } or (track, data) => manual.
 *                Tracks mapped to null (or not listed when a map is given) are skipped.
 *   channels     { [channel]: manual } used for notes of tracks without a mapping (format 0 files)
 *   transpose    semitones for the whole piece, or { [manual]: semitones } after mapping
 *   trackTranspose  { [track index]: semitones } for single tracks (a file that sounds one voice
 *                of a manual an octave off), applied before `transpose`
 *   tempoScale, tempo, rit, holds   see makeTimeline
 *   fromBar, toBar   play only this span (bar numbers, toBar exclusive)
 *   lead         seconds before the first note (default 0.3)
 *   tail         seconds after the last release (default 3)
 *   articulation { [manual]: fraction } of each note's length left silent before the next note
 *                (capped at maxGap seconds; default 0.04 on manuals, 0.08 on the pedal)
 *   maxGap       cap on the articulation gap in seconds (default 0.045)
 *   minNote      shortest note in seconds (default 0.06)
 *   restrikeGap  silence between two notes on the same key (default 0.03)
 *   fold         fold notes outside the compass back in (default true)
 *   registration [{ bar, beat? | t | tick, type: 'preset'|'stops'|'swell', preset?, stops?, value? }]
 *                (default: [{ t: 0, type: 'preset', preset: 'fonds' }])
 *   pickup       length of an anacrusis in quarter notes, so that bar 1 is the first full bar
 *   split        [{ track, below, manual, fromBar?, fromBeat?, toBar?, toBeat?, transpose? }] notes
 *                of that track lower than `below` (a MIDI note number) that start from fromBar
 *                up to toBar (exclusive) go to `manual` instead: a pedal voice written on a manual
 *                staff, or (below: 128) a passage the score puts on another manual. `transpose`
 *                moves those notes by semitones as well: a passage that runs off the top of
 *                the pedalboard, taken down an octave whole instead of being folded note by note
 *   order        play the file's bars in this order (repeats it stores once; see unfoldBars).
 *                Spans use the file's bar numbers; every other bar option (tempo, holds, rit,
 *                fromBar/toBar, registration, ornaments) then counts bars in performance order.
 *   ornaments    [{ bar, beat?, type: 'mordent'|'trill'|'roll', track?, midi?, … }] signs the
 *                file plays as plain notes, written out (see applyOrnaments)
 *
 * The returned score carries a `report` (what was folded, merged, restruck or skipped) whose
 * non-enumerable `timeline` ({ ticksPerQuarter, endTick, secOfTick, tickOfBar, barOfTick })
 * maps the file's bars to performance time, for tools/timing_report.mjs.
 */
export function buildOrganScore(data, opts = {}) {
  if (typeof opts.pickup === 'number') data = withBarOrigin(data, Math.round(opts.pickup * (data.ticksPerQuarter || 480)));
  if (Array.isArray(opts.order) && opts.order.length) data = unfoldBars(data, opts.order);
  if (Array.isArray(opts.ornaments) && opts.ornaments.length) data = applyOrnaments(data, opts.ornaments);
  const report = { folded: 0, merged: 0, restruck: 0, skippedTracks: [] };
  const timeOf0 = makeTimeline(data, opts);
  const fromTick = typeof opts.fromBar === 'number' ? data.barToTick(opts.fromBar, opts.fromBeat ?? 1) : null;
  const toTick = typeof opts.toBar === 'number' ? data.barToTick(opts.toBar, opts.toBeat ?? 1) : null;

  // 1. Map every note to a manual.
  const splits = (opts.split || []).map((s) => ({
    track: s.track,
    below: s.below,
    manual: s.manual,
    transpose: s.transpose || 0,
    from: typeof s.fromBar === 'number' ? data.barToTick(s.fromBar, s.fromBeat ?? 1) : -Infinity,
    to: typeof s.toBar === 'number' ? data.barToTick(s.toBar, s.toBeat ?? 1) : Infinity,
  }));
  const notes = [];
  for (const track of data.tracks) {
    if (!track.notes.length) continue;
    const trackManual = resolveTrackManual(track, opts, data);
    if (trackManual === null) {
      report.skippedTracks.push(track.index);
      continue;
    }
    for (const n of track.notes) {
      let manual = trackManual;
      if (manual === undefined) {
        manual = opts.channels && Object.prototype.hasOwnProperty.call(opts.channels, n.ch)
          ? opts.channels[n.ch]
          : inferManual(track.name, n.ch, n.midi);
      }
      let shift = opts.trackTranspose?.[track.index] ?? 0;
      for (const s of splits) {
        if (s.track === track.index && n.midi < s.below && n.on >= s.from && n.on < s.to) {
          manual = s.manual;
          shift += s.transpose;
        }
      }
      if (!MANUALS.includes(manual)) continue;
      let on = n.on;
      let off = n.off;
      if (fromTick !== null) {
        if (off <= fromTick) continue;
        on = Math.max(on, fromTick);
      }
      if (toTick !== null) {
        if (on >= toTick) continue;
        off = Math.min(off, toTick);
      }
      notes.push({ manual, midi: n.midi + shift, onTick: on, offTick: off, track: track.index });
    }
  }
  if (!notes.length) throw new Error('No playable notes in this MIDI file');

  // 2. Transposition.
  const tr = opts.transpose;
  for (const n of notes) {
    if (typeof tr === 'number') n.midi += tr;
    else if (tr && typeof tr[n.manual] === 'number') n.midi += tr[n.manual];
  }

  // 3. Times in seconds.
  const startTick = Math.min(...notes.map((n) => n.onTick));
  const lead = opts.lead ?? 0.3;
  const t0 = timeOf0(startTick) - lead;
  const timeOf = (tick) => timeOf0(tick) - t0;
  for (const n of notes) {
    n.start = timeOf(n.onTick);
    n.end = timeOf(n.offTick);
  }
  Object.defineProperty(report, 'timeline', {
    enumerable: false,
    value: {
      ticksPerQuarter: data.ticksPerQuarter || 480,
      endTick: toTick ?? data.endTick,
      secOfTick: timeOf,
      tickOfBar: data.barToTick,
      barOfTick: data.tickToBar,
    },
  });

  // 4. Fold into each division's compass.
  if (opts.fold !== false) {
    for (const manual of MANUALS) {
      const [lo, hi] = ORGAN_COMPASS[manual];
      foldIntoCompass(notes.filter((n) => n.manual === manual), lo, hi, report);
    }
  }

  // 5. Articulation and minimum length.
  const artic = { great: 0.04, swell: 0.04, pedal: 0.08, ...(opts.articulation || {}) };
  const maxGap = opts.maxGap ?? 0.045;
  const minNote = opts.minNote ?? 0.06;
  for (const n of notes) {
    const dur = n.end - n.start;
    const gap = Math.min(maxGap, dur * (artic[n.manual] || 0));
    n.end = Math.max(n.start + minNote, n.end - gap);
  }

  // 6. One held key per (manual, pitch): merge unisons, re-strike repeated notes.
  const restrikeGap = opts.restrikeGap ?? 0.03;
  const byKey = new Map();
  for (const n of notes) {
    const k = `${n.manual}:${n.midi}`;
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(n);
  }
  const events = [];
  for (const list of byKey.values()) {
    list.sort((a, b) => a.start - b.start || b.end - a.end);
    let cur = null;
    const flush = () => {
      if (!cur) return;
      events.push({ t: round4(cur.start), type: 'on', manual: cur.manual, midi: cur.midi });
      events.push({ t: round4(cur.end), type: 'off', manual: cur.manual, midi: cur.midi });
    };
    for (const n of list) {
      if (!cur) {
        cur = { ...n };
        continue;
      }
      if (n.start < cur.end + restrikeGap) {
        if (n.start - cur.start < 0.025) {
          // Same onset (a unison between voices): one key, held for the longer note.
          cur.end = Math.max(cur.end, n.end);
          report.merged++;
          continue;
        }
        // A new attack while the key is still down: release just before it and strike again;
        // the key stays down for as long as either note lasts.
        const heldTo = Math.max(cur.end, n.end);
        cur.end = Math.max(cur.start + 0.025, n.start - restrikeGap);
        flush();
        cur = { ...n, end: heldTo };
        report.restruck++;
        continue;
      }
      flush();
      cur = { ...n };
    }
    flush();
  }

  // 7. Registration timeline.
  const reg = opts.registration && opts.registration.length
    ? opts.registration
    : [{ t: 0, type: 'preset', preset: 'fonds' }];
  for (const r of reg) {
    const at = resolveAt(data, r, (tick) => Math.max(0, timeOf(tick)));
    const ev = { t: round4(Math.max(0, at.sec + (r.offset || 0))), type: r.type };
    if (r.type === 'preset') ev.preset = r.preset;
    else if (r.type === 'stops') ev.stops = [...r.stops];
    else if (r.type === 'swell') ev.value = r.value;
    else continue;
    events.push(ev);
  }

  events.sort((a, b) => a.t - b.t || (EVENT_ORDER[a.type] ?? 5) - (EVENT_ORDER[b.type] ?? 5));
  let last = 0;
  for (const e of events) if (e.type === 'off' && e.t > last) last = e.t;
  const tail = opts.tail ?? 3;
  const score = {
    id: opts.id || `midi_${Date.now()}`,
    title: opts.title || 'Imported MIDI',
    composer: opts.composer || '',
    duration: round4(last + tail),
    events,
    report,
  };
  // What an engraver needs and a player does not, for the page on the console's music desk
  // (src/sheet-layout.js): the notes as written (in ticks, before articulation, with the
  // track each came from) and where the barlines fall. Not enumerable: no part of what is played.
  Object.defineProperty(score, 'sheet', {
    enumerable: false,
    value: {
      ticksPerQuarter: data.ticksPerQuarter || 480,
      notes: notes.map((n) => ({ on: n.onTick, off: n.offTick, midi: n.midi, manual: n.manual, track: n.track })),
      bars: barMap(data, timeOf, startTick, toTick ?? data.endTick),
      secOfTick: timeOf,
    },
  });
  return score;
}

/** Every bar from the one holding `fromTick` to `endTick`: start and end in seconds, length, meter. */
function barMap(data, timeOf, fromTick, endTick) {
  const tpq = data.ticksPerQuarter || 480;
  const bars = [];
  let bar = Math.floor(data.tickToBar(fromTick) + 1e-6);
  for (let guard = 0; guard < 5000; guard++, bar++) {
    const a = data.barToTick(bar);
    const b = data.barToTick(bar + 1);
    if (!(b > a) || a >= endTick) break;
    let meter = data.meters?.[0] || { num: 4, den: 4 };
    for (const m of data.meters || []) if (m.tick <= a) meter = m;
    bars.push({ tick: a, endTick: b, t: round4(timeOf(a)), end: round4(timeOf(b)), quarters: (b - a) / tpq, num: meter.num, den: meter.den });
  }
  return bars;
}

function round4(x) {
  return Math.round(x * 10000) / 10000;
}

// ---------------------------------------------------------------------------
// Layer 3: drag-and-drop import
// ---------------------------------------------------------------------------

/**
 * Parse a dropped MIDI file with heuristic manual assignment (track names, then channels,
 * then register) and a plein-jeu registration.
 */
export function parseMidiFile(arrayBuffer, fileName = 'Imported Organ MIDI') {
  const data = readMidiFile(arrayBuffer);
  const cleanTitle = String(fileName).replace(/\.(mid|midi)$/i, '');
  const score = buildOrganScore(data, {
    id: `midi_${Date.now()}`,
    title: cleanTitle,
    composer: 'Imported MIDI',
    lead: 0.15,
    registration: [{ t: 0, type: 'preset', preset: 'pleinJeu' }],
  });
  score.title = `MIDI — ${cleanTitle} (${Math.round(score.duration)}s)`;
  delete score.report;
  return score;
}
