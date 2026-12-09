// Léon Boëllmann, Offertoire sur des Noëls (A. Durand & Fils, Paris, plate D. & F. 5351), second half.
// Transcribed from the Sibley Music Library scan, printed pages 5-7. The first half (pp. 2-4) is a separate file.
export default {
  title: 'Offertoire sur des Noëls (pages 5-7)',
  meter: [{ bar: 1, sig: '3/4' }],
  tempo: [
    { bar: 1, bpm: 108, unit: '4' }, // poco animato (editorial base 100, +8 %)
    { bar: 23, bpm: 100, unit: '4' }, // a Tempo
    { bar: 65, bpm: 80, unit: '4' }, // Più lento (-20 %), to the end
  ],
  manuals: [
    { bar: 1, rh: 'swell', lh: 'great', ped: 'pedal' }, // (R) / (G) in force from p. 4
    { bar: 38, rh: 'great' }, // ff: editorial, the R.H. joins the L.H. on the full G.O.
    { bar: 47, rh: 'swell', lh: 'swell' }, // p, "(R) anches" under the L.H.
    { bar: 65, rh: 'great', lh: 'great' }, // ff Più lento: editorial (no manual printed)
    { bar: 90, rh: 'swell', lh: 'swell' }, // "(R) pp"
  ],
  parts: {
    rh: `
% bar 1-4 (p5 system 1; (R) from p4)
r:2. |
a4:4 a4 e5 |
e5:2 d5:4 |
e5:4 b4 <a4 c5> |
% bar 5-8 (p5 system 1)
e5:8 c5 b4 a4 g#4 f#4 // g#4:4 d#4:2 |
e4:8 r:8 r:4 r:4 |
g#4:2 a4:4 // s:4 e4:4 f#4:4 |
b4:2 b4:4 // g#4:4 b3 e4~ |
% bar 9-12 (p5 system 2)
c5:4 c5:2 // e4:2. |
a4:2.~ |
a4:4 d4 d5 |
r:2. |
% bar 13-15 (p5 system 2)
r:8 d5 e5 f#5 g5 a5 |
bb5:8 a5 g5 a5 f5 g5 |
e5:2 f5:4 // c5:2.~ |
% bar 16-20 (p5 system 3)
g5:2 g5:4 // c5:4 e5 d5 |
a5:4 a5:2 // c#5:4 a4:2~ |
f5:4 e5 d5 // a4:2. |
c5:4 d5 e5 // a4:4 b4 c5 |
d5:4 c5 b4 // b4:4 a4 g#4 |
% bar 21-24 (p5 system 3; pp at bar 22)
a4:4 r:4 r:4 |
<e4 g#4>:4 r:4 r:4 |
<c4 e4 a4>:4 r:4 r:4 |
r:4 <g4 bb4>:2~ // e4:2 d4:4 |
% bar 25-28 (p5 system 4; f at bar 28)
<g4 a4>:4 r:4 r:4 // e4:4 e4 a4 |
r:4 <bb4 d5>:2 // a4:2 g4:4 |
c#5:4 r:4 r:4 // a4:4 a4 f5 |
<f4 f5>:2.~ |
% bar 29-31 (p5 system 4)
<f4 f5>:8 e5 d5 c5 b4 e5 |
d5:8 c5 b4 a4 g#4 c5 |
b4:8 a4 g#4 f4 e4 d4 |
% bar 32-35 (p6 system 1; sempre cresc. from bar 33)
c#4:8 bb4 a4 g4 f4 e4 |
d4:4 d4 a4 |
r:4 <c5 eb5>:2~ // a4:2 g4:4 |
<c5 d5>:4 r:4 r:4 // a4:4 a4 d5 |
% bar 36-39 (p6 system 1; ff at bar 38)
r:4 <eb5 g5>:2 // d5:2 c5:4 |
f#5:4 r:4 r:4 // d5:4 d5 bb5 |
<bb4 bb5>:2.~ |
<bb4 bb5>:8 a5 g5 f5 e5 g5 |
% bar 40-43 (p6 system 2)
f5:8 e5 d5 c#5 b4 d5 |
c#5:8 a4 g4 f4 e4 g4 |
f4:8 e4 d4 c#4 b3 d4 |
c#4:8 d4 e4:2 |
% bar 44-46 (p6 system 2; dim., fermata at bar 46, then double bar and D major)
e4:2.~ // d4:2. // g#3:2. |
e4:2. // d4:2. // g3:2.~ |
e4:2. // c#4:2. // g3:2. |
% bar 47-49 (p6 system 3; p, "(R) anches")
f#4:2 g4:4 // d4:2.~ |
a4:2 <d4 a4>:4 // d4:2 s:4 |
<d4 b4>:4 <d4 b4>:2 |
% bar 50-52 (p6 system 3)
<d4 a4>:2 <f#4 d5>:4 |
<e4 c#5>:4 <e4 b4>:2 |
<e4 a4>:2 r:4 |
% bar 53-56 (p6 system 3)
a4:2 a4:4 // <a3 c#4 e4>:2. |
e4:2 f#4:4 // c4:2. |
g4:4 g4:2 // <b3 e4>:2. |
<d4 f#4>:2 <e4 a4>:4 |
% bar 57-59 (p6 system 4)
<f#4 a4>:4 <e4 g4> <d4 f#4> |
e4:2 r:4 |
a4:2 a4:4 // f#4:2 e4:4 |
% bar 60-62 (p6 system 4)
b4:2 b4:4 // d4:4 g4 f#4 |
a4:4 g4:2 // e4:2 d4:4 |
<c#4 f#4>:2 <d4 f#4>:4 |
% bar 63-65 (p6 system 4; Più lento and ff at bar 65)
<d4 e4>:4 <c#4 e4>:2 |
d4:2 r:4 |
<f#4 d5 f#5>:2 <g4 d5 g5>:4 |
% bar 66-68 (p7 system 1)
<a4 d5 a5>:2 <a4 f#5 a5>:4 |
<b4 d5 b5>:4 <b4 d5 b5>:2 |
<a4 d5 a5>:2 <d5 f#5 d6>:4 |
% bar 69-70 (p7 system 1)
<c#5 e5 c#6>:4 <b4 e5 b5>:2 |
<a4 e5 a5>:2 r:4 |
% bar 71-73 (p7 system 1; bar 71 lower voice starts on the a4 of the half chord)
<a4 d5 a5>:2 <a4 c#5 a5>:4 // s:8 g4:8 f#4 e4 f#4 e4 |
<a4 e5>:2 <d5 f#5>:4 // d4:8 c#4 d4 c#4 b3 a3 |
<a4 c#5 g5>:4 <a4 c#5 g5>:2 |
% bar 74-76 (p7 system 2)
<a4 d5 f#5>:2 <a4 f#5 a5>:4 |
a5:4 g5:4 <f#4 d5 f#5>:4 // c#5:2 s:4 // a4:4 g4:4 s:4 |
<e4 a4 e5>:2 r:4 |
% bar 77-78 (p7 system 2)
<a4 d5 a5>:2 <a4 d5 a5>:4 |
<b4 d5 b5>:2 <b4 g5 b5>:4 |
% bar 79-81 (p7 system 2)
<a4 e5>:2.~ // a5:4 g5:2 |
<a4 d5 f#5>:2 <b4 d5 f#5>:4 |
<d5 e5>:4 e5:2 // b4:2 c#5:4 |
% bar 82-83 (p7 system 3; "ôtez anches" at bar 82, dim. from bar 83)
d5:2.~ // c#5:8 b4 a4 g4 a4 g4 |
d5:2. // f#4:8 e4 f#4 e4 d4 c4 |
% bar 84-85 (p7 system 3; c naturals printed in bars 83 and 85)
g4:2.~ // g5:8 f#5 e5 d5 e5 d5 |
g4:2 r:4 // c5:8 b4 c5 b4 a4 g4 |
% bar 86-87 (p7 system 3)
<e4 g4 a4>:2.~ |
<e4 g4 a4>:2.~ // a3:2. |
% bar 88-89 (p7 system 3; p at bar 88)
a4:4 r:4 r:4 // <d4 f#4>:4 d4 a4 |
a4:2 g4:4 |
% bar 90-91 (p7 system 4; "(R) pp"; only the g4 is tied from 90 to 91, so it is written as its own voice)
g4:2.~ // <db4 eb5>:2. |
g4:2. // <c#4 c#5>:2. |
% bar 92-94 (p7 system 4)
<d4 f#4 d5>:4 r:4 r:4 |
r:2. |
r:2. |
% bar 95-97 (p7 system 4; ppp at bar 95)
<db4 g4 eb5>:2.~ |
<db4 g4 eb5>:2. |
<c#4 g4 c#5>:2. |
% bar 98-102 (p7 system 4; rall. from bar 98, chord tied to the final fermata)
<d4 f#4 d5>:2.~ |
<d4 f#4 d5>:2.~ |
<d4 f#4 d5>:2.~ |
<d4 f#4 d5>:2.~ |
<d4 f#4 d5>:2. |
`,
    lh: `
% bar 1-4 (p5 system 1; (G) from p4)
c4:2 d4:4 // a3:2 b3:4 |
e4:2 e4:4 // c4:2. |
f4:4 f4:2 // b3:2~ b3:8 a3:8 |
<g#3 e4>:2 r:4 |
% bar 5-8 (p5 system 1)
r:2. |
r:8 c4 b3 a3 g#3 f#3 |
e3:4 r:4 r:4 |
r:2. |
% bar 9-12 (p5 system 2)
r:8 e3 f#3 g#3 a3 b3 |
c4:8 b3 a3 b3 g3 a3 |
<d3 f#3>:2 <e3 g3>:4 |
<f#3 a3>:2 <f#3 a3>:4 |
% bar 13-15 (p5 system 2)
<g3 bb3>:4 <g3 bb3>:2 |
g3:2.~ |
g3:4 c4 d4 |
% bar 16-20 (p5 system 3)
e4:2.~ |
e4:4 b3 c#4 |
d4:4 e4 f4 |
e4:2.~ |
e4:2.~ |
% bar 21-24 (p5 system 3; M.D. upper voice at bar 23)
e4:4 r:4 r:4 |
<e3 b3>:4 r:4 r:4 |
a3:4 a3 e4 // a2:4 a2 e3 |
r:4 <g3 bb3>:2~ // e3:2 d3:4 |
% bar 25-28 (p5 system 4)
<g3 a3>:4 r:4 r:4 // e3:4 e3 a3 |
r:4 <bb3 d4>:2 // a3:2 g3:4 |
c#4:4 r:4 r:4 // a3:4 a3 f4 |
r:4 <b3 d4>:2~ |
% bar 29-31 (p5 system 4)
<b3 d4>:8 e4 d4 c4 b3 e4 |
d4:8 c4 b3 a3 g#3 c4 |
b3:8 a3 g#3 f3 e3 d3 |
% bar 32-35 (p6 system 1; bar 34 e4 printed without its flat, read as eb4 like the R.H.)
c#3:8 bb3 a3 g3 f3 e3 |
d3:4 d3 a3 |
r:4 <c4 eb4>:2~ // a3:2 g3:4 |
<c4 d4>:4 r:4 r:4 // a3:4 a3 d4 |
% bar 36-39 (p6 system 1; treble clef from bar 36)
r:4 <eb4 g4>:2 // d4:2 c4:4 |
f#4:4 r:4 r:4 // d4:4 d4 bb4 |
r:4 <e4 g4>:2~ |
<e4 g4>:8 a4 g4 f4 e4 g4 |
% bar 40-43 (p6 system 2; bass clef from bar 41)
f4:8 e4 d4 c#4 b3 d4 |
c#4:8 a3 g3 f3 e3 g3 |
f3:8 e3 d3 c#3 b2 d3 |
c#3:8 d3 e3:2~ |
% bar 44-46 (p6 system 2)
e3:2.~ |
e3:2.~ |
e3:2. |
% bar 47-49 (p6 system 3; (R) anches)
<d3 f#3>:2 <e3 g3>:4 |
a3:4 d4 c#4 // f#3:2 f#3:4 |
<g3 b3>:4 <g3 b3>:2 |
% bar 50-52 (p6 system 3)
<f#3 a3>:2 <f#3 b3>:4 |
c#4:4 b3:2 // a3:2 g#3:4 |
<a3 c#4>:2 r:4 |
% bar 53-56 (p6 system 3)
r:2. |
a3:2 a3:4 |
e3:2 g3:4 |
b3:2 a3:4 |
% bar 57-59 (p6 system 4)
a3:2.~ |
a3:2 r:4 |
a3:2. |
% bar 60-62 (p6 system 4)
b3:2 d4:4 |
c#4:2 b3:4 |
a#3:2 b3:4 |
% bar 63-65 (p6 system 4)
b3:4 g3:2 |
f#3:4 r:8 a3:8 b3 c#4 |
d4:8 c#4 b3 a3 b3 a3 |
% bar 66-68 (p7 system 1)
g3:8 f#3 g3 f#3 e3 d3 |
r:2. |
r:2. |
% bar 69-70 (p7 system 1)
r:8 e4:8 d4 c#4 d4 e4 |
c#4:2 r:4 |
% bar 71-73 (p7 system 1)
r:2. |
r:2. |
r:2. |
% bar 74-76 (p7 system 2)
r:2. |
a3:2.~ |
a3:8 b3:8 <a3 c#4>:4 <b3 d4>:8 <c#4 e4>:8 |
% bar 77-78 (p7 system 2)
<d4 f#4>:2 <d4 f#4>:4 |
<d4 g4>:2 <e4 g4>:4 |
% bar 79-81 (p7 system 2)
a4:8 g4 f#4 e4 f#4 e4 |
d4:8 c#4 d4 c#4 b3 a3 |
g3:4 e3 a3 |
% bar 82-85 (p7 system 3)
d3:2. |
a3:2. |
b3:2. |
d4:2 r:4 |
% bar 86-89 (p7 system 3)
r:2. |
r:2. |
d3:4 d3 a3 |
a3:2 g3:4 |
% bar 90-91 (p7 system 4; the a3 is tied from 91 into 92)
<bb2 eb3 bb3>:2. |
<e3 a3>:2.~ |
% bar 92-94 (p7 system 4)
<d3 a3>:4 r:4 r:4 |
r:2. |
r:2. |
% bar 95-97 (p7 system 4)
<bb2 eb3 bb3>:2.~ |
<bb2 eb3 bb3>:2. |
<e3 a3>:2. |
% bar 98-102 (p7 system 4)
<d3 a3>:2.~ |
<d3 a3>:2.~ |
<d3 a3>:2.~ |
<d3 a3>:2.~ |
<d3 a3>:2. |
`,
    ped: `
% bar 1-4 (p5 system 1)
e3:4 e2:2~ | e2:2.~ | e2:2.~ | e2:4 d3 c3 |
% bar 5-8 (p5 system 1)
b2:2. | e3:4 r:4 r:4 | r:2. | r:2. |
% bar 9-12 (p5 system 2)
a2:2.~ | a2:4 b2 c3 | d3:4 r:4 r:4 | r:4 d2:4 d3:4 |
% bar 13-15 (p5 system 2)
g2:2.~ | g2:4 a2 bb2 | c3:4 c2:2~ |
% bar 16-20 (p5 system 3)
c2:4 c3 bb2 | a2:2. | d2:2. | e2:2. | e3:2 d3:4 |
% bar 21-24 (p5 system 3)
c3:4 d3 e3 | d3:4 c3 b2 | a2:4 r:4 r:4 | r:2. |
% bar 25-28 (p5 system 4)
r:2. | r:2. | r:2. | g#2:2.~ |
% bar 29-31 (p5 system 4)
g#2:4 r:4 r:4 | r:2. | r:2. |
% bar 32-35 (p6 system 1)
r:4 a2:2 | d2:4 d2 a2 | a2:2 g2:4 | a2:4 a2 d3 |
% bar 36-39 (p6 system 1)
d3:2 c3:4 | d3:4 r:4 r:4 | c#3:2.~ | c#3:4 r:4 r:4 |
% bar 40-43 (p6 system 2)
r:2. | r:2. | r:2. | r:2. |
% bar 44-46 (p6 system 2)
b2:2. | a2:2.~ | a2:2. |
% bar 47-49 (p6 system 3)
r:2. | r:2. | r:2. |
% bar 50-52 (p6 system 3)
r:4 r:4 b2:4 | c#3:8 d3:8 e3:4 e2:4 | a2:2 r:4 |
% bar 53-56 (p6 system 3)
r:2. | r:2. | e3:2 e3:4 | b2:2 c#3:4 |
% bar 57-59 (p6 system 4)
d3:4 d3:2 | c#3:2 e3:4 | e3:4 d3 c#3 |
% bar 60-62 (p6 system 4)
b2:2 r:4 | e3:2 e3:4 | f#3:2 d2:4 |
% bar 63-65 (p6 system 4; d2 tied over the page turn)
g2:4 a2:2 | d3:2 r:4 | d2:2.~ |
% bar 66-68 (p7 system 1)
d2:2. | d3:8 c#3 b2 a2 b2 a2 | g2:8 f#2 g2 f#2 e2 d2 |
% bar 69-70 (p7 system 1)
e2:2. | r:8 c#3:8 b2 a2 b2 c#3 |
% bar 71-73 (p7 system 1)
a2:2.~ | a2:2. | a3:8 g3 f#3 e3 f#3 e3 |
% bar 74-76 (p7 system 2)
d3:8 c#3 d3 c#3 b2 a2 | g2:8 f#2 e2:4 d2:4 | c#2:4 r:8 g3:8 f#3 e3 |
% bar 77-78 (p7 system 2)
d3:8 c#3 b2 a2 b2 a2 | g2:8 f#2 g2 f#2 e2 d2 |
% bar 79-81 (p7 system 2; accents on every note from the second beat of bar 80)
c#2:2. | d2:4 d3:8 c#3 b2 a2 | g2:4 e2 a2 |
% bar 82-85 (p7 system 3; d2 held through four bars)
d2:2.~ | d2:2.~ | d2:2.~ | d2:2 r:4 |
% bar 86-89 (p7 system 3; quarter-note triplet in bar 87)
d3:8 c#3 b2 a2 b2 a2 | g2:8 f#2 g2:4t f#2 e2 | d2:4 r:4 r:4 | r:2. |
% bar 90-94 (p7 system 4; p at bar 92; a3 slurred, not tied, to g3)
r:2. | r:2. | d3:4 d3 a3 | a3:2. | g3:2. |
% bar 95-98 (p7 system 4)
r:2. | r:2. | r:2. | r:2. |
% bar 99-102 (p7 system 4; final d2 printed as a half note with no rest after it)
d2:4 d2 a2 | a2:2.~ | a2:2. | d2:2 s:4 |
`,
  },
  holds: [
    { bar: 47, sec: 1.2 }, // fermata on the A7 chord of bar 46, before the double bar
  ],
  rit: [
    { bar: 19, toBar: 22, toBeat: 3, factor: 0.85 }, // poco rit. (with dashes to bar 22)
    { bar: 98, factor: 0.6 }, // rall. to the final fermata (no toBar: runs to the end)
  ],
  // 'tutti' first so that the couplers (Récit to G.O., both tirasses) are on; each 'stops'
  // event then replaces the stop list and keeps them.
  registration: [
    { bar: 1, type: 'preset', preset: 'tutti' },
    {
      bar: 1, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_flute8',
        'pedal_soubasse16',
      ],
    },
    { bar: 1, type: 'swell', value: 0.5 },
    { bar: 22, type: 'swell', value: 0.28 }, // pp
    // bars 24-27 cres-cendo: the box opens bar by bar
    { bar: 24, type: 'swell', value: 0.4 },
    { bar: 25, type: 'swell', value: 0.52 },
    { bar: 26, type: 'swell', value: 0.64 },
    { bar: 27, type: 'swell', value: 0.74 },
    // bar 28 f: G.O. fonds 8 4 and pedal 8
    {
      bar: 28, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_principal8', 'great_flute8', 'great_prestant4',
        'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 28, type: 'swell', value: 0.8 },
    // bars 33-37 sempre cresc. to the ff of bar 38
    { bar: 33, type: 'swell', value: 0.86 },
    {
      bar: 34, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_principal8', 'great_flute8', 'great_prestant4', 'great_doublette2',
        'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 34, type: 'swell', value: 0.92 },
    {
      bar: 36, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4', 'great_doublette2', 'great_pleinjeu',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 36, type: 'swell', value: 1.0 },
    { bar: 38, type: 'preset', preset: 'tutti' }, // ff: full organ with the reeds
    // bars 44-46 dim. (hairpin): reeds and mixtures off, then down to soft fonds
    {
      bar: 44, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4',
        'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 44, type: 'swell', value: 0.85 },
    {
      bar: 45, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_principal8', 'great_flute8',
        'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 45, type: 'swell', value: 0.65 },
    {
      bar: 46, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8',
        'great_flute8',
        'pedal_soubasse16',
      ],
    },
    { bar: 46, type: 'swell', value: 0.45 },
    // bar 47 p, "(R) anches": both hands on the Récit, fonds with the hautbois
    {
      bar: 47, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'pedal_soubasse16',
      ],
    },
    { bar: 47, type: 'swell', value: 0.45 },
    { bar: 65, type: 'preset', preset: 'tutti' }, // ff Più lento
    // bar 82 "ôtez anches": the reeds off, still forte
    {
      bar: 82, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4', 'great_doublette2', 'great_pleinjeu',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    // bars 83-87 dim. - - - to the p of bar 88
    {
      bar: 83, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4',
        'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 83, type: 'swell', value: 0.85 },
    {
      bar: 84, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_principal8', 'great_flute8', 'great_prestant4',
        'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 84, type: 'swell', value: 0.7 },
    {
      bar: 85, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_principal8', 'great_flute8',
        'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 85, type: 'swell', value: 0.6 },
    { bar: 86, type: 'swell', value: 0.5 },
    {
      bar: 88, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4',
        'great_flute8',
        'pedal_soubasse16',
      ],
    },
    { bar: 88, type: 'swell', value: 0.42 }, // p
    // bar 90 "(R) pp": both hands on the Récit, soft fonds 8
    {
      bar: 90, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8',
        'pedal_soubasse16',
      ],
    },
    { bar: 90, type: 'swell', value: 0.3 },
    { bar: 95, type: 'swell', value: 0.14 }, // ppp
  ],
  notes: [
    'Second half: printed pp. 5-7, 102 bars, numbered from 1 at the first bar of p. 5. Page/system to bar map: p5 s1 bars 1-8, p5 s2 9-15, p5 s3 16-24, p5 s4 25-31; p6 s1 32-39, p6 s2 40-46, p6 s3 47-56, p6 s4 57-65; p7 s1 66-73, p7 s2 74-81, p7 s3 82-89, p7 s4 90-102 (final double bar). P. 4 ends with a complete bar, so bar 1 is a full 3/4 bar; nothing is tied over from p. 4. No repeats are printed.',
    'Every system was read on zoomed crops with ledger-line guides and pixel measurements, then checked a second time against the proof listing. Key: F major / D minor (one flat) to bar 46; double bar and D major (two sharps) from bar 47 to the end. Clefs: the L.H. staff is in treble clef for bars 36-40 and back in bass clef from bar 41.',
    'Tempo: no metronome mark is printed. Base 100 per quarter (editorial); poco animato at bar 1 = 108; poco rit. bars 19-22 (dashes to the end of bar 22) as a rit to 0.85; a Tempo at bar 23 = 100; Più lento at bar 65 = 80 (to the end); rall. from bar 98 to the end as a rit to 0.6. Fermata on the A7 chord of bar 46 (all staves) = a 1.2 s hold before bar 47. The final fermata (bar 102) has no hold.',
    'Uncertain or editorial readings: bar 34 L.H. upper note of the half-note chord is printed as e4 without a flat, against eb5 in the R.H. in the same chord: read as eb4 (misprint). Bar 10: the long arc from the R.H. a4 to the a4 of bar 11 is read as a tie. Bars 44-45: the R.H. d4 is re-struck in bar 45 (only one tie arc is printed, on the e4); g#3 (bar 44) moves to g3, tied 45-46. Bar 71: the first eighth of the R.H. lower voice shares the a4 head of the half chord, so that voice starts with an eighth spacer. Bar 71 beat 3 chord read <a4 c#5 a5> (not d5); bar 74 half chord top read f#5 (not g5). Bar 86: the lower head of the tied R.H. chord sits between e4 and d4; read e4 because it is tied to the clear e4 of bar 87. Bar 90 and 95: the chord is Eb7 spelled db4/g4/eb5 over bb2/eb3/bb3 (augmented sixth resolving to A7); only the g4 is tied 90-91 (one arc), so it is written as its own voice (db4 = c#4 would otherwise be tied by the compiler). Bar 102: the pedal d2 is printed as a half note with no rest after it (written d2:2 + spacer); the manuals hold dotted halves under the fermata.',
    'Semitone clashes reported by the proof tool were all checked against the scan and are as printed: bar 3 (L.H. f4 against R.H. e5), bar 48 beat 3 (L.H. passing c#4 against R.H. d4), bar 73 (pedal passing f#3 against g5), bar 79 (L.H. passing f#4 against g5), bar 82 beat 1 (R.H. lower voice c#5 against the d of the other parts).',
    'Pedal compass: the printed pedal a3 in bars 73, 92 and 93 is above the modelled compass (top g3) and is octave-folded by the player.',
    'Articulation not modelled: staccato dots (bars 2, 4), accents (pedal bar 32, L.H. bar 38, pedal from bar 80 beat 2 to bar 81), portato (pedal bar 99). Bar 23 "M.D.": the upper voice of the L.H. staff is taken by the right hand; it is left on the L.H. part (same manual). No trills or turns are printed.',
    'Manuals: (R) R.H. and (G) L.H. are in force from p. 4. Bar 38 ff: the R.H. moves to the great (editorial, no manual printed) so both hands play the full organ in octaves. Bar 47 "(R) anches" (printed under the L.H.) with p: both hands on the Récit. Bar 65 ff Più lento: both hands on the great (editorial). Bar 90 "(R) pp": both hands on the Récit to the end.',
    'Registration (editorial apart from the printed anches, dynamics and manuals): starts with tutti couplers (Récit to G.O., both tirasses) and soft fonds (Récit bourdon 8, gambe 8, flûte 4; G.O. flûte 8; pedal soubasse 16), box 0.5. pp at bar 22: box 0.28. cres-cendo bars 24-27: box 0.4 to 0.74. f at bar 28: G.O. principal 8 and prestant 4, pedal principal 8, box 0.8. sempre cresc. bars 33-37: box 0.86 to 1.0, doublette and contrebasse 16 at bar 34, montre 16, plein-jeu and soubasse 32 at bar 36. ff at bar 38: tutti preset (reeds in). dim. bars 44-46: reeds and mixtures off, then down to soft fonds, box to 0.45. Bar 47 p, (R) anches: Récit bourdon 8, gambe 8, flûte 4, hautbois 8, pedal soubasse 16, box 0.45. Bar 65 ff: tutti. Bar 82 "ôtez anches": trompette, hautbois and bombarde off. dim. bars 83-87: mixtures, 16s and principals off step by step, box to 0.5. Bar 88 p: G.O. flûte 8 with the Récit fonds, box 0.42. Bar 90 (R) pp: Récit bourdon 8 and gambe 8, pedal soubasse 16 (with the Récit tirasse), box 0.3. Bar 95 ppp: box 0.14.',
  ],
};
