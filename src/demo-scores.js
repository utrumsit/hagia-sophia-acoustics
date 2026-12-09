/**
 * Built-In Extended Cathedral Organ Concert Performances (Zero Audio Files)
 *
 * Each event: { t: seconds, type: 'on'|'off'|'swell'|'preset'|'stops'|'clapper', manual?, midi?, value?, preset? }
 */

import { BACH_SCORES } from './scores/bach.js';
import { BAROQUE_SCORES } from './scores/baroque.js';
import { SYMPHONIC_SCORES } from './scores/symphonic.js';

export const REGISTRATION_PRESETS = {
  fonds: {
    name: "Fonds 8' & 4'",
    stops: [
      'great_principal8',
      'great_flute8',
      'great_prestant4',
      'swell_bourdon8',
      'swell_flute4',
      'pedal_soubasse16',
      'pedal_principal8',
    ],
    couplers: { swellToGreat: true, greatToPedal: false, swellToPedal: false },
    tremulant: false,
    swell: 0.72,
  },
  pleinJeu: {
    name: 'Plein-Jeu',
    stops: [
      'great_montre16',
      'great_principal8',
      'great_prestant4',
      'great_doublette2',
      'great_pleinjeu',
      'swell_bourdon8',
      'swell_flute4',
      'pedal_contrebasse16',
      'pedal_soubasse16',
      'pedal_principal8',
    ],
    couplers: { swellToGreat: true, greatToPedal: true, swellToPedal: false },
    tremulant: false,
    swell: 0.85,
  },
  celeste: {
    name: 'Récit Céleste',
    stops: [
      'swell_bourdon8',
      'swell_gambe8',
      'swell_celeste8',
      'pedal_soubasse16',
    ],
    couplers: { swellToGreat: true, greatToPedal: false, swellToPedal: true },
    tremulant: true,
    swell: 0.42,
  },
  trompette: {
    name: 'Grand Jeu (Reeds)',
    stops: [
      'great_principal8',
      'great_prestant4',
      'great_trompette8',
      'swell_bourdon8',
      'swell_hautbois8',
      'pedal_contrebasse16',
      'pedal_bombarde16',
    ],
    couplers: { swellToGreat: true, greatToPedal: false, swellToPedal: false },
    tremulant: false,
    swell: 0.90,
  },
  tutti: {
    name: 'Grand Tutti',
    stops: [
      'great_montre16',
      'great_principal8',
      'great_flute8',
      'great_prestant4',
      'great_doublette2',
      'great_pleinjeu',
      'great_trompette8',
      'swell_bourdon8',
      'swell_gambe8',
      'swell_flute4',
      'swell_hautbois8',
      'pedal_soubasse32',
      'pedal_contrebasse16',
      'pedal_soubasse16',
      'pedal_principal8',
      'pedal_bombarde16',
    ],
    couplers: { swellToGreat: true, greatToPedal: true, swellToPedal: true },
    tremulant: false,
    swell: 1.0,
  },
  clear: {
    name: 'Clear All',
    stops: [],
    couplers: { swellToGreat: false, greatToPedal: false, swellToPedal: false },
    tremulant: false,
    swell: 0.72,
  },
};

function addNote(events, manual, midi, start, dur) {
  events.push({ t: start, type: 'on', manual, midi });
  events.push({ t: start + dur, type: 'off', manual, midi });
}

function addChord(events, manual, midis, start, dur) {
  for (const m of midis) addNote(events, manual, m, start, dur);
}

function addArp(events, manual, notes, start, step, duty = 0.72) {
  let t = start;
  const noteDur = Math.max(0.035, step * duty);
  for (const m of notes) {
    addNote(events, manual, m, t, noteDur);
    t += step;
  }
  return t;
}

