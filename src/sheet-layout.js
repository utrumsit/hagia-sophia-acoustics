/**
 * Sheet-music layout: turns a score into engraved lines for the page on the console's music
 * desk. Pure arithmetic, no drawing: src/scene/sheet-music.js draws what this returns.
 *
 * It engraves from the notes as written, not as played. buildOrganScore keeps them in
 * `score.sheet` (ticks, before articulation, with the track each came from, and the barlines),
 * so lengths are exact: note values, dots, triplets, ties over barlines and beats, and rests
 * all come from the file. Each staff carries up to two voices (stems up and down), taken
 * from the file's tracks where it has one per voice and separated by overlap where it has not.
 *
 * What is still worked out here and may differ from a printed edition: the key signature and
 * the spelling of accidentals (estimated from the notes), which staff a note sits on when one
 * track holds both hands (split at middle C), beaming (by beat), and line and page breaks.
 * What is not shown at all: slurs, ornament signs (ornaments appear written out, as played),
 * articulation marks, fingering and clef changes.
 *
 * The six built-in scores (src/scores/{bach,baroque,symphonic}.js) exist only as timed events.
 * They are set "loosely": values rounded from seconds, no barlines, rests or ties.
 *
 * Time is counted in units of 1/48 of a quarter note, which holds sixty-fourths and triplets
 * exactly. Staff positions count half-spaces downward from the top line (0 = top line,
 * 8 = bottom line). Horizontal units are those of sheet-music.js (a page is 250 wide).
 */

export const SHEET = {
  staffX0: 17,
  staffX1: 235,
  linesPerPage: 5,
  barPad: 2.4,
  accidentalPad: 2.0,
};

const Q = 48;                               // units in a quarter note
/** Every length that is one written note: head, beams or flags, dot, triplet. */
const VALUES = new Map([
  [576, { head: 'breve', dots: 1 }], [384, { head: 'breve' }],
  [288, { head: 'whole', dots: 1 }], [192, { head: 'whole' }],
  [144, { head: 'half', dots: 1 }], [96, { head: 'half' }],
  [72, { head: 'filled', dots: 1 }], [48, { head: 'filled' }],
  [36, { head: 'filled', beams: 1, dots: 1 }], [24, { head: 'filled', beams: 1 }],
  [18, { head: 'filled', beams: 2, dots: 1 }], [12, { head: 'filled', beams: 2 }],
  [9, { head: 'filled', beams: 3, dots: 1 }], [6, { head: 'filled', beams: 3 }],
  [3, { head: 'filled', beams: 4 }],
  [128, { head: 'whole', tuplet: true }], [64, { head: 'half', tuplet: true }],
  [32, { head: 'filled', tuplet: true }], [16, { head: 'filled', beams: 1, tuplet: true }],
  [8, { head: 'filled', beams: 2, tuplet: true }], [4, { head: 'filled', beams: 3, tuplet: true }],
  [2, { head: 'filled', beams: 4, tuplet: true }],
]);
const BINARY = [576, 384, 288, 192, 144, 96, 72, 48, 36, 24, 18, 12, 9, 6, 3];
const TRIPLET = [128, 64, 32, 16, 8, 4, 2];
const WHOLE = Q * 4;
const SHORTEST = 3;                         // a sixty-fourth: nothing shorter is written
const SHORTEST_REST = 6;                    // gaps under a thirty-second are closed, not rested

const FIFTHS_STEP = [3, 0, 4, 1, 5, 2, 6];  // line of fifths (F C G D A E B) as diatonic steps
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];  // F C G D A E B
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];   // B E A D G C F
// Staff position of each key-signature accidental on a treble staff; a bass staff is 2 lower.
const SHARP_POS = [0, 3, -1, 2, 5, 1, 4];
const FLAT_POS = [4, 1, 5, 2, 6, 3, 7];
const TOP_LINE = [38, 26, 26];              // diatonic number of the top line: F5, A3, A3

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mod = (a, n) => ((a % n) + n) % n;
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

// ---------------------------------------------------------------------------
// Sources: written notes (ticks) or, failing that, played notes (seconds)
// ---------------------------------------------------------------------------

