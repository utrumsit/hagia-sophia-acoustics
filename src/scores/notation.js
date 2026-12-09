/**
 * Compact text notation for hand transcriptions, compiled into the same MidiData shape that
 * src/midi-parser.js reads from files, so transcribed and sequenced pieces share one path
 * (manual mapping, compass folding, articulation, tempo, fermatas, registration in bars).
 *
 * A movement:
 *   {
 *     meter:  [{ bar: 1, sig: '3/4' }, ...]          meter changes, on barlines
 *     pickup: '4'                                     optional anacrusis (bar 0), as a duration
 *     tempo:  [{ bar: 1, beat?: 1, bpm: 138, unit: '4' }]   unit is a duration ('2', '4.', ...)
 *     manuals: [{ bar: 1, rh: 'swell', lh: 'swell', ped: 'pedal' }, ...]  from that bar on
 *     parts:  { rh: `...`, lh: `...`, ped: `...` }     one string per staff
 *   }
 *
 * Part strings:
 *   - Bars are separated by `|`. `%` starts a comment to the end of the line (bar numbers).
 *   - A bar holds one voice, or several separated by `//`; every voice must fill the bar.
 *   - Pitches are absolute, scientific octave (c4 = middle C = MIDI 60): c4, eb4, f#3, bb2,
 *     cx4 (double sharp), ebb4 (double flat). The key signature is NOT applied: write the
 *     sounding pitch.
 *   - Chord: <c4 eb4 g4>. Rest: r. Spacer (silent, for voices that drop out): s.
 *   - Duration after a colon: :1 :2 :4 :8 :16 :32, dots :4. :2.., triplet suffix t (:8t).
 *     A duration carries over to the following notes of the same voice until changed.
 *   - Tie: ~ after the duration (c5:2~); the same pitch at the next note of the staff
 *     continues the sound. In chords, each tied pitch continues if the next chord has it.
 *   - Repeat a group inside a bar: [c5:16 eb5 g5 eb5]*4
 *   - Manual for one voice in one bar: @great, @swell or @pedal at the start of the voice.
 */

import { finishMidiData } from '../midi-parser.js';

const TPQ = 480;
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const MANUALS = new Set(['great', 'swell', 'pedal']);

/** Ticks of a duration string like '4', '2.', '8t'. */
export function durTicks(str) {
  const m = /^(\d+)(\.*)(t?)$/.exec(String(str));
  if (!m) throw new Error(`bad duration "${str}"`);
  const den = Number(m[1]);
  if (![1, 2, 4, 8, 16, 32, 64].includes(den)) throw new Error(`bad duration "${str}"`);
  let t = (4 * TPQ) / den;
  let add = t;
  for (let i = 0; i < m[2].length; i++) {
    add /= 2;
    t += add;
  }
  if (m[3]) t = (t * 2) / 3;
  return t;
}