/**
 * 1. Bach — Toccata in D Minor (BWV 565 Extended Concert Performance, ~52s)
 *    Opening mordents -> Diminished-7th tower -> Prestissimo Baroque passagework
 *    with Great/Swell echo dialogue -> Pedal solo pillars -> Grand Tutti Picardie finale!
 */
function buildBachToccata() {
  const ev = [];
  ev.push({ t: 0, type: 'preset', preset: 'pleinJeu' });

  const mordentPhrase = (t0, baseA, speed = 1.0) => {
    const s = (d) => d * speed;
    const oct = (n) => [n, n - 12];
    addChord(ev, 'great', oct(baseA), t0, s(0.11));
    addChord(ev, 'great', oct(baseA - 2), t0 + s(0.11), s(0.11));
    addChord(ev, 'great', oct(baseA), t0 + s(0.22), s(0.88));

    let t = t0 + s(1.12);
    for (const n of [baseA - 2, baseA - 4, baseA - 5, baseA - 7]) {
      addChord(ev, 'great', oct(n), t, s(0.13));
      t += s(0.13);
    }
    addChord(ev, 'great', oct(baseA - 8), t, s(0.30));
    addChord(ev, 'great', oct(baseA - 7), t + s(0.31), s(1.05));
    return t + s(1.65);
  };

  // --- Section I: The Three Iconic Opening Mordents ---
  let t = 0.2;
  t = mordentPhrase(t, 81, 0.94); // A5+A4
  t = mordentPhrase(t, 69, 1.00); // A4+A3
  t = mordentPhrase(t, 57, 1.06); // A3+A2

  // --- Section II: Diminished-Seventh Tower over Pedal D ---
  ev.push({ t: t - 0.12, type: 'preset', preset: 'tutti' });
  addNote(ev, 'pedal', 38, t, 5.2); // D2 (32' + 16' Bombarde!)
  const dimNotes = [49, 52, 55, 58, 61, 64, 67, 70]; // C# E G Bb C# E G Bb
  let td = t + 0.30;
  for (let i = 0; i < dimNotes.length; i++) {
    addNote(ev, 'great', dimNotes[i], td, 3.1 - i * 0.16);
    td += 0.17;
  }
  t += 3.55;
  addChord(ev, 'great', [50, 57, 62, 65, 69], t, 0.95); // Dm
  addChord(ev, 'great', [50, 57, 62, 66, 69, 74], t + 1.0, 1.35); // D major resolution
  t += 2.65;

  // --- Section III: Prestissimo Baroque 16th Passagework (Crisp Baroque Principal Chorus + Swell Echo!) ---
  // Drop heavy 16' Montre on rapid manual runs so every single note speaks like etched stone!
  ev.push({ t: t - 0.08, type: 'preset', preset: 'pleinJeu' });
  ev.push({ t: t - 0.06, type: 'stops', stops: [
    'great_principal8', 'great_prestant4', 'great_doublette2', 'great_pleinjeu',
    'swell_bourdon8', 'swell_flute4', 'pedal_contrebasse16', 'pedal_principal8',
  ] });
  const step = 0.135;

  // Descending D-minor broken figuration on Great over sustained Pedal D
  addNote(ev, 'pedal', 38, t, step * 16 - 0.05);
  const run1 = [
    74, 69, 77, 69, 76, 69, 74, 69,
    73, 69, 76, 69, 74, 69, 73, 69,
  ];
  t = addArp(ev, 'great', run1, t, step, 0.72);

  // Echo phrase an octave lower on Swell (manual contrast!)
  ev.push({ t: t - 0.02, type: 'swell', value: 0.65 });
  addNote(ev, 'pedal', 36, t, step * 16 - 0.05); // Pedal C
  const run2 = [
    67, 62, 70, 62, 69, 62, 67, 62,
    65, 60, 69, 60, 67, 60, 65, 60,
  ];
  t = addArp(ev, 'swell', run2, t, step, 0.72);

  // Back to Great: urgent rising sequence over descending Baroque bass
  ev.push({ t: t - 0.02, type: 'swell', value: 0.90 });
  const seqBars = [
    { ped: 34, notes: [62, 65, 70, 65, 74, 70, 65, 62] }, // Bb
    { ped: 33, notes: [61, 64, 69, 64, 73, 69, 64, 61] }, // A
    { ped: 31, notes: [58, 62, 67, 62, 70, 67, 62, 58] }, // Gm
    { ped: 33, notes: [57, 61, 64, 69, 64, 69, 73, 76] }, // A7 climb!
  ];
  for (const bar of seqBars) {
    addNote(ev, 'pedal', bar.ped, t, step * 8 - 0.05);
    t = addArp(ev, 'great', bar.notes, t, step, 0.72);
  }

  // --- Section IV: Dramatic Baroque Pedal Solo & Manual Interjections ---
  ev.push({ t: t - 0.05, type: 'preset', preset: 'trompette' });
  const pStep = 0.175;
  // Thunderous Bombarde 16' pedal scale!
  t = addArp(ev, 'pedal', [38, 40, 41, 43, 45, 43, 41, 40], t, pStep, 0.78);
  addChord(ev, 'great', [50, 57, 62, 65, 69], t, 0.72);
  addNote(ev, 'pedal', 38, t, 0.72);
  t += 0.88;

  t = addArp(ev, 'pedal', [33, 35, 37, 38, 40, 38, 37, 33], t, pStep, 0.78);
  addChord(ev, 'great', [49, 55, 61, 64, 69], t, 0.72);
  addNote(ev, 'pedal', 33, t, 0.72);
  t += 0.94;

  // --- Section V: Virtuosic Cascade into Grand Tutti Cathedral Finale ---
  ev.push({ t: t - 0.08, type: 'preset', preset: 'tutti' });
  const fastRun = [
    74, 73, 74, 76, 77, 76, 74, 73,
    74, 69, 70, 69, 67, 65, 64, 62,
    61, 62, 64, 65, 67, 69, 70, 73,
  ];
  addNote(ev, 'pedal', 33, t, fastRun.length * 0.125); // Dominant A pedal point!
  t = addArp(ev, 'great', fastRun, t, 0.125, 0.74);

  // Towering Baroque cadence chords (iv6 -> V4-3 -> V7 -> i -> iv -> I Picardie!)
  const finaleChords = [
    { ped: 31, man: [50, 55, 58, 62, 67, 70], dur: 1.05 }, // Gm
    { ped: 33, man: [50, 57, 62, 65, 69, 74], dur: 0.95 }, // Dm/A
    { ped: 33, man: [49, 55, 61, 64, 69, 73], dur: 1.25 }, // A7
    { ped: 38, man: [50, 57, 62, 65, 69, 74], dur: 1.35 }, // Dm
    { ped: 38, man: [50, 55, 58, 62, 67, 70], dur: 1.45 }, // Gm/D (plagal gravity)
    { ped: 38, man: [50, 57, 62, 66, 69, 74], dur: 3.60 }, // D MAJOR TUTTI FINALE!
  ];
  for (const ch of finaleChords) {
    addNote(ev, 'pedal', ch.ped, t, ch.dur);
    addChord(ev, 'great', ch.man, t, ch.dur - 0.04);
    t += ch.dur + 0.04;
  }

  return {
    id: 'bach_toccata',
    title: 'Bach — Toccata in D Minor (Extended, ~44s)',
    duration: t + 3.2,
    events: ev.sort((a, b) => a.t - b.t),
  };
}