/** Notes as written: exact lengths, a staff and (where the file has a track per voice) a voice. */
function fromWritten(sheet) {
  const tpq = sheet.ticksPerQuarter || 480;
  const unit = (tick) => Math.round((tick * Q) / tpq);

  // Which staff and voice each track belongs to, from where its notes lie.
  const pitches = { manual: new Map(), pedal: new Map() };
  for (const n of sheet.notes) {
    const group = n.manual === 'pedal' ? pitches.pedal : pitches.manual;
    if (!group.has(n.track)) group.set(n.track, []);
    group.get(n.track).push(n.midi);
  }
  const ranked = (group) => [...group.entries()].map(([track, list]) => ({ track, mid: median(list) })).sort((a, b) => b.mid - a.mid);
  const place = new Map();                  // 'manual:track' or 'pedal:track' -> { staff, pref }
  const manualTracks = ranked(pitches.manual);
  if (manualTracks.length >= 2) {
    let upper = manualTracks.filter((t) => t.mid >= 60);
    let lower = manualTracks.filter((t) => t.mid < 60);
    if (!upper.length || !lower.length) {
      const half = Math.ceil(manualTracks.length / 2);
      upper = manualTracks.slice(0, half);
      lower = manualTracks.slice(half);
    }
    [upper, lower].forEach((tracks, staff) => {
      const half = Math.ceil(tracks.length / 2);
      tracks.forEach((t, i) => place.set(`manual:${t.track}`, { staff, pref: tracks.length > 1 ? (i < half ? 0 : 1) : null }));
    });
  }
  const pedalTracks = ranked(pitches.pedal);
  pedalTracks.forEach((t, i) => place.set(`pedal:${t.track}`, { staff: 2, pref: pedalTracks.length > 1 ? (i < Math.ceil(pedalTracks.length / 2) ? 0 : 1) : null }));

  const notes = sheet.notes.map((n) => {
    const where = place.get(`${n.manual === 'pedal' ? 'pedal' : 'manual'}:${n.track}`)
      || { staff: n.midi >= 60 ? 0 : 1, pref: null };     // one track for both hands
    const on = unit(n.on);
    // A track that wanders far onto the other hand's ground is written there, not on a
    // ladder of ledger lines.
    let { staff, pref } = where;
    if (staff === 0 && n.midi < 50) { staff = 1; pref = null; }
    else if (staff === 1 && n.midi > 71) { staff = 0; pref = null; }
    return { staff, pref, midi: n.midi, on, off: Math.max(on + SHORTEST, unit(n.off)) };
  });
  const bars = sheet.bars
    .map((b) => ({ u0: unit(b.tick), u1: unit(b.endTick), num: b.num, den: b.den }))
    .filter((b) => b.u1 > b.u0);
  return { notes, bars, loose: false, secOfUnit: (u) => sheet.secOfTick((u * tpq) / Q) };
}

/** Notes as played (the built-in scores): lengths rounded from seconds to thirty-seconds. */
function fromPlayed(events) {
  const open = new Map();
  const raw = [];
  const close = (key, t) => {
    const n = open.get(key);
    if (!n) return;
    open.delete(key);
    if (t - n.start > 0.005) raw.push({ ...n, end: t });
  };
  for (const ev of events) {
    if (ev.type !== 'on' && ev.type !== 'off') continue;
    const key = `${ev.manual}:${ev.midi}`;
    close(key, ev.t);
    if (ev.type === 'on') open.set(key, { start: ev.t, midi: ev.midi, staff: ev.manual === 'pedal' ? 2 : ev.midi >= 60 ? 0 : 1 });
  }
  if (!raw.length) return null;
  raw.sort((a, b) => a.start - b.start || b.midi - a.midi);

  // The quarter note, guessed from the commonest gap between onsets.
  const gaps = [];
  let prev = -Infinity;
  for (const n of raw) {
    if (n.start - prev > 0.045) {
      if (Number.isFinite(prev)) gaps.push(n.start - prev);
      prev = n.start;
    }
  }
  const tatum = gaps.length ? median(gaps) : 0.6;
  const quarter = clamp(tatum < 0.2 ? tatum * 4 : tatum < 0.42 ? tatum * 2 : tatum, 0.35, 1.5);
  const t0 = raw[0].start;
  const unit = (t) => Math.round(((t - t0) / quarter) * 8) * 6;

  const onsets = [[], [], []];
  for (const n of raw) {
    const list = onsets[n.staff];
    if (!list.length || n.start - list[list.length - 1] > 0.028) list.push(n.start);
  }
  const notes = raw.map((n) => {
    // A detached note is written at its full value, up to the next note on its staff.
    const next = onsets[n.staff].find((t) => t > n.start + 0.028);
    let end = n.end;
    if (next !== undefined && next > end && next - n.start <= (n.end - n.start) * 1.7 + 0.04 * quarter) end = next;
    const on = unit(n.start);
    return { staff: n.staff, pref: null, midi: n.midi, on, off: Math.max(on + 6, unit(end)) };
  });
  let last = 0;
  for (const n of notes) last = Math.max(last, n.off);
  return {
    notes,
    bars: [{ u0: 0, u1: last + WHOLE, num: 4, den: 4 }],
    loose: true,
    secOfUnit: (u) => t0 + (u / Q) * quarter,
  };
}

