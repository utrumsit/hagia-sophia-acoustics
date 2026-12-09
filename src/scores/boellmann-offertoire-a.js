// Léon Boëllmann, Offertoire sur des Noëls (A. Durand & Fils, Paris, plate D. & F. 5351):
// first part, printed pages 2-4 (bars 1-89). Transcribed from the Sibley Music Library scan.
// Pages 5-7 are a separate file.
const SW_SOFT = ['swell_bourdon8', 'swell_gambe8'];
const PED_SOFT = ['pedal_soubasse16'];
const PED_THEME = ['pedal_soubasse16', 'pedal_principal8'];

export default {
  title: 'Offertoire sur des Noëls (pages 2-4)',
  meter: [{ bar: 1, sig: '3/4' }],
  tempo: [
    { bar: 1, bpm: 100, unit: '4' },
    { bar: 49, bpm: 100, unit: '4' },
  ],
  manuals: [
    { bar: 1, rh: 'swell', lh: 'great', ped: 'pedal' },
    { bar: 7, lh: 'swell' },
    { bar: 13, lh: 'great' },
    { bar: 19, lh: 'swell' },
    { bar: 25, lh: 'great' },
    { bar: 51, lh: 'swell' },
    { bar: 65, rh: 'great', lh: 'great' },
    { bar: 84, rh: 'swell' },
  ],
  parts: {
    rh: `
% bar 1-6 (p2 s1) tacet
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 7 (p2 s1) (R) pp
a5:4 e5:4. d5:8 // c5:2 b4:4 |
% bar 8 (p2 s1)
e5:4 c5:4. b4:8 // c5:4 a4 e4~ |
% bar 9 (p2 s2) dim.
a4:4~ a4:8 g4 e4 g4 // e4:8 f4 e4 d4 c4 d4 |
% bar 10 (p2 s2)
a4:4~ a4:8 g4 e4 g4 // e4:8 f4 e4 d4 c4 d4 |
% bar 11 (p2 s2)
<e4 a4>:2.~ |
% bar 12 (p2 s2)
<e4 a4>:2 r:4 |
% bar 13-17 (p2 s2) tacet
r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 18 (p2 s3)
r:2. |
% bar 19 (p2 s3) (R) pp
d6:4 a5:4. g5:8 // f5:2 e5:4 |
% bar 20 (p2 s3)
a5:4 f5:4. e5:8 // f5:4 d5 a4~ |
% bar 21 (p2 s3)
a4:8 bb4 a4 g4 f4 g4 // d5:4~ d5:8 c5 a4 c5 |
% bar 22 (p2 s3)
d5:4~ d5:8 c5 a4 c5 // a4:8 bb4 a4 g4 f4 g4 |
% bar 23 (p2 s3)
<a4 d5>:2.~ |
% bar 24 (p2 s3) fermata on the rest
<a4 d5>:2 r:4 |
% bar 25 (p2 s3) Cor anglais
d5:4 d5 a5 |
% bar 26 (p2 s3)
a5:2 g5:4 |
% bar 27 (p3 s1)
a5:4 e5 f5 |
% bar 28 (p3 s1)
g5:4 f5:2 |
% bar 29 (p3 s1)
e5:2. |
% bar 30 (p3 s1)
d5:4 d5 a5 |
% bar 31 (p3 s1)
a5:2 g5:4 |
% bar 32 (p3 s1)
a5:4 e5 f5 |
% bar 33 (p3 s1)
g5:4 f5:2 |
% bar 34 (p3 s2)
d5:2.~ |
% bar 35 (p3 s2)
d5:2 r:4 |
% bar 36 (p3 s2)
r:2. |
% bar 37 (p3 s2)
a4:4 a4 e5 |
% bar 38 (p3 s2)
e5:2 d5:4 |
% bar 39 (p3 s2)
e5:4 a4 b4 |
% bar 40 (p3 s2)
c5:4 b4:2 |
% bar 41 (p3 s3)
a4:2. |
% bar 42 (p3 s3)
r:2. |
% bar 43 (p3 s3)
d5:4 d5 a5 |
% bar 44 (p3 s3)
a5:2 g5:4 |
% bar 45 (p3 s3)
a5:4 d5 e5 |
% bar 46 (p3 s3)
f5:4 e5:2 |
% bar 47 (p3 s3) poco rit.
d5:2.~ |
% bar 48 (p3 s4)
d5:2 r:4 |
% bar 49-50 (p3 s4) a Tempo
r:2. | r:2. |
% bar 51 (p3 s4) (R) p
d5:4 a4:4. g4:8 // f4:2 e4:4 |
% bar 52 (p3 s4)
a4:4 f4:4. e4:8 // f4:4 d4 a3~ |
% bar 53 (p3 s4)
<a3 d4>:2 r:4 |
% bar 54 (p3 s4)
r:2. |
% bar 55 (p3 s4) pp
d6:4 a5:4. g5:8 // f5:2 e5:4 |
% bar 56 (p4 s1)
a5:2 b5:4 // f5:4 e5 d5 |
% bar 57 (p4 s1)
c6:4~ c6:8 a5 g5 a5 // e5:2 d5:4 |
% bar 58 (p4 s1)
c6:4~ c6:8 a5 g5 a5 // c5:2 d5:4 |
% bar 59 (p4 s1)
<e5 c6>:2 r:4 |
% bar 60 (p4 s1)
r:2. |
% bar 61 (p4 s1)
c5:4~ c5:8 a4 g4 a4 // c4:4 d4 e4 |
% bar 62 (p4 s1)
c5:4~ c5:8 a4 g4 a4 // g4:4 f4 e4 |
% bar 63 (p4 s2)
<d4 bb4>:2. |
% bar 64 (p4 s2)
<e4 g4>:2 r:4 |
% bar 65 (p4 s2) (G)
a4:2 bb4:4 // f4:2. |
% bar 66 (p4 s2)
c5:2 c5:4 // f4:4 g4 a4~ |
% bar 67 (p4 s2)
a4:4 g4 f4 // d5:4 d5:2 |
% bar 68 (p4 s2)
c5:2 f5:4 // e4:4 d4 c4~ |
% bar 69 (p4 s2)
c4:4 f4:2 // e5:4 d5:2 |
% bar 70 (p4 s2)
c5:2 r:4 // e4:4 g4 f4 |
% bar 71 (p4 s2)
c5:2 c5:4 // e4:4 d4 f4 |
% bar 72 (p4 s3)
g4:2 a4:4 // d4:4 c4 eb4 |
% bar 73 (p4 s3)
bb4:4 bb4:2 // d4:8 e4 f4:4 g4 |
% bar 74 (p4 s3)
a4:2 c5:4 // c4:4 f4 e4 |
% bar 75 (p4 s3)
c5:4 bb4 a4 // d4:2 f4:4 |
% bar 76 (p4 s3)
g4:2 r:4 // e4:4 d4 e4 |
% bar 77 (p4 s3)
c5:2 c5:4 // f4:4 g4 eb4 |
% bar 78 (p4 s3)
d5:2 d5:4 // d4:4 g4 f4 |
% bar 79 (p4 s3)
c5:4 bb4:2 // e4:2 d4:4 |
% bar 80 (p4 s3)
c#4:4 d4 b3~ // a4:2 a4:4 |
% bar 81 (p4 s4)
g4:4 g4:2 // b3:4 c4 bb3 |
% bar 82 (p4 s4)
f4:2 r:4 // a3:2 r:4 |
% bar 83 (p4 s4)
r:2. |
% bar 84 (p4 s4) (R)
a4:2 bb4:4 // f4:2 g4:4 |
% bar 85 (p4 s4)
c5:2 c5:4 // a4:2.~ |
% bar 86 (p4 s4)
a4:2 g4:8 f4 // d5:4 d5:2 |
% bar 87 (p4 s4)
c5:2 f5:4 // e4:2 f4:4 |
% bar 88 (p4 s4)
e5:4 d5:2 // g4:2 f4:4 |
% bar 89 (p4 s4)
c5:2 r:4 // e4:2 r:4 |
`,
    lh: `
% bar 1 (p2 s1) (G) bass clef
d3:4 d3 a3 |
% bar 2 (p2 s1)
a3:2 g3:4 |
% bar 3 (p2 s1)
a3:4 e3 f3 |
% bar 4 (p2 s1)
g3:4 f3:2 |
% bar 5 (p2 s1)
e3:2.~ |
% bar 6 (p2 s1)
e3:2 r:4 |
% bar 7 (p2 s1) (R)
a3:2.~ // e4:2 f4:4 |
% bar 8 (p2 s1)
a3:2.~ // e4:2 d4:4 |
% bar 9 (p2 s2) dim.
a3:4 r r // c4:8 d4 c4 b3 a3 b3 |
% bar 10 (p2 s2)
c4:8 d4 c4 b3 a3 b3 |
% bar 11 (p2 s2)
<a3 c4>:2.~ |
% bar 12 (p2 s2)
<a3 c4>:2 r:4 |
% bar 13 (p2 s2) (G)
d3:4 d3 a3 |
% bar 14 (p2 s2)
a3:2 g3:4 |
% bar 15 (p2 s2)
a3:4 e3 f3 |
% bar 16 (p2 s2)
g3:4 f3:2 |
% bar 17 (p2 s2)
d3:2.~ |
% bar 18 (p2 s3) then treble clef
d3:2 r:4 |
% bar 19 (p2 s3) (R) pp
d4:2.~ // a4:2 bb4:4 |
% bar 20 (p2 s3)
d4:2.~ // a4:2 g4:4 |
% bar 21 (p2 s3)
d4:4 r r // f4:8 g4 f4 e4 d4 e4 |
% bar 22 (p2 s3)
f4:8 g4 f4 e4 d4 e4 |
% bar 23 (p2 s3)
<d4 f4>:2.~ |
% bar 24 (p2 s3) fermata on the rest
<d4 f4>:2 r:4 |
% bar 25 (p2 s3) Flute 8
r:8 f4 bb4 a4 g4 f4 |
% bar 26 (p2 s3)
e4:8 f4 e4 d4 e4 c4 |
% bar 27 (p3 s1)
c5:8 d5 c5 bb4 a4 f4 |
% bar 28 (p3 s1)
d4:8 c4 d4 f4 bb4 a4 |
% bar 29 (p3 s1)
g4:8 c4 e4 g4 c5 bb4 |
% bar 30 (p3 s1)
a4:8 bb4 a4 g4 f4 e4 |
% bar 31 (p3 s1)
d4:8 e4 d4 c4 d4 f4 |
% bar 32 (p3 s1)
e4:8 c4 c5 bb4 a4 f4 |
% bar 33 (p3 s1) then bass clef
bb4:8 c5 d5 bb4 a4 g4 |
% bar 34 (p3 s2)
f4:8 d4 c4 bb3 a3 g3 |
% bar 35 (p3 s2)
f3:8 bb3 a3 g3 f3 e3 |
% bar 36 (p3 s2) then treble clef
d3:4 r r |
% bar 37 (p3 s2)
r:8 c4 d4 c4 b3 e4 |
% bar 38 (p3 s2)
c4:8 b3 c4 g4 a4 a3 |
% bar 39 (p3 s2)
b3:8 c4 d4 c4 d4 g3 |
% bar 40 (p3 s2)
g4:8 e4 d4 c4 d4 e4 |
% bar 41 (p3 s3)
c4:8 d4 e4 f4 g4 a4 |
% bar 42 (p3 s3)
b4:8 c5 a4 g4 f4 e4 |
% bar 43 (p3 s3)
f4:8 g4 a4 f4 e4 a4 |
% bar 44 (p3 s3)
f4:8 e4 f4 c4 d4 bb4 |
% bar 45 (p3 s3)
a4:8 e4 g4 f4 e4 d4 |
% bar 46 (p3 s3)
c4:8 d4 e4 f4 g4 a4 |
% bar 47 (p3 s3) poco rit.
f4:8 g4 a4 bb4 c5 d5 |
% bar 48 (p3 s4)
a4:8 bb4 c5 d5 e5 f5 |
% bar 49 (p3 s4) a Tempo
d5:4 r r |
% bar 50 (p3 s4) then bass clef
r:2. |
% bar 51 (p3 s4) (R) p
d3:2.~ // a3:2 bb3:4 |
% bar 52 (p3 s4)
d3:2.~ // a3:2 g3:4 |
% bar 53 (p3 s4)
<d3 f3>:2 r:4 |
% bar 54 (p3 s4) then treble clef
r:2. |
% bar 55 (p3 s4) pp
d4:2.~ // a4:2 bb4:4 |
% bar 56 (p4 s1)
d4:2. // a4:4 g4 f4 |
% bar 57 (p4 s1)
c4:2.~ // g4:2 f4:4 |
% bar 58 (p4 s1)
c4:2.~ // e4:2 f4:4 |
% bar 59 (p4 s1)
<c4 g4>:2 r:4 |
% bar 60 (p4 s1)
r:2. |
% bar 61 (p4 s1) read in bass clef (no clef change printed)
c3:2.~ // e3:4 f3 g3 |
% bar 62 (p4 s1)
c3:2.~ // bb3:4 a3 c4 |
% bar 63 (p4 s2) c3 tied on into bar 64
<c3 g3>:2.~ |
% bar 64 (p4 s2)
<c3 bb3>:2 r:4 |
% bar 65 (p4 s2) (G)
r:4 f3 g3 |
% bar 66 (p4 s2)
a3:4 e3 f3 |
% bar 67 (p4 s2)
bb3:2.~ |
% bar 68 (p4 s2)
bb3:2 a3:4 |
% bar 69 (p4 s2)
r:4 a3 b3 // g3:2. |
% bar 70 (p4 s2)
c4:2.~ // r:4 e3 d3 |
% bar 71 (p4 s2)
c4:4 bb3 a3 // c3:2.~ |
% bar 72 (p4 s3)
c3:2.~ // bb3:4 a3 f#3 |
% bar 73 (p4 s3)
c3:4 d3 e3 // g3:4 c4:2 |
% bar 74 (p4 s3)
f3:4 g3 a3 |
% bar 75 (p4 s3)
bb3:2.~ |
% bar 76 (p4 s3)
bb3:2. |
% bar 77 (p4 s3)
r:4 g3 a3 // a3:4 e3 f3 |
% bar 78 (p4 s3)
bb3:2 a3:4 // bb2:2. |
% bar 79 (p4 s3)
g3:2. // c3:2 d3:4 |
% bar 80 (p4 s3)
g3:4 a3 f3~ // e3:4 f3 d3~ |
% bar 81 (p4 s4)
f3:4 e3:2 // d3:4 c3:2 |
% bar 82 (p4 s4)
f3:2 r:4 |
% bar 83 (p4 s4)
r:2. |
% bar 84 (p4 s4) (G)
r:2. |
% bar 85 (p4 s4)
f3:4 f3 c4 |
% bar 86 (p4 s4)
c4:2 bb3:4 |
% bar 87 (p4 s4)
c4:4 g3 a3 |
% bar 88 (p4 s4)
c4:4 b3:2 |
% bar 89 (p4 s4)
c4:2 r:4 |
`,
    ped: `
% bar 1-6 (p2 s1) tacet
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 7-8 (p2 s1)
a2:2.~ | a2:2.~ |
% bar 9 (p2 s2)
a2:4 r r |
% bar 10-17 (p2 s2)
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 18 (p2 s3)
r:2. |
% bar 19-20 (p2 s3)
d2:2.~ | d2:2.~ |
% bar 21 (p2 s3)
d2:4 r r |
% bar 22-24 (p2 s3)
r:2. | r:2. | r:2. |
% bar 25-26 (p2 s3)
d3:4 r r | c3:4 r r |
% bar 27-31 (p3 s1)
a2:4 r r | bb2:4 r r | c3:4 r r | f3:4 r r | bb2:4 r r |
% bar 32-33 (p3 s1)
c3:4 r d3 | g2:4 r a2 |
% bar 34-35 (p3 s2)
d3:4 r r | r:2. |
% bar 36-40 (p3 s2)
d3:4 d3 a3 | a3:2 g3:4 | a3:4 e3 f3 | g3:4 f3:2 | e3:2. |
% bar 41 (p3 s3)
r:2. |
% bar 42-46 (p3 s3)
a3:4 a3 d4 | d4:2 c4:4 | d4:4 a3 bb3 | c4:4 bb3:2 | a3:2. |
% bar 47 (p3 s3)
r:4 d2:2~ |
% bar 48 (p3 s4)
d2:4 r r |
% bar 49-50 (p3 s4)
d3:4~ d3:8 c3 a2 c3 | d3:4~ d3:8 c3 a2 c3 |
% bar 51-52 (p3 s4)
d3:4 r r | r:2. |
% bar 53-54 (p3 s4)
d3:4~ d3:8 c3 a2 c3 | d3:4~ d3:8 c3 a2 c3 |
% bar 55 (p3 s4)
d3:4 r r |
% bar 56-62 (p4 s1)
r:2. | r:4 c3 r | r:4 c2 r | c3:4 g2:4. f2:8 | g2:4 e2:4. d2:8 | c2:2 r:4 | r:2. |
% bar 63-64 (p4 s2)
r:2. | r:2. |
% bar 65-66 (p4 s2)
f2:2.~ | f2:4 r r |
% bar 67-68 (p4 s2)
r:2. | r:2. |
% bar 69-70 (p4 s2)
g2:2. | c3:4 r r |
% bar 71 (p4 s2)
r:2. |
% bar 72-80 (p4 s3) tacet
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 81-84 (p4 s4)
g2:4 c3 r | f3:4 c3:4. bb2:8 | c3:4 a2:4. g2:8 | f2:2. |
% bar 85-87 (p4 s4)
r:2. | r:2. | r:2. |
% bar 88-89 (p4 s4)
g2:2. | c3:4 c3 d3 |
`,
  },
  holds: [{ bar: 24, beat: 3, sec: 0.8 }],
  rit: [{ bar: 47, toBar: 49, factor: 0.85 }],
  registration: [
    { bar: 1, type: 'preset', preset: 'clear' },
    { bar: 1, type: 'stops', stops: ['great_principal8', 'great_flute8', ...SW_SOFT, ...PED_SOFT] },
    { bar: 1, type: 'swell', value: 0.25 },
    { bar: 9, type: 'swell', value: 0.2 },
    { bar: 10, type: 'swell', value: 0.13 },
    { bar: 11, type: 'swell', value: 0.06 },
    { bar: 19, type: 'swell', value: 0.25 },
    { bar: 24, beat: 3, type: 'stops', stops: ['swell_hautbois8', 'swell_bourdon8', 'great_flute8', ...PED_SOFT] },
    { bar: 24, beat: 3, type: 'swell', value: 0.5 },
    { bar: 36, type: 'stops', stops: ['swell_hautbois8', 'swell_bourdon8', 'great_flute8', ...PED_THEME] },
    { bar: 50, type: 'stops', stops: [...SW_SOFT, 'great_flute8', ...PED_THEME] },
    { bar: 50, type: 'swell', value: 0.4 },
    { bar: 55, type: 'swell', value: 0.22 },
    { bar: 65, type: 'stops', stops: [...SW_SOFT, 'great_principal8', 'great_flute8', ...PED_THEME] },
    { bar: 84, type: 'swell', value: 0.35 },
  ],
  notes: [
    'Part 1 of 2: bars 1-89 = printed pp. 2-4 (Allegretto, 3/4, F major; no pickup, no repeat signs, nothing written out). Page/system -> bars: p2 s1 = 1-8, p2 s2 = 9-17, p2 s3 = 18-26; p3 s1 = 27-33, p3 s2 = 34-40, p3 s3 = 41-47, p3 s4 = 48-55; p4 s1 = 56-62, p4 s2 = 63-71, p4 s3 = 72-80, p4 s4 = 81-89. 89 bars. Nothing is tied from bar 89 into p. 5 (RH and LH end with quarter rests; the pedal ends on its own C3 C3 D3).',
    'Every system was read bar by bar on zoomed crops with pitch guide lines, then checked a second time against the proof listing. Ledger lines in this engraving sit about a third of a space further out than expected, so ledger notes (A5, C6, D6 in the RH; C4, E4, F4 above the bass staff; C4, B3, A3, G3 below the treble staff) were read by counting ledgers.',
    'Tempo: no metronome mark is printed; quarter = 100 is an editorial tempo. "poco rit." (bar 47) is a rit to bar 49 (factor 0.85); "a Tempo" (bar 49) returns to 100. The fermata at bar 24 beat 3 (over the RH and LH quarter rests) is a 0.8 s hold. No other fermata, breath mark, hairpin or tempo word is printed on pp. 2-4.',
    'Manuals: (G) at bar 1 = LH on the great (the RH rests until bar 7). (R) pp at bar 7 is printed between the staves: both hands on the swell (the LH is the inner part of the Récit texture) until (G) at bar 13 (LH). (R) pp at bar 19: both hands on the swell. Bar 25 "Cor anglais" on the RH (swell) and "Flûte 8" on the LH (great). (R) p at bar 51: both hands on the swell. (G) at bar 65 is printed between the staves: both hands on the great. Bar 84: (R) above the RH (swell), (G) above the LH (great).',
    'Registration (editorial apart from Cor anglais / Flûte 8; no couplers, so it starts from the clear preset): Récit pp = bourdon 8 + gambe 8, box 0.25; the dim. of bars 9-12 closes the box in steps (0.2, 0.13, 0.06); bar 19 pp back to 0.25. G theme (bars 1-6, 13-17) = principal 8 + flûte 8 (Flûte 8 alone is asked for only at bar 25, so a fuller G is assumed before it). Bar 25 Cor anglais = hautbois 8 + bourdon 8 on the swell, box 0.5, with great flûte 8 alone; the change is placed in the fermata rest (bar 24 beat 3). Pedal = soubasse 16 alone for the held pp notes, with principal 8 added from bar 36 where the pedal carries the noël tune. Bar 50 (pedal alone) the swell returns to bourdon 8 + gambe 8 for (R) p at bar 51 (box 0.4), pp at bar 55 (box 0.22). Bar 65 (G) = principal 8 + flûte 8. Bar 84 (R): box 0.35.',
    'Uncertain: bar 19 LH lower D4 is printed as a plain half note (no dot) tied into bar 20; written as a dotted half (d4:2.~) to fill the bar, as in the parallel bar 55, where the dot is printed.',
    'Uncertain: bars 61-62 LH. No clef change is printed after the treble clef of bar 54, but these two bars are read in the bass clef (E3 F3 G3 and Bb3 A3 C4 over a tied C3): the lower note is tied into the bass-clef C3 that opens p4 s2 (bar 63), and a treble reading would put the LH above the RH. Probably a bass clef omitted from the plate.',
    'Uncertain: bars 63-64 LH. The arc under the two C3s is read as a tie (C3 held from bar 61 to bar 64 beat 2, a pedal point); the matching arcs G3 -> Bb3 in the LH and in the RH join different pitches and are slurs.',
    'Uncertain: bar 76 RH upper half note. The head is squeezed against the E4 of the lower voice; read as G4 (C7 harmony: G4 E4 over Bb3). A4 is the alternative.',
    'Uncertain: bar 81 LH first chord read as F3/D3 tied from bar 80 (heads slightly offset); bar 81 RH lower B3 is B natural, tied from the B natural of bar 80; the flat is printed on the beat-3 Bb3.',
    'Bar 54 LH: a small hollow glyph is printed above the whole rest, before the treble clef. Read as a plate mark and ignored.',
    'Checked against the scan after the proof tool flagged it: bar 31 pedal Bb2 under RH A5 (a Bb major 7th) is as printed. Also checked: bar 38 LH last eighth is A3 (not B3); bar 59 RH is <e5 c6>; bar 48 RH is the D5 tied from bar 47.',
    'Pedal range: the noël tune in the pedal (bars 36-46) rises to C4 and D4 (bars 42-45), above the pedal compass; the player octave-folds those notes (proof: 14 notes outside the compass).',
    'Staccato dots (pedal bars 25-33, LH bars 85-87) are written at full value. Slurs are not modelled; ties are written only between the same pitches.',
    'Built duration at the placeholder tempo: 164.6 s (89 bars).',
  ],
};