/**
 * 2. Cathedral Chorale Prelude & 3 Variations in G Major (~54s)
 *    Verse 1: Warm Fonds 8' & 4' 4-voice chorale
 *    Verse 2: Expressive Swell Hautbois/Céleste solo with Tremulant
 *    Verse 3: Triumphant Plein-Jeu chorus with walking pedal & plagal Amen
 */
function buildBaroqueChorale() {
  const ev = [];
  let t = 0.2;

  // --- Verse 1: Fonds 8' & 4' (Noble 4-Voice Chorale) ---
  ev.push({ t: 0, type: 'preset', preset: 'fonds' });
  const verse1 = [
    [43, [55, 59, 62, 67], 1.45], // G
    [42, [54, 57, 62, 66], 1.30], // D/F#
    [40, [55, 59, 64, 67], 1.45], // Em
    [47, [54, 59, 62, 66], 1.30], // Bm
    [48, [55, 60, 64, 67], 1.45], // C
    [43, [55, 59, 62, 67], 1.30], // G
    [45, [55, 60, 64, 69], 1.25], // Am7
    [38, [54, 57, 62, 66], 1.65], // D (half cadence)
    [40, [55, 59, 64, 71], 1.35], // Em
    [45, [57, 60, 64, 69], 1.30], // Am
    [38, [57, 60, 66, 69], 1.35], // D7
    [43, [55, 59, 62, 67], 2.15], // G
  ];
  for (const [ped, man, dur] of verse1) {
    addNote(ev, 'pedal', ped, t, dur - 0.05);
    addChord(ev, 'great', man, t, dur - 0.06);
    t += dur;
  }

  // --- Verse 2: Intimate Récit Expressif Variation (Swell Solo + Tremulant + Swell Box Breathing) ---
  t += 0.45;
  ev.push({ t: t - 0.1, type: 'preset', preset: 'celeste' });
  ev.push({ t: t - 0.05, type: 'swell', value: 0.35 });

  // Gentle Swell breathing curve across verse 2
  for (let i = 0; i <= 16; i++) {
    const wave = 0.35 + 0.40 * Math.sin((i / 16) * Math.PI);
    ev.push({ t: t + i * 1.0, type: 'swell', value: wave });
  }

  const verse2 = [
    // [pedal, innerChord, melodyNotes[], beatDur]
    { ped: 43, acc: [55, 59, 62], mel: [67, 69, 71, 74], beat: 0.55 },
    { ped: 42, acc: [54, 57, 62], mel: [72, 71, 69, 66], beat: 0.55 },
    { ped: 40, acc: [55, 59, 64], mel: [67, 71, 74, 76], beat: 0.55 },
    { ped: 47, acc: [54, 59, 62], mel: [74, 71, 69, 66], beat: 0.55 },
    { ped: 48, acc: [55, 60, 64], mel: [67, 72, 71, 69], beat: 0.55 },
    { ped: 45, acc: [55, 60, 64], mel: [67, 64, 67, 69], beat: 0.55 },
    { ped: 38, acc: [54, 57, 60], mel: [66, 69, 72, 69], beat: 0.55 },
    { ped: 43, acc: [55, 59, 62], mel: [67], beat: 2.0 },
  ];
  for (const bar of verse2) {
    const barDur = bar.mel.length * bar.beat;
    addNote(ev, 'pedal', bar.ped, t, barDur - 0.04);
    addChord(ev, 'swell', bar.acc, t, barDur - 0.06);
    let tm = t;
    for (const m of bar.mel) {
      addNote(ev, 'swell', m, tm, bar.beat - 0.03);
      tm += bar.beat;
    }
    t += barDur;
  }

  // --- Verse 3: Triumphant Plein-Jeu Grand Chorale & Plagal Amen ---
  t += 0.45;
  ev.push({ t: t - 0.1, type: 'preset', preset: 'pleinJeu' });
  const verse3 = [
    { ped: [43, 45], man: [55, 59, 62, 67, 71], dur: 1.4 },
    { ped: [47, 48], man: [55, 62, 67, 71, 74], dur: 1.4 },
    { ped: [45, 43], man: [55, 60, 64, 69, 72], dur: 1.4 },
    { ped: [42, 38], man: [54, 57, 62, 66, 74], dur: 1.4 },
    { ped: [40, 42], man: [55, 59, 64, 67, 76], dur: 1.4 },
    { ped: [43, 45], man: [55, 59, 62, 67, 74], dur: 1.4 },
    { ped: [36],     man: [55, 60, 64, 67, 72], dur: 1.6 }, // C (Plagal subdominant)
    { ped: [36],     man: [55, 60, 63, 67, 72], dur: 1.6 }, // Cm (cathedral pathos!)
    { ped: [31],     man: [55, 59, 62, 67, 71, 74], dur: 3.4 }, // G majestic Amen!
  ];
  for (const bar of verse3) {
    const pDur = bar.dur / bar.ped.length;
    bar.ped.forEach((p, idx) => addNote(ev, 'pedal', p, t + idx * pDur, pDur - 0.04));
    addChord(ev, 'great', bar.man, t, bar.dur - 0.05);
    t += bar.dur;
  }

  return {
    id: 'baroque_chorale',
    title: 'Cathedral Chorale & Variations in G (~54s)',
    duration: t + 3.0,
    events: ev.sort((a, b) => a.t - b.t),
  };
}