// ---------------------------------------------------------------------------
// Voices and rhythm
// ---------------------------------------------------------------------------

/**
 * Two voices for one staff: lists of chords { on, off, midis } that never overlap within a
 * voice. Notes with a `pref` go where their track says. The rest are separated by overlap:
 * what starts while a voice is still sounding goes to the other one.
 */
function buildVoices(notes) {
  const voices = [[], []];
  const last = [null, null];
  const place = (v, on, part) => {
    const prev = last[v];
    if (prev && prev.off > on) prev.off = on;
    const midis = [...new Set(part.map((n) => n.midi))].sort((a, b) => b - a);
    const chord = { on, off: Math.min(...part.map((n) => n.off)), midis };
    voices[v].push(chord);
    last[v] = chord;
  };
  let i = 0;
  while (i < notes.length) {
    let j = i;
    while (j < notes.length && notes[j].on === notes[i].on) j++;
    const group = notes.slice(i, j);
    const on = notes[i].on;
    i = j;
    const p0 = group.filter((n) => n.pref === 0);
    const p1 = group.filter((n) => n.pref === 1);
    const free = group.filter((n) => n.pref === null);
    if (p0.length) place(0, on, p0);
    if (p1.length) place(1, on, p1);
    if (!free.length) continue;
    const busy = [Boolean(last[0] && last[0].off > on), Boolean(last[1] && last[1].off > on)];
    const a = free.filter((n) => n.off === free[0].off);
    const b = free.filter((n) => n.off !== free[0].off);
    if (b.length && busy[0] === busy[1]) {
      // Two lengths struck together: two voices, the upper notes above.
      place(0, on, a);
      place(1, on, b);
    } else if (b.length) {
      place(busy[0] ? 1 : 0, on, free);
    } else if (!busy[0] && !busy[1]) {
      const mean = a.reduce((s, n) => s + n.midi, 0) / a.length;
      const nearLower = last[0] && last[1] && last[1].off > on - WHOLE
        && Math.abs(mean - last[1].midis[0]) < Math.abs(mean - last[0].midis[0]);
      place(nearLower ? 1 : 0, on, a);
    } else if (busy[0] && busy[1]) {
      place(last[0].off <= last[1].off ? 0 : 1, on, a);
    } else {
      place(busy[0] ? 1 : 0, on, a);
    }
  }
  for (const voice of voices) {
    voice.forEach((c, k) => {
      const next = voice[k + 1];
      if (c.off - c.on < SHORTEST) c.off = c.on + SHORTEST;
      if (next && (c.off > next.on || next.on - c.off < SHORTEST_REST)) c.off = next.on;   // close hairline gaps
    });
  }
  return voices;
}

function greedy(len) {
  const out = [];
  while (len > 0) {
    const v = (len % 3 === 0 ? BINARY : TRIPLET).find((x) => x <= len);
    if (!v) break;
    out.push(v);
    len -= v;
  }
  return out;
}

/**
 * Split a length starting at `a` into written values. One value if it is one; otherwise
 * reach the next beat first (shortest values first), then take the largest that fit.
 */
function decompose(a, len, barStart, beat) {
  const out = [];
  let guard = 0;
  while (len > 0 && guard++ < 24) {
    if (VALUES.has(len)) {
      out.push(len);
      break;
    }
    const into = mod(a - barStart, beat);
    const toBeat = into === 0 ? 0 : beat - into;
    if (toBeat > 0 && toBeat < len) {
      const fill = greedy(toBeat).reverse();
      if (!fill.length) break;
      out.push(...fill);
      a += toBeat;
      len -= toBeat;
      continue;
    }
    const v = (len % 3 === 0 ? BINARY : TRIPLET).find((x) => x <= len);
    if (!v) break;
    out.push(v);
    a += v;
    len -= v;
  }
  return out;
}

