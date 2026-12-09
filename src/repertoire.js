/**
 * Repertoire catalogue: every piece the player can perform, with the metadata the piece
 * picker shows, and one loader that turns a catalogue entry into a playable score.
 *
 * Entry shape (all strings are display-ready; nothing in the UI parses them):
 *   id            unique, stable
 *   title         the work only, no composer prefix and no duration ("Toccata and Fugue in D minor")
 *   catalog       optional work number ("BWV 565", "Op. 42 No. 1")
 *   composer      display name ("J. S. Bach")
 *   composerSort  surname used for ordering and grouping ("Bach")
 *   years         composer's dates ("1685–1750")
 *   era           one of ERAS
 *   durationSec   playing time in seconds (number); tools/check_repertoire.mjs verifies it
 *   excerpt       true when the piece is not complete (its title must say so too: a short and a complete
 *                 version under one title read as the same piece listed twice)
 *   kind          'transcription' (hand-written score in src/scores) | 'midi' | 'test'
 *   credit        optional one-line source and licence note shown in the picker
 *
 * Score shape returned by loadScore (unchanged from src/demo-scores.js):
 *   { id, title, composer, duration, events: [{ t, type, manual?, midi?, preset?, stops?, value? }] }
 *
 * Adding a sequenced piece: put the file in assets/midi/<composer>/, add a line to
 * assets/midi/SOURCES.md, and add a `midi(...)` entry below with its track map, tempo fixes
 * and registration (see buildOrganScore in src/midi-parser.js for every option). Then run
 * `node tools/check_repertoire.mjs <id>`: it prints the real duration to put in durationSec
 * and flags compass, stuck-note, density and silence problems.
 */
import { DEMO_SCORES } from './demo-scores.js';
import { readMidiFile, buildOrganScore } from './midi-parser.js';
import { compileNotation, notationTrackMap } from './scores/notation.js';

/** Display order of the groups in the piece picker. */
export const ERAS = ['Renaissance and early Baroque', 'Baroque', 'Romantic', 'French symphonic', 'Test signals'];

const EARLY = ERAS[0];
const BAROQUE = ERAS[1];
const ROMANTIC = ERAS[2];
const FRENCH = ERAS[3];

/** Composer metadata, shared by every entry of that composer. */
const COMPOSERS = {
  banchieri: { composer: 'Adriano Banchieri', composerSort: 'Banchieri', years: '1568–1634', era: EARLY },
  titelouze: { composer: 'Jean Titelouze', composerSort: 'Titelouze', years: 'c. 1563–1633', era: EARLY },
  weckmann: { composer: 'Matthias Weckmann', composerSort: 'Weckmann', years: 'c. 1616–1674', era: EARLY },
  roberday: { composer: 'François Roberday', composerSort: 'Roberday', years: '1624–1680', era: EARLY },
  buxtehude: { composer: 'Dieterich Buxtehude', composerSort: 'Buxtehude', years: 'c. 1637–1707', era: BAROQUE },
  ritter: { composer: 'Christian Ritter', composerSort: 'Ritter', years: 'c. 1645–after 1717', era: BAROQUE },
  grigny: { composer: 'Nicolas de Grigny', composerSort: 'Grigny', years: '1672–1703', era: BAROQUE },
  dandrieu: { composer: 'Jean-François Dandrieu', composerSort: 'Dandrieu', years: 'c. 1682–1738', era: BAROQUE },
  muffat: { composer: 'Georg Muffat', composerSort: 'Muffat', years: '1653–1704', era: BAROQUE },
  pachelbel: { composer: 'Johann Pachelbel', composerSort: 'Pachelbel', years: '1653–1706', era: BAROQUE },
  bach: { composer: 'J. S. Bach', composerSort: 'Bach', years: '1685–1750', era: BAROQUE },
  mendelssohn: { composer: 'Felix Mendelssohn', composerSort: 'Mendelssohn', years: '1809–1847', era: ROMANTIC },
  bruckner: { composer: 'Anton Bruckner', composerSort: 'Bruckner', years: '1824–1896', era: ROMANTIC },
  reger: { composer: 'Max Reger', composerSort: 'Reger', years: '1873–1916', era: ROMANTIC },
  franck: { composer: 'César Franck', composerSort: 'Franck', years: '1822–1890', era: FRENCH },
  gigout: { composer: 'Eugène Gigout', composerSort: 'Gigout', years: '1844–1925', era: FRENCH },
  boellmann: { composer: 'Léon Boëllmann', composerSort: 'Boëllmann', years: '1862–1897', era: FRENCH },
  widor: { composer: 'Charles-Marie Widor', composerSort: 'Widor', years: '1844–1937', era: FRENCH },
  lefebure: { composer: 'Louis James Alfred Lefébure-Wély', composerSort: 'Lefébure-Wély', years: '1817–1869', era: FRENCH },
};

// ---------------------------------------------------------------------------
// Registration shorthand. Stop lists are written 'G.flute8 S.hautbois8 P.soubasse16'
// (G = great, S = swell, P = pedal); see STOP_CATALOG in src/pipe-layout.js.
// 'preset' events also set couplers, tremulant and the swell box; 'stops' events keep them.
// For trios and solo-and-accompaniment pieces, `solo()` starts from the 'clear' piston so no
// coupler mixes the solo stops into the accompaniment.
// ---------------------------------------------------------------------------
const DIVISION = { G: 'great_', S: 'swell_', P: 'pedal_' };
const stopList = (s) => s.trim().split(/\s+/).map((x) => DIVISION[x[0]] + x.slice(2));
// Bar 1 (no beat) means "from the start": t = 0, so a pickup before bar 1 is registered too.
const at = (bar, beat) => (bar <= 1 && !beat ? { t: 0 } : { bar, beat });
const preset = (bar, name, beat) => ({ ...at(bar, beat), type: 'preset', preset: name });
const stops = (bar, list, beat) => ({ ...at(bar, beat), type: 'stops', stops: stopList(list) });
const swell = (bar, value, beat) => ({ ...at(bar, beat), type: 'swell', value });
const solo = (list, box = 0.7) => [preset(1, 'clear'), stops(1, list), swell(1, box)];
/** `split` entries moving whole passages of these tracks to `manual`: spans are [fromBar, fromBeat, toBar, toBeat). */
const manualPassages = (manual, tracks, spans) => spans.flatMap(([fromBar, fromBeat, toBar, toBeat]) =>
  tracks.map((track) => ({ track, below: 128, manual, fromBar, fromBeat, toBar, toBeat })));
/** Swell-box movement from `fromBar` to `toBar` in steps of one bar. */
function swellRamp(fromBar, toBar, from, to) {
  const out = [];
  const n = Math.max(1, toBar - fromBar);
  for (let i = 0; i <= n; i++) out.push(swell(fromBar + i, +(from + ((to - from) * i) / n).toFixed(3)));
  return out;
}

const PLENUM = 'G.montre16 G.principal8 G.prestant4 G.doublette2 G.pleinjeu S.bourdon8 S.flute4 P.contrebasse16 P.soubasse16 P.principal8';
const PLENUM_REEDS = `${PLENUM} G.trompette8 S.hautbois8 P.bombarde16`;

const MUTOPIA = (id, typesetter, licence) => ({
  url: `https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=${id}`,
  credit: `Sequence: Mutopia Project, typeset by ${typesetter} (${licence})`,
});