export function pitchToMidi(p) {
  const m = /^([a-g])((?:#|x|b)*)(-?\d)$/.exec(p);
  if (!m) throw new Error(`bad pitch "${p}"`);
  let acc = 0;
  for (const ch of m[2]) acc += ch === '#' ? 1 : ch === 'x' ? 2 : -1;
  return (Number(m[3]) + 1) * 12 + PC[m[1]] + acc;
}

function expandRepeats(s) {
  let prev;
  do {
    prev = s;
    s = s.replace(/\[([^[\]]*)\]\s*\*\s*(\d+)/g, (_, body, n) => ` ${Array(Number(n)).fill(body).join(' ')} `);
  } while (s !== prev);
  if (/[[\]]/.test(s)) throw new Error('unbalanced [ ] repeat');
  return s;
}

function tokenize(voice) {
  const tokens = [];
  const re = /\s*(@[a-z]+|<[^>]*>(?::[0-9.t]+)?~?|[a-gsr][#xb]*-?\d*(?::[0-9.t]+)?~?)/gy;
  let m;
  let pos = 0;
  const src = voice.trim();
  re.lastIndex = 0;
  while (pos < src.length) {
    re.lastIndex = pos;
    m = re.exec(src);
    if (!m || m.index !== pos) throw new Error(`cannot read "${src.slice(pos, pos + 20)}"`);
    tokens.push(m[1]);
    pos = re.lastIndex;
    while (pos < src.length && /\s/.test(src[pos])) pos++;
  }
  return tokens;
}

function parseToken(tok) {
  if (tok.startsWith('@')) return { manual: tok.slice(1) };
  let body = tok;
  let tie = false;
  if (body.endsWith('~')) {
    tie = true;
    body = body.slice(0, -1);
  }
  let dur = null;
  const colon = body.lastIndexOf(':');
  if (colon >= 0 && colon > body.lastIndexOf('>')) {
    dur = body.slice(colon + 1);
    body = body.slice(0, colon);
  }
  if (body === 'r' || body === 's') return { rest: true, dur, tie: false };
  const pitches = body.startsWith('<') ? body.slice(1, -1).trim().split(/\s+/).filter(Boolean) : [body];
  return { midis: pitches.map(pitchToMidi), dur, tie };
}

function meterAt(meters, bar) {
  let m = meters[0];
  for (const x of meters) {
    if (bar >= x.bar) m = x;
    else break;
  }
  return m;
}

function sigTicks(sig) {
  const [n, d] = sig.split('/').map(Number);
  return { num: n, den: d, len: (n * 4 * TPQ) / d };
}

/**
 * Compile a movement into MidiData (see src/midi-parser.js readMidiFile) with one track per
 * (staff, manual): names like 'rh@great'. Throws with every bar-length error listed.
 */
export function compileNotation(mv) {
  const meters = (mv.meter || [{ bar: 1, sig: '4/4' }]).map((m) => ({ bar: m.bar, ...sigTicks(m.sig) })).sort((a, b) => a.bar - b.bar);
  const pickup = mv.pickup ? durTicks(mv.pickup) : 0;
  const firstBar = pickup ? 0 : 1;
  // Tick at which each bar starts.
  const barStart = (bar) => {
    if (bar === 0) return 0;
    let tick = pickup;
    for (let b = 1; b < bar; b++) tick += meterAt(meters, b).len;
    return tick;
  };
  const manualRanges = (mv.manuals || []).slice().sort((a, b) => a.bar - b.bar);
  const manualFor = (part, bar) => {
    let man = part === 'ped' ? 'pedal' : 'great';
    for (const r of manualRanges) {
      if (r.bar <= bar && r[part]) man = r[part];
    }
    return man;
  };

  const errors = [];
  const trackNotes = new Map(); // name -> notes
  const pushNote = (name, n) => {
    if (!trackNotes.has(name)) trackNotes.set(name, []);
    trackNotes.get(name).push(n);
  };
  let endTick = 0;
  let barCount = 0;

  for (const [part, text] of Object.entries(mv.parts || {})) {
    const clean = expandRepeats(String(text).replace(/%[^\n]*/g, ' '));
    const bars = clean.split('|').map((b) => b.trim());
    while (bars.length && !bars[bars.length - 1]) bars.pop();
    barCount = Math.max(barCount, bars.length);
    const lastDur = [];
    let openTies = new Map(); // midi -> note (open, to be extended)
    for (let i = 0; i < bars.length; i++) {
      const bar = firstBar + i;
      const start = barStart(bar);
      const expected = bar === 0 ? pickup : meterAt(meters, bar).len;
      const voices = bars[i] ? bars[i].split('//') : [];
      const nextTies = new Map();
      voices.forEach((voiceText, vi) => {
        let t = start;
        let manual = manualFor(part, bar);
        let tokens;
        try {
          tokens = tokenize(voiceText);
        } catch (e) {
          errors.push(`${part} bar ${bar} voice ${vi + 1}: ${e.message}`);
          return;
        }
        for (const tok of tokens) {
          let n;
          try {
            n = parseToken(tok);
          } catch (e) {
            errors.push(`${part} bar ${bar} voice ${vi + 1}: ${e.message}`);
            continue;
          }
          if (n.manual) {
            if (!MANUALS.has(n.manual)) errors.push(`${part} bar ${bar}: unknown manual @${n.manual}`);
            else manual = n.manual;
            continue;
          }
          if (n.dur) {
            try {
              lastDur[vi] = durTicks(n.dur);
            } catch (e) {
              errors.push(`${part} bar ${bar} voice ${vi + 1}: ${e.message}`);
            }
          }
          const d = lastDur[vi];
          if (!d) {
            errors.push(`${part} bar ${bar} voice ${vi + 1}: no duration before "${tok}"`);
            continue;
          }
          if (!n.rest) {
            for (const midi of n.midis) {
              // A tie continues a note of this pitch that ends exactly here, whether it was tied
              // over the barline or earlier in this bar.
              const fromBar = openTies.get(midi);
              const inBar = nextTies.get(midi);
              const tied = fromBar && fromBar.off === t ? fromBar : inBar && inBar.off === t ? inBar : null;
              if (tied) {
                tied.off = t + d;
                openTies.delete(midi);
                nextTies.delete(midi);
                if (n.tie) nextTies.set(midi, tied);
                continue;
              }
              const note = { on: t, off: t + d, midi, ch: 0, vel: 80, track: 0 };
              pushNote(`${part}@${manual}`, note);
              if (n.tie) nextTies.set(midi, note);
            }
          }
          t += d;
        }
        if (Math.abs(t - start - expected) > 0.5) {
          errors.push(`${part} bar ${bar} voice ${vi + 1}: ${((t - start) / TPQ).toFixed(3)} quarters, expected ${(expected / TPQ).toFixed(3)}`);
        }
        endTick = Math.max(endTick, t);
      });
      openTies = nextTies;
    }
  }
  if (errors.length) {
    const err = new Error(`Notation errors (${errors.length}):\n  ${errors.slice(0, 40).join('\n  ')}`);
    err.errors = errors;
    throw err;
  }

  // Tempo map in microseconds per quarter.
  const tempoMap = (mv.tempo || [{ bar: 1, bpm: 60, unit: '4' }]).map((tm) => {
    const unitQ = durTicks(tm.unit || '4') / TPQ;
    const m = meterAt(meters, tm.bar);
    const tick = barStart(tm.bar) + ((tm.beat || 1) - 1) * ((4 * TPQ) / m.den);
    return { tick, usPerQuarter: 60e6 / (tm.bpm * unitQ) };
  }).sort((a, b) => a.tick - b.tick);
  if (!tempoMap.length || tempoMap[0].tick > 0) tempoMap.unshift({ tick: 0, usPerQuarter: tempoMap[0] ? tempoMap[0].usPerQuarter : 1e6 });

  const tracks = [];
  let index = 0;
  for (const [name, notes] of trackNotes) {
    notes.sort((a, b) => a.on - b.on || a.midi - b.midi);
    let lo = 128;
    let hi = -1;
    for (const n of notes) {
      n.track = index;
      lo = Math.min(lo, n.midi);
      hi = Math.max(hi, n.midi);
    }
    tracks.push({ index, name, instrument: '', channels: [0], notes, lo, hi, endTick });
    index++;
  }

  const meterEvents = meters.map((m) => ({ tick: barStart(m.bar), num: m.num, den: m.den }));
  return finishMidiData({
    format: 1,
    ticksPerQuarter: TPQ,
    tracks,
    tempoMap,
    meters: meterEvents,
    endTick,
    barOrigin: pickup,
    barCount,
  });
}

function barsIn(text) {
  const bars = String(text).replace(/%[^\n]*/g, ' ').split('|').map((b) => b.trim());
  while (bars.length && !bars[bars.length - 1]) bars.pop();
  return bars.length;
}

/**
 * Join movement fragments transcribed separately (each numbering its bars from 1) into one
 * movement: parts are concatenated and every bar-indexed list (meter, tempo, manuals, holds,
 * rit, registration) of a later fragment is shifted to the global bar numbers.
 */
export function joinFragments(fragments, extra = {}) {
  const out = { ...fragments[0], ...extra, parts: {}, meter: [], tempo: [], manuals: [], holds: [], rit: [], registration: [], notes: [] };
  let offset = 0; // global bar number = local bar + offset
  const shift = (list, d) => (list || []).map((x) => {
    const y = { ...x };
    if (typeof y.bar === 'number') y.bar += d;
    if (typeof y.toBar === 'number') y.toBar += d;
    return y;
  });
  fragments.forEach((f, i) => {
    if (i > 0 && f.pickup) throw new Error(`fragment ${i + 1} cannot have a pickup`);
    const keys = Object.keys(f.parts);
    const counts = keys.map((k) => barsIn(f.parts[k]));
    if (new Set(counts).size > 1) throw new Error(`fragment ${i + 1}: parts have different bar counts (${keys.map((k, j) => `${k} ${counts[j]}`).join(', ')})`);
    for (const k of keys) {
      const text = String(f.parts[k]).replace(/\|\s*$/, '');
      out.parts[k] = out.parts[k] ? `${out.parts[k]} |\n${text}` : text;
    }
    for (const key of ['meter', 'tempo', 'manuals', 'holds', 'rit', 'registration']) out[key].push(...shift(f[key], offset));
    out.notes.push(...(f.notes || []));
    const firstBar = i === 0 && f.pickup ? 0 : 1;
    offset += counts[0] - (firstBar === 0 ? 1 : 0);
  });
  for (const k of Object.keys(out.parts)) out.parts[k] += ' |';
  return out;
}

/** Track map for buildOrganScore: every 'part@manual' track plays on its manual. */
export function notationTrackMap(track) {
  const manual = String(track.name).split('@')[1];
  return MANUALS.has(manual) ? manual : null;
}