function beatUnits(bar) {
  if (bar.den >= 8 && bar.num % 3 === 0) return (3 * 4 * Q) / bar.den;   // compound meters go in threes
  return Q;
}

/** Key signature (-6 flats .. +6 sharps) whose scale holds the most of the music. */
function estimateKey(notes) {
  const hist = new Array(12).fill(0);
  for (const n of notes) hist[mod(n.midi, 12)] += Math.min(n.off - n.on, WHOLE);
  let best = 0;
  let bestScore = -1;
  for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
    const tonic = mod(k * 7, 12);
    let score = 0;
    for (const step of [0, 2, 4, 5, 7, 9, 11]) score += hist[(tonic + step) % 12];
    if (score > bestScore * 1.0001) {
      bestScore = score;
      best = k;
    }
  }
  return best;
}

function keyAlteration(key, step) {
  if (key > 0) return SHARP_ORDER.indexOf(step) < key ? 1 : 0;
  if (key < 0) return FLAT_ORDER.indexOf(step) < -key ? -1 : 0;
  return 0;
}

/**
 * Spell a MIDI note for a key: the candidate on the line of fifths nearest the key, leaning
 * sharp so that the leading notes of the relative minor come out as sharps.
 */
function spell(midi, key) {
  const base = mod(mod(midi, 12) * 7, 12);
  const centre = key + 2.5;
  let best = null;
  for (const i of [base - 12, base, base + 12]) {
    if (i < -8 || i > 12) continue;       // no double sharps or flats
    if (best === null || Math.abs(i - centre) < Math.abs(best - centre)) best = i;
  }
  const step = FIFTHS_STEP[mod(best + 1, 7)];
  const alt = Math.floor((best + 1) / 7);
  const octave = Math.floor((midi - alt) / 12) - 1;
  return { diatonic: octave * 7 + step, step, alt };
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

/** Lay a score out. Returns null when it has no notes. */
export function layoutScore(score) {
  const written = score?.sheet?.notes?.length && score.sheet.bars?.length;
  const src = written ? fromWritten(score.sheet) : fromPlayed(score?.events || []);
  if (!src || !src.notes.length) return null;
  const { loose, secOfUnit } = src;
  const notes = src.notes.sort((a, b) => a.on - b.on || b.midi - a.midi);
  const firstOn = notes[0].on;
  let lastOff = 0;
  for (const n of notes) lastOff = Math.max(lastOff, n.off);
  let bars = src.bars.filter((b) => b.u1 > firstOn && b.u0 < lastOff);
  if (!bars.length) bars = [{ u0: firstOn, u1: lastOff, num: 4, den: 4 }];
  const barIndexOf = (u) => {
    let lo = 0;
    let hi = bars.length - 1;
    let found = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (bars[mid].u0 <= u) {
        found = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return found;
  };

  // --- Items: every written note and rest, per staff and voice ------------------------------
  const items = [];
  for (let staff = 0; staff < 3; staff++) {
    const voices = buildVoices(notes.filter((n) => n.staff === staff));
    voices.forEach((chords, voice) => {
      let cursor = 0;
      let curBar = -1;
      let prevItem = null;
      const rest = (a, b, bi) => {
        if (loose || b - a < SHORTEST_REST) return;
        let u = a;
        for (const dur of decompose(a, b - a, bars[bi].u0, beatUnits(bars[bi]))) {
          items.push({ kind: 'rest', staff, voice, u, dur, bar: bi });
          u += dur;
        }
      };
      for (const c of chords) {
        let a = c.on;
        while (a < c.off) {
          const bi = barIndexOf(a);
          const bar = bars[bi];
          if (bi !== curBar) {
            if (curBar >= 0) rest(cursor, bars[curBar].u1, curBar);
            curBar = bi;
            // Nothing is owed before the piece begins (a pickup has no rests in front of it).
            cursor = bar.u0 <= firstOn && firstOn < bar.u1 ? Math.max(bar.u0, firstOn) : bar.u0;
          }
          rest(cursor, a, bi);
          const b = !loose && bar.u1 > a ? Math.min(c.off, bar.u1) : c.off;
          const parts = decompose(a, b - a, bar.u0, beatUnits(bar));
          let u = a;
          parts.forEach((dur, k) => {
            const item = { kind: 'note', staff, voice, u, dur, bar: bi, midis: c.midis, tie: false, from: null };
            if (prevItem && prevItem.tie) item.from = prevItem;
            item.tie = !loose && !(k === parts.length - 1 && b >= c.off);
            items.push(item);
            prevItem = item;
            u += dur;
          });
          if (prevItem && b >= c.off) prevItem.tie = false;
          cursor = b;
          a = b;
        }
      }
      if (curBar >= 0) rest(cursor, bars[curBar].u1, curBar);
    });
  }
  // Where two voices share a staff, a rest in one while the other is sounding only clutters
  // the page: leave it out (engravers hide such rests too when the voices dovetail).
  {
    const sounding = new Map();             // 'staff:voice:bar' -> note items
    for (const it of items) {
      if (it.kind !== 'note') continue;
      const k = `${it.staff}:${it.voice}:${it.bar}`;
      if (!sounding.has(k)) sounding.set(k, []);
      sounding.get(k).push(it);
    }
    for (let k = items.length - 1; k >= 0; k--) {
      const it = items[k];
      if (it.kind !== 'rest') continue;
      const other = sounding.get(`${it.staff}:${1 - it.voice}:${it.bar}`);
      if (other && other.some((n) => n.u < it.u + it.dur && n.u + n.dur > it.u)) items.splice(k, 1);
    }
  }
  for (const it of items) {
    it.spec = VALUES.get(it.dur) || VALUES.get(BINARY.find((v) => v <= it.dur) || SHORTEST);
    it.beams = it.spec.beams || 0;
    it.beat = Math.floor((it.u - bars[it.bar].u0) / beatUnits(bars[it.bar]));
    if (it.tie) it.to = null;
  }
  for (const it of items) if (it.from) it.from.to = it;

  // Two voices in a bar: the first takes stems up, the second stems down.
  const present = new Map();
  for (const it of items) {
    if (it.kind !== 'note') continue;
    const k = `${it.staff}:${it.bar}`;
    present.set(k, (present.get(k) || 0) | (1 << it.voice));
  }
  for (const it of items) {
    const both = present.get(`${it.staff}:${it.bar}`) === 3;
    it.up = both ? it.voice === 0 : null;
    it.shift = both ? (it.voice === 0 ? -1 : 1) : 0;
  }

  // --- Columns: everything that starts together -----------------------------------------------
  const byUnit = new Map();
  const colAt = (u) => {
    let c = byUnit.get(u);
    if (!c) {
      c = { u, items: [] };
      byUnit.set(u, c);
    }
    return c;
  };
  for (const it of items) colAt(it.u).items.push(it);
  if (!loose) for (const bar of bars) colAt(bar.u0);
  const cols = [...byUnit.values()].sort((a, b) => a.u - b.u);
  let prevBar = null;
  cols.forEach((c, i) => {
    c.bar = barIndexOf(c.u);
    c.barStart = !loose && i > 0 && c.bar !== prevBar;
    prevBar = c.bar;
  });

  // --- Key, spelling, accidentals ---------------------------------------------------------------
  const key = estimateKey(notes);
  const altered = [new Map(), new Map(), new Map()];
  let accMark = null;
  for (const c of cols) {
    const mark = loose ? Math.floor(c.u / WHOLE) : c.bar;
    if (mark !== accMark) {
      accMark = mark;
      for (const m of altered) m.clear();
    }
    c.accidentals = 0;
    c.items.sort((a, b) => a.staff - b.staff || a.voice - b.voice);
    for (const it of c.items) {
      if (it.kind !== 'note') continue;
      it.notes = it.midis.map((midi) => {
        const sp = spell(midi, key);
        const note = { midi, pos: TOP_LINE[it.staff] - sp.diatonic, dotted: Boolean(it.spec.dots) };
        const memory = altered[it.staff];
        const current = memory.has(sp.diatonic) ? memory.get(sp.diatonic) : keyAlteration(key, sp.step);
        if (sp.alt !== current && !it.from) {
          note.acc = sp.alt;
          c.accidentals++;
        }
        memory.set(sp.diatonic, sp.alt);
        return note;
      });
    }
  }

  // --- Which bars are empty on which staff (whole-bar rests) -------------------------------------
  const filled = [0, 1, 2].map(() => new Uint8Array(bars.length));
  for (const it of items) filled[it.staff][it.bar] = 1;

  // --- Natural spacing ------------------------------------------------------------------------------
  cols.forEach((c, i) => {
    const next = cols[i + 1];
    const quarters = next ? (next.u - c.u) / Q : Math.min(4, Math.max(1, ...c.items.map((it) => it.dur / Q)));
    c.gap = clamp(2.75 * Math.sqrt(quarters / 0.25), 2.3, 12);
    c.accPad = c.accidentals ? SHEET.accidentalPad * (c.accidentals > 1 ? 1.6 : 1) : 0;
  });

  // --- Lines ------------------------------------------------------------------------------------------
  const keyWidth = Math.abs(key) * 2.1;
  const musicX = (first) => SHEET.staffX0 + 9.4 + keyWidth + (first && !loose ? 6.2 : 0) + 2.6;
  const lines = [];
  let i = 0;
  while (i < cols.length) {
    const first = lines.length === 0;
    const x0 = musicX(first);
    const avail = SHEET.staffX1 - 1.6 - x0;
    let width = 0;
    let j = i;
    let lastBar = -1;
    while (j < cols.length) {
      const c = cols[j];
      const lead = (j > i && c.barStart ? SHEET.barPad : 0) + c.accPad;
      if (j > i && width + lead + c.gap > avail * 1.12) break;
      if (j > i && c.barStart) lastBar = j;
      width += lead + c.gap;
      j++;
    }
    let end = j;
    if (j < cols.length && lastBar > i && !cols[j].barStart) end = lastBar;
    const lineCols = cols.slice(i, end);
    const final = end >= cols.length;
    let leads = 0;
    let gaps = 0;
    lineCols.forEach((c, k) => {
      leads += (k > 0 && c.barStart ? SHEET.barPad : 0) + c.accPad;
      gaps += c.gap;
    });
    let scale = (avail - leads) / gaps;
    if (final) scale = Math.min(scale, 1.3);
    scale = Math.max(scale, 0.3);
    let x = x0;
    const barlines = [];
    const spans = [];   // each bar's stretch of this line, and whether the whole bar is on it
    let span = loose ? null : { bar: lineCols[0].bar, x0: x - 1.2, whole: i === 0 || cols[i].barStart };
    const lineIndex = lines.length;
    const lineItems = [];
    lineCols.forEach((c, k) => {
      if (k > 0 && c.barStart) {
        const bx = x + SHEET.barPad * 0.3;
        barlines.push(bx);
        if (span) spans.push({ ...span, x1: bx });
        span = { bar: c.bar, x0: bx, whole: true };
        x += SHEET.barPad;
      }
      x += c.accPad;
      c.x = x;
      for (const it of c.items) {
        it.x = x;
        it.line = lineIndex;
        lineItems.push(it);
      }
      x += c.gap * scale;
    });
    const endX = final ? Math.min(x, SHEET.staffX1) : SHEET.staffX1;
    const closes = !loose && (final || cols[end]?.barStart);
    if (span) spans.push({ ...span, x1: endX, whole: span.whole && closes });
    lines.push({
      index: lineIndex,
      cols: lineCols,
      items: lineItems,
      tStart: secOfUnit(lineCols[0].u),
      first,
      final,
      barlines,
      endX,
      endBar: Boolean(closes),
      rests: spans
        .filter((s) => s.whole)
        .flatMap((s) => [0, 1, 2].filter((st) => !filled[st][s.bar]).map((st) => ({ staff: st, x: (s.x0 + s.x1) / 2 }))),
    });
    i = end;
  }

  return {
    key,
    meter: loose ? null : { num: bars[0].num, den: bars[0].den },
    hasBars: !loose,
    lines,
    pages: Math.ceil(lines.length / SHEET.linesPerPage),
    keySignature: {
      sharps: key > 0,
      count: Math.abs(key),
      positions: (key > 0 ? SHARP_POS : FLAT_POS).slice(0, Math.abs(key)),
    },
    noteCount: notes.length,
  };
}

/** The two-page spread that holds time `sec`: { spread, line }. */
export function spreadAt(layout, sec) {
  let line = 0;
  for (let i = 0; i < layout.lines.length; i++) {
    if (layout.lines[i].tStart <= sec) line = i;
    else break;
  }
  return { spread: Math.floor(line / SHEET.linesPerPage / 2), line };
}