/**
 * 3. French Symphonic Cathedral Fantasy — Widor / Vierne Style (~60s)
 *    Section I: Hushed Récit Céleste Adagio (closed shutters -> golden glow)
 *    Section II: Shimmering French Toccata arpeggios with broad Pedal theme
 *    Section III: Blazing Grand Tutti Trompette & Bombarde 16'/32' finale!
 */
function buildSymphonicCrescendo() {
  const ev = [];
  let t = 0.2;

  // --- Section I: Adagio Mystique (Récit Céleste, Swell Box gently swelling) ---
  ev.push({ t: 0, type: 'preset', preset: 'celeste' });
  ev.push({ t: 0.02, type: 'swell', value: 0.14 });

  for (let i = 0; i <= 24; i++) {
    ev.push({ t: 0.3 + i * 0.72, type: 'swell', value: 0.14 + (i / 24) * 0.62 });
  }

  const adagioChords = [
    [36, [48, 55, 60, 64, 67], 2.5], // Cmaj
    [36, [48, 53, 57, 60, 65], 2.4], // F/C
    [33, [48, 52, 57, 60, 64], 2.4], // Am
    [35, [50, 55, 59, 62, 67], 2.4], // G/B
    [36, [52, 55, 60, 64, 71], 2.5], // Cmaj7
    [38, [53, 57, 60, 65, 69], 2.4], // Dm7
    [31, [50, 55, 59, 62, 65], 2.5], // G7
  ];
  for (const [ped, man, dur] of adagioChords) {
    addNote(ev, 'pedal', ped, t, dur - 0.05);
    addChord(ev, 'swell', man, t, dur - 0.06);
    t += dur;
  }

  // --- Section II: French Carillon Toccata (Fonds -> Plein-Jeu over Broad Pedal Melody) ---
  ev.push({ t: t - 0.08, type: 'preset', preset: 'pleinJeu' });
  ev.push({ t: t - 0.04, type: 'swell', value: 0.82 });

  const step = 0.125; // Crisp 16th-note cathedral toccata ripple
  const toccataBars = [
    // [pedalNote, rhPattern (4 notes repeated 4x = 16 steps)]
    { ped: 36, pat: [60, 64, 67, 72] }, // C
    { ped: 36, pat: [60, 64, 67, 72] }, // C
    { ped: 40, pat: [59, 64, 67, 71] }, // Em
    { ped: 41, pat: [60, 65, 69, 72] }, // F
    { ped: 38, pat: [62, 65, 69, 74] }, // Dm
    { ped: 43, pat: [62, 67, 71, 74] }, // G
    { ped: 45, pat: [60, 64, 69, 72] }, // Am
    { ped: 43, pat: [62, 65, 67, 71] }, // G7
    { ped: 36, pat: [60, 64, 67, 72] }, // C
    { ped: 41, pat: [60, 65, 69, 72] }, // F
    { ped: 42, pat: [60, 66, 69, 72] }, // F#dim7 (French symphonic tension!)
    { ped: 43, pat: [62, 67, 71, 74] }, // G dominant launch!
  ];

  for (let b = 0; b < toccataBars.length; b++) {
    const bar = toccataBars[b];
    if (b === 8) {
      // Pull Trompette & Bombarde as the climax builds!
      ev.push({ t: t - 0.04, type: 'preset', preset: 'trompette' });
    }
    const barDur = step * 16;
    addNote(ev, 'pedal', bar.ped, t, barDur - 0.04);
    for (let rep = 0; rep < 4; rep++) {
      // Add subtle left-hand pulse chord on every beat
      if (rep % 2 === 0) {
        addChord(ev, 'swell', [bar.pat[0] - 12, bar.pat[1] - 12], t, step * 3.0);
      }
      t = addArp(ev, 'great', bar.pat, t, step, 0.70);
    }
  }

  // --- Section III: Grand Tutti Brass Fanfare & Cathedral Finale ---
  ev.push({ t: t - 0.06, type: 'preset', preset: 'tutti' });
  const fanfare = [
    { ped: 36, man: [48, 55, 60, 64, 67, 72], dur: 1.5 }, // C
    { ped: 34, man: [46, 53, 58, 62, 65, 70], dur: 1.5 }, // Bb (modal French majesty!)
    { ped: 33, man: [48, 53, 57, 60, 65, 69], dur: 1.5 }, // F/A
    { ped: 32, man: [48, 53, 56, 60, 65, 68], dur: 1.6 }, // Fm/Ab (spine-tingling!)
    { ped: 31, man: [48, 55, 60, 64, 67, 72], dur: 1.4 }, // C/G
    { ped: 31, man: [50, 55, 59, 62, 65, 71], dur: 1.7 }, // G7
    { ped: 36, man: [48, 55, 60, 64, 67, 72, 76], dur: 4.2 }, // C MAJOR GRAND TUTTI!
  ];
  for (const ch of fanfare) {
    addNote(ev, 'pedal', ch.ped, t, ch.dur);
    addChord(ev, 'great', ch.man, t, ch.dur - 0.04);
    t += ch.dur + 0.04;
  }

  return {
    id: 'symphonic_crescendo',
    title: 'French Symphonic Fantasy — Widor Style (~60s)',
    duration: t + 3.5,
    events: ev.sort((a, b) => a.t - b.t),
  };
}

