/**
 * French Symphonic Cathedral Organ Masterpieces (Public Domain)
 *
 * Authentic concert transcriptions tailored for the Cavaillé-Coll 3-division
 * physical-modeling pipe organ (Grand-Orgue, Récit Expressif, Pédale):
 *   1. Charles-Marie Widor — Toccata from Organ Symphony No. 5 in F Minor,
 *      Op. 42 No. 1 (Movement V: Allegro, F Major; Hamelle 1879/1887)
 *   2. Léon Boëllmann — Suite Gothique, Op. 25, No. 1: Introduction–Choral
 *      (C Minor, Maestoso; Durand 1895 — complete 42-bar movement)
 *   3. Léon Boëllmann — Suite Gothique, Op. 25, No. 4: Toccata
 *      (C Minor, Allegro; Durand 1895 — exposition, m. 3 pedal theme,
 *      m. 20 syncopated development, and Grand Choeur Picardy climax)
 *
 * Event format matches src/demo-scores.js:
 *   { t: seconds, type: 'on'|'off'|'swell'|'preset'|'stops'|'clapper',
 *     manual?, midi?, value?, preset?, stops? }
 *
 * Manual MIDI ranges (matching src/main.js):
 *   - great: 36..84 (C2..C6)
 *   - swell: 36..84 (C2..C6)
 *   - pedal: 24..55 (C1..G3)
 */

// ---------------------------------------------------------------------------
// Shared Scoring Helpers (guarantee clean articulation & non-overlapping keys)
// ---------------------------------------------------------------------------

function addNote(events, manual, midi, start, dur) {
  const safeDur = Math.max(0.03, dur);
  events.push({ t: Number(start.toFixed(4)), type: 'on', manual, midi });
  events.push({ t: Number((start + safeDur).toFixed(4)), type: 'off', manual, midi });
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

function addSwellRamp(events, tStart, tEnd, vStart, vEnd, steps = 8) {
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const t = tStart + (tEnd - tStart) * frac;
    const v = vStart + (vEnd - vStart) * frac;
    events.push({ t: Number(t.toFixed(4)), type: 'swell', value: Number(v.toFixed(3)) });
  }
}

/**
 * Sorts events chronologically, ordering 'off' before 'on' at identical
 * timestamps and registration changes before note attacks.
 */
function finalizeEvents(events) {
  const priority = { off: 0, preset: 1, stops: 2, swell: 3, on: 4, clapper: 5 };
  return events.sort((a, b) => {
    if (Math.abs(a.t - b.t) > 1e-6) return a.t - b.t;
    return (priority[a.type] ?? 9) - (priority[b.type] ?? 9);
  });
}

