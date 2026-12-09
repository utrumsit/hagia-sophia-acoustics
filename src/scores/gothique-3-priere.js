// Boëllmann, Suite gothique Op. 25 (Durand, 1895): III. Prière à Notre-Dame. A-flat major, 6/4, "Très lent".
// Hand transcription from the scan (pp. 9-12). See `notes` for readings and editorial decisions.
export default {
  title: 'Suite gothique: III. Prière à Notre-Dame',
  meter: [{ bar: 1, sig: '6/4' }],
  tempo: [
    { bar: 1, bpm: 54, unit: '4' }, // Très lent (no metronome mark printed)
    { bar: 17, bpm: 76, unit: '4' }, // Animato
    { bar: 43, bpm: 54, unit: '4' }, // I° tempo
  ],
  manuals: [
    { bar: 1, rh: 'swell', lh: 'swell', ped: 'pedal' },
    { bar: 17, rh: 'great', lh: 'great' },
    { bar: 36, lh: 'swell' },
    { bar: 43, rh: 'swell' },
    { bar: 54, lh: 'great' },
  ],
  parts: {
    rh: `
% bar 1-4
c5:4 g5 f5 eb5:8 c5 ab4:4 eb4 |
f4:2 eb4:8 db4 eb4:2~ eb4:8 r:8 |
c5:4 g5 f5 eb5:8 c5 ab4:4 eb4 |
f4:2 ab4:8 g4 ab4:2~ ab4:8 r:8 |
% bar 5-8
bb4:4 gb4 ab4 bb4:2 c5:4 // eb4:2.~ eb4:2 gb4:4 |
db5:2~ db5:8 ab4 ab4:2~ ab4:8 r:8 // f4:4 eb4 db4 f4 eb4 db4 |
db5:4 bb4 c5 db5:2 eb5:4 // f4:2. bbb4:2. |
e5:2~ e5:8 b4 b4:2~ b4:8 r:8 // g#4:4 f#4 e4 g#4 f#4 e4 |
% bar 9-12
e5:2 g4:8 a4 bb4:2~ bb4:8 r:8 // e4:2.~ e4:2~ e4:8 r:8 |
e5:2 g4:8 a4 bb4:2~ bb4:8 r:8 // e4:2.~ fb4:2~ fb4:8 r:8 |
e5:2 bb4:8 c5 db5:2 g4:8 ab4 // e4:2. db4:2.~ |
bb4:2 r:4 r r ab4:8 bb4 // db4:2 s:1 |
% bar 13-16
c5:4 g5 f5 eb5:8 c5 ab4:4 eb4 |
f4:2 eb4:8 db4 eb4:2~ eb4:8 r:8 |
c5:4 g5 f5 eb5:8 c5 ab4:4 eb4 |
f4:2 ab4:8 g4 ab4:4~ ab4:8 r:8 s:4 // @great s:1 s:4 bb4:4 |
% bar 17-20 (Animato, G.R.)
s:8 f4:8 gb4:4 ab4 bb4 eb5 c5 // eb4:1. |
db5:4 f4 ab4 cb5:8 bbb4 ab4:4 bb4 // db4:2.~ db4:2 d4:4 |
s:8 f4:8 gb4:4 ab4 s:4 gb5 c5 // eb4:2. bb4:2 gb4:4 |
db5:4 f4 ab4 cb5:8 bbb4 ab4:4 db5:4 // f4:4 db4:2~ db4:2. |
% bar 21-23
s:8 g#4:8 a4:4 b4 c#5 f#5 d#5 // f#4:1. |
e5:4 g#4 b4 d5:8 c5 b4:4 c#5 // e4:2.~ e4:2 e#4:4 |
s:8 g#4:8 a4:4 b4 s:4 a5 d#5 // f#4:2. c#5:2 a4:4 |
% bar 24-27
ab5:4 c5 eb5 g5:8 f5 eb5:4 f5 // ab4:2. g4:2. |
gb5:4 bb4 db5 f5:8 eb5 db5:4 eb5 // gb4:2. f4:2. |
e5:4 d#5 c#5 b4 a4 g#4 // e4:1.~ |
c#5:4 b4 a4 g#4 f#4 e4 // e4:2. s:2. |
% bar 28-31
s:8 f4:8 gb4:4 ab4 bb4 eb5 c5 // eb4:1. |
db5:4 f4 ab4 cb5:8 bbb4 ab4:4 bb4 // db4:2.~ db4:2 d4:4 |
s:8 f4:8 gb4:4 ab4 s:4 gb5 c5 // eb4:2. bb4:2 gb4:4 |
f5:4 a4 c5 e5:8 d5 c5:4 d5 // f4:2. e4:2. |
% bar 32-35 (cresc. from bar 33, f at bar 35)
eb5:4 g4 bb4 d5:8 c5 bb4:4 c5 // eb4:2. d4:2. |
db5:4 c5 bb4 ab4 g4 f4 |
f5:4 eb5 db5 c5 ab4 f4 |
e4:4 b4 a4 g4:8 e4 c4:4 g3 |
% bar 36-39 (Rit. poco at bar 39)
ab3:2.~ ab3:8 c4 f4 ab4 c5 f5 |
e5:4 b5 a5 g5:8 e5 c5:4 g4 |
ab4:2.~ ab4:8 c5 f5 ab5 c6 f6 |
e6:1.~ |
% bar 40-42 (a poco at bar 40, dim. at bar 41)
e6:4 c6 g5 e5 d5 c5 |
g5:1.~ |
g5:4 eb5 bb4 g4 f4 eb4 |
% bar 43-46 (I° tempo, RÉC. SW. pp: bars 1-4 again)
c5:4 g5 f5 eb5:8 c5 ab4:4 eb4 |
f4:2 eb4:8 db4 eb4:2~ eb4:8 r:8 |
c5:4 g5 f5 eb5:8 c5 ab4:4 eb4 |
f4:2 ab4:8 g4 ab4:2~ ab4:8 r:8 |
% bar 47-51
ab4:4~ ab4:8 bb4 c5 d5 eb5 f5 g5 f5 eb5 c5 |
bb4:4~ bb4:8 c5 ab4 bb4 c5:2~ c5:8 r:8 |
ab4:4~ ab4:8 bb4 c5 d5 eb5 f5 ab5 f5 eb5 c5 |
bb4:4~ bb4:8 c5 ab4 bb4 c5:4 g5 f5 |
eb5:2. c5:4 g5 f5 // bb4:4~ bb4:8 c5 ab4 bb4 s:4 r:4 r:4 |
% bar 52-55 (dim. at bar 53, hairpin in bar 55)
eb5:1.~ // bb4:4~ bb4:8 c5 ab4 bb4 c5:4~ c5:8 db5 bb4 c5 |
eb5:4 eb5 f5 g5:2 c6:4 // db5:4 r:4 r:4 <db5 eb5>:2.~ |
<c5 eb5 ab5 c6>:1.~ |
<c5 eb5 ab5 c6>:2.~ <c5 eb5 ab5 c6>:4 r:4 r:4 |
`,
    lh: `
% bar 1-4
c4:2. eb4:2. // <eb3 ab3>:1.~ |
db4:2 s:4 db4:2. // <f3 ab3>:2. <eb3 g3>:2.~ |
<eb3 ab3 c4>:1.~ |
ab3:2 bb3:4 s:2. // <eb3 db4>:2. <eb3 ab3 c4>:2~ <eb3 ab3 c4>:8 r:8 |
% bar 5-8
gb3:4 bb3 ab3 gb3:2 bb3:4 |
ab3:4 gb3 f3 ab3 gb3 f3 |
<bb3 db4>:2.~ db4:2 cb4:4 |
b3:4 a3 g#3 b3 a3 g#3 |
% bar 9-12
g3:2.~ g3:2~ g3:8 r:8 |
g3:2. gb3:2~ gb3:8 r:8 |
bb3:1. // c3:2. db3:2. |
<eb3 g3>:2 db3:8 eb3 fb3:2. |
% bar 13-16
c4:2. eb4:2. // <eb3 ab3>:1.~ |
db4:2 s:4 db4:2. // <f3 ab3>:2. <eb3 g3>:2.~ |
<eb3 ab3 c4>:1.~ |
ab3:2 bb3:4 <ab3 c4>:4~ <ab3 c4>:8 r:8 r:4 // <eb3 db4>:2. eb3:4~ eb3:8 s:8 s:4 |
% bar 17-20
c4:2.~ c4:4 bb3 ab3~ // r:4 gb3 f3 gb3:2. |
ab3:2. g3:4 ab3 bb3 // f3:2. e3:4 f3:2 |
c4:2.~ c4:2 ab3:4~ // r:4 gb3 f3 gb3 eb3:2 |
ab3:2. g3:4 ab3 a3 // db3:4 s:4 f3:4 e3 f3:2 |
% bar 21-23
d#4:2.~ d#4:4 c#4 b3 // r:4 a3 g#3 a3:2. |
b3:2. bb3:4 b3 c#4 // g#3:2. g3:4 g#3:2 |
d#4:2.~ d#4:2 b3:4 // r:4 a3 g#3 a3 f#3 s:4 |
% bar 24-27
eb4:1. // ab3:2. bb3:2. |
db4:1. // gb3:2. ab3:2. |
s:2. d#4:2. // e3:1.~ |
d#4:2. b3:2. // e3:1. |
% bar 28-31
c4:2.~ c4:4 bb3 ab3~ // r:4 gb3 f3 gb3:2. |
ab3:2. g3:4 ab3 bb3 // f3:2. e3:4 f3:2 |
c4:2.~ c4:2 ab3:4 // r:4 gb3 f3 gb3 eb3 s:4 |
a3:2. g#3:2. |
% bar 32-35 (bar 35 beat 6: RÉC. SW., treble clef)
g3:2. f#3:2. |
<f3 ab3 db4>:1.~ |
<f3 ab3 db4>:1. |
<e3 g3 c4>:2.~ <e3 g3 c4>:4 r:4 s:4 // @swell s:1 s:4 <c4 e4>:4~ |
% bar 36-39 (Récit)
e4:4 f4 e4 d4 c4 d4 // c4:2. ab3:2. |
<g3 c4 e4>:2.~ <g3 c4 e4>:4 r:4 <c5 e5>:4~ |
e5:4 f5 e5 d5 c5 d5 // c5:2. ab4:2. |
<g4 c5 e5>:2. <e4 ab4 c5>:2. |
% bar 40-42
<c4 e4 g4>:2. <g3 c4 e4>:2. |
<bb3 eb4 g4>:2. <g3 bb3 eb4>:2. |
s:2. <g3 db4>:2. // <eb3 bb3>:1.~ |
% bar 43-46 (bars 1-4 again)
c4:2. eb4:2. // <eb3 ab3>:1.~ |
db4:2 s:4 db4:2. // <f3 ab3>:2. <eb3 g3>:2.~ |
<eb3 ab3 c4>:1.~ |
ab3:2 bb3:4 s:2. // <eb3 db4>:2. <eb3 ab3 c4>:2~ <eb3 ab3 c4>:8 r:8 |
% bar 47-51 (treble clef)
f4:2. eb4:2.~ // <ab3 c4>:2. g3:2.~ |
<g3 db4 eb4>:2.~ <ab3 c4 eb4>:2.~ |
<bb3 d4>:2. eb4:2.~ // ab3:1. |
<g3 db4 eb4>:2.~ <ab3 c4 eb4>:4 r:4 r:4 |
<g3 db4 eb4>:2.~ <ab3 c4 eb4>:4 r:4 r:4 |
% bar 52-55 (bass clef at bar 53 beat 4; bar 54 G. GR. pp, treble clef at beat 4)
eb4:1.~ // g3:2. ab3:2.~ |
<ab3 eb4>:4 r:4 r:4 <eb3 eb4>:2. |
r:8 eb3:8 f3 ab3 c4 eb4 f4:2. // s:2. s:4 ab4:2~ // s:2. s:2 c5:4~ |
<eb4 ab4 c5>:2.~ <eb4 ab4 c5>:4 r:4 r:4 |
`,
    ped: `
% bar 1-4
ab2:2. c3:2. | bb2:2. eb2:2. | ab2:2. f2:2. | eb2:2. ab2:2~ ab2:8 r:8 |
% bar 5-8
eb3:2. ab2:2. | db3:1. | bb2:2. gb2:2. | e2:2.~ e2:2~ e2:8 r:8 |
% bar 9-12
c3:2. db3:2~ db3:8 r:8 | c3:2. db3:2~ db3:8 r:8 | g2:2. fb2:2. | eb2:2 r:4 r:2 r:4 |
% bar 13-16
ab2:2. c3:2. | bb2:2. eb2:2. | ab2:2. f2:2. | eb2:2. ab2:4~ ab2:8 r:8 r:4 |
% bar 17-20
ab2:1. | db2:2.~ db2:2 r:4 | ab2:1. | db2:2.~ db2:2 r:4 |
% bar 21-23
b2:1. | e2:2.~ e2:2 r:4 | b2:1. |
% bar 24-27
c3:2. eb3:2. | bb2:2. db3:2. | g#2:1.~ | g#2:1.~ |
% bar 28-31
ab2:1. | db2:2.~ db2:2 r:4 | ab2:1. | c3:1. |
% bar 32-35
bb2:1. | ab2:1.~ | ab2:1. | g2:1.~ |
% bar 36-39
g2:1. | g3:1.~ | g3:1. | g2:1.~ |
% bar 40-42
g2:1.~ | g2:1.~ | g2:2. eb2:2. |
% bar 43-46
ab2:2. c3:2. | bb2:2. eb2:2. | ab2:2. f2:2. | eb2:2. ab2:2~ ab2:8 r:8 |
% bar 47-51
f3:2. c3:2. | eb3:2. ab2:2~ ab2:8 r:8 | bb2:2. c3:2. | eb3:2.~ eb3:4 r:4 r:4 | eb2:2.~ eb2:4 r:4 r:4 |
% bar 52-55
db3:2. c3:2. | bb2:4 r:4 r:4 eb2:2. | ab2:2.~ ab2:4 r:4 r:4 | ab2:2.~ ab2:4 r:4 r:4 |
`,
  },
  holds: [],
  rit: [
    { bar: 39, toBar: 43, factor: 0.72 }, // Rit. poco (bar 39) a poco (bar 40): 76 towards 55, then I° tempo at bar 43
  ],
  registration: [
    // Indication des jeux: Récit "Gambe et Voix céleste", Gd Orgue "Flûte ou Bourdon 8", Pédale "Basses
    // douces 8, 16". The 'fonds' preset sets the swell-to-great coupler (G.R. from bar 17) with no tremulant;
    // the stop list then replaces its stops. Dynamics are swell-box movements.
    { bar: 1, type: 'preset', preset: 'fonds' },
    {
      bar: 1,
      type: 'stops',
      stops: ['swell_gambe8', 'swell_celeste8', 'great_flute8', 'pedal_soubasse16', 'pedal_principal8'],
    },
    { bar: 1, type: 'swell', value: 0.2 }, // pp RÉC. SW.
    // cresc. (bar 7) and the hairpin of bar 8, to mf at bar 9
    { bar: 7, beat: 3, type: 'swell', value: 0.23 },
    { bar: 7, beat: 5, type: 'swell', value: 0.27 },
    { bar: 8, type: 'swell', value: 0.31 },
    { bar: 8, beat: 3, type: 'swell', value: 0.37 },
    { bar: 8, beat: 5, type: 'swell', value: 0.44 },
    { bar: 9, type: 'swell', value: 0.55 }, // mf
    { bar: 10, type: 'swell', value: 0.2 }, // pp
    { bar: 11, type: 'swell', value: 0.55 }, // mf, then the dim. hairpin under beats 3-6
    { bar: 11, beat: 3, type: 'swell', value: 0.5 },
    { bar: 11, beat: 4, type: 'swell', value: 0.45 },
    { bar: 11, beat: 5, type: 'swell', value: 0.4 },
    { bar: 11, beat: 6, type: 'swell', value: 0.35 },
    { bar: 12, type: 'swell', value: 0.3 }, // p
    { bar: 12, beat: 2, type: 'swell', value: 0.36 }, // LH < sf >
    { bar: 12, beat: 3, type: 'swell', value: 0.45 },
    { bar: 12, beat: 4, type: 'swell', value: 0.6 }, // sf on the LH fb3
    { bar: 12, beat: 4.5, type: 'swell', value: 0.45 },
    { bar: 12, beat: 5, type: 'swell', value: 0.33 },
    { bar: 12, beat: 5.5, type: 'swell', value: 0.2 }, // pp
    { bar: 17, type: 'swell', value: 0.55 }, // Animato mf, G.R. (great with the swell coupled)
    // cresc. from bar 33 to f at bar 35
    { bar: 33, type: 'swell', value: 0.6 },
    { bar: 33, beat: 4, type: 'swell', value: 0.67 },
    { bar: 34, type: 'swell', value: 0.75 },
    { bar: 34, beat: 4, type: 'swell', value: 0.84 },
    { bar: 35, type: 'swell', value: 0.95 }, // f
    // dim. at bar 41 (inside the rit.) down to the pp of bar 43
    { bar: 41, type: 'swell', value: 0.85 },
    { bar: 41, beat: 4, type: 'swell', value: 0.72 },
    { bar: 42, type: 'swell', value: 0.58 },
    { bar: 42, beat: 4, type: 'swell', value: 0.42 },
    { bar: 43, type: 'swell', value: 0.2 }, // I° tempo, RÉC. SW. pp
    // dim. at bar 53
    { bar: 53, beat: 2, type: 'swell', value: 0.18 },
    { bar: 53, beat: 4, type: 'swell', value: 0.16 },
    // bar 54, G. / GR. pp: the LH plays on the great alone, so the coupler comes off (same stops, box kept)
    { bar: 54, type: 'preset', preset: 'clear' },
    {
      bar: 54,
      type: 'stops',
      stops: ['swell_gambe8', 'swell_celeste8', 'great_flute8', 'pedal_soubasse16', 'pedal_principal8'],
    },
    { bar: 54, type: 'swell', value: 0.15 },
    // bar 55: closing hairpin over the held chord
    { bar: 55, beat: 2, type: 'swell', value: 0.12 },
    { bar: 55, beat: 3, type: 'swell', value: 0.09 },
    { bar: 55, beat: 4, type: 'swell', value: 0.06 },
  ],
  notes: [
    'Complete: all 55 bars (6/4, no upbeat) are transcribed from pp. 9-12 of the scan. Every system was read from zoomed crops with pitch-guide overlays and column profiles; the unclear spots listed below were re-checked at 4x to 8x zoom, and the proof listing shows no semitone clash between the staves at common attacks. Pages 11 and 12 are softer scans; no note there was left unread.',
    'Key signature A-flat major (four flats) is applied by hand. Accidentals hold to the end of the bar; the sharp-key passages (bars 21-23 and 26-27) are spelled with sharps as printed.',
    'Manuals: bars 1-16 on the Récit (RÉC. SW. pp). "G. R. / GR. SW." over the upbeat of bar 16 beat 6 is read as Grand-orgue with the Récit coupled: that upbeat and both hands from bar 17 play on the great with the swell-to-great coupler on. At bar 35 beat 6 "RÉC. SW." sends the LH to the swell (its echo figures in bars 35-42) while the RH stays on the great. "I° tempo RÉC. SW. pp" (bar 43) brings the RH back to the swell. At bar 54 "G. / GR." with an arrow to the LH eighth rest is read as the great alone: the LH arpeggio and final chord are on the great flute with the coupler off, while the RH chord stays on the Récit.',
    'Unisons: where two voices on one staff hold the same key at once, the second voice gets a spacer (s) so the key is held, not struck twice. This affects the LH upper ab3 of bars 2, 14 and 44 (held by the lower voice), the first eighth and the beat-4 note of the RH in bars 17, 19, 21, 23, 28 and 30 (held by the lower voice), the LH in bars 20, 26 and 42 (bar 42: the printed upper bb3 dotted half under the lower bb3 dotted whole), and the RH c5 on beat 4 of bar 51 (one head with two stems).',
    'Ties: arcs joining the same pitch are read as ties, including the tied notes inside chords. Enharmonic ties are written with the printed spelling on each side: bar 10 RH lower e4 to fb4, and the pedal g#2 of bars 26-27 into the ab2 of bar 28. Eb4 is tied through the LH chords of bars 47-48, 49-50 (into the second chord of bar 50) and within bar 51; the LH ab3 of bar 48 is tied into the dotted whole of bar 49. The arc after the last RH note of bar 20 (db5) is the phrase slur into bar 21, not a tie (bar 21 starts on f#4).',
    'Hard readings settled by zoom and column profiles: bar 6 RH db5 tied to an eighth, then ab4 eighth and a new ab4 half (struck again); bar 23 beat 6 RH d#5 over a4 (the accidental cluster there is one sharp, for d5; the a natural carries from beat 2); bar 32 RH eb5 g4 bb4 d5 (natural) c5 bb4 c5 over eb4 and d4 (natural); bars 36 and 38 LH lower voice ab3 / ab4 (the natural belongs to the d above); bar 40 LH first chord <c4 e4 g4> (three heads; it carries two natural signs, one needed for e4, the other read as a cautionary sign); bar 47 and 49 RH d5 natural (printed); bar 49 LH <bb3 d4> with one natural only (on d4), over the tied ab3; bars 48, 50, 51 LH <g3 db4 eb4> then <ab3 c4 eb4>; bar 52 LH lower g3 (below the a3 ledger) then ab3; bar 53 RH upper g5 is a half note (no dot) followed by a c6 quarter, over the lower <db5 eb5> dotted half; bar 54 RH <c5 eb5 ab5 c6>.',
    'Bar 54 LH: the last three notes of the arpeggio (f4, ab4, c5) are printed twice, as stem-up quarters and as stem-down held notes (f4 dotted half, ab4 half). They are written as held notes in three voices, with ab4 and c5 tied into the final chord <eb4 ab4 c5>.',
    'Bar 33 has a "(♮)" printed under the RH g4: a cautionary sign, g4 is natural in any case.',
    'Tempo: no metronome mark is printed. Chosen values: Très lent at quarter = 54, Animato (bar 17) at quarter = 76, I° tempo (bar 43) back at 54. Rit. poco a poco (bars 39-40) slows the Animato to about 55 by bar 43, so the I° tempo joins it smoothly. No fermata is printed, so there are no holds; the piece ends with the printed quarter rests of bar 55.',
    'Registration: Récit gambe + voix céleste (swell_gambe8, swell_celeste8), great flute 8 (great_flute8), pedal "basses douces 8, 16" as soubasse 16 + the only pedal 8 foot stop of the instrument (pedal_principal8, a little stronger than a true soft bass). The fonds preset is used only for its swell-to-great coupler (no tremulant is asked for); the clear preset at bar 54 takes the coupler off for the great-alone LH. Swell box: pp 0.2, p 0.3, mf 0.55, f 0.95, with step-by-step moves for the cresc. of bars 7-8, the dim. hairpin of bar 11, the LH < sf > of bar 12, the cresc. of bars 33-35, the dim. of bars 41-42, the dim. of bar 53 and the closing hairpin of bar 55. In bars 17-42 the box shapes the coupled swell stops only; the great flute is not enclosed.',
  ],
};