/**
 * 4. Acoustic Clapper & Cathedral Frequency Decay Test (~16s)
 */
function buildAcousticTest() {
  const ev = [];
  ev.push({ t: 0, type: 'preset', preset: 'pleinJeu' });
  ev.push({ t: 0.15, type: 'clapper' });

  // Staccato single Principal 8' + Prestant 4' note
  addNote(ev, 'great', 69, 3.2, 0.18);

  // Staccato Baroque D-major chord
  addNote(ev, 'pedal', 38, 6.4, 0.22);
  addChord(ev, 'great', [50, 57, 62, 66, 69], 6.4, 0.22);

  // Deep 32' + 16' Pedal acoustic boom test
  ev.push({ t: 9.8, type: 'preset', preset: 'tutti' });
  addNote(ev, 'pedal', 36, 10.0, 0.45);
  addChord(ev, 'great', [48, 55, 60, 64, 67, 72], 10.0, 0.30);

  return {
    id: 'acoustic_test',
    title: 'Acoustic Clapper & Frequency Decay Tour (~16s)',
    duration: 15.5,
    events: ev.sort((a, b) => a.t - b.t),
  };
}

export const DEMO_SCORES = [
  ...BACH_SCORES,
  ...BAROQUE_SCORES,
  ...SYMPHONIC_SCORES,
  buildAcousticTest(),
];
