// Louis James Alfred Lefébure-Wély, L'Organiste moderne, 8e livraison: Sortie in B-flat major
// (Paris, Richault; reissued by Costallat; plate 15200). Transcribed from the library scan,
// printed pages 1-4. The rest (pp. 5-9) is a separate file.
export default {
  title: 'Sortie in B-flat (pages 1-4)',
  meter: [{ bar: 1, sig: '2/2' }],
  tempo: [{ bar: 1, bpm: 120, unit: '4' }], // editorial: no metronome mark is printed
  manuals: [
    { bar: 1, rh: 'swell', lh: 'swell', ped: 'pedal' }, // POSITIF
    { bar: 24, rh: 'great', lh: 'great' }, // Gd ORGUE from quarter 2 (beat-1 notes written @swell)
    { bar: 48, rh: 'swell', lh: 'swell' }, // POSITIF from the 2nd eighth (beat-1 notes written @great)
    { bar: 56, rh: 'great' }, // Gd ORGUE over the RH, POSITIF between the staves (LH stays)
    { bar: 64, lh: 'great' }, // Gd ORGUE between the staves at quarter 3 (quarters 1-2 written @swell)
    { bar: 76, rh: 'swell', lh: 'swell' }, // POSITIF (reprise of bar 1)
  ],
  holds: [],
  // "retardez - - -" from bar 39 quarter 2 to "1er mouvt" at bar 48, 2nd eighth (beats count half notes in 2/2)
  rit: [{ bar: 39, beat: 1.5, toBar: 48, toBeat: 1.25, factor: 0.75 }],
  parts: {
    rh: `
% bar 1-4 (p1 system 1; Allegretto, POSITIF)
r:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
b4:8 c5 f5:2.~ |
f5:1 // b5:8 c6 f6:2. |
% bar 5-9 (p1 system 2)
r:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
d5:8 c#5 a5:2.~ |
a5:1 // e6:8 f6 d6:2. |
r:8 d4 g4 a4 b4 d5 g5 eb5 |
% bar 10-14 (p1 system 3)
d5:8 c#5 c5 b4 a4 g4 f#4 g4 |
d5:8 c5 c5:2.~ |
c5:1 // d6:8 c6 c6:2. |
r:8 c4 f4 g4 a4 c5 f5 d5 |
c5:8 eb5 d5 c5 bb4 a4 g4 f4 |
% bar 15-19 (p1 system 4)
c5:8 bb4 bb4:2.~ |
bb4:1 // c6:8 bb5 bb5:2. |
r:8 eb5 d5 eb5 f5 g5 a5 bb5 |
bb5:8 f5 f5 r g5 d5 d5 r |
f5:8 c5 c5:4~ c5:8 eb5 f4 c5 |
% bar 20-24 (p2 system 1; bar 21 beats 3-4 a printed quintuplet; Gd ORGUE from bar 24 beat 2)
d5:8 c5 bb4:4~ bb4:8 bb4 a4 bb4 |
f5:8 eb5 d5 eb5 f5:16. g5 a5 c6 bb5:8 |
bb5:8 f5 f5 r g5 d5 d5 r |
f5:8 c5 c5:4~ c5:8 eb5 f4 c5 |
@swell bb4:8 r s:2. // s:4 d5:8 d5 c#5 c#5 c5 c5 |
% bar 25-28 (p2 system 2)
b4:8 b4 bb4 bb4 a4 a4 g4 g4 |
f#4:8 r g4 a4 g4 f#4 g4 a4 |
g4:8 f#4 bb4 c5 bb4 a4 eb5 d5 |
c5:8 bb4 d5 d5 c#5 c#5 c5 c5 |
% bar 29-33 (p2 system 3)
b4:8 b4 bb4 bb4 a4 a4 g4 g4 |
f#4:8 r g4 a4 g4 f#4 g4 a4 |
g4:8 f#4 bb4 c5 bb4 a4 a4 b4 // s:2. <b3 d#4>:4 |
<b3 e4 g#4>:8 r r:4 r:2 |
r:4 <e4 d5 e5>:8 r <e4 d5 e5> r <e4 d5 e5> r |
% bar 34-38 (p2 system 4)
<g4 c#5 f#5>:4~ <g4 c#5 e5>:8 r r:2 |
r:4 <g4 a4>:8 r <g4 a4> r <g4 a4> r |
<c4 f#4 b4>:4~ <c4 f#4 a4>:8 r r:2 |
r:4 <d4 c5 d5>:8 r <d4 c5 d5> r <d4 c5 d5> r |
<f4 b4 e5>:4~ <f4 b4 d5>:8 r r:2 |
% bar 39-43 (p3 system 1; "retardez" from bar 39 beat 2)
r:4 <f4 g4>:8 r <f4 g4> r <f4 g4> r |
<e4 a4>:4~ <e4 g4>:8 r <e4 d5>:2 |
c5:8 f5 a4 c5 d5:2 // f4:2 e4:2 |
c5:2 a5:4 g5:8 f#5 // f4:2 c5:2 |
g5:4 a5:8 e5 f5:4 e5:8 d5 // b4:4 bb4 a4 ab4 |
% bar 44-48 (p3 system 2; "1er mouvt" and POSITIF at bar 48, after its first eighth)
e5:4 f5:8 c5 d5:2 // g4:4 f4 e4:2 |
c5:8 f5 a4 c5 e5:4. d5:8 // f4:2 e4:2 |
c5:2 f5:4. g4:8 // f4:1~ |
a4:8 bb4 c5 d5 c5:4. g4:8 // f4:2 <e4 bb4>:4. <c4 e4>:8 |
@great <c4 f4>:8 s s:2. // s:8 c4:8 f4 g4 a4 c5 f5 d5 |
% bar 49-53 (p3 system 3)
c5:8 b4 bb4 a4 g4 f4 e4 f4 |
f#4:8 g4 c5:2.~ |
c5:1 // f#5:8 g5 c6:2. |
r:8 c4 f4 g4 a4 c5 f5 d5 |
c5:8 b4 bb4 a4 g4 f4 e4 f4 |
% bar 54-58 (p3 system 4; Gd ORGUE above the RH from bar 56)
f#4:8 g4 c5:2.~ |
c5:1 // f#5:8 g5 c6:2. |
r:8 c4 f4 g4 a4 c5 f5 d5 |
c5:8 b4 bb4 a4 g4 f4 e4 f4 |
g4:8 d4 g4 a4 bb4 d5 g5 eb5 |
% bar 59-62 (p4 system 1)
d5:8 db5 c5 bb4 a4 g4 f#4 g4 |
a4:8 f4 a4 bb4 c5 eb5 a5 g5 |
f5:8 e5 eb5 d5 c5 bb4 g4 a4 |
bb4:8 f4 bb4 c5 d5 f5 bb5 g5 |
% bar 63-67 (p4 system 2)
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
db5:8 bb4 g4 e5 db5 bb4 g5 e5 |
db5:8 bb5 g5 e5 db6 bb5 g5 e6 |
db6:8 bb5 g5 db6 bb5 g5 e5 bb5 |
g5:8 e5 db5 g5 e5 db5 bb4 db5 |
% bar 68-72 (p4 system 3)
c5:8 a4 bb4 c5 eb5 db5 c5 bb4 |
c5:8 a4 bb4 c5 eb5 db5 c5 bb4 |
c5:8 a4 bb4 c5 eb5 db5 c5 bb4 |
c5:8 a4 bb4 c5 eb5 db5 c5 bb4 |
c5:8 f5 g5 f5 r f5 g5 f5 |
% bar 73-77 (p4 system 4; POSITIF at bar 76)
r:8 f5 g5 f5 r f5 g5 f5 |
r:8 f5 g5 f5 r f5 g5 f5 |
r:8 f5 g5 f5 r f5 g5 f5 |
r:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
`,
    lh: `
% bar 1-4 (p1 system 1)
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <a3 c4 eb4>:8 r <c4 eb4 f4> r <a3 c4 eb4> r |
r:4 <a3 c4 eb4>:8 r <c4 eb4 f4> r <a3 c4 eb4> r |
% bar 5-9 (p1 system 2)
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <a3 c#4 e4>:8 r <c#4 e4 g4> r <a3 c#4 e4> r |
r:4 <a3 d4 f4>:8 r <d4 f4 a4> r <a3 d4 f4> r |
r:4 <f3 g3 b3>:8 r <g3 b3 d4> r <f3 g3 b3> r |
% bar 10-14 (p1 system 3)
r:4 <f3 g3 b3>:8 r <g3 b3 d4> r <f3 g3 b3> r |
r:4 <g3 bb3 c4>:8 r <bb3 c4 e4> r <g3 bb3 c4> r |
r:4 <g3 bb3 c4>:8 r <bb3 c4 e4> r <g3 bb3 c4> r |
r:4 <eb3 f3 a3>:8 r <f3 a3 c4> r <eb3 f3 a3> r |
r:4 <eb3 f3 a3>:8 r <f3 a3 c4> r <eb3 f3 a3> r |
% bar 15-19 (p1 system 4)
r:4 <d3 f3 bb3>:8 r <f3 bb3 d4> r <d3 f3 bb3> r |
r:4 <d3 f3 bb3>:8 r <f3 bb3 d4> r <d3 f3 bb3> r |
r:4 <bb3 eb4 g4>:8 r r:4 <bb3 eb4 g4>:8 r |
r:4 <bb3 d4 f4>:8 r r:4 <bb3 d4 f4>:8 r |
r:4 <c4 eb4 f4>:8 r r:4 <a3 c4 eb4>:8 r |
% bar 20-24 (p2 system 1; treble clef from bar 24 beat 2)
r:4 <bb3 d4>:8 r r:4 <bb3 d4 f4>:8 r |
r:4 <bb3 eb4 g4>:8 r r:4 <bb3 eb4 g4>:8 r |
r:4 <bb3 d4 f4>:8 r r:4 <bb3 d4 f4>:8 r |
r:4 <c4 eb4 f4>:8 r r:4 <f3 a3 eb4>:8 r |
@swell <f3 bb3 d4>:8 r s:2. // s:4 bb4:8 r a4 r ab4 r |
% bar 25-28 (p2 system 2; bass clef bar 27 beat 2, treble bar 28 beat 2)
g4:8 r gb4 r f4 r eb4 r |
d4:8 r <bb3 c4 eb4> r <a3 c4 eb4> r <bb3 c4 eb4> r |
<a3 c4 eb4>:8 r <g3 c4 eb4> r <f#3 c4 eb4> r <d3 f#3 c4> r |
<g3 bb3>:8 r bb4 r a4 r ab4 r |
% bar 29-33 (p2 system 3; bass clef from bar 31 beat 2)
g4:8 r gb4 r f4 r eb4 r |
d4:8 r <bb3 c4 eb4> r <a3 c4 eb4> r <bb3 c4 eb4> r |
<a3 c4 eb4>:8 r <g3 c4 eb4> r <f#3 c4 eb4> r f3:4 |
e3:8 b2 e3 f#3 g#3 b3 e4 c#4 |
b3:8 a#3 a3 g#3 f#3 e3 d#3 e3 |
% bar 34-38 (p2 system 4)
a3:8 e3 a3 b3 c#4 e4 a4 f#4 |
e4:8 d#4 d4 c#4 b3 a3 g#3 a3 |
d3:8 a2 d3 e3 f#3 a3 d4 b3 |
a3:8 g#3 g3 f#3 e3 d3 c#3 d3 |
g3:8 d3 g3 a3 b3 d4 g4 e4 |
% bar 39-43 (p3 system 1)
d4:8 c#4 c4 b3 a3 g3 f#3 g3 |
c4:8 f#3 g3 a3 bb3:4 g3 |
a3:4 f3 bb3 g3 |
a3:4 f3 eb4:2 |
d4:4 db4 c4 b3 |
% bar 44-48 (p3 system 2; POSITIF from bar 48 beat 2)
bb3:4 a3 bb3 g3 |
a3:4 f3 bb3 g#3 |
a3:2 bb3:4 b3 |
c4:4 a3 g3 bb3 |
@great a3:8 s s:2. // s:4 <a3 c4>:8 r r:4 <a3 c4>:8 r |
% bar 49-53 (p3 system 3)
r:4 <a3 c4>:8 r r:4 <a3 c4>:8 r |
r:4 <g3 bb3 c4>:8 r r:4 <g3 bb3 c4>:8 r |
r:4 <g3 bb3 c4>:8 r r:4 <g3 bb3 c4>:8 r |
r:4 <a3 c4>:8 r r:4 <a3 c4>:8 r |
r:4 <a3 c4>:8 r r:4 <a3 c4>:8 r |
% bar 54-58 (p3 system 4; LH stays on the POSITIF)
r:4 <g3 bb3 c4>:8 r r:4 <g3 bb3 c4>:8 r |
r:4 <g3 bb3 c4>:8 r r:4 <g3 bb3 c4>:8 r |
<f3 a3 c4>:8 r r:4 r:4 <f3 a3 c4>:8 r |
<f3 a3 c4>:8 r r:4 r:4 <f3 a3 c4>:8 r |
<f3 bb3 d4>:8 r r:4 r:4 <f3 bb3 d4>:8 r |
% bar 59-62 (p4 system 1)
<f3 bb3 d4>:8 r r:4 r:4 <f3 bb3 d4>:8 r |
<f3 c4 eb4>:8 r r:4 r:4 <f3 c4 eb4>:8 r |
<f3 c4 eb4>:8 r r:4 r:4 <f3 c4 eb4>:8 r |
<f3 d4 f4>:8 r r:4 r:4 <f3 d4 f4>:8 r |
% bar 63-67 (p4 system 2; "Gd ORGUE" between the staves at bar 64 beat 3)
<f3 d4 f4>:8 r r:4 r:4 <f3 d4 f4>:8 r |
@swell <f3 bb3 db4 e4>:4 r s:2 // s:2 <f3 bb3 db4 e4>:4 r |
<f3 bb3 db4 e4>:4 r <f3 bb3 db4 e4> r |
<f3 bb3 db4 e4>:4 r <f3 bb3 db4 e4> r |
<f3 bb3 db4 e4>:4 r <f3 bb3 db4 e4> r |
% bar 68-72 (p4 system 3; treble clef from bar 72 beat 2)
<f3 a3 c4 f4>:4 r <f3 bb3 db4 e4> r |
<f3 a3 c4 f4>:4 r <f3 bb3 db4 e4> r |
<f3 a3 c4 f4>:4 r <f3 bb3 db4 e4> r |
<f3 a3 c4 f4>:4 r <f3 bb3 db4 e4> r |
<f3 a3 c4 f4>:4 r <eb4 f4 c5> r |
% bar 73-77 (p4 system 4; bass clef from bar 76 beat 2)
<d4 f4 b4>:4 r <db4 f4 bb4> r |
<c4 eb4 a4>:4 r <bb3 eb4 g4> r |
<a3 c4 eb4 g4>:4 r <a3 c4 eb4 f4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
`,
    ped: `
% bar 1-4 (p1 system 1; Tirasse seule)
bb2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
% bar 5-9 (p1 system 2)
bb2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
a2:8 r r:4 r:2 |
d3:8 r r:4 r:2 |
g2:8 r r:4 r:2 |
% bar 10-14 (p1 system 3)
g2:8 r r:4 r:2 |
c3:8 r r:4 r:2 |
c3:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
% bar 15-19 (p1 system 4)
bb2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
g2:8 r r:4 eb2:8 r r:4 |
d2:8 r r:4 bb2:8 r r:4 |
a2:8 r r:4 f2:8 r r:4 |
% bar 20-24 (p2 system 1)
bb2:8 r r:4 ab2:8 r r:4 |
g2:8 r r:4 eb2:8 r r:4 |
d2:8 r r:4 bb2:8 r r:4 |
a2:8 r r:4 f2:8 r r:4 |
bb2:8 r r:4 r:2 |
% bar 25-28 (p2 system 2; Jeux d'anches at bar 26)
r:1 |
r:2 d2:8 r r:4 |
d2:8 r r:4 r:4 d2:8 r |
g2:8 r r:4 r:2 |
% bar 29-33 (p2 system 3)
r:1 |
r:2 d2:8 r r:4 |
d2:8 r r:4 r:4 f2:4 |
e2:8 r r:4 r:2 |
r:1 |
% bar 34-38 (p2 system 4)
a2:4~ a2:8 r r:2 |
r:1 |
d2:4~ d2:8 r r:2 |
r:1 |
g2:4~ g2:8 r r:2 |
% bar 39-43 (p3 system 1)
r:1 |
c2:1~ |
c2:1~ |
c2:1~ |
c2:1~ |
% bar 44-48 (p3 system 2; Tirasse seule at bar 48)
c2:1~ |
c2:1 |
f2:4 eb2 d2 db2 |
c2:1 |
f2:8 r r:4 c2:8 r r:4 |
% bar 49-53 (p3 system 3; bar 49 prints no eighth rest after the F)
f2:8 r r:4 c2:8 r r:4 |
e2:8 r r:4 c2:8 r r:4 |
e2:8 r r:4 c2:8 r r:4 |
f2:8 r r:4 c2:8 r r:4 |
f2:8 r r:4 c2:8 r r:4 |
% bar 54-58 (p3 system 4)
e2:8 r r:4 c2:8 r r:4 |
e2:8 r r:4 c2:8 r r:4 |
f2:8 r r:4 r:4 f2:8 r |
f2:8 r r:4 r:4 f2:8 r |
f2:8 r r:4 r:4 f2:8 r |
% bar 59-62 (p4 system 1)
f2:8 r r:4 r:4 f2:8 r |
f2:8 r r:4 r:4 f2:8 r |
f2:8 r r:4 r:4 f2:8 r |
f2:8 r r:4 r:4 f2:8 r |
% bar 63-67 (p4 system 2)
f2:8 r r:4 r:4 f2:8 r |
f2:4 r f2 r |
f2:4 r f2 r |
f2:4 r f2 r |
f2:4 r f2 r |
% bar 68-72 (p4 system 3)
f2:4 r f2 r |
f2:4 r f2 r |
f2:4 r f2 r |
f2:4 r f2 r |
f2:1~ |
% bar 73-77 (p4 system 4)
f2:1~ |
f2:1~ |
f2:1 |
bb2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
`,
  },
  // Heading "G^d Chœur". POSITIF = swell (hautbois 8, bourdon 8, flûte 4, box open); Gd ORGUE =
  // great (trompette 8, principal 8, flûte 8, prestant 4) with the swell coupled. 'tutti' first so
  // that the couplers (swell to great, both tirasses) are on; each 'stops' event replaces the stop
  // list and keeps them. "Tirasse seule": no pedal stops, the pedal speaks through the couplers.
  // Beats count half notes (2/2): beat 1.5 = quarter 2, beat 1.25 = 2nd eighth.
  registration: [
    { bar: 1, type: 'preset', preset: 'tutti' },
    { bar: 1, type: 'stops', stops: ['swell_hautbois8', 'swell_bourdon8', 'swell_flute4'] },
    { bar: 1, type: 'swell', value: 1 },
    // bar 24 quarter 2: Gd ORGUE
    {
      bar: 24, beat: 1.5, type: 'stops', stops: [
        'great_trompette8', 'great_principal8', 'great_flute8', 'great_prestant4',
        'swell_hautbois8', 'swell_bourdon8', 'swell_flute4',
      ],
    },
    // bar 26: Pédale "Jeux d'anches" (reeds and foundations)
    {
      bar: 26, type: 'stops', stops: [
        'great_trompette8', 'great_principal8', 'great_flute8', 'great_prestant4',
        'swell_hautbois8', 'swell_bourdon8', 'swell_flute4',
        'pedal_bombarde16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    // bar 48, 2nd eighth: 1er mouvt, POSITIF, Pédale "Tirasse seule"
    { bar: 48, beat: 1.25, type: 'stops', stops: ['swell_hautbois8', 'swell_bourdon8', 'swell_flute4'] },
    // bar 56: Gd ORGUE for the RH (the LH stays on the POSITIF); pedal still Tirasse seule
    {
      bar: 56, type: 'stops', stops: [
        'great_trompette8', 'great_principal8', 'great_flute8', 'great_prestant4',
        'swell_hautbois8', 'swell_bourdon8', 'swell_flute4',
      ],
    },
    // bar 76: POSITIF (reprise of the opening)
    { bar: 76, type: 'stops', stops: ['swell_hautbois8', 'swell_bourdon8', 'swell_flute4'] },
  ],
  notes: [
    'First half only: printed pages 1-4 = bars 1-77. Page/system map: p1 s1 bars 1-4, s2 5-9, s3 10-14, s4 15-19; p2 s1 20-24, s2 25-28, s3 29-33, s4 34-38; p3 s1 39-43, s2 44-48, s3 49-53, s4 54-58; p4 s1 59-62, s2 63-67, s3 68-72, s4 73-77. Bar 77 is complete on p. 4 (nothing is split by the page turn) and the meter is 2/2 throughout. No repeat signs are printed in these pages.',
    'Tempo: Allegretto, no metronome mark; quarter = 120 (half note = 60) is an editorial choice (the transcription used a placeholder of 112). "retardez - - -" starts over bar 39 quarter 2 and "1er mouvt" is printed over bar 48 from its 2nd eighth: rit to 0.75 from bar 39 beat 1.5 to bar 48 beat 1.25 (beats count half notes in 2/2), where the base tempo returns.',
    'No fermatas, breath marks, dynamics or hairpins are printed in pp. 1-4, so holds is empty and the swell box stays open (the suggested Positif idiom).',
    'Manuals: POSITIF = swell, Gd ORGUE = great. Bar 1 POSITIF. Bar 24: Gd ORGUE from quarter 2 (the RH bb4 and LH chord on beat 1 end the Positif phrase and are written @swell). Bar 48: POSITIF from the 2nd eighth, where it is printed; the beat-1 notes (RH <c4 f4>, LH a3) close the Gd Orgue phrase and are written @great. Bar 56: Gd ORGUE printed over the RH and POSITIF between the staves, so the RH plays on the great and the LH stays on the swell. Bar 64: Gd ORGUE printed between the staves under beats 3-4, read as the LH joining the great at quarter 3 (quarters 1-2 written @swell); it may be meant for the whole bar. Bar 76: POSITIF for both hands (bars 76-77 repeat bars 1-2 exactly).',
    'Registration (editorial, from the suggested idiom): start from tutti for the couplers; Positif = swell hautbois 8, bourdon 8, flûte 4; Gd Orgue = great trompette 8, principal 8, flûte 8, prestant 4 with the swell coupled. Pédale "Tirasse seule" (bar 1 and bar 48) = no pedal stops, the pedal speaks through the couplers; "Jeux d\'anches" (bar 26) = pedal bombarde 16, soubasse 16, principal 8, kept until the Tirasse seule of bar 48 (taken from the 2nd eighth, with the manual change; the printed text starts after the pedal\'s first note). Bar 56 brings back the great stops for the RH; the pedal stays Tirasse seule to the end of p. 4. The bar-76 change is at the downbeat (the pedal bb2 there opens the reprise as in bar 1).',
    'Clefs: the LH staff is in bass clef at bar 1; treble from bar 24 quarter 2, bass from bar 27 quarter 2, treble from bar 28 quarter 2, bass from bar 31 quarter 2, treble from bar 72 quarter 3 (the clef follows the quarter rest), bass again from bar 76 quarter 2.',
    'Pedal heading on p. 1: "Pédale: jeux d\'anches et de fond", with "Tirasse seule" printed over bar 1; the reeds enter where "Jeux d\'anches" is printed (bar 26). Editorial balance: in the Positif passages the great stops are taken off, so the Tirasse-only pedal speaks softly through the swell coupler; keeping the great stops drawn throughout would give the pedal the full Grand-Orgue sound there instead.',
    'Uncertain / editorial, pp. 1-2: bar 3 the "5 1" over the RH is a finger substitution (not modelled); bar 4 a dashed mark is ignored; bar 8 RH upper voice e6 f6 d6 (not an octave echo of bar 7); bars 19, 20 and 23: the arcs from a quarter to the following eighth of the same pitch are read as ties; bar 21 beats 3-4 are a printed quintuplet (f5 g5 a5 c6 bb5) in the time of a half note, approximated as 3+3+3+3+4 thirty-seconds (f5:16. g5 a5 c6 bb5:8) because the notation has no quintuplets; bar 23 LH chord 2 = <f3 a3 eb4>; bar 28 LH first chord <g3 bb3> (re-checked at high zoom: the upper head has no ledger line, so it is bb3, not c4).',
    'Uncertain / editorial, pp. 2-3: bar 31 the arc from the RH lower voice <b3 d#4> into bar 32 is read as a slur (re-struck), as is the upper arc; bar 33 RH chords <e4 d5 e5> have the e5 head left of the stem and the d5 head right of it (unusual placement, pitches clear); bar 33 LH 5th eighth read f#3 (as in bars 35 and 37); bars 34, 36 and 38: the inner and lower arcs are ties (g4 and c#5, c4 and f#4, f4 and b4 held into the 2nd chord) and the top arcs are slurs; bar 40 RH e4 is tied from chord 1 to chord 2 and struck again at beat 3; bar 41 LH courtesy natural on f3; bar 44 LH a dot after bb3 is read as a speck; bar 47 RH beat 3: c5 and <e4 bb4> are dotted quarters (three augmentation dots); pedal bars 39-45: c2 whole notes tied from bar 40 to bar 45, then a long phrase slur (not a tie) from bar 45 to the f2 of bar 48; bar 49 pedal: the eighth rest after f2 is not printed (only the quarter rest), read as f2:8 r r:4 c2:8 r r:4 like bars 48 and 50.',
    'Uncertain / editorial, p. 4: bar 59 RH note 2 is printed db5 (flat), and bar 61 ends g4 a4 while bar 63 ends a4 bb4 (both checked at high zoom); bar 60 LH flat on eb4 is a courtesy (in the key); bars 62-63 LH <f3 d4 f4>; bars 64-71 LH beat-3 chord <f3 bb3 db4 e4> with flat and natural printed in every bar; bars 68-71 the RH eb5 (courtesy flats printed in bars 68-69 only) sounds against the LH e4 natural at quarter 3, kept as printed; bar 72 LH chord 2 = <eb4 f4 c5> in treble clef (courtesy flat); bar 75 LH chord 2 has the f4 head left of the stem and eb4 right of it, read <a3 c4 eb4 f4>; pedal bars 72-75: f2 whole notes joined bar to bar by arcs, read as ties (one held pedal point); the last arc, from bar 75 to the bb2 of bar 76, is a slur.',
    'Dissonances kept as printed: chromatic passing notes against the LH chords (bars 2, 6, 10, 14, 17, 20, 21, 49, 53, 57, 59, 77) and the pedal d2 under the LH eb4 in bars 26-27 and 30-31.',
    'Not modelled: slurs, staccato dots (all notes at their printed value), fingering. No grace notes, trills or turns were found in pp. 1-4.',
    'Bar count: 77. Built duration with the placeholder tempo and the rit: about 171.5 s.',
  ],
};