// ---------------------------------------------------------------------------
// Bach, Toccata and Fugue in D minor, BWV 565: one performance, used by two entries (the
// complete work, and the Toccata alone that opens the tour). The file is strict LilyPond
// time at quarter = 60 with the ornament signs left out, so the whole performance is here:
// the ornaments, the tempo of each section (quarter-note bpm), ritardandi and fermatas.
// Check it with `node tools/timing_report.mjs bach_bwv565_complete [fromBar toBar] --onsets`.
// ---------------------------------------------------------------------------
const BWV565 = {
  tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
  ornaments: [
    // The mordents on the three opening As (A G A), both octaves.
    { bar: 1, beat: 1, type: 'mordent' }, { bar: 1, beat: 3, type: 'mordent' }, { bar: 2, beat: 1, type: 'mordent' },
    // The diminished seventh over the pedal D carries an arpeggio sign: it is built up one
    // note at a time, C sharp to E, a third of a second apart.
    { bar: 2, beat: 4, type: 'roll', spread: 7 / 32 },
    // Trill on the F before the D minor chord of bar 12 (from the F: the note before it is
    // the G), and the two long trills on G over the pedal's C minor entry (left hand from
    // bar 87, right hand from bar 88), measured: two notes to each semiquaver of the subject.
    { bar: 11, beat: 4, type: 'trill', track: 1, len: 1 / 12, from: 'main', tail: 1 / 6 },
    { bar: 87, beat: 1, type: 'trill', track: 2, step: 1, len: 1 / 8, tail: 1 / 4 },
    { bar: 88, beat: 3, type: 'trill', track: 1, step: 1, len: 1 / 8, tail: 1 / 4 },
  ],
  // The pedal part goes up to B3 and this pedalboard stops at G3. Left alone, the notes above
  // G3 are folded down one by one, which turns the subject's repeated upper A into a lower one.
  // The pedal's solo entry of bar 109 is played an octave lower as a whole instead, and so
  // is the top of its flourish in bar 131.
  split: [
    { track: 3, below: 128, manual: 'pedal', transpose: -12, fromBar: 109, fromBeat: 3, toBar: 112, toBeat: 4 },
    { track: 3, below: 128, manual: 'pedal', transpose: -12, fromBar: 131, fromBeat: 3, toBar: 131, toBeat: 4.25 },
  ],
  tempo: [
    // Adagio. Each flourish: the A with its mordent, a breath, the run, a broader C sharp,
    // the D, then the written rests. The middle flourish's notes are written twice as long.
    { bar: 1, bpm: 32 }, { bar: 1, beat: 1.5, bpm: 64 }, { bar: 1, beat: 1.625, bpm: 34 }, { bar: 1, beat: 1.875, bpm: 30 }, { bar: 1, beat: 2, bpm: 32 },
    { bar: 1, beat: 3.5, bpm: 64 }, { bar: 1, beat: 3.625, bpm: 44 }, { bar: 1, beat: 3.875, bpm: 32 },
    { bar: 2, beat: 1.5, bpm: 64 }, { bar: 2, beat: 1.625, bpm: 32 }, { bar: 2, beat: 1.875, bpm: 27 }, { bar: 2, beat: 2, bpm: 32 },
    // Pedal D alone, then the chord and its resolution to D major.
    { bar: 2, beat: 3, bpm: 56 }, { bar: 2, beat: 4, bpm: 40 },
    // Prestissimo (from the rests before the upbeat): triplet semiquavers at 8.8 a second.
    { bar: 3, beat: 3, bpm: 88 },
    // Pedal D, the second diminished seventh and the flourish that resolves it.
    { bar: 10, beat: 3, bpm: 56 }, { bar: 10, beat: 4, bpm: 44 }, { bar: 11, beat: 2, bpm: 54 }, { bar: 12, bpm: 46 },
    // The passage over the repeated A, then the chords and demisemiquaver runs with pedal.
    { bar: 12, beat: 2, bpm: 63 }, { bar: 16, bpm: 58 }, { bar: 22, bpm: 50 },
    // Prestissimo again, the same speed as the first; then the closing chords and pedal solo.
    { bar: 22, beat: 3, bpm: 88 }, { bar: 27, beat: 3, bpm: 60 }, { bar: 30, bpm: 44 },
    // Fugue, in strict time to the interrupted cadence of bar 127.
    { bar: 30, beat: 3, bpm: 80 },
    { bar: 127, bpm: 56 },
    // Recitativo, Adagissimo (the pedal's flourish a little quicker), Presto.
    { bar: 127, beat: 3, bpm: 54 }, { bar: 130, bpm: 42 }, { bar: 131, beat: 3, bpm: 58 }, { bar: 132, beat: 2, bpm: 42 },
    { bar: 133, beat: 3, bpm: 76 },
    // Adagio (one chord), Vivace, Molto adagio.
    { bar: 136, beat: 4, bpm: 48 }, { bar: 137, bpm: 66 }, { bar: 141, bpm: 44 }, { bar: 143, bpm: 36 },
  ],
  rit: [
    { bar: 10, beat: 2, toBar: 10, toBeat: 3, factor: 0.8 },
    { bar: 11, beat: 4, toBar: 12, factor: 0.7 },
    { bar: 15, beat: 3, toBar: 16, factor: 0.8 },
    { bar: 21, beat: 4, toBar: 22, factor: 0.8 },
    { bar: 27, beat: 2, toBar: 27, toBeat: 3, factor: 0.75 },
    { bar: 29, beat: 3, toBar: 30, factor: 0.72 },
    { bar: 126, beat: 3, toBar: 127, factor: 0.75 },
    { bar: 129, beat: 3.5, toBar: 130, factor: 0.7 },
    { bar: 136, beat: 3.5, toBar: 136, toBeat: 4, factor: 0.8 },
    { bar: 140, beat: 3, toBar: 141, factor: 0.75 },
    { bar: 142, toBar: 143, factor: 0.7 },
  ],
  // Fermatas. A hold lengthens whatever sounds at that point: placed where a note ends it
  // lengthens the note, placed in a rest it lengthens the silence.
  holds: [
    // The three As and the three Ds of the opening (the rests after them are long as written).
    { bar: 1, beat: 1.5, sec: 0.35 }, { bar: 1, beat: 2.25, sec: 0.7 },
    { bar: 1, beat: 3.5, sec: 0.35 }, { bar: 1, beat: 4.25, sec: 0.7 },
    { bar: 2, beat: 1.5, sec: 0.4 }, { bar: 2, beat: 2.25, sec: 0.85 },
    // The D major chord of bar 3; the last note of each Prestissimo figure before its rest.
    { bar: 3, beat: 3, sec: 1.4 }, { bar: 5, beat: 2.75, sec: 0.25 }, { bar: 7, beat: 2.75, sec: 0.25 },
    // The D minor chord of bar 12; the Toccata's last chord, then a silence before the Fugue.
    { bar: 12, beat: 2, sec: 1.1 }, { bar: 30, beat: 3, sec: 1.0 }, { bar: 30, beat: 3.125, sec: 1.1 },
    // The interrupted cadence, the chord before the Presto, the last chord.
    { bar: 127, beat: 3, sec: 1.0 }, { bar: 133, beat: 3, sec: 1.0 }, { bar: 144, sec: 1.0 },
  ],
};
// The Toccata on the plenum, with the reeds for its closing chords and pedal solo.
const BWV565_TOCCATA_STOPS = [preset(1, 'pleinJeu'), stops(27, PLENUM_REEDS, 3)];
// The Fugue on a lighter principal chorus; the 16' from the C minor entry; full organ from
// the interrupted cadence to the end.
const BWV565_FUGUE_STOPS = [
  stops(30, 'G.principal8 G.prestant4 G.doublette2 G.pleinjeu S.bourdon8 S.flute4 P.contrebasse16 P.soubasse16 P.principal8', 3),
  stops(86, PLENUM),
  preset(127, 'tutti'),
];

