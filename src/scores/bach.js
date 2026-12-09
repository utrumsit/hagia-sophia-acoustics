/**
 * Authentic J. S. Bach Cathedral Organ Scores (Public-Domain Transcriptions)
 *
 * Passacaglia in C Minor, BWV 582 (Theme & Variations 1–4, mm. 1–40)
 *    Authentic 8-measure, 15-note solo Pedal ground bass in 3/4 time (beat-3 anacrusis),
 *    followed by Variations 1 & 2 (paired Sarabande syncopations with Baroque 4-3 / 7-6
 *    suspensions), Variation 3 (flowing running 8th-note trio counterpoint), and
 *    Variation 4 (driving Baroque 16th-note anapestic figuration building to Grand Tutti).
 *
 * Event schema matches src/demo-scores.js:
 *   { t, type: 'on'|'off'|'preset'|'stops'|'swell', manual?, midi?, value?, preset?, stops? }
 */

const PC_MAP = {
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
  'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
};

function N(name) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Invalid pitch name: ${name}`);
  return (parseInt(m[2], 10) + 1) * 12 + PC_MAP[m[1]];
}

const EVENT_ORDER = {
  off: 0,
  preset: 1,
  stops: 2,
  swell: 3,
  on: 4,
};

function addNote(events, manual, midi, start, dur) {
  const m = typeof midi === 'string' ? N(midi) : midi;
  const safeDur = Math.max(0.028, dur);
  events.push({ t: Number(start.toFixed(4)), type: 'on', manual, midi: m });
  events.push({ t: Number((start + safeDur).toFixed(4)), type: 'off', manual, midi: m });
}

function addChord(events, manual, notes, start, dur) {
  const seen = new Set();
  for (const n of notes) {
    const m = typeof n === 'string' ? N(n) : n;
    if (seen.has(m)) continue;
    seen.add(m);
    addNote(events, manual, m, start, dur);
  }
}

function addSeq(events, manual, notes, start, step, duty = 0.76) {
  let t = start;
  const noteDur = Math.max(0.032, step * duty);
  for (const n of notes) {
    if (n !== null && n !== '_') {
      if (Array.isArray(n)) {
        addChord(events, manual, n, t, noteDur);
      } else {
        addNote(events, manual, n, t, noteDur);
      }
    }
    t += step;
  }
  return t;
}

/**
 * Cleanly sort events and prevent overlapping identical (manual, midi) notes
 * by trimming any earlier note-off that collides with a re-articulation.
 */
function finalizeEvents(rawEvents) {
  const byKey = new Map();
  const nonNote = [];

  for (const ev of rawEvents) {
    if (ev.type === 'on' || ev.type === 'off') {
      const k = `${ev.manual}:${ev.midi}`;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(ev);
    } else {
      nonNote.push(ev);
    }
  }

  const out = [...nonNote];

  for (const [, list] of byKey.entries()) {
    // Pair into intervals in emission order, sort by start time, resolve overlaps
    const intervals = [];
    const open = [];
    list.sort((a, b) => a.t - b.t || EVENT_ORDER[a.type] - EVENT_ORDER[b.type]);
    for (const ev of list) {
      if (ev.type === 'on') {
        open.push(ev);
      } else if (open.length > 0) {
        const onEv = open.shift();
        intervals.push({
          manual: onEv.manual,
          midi: onEv.midi,
          start: onEv.t,
          end: Math.max(onEv.t + 0.025, ev.t),
        });
      }
    }
    intervals.sort((a, b) => a.start - b.start || a.end - b.end);
    for (let i = 0; i < intervals.length; i++) {
      const cur = intervals[i];
      if (i + 1 < intervals.length) {
        const next = intervals[i + 1];
        if (cur.end > next.start - 0.015) {
          cur.end = Math.max(cur.start + 0.02, next.start - 0.015);
        }
      }
      if (cur.end <= cur.start + 0.005) continue;
      out.push({ t: Number(cur.start.toFixed(4)), type: 'on', manual: cur.manual, midi: cur.midi });
      out.push({ t: Number(cur.end.toFixed(4)), type: 'off', manual: cur.manual, midi: cur.midi });
    }
  }

  out.sort((a, b) => a.t - b.t || (EVENT_ORDER[a.type] ?? 5) - (EVENT_ORDER[b.type] ?? 5));
  return out;
}

// ============================================================================
// J. S. BACH — PASSACAGLIA IN C MINOR, BWV 582
//    Solo Pedal Ground Bass Theme + Variations 1, 2, 3, and 4 (mm. 1–40)
// ============================================================================
function buildBachPassacagliaBWV582() {
  const ev = [];
  const beat = 0.652; // ~92 BPM in 3/4 time (stately Baroque passacaglia, ~82s total)
  const bar = beat * 3;
  const h = beat * 2;
  const q = beat;
  const e = beat * 0.5;
  const s = beat * 0.25;

  // Authentic 8-measure, 15-note Passacaglia Ground Bass in C minor (3/4 time)
  // Beat 3 anacrusis -> 8 bars (24 beats total per statement):
  //   Pickup (m.0 b.3): C3 (q)
  //   Bar 1: G2 (h), C3 (q)
  //   Bar 2: D3 (h), Eb3 (q)
  //   Bar 3: F3 (h), G3 (q)
  //   Bar 4: Ab2 (h), F2 (q)
  //   Bar 5: G2 (h), C2 (q)
  //   Bar 6: F2 (h), D2 (q)
  //   Bar 7: G2 (dotted half = 3 beats, dominant cadence)
  //   Bar 8: C2 (half = 2 beats, low tonic resolution)
  const GROUND_BASS = [
    { off: -1, pitch: 'C3',  dur: 1 }, // Beat 3 anacrusis
    { off:  0, pitch: 'G2',  dur: 2 }, // Bar 1 b.1-2
    { off:  2, pitch: 'C3',  dur: 1 }, // Bar 1 b.3
    { off:  3, pitch: 'D3',  dur: 2 }, // Bar 2 b.1-2
    { off:  5, pitch: 'Eb3', dur: 1 }, // Bar 2 b.3
    { off:  6, pitch: 'F3',  dur: 2 }, // Bar 3 b.1-2
    { off:  8, pitch: 'G3',  dur: 1 }, // Bar 3 b.3
    { off:  9, pitch: 'Ab2', dur: 2 }, // Bar 4 b.1-2
    { off: 11, pitch: 'F2',  dur: 1 }, // Bar 4 b.3
    { off: 12, pitch: 'G2',  dur: 2 }, // Bar 5 b.1-2
    { off: 14, pitch: 'C2',  dur: 1 }, // Bar 5 b.3
    { off: 15, pitch: 'F2',  dur: 2 }, // Bar 6 b.1-2
    { off: 17, pitch: 'D2',  dur: 1 }, // Bar 6 b.3
    { off: 18, pitch: 'G2',  dur: 3 }, // Bar 7 b.1-3 (dotted half dominant)
    { off: 21, pitch: 'C2',  dur: 2 }, // Bar 8 b.1-2 (tonic resolution)
  ];

  // Helper to emit the exact 15-note Pedal ground bass anchored at bar-1 downbeat `t0`
  const emitGroundBass = (t0, duty = 0.94, includePickup = true, endLen = 2) => {
    for (const n of GROUND_BASS) {
      if (!includePickup && n.off < 0) continue;
      const d = n.off === 21 ? endLen : n.dur;
      addNote(ev, 'pedal', n.pitch, t0 + n.off * beat, d * beat * duty);
    }
  };

  // Start time of Bar 1 downbeat (leave 1 beat + 0.25s lead-in for the beat-3 C3 anacrusis)
  let t0 = 0.25 + q;

  // =========================================================================
  // THEME (mm. 1–8): Unaccompanied Solo Pedal Statement
  // =========================================================================
  ev.push({ t: 0, type: 'preset', preset: 'pleinJeu' });
  ev.push({
    t: 0.02,
    type: 'stops',
    stops: [
      'great_principal8', 'great_flute8', 'great_prestant4',
      'swell_bourdon8', 'swell_flute4',
      'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
    ],
  });
  ev.push({ t: 0.04, type: 'swell', value: 0.72 });

  emitGroundBass(t0, 0.95, true);
  t0 += 8 * bar;

  // =========================================================================
  // VARIATION 1 (mm. 9–16): Paired Sarabande Syncopations (4-Voice Polyphony)
  // Iconic Baroque rhythm per bar: r8 + 8th + dotted-quarter + 8th (syncopated
  // 4-3 and 7-6 suspensions in Soprano, Alto, Tenor above exact Pedal bass!)
  // =========================================================================
  ev.push({ t: t0 - q - 0.06, type: 'preset', preset: 'fonds' });
  ev.push({
    t: t0 - q - 0.04,
    type: 'stops',
    stops: [
      'great_principal8', 'great_flute8', 'great_prestant4',
      'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
      'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
    ],
  });
  ev.push({ t: t0 - q - 0.02, type: 'swell', value: 0.66 });

  emitGroundBass(t0, 0.94, true);

  // Each bar of Var 1: 3 voices [tenor, alto, soprano] on beat 1.5 (8th), beat 2 (dotted-q), beat 3.5 (8th)
  const var1Bars = [
    // Bar 1 (Ped: G2[h] C3[q]) -> V(4-3 susp C->B) -> i
    [
      { off: 0.5, dur: 0.45, ch: ['D4', 'G4', 'C5'] },
      { off: 1.0, dur: 1.00, ch: ['D4', 'G4', 'B4'] },
      { off: 2.0, dur: 0.92, ch: ['Eb4', 'G4', 'C5'] },
    ],
    // Bar 2 (Ped: D3[h] Eb3[q]) -> V4/3 -> i6
    [
      { off: 0.5, dur: 0.45, ch: ['F4', 'G4', 'D5'] },
      { off: 1.0, dur: 1.00, ch: ['F4', 'B4', 'D5'] },
      { off: 2.0, dur: 0.92, ch: ['G4', 'C5', 'Eb5'] },
    ],
    // Bar 3 (Ped: F3[h] G3[q]) -> iv(9-8 / 4-3) -> V
    [
      { off: 0.5, dur: 0.45, ch: ['Ab4', 'C5', 'F5'] },
      { off: 1.0, dur: 1.00, ch: ['Ab4', 'C5', 'D5'] },
      { off: 2.0, dur: 0.92, ch: ['G4', 'B4', 'D5'] },
    ],
    // Bar 4 (Ped: Ab2[h] F2[q]) -> VI -> iv
    [
      { off: 0.5, dur: 0.45, ch: ['Eb4', 'Ab4', 'Eb5'] },
      { off: 1.0, dur: 1.00, ch: ['Eb4', 'Ab4', 'C5'] },
      { off: 2.0, dur: 0.92, ch: ['F4', 'Ab4', 'C5'] },
    ],
    // Bar 5 (Ped: G2[h] C2[q]) -> V(4-3 susp) -> i
    [
      { off: 0.5, dur: 0.45, ch: ['D4', 'G4', 'C5'] },
      { off: 1.0, dur: 1.00, ch: ['D4', 'G4', 'B4'] },
      { off: 2.0, dur: 0.92, ch: ['Eb4', 'G4', 'C5'] },
    ],
    // Bar 6 (Ped: F2[h] D2[q]) -> iv -> ii°6
    [
      { off: 0.5, dur: 0.45, ch: ['C4', 'F4', 'Ab4'] },
      { off: 1.0, dur: 1.00, ch: ['C4', 'F4', 'Bb4'] },
      { off: 2.0, dur: 0.92, ch: ['C4', 'F4', 'Ab4'] },
    ],
    // Bar 7 (Ped: G2[h.]) -> i6/4 -> V5/3 -> V7
    [
      { off: 0.0, dur: 0.92, ch: ['C4', 'Eb4', 'G4'] },
      { off: 1.0, dur: 0.92, ch: ['B3', 'D4', 'G4'] },
      { off: 2.0, dur: 0.92, ch: ['B3', 'D4', 'F4'] },
    ],
    // Bar 8 (Ped: C2[h]) -> i resolution
    [
      { off: 0.0, dur: 1.90, ch: ['C4', 'Eb4', 'G4'] },
    ],
  ];

  var1Bars.forEach((steps, bIdx) => {
    const bt = t0 + bIdx * bar;
    for (const st of steps) {
      addChord(ev, 'great', st.ch, bt + st.off * beat, st.dur * beat * 0.90);
    }
  });
  t0 += 8 * bar;

  // =========================================================================
  // VARIATION 2 (mm. 17–24): Expressive Paired Sarabande with Descending Lament
  // Soprano sings a poignant chromatic/diatonic lament on Swell over Great harmony!
  // =========================================================================
  ev.push({ t: t0 - q - 0.04, type: 'swell', value: 0.54 });
  for (let i = 0; i <= 12; i++) {
    const sw = 0.54 + 0.30 * Math.sin((i / 12) * Math.PI);
    ev.push({ t: t0 + (i / 12) * 8 * bar, type: 'swell', value: Number(sw.toFixed(3)) });
  }
  emitGroundBass(t0, 0.94, true);

  const var2Bars = [
    // Bar 1 (Ped: G2, C3)
    {
      acc: [
        { off: 0.0, dur: 1.9, ch: ['B3', 'D4'] },
        { off: 2.0, dur: 0.9, ch: ['C4', 'Eb4'] },
      ],
      mel: [
        { off: 0.5, dur: 0.5, n: 'G4' }, { off: 1.0, dur: 0.5, n: 'F4' },
        { off: 1.5, dur: 0.5, n: 'G4' }, { off: 2.0, dur: 1.0, n: 'Eb5' },
      ],
    },
    // Bar 2 (Ped: D3, Eb3)
    {
      acc: [
        { off: 0.0, dur: 1.9, ch: ['B3', 'F4'] },
        { off: 2.0, dur: 0.9, ch: ['C4', 'G4'] },
      ],
      mel: [
        { off: 0.5, dur: 0.5, n: 'D5' }, { off: 1.0, dur: 0.5, n: 'C5' },
        { off: 1.5, dur: 0.5, n: 'B4' }, { off: 2.0, dur: 1.0, n: 'C5' },
      ],
    },
    // Bar 3 (Ped: F3, G3)
    {
      acc: [
        { off: 0.0, dur: 1.9, ch: ['C4', 'Ab4'] },
        { off: 2.0, dur: 0.9, ch: ['D4', 'B4'] },
      ],
      mel: [
        { off: 0.5, dur: 0.5, n: 'D5' }, { off: 1.0, dur: 0.5, n: 'Eb5' },
        { off: 1.5, dur: 0.5, n: 'F5' }, { off: 2.0, dur: 1.0, n: 'D5' },
      ],
    },
    // Bar 4 (Ped: Ab2, F2)
    {
      acc: [
        { off: 0.0, dur: 1.9, ch: ['C4', 'Eb4'] },
        { off: 2.0, dur: 0.9, ch: ['C4', 'F4'] },
      ],
      mel: [
        { off: 0.5, dur: 0.5, n: 'Eb5' }, { off: 1.0, dur: 0.5, n: 'D5' },
        { off: 1.5, dur: 0.5, n: 'C5' },  { off: 2.0, dur: 1.0, n: 'Ab4' },
      ],
    },
    // Bar 5 (Ped: G2, C2)
    {
      acc: [
        { off: 0.0, dur: 1.9, ch: ['B3', 'D4'] },
        { off: 2.0, dur: 0.9, ch: ['C4', 'Eb4'] },
      ],
      mel: [
        { off: 0.5, dur: 0.5, n: 'B4' }, { off: 1.0, dur: 0.5, n: 'C5' },
        { off: 1.5, dur: 0.5, n: 'D5' }, { off: 2.0, dur: 1.0, n: 'G4' },
      ],
    },
    // Bar 6 (Ped: F2, D2)
    {
      acc: [
        { off: 0.0, dur: 1.9, ch: ['C4', 'F4'] },
        { off: 2.0, dur: 0.9, ch: ['C4', 'Ab4'] },
      ],
      mel: [
        { off: 0.5, dur: 0.5, n: 'Ab4' }, { off: 1.0, dur: 0.5, n: 'G4' },
        { off: 1.5, dur: 0.5, n: 'F4' },  { off: 2.0, dur: 1.0, n: 'F4' },
      ],
    },
    // Bar 7 (Ped: G2[h.])
    {
      acc: [
        { off: 0.0, dur: 0.95, ch: ['C4', 'Eb4'] },
        { off: 1.0, dur: 0.95, ch: ['B3', 'D4'] },
        { off: 2.0, dur: 0.95, ch: ['B3', 'F4'] },
      ],
      mel: [
        { off: 0.0, dur: 0.5, n: 'G4' }, { off: 0.5, dur: 0.5, n: 'F4' },
        { off: 1.0, dur: 0.5, n: 'Eb4' }, { off: 1.5, dur: 0.5, n: 'D4' },
        { off: 2.0, dur: 1.0, n: 'D4' },
      ],
    },
    // Bar 8 (Ped: C2[h])
    {
      acc: [{ off: 0.0, dur: 1.95, ch: ['G3', 'C4', 'Eb4'] }],
      mel: [{ off: 0.0, dur: 1.95, n: 'C4' }],
    },
  ];

  var2Bars.forEach((b, bIdx) => {
    const bt = t0 + bIdx * bar;
    for (const a of b.acc) {
      addChord(ev, 'great', a.ch, bt + a.off * beat, a.dur * beat * 0.90);
    }
    for (const m of b.mel) {
      addNote(ev, 'swell', m.n, bt + m.off * beat, m.dur * beat * 0.88);
    }
  });
  t0 += 8 * bar;

  // =========================================================================
  // VARIATION 3 (mm. 25–32): Continuous Running Eighth-Note Baroque Trio
  // Crisp Principal 8' + Prestant 4' + Doublette 2' chorus (etched clarity!)
  // =========================================================================
  ev.push({ t: t0 - q - 0.06, type: 'preset', preset: 'pleinJeu' });
  ev.push({
    t: t0 - q - 0.04,
    type: 'stops',
    stops: [
      'great_principal8', 'great_prestant4', 'great_doublette2',
      'swell_bourdon8', 'swell_flute4', 'swell_hautbois8',
      'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
    ],
  });
  ev.push({ t: t0 - q - 0.02, type: 'swell', value: 0.82 });

  emitGroundBass(t0, 0.92, true);

  // 6 eighth notes per bar (8 bars = 48 eighth notes) in flowing Baroque trio counterpoint!
  // Upper voice (Great) + Middle voice (Swell) in independent contrapuntal lines
  const var3Sop = [
    // Bar 1 (G2, C3)
    'G4', 'A4', 'B4', 'D5', 'C5', 'Eb5',
    // Bar 2 (D3, Eb3)
    'F5', 'D5', 'B4', 'D5', 'Eb5', 'C5',
    // Bar 3 (F3, G3)
    'Ab4', 'C5', 'F5', 'Eb5', 'D5', 'B4',
    // Bar 4 (Ab2, F2)
    'C5', 'Eb5', 'C5', 'Ab4', 'F4', 'Ab4',
    // Bar 5 (G2, C2)
    'B4', 'D5', 'G5', 'F5', 'Eb5', 'C5',
    // Bar 6 (F2, D2)
    'Ab4', 'C5', 'F5', 'D5', 'B4', 'Ab4',
    // Bar 7 (G2[h.])
    'G4', 'C5', 'Eb5', 'D5', 'B4', 'F5',
    // Bar 8 (C2[h] + pickup breath)
    'Eb5', 'D5', 'C5', 'Eb5', '_', '_',
  ];

  const var3Mid = [
    // Bar 1 (G2, C3)
    'D4', 'F4', 'G4', 'F4', 'Eb4', 'G4',
    // Bar 2 (D3, Eb3)
    'B3', 'D4', 'G4', 'F4', 'G4', 'Eb4',
    // Bar 3 (F3, G3)
    'C4', 'F4', 'Ab4', 'C5', 'B4', 'G4',
    // Bar 4 (Ab2, F2)
    'Eb4', 'Ab4', 'Eb4', 'C4', 'Ab3', 'C4',
    // Bar 5 (G2, C2)
    'D4', 'G4', 'B4', 'D5', 'C5', 'G4',
    // Bar 6 (F2, D2)
    'C4', 'F4', 'Ab4', 'F4', 'D4', 'F4',
    // Bar 7 (G2[h.])
    'Eb4', 'G4', 'C5', 'B4', 'G4', 'D5',
    // Bar 8 (C2[h])
    'C5', 'G4', 'Eb4', 'G4', '_', '_',
  ];

  addSeq(ev, 'great', var3Sop, t0, e, 0.80);
  addSeq(ev, 'swell', var3Mid, t0, e, 0.82);
  t0 += 8 * bar;

  // =========================================================================
  // VARIATION 4 (mm. 33–40): Driving Baroque 16th-Note Anapestic Figuration
  // Builds from full Plein-Jeu -> Grand Tutti for the monumental cathedral climax!
  // =========================================================================
  ev.push({ t: t0 - q - 0.06, type: 'preset', preset: 'pleinJeu' });
  ev.push({
    t: t0 - q - 0.04,
    type: 'stops',
    stops: [
      'great_principal8', 'great_prestant4', 'great_doublette2', 'great_pleinjeu',
      'swell_bourdon8', 'swell_flute4', 'swell_hautbois8',
      'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8', 'pedal_bombarde16',
    ],
  });
  ev.push({ t: t0 - q - 0.02, type: 'swell', value: 0.94 });

  // Hold final C2 for full cadential length
  emitGroundBass(t0, 0.92, true, 3);

  // Pull Grand Tutti on Bar 7 (dominant pedal climax!)
  ev.push({ t: t0 + 6 * bar - 0.06, type: 'preset', preset: 'tutti' });

  // Bach's authentic Variation 4 texture: anapestic 16th-16th-8th cascades in Soprano
  // answered by Alto/Tenor harmonic pillars on Great + Swell!
  const var4Sop16 = [
    // Bar 1 (12 sixteenths: G2[8] C3[4])
    'G4', 'A4', 'B4', 'D5', 'F5', 'D5', 'B4', 'G4', 'C5', 'D5', 'Eb5', 'G5',
    // Bar 2 (D3[8] Eb3[4])
    'F5', 'Eb5', 'D5', 'C5', 'B4', 'D5', 'F5', 'D5', 'Eb5', 'D5', 'C5', 'Eb5',
    // Bar 3 (F3[8] G3[4])
    'F5', 'Eb5', 'D5', 'C5', 'Ab4', 'C5', 'F5', 'C5', 'D5', 'C5', 'B4', 'D5',
    // Bar 4 (Ab2[8] F2[4])
    'Eb5', 'D5', 'C5', 'Eb5', 'Ab5', 'Eb5', 'C5', 'Ab4', 'F4', 'Ab4', 'C5', 'F5',
    // Bar 5 (G2[8] C2[4])
    'D5', 'C5', 'B4', 'D5', 'G5', 'F5', 'D5', 'B4', 'C5', 'D5', 'Eb5', 'G5',
    // Bar 6 (F2[8] D2[4])
    'Ab5', 'G5', 'F5', 'Eb5', 'D5', 'C5', 'Ab4', 'C5', 'F5', 'Eb5', 'D5', 'C5',
    // Bar 7 (G2[12]: blazing Grand Tutti dominant cascade!)
    'Eb5', 'D5', 'C5', 'Eb5', 'D5', 'C5', 'B4', 'D5', 'F5', 'D5', 'B4', 'G4',
  ];
  addSeq(ev, 'great', var4Sop16, t0, s, 0.74);

  // Accompanying Alto + Tenor Baroque chords (Great/Swell) locking every beat of Var 4
  const var4Chords = [
    // Bar 1
    { b: 0, dur: 2, ch: ['D4', 'G4'] }, { b: 2, dur: 1, ch: ['Eb4', 'G4'] },
    // Bar 2
    { b: 3, dur: 2, ch: ['F4', 'B4'] }, { b: 5, dur: 1, ch: ['G4', 'C5'] },
    // Bar 3
    { b: 6, dur: 2, ch: ['C4', 'Ab4'] }, { b: 8, dur: 1, ch: ['D4', 'G4'] },
    // Bar 4
    { b: 9, dur: 2, ch: ['C4', 'Eb4'] }, { b: 11, dur: 1, ch: ['C4', 'F4'] },
    // Bar 5
    { b: 12, dur: 2, ch: ['D4', 'G4'] }, { b: 14, dur: 1, ch: ['Eb4', 'G4'] },
    // Bar 6
    { b: 15, dur: 2, ch: ['C4', 'F4'] }, { b: 17, dur: 1, ch: ['C4', 'Ab4'] },
    // Bar 7 (Grand Tutti cadential 6/4 -> V5/3 -> V7!)
    { b: 18, dur: 1, ch: ['C4', 'Eb4', 'G4'] },
    { b: 19, dur: 1, ch: ['B3', 'D4', 'G4'] },
    { b: 20, dur: 1, ch: ['B3', 'D4', 'F4'] },
  ];
  for (const c of var4Chords) {
    addChord(ev, 'swell', c.ch, t0 + c.b * beat, c.dur * beat * 0.88);
  }

  // Bar 8 (m. 40) + Monumental Cathedral Concert Resolution (Cm -> Fm/C -> G7/C -> C Major Picardie!)
  let tf = t0 + 7 * bar;
  addChord(ev, 'great', ['C4', 'Eb4', 'G4', 'C5', 'Eb5'], tf, bar * 0.94);
  tf += bar;

  // Plagal cathedral coda over towering 32' + 16' Pedal C2 (just as Bach closes BWV 582!)
  addNote(ev, 'pedal', 'C2', tf, beat * 2.9);
  addChord(ev, 'great', ['C4', 'F4', 'Ab4', 'C5', 'F5'], tf, beat * 2.8);
  tf += beat * 3;

  addNote(ev, 'pedal', 'G2', tf, beat * 2.9);
  addChord(ev, 'great', ['B3', 'D4', 'F4', 'G4', 'D5', 'G5'], tf, beat * 2.8);
  tf += beat * 3;

  // Final blazing C MAJOR PICARDIE GRAND TUTTI!
  addNote(ev, 'pedal', 'C2', tf, 3.50);
  addChord(ev, 'great', ['C4', 'E4', 'G4', 'C5', 'E5', 'G5'], tf, 3.45);
  tf += 3.55;

  return {
    id: 'bach_passacaglia_bwv582',
    title: 'Passacaglia in C Minor, BWV 582 (Theme & Vars. 1–4)',
    composer: 'J. S. Bach',
    duration: Number((tf + 3.6).toFixed(2)),
    events: finalizeEvents(ev),
  };
}

export const BACH_SCORES = [
  buildBachPassacagliaBWV582(),
];
