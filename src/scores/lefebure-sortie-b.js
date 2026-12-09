// Louis James Alfred Lefébure-Wély, L'Organiste moderne, 8e livraison: Sortie in B-flat major
// (Paris, Richault; reissued by Costallat; plate 15200). Transcribed from the library scan,
// printed pages 5-9. The first half (pp. 1-4) is a separate file.
export default {
  title: 'Sortie in B-flat (pages 5-9)',
  meter: [{ bar: 1, sig: '2/2' }],
  tempo: [{ bar: 1, bpm: 120, unit: '4' }], // editorial, as in the first half
  manuals: [
    { bar: 1, rh: 'swell', lh: 'swell', ped: 'pedal' }, // POSITIF (in force since p. 4, bar 76 of the first half)
    { bar: 22, rh: 'great', lh: 'great' }, // Gd ORGUE from quarter 2 (beat-1 notes written @swell)
  ],
  holds: [],
  // "retardez - - -" from bar 37 quarter 2 to "1er mouvt" at bar 46, 2nd eighth (beats count half notes in 2/2)
  rit: [{ bar: 37, beat: 1.5, toBar: 46, toBeat: 1.25, factor: 0.75 }],
  parts: {
    rh: `
% bar 1-5 (p5 system 1)
b4:8 c5 f5:2.~ |
f5:1 // b5:8 c6 f6:2. |
r:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
d5:8 c#5 a5:2.~ |
% bar 6-10 (p5 system 2)
a5:1 // e6:8 f6 d6:2. |
r:8 d4 g4 a4 b4 d5 g5 eb5 |
d5:8 c#5 c5 b4 a4 g4 f#4 g4 |
d5:8 c5 c5:2.~ |
c5:1 // d6:8 c6 c6:2. |
% bar 11-15 (p5 system 3)
r:8 c4 f4 g4 a4 c5 f5 d5 |
c5:8 eb5 d5 c5 bb4 a4 g4 f4 |
c5:8 bb4 bb4:2.~ |
bb4:1 // c6:8 bb5 bb5:2. |
r:8 eb5 d5 eb5 f5 g5 a5 bb5 |
% bar 16-20 (p5 system 4; bar 19 beats 3-4 a printed quintuplet)
bb5:8 f5 f5 r g5 d5 d5 r |
f5:8 c5 c5:4~ c5:8 eb5 f4 c5 |
d5:8 c5 bb4:4~ bb4:8 bb4 a4 bb4 |
f5:8 eb5 d5 eb5 f5:16. g5 a5 c6 bb5:8 |
bb5:8 f5 f5 r g5 d5 d5 r |
% bar 21-25 (p6 system 1; Gd ORGUE from bar 22 quarter 2)
f5:8 c5 c5:4~ c5:8 eb5 f4 c5 |
@swell bb4:8 r s:2. // s:4 d5:8 d5 c#5 c#5 c5 c5 |
b4:8 b4 bb4 bb4 a4 a4 g4 g4 |
f#4:8 r g4 a4 g4 f#4 g4 a4 |
g4:8 f#4 bb4 c5 bb4 a4 eb5 d5 |
% bar 26-29 (p6 system 2)
c5:8 bb4 d5 d5 c#5 c#5 c5 c5 |
b4:8 b4 bb4 bb4 a4 a4 g4 g4 |
f#4:8 r g4 a4 g4 f#4 a4 b4 |
a4:8 g#4 c5 d5 c5 b4 d5 e5 // s:2. <e4 g#4>:4 |
% bar 30-33 (p6 system 3)
<e4 a4 c#5>:8 r r:4 r:2 |
r:4 <a4 g5 a5>:8 r <a4 g5 a5> r <a4 g5 a5> r |
<c5 f#5 b5>:4~ <c5 f#5 a5>:8 r r:2 |
r:4 <c5 d5>:8 r <c5 d5> r <c5 d5> r |
% bar 34-37 (p6 system 4; "retardez" from bar 37 quarter 2)
<b4 e5>:4~ <b4 d5>:8 r r:2 |
r:4 <g4 f5 g5>:8 r <g4 f5 g5> r <g4 f5 g5> r |
<bb4 e5 a5>:4~ <bb4 e5 g5>:8 r r:2 |
r:4 <bb4 c5>:8 r <bb4 c5> r <bb4 c5> r |
% bar 38-42 (p7 system 1)
<a4 d5>:4~ <a4 c5>:8 r <a4 g5>:2 |
f5:8 bb5 d5 f5 g5:2 // bb4:2 a4:2 |
f5:2 d6:4 c6:8 b5 // bb4:2 f5:2 |
c6:4 d6:8 a5 bb5:4 a5:8 g5 // e5:4 eb5 d5 db5 |
a5:4 bb5:8 f5 g5:2 // c5:4 bb4 a4:2 |
% bar 43-47 (p7 system 2; "1er mouvt" at bar 46)
f5:8 bb5 d5 f5 a5:4. g5:8 // bb4:2 a4:2 |
f5:2 bb5:4. c5:8 // bb4:1~ |
d5:8 eb5 f5 g5 f5:4. c5:8 // bb4:2 <a4 eb5>:4. <f4 a4>:8 |
<f4 bb4>:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
% bar 48-52 (p7 system 3)
b4:8 c5 f5:2.~ |
f5:2. r:4 // b5:8 c6 f6:2 r:4 |
r:8 e4 a4 b4 c#5 e5 a5 f#5 |
e5:8 d#5 d5 c#5 b4 a4 g#4 a4 |
a#4:8 b4 e5:2.~ |
% bar 53-57 (p7 system 4)
e5:1 // a#5:8 b5 e6:2. |
b4:8 c5 e5:2. // r:2 b5:8 c6 e6:4 |
g#4:8 a4 d5:2. // r:2 g#5:8 a5 d6:4 |
a4:8 bb4 d5:2. // r:2 a5:8 bb5 d6:4 |
f#4:8 g4 c5:2. // r:2 f#5:8 g5 c6:4 |
% bar 58-61 (p8 system 1)
r:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
b4:8 c5 f5 r b4 c5 f#5:4~ |
f#5:8 a5 g5 eb5 d5 f5 eb5 c5 |
% bar 62-66 (p8 system 2)
r:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
b4:8 c5 f5 r b4 c5 f#5 r |
b4:8 c5 g5 r b4 c5 a5 r |
<a4 d5 f#5 a5>:1~ |
% bar 67-71 (p8 system 3)
<a4 d5 f#5 a5>:4 <a4 e5 a5> <a4 d5 a5> <a4 e5 a5> |
<b4 d5 f#5 b5>:4 <a4 d5 f#5 a5>:2.~ |
<a4 d5 f#5 a5>:4 <a4 e5 a5> <a4 d5 a5> <a4 e5 a5> |
<bb4 d5 f5 bb5>:4 <a4 d5 f5 a5>:2.~ |
<a4 d5 f5 a5>:4 <ab4 d5 f5 ab5> <g4 d5 f5 g5>:2 |
% bar 72-76 (p8 system 4)
<ab4 c5 eb5 ab5>:4 <g4 c5 eb5 g5>:2.~ |
<g4 c5 eb5 g5>:4 <gb4 c5 eb5 gb5> <f4 c5 eb5 f5>:2 |
<f4 bb4 d5 f5>:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
b4:8 c5 gb5:4 d5:8 eb5 bb5:4~ |
% bar 77-80 (p9 system 1)
bb5:8 a5 eb6 c6 a5 f5 eb5 c5 |
bb4:8 f4 bb4 c5 d5 f5 bb5 g5 |
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
b4:8 c5 gb5:4 d5:8 eb5 bb5:4~ |
% bar 81-84 (p9 system 2)
bb5:8 a5 eb6 c6 a5 f5 eb5 c5 |
bb4:8 f4 f5 a4 bb4 f4 f5 a4 |
bb4:8 f4 f5 a4 bb4 f4 f5 a4 |
bb4:8 f4 bb4 c5 d5 f5 bb5 g5 |
% bar 85-91 (p9 system 3)
f5:8 e5 eb5 d5 c5 bb4 a4 bb4 |
<g4 c5 g5>:1~ |
<g4 c5 g5>:1 |
<a4 eb5 f5 a5>:1~ |
<a4 eb5 f5 a5>:1 |
<bb4 d5 f5 bb5>:4 r <a4 c5 f5> r |
<bb4 d5 f5>:4 r <a4 c5 f5> r |
% bar 92-98 (p9 system 4)
<bb4 d5 f5>:2 r |
<a4 eb5 f5 a5>:2 r |
<bb4 d5 f5 bb5>:1~ |
<bb4 d5 f5 bb5>:1~ |
<bb4 d5 f5 bb5>:1~ |
<bb4 d5 f5 bb5>:1~ |
<bb4 d5 f5 bb5>:4 r r:2 |
`,
    lh: `
% bar 1-5 (p5 system 1)
r:4 <a3 c4 eb4>:8 r <c4 eb4 f4> r <a3 c4 eb4> r |
r:4 <a3 c4 eb4>:8 r <c4 eb4 f4> r <a3 c4 eb4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <a3 c#4 e4>:8 r <c#4 e4 g4> r <a3 c#4 e4> r |
% bar 6-10 (p5 system 2)
r:4 <a3 d4 f4>:8 r <d4 f4 a4> r <a3 d4 f4> r |
r:4 <f3 g3 b3>:8 r <g3 b3 d4> r <f3 g3 b3> r |
r:4 <f3 g3 b3>:8 r <g3 b3 d4> r <f3 g3 b3> r |
r:4 <g3 bb3 c4>:8 r <bb3 c4 e4> r <g3 bb3 c4> r |
r:4 <g3 bb3 c4>:8 r <bb3 c4 e4> r <g3 bb3 c4> r |
% bar 11-15 (p5 system 3)
r:4 <eb3 f3 a3>:8 r <f3 a3 c4> r <eb3 f3 a3> r |
r:4 <eb3 f3 a3>:8 r <f3 a3 c4> r <eb3 f3 a3> r |
r:4 <d3 f3 bb3>:8 r <f3 bb3 d4> r <d3 f3 bb3> r |
r:4 <d3 f3 bb3>:8 r <f3 bb3 d4> r <d3 f3 bb3> r |
r:4 <bb3 eb4 g4>:8 r r:4 <bb3 eb4 g4>:8 r |
% bar 16-20 (p5 system 4)
r:4 <bb3 d4 f4>:8 r r:4 <bb3 d4 f4>:8 r |
r:4 <c4 eb4 f4>:8 r r:4 <a3 c4 eb4>:8 r |
r:4 <bb3 d4>:8 r r:4 <bb3 d4 f4>:8 r |
r:4 <bb3 eb4 g4>:8 r r:4 <bb3 eb4 g4>:8 r |
r:4 <bb3 d4 f4>:8 r r:4 <bb3 d4 f4>:8 r |
% bar 21-25 (p6 system 1; treble clef from bar 22 quarter 2, bass clef bar 25 quarter 2)
r:4 <c4 eb4 f4>:8 r r:4 <f3 a3 eb4>:8 r |
@swell <f3 bb3 d4>:8 r s:2. // s:4 bb4:8 r a4 r ab4 r |
g4:8 r gb4 r f4 r eb4 r |
d4:8 r <bb3 c4 eb4> r <a3 c4 eb4> r <bb3 c4 eb4> r |
<a3 c4 eb4>:8 r <g3 c4 eb4> r <f#3 c4 eb4> r <d3 f#3 c4> r |
% bar 26-29 (p6 system 2; treble clef from bar 26 quarter 2, bass clef at bar 29 quarter 4)
<g3 bb3>:8 r bb4 r a4 r ab4 r |
g4:8 r gb4 r f4 r eb4 r |
d4:8 r <bb3 c4 eb4> r <a3 c4 eb4> r <c4 d4 f4> r |
<b3 d4 f4>:8 r <a3 d4 f4> r <g#3 d4 f4> r e3 r |
% bar 30-33 (p6 system 3; treble clef from bar 32 quarter 3)
a3:8 e3 a3 b3 c#4 e4 a4 f#4 |
e4:8 d#4 d4 c#4 b3 a3 g#3 a3 |
d4:8 a3 d4 e4 f#4 a4 d5 b4 |
a4:8 g#4 g4 f#4 e4 d4 c#4 d4 |
% bar 34-37 (p6 system 4; bass clef from bar 34 2nd eighth, treble from bar 36 quarter 3)
g4:8 d3 g3 a3 b3 d4 g4 e4 |
d4:8 c#4 c4 b3 a3 g3 f#3 g3 |
c4:8 g3 c4 d4 e4 g4 c5 a4 |
g4:8 f#4 f4 e4 d4 c4 b3 c4 |
% bar 38-42 (p7 system 1; treble clef)
f4:8 b3 c4 d4 eb4:4 c4 |
d4:4 bb3 eb4 c4 |
d4:4 bb3 ab4:2 |
g4:4 gb4 f4 e4 |
eb4:4 d4 eb4 c4 |
% bar 43-47 (p7 system 2; bass clef from bar 46 quarter 2)
d4:4 bb3 eb4 c#4 |
d4:2 eb4:4 e4 |
f4:4 d4 c4 eb4 |
d4:8 r <f3 bb3 d4> r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
% bar 48-52 (p7 system 3)
r:4 <a3 c4 eb4>:8 r <c4 eb4 f4> r <a3 c4 eb4> r |
r:4 <a3 c4 eb4>:8 r <c4 eb4 f4> r <a3 c4 eb4> r |
r:4 <e3 a3 c#4>:8 r <a3 c#4 e4> r <e3 a3 c#4> r |
r:4 <e3 a3 c#4>:8 r <a3 c#4 e4> r <e3 a3 c#4> r |
r:4 <g#3 b3 d4>:8 r <b3 d4 e4> r <g#3 b3 d4> r |
% bar 53-57 (p7 system 4)
r:4 <g#3 b3 d4>:8 r <b3 d4 e4> r <g#3 b3 d4> r |
r:4 <e3 a3 c4>:8 r <a3 c4 e4> r <e3 a3 c4> r |
r:4 <d3 f#3 a3>:8 r <f#3 a3 d4> r <d3 f#3 a3> r |
r:4 <d3 g3 bb3>:8 r <g3 bb3 d4> r <d3 g3 bb3> r |
r:4 <c3 e3 g3>:8 r <e3 g3 c4> r <c3 e3 g3> r |
% bar 58-61 (p8 system 1)
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <a3 c4 eb4>:8 r <c4 eb4 f4> r <a3 c4 eb4> r |
r:4 <a3 c4 eb4>:8 r <c4 eb4 f4> r <a3 c4 eb4> r |
% bar 62-66 (p8 system 2)
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <f3 bb3 d4>:8 r <bb3 d4 f4> r <f3 bb3 d4> r |
r:4 <a3 c4 f4>:8 r r:4 <a3 c4 f#4>:8 r |
r:4 <a3 c4 g4>:8 r r:4 <a3 c4 a4>:8 r |
r:8 a2 d3 e3 f#3 a3 d4 b3 |
% bar 67-71 (p8 system 3)
a3:8 r <a3 c#4 g4>:4 <a3 b3 d4 g4> <a3 c#4 g4> |
r:8 a2 d3 e3 f#3 a3 d4 b3 |
a3:8 r <a3 c#4 g4>:4 <a3 b3 d4 g4> <a3 c#4 g4> |
r:8 a2 d3 e3 f3 a3 d4 bb3 |
a3:4 bb3 b3 d4 |
% bar 72-76 (p8 system 4)
r:8 g2 c3 d3 eb3 g3 c4 ab3 |
g3:4 ab3 a3 c4 |
bb3:8 r r:4 <a3 bb3 d4 f4>:4 r |
<ab3 bb3 d4 f4>:4 r <g3 bb3 c4 e4> r |
<gb3 bb3 c4 eb4>:4 r <gb3 bb3 c4 gb4> r |
% bar 77-80 (p9 system 1)
<f3 c4 f4>:4 r <f3 a3 eb4> r |
<f3 bb3 d4>:8 r r:4 <a3 bb3 d4 f4>:4 r |
<ab3 bb3 d4 f4>:4 r <g3 bb3 c4 e4> r |
<gb3 bb3 c4 eb4>:4 r <gb3 bb3 c4 gb4> r |
% bar 81-84 (p9 system 2; the whole-note f3 is tied from bar 82 into bar 84)
<f3 c4 f4>:4 r <f3 a3 eb4> r |
f3:1~ // <bb3 d4>:4 <c4 eb4> <bb3 d4> <c4 eb4> |
f3:1~ // <bb3 d4>:4 <c4 eb4> <bb3 d4> <c4 eb4> |
f3:4 r r:2 // <bb3 d4>:4 r r:2 |
% bar 85-91 (p9 system 3)
r:1 |
<g3 bb3 c4 e4>:1~ |
<g3 bb3 c4 e4>:1 |
<f3 c4 eb4>:1~ |
<f3 c4 eb4>:1~ |
<f3 bb3 d4>:4 r <f3 a3 c4 f4> r |
<f3 bb3 d4 f4>:4 r <f3 a3 c4 f4> r |
% bar 92-98 (p9 system 4)
<f3 bb3 d4 f4>:2 r |
<f3 c4 f4>:2 r |
<f3 bb3 d4 f4>:1~ |
<f3 bb3 d4 f4>:1~ |
<f3 bb3 d4 f4>:1~ |
<f3 bb3 d4 f4>:1~ |
<f3 bb3 d4 f4>:4 r r:2 |
`,
    ped: `
% bar 1-5 (p5 system 1; "Tirasse seule" still in force from p. 4, not reprinted here)
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
a2:8 r r:4 r:2 |
% bar 6-10 (p5 system 2)
d3:8 r r:4 r:2 |
g2:8 r r:4 r:2 |
g2:8 r r:4 r:2 |
c3:8 r r:4 r:2 |
c3:8 r r:4 r:2 |
% bar 11-15 (p5 system 3)
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
g2:8 r r:4 eb2:8 r r:4 |
% bar 16-20 (p5 system 4)
d2:8 r r:4 bb2:8 r r:4 |
a2:8 r r:4 f2:8 r r:4 |
bb2:8 r r:4 ab2:8 r r:4 |
g2:8 r r:4 eb2:8 r r:4 |
d2:8 r r:4 bb2:8 r r:4 |
% bar 21-25 (p6 system 1; Jeux d'anches at bar 24)
a2:8 r r:4 f2:8 r r:4 |
bb2:8 r r:4 r:2 |
r:1 |
r:2 d2:8 r r:4 |
d2:8 r r:4 r:4 d2:8 r |
% bar 26-29 (p6 system 2)
g2:8 r r:4 r:2 |
r:1 |
d2:8 r r:4 d2:8 r r:4 |
e2:8 r r:4 r:4 e2:8 r |
% bar 30-33 (p6 system 3)
a2:8 r r:4 r:2 |
r:1 |
d2:4~ d2:8 r r:2 |
r:1 |
% bar 34-37 (p6 system 4)
g2:4~ g2:8 r r:2 |
r:1 |
c2:4~ c2:8 r r:2 |
r:1 |
% bar 38-42 (p7 system 1)
f2:1~ |
f2:1~ |
f2:1~ |
f2:1~ |
f2:1~ |
% bar 43-47 (p7 system 2)
f2:1 |
bb2:4 ab2 g2 gb2 |
f2:1 |
bb2:8 r r:4 r:2 |
bb2:8 r r:4 r:2 |
% bar 48-52 (p7 system 3)
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
e2:8 r r:4 r:2 |
e2:8 r r:4 r:2 |
e2:8 r r:4 r:2 |
% bar 53-57 (p7 system 4)
e2:8 r r:4 r:2 |
a2:8 r r:4 g2:8 r r:4 |
f#2:8 r r:4 d2:8 r r:4 |
g2:8 r r:4 f2:8 r r:4 |
e2:8 r r:4 c2:8 r r:4 |
% bar 58-61 (p8 system 1)
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
% bar 62-66 (p8 system 2)
f2:8 r r:4 r:2 |
f2:8 r r:4 r:2 |
f2:4 r r:2 |
eb2:4 r r:2 |
d2:4 r r:2 |
% bar 67-71 (p8 system 3; bar 71 prints only one rest before the G)
r:4 a2 a2 a2 |
d3:4 r r:2 |
r:4 a2 a2 a2 |
d3:4 r r:2 |
r:2 g2:4 r |
% bar 72-76 (p8 system 4)
c3:4 r r:2 |
r:2 f2:4 r |
bb2:8 r r:4 a2:4 r |
ab2:4 r g2 r |
gb2:4 r eb2 r |
% bar 77-80 (p9 system 1)
f2:4 r f2 r |
bb2:8 r r:4 a2:4 r |
ab2:4 r g2 r |
gb2:4 r eb2 r |
% bar 81-84 (p9 system 2)
f2:4 r f2 r |
bb2:4 f2 bb2 f2 |
bb2:4 f2 bb2 f2 |
bb2:4 r r:2 |
% bar 85-91 (p9 system 3)
r:1 |
c3:1~ |
c3:1 |
f2:1~ |
f2:1 |
bb2:4 r f2 r |
bb2:4 r f2 r |
% bar 92-98 (p9 system 4)
bb2:2 r |
f2:2 r |
bb2:1~ |
bb2:1~ |
bb2:1~ |
bb2:1~ |
bb2:4 r r:2 |
`,
  },
  registration: [
    { bar: 1, type: 'preset', preset: 'tutti' },
    { bar: 1, type: 'stops', stops: ['swell_hautbois8', 'swell_bourdon8', 'swell_flute4'] },
    { bar: 1, type: 'swell', value: 1 },
    // bar 22 quarter 2: Gd ORGUE
    {
      bar: 22, beat: 1.5, type: 'stops', stops: [
        'great_trompette8', 'great_principal8', 'great_flute8', 'great_prestant4',
        'swell_hautbois8', 'swell_bourdon8', 'swell_flute4',
      ],
    },
    // bar 24: Pédale "Jeux d'anches" (reeds and foundations)
    {
      bar: 24, type: 'stops', stops: [
        'great_trompette8', 'great_principal8', 'great_flute8', 'great_prestant4',
        'swell_hautbois8', 'swell_bourdon8', 'swell_flute4',
        'pedal_bombarde16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    // bar 86: the closing full chords on full organ
    { bar: 86, type: 'preset', preset: 'tutti' },
  ],
  notes: [
    'Second half only: printed pages 5-9 = bars 1-98 (bar 1 is the first bar of p. 5; the first half ends complete on p. 4, so no tie crosses the join). Page/system map: p5 s1 bars 1-5, s2 6-10, s3 11-15, s4 16-20; p6 s1 21-25, s2 26-29, s3 30-33, s4 34-37; p7 s1 38-42, s2 43-47, s3 48-52, s4 53-57; p8 s1 58-61, s2 62-66, s3 67-71, s4 72-76; p9 s1 77-80, s2 81-84, s3 85-91, s4 92-98. The Sortie ends on p. 9 with a quarter chord and rests (bar 98); p. 10 (the Prélude) is not transcribed. The meter is 2/2 (¢) throughout and no repeat signs are printed.',
    'Tempo: no metronome mark; quarter = 120 (editorial, as in the first half; the transcription used a placeholder of 112). "retardez - - -" is printed over bar 37 from quarter 2 (its first RH chord) and "1er mouvt" over bar 46 from its 2nd eighth: rit to 0.75 from bar 37 beat 1.5 to bar 46 beat 1.25 (beats count half notes in 2/2), where the base tempo returns. This mirrors the first half (its bars 39-48).',
    'No fermatas, breath marks, dynamics or hairpins are printed in pp. 5-9, and the last bar has no fermata, so holds is empty and the swell box stays open.',
    'Manuals: POSITIF = swell, Gd ORGUE = great. Bar 1: both hands on the POSITIF, as at the end of p. 4 (set at the first half\'s bar 76; not reprinted on p. 5). Bar 22: "Gd ORGUE." printed under the RH from quarter 2; the RH bb4 and LH <f3 bb3 d4> on beat 1 close the Positif phrase and are written @swell (as at the first half\'s bar 24). No other manual indication is printed in pp. 5-9. In particular there is no POSITIF at "1er mouvt" (bar 46), unlike the first half\'s bar 48, so both hands stay on the great to the end.',
    'Registration (editorial, from the suggested idiom): start from tutti for the couplers. Positif = swell hautbois 8, bourdon 8, flûte 4 with the box open; the pedal is still "Tirasse seule" from p. 4 (no pedal stops, so it speaks through the couplers). Bar 22 beat 1.5: Gd Orgue = great trompette 8, principal 8, flûte 8, prestant 4 with the swell coupled. Bar 24: "Jeux d\'anches." is printed under the pedal staff of bar 24, before its first note (d2 at quarter 3). Pedal bombarde 16, soubasse 16 and principal 8 are added there and kept to the end, since no Tirasse seule is printed again. Bar 86: the closing full chords (from p. 9 system 3) take the tutti preset. At most 9 keys sound together there (RH 4, LH 4, pedal 1), under the ~10-key full-organ limit.',
    'Clefs: the LH staff is in bass clef at bar 1. It changes to treble at bar 22 quarter 2, bass at bar 25 quarter 2, treble at bar 26 quarter 2, bass at bar 29 quarter 4, treble at bar 32 quarter 3, bass at bar 34 2nd eighth, and treble at bar 36 quarter 3; it stays treble through p. 7 systems 1-2. From bar 46 quarter 2 (after the d4 eighth) it is bass to the end.',
    'Uncertain / editorial, pp. 5-6. Bar 13: an ink blot over the RH beat 1 is ignored. Bars 17, 18 and 21: the arcs from a quarter to the following eighth of the same pitch (c5, bb4, c5) are read as ties. Bar 19 beats 3-4: a printed quintuplet (f5 g5 a5 c6 bb5) in the time of a half note, approximated as in the first half as 3+3+3+3+4 thirty-seconds (f5:16. g5 a5 c6 bb5:8). Bar 26: LH first chord <g3 bb3>, as in the first half\'s bar 28. Bar 28: LH 4th chord <c4 d4 f4> (checked at high zoom); it differs from the parallel place in the first half because the music turns towards A here. Bar 29: LH <b3 d4 f4> <a3 d4 f4> <g#3 d4 f4> then e3, over pedal e2. Bar 29 into bar 30: the arc is read as a slur. Bars 30-37: accidentals are reprinted in every bar (the courtesy naturals in bars 31-32 are read as such). Bars 32, 34 and 36: the RH arcs from the quarter chord to the eighth chord are ties on the common notes (<c5 f#5>, b4, <bb4 e5>), and the changed top note is struck (bar 34 = <b4 e5> to <b4 d5>, checked at high zoom). Fingerings printed in bars 22 (RH 3 3 2 3 2 3), 36 and 37 (LH) are not modelled.',
    'Uncertain / editorial, p. 7. Bars 38-45 repeat the first half\'s bars 40-47 a fourth higher (checked note for note as a cross-reading). Bar 41: the lower voice\'s 4th note is printed db5 (flat), which the proof tool spells c#5. Bar 42: a small mark under the LH staff near beat 1 is read as a speck. Pedal bars 38-43: f2 whole notes joined bar to bar by arcs, read as ties (one held pedal point). Bar 44 pedal: bb2 ab2 g2 gb2 quarters. Bar 48 LH: a short vertical stroke left of chord 1 is not a natural (a single stroke without crossbars, pixel-checked), so the chord stays <a3 c4 eb4>. Bars 50-57: sharps and naturals are reprinted in each bar. Bar 51 LH: chord 2 has no printed natural, and e4 natural is editorial (A major; the natural of bar 50 does not carry over the barline). Bar 54: courtesy naturals in the RH; LH naturals on e3 and e4. Bar 56 pedal: courtesy natural on f2.',
    'Uncertain / editorial, p. 8. Bar 58: courtesy natural on the RH f4; the pedal is F2 here (not Bb2 as in bar 3). Bar 60 into bar 61: the f#5 arc is read as a tie (the sharp is reprinted in bar 61). Bar 61: the e5s are eb5 (no natural printed). Bar 65: LH <a3 c4 g4> and <a3 c4 a4> over pedal eb2 (checked at high zoom). Bar 66: the whole D-major chord is tied into bar 67 beat 1 (the sharp is reprinted at the new system). Bars 67 and 69: natural on the LH b3 of chord 2. Bars 68 and 70: the RH dotted-half chords (head shapes resolved by pixel map) are tied into the first quarter of bars 69 and 71. Bar 68 pedal: a dot after the quarter rest is read as a speck (as a dotted rest it would overfill the bar). Bar 70: courtesy natural on the RH f5; LH naturals on e3 and f3. Bar 71 pedal: only one quarter rest is printed before the g2 at quarter 3, so it is read as r:2 g2:4 r:4.',
    'Uncertain / editorial, p. 9. The bb5 ties at bars 76-77 and 80-81 cross a page break and a system break (split arcs). Bars 78 and 84 repeat the bar-74 figure, except that in bar 78 the RH beat 1 is a single bb4 (bar 74 has a chord) and the LH beat 1 is <f3 bb3 d4>:8. Bars 82-83: the RH 4th and 8th eighths are read a4 (the F7 chord tone; the head sits between the B4 line and the A4 space and is clearly in the space in bar 83). Bar 82: a small mark above the LH 3rd chord is ignored. Bars 82-84: the LH whole-note f3 is tied into bar 84. Bar 88: the RH a4 head is printed broken (it looks like a "2"). Bars 86-89 and 94-98: all chord notes are tied as printed, and the LH f3 is tied from bar 89 into bar 90. Bar 92 RH: the open heads read <bb4 d5 f5> (outline method). The head count is not certain. Bar 93: the top open head is read a5 (leading tone; it matches bar 88), not bb5. This is uncertain.',
    'Dissonances kept as printed: chromatic passing and neighbour notes against the LH chords (bars 4, 8, 12, 15, 18, 19, 47, 51, 59, 63), appoggiaturas in the RH (bars 54-57, 60), the LH chromatic descents under the RH chords (bars 31, 33, 35, 37), pedal d2 under the LH eb4 (bars 24-25, 28), pedal e2 under the LH f4 (bar 29), and the chromatic bass descents of bars 74-80 (pedal a2 against the LH bb3, the RH b4 natural against the LH bb3/c4, and pedal eb2 against the RH d5).',
    'Not modelled: slurs, staccato dots and wedges (all notes at their printed value), fingering. No grace notes, trills or turns were found in pp. 5-9.',
    'Bar count: 98. Built duration with the placeholder tempo and the rit: about 214.8 s.',
  ],
};