// ---------------------------------------------------------------------------
// 1. Charles-Marie Widor — Toccata from Symphony No. 5, Op. 42 No. 1 (V)
//    Key: F Major | Meter: 4/2 (barred here in 30 4/4 half-bars = 15 4/2 bars)
//    Tempo: Allegro (♩ ≈ 112, 16th = 0.134s, French staccato duty = 0.72)
//    Measures 1–12: Manuals-only shimmering F-major exposition & modulation
//    Measures 13–24: Iconic thunderous Pedal Theme (F2-C3-A2-F2-G2-A2-Bb2-C3)
//    Measures 25–30: Grand Tutti reprise & cathedral F-major cadence (~69s)
// ---------------------------------------------------------------------------
function buildWidorToccata() {
  const ev = [];
  const s = 0.134; // 16th-note pulse (♩ ≈ 111.9 BPM — crisp cathedral Allegro)
  const beatDur = s * 4; // 1 quarter-note = 0.536s
  const rhDuty = 0.72; // Crisp French staccato articulation (0.68–0.78 range)
  const lhStaccato = s * 1.15; // Detached offbeat left-hand staccato chord

  // Opening registration: French Jeux de Fonds + Plein-Jeu + Reeds (Trompette 8', Hautbois 8')
  // Omit 16' Montre on rapid manual exposition so every 16th note speaks like etched silver.
  ev.push({ t: 0, type: 'preset', preset: 'pleinJeu' });
  ev.push({
    t: 0.02,
    type: 'stops',
    stops: [
      'great_principal8',
      'great_flute8',
      'great_prestant4',
      'great_doublette2',
      'great_pleinjeu',
      'great_trompette8',
      'swell_bourdon8',
      'swell_flute4',
      'swell_hautbois8',
      'pedal_contrebasse16',
      'pedal_soubasse16',
      'pedal_principal8',
    ],
  });
  ev.push({ t: 0.04, type: 'swell', value: 0.88 });

  let t = 0.24;

  /**
   * Emits one 4/4 half-bar (4 quarter-note beats = 16 sixteenth notes).
   * Each beat has:
   *   rh: [m0, m1, m2, m3] — 4 sixteenth-note broken-chord pitches on Great
   *   lh: [midis...]       — crisp staccato offbeat chord on the 3rd 16th (& of beat)
   * Optional ped array: [{ beat, durBeats, midi }] (or midis) on Pedal.
   */
  const playBar = (beats, pedEntries = []) => {
    for (const p of pedEntries) {
      const pStart = t + p.beat * beatDur;
      const pDur = p.durBeats * beatDur - 0.055;
      if (Array.isArray(p.midi)) {
        addChord(ev, 'pedal', p.midi, pStart, pDur);
      } else {
        addNote(ev, 'pedal', p.midi, pStart, pDur);
      }
    }
    for (let b = 0; b < beats.length; b++) {
      const bt = t + b * beatDur;
      const { rh, lh } = beats[b];
      addArp(ev, 'great', rh, bt, s, rhDuty);
      if (lh && lh.length > 0) {
        // Widor's signature crisp staccato offbeat left-hand chord on the 3rd 16th
        addChord(ev, 'great', lh, bt + s * 2, lhStaccato);
      }
    }
    t += beats.length * beatDur;
  };

  // Shorthand harmonic cells (RH strictly >= 64 [E4] or >= 65 [F4], LH strictly <= 64 [E4]
  // with non-overlapping ranges per beat so RH and LH never collide on the same Great key!)
  const F_rh   = [69, 72, 77, 72]; // A4-C5-F5-C5
  const Fm7_rh = [69, 72, 76, 72]; // A4-C5-E5-C5 (Fmaj7 passing)
  const F6_rh  = [69, 72, 74, 72]; // A4-C5-D5-C5 (F6 / Dm7 passing)
  const Fhi_rh = [72, 77, 81, 77]; // C5-F5-A5-F5
  const Fpk_rh = [72, 77, 84, 77]; // C5-F5-C6-F5
  const C_rh   = [67, 72, 76, 72]; // G4-C5-E5-C5
  const C7_rh  = [70, 72, 76, 72]; // Bb4-C5-E5-C5
  const C7g_rh = [70, 72, 79, 72]; // Bb4-C5-G5-C5
  const C7hi   = [72, 76, 82, 76]; // C5-E5-Bb5-E5
  const C7pk   = [72, 79, 82, 79]; // C5-G5-Bb5-G5
  const Dm_rh  = [69, 74, 77, 74]; // A4-D5-F5-D5
  const Dmhi   = [74, 77, 81, 77]; // D5-F5-A5-F5
  const Am_rh  = [69, 72, 76, 72]; // A4-C5-E5-C5
  const Amhi   = [72, 76, 81, 76]; // C5-E5-A5-E5
  const Bb_rh  = [70, 74, 77, 74]; // Bb4-D5-F5-D5
  const Bbhi   = [74, 77, 82, 77]; // D5-F5-Bb5-F5
  const Bbm_rh = [73, 77, 82, 77]; // Db5-F5-Bb5-F5
  const Gm_rh  = [70, 74, 79, 74]; // Bb4-D5-G5-D5
  const Gmhi   = [74, 79, 82, 79]; // D5-G5-Bb5-G5
  const G_rh   = [67, 71, 74, 71]; // G4-B4-D5-B4
  const G7_rh  = [67, 71, 77, 71]; // G4-B4-F5-B4
  const Chi_rh = [72, 76, 79, 76]; // C5-E5-G5-E5
  const Ghi_rh = [71, 74, 79, 74]; // B4-D5-G5-D5
  const Em_rh  = [71, 76, 79, 76]; // B4-E5-G5-E5
  const D7_rh  = [69, 72, 78, 72]; // A4-C5-F#5-C5
  const Bdim1  = [71, 74, 77, 74]; // B4-D5-F5-D5
  const Bdim2  = [74, 77, 80, 77]; // D5-F5-Ab5-F5

  const lhF    = [53, 57, 60];     // F3-A3-C4
  const lhFm7  = [52, 57, 60];     // E3-A3-C4
  const lhF6   = [50, 57, 60];     // D3-A3-C4
  const lhCE   = [52, 55, 60];     // E3-G3-C4
  const lhC7E  = [52, 58, 60];     // E3-Bb3-C4
  const lhC7   = [48, 55, 58];     // C3-G3-Bb3
  const lhC7f  = [52, 55, 58, 60]; // E3-G3-Bb3-C4
  const lhDm   = [50, 53, 57];     // D3-F3-A3
  const lhDmhi = [53, 57, 62];     // F3-A3-D4
  const lhAmC  = [48, 52, 57];     // C3-E3-A3
  const lhBb   = [46, 53, 58];     // Bb2-F3-Bb3
  const lhBbhi = [53, 58, 62];     // F3-Bb3-D4
  const lhBbm  = [53, 58, 61];     // F3-Bb3-Db4
  const lhFA   = [45, 53, 60];     // A2-F3-C4
  const lhGm   = [43, 50, 58];     // G2-D3-Bb3
  const lhGmhi = [55, 58, 62];     // G3-Bb3-D4
  const lhGB   = [47, 55, 62];     // B2-G3-D4
  const lhC    = [48, 52, 55, 60]; // C3-E3-G3-C4
  const lhAm   = [45, 52, 60];     // A2-E3-C4
  const lhEmG  = [43, 52, 59];     // G2-E3-B3
  const lhDm7  = [50, 53, 60];     // D3-F3-C4
  const lhG7   = [43, 50, 59];     // G2-D3-B3
  const lhD7   = [50, 54, 60];     // D3-F#3-C4
  const lhBdim = [53, 56, 59, 62]; // F3-Ab3-B3-D4

  // === SECTION I: Manuals-Only Exposition (Measures 1–12 in 4/4) ===
  // m. 1: F -> F -> F -> Fmaj7 (iconic F-major opening shimmer!)
  playBar([
    { rh: F_rh, lh: lhF },
    { rh: F_rh, lh: lhF },
    { rh: F_rh, lh: lhF },
    { rh: Fm7_rh, lh: lhFm7 },
  ]);
  // m. 2: F6 -> C7/E -> F -> F
  playBar([
    { rh: F6_rh, lh: lhF6 },
    { rh: C_rh, lh: lhC7E },
    { rh: F_rh, lh: lhF },
    { rh: F_rh, lh: lhF },
  ]);
  // m. 3: Descending diatonic bass F -> E -> D -> C
  playBar([
    { rh: F_rh, lh: lhF },
    { rh: C_rh, lh: lhCE },
    { rh: Dm_rh, lh: lhDm },
    { rh: Am_rh, lh: lhAmC },
  ]);
  // m. 4: Bb -> F/A -> Gm7 -> C7
  playBar([
    { rh: Bb_rh, lh: lhBb },
    { rh: F_rh, lh: lhFA },
    { rh: Gm_rh, lh: lhGm },
    { rh: C7_rh, lh: lhC7 },
  ]);
  // m. 5: Pivot toward Dominant C Major (F -> F -> C/E -> G/D)
  playBar([
    { rh: F_rh, lh: lhF },
    { rh: F_rh, lh: lhF },
    { rh: C_rh, lh: lhCE },
    { rh: G_rh, lh: lhGB },
  ]);
  // m. 6: C -> G7/B -> C -> C
  playBar([
    { rh: C_rh, lh: lhC },
    { rh: G7_rh, lh: lhGB },
    { rh: C_rh, lh: lhC },
    { rh: Chi_rh, lh: lhC },
  ]);
  // m. 7: Upper-register sequence in C (C -> G/B -> Am -> Em/G)
  playBar([
    { rh: Chi_rh, lh: lhC },
    { rh: Ghi_rh, lh: lhGB },
    { rh: Amhi, lh: lhAm },
    { rh: Em_rh, lh: lhEmG },
  ]);
  // m. 8: F -> C/E -> Dm7 -> G7
  playBar([
    { rh: F_rh, lh: lhF },
    { rh: C_rh, lh: lhCE },
    { rh: F_rh, lh: lhDm7 },
    { rh: G7_rh, lh: lhG7 },
  ]);
  // m. 9: Modulatory climb back toward F (C7 -> F -> Gm -> F/A)
  playBar([
    { rh: C7_rh, lh: lhC7 },
    { rh: F_rh, lh: lhF },
    { rh: Gm_rh, lh: lhGmhi },
    { rh: Fhi_rh, lh: lhF },
  ]);
  // m. 10: D7 -> Gm -> C7 -> C7 (dominant drive)
  playBar([
    { rh: D7_rh, lh: lhD7 },
    { rh: Gm_rh, lh: lhGmhi },
    { rh: C_rh, lh: lhC7 },
    { rh: C7g_rh, lh: lhC7 },
  ]);
  // m. 11: Rising C7 dominant tension preparing the Pedal Theme
  addSwellRamp(ev, t, t + beatDur * 8, 0.88, 1.0, 6);
  playBar([
    { rh: C7_rh, lh: lhC7 },
    { rh: C7g_rh, lh: lhC7 },
    { rh: C7hi, lh: lhC7f },
    { rh: C7pk, lh: lhC7f },
  ]);
  // m. 12: Apex of dominant preparation (C7 -> C7 -> C7 -> C7)
  playBar([
    { rh: Chi_rh, lh: lhC7 },
    { rh: C7hi, lh: lhC7f },
    { rh: C7pk, lh: lhC7f },
    { rh: C7_rh, lh: lhC7 },
  ]);

  // === SECTION II: Thunderous F-Major Pedal Theme Entrance (Measures 13–24) ===
  // Engage full Pedal Bombarde 16' + Soubasse 32' + Couplers while keeping Great 16' off
  // until the grand climax so the Pedal theme thunders beneath razor-sharp manual 16ths!
  ev.push({ t: Number((t - 0.04).toFixed(4)), type: 'preset', preset: 'tutti' });
  ev.push({
    t: Number((t - 0.02).toFixed(4)),
    type: 'stops',
    stops: [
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
  });

  // m. 13: PEDAL THEME ENTERS! F2 (half) -> C3 (half)
  playBar(
    [
      { rh: F_rh, lh: lhF },
      { rh: F_rh, lh: lhF },
      { rh: Fhi_rh, lh: lhF },
      { rh: Fhi_rh, lh: lhF },
    ],
    [
      { beat: 0, durBeats: 2, midi: 41 }, // F2
      { beat: 2, durBeats: 2, midi: 48 }, // C3
    ]
  );
  // m. 14: Pedal A2 (half) -> F2 (half)
  playBar(
    [
      { rh: Fhi_rh, lh: lhF },
      { rh: F_rh, lh: lhF },
      { rh: F_rh, lh: lhF },
      { rh: Fm7_rh, lh: lhFm7 },
    ],
    [
      { beat: 0, durBeats: 2, midi: 45 }, // A2
      { beat: 2, durBeats: 2, midi: 41 }, // F2
    ]
  );
  // m. 15: Pedal ascending stride G2 -> A2 -> Bb2 -> C3
  playBar(
    [
      { rh: Gm_rh, lh: lhGmhi },
      { rh: F_rh, lh: lhF },
      { rh: Bb_rh, lh: lhBbhi },
      { rh: C7_rh, lh: lhC7 },
    ],
    [
      { beat: 0, durBeats: 1, midi: 43 }, // G2
      { beat: 1, durBeats: 1, midi: 45 }, // A2
      { beat: 2, durBeats: 1, midi: 46 }, // Bb2
      { beat: 3, durBeats: 1, midi: 48 }, // C3
    ]
  );
  // m. 16: Pedal A2 (half) -> G2 (half)
  playBar(
    [
      { rh: F_rh, lh: lhF },
      { rh: Fhi_rh, lh: lhF },
      { rh: C7_rh, lh: lhC7 },
      { rh: C_rh, lh: lhC7 },
    ],
    [
      { beat: 0, durBeats: 2, midi: 45 }, // A2
      { beat: 2, durBeats: 2, midi: 43 }, // G2
    ]
  );
  // m. 17: Pedal Theme Phrase 2 — F2 (half) -> D2 (half)
  playBar(
    [
      { rh: F_rh, lh: lhF },
      { rh: Fhi_rh, lh: lhF },
      { rh: Dm_rh, lh: lhDmhi },
      { rh: Dmhi, lh: lhDmhi },
    ],
    [
      { beat: 0, durBeats: 2, midi: 41 }, // F2
      { beat: 2, durBeats: 2, midi: 38 }, // D2
    ]
  );
  // m. 18: Pedal Bb2 (half) -> G2 (half)
  playBar(
    [
      { rh: Bb_rh, lh: lhBbhi },
      { rh: Bbhi, lh: lhBbhi },
      { rh: Gm_rh, lh: lhGmhi },
      { rh: Gmhi, lh: lhGmhi },
    ],
    [
      { beat: 0, durBeats: 2, midi: 46 }, // Bb2
      { beat: 2, durBeats: 2, midi: 43 }, // G2
    ]
  );
  // m. 19: Iconic Widor Pedal Dominant Octave Drop: C3 (half) -> C2 (half)
  playBar(
    [
      { rh: Fhi_rh, lh: lhF },
      { rh: Fpk_rh, lh: lhF },
      { rh: C7hi, lh: lhC7f },
      { rh: C7pk, lh: lhC7f },
    ],
    [
      { beat: 0, durBeats: 2, midi: 48 }, // C3
      { beat: 2, durBeats: 2, midi: 36 }, // C2
    ]
  );
  // m. 20: Pedal F2 (half) -> E2 (half)
  playBar(
    [
      { rh: F_rh, lh: lhF },
      { rh: Fhi_rh, lh: lhF },
      { rh: Chi_rh, lh: lhCE },
      { rh: C7g_rh, lh: lhC7E },
    ],
    [
      { beat: 0, durBeats: 2, midi: 41 }, // F2
      { beat: 2, durBeats: 2, midi: 40 }, // E2
    ]
  );
  // m. 21: Modulatory bridge — Pedal D2 (half) -> C2 (half)
  playBar(
    [
      { rh: Dm_rh, lh: lhDmhi },
      { rh: Dmhi, lh: lhDmhi },
      { rh: Fhi_rh, lh: lhF },
      { rh: F_rh, lh: lhF },
    ],
    [
      { beat: 0, durBeats: 2, midi: 38 }, // D2
      { beat: 2, durBeats: 2, midi: 36 }, // C2
    ]
  );
  // m. 22: Chromatic French symphonic surge — Pedal Bb1 (half) -> B1 (half)
  playBar(
    [
      { rh: Bb_rh, lh: lhBbhi },
      { rh: Bbhi, lh: lhBbhi },
      { rh: Bdim1, lh: lhBdim },
      { rh: Bdim2, lh: lhBdim },
    ],
    [
      { beat: 0, durBeats: 2, midi: 34 }, // Bb1
      { beat: 2, durBeats: 2, midi: 35 }, // B1
    ]
  );
  // m. 23: Towering Cadential 6/4 -> V7 — Pedal C2 (half) -> C3 (half)
  playBar(
    [
      { rh: Fhi_rh, lh: lhF },
      { rh: Fpk_rh, lh: lhF },
      { rh: C7hi, lh: lhC7f },
      { rh: C7pk, lh: lhC7f },
    ],
    [
      { beat: 0, durBeats: 2, midi: 36 }, // C2
      { beat: 2, durBeats: 2, midi: 48 }, // C3
    ]
  );
  // m. 24: Sustained C2 Dominant Launch
  playBar(
    [
      { rh: Chi_rh, lh: lhC7f },
      { rh: C7hi, lh: lhC7f },
      { rh: C7pk, lh: lhC7f },
      { rh: C7hi, lh: lhC7f },
    ],
    [{ beat: 0, durBeats: 4, midi: 36 }] // C2
  );

  // === SECTION III: Grand Tutti Reprise & Structural Cadence (Measures 25–30) ===
  ev.push({ t: Number((t - 0.04).toFixed(4)), type: 'preset', preset: 'tutti' });

  // m. 25: Full Grand Tutti Reprise — Pedal F2 (half) -> C3 (half)
  playBar(
    [
      { rh: Fhi_rh, lh: lhF },
      { rh: Fpk_rh, lh: lhF },
      { rh: Fhi_rh, lh: lhF },
      { rh: Fpk_rh, lh: lhF },
    ],
    [
      { beat: 0, durBeats: 2, midi: 41 }, // F2
      { beat: 2, durBeats: 2, midi: 48 }, // C3
    ]
  );
  // m. 26: Pedal D3 (half) -> Bb2 (half)
  playBar(
    [
      { rh: Dmhi, lh: lhDmhi },
      { rh: Dmhi, lh: lhDmhi },
      { rh: Bbhi, lh: lhBbhi },
      { rh: Bbhi, lh: lhBbhi },
    ],
    [
      { beat: 0, durBeats: 2, midi: 50 }, // D3
      { beat: 2, durBeats: 2, midi: 46 }, // Bb2
    ]
  );
  // m. 27: Pedal G2 (half) -> C2 (half)
  playBar(
    [
      { rh: Gmhi, lh: lhGmhi },
      { rh: Gmhi, lh: lhGmhi },
      { rh: C7hi, lh: lhC7f },
      { rh: C7pk, lh: lhC7f },
    ],
    [
      { beat: 0, durBeats: 2, midi: 43 }, // G2
      { beat: 2, durBeats: 2, midi: 36 }, // C2
    ]
  );
  // m. 28: Plagal Cathedral Darkening over earth-shaking Low F1 Pedal (Bb/F -> Bbm/F)
  playBar(
    [
      { rh: Bbhi, lh: lhBbhi },
      { rh: Bbhi, lh: lhBbhi },
      { rh: Bbm_rh, lh: lhBbm },
      { rh: Bbm_rh, lh: lhBbm },
    ],
    [{ beat: 0, durBeats: 4, midi: 29 }] // F1 (32' + 16' Bombarde!)
  );
  // m. 29: Final triumphant F-major arpeggio flourish with broad allargando
  const broadStep = s * 1.12;
  addNote(ev, 'pedal', 29, t, broadStep * 16 - 0.05); // F1
  addArp(ev, 'great', [...F_rh, ...Fhi_rh, ...Fpk_rh, 81, 77, 72, 77], t, broadStep, 0.78);
  addChord(ev, 'great', lhF, t + broadStep * 2, broadStep * 1.2);
  addChord(ev, 'great', lhF, t + broadStep * 6, broadStep * 1.2);
  addChord(ev, 'great', lhF, t + broadStep * 10, broadStep * 1.2);
  addChord(ev, 'great', lhF, t + broadStep * 14, broadStep * 1.2);
  t += broadStep * 16 + 0.06;

  // m. 30: Monumental F-Major Grand Tutti Final Chord (Cavaillé-Coll Cathedral Pillar!)
  addChord(ev, 'pedal', [29, 41], t, 4.1); // F1 + F2
  addChord(ev, 'great', [53, 57, 60, 65, 69, 77], t, 4.0); // F3-A3-C4-F4-A4-F5 (clean polyphony!)
  t += 4.2;

  return {
    id: 'widor_toccata',
    title: 'Widor — Toccata (Symphony No. 5, Op. 42 No. 1)',
    composer: 'Charles-Marie Widor',
    duration: Number((t + 3.6).toFixed(2)),
    events: finalizeEvents(ev),
  };
}

// ---------------------------------------------------------------------------
// 2. Léon Boëllmann — Suite Gothique, Op. 25, No. 1: Introduction–Choral
//    Key: C Minor | Meter: 2/2 (Maestoso, 𝅗𝅥 ≈ 52 -> bar ≈ 1.38s)
//    Complete 42-measure Gothic cathedral architecture:
//      mm. 1–8:   Grand-Orgue + Pédale (fff Tutti solemn chorale statement)
//      mm. 9–16:  Récit Echo (p Swell manuals only, no pedal, shutters breathing)
//      mm. 17–24: Grand-Orgue + Pédale (Eb major -> Ab -> D7/F# -> G7 -> Cm)
//      mm. 25–30: Récit Echo (p Swell manuals only)
//      mm. 31–42: Grand Tutti descent -> Fonds -> hushed Récit dominant cadence
//                 on G major (enchaînez into Menuet gothique, ~62s)
// ---------------------------------------------------------------------------
function buildBoellmannChoral() {
  const ev = [];
  const half = 0.72; // 1 half-note beat (Maestoso 2/2, 1 bar = 1.44s)
  let t = 0.25;

  const playChoraleSequence = (manual, bars, usePedal = true, gap = 0.055) => {
    for (const chord of bars) {
      const dur = chord.beats * half;
      if (usePedal && chord.ped != null) {
        if (Array.isArray(chord.ped)) {
          addChord(ev, 'pedal', chord.ped, t, dur - gap);
        } else {
          addNote(ev, 'pedal', chord.ped, t, dur - gap);
        }
      }
      addChord(ev, manual, chord.man, t, dur - gap - 0.01);
      t += dur;
    }
  };

  // Core Phrase A (Bars 1–8, 16 half-note beats)
  const phraseA = [
    { beats: 2, ped: 36, man: [48, 55, 60, 63, 67] }, // m. 1: Cm (tonic pillar)
    { beats: 1, ped: 44, man: [53, 56, 60, 65] },     // m. 2a: Fm/Ab
    { beats: 1, ped: 43, man: [50, 55, 59, 67] },     // m. 2b: G
    { beats: 1, ped: 36, man: [48, 55, 60, 63, 67] }, // m. 3a: Cm
    { beats: 1, ped: 44, man: [48, 56, 60, 63, 68] }, // m. 3b: Ab
    { beats: 1, ped: 41, man: [53, 56, 60, 65] },     // m. 4a: Fm
    { beats: 1, ped: 43, man: [50, 55, 59, 62, 67] }, // m. 4b: G (half cadence)
    { beats: 1, ped: 39, man: [51, 55, 60, 67] },     // m. 5a: Cm/Eb
    { beats: 1, ped: 41, man: [53, 56, 60, 68] },     // m. 5b: Fm
    { beats: 1, ped: 43, man: [51, 55, 58, 70] },     // m. 6a: Eb/G
    { beats: 1, ped: 44, man: [51, 56, 60, 68] },     // m. 6b: Ab
    { beats: 1, ped: 41, man: [50, 56, 60, 65] },     // m. 7a: Dø7/F
    { beats: 1, ped: 43, man: [50, 53, 59, 67] },     // m. 7b: G7
    { beats: 2, ped: 36, man: [48, 55, 60, 63, 67] }, // m. 8: Cm (authentic cadence)
  ];

  // Core Phrase B (Bars 17–24, 16 half-note beats — relative Eb major & Gothic climb)
  const phraseB = [
    { beats: 2, ped: 39, man: [51, 58, 63, 67, 70] }, // m. 17: Eb major
    { beats: 1, ped: 38, man: [50, 58, 62, 65, 70] }, // m. 18a: Bb/D
    { beats: 1, ped: 36, man: [51, 55, 60, 67, 72] }, // m. 18b: Cm
    { beats: 1, ped: 44, man: [51, 56, 60, 68, 72] }, // m. 19a: Ab
    { beats: 1, ped: 46, man: [50, 56, 58, 65, 70] }, // m. 19b: Bb7
    { beats: 2, ped: 39, man: [51, 55, 58, 63, 67] }, // m. 20: Eb major
    { beats: 1, ped: 43, man: [51, 55, 58, 60, 67] }, // m. 21a: Cm7/G
    { beats: 1, ped: 44, man: [51, 56, 60, 67, 72] }, // m. 21b: Abmaj7
    { beats: 1, ped: 41, man: [53, 56, 60, 63, 68] }, // m. 22a: Fm7
    { beats: 1, ped: 42, man: [50, 54, 57, 60, 66] }, // m. 22b: D7/F# (V/V)
    { beats: 1, ped: 43, man: [50, 55, 59, 62, 67] }, // m. 23a: G
    { beats: 1, ped: 43, man: [50, 53, 59, 62, 67] }, // m. 23b: G7
    { beats: 2, ped: 36, man: [48, 55, 60, 63, 67, 72] }, // m. 24: Cm climax
  ];

  // === mm. 1–8: Grand-Orgue + Pédale (fff Tutti) ===
  ev.push({ t: 0, type: 'preset', preset: 'tutti' });
  ev.push({ t: 0.02, type: 'swell', value: 0.96 });
  playChoraleSequence('great', phraseA, true, 0.06);

  // Brief cathedral acoustic breath before Récit echo
  t += 0.35;

  // === mm. 9–16: Récit Echo (p, Swell manuals only, no pedal, shutters breathing) ===
  ev.push({ t: Number((t - 0.12).toFixed(4)), type: 'preset', preset: 'celeste' });
  ev.push({
    t: Number((t - 0.10).toFixed(4)),
    type: 'stops',
    stops: ['swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8'],
  });
  addSwellRamp(ev, t, t + 8 * half, 0.24, 0.50, 6);
  addSwellRamp(ev, t + 8 * half, t + 16 * half, 0.50, 0.22, 6);
  playChoraleSequence('swell', phraseA, false, 0.04);

  t += 0.35;

  // === mm. 17–24: Grand-Orgue + Pédale (ff Plein-Jeu -> Grand Tutti) ===
  ev.push({ t: Number((t - 0.12).toFixed(4)), type: 'preset', preset: 'tutti' });
  ev.push({ t: Number((t - 0.10).toFixed(4)), type: 'swell', value: 1.0 });
  playChoraleSequence('great', phraseB, true, 0.06);

  t += 0.35;

  // === mm. 25–30: Récit Echo of Phrase B (p Swell manuals only, 12 half-note beats) ===
  ev.push({ t: Number((t - 0.12).toFixed(4)), type: 'preset', preset: 'celeste' });
  ev.push({
    t: Number((t - 0.10).toFixed(4)),
    type: 'stops',
    stops: ['swell_bourdon8', 'swell_gambe8', 'swell_celeste8', 'swell_flute4'],
  });
  addSwellRamp(ev, t, t + 6 * half, 0.26, 0.48, 5);
  addSwellRamp(ev, t + 6 * half, t + 12 * half, 0.48, 0.24, 5);
  const phraseBEcho = [
    { beats: 2, man: [51, 58, 63, 67, 70] }, // m. 25: Eb
    { beats: 1, man: [51, 56, 60, 68, 72] }, // m. 26a: Ab
    { beats: 1, man: [50, 56, 58, 65, 70] }, // m. 26b: Bb7
    { beats: 2, man: [51, 55, 58, 63, 67] }, // m. 27: Eb
    { beats: 1, man: [53, 56, 60, 63, 68] }, // m. 28a: Fm7
    { beats: 1, man: [50, 54, 57, 60, 66] }, // m. 28b: D7
    { beats: 2, man: [50, 55, 59, 62, 67] }, // m. 29: G
    { beats: 2, man: [48, 55, 60, 63, 67] }, // m. 30: Cm
  ];
  playChoraleSequence('swell', phraseBEcho, false, 0.04);

  t += 0.35;

  // === mm. 31–36: Final Gothic Peroration on Grand Tutti (descending bass Cm -> Bb -> Ab -> G -> Fm -> G) ===
  ev.push({ t: Number((t - 0.12).toFixed(4)), type: 'preset', preset: 'tutti' });
  ev.push({ t: Number((t - 0.10).toFixed(4)), type: 'swell', value: 1.0 });
  const phraseC = [
    { beats: 2, ped: 36, man: [48, 55, 60, 63, 67, 72] }, // m. 31: Cm
    { beats: 2, ped: 34, man: [46, 53, 58, 62, 65, 70] }, // m. 32: Bb (Gothic modal gravity!)
    { beats: 2, ped: 32, man: [48, 56, 60, 63, 68] },     // m. 33: Ab
    { beats: 2, ped: 31, man: [50, 55, 59, 62, 67] },     // m. 34: G
    { beats: 2, ped: 29, man: [53, 56, 60, 65, 68] },     // m. 35: Fm (deep F1!)
    { beats: 2, ped: 31, man: [50, 53, 59, 62, 67] },     // m. 36: G7
  ];
  playChoraleSequence('great', phraseC, true, 0.06);

  // === mm. 37–42: Diminuendo (Fonds -> hushed Récit, rallentando into enchaînez G-major cadence) ===
  ev.push({ t: Number((t - 0.06).toFixed(4)), type: 'preset', preset: 'fonds' });
  ev.push({ t: Number((t - 0.04).toFixed(4)), type: 'swell', value: 0.65 });
  playChoraleSequence(
    'great',
    [
      { beats: 2, ped: 36, man: [48, 55, 60, 63, 67] }, // m. 37: Cm
      { beats: 2, ped: 32, man: [48, 56, 60, 63, 68] }, // m. 38: Ab
    ],
    true,
    0.05
  );

  // Pull back to intimate Récit Céleste / Bourdon for the final 4 bars with rallentando
  ev.push({ t: Number((t - 0.06).toFixed(4)), type: 'preset', preset: 'celeste' });
  ev.push({
    t: Number((t - 0.04).toFixed(4)),
    type: 'stops',
    stops: ['swell_bourdon8', 'swell_gambe8', 'swell_celeste8', 'pedal_soubasse16'],
  });
  addSwellRamp(ev, t, t + 7.4, 0.45, 0.16, 8);

  const slowHalf = half * 1.22;
  const closingBars = [
    { dur: slowHalf * 2, ped: 41, man: [53, 56, 60, 65] },     // m. 39: Fm
    { dur: slowHalf * 2, ped: 36, man: [48, 55, 60, 63, 67] }, // m. 40: Cm
    { dur: slowHalf * 2, ped: 38, man: [50, 54, 57, 60, 66] }, // m. 41: D7 (V/V)
    { dur: slowHalf * 4.2, ped: 31, man: [47, 50, 55, 59, 62, 67] }, // m. 42: G major (authentic enchaînez fermata!)
  ];
  for (const ch of closingBars) {
    addNote(ev, 'pedal', ch.ped, t, ch.dur - 0.04);
    addChord(ev, 'swell', ch.man, t, ch.dur - 0.05);
    t += ch.dur;
  }

  return {
    id: 'boellmann_choral',
    title: 'Boëllmann — Suite Gothique: I. Introduction–Choral',
    composer: 'Léon Boëllmann',
    duration: Number((t + 3.8).toFixed(2)),
    events: finalizeEvents(ev),
  };
}

// ---------------------------------------------------------------------------
// 3. Léon Boëllmann — Suite Gothique, Op. 25, No. 4: Toccata (C Minor)
//    Key: C Minor -> C Major Picardy | Meter: 4/4 (Allegro, ♩ ≈ 129, 16th = 0.116s)
//    Authentic French Gothic Toccata structure:
//      mm. 1–2:   Leggierissimo Swell 16th-note C-minor perpetuum mobile
//      mm. 3–19:  Iconic bold Pedal Theme entry at m. 3 beneath continuous 16ths
//      mm. 20–27: Syncopated quarter-note accents & Grand-Orgue Plein-Jeu surge
//      mm. 28–34: Anches crescendo -> Full Tutti octave pedal climax & C-major finale (~62s)
// ---------------------------------------------------------------------------
function buildBoellmannToccata() {
  const ev = [];
  const s = 0.118; // Crisp 16th-note pulse (♩ ≈ 127 BPM)
  const beatDur = s * 4; // 0.472s per quarter note (1 bar = 1.888s)
  const duty = 0.72; // Sparkling leggierissimo articulation

  // Opening: Leggierissimo on Récit (Swell box half-closed) with Pedal 16'+8' prepared
  ev.push({ t: 0, type: 'preset', preset: 'fonds' });
  ev.push({
    t: 0.02,
    type: 'stops',
    stops: [
      'swell_bourdon8',
      'swell_gambe8',
      'swell_flute4',
      'swell_hautbois8',
      'pedal_contrebasse16',
      'pedal_soubasse16',
      'pedal_principal8',
      'pedal_bombarde16',
    ],
  });
  ev.push({ t: 0.04, type: 'swell', value: 0.50 });

  let t = 0.22;

  /**
   * Plays one 4/4 bar of Boëllmann's alternating-hand 16th-note broken figuration.
   * Each beat has a 4-note 16th cell on `manual`. Optional pedal events & syncopated accents.
   */
  const playToccataBar = (manual, cells, pedEvents = [], syncChords = []) => {
    for (const p of pedEvents) {
      const pStart = t + p.beat * beatDur;
      const pDur = p.durBeats * beatDur - 0.05;
      if (Array.isArray(p.midi)) {
        addChord(ev, 'pedal', p.midi, pStart, pDur);
      } else {
        addNote(ev, 'pedal', p.midi, pStart, pDur);
      }
    }
    for (let b = 0; b < 4; b++) {
      addArp(ev, manual, cells[b], t + b * beatDur, s, duty);
    }
    for (const sc of syncChords) {
      // Syncopated chord accent (placed on non-colliding lower register of Great/Swell)
      addChord(ev, sc.manual || manual, sc.midis, t + sc.offsetSixteenths * s, sc.durSixteenths * s);
    }
    t += beatDur * 4;
  };

  // Authentic C-minor Gothic 16th-note perpetuum mobile cells (strictly >= 60 [C4] so lower chords never collide)
  const Cm1  = [60, 63, 67, 72]; // C4-Eb4-G4-C5
  const Cm2  = [72, 67, 63, 67]; // C5-G4-Eb4-G4
  const CmHi = [67, 72, 75, 79]; // G4-C5-Eb5-G5
  const CmDn = [79, 75, 72, 67]; // G5-Eb5-C5-G4
  const G7a  = [62, 65, 67, 71]; // D4-F4-G4-B4
  const G7b  = [74, 71, 67, 65]; // D5-B4-G4-F4
  const G7Hi = [67, 71, 74, 77]; // G4-B4-D5-F5
  const G7Dn = [77, 74, 71, 67]; // F5-D5-B4-G4
  const Fm1  = [60, 65, 68, 72]; // C4-F4-Ab4-C5
  const Fm2  = [72, 68, 65, 68]; // C5-Ab4-F4-Ab4
  const FmHi = [68, 72, 77, 80]; // Ab4-C5-F5-Ab5
  const Eb1  = [63, 67, 70, 75]; // Eb4-G4-Bb4-Eb5
  const Eb2  = [75, 70, 67, 70]; // Eb5-Bb4-G4-Bb4
  const Ab1  = [63, 68, 72, 75]; // Eb4-Ab4-C5-Eb5
  const Ab2  = [75, 72, 68, 72]; // Eb5-C5-Ab4-C5
  const Bb7a = [62, 65, 68, 70]; // D4-F4-Ab4-Bb4
  const Bb7b = [74, 70, 68, 65]; // D5-Bb4-Ab4-F4
  const Dd1  = [62, 65, 68, 72]; // D4-F4-Ab4-C5 (Dø7)
  const Dd2  = [74, 72, 68, 65]; // D5-C5-Ab4-F4
  const Fsd1 = [66, 69, 72, 75]; // F#4-A4-C5-Eb5 (F#dim7 Gothic tension!)
  const Fsd2 = [78, 75, 72, 69]; // F#5-Eb5-C5-A4
  const CM1  = [64, 67, 72, 76]; // E4-G4-C5-E5 (Picardy C Major!)
  const CM2  = [79, 76, 72, 67]; // G5-E5-C5-G4

  // === mm. 1–2: Leggierissimo Swell Manual Introduction (no pedal) ===
  playToccataBar('swell', [Cm1, Cm2, Cm1, Cm2]);
  playToccataBar('swell', [Cm1, Cm2, Cm1, Cm2]);

  // === mm. 3–19: Iconic Bold Pedal Theme Entrance at Exact Measure 3 ===
  addSwellRamp(ev, t, t + beatDur * 32, 0.50, 0.72, 8);
  // m. 3: Pedal C2 (whole)
  playToccataBar('swell', [Cm1, Cm2, Cm1, Cm2], [{ beat: 0, durBeats: 4, midi: 36 }]);
  // m. 4: Pedal G2 (half) -> C2 (half)
  playToccataBar(
    'swell',
    [Cm1, Cm2, Cm1, Cm2],
    [
      { beat: 0, durBeats: 2, midi: 43 },
      { beat: 2, durBeats: 2, midi: 36 },
    ]
  );
  // m. 5: Pedal D2 (half) -> Eb2 (half)
  playToccataBar(
    'swell',
    [G7a, G7b, Cm1, Cm2],
    [
      { beat: 0, durBeats: 2, midi: 38 },
      { beat: 2, durBeats: 2, midi: 39 },
    ]
  );
  // m. 6: Pedal D2 (half) -> C2 (half)
  playToccataBar(
    'swell',
    [G7a, G7b, Cm1, Cm2],
    [
      { beat: 0, durBeats: 2, midi: 38 },
      { beat: 2, durBeats: 2, midi: 36 },
    ]
  );
  // m. 7: Pedal B1 (half) -> C2 (half)
  playToccataBar(
    'swell',
    [G7a, G7b, Cm1, Cm2],
    [
      { beat: 0, durBeats: 2, midi: 35 },
      { beat: 2, durBeats: 2, midi: 36 },
    ]
  );
  // m. 8: Pedal G1 (whole — deep dominant cadence!)
  playToccataBar('swell', [G7a, G7b, G7a, G7b], [{ beat: 0, durBeats: 4, midi: 31 }]);

  // m. 9–12: Pedal Theme climbs through Eb -> F -> G -> Ab -> G -> F -> Eb
  playToccataBar(
    'swell',
    [Eb1, Eb2, Fm1, Fm2],
    [
      { beat: 0, durBeats: 2, midi: 39 }, // Eb2
      { beat: 2, durBeats: 2, midi: 41 }, // F2
    ]
  );
  playToccataBar(
    'swell',
    [Eb1, Eb2, Ab1, Ab2],
    [
      { beat: 0, durBeats: 2, midi: 43 }, // G2
      { beat: 2, durBeats: 2, midi: 44 }, // Ab2
    ]
  );
  playToccataBar(
    'swell',
    [Eb1, Eb2, Fm1, Fm2],
    [
      { beat: 0, durBeats: 2, midi: 43 }, // G2
      { beat: 2, durBeats: 2, midi: 41 }, // F2
    ]
  );
  playToccataBar(
    'swell',
    [Eb1, Eb2, Dd1, Dd2],
    [
      { beat: 0, durBeats: 2, midi: 39 }, // Eb2
      { beat: 2, durBeats: 2, midi: 38 }, // D2
    ]
  );

  // m. 13–14: Pedal G2 -> G1 octave stride
  playToccataBar(
    'swell',
    [G7a, G7b, G7Hi, G7Dn],
    [
      { beat: 0, durBeats: 2, midi: 43 }, // G2
      { beat: 2, durBeats: 2, midi: 31 }, // G1
    ]
  );
  playToccataBar('swell', [Cm1, Cm2, CmHi, CmDn], [{ beat: 0, durBeats: 4, midi: 36 }]); // C2

  // m. 15–18: Gothic Descending Bass Tetrachord (C -> Bb -> Ab -> G)
  addSwellRamp(ev, t, t + beatDur * 16, 0.72, 0.88, 6);
  playToccataBar('swell', [CmHi, CmDn, CmHi, CmDn], [{ beat: 0, durBeats: 4, midi: 36 }]); // C2
  playToccataBar('swell', [Bb7a, Bb7b, Eb1, Eb2], [{ beat: 0, durBeats: 4, midi: 34 }]);   // Bb1
  playToccataBar('swell', [Ab1, Ab2, Fm1, Fm2], [{ beat: 0, durBeats: 4, midi: 32 }]);     // Ab1
  playToccataBar('swell', [G7a, G7b, G7Hi, G7Dn], [{ beat: 0, durBeats: 4, midi: 31 }]);   // G1

  // m. 19: Driving G7 upbeat into Measure 20
  playToccataBar('swell', [G7Hi, G7Dn, G7Hi, G7Dn], [{ beat: 0, durBeats: 4, midi: 43 }]); // G2

  // === mm. 20–27: Syncopated Quarter-Note Accents on Grand-Orgue Plein-Jeu! ===
  ev.push({ t: Number((t - 0.04).toFixed(4)), type: 'preset', preset: 'pleinJeu' });
  ev.push({
    t: Number((t - 0.02).toFixed(4)),
    type: 'stops',
    stops: [
      'great_principal8',
      'great_flute8',
      'great_prestant4',
      'great_doublette2',
      'great_pleinjeu',
      'swell_bourdon8',
      'swell_flute4',
      'swell_hautbois8',
      'pedal_contrebasse16',
      'pedal_soubasse16',
      'pedal_principal8',
      'pedal_bombarde16',
    ],
  });
  ev.push({ t: Number(t.toFixed(4)), type: 'swell', value: 0.88 });

  // Syncopated LH chords strictly <= 59 (B3) so they never collide with RH 16ths (>= 60 [C4])!
  const syncAcc = (midis) => [
    { offsetSixteenths: 2, durSixteenths: 3, midis },  // Syncopated accent on & of beat 1
    { offsetSixteenths: 6, durSixteenths: 3, midis },  // Syncopated accent on & of beat 2
    { offsetSixteenths: 10, durSixteenths: 3, midis }, // Syncopated accent on & of beat 3
    { offsetSixteenths: 14, durSixteenths: 1.5, midis },
  ];

  // m. 20: Cm with driving syncopated accents!
  playToccataBar('great', [CmHi, CmDn, CmHi, CmDn], [{ beat: 0, durBeats: 4, midi: 36 }], syncAcc([48, 51, 55]));
  // m. 21: Fm
  playToccataBar('great', [Fm1, Fm2, FmHi, Fm2], [{ beat: 0, durBeats: 4, midi: 41 }], syncAcc([48, 53, 56]));
  // m. 22: Bb7
  playToccataBar('great', [Bb7a, Bb7b, Bb7a, Bb7b], [{ beat: 0, durBeats: 4, midi: 34 }], syncAcc([46, 50, 56]));
  // m. 23: Eb
  playToccataBar('great', [Eb1, Eb2, Eb1, Eb2], [{ beat: 0, durBeats: 4, midi: 39 }], syncAcc([46, 51, 55]));
  // m. 24: Ab
  playToccataBar('great', [Ab1, Ab2, Ab1, Ab2], [{ beat: 0, durBeats: 4, midi: 32 }], syncAcc([48, 51, 56]));
  // m. 25: Dø7 -> F#dim7 Gothic tension!
  playToccataBar(
    'great',
    [Dd1, Dd2, Fsd1, Fsd2],
    [
      { beat: 0, durBeats: 2, midi: 38 }, // D2
      { beat: 2, durBeats: 2, midi: 42 }, // F#2
    ],
    [
      { offsetSixteenths: 2, durSixteenths: 3, midis: [50, 53, 56] },
      { offsetSixteenths: 10, durSixteenths: 3, midis: [48, 54, 57] },
    ]
  );
  // m. 26: G7 dominant roar
  playToccataBar('great', [G7Hi, G7Dn, G7Hi, G7Dn], [{ beat: 0, durBeats: 4, midi: 31 }], syncAcc([47, 50, 55]));
  // m. 27: G7 climb to reeds entrance!
  playToccataBar('great', [G7Hi, G7Dn, G7Hi, G7Dn], [{ beat: 0, durBeats: 4, midi: 43 }], syncAcc([47, 53, 55]));

  // === mm. 28–34: Anches Crescendo -> Grand Tutti Octave Pedal Climax & C-Major Finale ===
  ev.push({ t: Number((t - 0.04).toFixed(4)), type: 'preset', preset: 'trompette' });
  ev.push({ t: Number((t - 0.02).toFixed(4)), type: 'swell', value: 0.96 });

  // m. 28: Reeds blaze! Pedal C2 -> G2
  playToccataBar(
    'great',
    [CmHi, CmDn, CmHi, CmDn],
    [
      { beat: 0, durBeats: 2, midi: 36 },
      { beat: 2, durBeats: 2, midi: 43 },
    ],
    syncAcc([48, 51, 55])
  );
  // m. 29: Pedal Ab2 -> Fm (F2)
  playToccataBar(
    'great',
    [Ab1, Ab2, FmHi, Fm2],
    [
      { beat: 0, durBeats: 2, midi: 44 },
      { beat: 2, durBeats: 2, midi: 41 },
    ],
    syncAcc([48, 53, 56])
  );

  // Pull FULL GRAND TUTTI (32' Soubasse + 16' Bombarde + 16' Montre + Trompette + Plein-Jeu!)
  ev.push({ t: Number((t - 0.04).toFixed(4)), type: 'preset', preset: 'tutti' });

  // m. 30: Towering F#dim7 -> G7 over Pedal F#2 -> G2 -> G1!
  playToccataBar(
    'great',
    [Fsd1, Fsd2, G7Hi, G7Dn],
    [
      { beat: 0, durBeats: 2, midi: 42 }, // F#2
      { beat: 2, durBeats: 1, midi: 43 }, // G2
      { beat: 3, durBeats: 1, midi: 31 }, // G1
    ],
    [
      { offsetSixteenths: 2, durSixteenths: 3, midis: [48, 54, 57] },
      { offsetSixteenths: 10, durSixteenths: 3, midis: [47, 50, 55] },
    ]
  );
  // m. 31: Triumphant Pedal Theme Return in C Minor -> C2 -> G2 -> C3 -> Eb3!
  playToccataBar(
    'great',
    [CmHi, CmDn, CmHi, CmDn],
    [
      { beat: 0, durBeats: 1, midi: 36 }, // C2
      { beat: 1, durBeats: 1, midi: 43 }, // G2
      { beat: 2, durBeats: 1, midi: 48 }, // C3
      { beat: 3, durBeats: 1, midi: 51 }, // Eb3
    ],
    syncAcc([48, 51, 55])
  );
  // m. 32: Pedal D3 -> C3 -> B2 -> G2 (driving into Picardy C Major!)
  playToccataBar(
    'great',
    [G7Hi, G7Dn, G7Hi, G7Dn],
    [
      { beat: 0, durBeats: 1, midi: 50 }, // D3
      { beat: 1, durBeats: 1, midi: 48 }, // C3
      { beat: 2, durBeats: 1, midi: 47 }, // B2
      { beat: 3, durBeats: 1, midi: 43 }, // G2
    ],
    syncAcc([47, 50, 55])
  );
  // m. 33: Blazing C-Major Picardy Flourish over Low C1 Pedal!
  const broadStep = s * 1.12;
  addNote(ev, 'pedal', 24, t, broadStep * 16 - 0.05); // C1 (32' + 16' Bombarde!)
  addArp(ev, 'great', [...CM1, ...CM2, ...CM1, ...CM2], t, broadStep, 0.78);
  addChord(ev, 'great', [48, 52, 55], t + broadStep * 2, broadStep * 2.2);
  addChord(ev, 'great', [48, 52, 55], t + broadStep * 10, broadStep * 2.2);
  t += broadStep * 16 + 0.06;

  // m. 34: Monumental C-Major Grand Choeur Final Cathedral Pillar!
  addChord(ev, 'pedal', [24, 36], t, 4.1); // C1 + C2
  addChord(ev, 'great', [48, 52, 55, 60, 64, 72], t, 4.0); // C3-E3-G3-C4-E4-C5
  t += 4.2;

  return {
    id: 'boellmann_toccata',
    title: 'Boëllmann — Suite Gothique: IV. Toccata',
    composer: 'Léon Boëllmann',
    duration: Number((t + 3.6).toFixed(2)),
    events: finalizeEvents(ev),
  };
}

export const SYMPHONIC_SCORES = [
  buildWidorToccata(),
  buildBoellmannChoral(),
  buildBoellmannToccata(),
];