// ---------------------------------------------------------------------------
// Sequenced pieces (lazy: fetched and built on first play).
// `play` holds the buildOrganScore options: track→manual map (unlisted tracks, such as the
// octave-doubling tracks LilyPond files carry, are skipped), tempo fixes, fermatas, registration.
// ---------------------------------------------------------------------------
const MIDI_ENTRIES = [
  // --- Renaissance and early Baroque -------------------------------------------------------
  {
    by: 'banchieri', id: 'banchieri_suonata_prima', title: 'Suonata prima, “Fuga plagale”', catalog: 'L’Organo suonarino (1605)',
    file: 'banchieri/suonata-prima.mid', durationSec: 69, src: MUTOPIA(31, 'Giampaolo Orrigo', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great' },
      holds: [{ bar: 19, beat: 1, sec: 0.6 }],
      // Italian ripieno without the highest ranks: Principale 8, Ottava 4, Flauto.
      registration: [preset(1, 'clear'), stops(1, 'G.principal8 G.prestant4 G.flute8'), stops(13, 'G.principal8 G.prestant4 G.flute8 G.doublette2')],
    },
  },
  {
    by: 'titelouze', id: 'titelouze_ave_maris_stella_1', title: 'Ave maris stella: first verset', catalog: 'Hymnes de l’Église (1623)',
    file: 'titelouze/ave-maris-stella-1.mid', durationSec: 104.4, src: MUTOPIA(552, 'Gérard Gréco', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great' },
      tempoScale: 0.85,
      registration: [preset(1, 'pleinJeu'), swell(1, 0.85)],
    },
  },
  {
    by: 'titelouze', id: 'titelouze_veni_creator_1', title: 'Veni Creator: first verset', catalog: 'Hymnes de l’Église (1623)',
    file: 'titelouze/veni-creator-1.mid', durationSec: 134.2, src: MUTOPIA(534, 'Gérard Gréco', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great' },
      tempoScale: 0.85,
      registration: [preset(1, 'clear'), stops(1, 'G.principal8 G.flute8 G.prestant4 G.doublette2 G.pleinjeu'), swell(1, 0.8)],
    },
  },
  {
    by: 'weckmann', id: 'weckmann_fantasia_d', title: 'Fantasia in D minor',
    file: 'weckmann/fantasia-d-minor.mid', durationSec: 261.5, src: MUTOPIA(131, 'Tim Knigge', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      holds: [{ bar: 44, sec: 0.8 }, { bar: 103, sec: 0.8 }],
      // Plenum, a lighter Rückpositiv-like colour for the triple-time section, plenum again.
      registration: [
        preset(1, 'pleinJeu'),
        stops(44, 'G.principal8 G.flute8 G.prestant4 S.bourdon8 S.flute4 P.soubasse16 P.principal8'),
        stops(103, PLENUM),
      ],
    },
  },
  {
    by: 'roberday', id: 'roberday_fugue_1', title: 'Fugue No. 1', catalog: 'Fugues et caprices (1660)',
    file: 'roberday/fugue-1.mid', durationSec: 233.8, src: MUTOPIA(660, 'Gérard Gréco', 'CC BY-SA 2.5'),
    play: {
      tracks: { 1: 'great', 2: 'great' },
      holds: [{ bar: 34, sec: 0.7 }],
      // Fond d'orgue (8' and 4' foundations), then the triple-time section on the Trompette.
      registration: [
        preset(1, 'clear'), stops(1, 'G.principal8 G.flute8 G.prestant4 S.bourdon8'),
        stops(34, 'G.principal8 G.prestant4 G.trompette8'),
      ],
    },
  },

  // --- Baroque ------------------------------------------------------------------------------
  {
    by: 'buxtehude', id: 'buxtehude_toccata_buxwv155', title: 'Toccata in D minor', catalog: 'BuxWV 155',
    file: 'buxtehude/buxwv155.mid', durationSec: 446.6, src: MUTOPIA(2075, 'Pierre Masson', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      tempoScale: 1.1,
      holds: [{ bar: 63, sec: 0.9 }, { bar: 137, sec: 0.6 }],
      registration: [preset(1, 'pleinJeu'), stops(63, PLENUM), stops(137, PLENUM_REEDS)],
    },
  },
  {
    by: 'buxtehude', id: 'buxtehude_nun_bitten_buxwv209', title: 'Nun bitten wir den Heiligen Geist', catalog: 'BuxWV 209',
    file: 'buxtehude/buxwv209.mid', durationSec: 119.9, src: MUTOPIA(1684, 'Dieter Leber', 'public domain'),
    play: {
      // Ornamented chorale on a reed, accompaniment on a soft flute, soft pedal.
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' },
      registration: solo('S.hautbois8 S.bourdon8 G.flute8 P.soubasse16', 0.75),
    },
  },
  {
    by: 'buxtehude', id: 'buxtehude_erhalt_uns_buxwv185', title: 'Erhalt uns, Herr, bei deinem Wort', catalog: 'BuxWV 185',
    file: 'buxtehude/buxwv185.mid', durationSec: 99, src: MUTOPIA(1745, 'Pierre Pouillon', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'swell', 3: 'pedal' },
      registration: solo('G.trompette8 G.flute8 S.bourdon8 S.gambe8 P.soubasse16 P.principal8', 0.8),
    },
  },
  {
    by: 'ritter', id: 'ritter_sonatina_d', title: 'Sonatina in D minor',
    file: 'ritter/sonatina-d-minor.mid', durationSec: 264.5, src: MUTOPIA(130, 'Tim Knigge', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      holds: [{ bar: 3, sec: 0.6 }, { bar: 55, sec: 0.8 }],
      registration: [preset(1, 'fonds'), preset(3, 'pleinJeu'), stops(55, 'G.principal8 G.flute8 G.prestant4 S.bourdon8 S.flute4 P.soubasse16 P.principal8')],
    },
  },
  {
    by: 'grigny', id: 'grigny_fugue_a_5', title: 'Fugue à 5', catalog: 'Premier livre d’orgue (1699)',
    file: 'grigny/fugue-a-5.mid', durationSec: 128.6, src: MUTOPIA(539, 'Gérard Gréco', 'public domain'),
    play: {
      // Dessus on a cornet-like swell combination, basse on the Trompette (for the Cromorne),
      // pedal flutes.
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' },
      tempoScale: 0.9,
      registration: solo('S.bourdon8 S.flute4 S.hautbois8 G.trompette8 G.flute8 P.soubasse16 P.principal8', 0.85),
    },
  },
  {
    by: 'dandrieu', id: 'dandrieu_offertoire', title: 'Offertoire',
    file: 'dandrieu/offertoire.mid', durationSec: 237.5, src: MUTOPIA(696, 'Gérard Gréco', 'CC BY-SA 2.5'),
    play: {
      tracks: { 1: 'great', 2: 'great' },
      holds: [{ bar: 16, sec: 0.8 }],
      // Grand jeu: reeds, cornet-like flutes and prestant.
      registration: [preset(1, 'trompette'), stops(16, 'G.principal8 G.prestant4 G.trompette8 G.flute8 S.bourdon8 S.flute4 S.hautbois8')],
    },
  },
  {
    by: 'dandrieu', id: 'dandrieu_fugue_ave_maris_stella', title: 'Fugue sur l’Ave maris stella',
    file: 'dandrieu/fugue-ave-maris-stella.mid', durationSec: 123.3, src: MUTOPIA(566, 'Gérard Gréco', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great' },
      tempoScale: 0.85,
      // "Majestueusement": a fugue on the reeds, as French classical fugues are registered.
      registration: [preset(1, 'clear'), stops(1, 'G.principal8 G.prestant4 G.trompette8 S.bourdon8 S.hautbois8'), swell(1, 0.85)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv565_complete', title: 'Toccata and Fugue in D minor', catalog: 'BWV 565',
    file: 'bach/bwv565.mid', durationSec: 495, src: MUTOPIA(1780, 'an anonymous contributor', 'public domain'),
    play: { ...BWV565, registration: [...BWV565_TOCCATA_STOPS, ...BWV565_FUGUE_STOPS] },
  },
  {
    // The Toccata alone (bars 1-30): the tour's opening piece. Same file and same performance
    // as the complete work, stopped on the Toccata's last chord, which is held a little longer.
    by: 'bach', id: 'bach_toccata_bwv565', title: 'Toccata and Fugue in D minor: the Toccata alone', catalog: 'BWV 565', excerpt: true,
    file: 'bach/bwv565.mid', durationSec: 124.4, src: MUTOPIA(1780, 'an anonymous contributor', 'public domain'),
    play: {
      ...BWV565,
      toBar: 30, toBeat: 3,
      holds: [...BWV565.holds, { bar: 30, beat: 3, sec: 0.8 }],
      registration: BWV565_TOCCATA_STOPS,
    },
  },
  {
    by: 'bach', id: 'bach_bwv533', title: 'Prelude and Fugue in E minor', catalog: 'BWV 533',
    file: 'bach/bwv533.mid', durationSec: 275.1, src: MUTOPIA(1843, 'Pierre Pouillon', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' }, // track 4 doubles the pedal an octave down
      holds: [{ bar: 6, sec: 0.6 }, { bar: 32, beat: 2, sec: 0.4 }, { bar: 33, sec: 1.4 }],
      rit: [{ bar: 66, toBar: 68, factor: 0.7 }],
      registration: [preset(1, 'pleinJeu'), stops(33, 'G.principal8 G.prestant4 G.doublette2 S.bourdon8 S.flute4 P.soubasse16 P.principal8'), stops(52, PLENUM)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv544_prelude', title: 'Prelude and Fugue in B minor: Prelude', sortTitle: 'Prelude and Fugue in B minor 1', catalog: 'BWV 544',
    file: 'bach/bwv544-prelude.mid', durationSec: 341.3, src: MUTOPIA(1624, 'Urs Metzger', 'CC BY-SA 3.0'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      rit: [{ bar: 83, toBar: 85, factor: 0.75 }],
      registration: [preset(1, 'pleinJeu'), stops(1, PLENUM), swell(1, 0.85)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv614', title: 'Das alte Jahr vergangen ist', catalog: 'BWV 614',
    file: 'bach/bwv614.mid', durationSec: 120.4, src: MUTOPIA(849, 'Gérard Gréco', 'CC BY-SA 2.5'),
    play: {
      // Chromatic, ornamented chorale on the swell reed; the two inner voices on a flute.
      tracks: { 1: 'swell', 3: 'great', 5: 'great', 7: 'pedal' },
      registration: solo('S.hautbois8 S.bourdon8 G.flute8 P.soubasse16', 0.55),
    },
  },
  {
    by: 'bach', id: 'bach_bwv639', title: 'Ich ruf zu dir, Herr Jesu Christ', catalog: 'BWV 639',
    file: 'bach/bwv639.mid', durationSec: 122.1, src: MUTOPIA(997, 'Pierre Pouillon', 'CC BY-SA 3.0'),
    play: {
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' },
      registration: solo('S.hautbois8 S.bourdon8 G.flute8 P.soubasse16', 0.6),
    },
  },
  {
    by: 'bach', id: 'bach_bwv653', title: 'An Wasserflüssen Babylon', catalog: 'BWV 653',
    file: 'bach/bwv653.mid', durationSec: 279.9, src: MUTOPIA(747, 'Urs Metzger', 'public domain'),
    play: {
      // Cantus firmus in the tenor on its own manual; tracks 2, 4, 6, 7 are octave doublings.
      tracks: { 1: 'great', 3: 'swell', 5: 'pedal' },
      registration: solo('G.flute8 S.hautbois8 S.bourdon8 S.flute4 P.soubasse16 P.principal8', 0.75),
    },
  },
  {
    by: 'bach', id: 'bach_bwv654', title: 'Schmücke dich, o liebe Seele', catalog: 'BWV 654',
    file: 'bach/bwv654.mid', durationSec: 420, src: MUTOPIA(753, 'Urs Metzger', 'public domain'),
    play: {
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' },
      rit: [{ bar: 127, toBar: 130, factor: 0.7 }],
      registration: solo('S.hautbois8 S.bourdon8 G.flute8 P.soubasse16', 0.65),
    },
  },
  {
    by: 'bach', id: 'bach_bwv659', title: 'Nun komm, der Heiden Heiland', sortTitle: 'Nun komm, der Heiden Heiland 2', catalog: 'BWV 659',
    file: 'bach/bwv659.mid', durationSec: 247.9, src: MUTOPIA(1189, 'Urs Metzger', 'CC BY-SA 3.0'),
    play: {
      // Track 2 doubles the solo two octaves up and track 5 the pedal an octave down.
      tracks: { 1: 'swell', 3: 'great', 4: 'pedal' },
      registration: solo('S.bourdon8 S.flute4 S.hautbois8 G.flute8 P.soubasse16', 0.6),
    },
  },
  {
    by: 'bach', id: 'bach_bwv680', title: 'Wir glauben all an einen Gott', catalog: 'BWV 680',
    file: 'bach/bwv680.mid', durationSec: 173.9, src: MUTOPIA(1376, 'Urs Metzger', 'CC BY-SA 3.0'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      pickup: 0.5,
      registration: [preset(1, 'pleinJeu'), stops(1, PLENUM), swell(1, 0.85)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv803', title: 'Duetto No. 2 in F major', catalog: 'BWV 803',
    file: 'bach/bwv803.mid', durationSec: 171.4, src: MUTOPIA(360, 'Vit Reichel', 'public domain'),
    play: {
      // Two voices, each on its own manual, as in a trio without pedal.
      tracks: { 1: 'great', 2: 'swell' },
      registration: solo('G.principal8 G.flute8 S.bourdon8 S.flute4 S.gambe8', 0.85),
    },
  },

  // --- Romantic ------------------------------------------------------------------------------
  {
    by: 'mendelssohn', id: 'mendelssohn_op37_1_prelude', title: 'Prelude and Fugue in C minor: Prelude', catalog: 'Op. 37 No. 1',
    file: 'mendelssohn/op37-1-prelude.mid', durationSec: 231, src: MUTOPIA(1042, 'Urs Metzger', 'public domain'),
    play: {
      // Track 5 doubles the pedal an octave down.
      tracks: { 1: 'great', 2: 'great', 3: 'great', 4: 'great', 6: 'pedal' },
      rit: [{ bar: 134, toBar: 137, factor: 0.7 }],
      registration: [preset(1, 'pleinJeu'), swell(1, 0.9)],
    },
  },
  {
    by: 'mendelssohn', id: 'mendelssohn_op37_2_fugue', title: 'Prelude and Fugue in G major: Fugue', catalog: 'Op. 37 No. 2',
    file: 'mendelssohn/op37-2-fugue.mid', durationSec: 194.2, src: MUTOPIA(1043, 'Urs Metzger', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'great', 5: 'pedal' },
      rit: [{ bar: 61, toBar: 64, factor: 0.7 }],
      registration: [preset(1, 'fonds'), ...swellRamp(40, 50, 0.72, 1), stops(50, 'G.principal8 G.flute8 G.prestant4 G.doublette2 S.bourdon8 S.flute4 S.hautbois8 P.contrebasse16 P.soubasse16 P.principal8')],
    },
  },
  {
    by: 'mendelssohn', id: 'mendelssohn_op37_3_prelude', title: 'Prelude and Fugue in D minor: Prelude', catalog: 'Op. 37 No. 3',
    file: 'mendelssohn/op37-3-prelude.mid', durationSec: 231.5, src: MUTOPIA(1044, 'Urs Metzger', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'great', 4: 'great', 5: 'pedal' },
      transpose: { pedal: 12 }, // the pedal staff is sequenced an octave below written pitch
      rit: [{ bar: 145, toBar: 154, factor: 0.6 }],
      // "Volles Werk": full organ; the reeds for the closing pages.
      registration: [preset(1, 'pleinJeu'), swell(1, 1), stops(110, PLENUM_REEDS)],
    },
  },
  {
    by: 'bruckner', id: 'bruckner_perger_praeludium', title: 'Perger Präludium', catalog: 'WAB 129',
    file: 'bruckner/perger-praeludium.mid', durationSec: 101.8, src: MUTOPIA(2017, 'Sam Bivens', 'CC BY-SA 4.0'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      tempo: [{ bar: 1, bpm: 66 }], // "Feierlich langsam"
      rit: [{ bar: 23, toBar: 27, factor: 0.7 }],
      registration: [preset(1, 'fonds'), swell(1, 0.5), ...swellRamp(5, 10, 0.5, 0.95), ...swellRamp(13, 17, 0.95, 0.45), ...swellRamp(18, 22, 0.45, 0.9)],
    },
  },
  {
    by: 'reger', id: 'reger_grosser_gott', title: 'Großer Gott, wir loben dich', catalog: 'Op. 135a No. 10',
    file: 'reger/op135a-10.mid', durationSec: 53.1, src: MUTOPIA(1686, 'Dieter Leber', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      tempoScale: 0.9,
      // Fermatas at the end of every chorale line, "sempre rit." over the last line.
      holds: [5, 9, 13, 17, 21].map((bar) => ({ bar, sec: 0.7 })),
      rit: [{ bar: 22, toBar: 25, factor: 0.6 }],
      registration: [preset(1, 'fonds'), swell(1, 0.85), stops(21, 'G.montre16 G.principal8 G.flute8 G.prestant4 G.doublette2 S.bourdon8 S.flute4 S.hautbois8 P.contrebasse16 P.soubasse16 P.principal8')],
    },
  },

  // --- French symphonic ----------------------------------------------------------------------
  {
    by: 'franck', id: 'franck_prelude_fugue_variation_prelude', title: 'Prélude, Fugue et Variation: Prélude', catalog: 'Op. 18, FWV 30',
    file: 'franck/fwv30-prelude.mid', durationSec: 274.2, src: MUTOPIA(936, 'Pierre Pouillon', 'public domain'),
    play: {
      // Track 2 repeats the melody for a second MIDI timbre; track 5 is the pedal an octave down.
      tracks: { 1: 'swell', 3: 'great', 4: 'pedal' },
      rit: [{ bar: 48, toBar: 51, factor: 0.7 }],
      // Franck: Récit Bourdon, Flûte, Hautbois 8; Positif Bourdon 8 (Flûte 8 added at bar 32);
      // pedal soft 16', "ajoutez un jeu de 8 ou 4" at bar 39, "ôtez" at bar 43.
      registration: [
        ...solo('S.bourdon8 S.hautbois8 G.flute8 P.soubasse16', 0.5),
        stops(32, 'S.bourdon8 S.hautbois8 G.flute8 G.principal8 P.soubasse16'),
        stops(39, 'S.bourdon8 S.hautbois8 G.flute8 G.principal8 P.soubasse16 P.principal8'),
        ...swellRamp(37, 41, 0.5, 0.75),
        stops(43, 'S.bourdon8 S.hautbois8 G.flute8 G.principal8 P.soubasse16'),
        ...swellRamp(43, 47, 0.75, 0.45),
      ],
    },
  },
  {
    by: 'gigout', id: 'gigout_toccata', title: 'Toccata in B minor', catalog: 'Dix pièces (1890)',
    file: 'gigout/toccata.mid', durationSec: 188.1, src: MUTOPIA(1755, 'Gérard Gréco', 'CC BY-SA 3.0'),
    play: {
      // Tracks 2, 4, 6 double the manuals an octave up and track 8 the pedal an octave down.
      tracks: { 1: 'great', 3: 'great', 5: 'great', 7: 'pedal' },
      registration: [
        preset(1, 'trompette'), swell(1, 0.55),
        ...swellRamp(100, 135, 0.55, 1),
        preset(136, 'tutti'),
        preset(167, 'trompette'), swell(167, 0.8),
        preset(171, 'tutti'),
      ],
    },
  },

  // --- Second wave ---------------------------------------------------------------------------
  // Baroque: Bach's trio sonata, free works and best-known chorales, Buxtehude, Muffat, Pachelbel.
  {
    by: 'bach', id: 'bach_bwv529_1', title: 'Trio Sonata No. 5 in C major: I. Allegro', catalog: 'BWV 529',
    file: 'bach/bwv529-1.mid', durationSec: 319.7, src: MUTOPIA(703, 'Urs Metzger', 'public domain'),
    play: {
      // Right hand, left hand and pedal: one division each, no couplers.
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' },
      tempoScale: 1.1,
      rit: [{ bar: 153, factor: 0.75 }],
      registration: solo('S.bourdon8 S.flute4 G.flute8 G.prestant4 P.soubasse16 P.principal8', 0.9),
    },
  },
  {
    by: 'bach', id: 'bach_bwv529_2', title: 'Trio Sonata No. 5 in C major: II. Largo', catalog: 'BWV 529',
    file: 'bach/bwv529-2.mid', durationSec: 320.3, src: MUTOPIA(703, 'Urs Metzger', 'public domain'),
    play: {
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' },
      tempoScale: 1.1,
      rit: [{ bar: 54, factor: 0.7 }],
      registration: solo('S.bourdon8 S.gambe8 G.flute8 P.soubasse16', 0.8),
    },
  },
  {
    by: 'bach', id: 'bach_bwv529_3', title: 'Trio Sonata No. 5 in C major: III. Allegro', catalog: 'BWV 529',
    file: 'bach/bwv529-3.mid', durationSec: 230.9, src: MUTOPIA(703, 'Urs Metzger', 'public domain'),
    play: {
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' },
      tempoScale: 1.05,
      rit: [{ bar: 162, factor: 0.75 }],
      registration: solo('S.bourdon8 S.flute4 G.flute8 G.prestant4 P.soubasse16 P.principal8', 0.9),
    },
  },
  {
    by: 'bach', id: 'bach_bwv536_prelude', title: 'Prelude and Fugue in A major: Prelude', sortTitle: 'Prelude and Fugue in A major 1', catalog: 'BWV 536',
    file: 'bach/bwv536-prelude.mid', durationSec: 94.6, src: MUTOPIA(954, 'Gérard Gréco', 'CC BY-SA 3.0'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      tempoScale: 0.85,
      rit: [{ bar: 31, factor: 0.7 }],
      registration: [preset(1, 'pleinJeu'), stops(1, PLENUM), swell(1, 0.85)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv536_fugue', title: 'Prelude and Fugue in A major: Fugue', sortTitle: 'Prelude and Fugue in A major 2', catalog: 'BWV 536',
    file: 'bach/bwv536-fugue.mid', durationSec: 333.5, src: MUTOPIA(954, 'Gérard Gréco', 'CC BY-SA 3.0'),
    play: {
      // Tracks 2, 5, 7 double the voices an octave up, 3 repeats the soprano, 9 the pedal an octave down.
      tracks: { 1: 'great', 4: 'great', 6: 'great', 8: 'pedal' },
      // A gentle 3/4 fugue: foundations 8' and 4', the 2' added for the last pedal entry.
      registration: [
        preset(1, 'pleinJeu'),
        stops(1, 'G.principal8 G.flute8 G.prestant4 S.bourdon8 S.flute4 P.soubasse16 P.principal8'),
        swell(1, 0.8),
        stops(137, 'G.principal8 G.flute8 G.prestant4 G.doublette2 S.bourdon8 S.flute4 P.contrebasse16 P.soubasse16 P.principal8'),
      ],
    },
  },
  {
    by: 'bach', id: 'bach_bwv544_fugue', title: 'Prelude and Fugue in B minor: Fugue', sortTitle: 'Prelude and Fugue in B minor 2', catalog: 'BWV 544',
    file: 'bach/bwv544-fugue.mid', durationSec: 334.9, src: MUTOPIA(1624, 'Urs Metzger', 'CC BY-SA 3.0'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' }, // track 4 doubles the pedal an octave down
      rit: [{ bar: 87, factor: 0.7 }],
      // Principal chorus 8' 4', the full plenum from the last pedal entry (bar 61).
      registration: [
        preset(1, 'pleinJeu'),
        stops(1, 'G.principal8 G.flute8 G.prestant4 S.bourdon8 S.flute4 P.soubasse16 P.principal8'),
        swell(1, 0.85),
        stops(61, PLENUM),
      ],
    },
  },
  {
    by: 'bach', id: 'bach_bwv568', title: 'Prelude in G major', catalog: 'BWV 568',
    file: 'bach/bwv568.mid', durationSec: 155.8, src: MUTOPIA(2197, 'Alexander Brock', 'CC BY-SA 4.0'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      rit: [{ bar: 57, factor: 0.7 }],
      registration: [preset(1, 'pleinJeu'), stops(1, PLENUM), swell(1, 0.9)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv599', title: 'Nun komm, der Heiden Heiland', sortTitle: 'Nun komm, der Heiden Heiland 1', catalog: 'BWV 599',
    file: 'bach/bwv599.mid', durationSec: 51.3, src: MUTOPIA(713, 'Pierre Pouillon', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' }, // track 4 doubles the pedal an octave down
      tempoScale: 0.85,
      rit: [{ bar: 10, factor: 0.7 }],
      registration: [preset(1, 'fonds'), stops(1, 'G.principal8 G.flute8 S.bourdon8 S.flute4 P.soubasse16 P.principal8'), swell(1, 0.6)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv606', title: 'Vom Himmel hoch, da komm ich her', catalog: 'BWV 606',
    file: 'bach/bwv606.mid', durationSec: 42.4, src: MUTOPIA(704, 'Urs Metzger', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      transpose: { pedal: 12 }, // the file sounds the pedal an octave down; back to written pitch
      tempoScale: 1.2,
      rit: [{ bar: 10, factor: 0.75 }],
      registration: [preset(1, 'fonds'), stops(1, 'G.principal8 G.prestant4 G.doublette2 S.bourdon8 S.flute4 P.soubasse16 P.principal8'), swell(1, 0.8)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv610', title: 'Jesu, meine Freude', catalog: 'BWV 610',
    file: 'bach/bwv610.mid', durationSec: 118.5, src: MUTOPIA(706, 'Urs Metzger', 'public domain'),
    play: {
      // Tracks 2 and 6 repeat the soprano and the pedal; the file sounds the pedal an octave down.
      tracks: { 1: 'great', 3: 'great', 4: 'great', 5: 'pedal' },
      transpose: { pedal: 12 },
      rit: [{ bar: 19, factor: 0.7 }],
      registration: [preset(1, 'fonds'), stops(1, 'G.flute8 S.bourdon8 S.gambe8 P.soubasse16 P.principal8'), swell(1, 0.55)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv615', title: 'In dir ist Freude', catalog: 'BWV 615',
    file: 'bach/bwv615.mid', durationSec: 149.4, src: MUTOPIA(1088, 'Urs Metzger', 'CC BY-SA 3.0'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'great', 4: 'pedal' }, // track 5 doubles the pedal an octave down
      rit: [{ bar: 62, factor: 0.75 }],
      registration: [preset(1, 'pleinJeu'), stops(1, PLENUM), swell(1, 0.9)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv622', title: 'O Mensch, bewein dein Sünde groß', catalog: 'BWV 622',
    file: 'bach/bwv622.mid', durationSec: 295.8, src: MUTOPIA(1000, 'Pierre Pouillon', 'public domain'),
    play: {
      // The ornamented melody on the swell (oboe with bourdon and flute 4'), alto and tenor on a
      // soft great flute, the bass in the pedal. The file sounds the tenor and the bass an octave
      // down; back to written pitch. Its tempo (quarter = 20) is kept: Adagio assai.
      tracks: { 1: 'swell', 2: 'great', 3: 'great', 4: 'pedal' },
      trackTranspose: { 3: 12, 4: 12 },
      pickup: 1,
      rit: [{ bar: 23, factor: 0.7 }],
      registration: solo('S.hautbois8 S.bourdon8 S.flute4 G.flute8 P.soubasse16', 0.55),
    },
  },
  {
    by: 'bach', id: 'bach_bwv625', title: 'Christ lag in Todesbanden', catalog: 'BWV 625',
    file: 'bach/bwv625.mid', durationSec: 68.1, src: MUTOPIA(999, 'Pierre Pouillon after Gérard Gréco', 'CC BY-SA 3.0'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' }, // track 4 doubles the pedal an octave down
      rit: [{ bar: 16, factor: 0.7 }],
      registration: [preset(1, 'pleinJeu'), stops(1, 'G.principal8 G.prestant4 G.doublette2 S.bourdon8 S.flute4 P.soubasse16 P.principal8'), swell(1, 0.8)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv641', title: 'Wenn wir in höchsten Nöten sein', catalog: 'BWV 641',
    file: 'bach/bwv641.mid', durationSec: 85.9, src: MUTOPIA(1174, 'Urs Metzger', 'CC BY-SA 3.0'),
    play: {
      // The ornamented melody on the swell oboe, the three lower voices on the great and pedal.
      // Tracks 2 and 6 double the melody two octaves up and the pedal an octave down.
      tracks: { 1: 'swell', 3: 'great', 4: 'great', 5: 'pedal' },
      tempoScale: 0.85,
      registration: solo('S.hautbois8 S.bourdon8 G.flute8 P.soubasse16', 0.6),
    },
  },
  {
    by: 'bach', id: 'bach_bwv643', title: 'Alle Menschen müssen sterben', catalog: 'BWV 643',
    file: 'bach/bwv643.mid', durationSec: 70.8, src: MUTOPIA(710, 'Urs Metzger', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      transpose: { pedal: 12 }, // the file sounds the pedal an octave down
      tempoScale: 0.9,
      rit: [{ bar: 16, factor: 0.7 }],
      registration: [preset(1, 'fonds'), stops(1, 'G.principal8 G.flute8 S.bourdon8 S.flute4 P.soubasse16 P.principal8'), swell(1, 0.6)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv645_complete', title: 'Wachet auf, ruft uns die Stimme', catalog: 'BWV 645',
    file: 'bach/bwv645.mid', durationSec: 274.4, src: MUTOPIA(601, 'Bart Golsteijn', 'CC BY-SA 2.5'),
    play: {
      // "Dextra 8 Fuss" on the swell, the chorale in the tenor ("Sinistra 8 Fuss") on the great
      // trumpet, "Pedal 16 Fuss". The file stores the repeat once with both endings in a row:
      // bars 2-20 are played again after the first ending (21-22), then the second (23-).
      pickup: 0.5,
      order: [[0, 22], [2, 20], [23, 55]],
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' },
      tempoScale: 1.1,
      rit: [{ bar: 73, factor: 0.7 }],
      registration: solo('S.bourdon8 S.flute4 G.trompette8 P.soubasse16 P.principal8', 0.85),
    },
  },
  {
    by: 'bach', id: 'bach_bwv649', title: 'Ach bleib bei uns, Herr Jesu Christ', catalog: 'BWV 649',
    file: 'bach/bwv649.mid', durationSec: 179.1, src: MUTOPIA(1185, 'Urs Metzger', 'public domain'),
    play: {
      // The chorale on the swell oboe, the left hand's running figure on the great.
      // Tracks 3 and 5 double the figure two octaves up and the pedal an octave down.
      tracks: { 1: 'swell', 2: 'great', 4: 'pedal' },
      rit: [{ bar: 57, factor: 0.75 }],
      registration: solo('S.hautbois8 S.bourdon8 G.flute8 G.prestant4 P.soubasse16 P.principal8', 0.85),
    },
  },
  {
    by: 'bach', id: 'bach_bwv651', title: 'Fantasia on “Komm, Heiliger Geist, Herre Gott”', catalog: 'BWV 651',
    file: 'bach/bwv651.mid', durationSec: 343.6, src: MUTOPIA(633, 'Urs Metzger', 'public domain'),
    play: {
      // "In Organo pleno, canto fermo in Pedale": plenum, the chorale in the pedal reed.
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' }, // track 4 doubles the pedal an octave down
      tempoScale: 1.05,
      registration: [preset(1, 'pleinJeu'), stops(1, `${PLENUM} P.bombarde16`), swell(1, 0.9)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv662', title: 'Allein Gott in der Höh sei Ehr', catalog: 'BWV 662',
    file: 'bach/bwv662.mid', durationSec: 350.7, src: MUTOPIA(1210, 'Urs Metzger', 'CC BY-SA 3.0'),
    play: {
      // "Canto fermo in Soprano", richly ornamented: a solo of flutes 8' and 4' on the great over
      // soft swell strings. The file imitates a cornet with octave and twelfth tracks (2, 3, 5, 7).
      tracks: { 1: 'great', 4: 'swell', 6: 'pedal' },
      tempoScale: 1.1,
      registration: solo('G.flute8 G.prestant4 S.bourdon8 S.gambe8 P.soubasse16', 0.5),
    },
  },
  {
    by: 'bach', id: 'bach_bwv668', title: 'Vor deinen Thron tret ich hiermit', catalog: 'BWV 668',
    file: 'bach/bwv668.mid', durationSec: 275.1, src: MUTOPIA(712, 'Gérard Gréco', 'CC BY-SA 2.5'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      rit: [{ bar: 44, factor: 0.7 }],
      registration: [preset(1, 'fonds'), stops(1, 'G.principal8 G.flute8 S.bourdon8 S.flute4 P.soubasse16 P.principal8'), swell(1, 0.5)],
    },
  },
  {
    by: 'bach', id: 'bach_bwv727', title: 'Herzlich tut mich verlangen', catalog: 'BWV 727',
    file: 'bach/bwv727.mid', durationSec: 128.4, src: MUTOPIA(715, 'Urs Metzger', 'public domain'),
    play: {
      tracks: { 1: 'swell', 2: 'great', 3: 'pedal' }, // track 4 doubles the pedal an octave down
      rit: [{ bar: 16, factor: 0.7 }],
      registration: solo('S.hautbois8 S.bourdon8 G.flute8 P.soubasse16', 0.6),
    },
  },
  {
    by: 'bach', id: 'bach_bwv734', title: 'Nun freut euch, lieben Christen g’mein', catalog: 'BWV 734',
    file: 'bach/bwv734.mid', durationSec: 131.4, src: MUTOPIA(717, 'Urs Metzger', 'public domain'),
    play: {
      // Trio: right-hand semiquavers on the great, the chorale in the tenor on the swell oboe,
      // the bass line in the pedal. Tracks 2 and 4 are octave doublings.
      tracks: { 1: 'great', 3: 'pedal', 5: 'swell' },
      rit: [{ bar: 51, factor: 0.75 }],
      registration: solo('G.flute8 G.prestant4 G.doublette2 S.hautbois8 S.bourdon8 P.soubasse16 P.principal8', 0.9),
    },
  },
  {
    by: 'bach', id: 'bach_bwv751', title: 'In dulci jubilo', catalog: 'BWV 751 (attrib.)',
    file: 'bach/bwv751.mid', durationSec: 85.8, src: MUTOPIA(884, 'Hans Fugal', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      rit: [{ bar: 72, factor: 0.75 }],
      registration: [preset(1, 'fonds'), stops(1, 'G.flute8 G.prestant4 G.doublette2 S.bourdon8 S.flute4 P.soubasse16 P.principal8'), swell(1, 0.8)],
    },
  },
  {
    by: 'muffat', id: 'muffat_toccata_prima', title: 'Toccata prima', catalog: 'Apparatus musico-organisticus (1690)',
    file: 'muffat/toccata-prima.mid', durationSec: 263, src: MUTOPIA(303, 'Tim Knigge', 'public domain'),
    play: {
      tracks: { 1: 'great', 2: 'great' },
      // The file runs at one speed; the score marks Grave (bar 1), Allegro (11) and Grave (24)
      // with fermatas closing bars 10, 17 and 23.
      tempo: [{ bar: 1, bpm: 60 }, { bar: 11, bpm: 100 }, { bar: 24, bpm: 60 }],
      holds: [{ bar: 11, sec: 1 }, { bar: 18, sec: 0.8 }, { bar: 24, sec: 1 }],
      rit: [{ bar: 68, factor: 0.7 }],
      registration: [preset(1, 'pleinJeu'), stops(1, 'G.principal8 G.prestant4 G.doublette2 G.pleinjeu S.bourdon8 S.flute4'), swell(1, 0.85)],
    },
  },
  {
    by: 'pachelbel', id: 'pachelbel_ein_feste_burg', title: 'Ein feste Burg ist unser Gott', catalog: 'Chorale fugue and chorale',
    file: 'pachelbel/ein-feste-burg.mid', durationSec: 307.8, src: MUTOPIA(1898, 'Kevin DallaSanta', 'CC BY-SA 3.0'),
    play: {
      // A manualiter fugue (bars 1-40), then the chorale in the pedal ("Ped.") under right-hand
      // semiquavers. The file keeps the pedal voice on the left-hand staff and stores the repeat
      // of the first two lines (bars 41-55) once; it has no tempo of its own.
      order: [[1, 55], [41, 55], [56, 81]],
      tracks: { 1: 'great', 2: 'great' },
      split: [{ track: 2, below: 52, fromBar: 41, manual: 'pedal' }],
      tempo: [{ bar: 1, bpm: 76 }],
      rit: [{ bar: 95, factor: 0.7 }],
      registration: [
        preset(1, 'pleinJeu'),
        stops(1, 'G.principal8 G.flute8 G.prestant4 S.bourdon8 S.flute4'),
        swell(1, 0.85),
        stops(41, 'G.principal8 G.flute8 G.prestant4 G.doublette2 S.bourdon8 S.flute4 P.soubasse16 P.principal8 P.bombarde16'),
      ],
    },
  },

  // Romantic: Dubois's organ transcription of Mendelssohn's Wedding March.
  {
    by: 'mendelssohn', id: 'mendelssohn_wedding_march', title: 'Wedding March (A Midsummer Night’s Dream)', catalog: 'Op. 61 No. 9, arr. Théodore Dubois',
    file: 'mendelssohn/wedding-march.mid', durationSec: 386.3, src: MUTOPIA(2198, 'Alexander Brock', 'CC BY-SA 4.0'),
    credit: 'Organ transcription by Théodore Dubois (Durand, plate D. & F. 9516). Sequence: Mutopia Project, typeset by Alexander Brock (CC BY-SA 4.0)',
    play: {
      // The file plays the repeats in full and runs at half note = 65; a little broader here.
      // Bar numbers are the file's: from the G major episode on, its bar lines fall a
      // sixteenth before the printed ones (a mid-piece \partial), so manual changes are placed
      // on the beat before the printed change.
      tracks: { 1: 'great', 2: 'great', 3: 'pedal' },
      tempoScale: 0.9,
      // Positif and Récit passages (the score's "Pos." and "Réc.") on the swell; the rest on
      // the Grand-Orgue. The quick Pos./G.O. echoes of the G major episode stay on the great.
      split: manualPassages('swell', [1, 2], [[1, 1, 6, 1], [14, 1, 17, 4], [93, 4, 117, 4], [125, 4, 129, 4], [132, 1, 134, 1]]),
      rit: [{ bar: 186, factor: 0.7 }],
      registration: [
        // Positif: the opening fanfare on the swell oboe; Grand-Orgue: foundations 16' to 2'.
        preset(1, 'pleinJeu'),
        stops(1, 'S.bourdon8 S.flute4 S.hautbois8 G.montre16 G.principal8 G.flute8 G.prestant4 G.doublette2 P.contrebasse16 P.soubasse16 P.principal8'),
        swell(1, 0.9),
        // Réc., then the Positif episode: soft, no manual-to-pedal coupler.
        preset(93, 'fonds', 4),
        stops(93, 'S.bourdon8 S.gambe8 S.flute4 G.montre16 G.principal8 G.flute8 G.prestant4 P.soubasse16', 4),
        swell(93, 0.45, 4),
        stops(101, 'S.bourdon8 S.gambe8 S.flute4 S.hautbois8 G.montre16 G.principal8 G.flute8 G.prestant4 P.soubasse16 P.principal8', 4),
        swell(101, 0.55, 4),
        // G.O. from bar 117, cresc. and molto cresc.
        preset(117, 'pleinJeu', 4),
        stops(117, 'S.bourdon8 S.gambe8 S.flute4 S.hautbois8 G.principal8 G.flute8 G.prestant4 P.contrebasse16 P.soubasse16 P.principal8', 4),
        swell(117, 0.65, 4),
        ...swellRamp(118, 125, 0.65, 0.9),
        // "ajoutez Anches: G.O.", "Boîte ouverte", then the theme ff with all couplers.
        stops(127, 'S.bourdon8 S.gambe8 S.flute4 S.hautbois8 G.montre16 G.principal8 G.flute8 G.prestant4 G.doublette2 G.trompette8 P.contrebasse16 P.soubasse16 P.principal8'),
        swell(129, 1),
        preset(134, 'tutti'),
        stops(134, 'S.bourdon8 S.flute4 S.hautbois8 G.montre16 G.principal8 G.flute8 G.prestant4 G.doublette2 G.trompette8 P.contrebasse16 P.soubasse16 P.principal8'),
        // Coda: "Bom. 16 p." in the pedal, the plein-jeu for the last ff.
        stops(178, 'S.bourdon8 S.flute4 S.hautbois8 G.montre16 G.principal8 G.flute8 G.prestant4 G.doublette2 G.pleinjeu G.trompette8 P.contrebasse16 P.soubasse16 P.principal8 P.bombarde16'),
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// Hand transcriptions compiled from src/scores/notation.js text (lazy-loaded modules).
// ---------------------------------------------------------------------------
const GOTHIQUE_CREDIT = 'Transcribed from the 1895 Durand first edition (BnF scan on Wikimedia Commons, public domain)';
const TRANSCRIPTIONS = [
  { by: 'boellmann', id: 'boellmann_gothique_1', title: 'Suite gothique: I. Introduction–Choral', catalog: 'Op. 25', module: './scores/gothique-1-choral.js', durationSec: 119.4, credit: GOTHIQUE_CREDIT },
  { by: 'boellmann', id: 'boellmann_gothique_2', title: 'Suite gothique: II. Menuet gothique', catalog: 'Op. 25', module: './scores/gothique-2-menuet.js', durationSec: 185.2, credit: GOTHIQUE_CREDIT },
  { by: 'boellmann', id: 'boellmann_gothique_3', title: 'Suite gothique: III. Prière à Notre-Dame', catalog: 'Op. 25', module: './scores/gothique-3-priere.js', durationSec: 321.2, credit: GOTHIQUE_CREDIT },
  { by: 'boellmann', id: 'boellmann_gothique_4', title: 'Suite gothique: IV. Toccata', catalog: 'Op. 25', module: './scores/gothique-4-toccata.js', durationSec: 206.7, credit: GOTHIQUE_CREDIT },
  {
    by: 'boellmann', id: 'boellmann_offertoire_noels', title: 'Offertoire sur des Noëls', catalog: '', module: './scores/boellmann-offertoire.js', durationSec: 367.8,
    credit: 'Transcribed from the Durand edition (plate D. & F. 5351; Sibley Music Library scan via the Internet Archive, public domain)',
  },
  {
    by: 'lefebure', id: 'lefebure_sortie_b_flat', title: 'Sortie in B-flat', catalog: 'L’Organiste moderne, 8e livraison', module: './scores/lefebure-sortie.js', durationSec: 357.7,
    credit: 'Transcribed from the Richault edition (plate 15200, Costallat reissue; IMSLP contributor’s scan via the Internet Archive, public domain)',
  },
  {
    by: 'widor', id: 'widor_symphony5_toccata', title: 'Toccata from Symphony No. 5', catalog: 'Op. 42 No. 1', module: './scores/widor-toccata.js', durationSec: 320.5,
    credit: 'Transcribed from J. Hamelle’s edition with the composer’s 1918 revision (plate J. 1459 H.; Sibley Music Library scan via the Internet Archive, public domain)',
  },
];

const BUILT_IN = {
  bach_passacaglia_bwv582: { title: 'Passacaglia in C minor', catalog: 'BWV 582', ...COMPOSERS.bach, excerpt: true },
  bach_bwv578_little_fugue: { title: '“Little” Fugue in G minor', catalog: 'BWV 578', ...COMPOSERS.bach, excerpt: true },
  bach_bwv645_wachet_auf: { title: 'Wachet auf, ruft uns die Stimme: the opening', catalog: 'BWV 645', ...COMPOSERS.bach, excerpt: true },
  widor_toccata: { title: 'Toccata from Symphony No. 5: the opening', catalog: 'Op. 42 No. 1', ...COMPOSERS.widor, excerpt: true },
  // sortTitle lists the two short excerpts after the four complete movements.
  boellmann_choral: { title: 'Suite gothique: Introduction–Choral', sortTitle: 'Suite gothique: Y1', catalog: 'Op. 25', ...COMPOSERS.boellmann, excerpt: true },
  boellmann_toccata: { title: 'Suite gothique: Toccata', sortTitle: 'Suite gothique: Y2', catalog: 'Op. 25', ...COMPOSERS.boellmann, excerpt: true },
  acoustic_test: { title: 'Clapper and decay tour', composer: 'Acoustic test', composerSort: 'zz', years: '', era: 'Test signals', kind: 'test' },
};

function publicEntry(e, kind) {
  const { by, play, file, module, src, ...meta } = e;
  return {
    ...COMPOSERS[by],
    excerpt: false,
    kind,
    ...meta,
    credit: meta.credit || (src && src.credit) || '',
  };
}

const builtInScores = new Map(DEMO_SCORES.map((score) => [score.id, score]));
const midiById = new Map(MIDI_ENTRIES.map((e) => [e.id, e]));
const transcriptionById = new Map(TRANSCRIPTIONS.map((e) => [e.id, e]));

const eraRank = (era) => {
  const i = ERAS.indexOf(era);
  return i < 0 ? ERAS.length : i;
};

export const REPERTOIRE = [
  ...DEMO_SCORES.map((score) => ({
    id: score.id,
    title: score.title,
    composer: score.composer || '',
    composerSort: score.composer || '',
    years: '',
    era: 'Baroque',
    excerpt: false,
    kind: 'transcription',
    ...BUILT_IN[score.id],
    durationSec: score.duration,
  })),
  ...TRANSCRIPTIONS.map((e) => publicEntry(e, 'transcription')),
  ...MIDI_ENTRIES.map((e) => publicEntry(e, 'midi')),
].sort((a, b) => eraRank(a.era) - eraRank(b.era)
  || a.composerSort.localeCompare(b.composerSort, 'en')
  || (a.sortTitle || a.title).localeCompare(b.sortTitle || b.title, 'en')
  || Number(a.excerpt) - Number(b.excerpt));

/** Source page and file of a sequenced piece (for tools and the sources list). */
export function pieceSource(id) {
  const e = midiById.get(id);
  if (e) return { kind: 'midi', file: e.file, url: e.src.url, play: e.play };
  const t = transcriptionById.get(id);
  if (t) return { kind: 'transcription', module: t.module };
  return null;
}

const cache = new Map();

async function fetchBytes(url, fetchImpl) {
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function buildMidiPiece(entry, options) {
  let bytes = options.bytes;
  if (!bytes) {
    const url = new URL(`../assets/midi/${entry.file}`, import.meta.url);
    try {
      bytes = await fetchBytes(url.href, options.fetch || globalThis.fetch.bind(globalThis));
    } catch (err) {
      throw new Error(`Could not load “${entry.title}” (${entry.file}): ${err.message}`);
    }
  }
  let data;
  try {
    data = readMidiFile(bytes);
  } catch (err) {
    throw new Error(`“${entry.title}” is not a readable MIDI file: ${err.message}`);
  }
  const meta = COMPOSERS[entry.by];
  return buildOrganScore(data, { id: entry.id, title: entry.title, composer: meta.composer, ...entry.play });
}

async function buildTranscription(entry) {
  let mod;
  try {
    mod = await import(new URL(entry.module, import.meta.url).href);
  } catch (err) {
    throw new Error(`Could not load “${entry.title}”: ${err.message}`);
  }
  const mv = mod.default;
  const data = compileNotation(mv);
  return buildOrganScore(data, {
    id: entry.id,
    title: entry.title,
    composer: COMPOSERS[entry.by].composer,
    tracks: notationTrackMap,
    holds: mv.holds,
    rit: mv.rit,
    // Registration "at bar 1" applies from the start, before any pickup.
    registration: (mv.registration || []).map((r) => (r.bar <= 1 && !r.beat && typeof r.t !== 'number' ? { ...r, t: 0 } : r)),
    articulation: mv.articulation,
  });
}

/**
 * Resolve a catalogue id to a playable score. Rejects with a readable message on failure.
 * Sequenced pieces are fetched, parsed and cached on first use. `options.fetch` replaces
 * the global fetch and `options.bytes` supplies the file's bytes directly (tools, tests);
 * either one bypasses the cache.
 */
export async function loadScore(id, options = {}) {
  const builtIn = builtInScores.get(id);
  if (builtIn) return builtIn;
  const midi = midiById.get(id);
  const tr = transcriptionById.get(id);
  if (!midi && !tr) throw new Error(`Unknown piece: ${id}`);
  const custom = Boolean(options.fetch || options.bytes);
  if (!custom && cache.has(id)) return cache.get(id);
  const pending = (midi ? buildMidiPiece(midi, options) : buildTranscription(tr)).then((score) => {
    delete score.report;
    return score;
  });
  if (!custom) {
    cache.set(id, pending);
    pending.catch(() => cache.delete(id));
  }
  return pending;
}

/** Like loadScore, but keeps the build report (folded, merged, restruck notes, skipped tracks). */
export async function loadScoreWithReport(id, options = {}) {
  const midi = midiById.get(id);
  if (midi) return buildMidiPiece(midi, options);
  const tr = transcriptionById.get(id);
  if (tr) return buildTranscription(tr);
  return loadScore(id, options);
}
