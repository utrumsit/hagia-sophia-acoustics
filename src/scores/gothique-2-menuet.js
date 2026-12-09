// Léon Boëllmann, Suite gothique Op. 25 (Durand, Paris 1895): II. Menuet gothique.
// Transcribed from the BnF/Gallica scan (pp. 4-8): complete, bars 0 (upbeat) to 136.
export default {
  title: 'Suite gothique: II. Menuet gothique',
  meter: [{ bar: 1, sig: '3/4' }],
  pickup: '4',
  // Allegro, quarter = 138. "A tempo" is printed over bar 48 beats 2-3, so the trio's upbeat
  // (bar 48 beat 3) returns to 138 after the Poco ritenuto that starts at bar 45 (see rit).
  // The ending (Rall. molto at bar 133, Rit. at bar 135) is two linked ritardandi: 138 slows to
  // 110 by bar 135, then 110 slows to about 77 by the final chord.
  tempo: [
    { bar: 0, bpm: 138, unit: '4' },
    { bar: 48, beat: 3, bpm: 138, unit: '4' },
    { bar: 135, bpm: 110, unit: '4' },
  ],
  manuals: [
    { bar: 0, rh: 'swell', lh: 'swell', ped: 'pedal' },
    { bar: 9, rh: 'great', lh: 'great' },
    { bar: 17, rh: 'swell', lh: 'swell' },
    { bar: 33, rh: 'great', lh: 'great' },
    { bar: 57, rh: 'swell', lh: 'swell' },
    { bar: 65, rh: 'great', lh: 'great' },
    { bar: 73, rh: 'swell', lh: 'swell' },
    { bar: 85, rh: 'great', lh: 'great' },
    { bar: 89, rh: 'swell', lh: 'swell' },
    { bar: 93, rh: 'great', lh: 'great' },
    { bar: 97, rh: 'swell', lh: 'swell' },
    { bar: 112, rh: 'great', lh: 'great' },
  ],
  parts: {
    rh: `
% bar 0
g4:4 |
% bar 1-6
<e4 g4 c5>:2 <c4 e4 g4>:4 | <c4 e4 a4>:2 <c4 f4 a4>:4 | <c4 g4>:4 f4:8 e4 d4:4 // s:4 a3:2 |
<g3 b3 e4>:2 <g3 b3 e4>:4 | <g3 c4 e4>:2 <a3 c4 f#4>:4 | <b3 e4 g4>:2 <c4 e4 a4>:4 |
% bar 7-8
b4:4 c5:8 b4 a4:4 // <d4 f#4>:4 <e4 g4> f#4 | <d4 g4 b4>:4 r:4 s:4 // @great s:2 g5:4 |
% bar 9-14 (G.P.R. ff)
<e5 g5 c6>:2 <c5 e5 g5>:4 | <c5 e5 a5>:2 <c5 f5 a5>:4 | <c5 g5>:4 f5:8 e5 d5:4 // s:4 a4:2 |
<g4 b4 e5>:2 <g4 b4 e5>:4 | <g4 c5 e5>:2 <a4 c5 f#5>:4 | <b4 e5 g5>:2 <c5 e5 a5>:4 |
% bar 15-16
b5:4 c6:8 b5 a5:4 // <d5 f#5>:4 <e5 g5> f#5 | <d5 g5 b5>:4 r:4 s:4 // @swell s:2 <g3 b3 d4>:4 |
% bar 17-22 (Récit p)
d4:2 e4:4 // <g3 bb3>:2. | <a3 d4 f4>:2 <d4 f4>:4 | f4:8 g4 <d4 f4>:4 <g3 c4 e4> // c4:4 s:2 |
<f3 a3 d4>:4 r <a3 d4 f4> | <d4 f4>:2 <e4 g4>:4 // bb3:2. | <c4 f4 a4>:2 <f4 a4>:4 |
% bar 23-30 (p. 5, system 1)
a4:8 bb4 <f4 a4>:4 <c4 g4> // e4:4 s:2 | <f4 a4>:4 r a4 | <f4 a4 d5>:2 <d4 f4 a4>:4 | <d4 f4 b4>:2 <b3 d4 g4>:4 |
<c4 g4 c5>:4 <d4 g4 b4> <c4 e4 a4> | <d4 g4 b4>:4 r g4 | <c4 g4 c5>:2 <c4 e4 g4>:4 | <c4 f4 a4>:2 <c4 f4 a4>:4 |
% bar 31-32 (G.P.R. ff from bar 32 beat 3)
<c4 g4>:4 f4:8 e4 d4:4 // s:4 a3:4 b3:4 | c4:4 r s // @great s:2 <g4 b4 d5>:4 |
% bar 33-38
d5:2 e5:4 // <g4 bb4>:2. | <a4 d5 f5>:2 <bb4 d5 f5>:4 | f5:8 g5 <d5 f5>:4 <g4 c5 e5> // c5:4 s:2 |
<f4 a4 d5>:2 <a4 d5 f5>:4 | <d5 f5>:2 <e5 g5>:4 // bb4:2. | <c5 f5 a5>:2 <f5 a5>:4 |
% bar 39-46 (p. 5, system 3; Poco ritenuto at 45)
a5:8 bb5 <f5 a5>:4 <c5 g5> // e5:4 s:2 | <c5 f5 a5>:2 a5:4 | <d5 f5 d6>:2 <d5 f5 a5>:4 | <d5 f5 b5>:2 <d5 g5>:4 |
<c5 g5 c6>:4 <d5 g5 b5> <c5 e5 a5> | <d5 g5 b5>:2 <d5 g5>:4 | <c5 g5 c6>:2 <c5 e5 g5>:4 | <c5 f5 a5>:2 <c5 f5 a5>:4 |
% bar 47-48 (A tempo and the trio from bar 48 beat 3)
<c5 g5>:4 f5:8 e5 d5:4 // s:4 <a4 c5>:4 b4:4 | c5:4 r c4:8 e4 |
% bar 49-53
g4:8 c5 e5 d5 e5 c5 | g5:4 d5 g5:8 f#5 // g4:4 s:2 | g5:4 c5 g5:8 f#5 // g4:4 s:2 | g5:4 d5 c4:8 e4 // g4:4 s:2 |
g4:8 c5 e5 d5 e5 c5 |
% bar 54-60 (p. 6, system 1; pp R. SW. at bar 56 beat 3)
g5:4 d5 g5:8 f#5 // g4:4 s:2 | <g4 g5>:8 d5 c5 b4 <f#4 a4>:4 | <g4 b4>:4 r s // @swell s:2 c4:8 e4 |
g4:8 c5 e5 d5 e5 c5 | g5:4 d5 g5:8 f#5 // g4:4 s:2 | g5:4 c5 g5:8 f#5 // g4:4 s:2 | g5:4 d5 c4:8 e4 // g4:4 s:2 |
% bar 61-67 (p. 6, system 2; ff G.O. at bar 64 beat 3)
g4:8 c5 e5 d5 e5 c5 | g5:4 d5 g5:8 f#5 // g4:4 s:2 | <g4 g5>:8 d5 c5 b4 <f#4 a4>:4 | <g4 b4>:4 r s // @great s:2 g3:8 bb3 |
d4:8 g4 bb4 g4 d5 e5 | f5:4 d5 f5:8 e5 // f4:4 s:2 | f5:4 d5 f5:8 e5 // f4:4 s:2 |
% bar 68-73 (p. 6, system 3; bar 69 beamed across the staves; pp R. SW. at bar 72 beat 3)
f5:4 c5 r // f4:4 s:2 | s:4 a4:8 c5 f5 g5 | a5:4 e5 a5:8 g5 // a4:4 s:2 | a5:4 d5 a5:8 g5 // a4:4 s:2 |
a5:4 c#5 s // a4:4 s:2 // @swell s:2 c#5:8 e5 | a5:8 g5 a5 e5 f5 g5 |
% bar 74-79 (p. 6, system 4; no pedal staff)
f5:8 e5 d5 c5 b4 a4 | e5:8 d5 e5 b4 c5 d5 | c5:8 b4 a4 g4 f#4 e4 |
d#4:4 r f#4~ // s:2 e4:4 | <d#4 f#4>:4 r f#4~ // s:2 e4:4 | <d#4 f#4>:4 r r |
% bar 80-86 (p. 7, system 1; ppp at bar 80; ff G. GR. at bar 84 beat 3)
r:4 r b4 | <g#4 b4 e5>:2 <e4 g#4 b4>:4 | <e4 g#4 c#5>:2 <e4 a4 c#5>:4 | <e4 b4>:4 a4:8 g#4 <d#4 f#4>:4 |
<b3 e4 g#4>:4 r s // @great s:2 e4:8 g#4 | b4:8 e5 g#5 f#5 g#5 e5 | b5:4 f#5 b5:8 a#5 // b4:4 s:2 |
% bar 87-93 (p. 7, system 2; pp RÉC. SW. at bar 88 beat 3; ff G. GR. at bar 92 beat 3)
b5:4 e5 b5:8 a#5 // b4:4 s:2 | b5:4 d#5 s // b4:4 s:2 // @swell s:2 f#5:4 |
<d#5 f#5 b5>:2 <b4 d#5 f#5>:4 | <b4 d#5 g#5>:2 <b4 e5 g#5>:4 | <b4 f#5>:4 e5:8 d#5 <a#4 c#5>:4 |
<b4 d#5>:4 r s // @great s:2 b3:8 d#4 | f#4:8 b4 d#5 c#5 d#5 b4 |
% bar 94-100 (p. 7, system 3; p RÉC. SW. at bar 96 beat 3)
f#5:4 c#5 f#5:8 e#5 // f#4:4 s:2 | f#5:4 b4 f#5:8 e#5 // f#4:4 s:2 | f#5:4 a#4 s // f#4:4 s:2 // @swell s:2 db5:4 |
<bb4 db5 gb5>:2 <gb4 bb4 db5>:4 | <gb4 bb4 eb5>:2 <gb4 bb4 eb5>:4 | <f4 c5 f5>:4 f4:8 g4 a4 bb4 | c5:8 d5 eb5 f5 g5 a5 |
% bar 101-106 (p. 7, system 4; no pedal staff; cresc. molto at bar 105)
<f5 bb5>:2 <d5 f5>:4 | <bb4 d5 g5>:2 <bb4 d5 g5>:4 | <a4 c#5 g5 a5>:4 a4:8 b4 c#5 d5 | e5:8 f5 g5 a5 b5 c#6 |
<a5 d6>:2 <d5 f5 a5>:4~ | <d5 f5>:2 s:4 // b5:2 <d5 f5 a5>:4~ |
% bar 107-112 (p. 8, system 1; hairpin bars 109-110; ff G.P.R. GR.CH.SW at bar 111 beat 2)
% (in bars 106-108 the voice holding the tied d5 f5 is written first: the compiler loses a
% tie when a later voice continues a pitch that an earlier voice has just tied again)
<d5 f5>:2 s:4 // d6:2 <d5 f5 a5>:4~ | <d5 f5>:2 s:4 // b5:2 <d5 f5 a5>:4~ |
<d5 f5 d6>:4 a5 d6 // s:4 <d5 f5>:2 | a5:4 d6 <d5 f5 a5>~ // <d5 f5>:2 s:4 |
<d5 f5 d6>:4 s:2 // @great s:4 g4:8 a4 b4 c5 | d5:8 e5 f5 g5 a5 b5 |
% bar 113-120 (p. 8, system 2: reprise of bars 9-16)
<e5 g5 c6>:2 <c5 e5 g5>:4 | <c5 e5 a5>:2 <c5 f5 a5>:4 | <c5 g5>:4 f5:8 e5 d5:4 // s:4 a4:2 |
<g4 b4 e5>:2 <g4 b4 e5>:4 | <g4 c5 e5>:2 <a4 c5 f#5>:4 | <b4 e5 g5>:2 <c5 e5 a5>:4 |
b5:4 c6:8 b5 a5:4 // <d5 f#5>:4 <e5 g5> <d5 f#5> | <d5 g5 b5>:4 r <g4 b4 d5> |
% bar 121-128 (p. 8, system 3: reprise of bars 33-40)
d5:2 e5:4 // <g4 bb4>:2. | <a4 d5 f5>:2 <bb4 d5 f5>:4 | f5:8 g5 <d5 f5>:4 <g4 c5 e5> // c5:4 s:2 |
<f4 a4 d5>:2 <a4 d5 f5>:4 | <d5 f5>:2 <e5 g5>:4 // bb4:2. | <c5 f5 a5>:2 <c5 f5 a5>:4 |
a5:8 bb5 <f5 a5>:4 <c5 g5> // e5:4 s:2 | <c5 f5 a5>:2 a5:4 |
% bar 129-136 (p. 8, system 4; Rall. molto at 133, Rit. at 135, fermata on the last chord)
<d5 f5 d6>:2 <d5 f5 a5>:4 | <d5 f5 b5>:2 <d5 g5>:4 | <c5 g5 c6>:4 <d5 g5 b5> <c5 e5 a5> | <d5 g5 b5>:2 g5:4 |
<c5 g5 c6>:2 <c5 e5 g5>:4 | <c5 f5 a5>:2 <c5 f5 a5>:4 | <c5 g5>:4 f5:8 e5 <g4 b4 d5>:4 // s:4 <a4 c5>:4 s:4 |
<e4 g4 c5>:2. |
`,
    lh: `
% bar 0
r:4 |
% bar 1-6
c3:4 c4 b3 | a3 g3 f3 | e3 d3 f3 | e3 e2 d3 | c3 b2 a2 | e3 d3 c3 |
% bar 7-8
b2 a2 d3 | g3 g2 s // @great s:2 g4:4 |
% bar 9-14
<e4 g4 c5>:2 <c4 e4 g4>:4 | <c4 e4 a4>:2 <c4 f4 a4>:4 | <c4 g4>:4 f4:8 e4 d4:4 |
e4:2 e4:4 | e4:2 f#4:4 | <e4 g4>:2 <e4 a4>:4 |
% bar 15-16
b4:4 c5:8 b4 a4:4 // <d4 f#4>:4 <e4 g4> f#4 | <d4 g4 b4>:4 r r |
% bar 17-22
g3 f3 e3 | d3 c3 bb2 | a2 bb2 c3 | d3 d2 c3 | bb2 a2 g2 | f2 e2 d2 |
% bar 23-30
c2 d2 e2 | f2 f3 e3 | d3 c3 b2 | a2 g2 f2 | e2 g2 a2 | g2 g3 f3 | e3 d3 c3 | f3 e3 d3 |
% bar 31-32
e3 f3 g3 | <c3 e3>:4 r s // @great s:2 d4:4 |
% bar 33-38 (treble clef)
d4:2 e4:4 | <d4 f4>:2 <d4 f4>:4 | f4:8 g4 <d4 f4>:4 e4:4 // c4:4 s:2 | d4:2 <d4 f4>:4 | <d4 f4>:2 <e4 g4>:4 | <c4 f4 a4>:2 <f4 a4>:4 |
% bar 39-46
a4:8 bb4 <f4 a4>:4 <c4 g4> // e4:4 s:2 | <c4 f4 a4>:2 a4:4 | <d4 f4 a4>:2 <d4 f4 a4>:4 | <d4 f4 b4>:2 <d4 g4>:4 |
<c4 g4>:4 <d4 g4 b4> <c4 e4 a4> | <d4 g4 b4>:2 <d4 g4>:4 | <c4 g4>:2 <c4 g4>:4 | <c4 f4 a4>:2 <c4 f4 a4>:4 |
% bar 47-48
<c4 g4>:4 f4:8 e4 <d4 g4>:4 | <c4 e4 g4>:4 r r |
% bar 49-53 (bass clef)
<g3 e4>:4 r r | <g3 d4> r r | <g3 c4> r r | <g3 d4> r r | <g3 e4> r r |
% bar 54-60
<g3 d4> r r | <g3 c4> r d4 | <g3 d4> r r | <c4 e4> r r | <b3 d4> r r | <a3 d4> r r | <b3 d4> r r |
% bar 61-67
<c4 e4> r r | <b3 d4> r r | <a3 d4> r d4 | <g3 d4> r r | r:2. | <a3 d4>:4 r r | <bb3 d4> r r |
% bar 68-73 (treble clef from bar 73)
<a3 c4>:4 r f3:8 a3 | c4:8 f4 s:2 | <a3 e4>:4 r r | <d4 e4> r r | <c#4 e4> r r | a4:2.~ // c#4:4 a3 c#4 |
% bar 74-79 (bass clef from bar 75)
a4:2. // d4:4 f4 d4 | e4:2.~ // g#3:4 e3 g#3 | e4:2. // a3:4 c4 a3 |
b3:8 a3 b3 f#3 g3 a3 | b3:8 a3 b3 f#3 g3 a3 | b3:8 c#4 d#4 e4 f#4 e4 |
% bar 80-86
d#4:8 c#4 b3 a3 g#3 f#3 | e3:4 e4 d#4 | c#4 b3 a3 | g#3 <f#3 c#4> b3 | e3 e2 r | <b3 e4 g#4> r r | <b3 f#4> r r |
% bar 87-93 (treble clef bars 89-91)
<b3 f#4> r r | <b3 d#4 f#4> r r | b3 b4 a#4 | g#4 f#4 e4 | d#4 <c#4 g#4> f#4 | b3 b2 r | <b3 d#4> r r |
% bar 94-100 (treble clef from bar 97)
c#4 r r | <b3 c#4> r r | <a#3 c#4> r r | gb4 f4 eb4 | db4 c4 bb3 | a3:4 a3:8 bb3 c4 d4 | eb4:8 f4 g4 a4 bb4 c5 |
% bar 101-106 (treble clef; bass clef again at the end of bar 106)
d5:4 c5 bb4 | a4 g4 f4 | e4:4 c#4:8 d4 e4 f4 | g4:8 a4 b4 c#5 d5 e5 | f5:4 e5:8 d5 c5 b4 | a4:8 g4 f4 e4 d4 c4 |
% bar 107-112 (bass clef; treble clef from bar 111 beat 2)
b3:8 a3 g3 f3 e3 d3 | c3:8 b2 a2 g2 f2 e2 | d2:4 <c3 c4>:2 | <b2 b3>:2 <a2 a3>:4 |
<g2 g3>:4 s:2 // @great s:4 b3:8 c4 d4 e4 | f4:8 g4 a4 b4 c5 d5 |
% bar 113-120 (treble clef)
c5:2 <c4 e4 g4>:4 | <c4 e4 a4>:2 <c4 f4 a4>:4 | <c4 g4>:4 f4:8 e4 d4:4 |
e4:2 e4:4 | e4:2 f#4:4 | <e4 g4>:2 <c4 e4 a4>:4 |
b4:4 c5:8 b4 a4:4 // <d4 f#4>:4 <e4 g4> <d4 f#4> | <d4 g4 b4>:4 r d4 |
% bar 121-128
d4:2 e4:4 | <d4 f4>:2 <d4 f4>:4 | f4:8 g4 <d4 f4>:4 e4:4 // c4:4 s:2 | d4:2 <d4 f4>:4 | <d4 f4>:2 <e4 g4>:4 | <c4 f4 a4>:2 <f4 a4>:4 |
a4:8 bb4 <f4 a4>:4 <c4 g4> // e4:4 s:2 | <c4 f4 a4>:2 a4:4 |
% bar 129-136
<d4 f4 a4>:2 <d4 f4 a4>:4 | <d4 f4 b4>:2 <d4 g4>:4 | <c4 g4>:4 <d4 g4 b4> <c4 e4 a4> | <d4 g4 b4>:2 <d4 g4>:4 |
<c4 g4>:2 <c4 g4>:4 | <c4 f4 a4>:2 <c4 f4 a4>:4 | <c4 g4>:4 f4:8 e4 d4:4 // s:4 c4:4 s:4 | c4:2. |
`,
    ped: `
% bar 0
r:4 |
% bar 1-7
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 8-16
r:4 r g3 | c3 c4 b3 | a3 g3 f3 | e3 d3 f3 | e3 e2 d3 | c3 b2 a2 | e3 d3 c3 | b2 a2 d3 | g3 g2 r |
% bar 17-22
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 23-30 (no pedal staff printed)
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 31-38
r:2. | r:4 r g2 | g3 f3 e3 | d3 c3 bb2 | a2 bb2 c3 | d3 d2 c3 | bb2 a2 g2 | f2 e2 d2 |
% bar 39-46
c2 d2 e2 | f2 f3 e3 | d3 c3 b2 | a2 g2 f2 | e2 g2 a2 | g2 g3 f3 | e3 d3 c3 | f3 e3 d3 |
% bar 47-53
e3 f3 g3 | c3 c2 r | c3 r r | b2 r r | a2 r r | b2 r r | c3 r r |
% bar 54-60
b2 r r | a2 r d3 | g2 r r | r:2. | r:2. | r:2. | r:2. |
% bar 61-67
r:2. | r:2. | r:2. | r:2. | r:2. | d3:4 r r | bb2 r r |
% bar 68-73
f2 r r | r:2. | c3:4 r r | b2 r r | a2 r r | r:2. |
% bar 74-79 (no pedal staff printed)
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 80-86
r:2. | r:2. | r:2. | r:2. | r:2. | e3:4 r r | d#3 r r |
% bar 87-93
c#3 r r | b2 r r | r:2. | r:2. | r:2. | r:2. | b2:4 r r |
% bar 94-100
a#2 r r | g#2 r r | f#2 r r | r:2. | r:2. | r:2. | r:2. |
% bar 101-106 (no pedal staff printed)
r:2. | r:2. | r:2. | r:2. | r:2. | r:2. |
% bar 107-112
r:2. | r:2. | r:2. | r:2. | r:2. | r:4 r g3 |
% bar 113-120
c3 c4 b3 | a3 g3 f3 | e3 d3 f3 | e3 e2 d3 | c3 b2 a2 | e3 d3 c3 | b2 a2 d3 | g3 g2 r |
% bar 121-128
g3 f3 e3 | d3 c3 bb2 | a2 bb2 c3 | d3 d2 c3 | bb2 a2 g2 | f2 e2 d2 | c2 d2 e2 | f2 f3 e3 |
% bar 129-136 (fermata on the final c2)
d3 c3 b2 | a2 g2 f2 | e2 g2 a2 | g2 g3 f3 | e3 d3 c3 | f3 e3 d3 | e2 f2 g2 | c3:4 c2:2 |
`,
  },
  holds: [
    { bar: 137, beat: 1, sec: 2.0 }, // fermata on the final chord (manuals) and the final c2 (pedal), bar 136
  ],
  rit: [
    { bar: 45, toBar: 48, toBeat: 3, factor: 0.85 }, // Poco ritenuto (bar 45 to the cadence), A tempo at bar 48 beat 3
    { bar: 133, toBar: 135, factor: 0.8 }, // Rall. molto: 138 towards 110 (the tempo entry at bar 135)
    { bar: 135, factor: 0.7 }, // Rit.: 110 towards 77 by the end
  ],
  registration: [
    // "Fonds et anches 4, 8, 16 à tous les claviers": foundation and reed stops at 16', 8' and 4'
    // on every keyboard (no mixture, no 2', no 32'). The tutti piston is used only to set the
    // couplers (G.P.R. / GR. CH. SW.: swell coupled to great, manuals to pedal); the stop list
    // then replaces its stops. Dynamics come from the manual changes and the swell box.
    { bar: 0, type: 'preset', preset: 'tutti' },
    {
      bar: 0,
      type: 'stops',
      stops: [
        'great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4', 'great_trompette8',
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8', 'pedal_bombarde16',
      ],
    },
    { bar: 0, type: 'swell', value: 0.3 }, // p, R. SW.
    { bar: 8, beat: 3, type: 'swell', value: 1 }, // ff G.P.R.
    { bar: 16, beat: 3, type: 'swell', value: 0.3 }, // p RÉC. SW.
    { bar: 32, beat: 3, type: 'swell', value: 1 }, // ff G.P.R.
    { bar: 56, beat: 3, type: 'swell', value: 0.2 }, // pp R. SW.
    { bar: 64, beat: 3, type: 'swell', value: 1 }, // ff G.O.
    { bar: 72, beat: 3, type: 'swell', value: 0.2 }, // pp R. SW.
    { bar: 79, type: 'swell', value: 0.2 }, // dim. (bar 79) ...
    { bar: 79, beat: 2, type: 'swell', value: 0.18 },
    { bar: 79, beat: 3, type: 'swell', value: 0.16 },
    { bar: 80, type: 'swell', value: 0.15 }, // ... to ppp
    { bar: 84, beat: 3, type: 'swell', value: 1 }, // ff G. GR.
    { bar: 88, beat: 3, type: 'swell', value: 0.2 }, // pp RÉC. SW.
    { bar: 92, beat: 3, type: 'swell', value: 1 }, // ff G. GR.
    { bar: 96, beat: 3, type: 'swell', value: 0.3 }, // p RÉC. SW.
    // cresc. molto from bar 105, then the hairpin of bars 109-110: the box opens step by step.
    { bar: 105, type: 'swell', value: 0.35 },
    { bar: 106, type: 'swell', value: 0.42 },
    { bar: 107, type: 'swell', value: 0.5 },
    { bar: 108, type: 'swell', value: 0.58 },
    { bar: 109, type: 'swell', value: 0.66 },
    { bar: 109, beat: 3, type: 'swell', value: 0.74 },
    { bar: 110, type: 'swell', value: 0.82 },
    { bar: 110, beat: 3, type: 'swell', value: 0.9 },
    { bar: 111, type: 'swell', value: 0.95 },
    { bar: 111, beat: 2, type: 'swell', value: 1 }, // ff G.P.R. GR. CH. SW. to the end
  ],
  notes: [
    'Complete: all 137 bars (the upbeat, bar 0, and bars 1-136) are transcribed from pp. 4-8 of the scan. Every system was read twice, the second time against zoomed crops with pitch guides, pedal staves included, and every semitone clash between the staves was checked against the scan (all are printed: bars 1, 9, 77, 78, 81, 89, 102, 107, 108, 113).',
    'No key signature is printed. Accidentals are written as printed and hold to the end of the bar. Bars 94-95 RH e#5 is kept as written (it sounds as f5).',
    'Manuals follow the printed indications: R. / RÉC. SW. passages on the swell, G.P.R., G.O. and G. GR. passages on the great. A change printed on the third beat (the upbeat to the next phrase) is written as a separate voice with @great or @swell, and the manuals list switches at the next bar.',
    'The trio (from bar 48 beat 3) has no new manual or dynamic marking, so it stays on the great (G.P.R. ff of bar 32) until the pp R. SW. of bar 56 beat 3.',
    'Pedal: it plays only in the ff great passages (bars 8-16, 32-56, 66-72, 85-88, 93-96, 112-136) and rests in every p, pp and ppp swell passage, so no lighter pedal registration is needed. No pedal staff is printed in bars 23-30, 74-79 and 101-106; they are written as rests.',
    'Pedal compass: c4, b3 and a3 in bars 9-10 and 113-114 lie above the pedal compass (top g3). They are written at printed pitch; the player folds them, with their stepwise neighbours, down an octave.',
    'Hard readings settled at 3x to 6x zoom: bar 6 RH half chord <b3 e4 g4> (not a4; compare bar 14); bar 18 RH <a3 d4 f4>; bar 41 RH <d5 f5 d6> (the a5 ledger carries no head); bar 69 last eighth g5 (not a5); bar 72 LH <c#4 e4> (one sharp, on c4); bar 82 RH half chord <e4 g#4 c#5> (not a#4); bar 84 RH <b3 e4 g#4>; bar 85 LH <b3 e4 g#4> (one sharp, on g4); bar 96 beat 3 db5 (on the d5 line); bars 97-98 RH <bb4 db5 gb5> and <gb4 bb4 eb5>; bar 105 RH <a5 d6>; bar 106 top note b5 (above the a5 ledger), so the arc from a5 in bar 105 is a slur, not a tie.',
    'Bar 69: one beam crosses the staves. The first two eighths (c4, f4) are on the LH staff and are given to the LH; the last four (a4 c5 f5 g5) are on the RH staff and are given to the RH.',
    'Ties versus slurs: bars 73-74 LH a4 and bars 75-76 LH e4 are tied; bars 77-78 RH f#4 is tied over the bar while the lower e4 moves to d#4 (slur); in bars 105-111 the RH d5 and f5 of each third-beat chord are tied into the next bar (every bar line except 109-110, where the half-note d5 f5 of bar 109 is struck again), while the a5 above them is slurred, not tied.',
    'Bars 106-108 RH: the voice holding the tied d5 f5 is written first. The compiler drops a tie when a later voice continues a pitch that an earlier voice has just tied again, so the order matters.',
    'The reprise (bars 113-136) repeats bars 9-16 and 33-48 with small printed differences, all checked against the scan: bar 113 LH beat 1 c5 alone; bar 118 LH beat 3 <c4 e4 a4>; bar 119 beat 3 <d5 f#5> and <d4 f#4>; bar 126 RH beat 3 <c5 f5 a5>; bar 132 RH beat 3 g5 alone; bar 135 RH beat 3 <g4 b4 d5>, LH d4 over c4, pedal an octave lower (e2 f2 g2).',
    'A short dash in the pedal staff at bars 132-133 is a printing mark, not a note or tie.',
    'Articulation: staccato notes are written at full value, and breath commas (for example bars 4, 12, 36, 40, 116, 124, 128) are not modelled as pauses.',
    'Tempo: Allegro, quarter = 138, as printed. Poco ritenuto from bar 45 eases to about 117 at the cadence of bar 48; A tempo is printed over bar 48 beats 2-3, so the trio upbeat returns to 138. Rall. molto at bar 133 slows 138 to 110 by bar 135, and Rit. at bar 135 slows to about 77. The fermata on the final chord (all staves) adds 2 s.',
    'Registration: "Fonds et anches 4, 8, 16 à tous les claviers" is set as the 16, 8 and 4 foot foundation and reed stops of each division (no mixture, 2 foot or 32 foot). The tutti piston is used only to set the couplers for G.P.R. (swell to great, manuals to pedal); the stop list then replaces its stops. The swell box is at 0.3 for p, 0.2 for pp, 0.15 for ppp (with a short dim. in bar 79), fully open for every ff on the great, and opens step by step through the cresc. molto (bar 105) and the hairpin of bars 109-110 to the ff at bar 111 beat 2.',
  ],
};
