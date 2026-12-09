// Léon Boëllmann, Suite gothique Op. 25 (Durand, Paris 1895): IV. Toccata, second half.
// Transcribed from the BnF/Gallica scan, pages 18-22. Bars numbered from 1 (first bar of p. 18);
// joined to the first half (pp. 13-17) by gothique-4-toccata.js.
export default {
  title: 'Suite gothique: IV. Toccata (pages 18-22)',
  meter: [{ bar: 1, sig: '4/4' }],
  tempo: [{ bar: 1, bpm: 132, unit: '4' }],
  manuals: [
    // P.R. / CH. SW. (Positif + Récit), in force from the last system of p. 17. As in the first
    // half (gothique-4-toccata-a.js, its bar 53), P.R. is played on the great with light great
    // stops and the swell coupled; G.P.R. adds the great's Montre (see registration).
    { bar: 1, rh: 'great', lh: 'great', ped: 'pedal' },
    { bar: 7, rh: 'great', lh: 'great' }, // mf G.P.R. (same manual; registration change only)
  ],
  parts: {
    rh: `
% bar 1 (p18 s1)
r:8 d5:4 eb5 f5 d5:8 |
% bar 2
g5:1 // r:4 g4:8 r f#4 r g4 r |
% bar 3
r:8 a4:4 bb4 c5 a4:8 |
% bar 4 (p18 s2)
eb5:2. d5:4 |
% bar 5
bb4:2 a4:2 // r:4 f4:16 eb4 d4 eb4 r:4 eb4:16 d4 c#4 d4 |
% bar 6
g4:1 // r:16 d4 eb4 d4 r c4 eb4 c4 r bb3 d4 bb3 r a3 c4 a3 |
% bar 7 (p18 s3, mf G.P.R.)
r:8 bb4:4 c5 d5 bb4:8 |
% bar 8
c5:1 |
% bar 9
r:8 d5:4 eb5 f5 d5:8 |
% bar 10 (p18 s4)
g5:1 |
% bar 11
r:8 a4:4 bb4 c5 a4:8 |
% bar 12
eb5:2. d5:4 // s:2. s:16 g4 bb4 g4 |
% bar 13 (p19 s1)
bb4:2 a4:2 // r:4 g4:16 d4 c#4 d4 r:4 f4:16 eb4 d4 eb4 |
% bar 14 (cresc.)
ab4:1 // r:4 f4:16 eb4 d4 eb4 r:4 f4:16 eb4 d4 eb4 |
% bar 15 (Anches Pos.)
db5:2 c5:2 // r:4 ab4:16 f4 e4 f4 r:4 gb4:16 eb4 d4 eb4 |
% bar 16 (p19 s2, cresc.)
b4:1 // r:4 g#4:16 f#4 e#4 f#4 r:4 g#4:16 f#4 e#4 f#4 |
% bar 17
e5:2 d#5:2 // r:4 b4:16 g#4 fx4 g#4 r:4 a4:16 f#4 e#4 f#4 |
% bar 18 (cresc.)
d5:1 // r:4 b4:16 a4 g#4 a4 r:4 b4:16 a4 g#4 a4 |
% bar 19 (p19 s3, Anches G.)
ab5:2. g5:4 // r:4 ab4:16 d5 f5 d5 r:4 s:16 d5 f5 d5 |
% bar 20
ab5:2. g5:4 // r:4 ab4:16 d5 f5 d5 r:4 s:16 d5 f5 d5 |
% bar 21
ab5:2 g5:2 // r:4 ab4:16 d5 f5 d5 r:4 b4:16 d5 f5 d5 |
% bar 22 (p19 s4, cresc.)
g5:16 b5 d6 b5 f6 ab5 c6 ab5 eb6 g5 c6 g5 d6 f5 g5 f5 |
% bar 23 (ff)
c6:16 eb5 g5 eb5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
% bar 24 (p20 s1)
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
% bar 25
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
% bar 26
c6:16 c5 eb5 c5 ab5 c5 eb5 c5 g5 c5 eb5 c5 ab5 c5 eb5 c5 |
% bar 27 (p20 s2)
db6:16 db5 f5 db5 ab5 db5 f5 db5 g5 db5 f5 db5 ab5 db5 f5 db5 |
% bar 28
c6:16 c5 eb5 c5 ab5 c5 eb5 c5 g5 c5 eb5 c5 ab5 c5 eb5 c5 |
% bar 29
db6:16 db5 f5 db5 ab5 db5 f5 db5 c6 c5 eb5 c5 ab5 c5 eb5 c5 |
% bar 30 (p20 s3)
b4:16 d5 f5 b5 d6 d5 f5 d5 b5 d5 f5 d5 g5 d5 f5 d5 |
% bar 31 (upper quarters share the first head of each group)
c6:4 g5 f#5 g5 // s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 |
% bar 32
c6:4 g5 f#5 g5 // s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 |
% bar 33 (p20 s4)
c6:4 g5 f#5 g5 // s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 |
% bar 34
c6:4 ab5 g5 ab5 // s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 |
% bar 35
db6:4 ab5 g5 ab5 // s:16 db5 f5 db5 s:16 db5 f5 db5 s:16 db5 f5 db5 s:16 db5 f5 db5 |
% bar 36 (p21 s1)
c6:4 ab5 g5 ab5 // s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 |
% bar 37 (upper quarters on beats 2-4 only)
b4:16 d5 f5 b5 d6:4 b5 b5 // s:4 s:16 d5 f5 d5 s:16 d5 f5 d5 s:16 d5 f5 d5 |
% bar 38
c6:4 ab5 g5 f5 // s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 c5 eb5 c5 s:16 ab4 c5 ab4 |
% bar 39 (p21 s2)
eb5:4 f5 eb5 d5 // s:16 g4 c5 g4 s:16 ab4 c5 ab4 s:16 g4 c5 g4 s:16 g4 c5 g4 |
% bar 40 (sempre ff)
r:8 eb5:4 f5 g5 eb5:8 |
% bar 41
f5:1 |
% bar 42 (p21 s3)
r:8 g5:4 ab5 bb5 g5:8 |
% bar 43
c6:1 |
% bar 44
r:8 d5:4 eb5 f5 d5:8 |
% bar 45 (p21 s4)
ab5:2. g5:4 |
% bar 46
ab5:2. g5:4 |
% bar 47 (Ab5 tied into the bar-48 chord)
ab5:1~ |
% bar 48 (p22 s1)
<ab5 c6>:1 |
% bar 49 (fff; sextuplet 16ths shared by the hands: upper-staff notes here, lower-staff notes in lh)
eb6:1~ // r:16t g5 eb5 s s s s s s s eb5 g5 c6 g5 eb5 s s s s s s s eb5 g5 |
% bar 50 (p22 s2; the D6 half note shares its head with the first sextuplet note of beat 3)
eb6:2 d6:2 // c6:16t ab5 eb5 s s s s s s s eb5 ab5 s c6 ab5 d5 s s s s s d5 ab5 c6 |
% bar 51
eb6:1~ // r:16t g5 eb5 s s s s s s s eb5 g5 c6 g5 eb5 s s s s s s s eb5 g5 |
% bar 52 (p22 s3; D6 half shares its head as in bar 50)
eb6:2 d6:2 // c6:16t ab5 eb5 s s s s s s s eb5 ab5 s b5 g5 d5 s s s s s d5 g5 b5 |
% bar 53
eb6:1~ // r:16t g5 eb5 s s s s s s s eb5 g5 c6 g5 eb5 s s s s s s s eb5 g5 |
% bar 54 (p22 s4; Eb6 tied on into bar 55)
eb6:1~ // c6:16t g5 eb5 s s s s s s s eb5 g5 c6 g5 eb5 s s s s s s s eb5 g5 |
% bar 55 (Allargando)
<c6 eb6>:4 r:4 <c5 f5 ab5 c6>:2 |
% bar 56
<c5 f5 ab5 c6>:2 <d5 f5 ab5 b5 d6>:2 |
% bar 57 (final chord, fermata)
<e5 g5 c6 e6>:1 |
`,
    lh: `
% bar 1 (p18 s1)
g3:16 b3 g4 b3 g3 c4 g4 c4 g3 d4 g4 d4 g3 b3 g4 b3 |
% bar 2
[g3 bb3 eb4 bb3]*2 f#3 bb3 eb4 bb3 g3 bb3 eb4 bb3 |
% bar 3
c4 eb4 g4 eb4 bb3 eb4 g4 eb4 a3 eb4 g4 eb4 g3 c4 eb4 c4 |
% bar 4 (p18 s2)
[f#3 g3 bb3 eb4]*3 g#3 a3 d4 a3 |
% bar 5
c3 eb3 g3 c4 r:4 d3:16 f#3 a3 c4 r:4 |
% bar 6
<g3 bb3>:8 r <c3 eb3 g3> r <bb2 d3 g3> r <a2 d3 g3> r |
% bar 7 (p18 s3)
g3:16 d4 g4 d4 a3 d4 g4 d4 bb3 d4 g4 d4 g3 d4 g4 d4 |
% bar 8
g3 eb4 g4 eb4 [c4 eb4 g4 eb4]*3 |
% bar 9
g3 b3 g4 b3 g3 c4 g4 c4 g3 d4 g4 d4 g3 b3 g4 b3 |
% bar 10 (p18 s4)
[bb3 eb4 g4 eb4]*4 |
% bar 11
c4 eb4 g4 eb4 bb3 eb4 g4 eb4 a3 eb4 g4 eb4 c4 eb4 g4 eb4 |
% bar 12 (treble clef)
c#4 g4 bb4 g4 eb4 g4 bb4 g4 c#4 g4 bb4 g4 d4:8 r |
% bar 13 (p19 s1, bass clef)
d3:16 g3 bb3 d4 r:4 c3:16 eb3 a3 c4 r:4 |
% bar 14
c3:16 eb3 ab3 c4 r:4 c3:16 eb3 ab3 c4 r:4 |
% bar 15
db3:16 f3 ab3 db4 r:4 eb3:16 gb3 ab3 c4 r:4 |
% bar 16 (p19 s2)
d#3:16 f#3 b3 d#4 r:4 d#3:16 f#3 b3 d#4 r:4 |
% bar 17
e3:16 g#3 b3 e4 r:4 f#3:16 a3 b3 d#4 r:4 |
% bar 18
f#3:16 a3 d4 f#4 r:4 f#3:16 a3 d4 f#4 r:4 |
% bar 19 (p19 s3)
f3:16 ab3 d4 f4 r:4 f3:16 ab3 d4 f4 r:4 |
% bar 20
f3:16 ab3 d4 f4 r:4 f3:16 ab3 d4 f4 r:4 |
% bar 21 (treble clef at the end of the bar)
f3:16 ab3 d4 f4 r:4 g3:16 b3 d4 g4 r:4 |
% bar 22 (p19 s4)
<g4 b4 d5>:8 r <ab4 c5 f5> r <g4 c5 eb5> r <f4 g4 b4 d5> r |
% bar 23 (ff)
<eb4 g4 c5>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 24 (p20 s1)
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 25
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 26
<ab3 c4 eb4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 eb4 ab4> r |
% bar 27 (p20 s2)
<ab3 db4 f4>:8 r <db4 f4 ab4> r <db4 f4 g4> r <db4 f4 ab4> r |
% bar 28
<ab3 c4 eb4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 eb4 ab4> r |
% bar 29
<ab3 db4 f4>:8 r <db4 f4 ab4> r <ab3 c4 eb4> r <c4 eb4 ab4> r |
% bar 30 (p20 s3)
<b3 d4 f4>:8 r <d4 f4 b4> r <d4 f4 g4> r <g3 d4 f4> r |
% bar 31
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 32
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 33 (p20 s4)
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 34
<ab3 c4 eb4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 eb4 ab4> r |
% bar 35
<ab3 db4 f4>:8 r <db4 f4 ab4> r <db4 f4 g4> r <db4 f4 ab4> r |
% bar 36 (p21 s1)
<ab3 c4 eb4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 eb4 ab4> r |
% bar 37
<b3 d4 f4>:8 r <d4 f4 b4> r <d4 f4 b4> r <d4 f4 g4> r |
% bar 38
<c4 eb4 g4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 f4> r |
% bar 39 (p21 s2)
<c4 eb4>:8 r <c4 f4> r <c4 eb4> r <c4 d4> r |
% bar 40 (16ths)
c4:16 g4 c5 g4 d4 g4 c5 g4 eb4 g4 c5 g4 c4 g4 c5 g4 |
% bar 41
c4:16 ab4 c5 ab4 f4 ab4 c5 ab4 f4 ab4 c5 ab4 f4 ab4 c5 ab4 |
% bar 42 (p21 s3)
c4:16 e4 c5 e4 c4 f4 c5 f4 c4 g4 c5 g4 c4 e4 c5 e4 |
% bar 43
[eb4 ab4 c5 ab4]*4 |
% bar 44
f4:16 ab4 c5 ab4 eb4 ab4 c5 ab4 d4 ab4 c5 ab4 f4 ab4 c5 ab4 |
% bar 45 (p21 s4)
[f#4 c5 eb5 c5]*3 g4 c5 eb5 c5 |
% bar 46
[f#4 c5 eb5 c5]*3 g4 c5 eb5 c5 |
% bar 47
[gb4 c5 eb5 c5]*4 |
% bar 48 (p22 s1)
[gb4:16 c5 eb5 c5]*4 |
% bar 49 (fff; lower-staff notes of the shared sextuplets)
r:16t r r c5 g4 eb4 c4 eb4 g4 c5 r r r r r c5 g4 eb4 c4 eb4 g4 c5 r r |
% bar 50 (p22 s2)
r:16t r r c5 ab4 eb4 c4 eb4 ab4 c5 r r r r r r c5 ab4 d4 ab4 c5 r r r |
% bar 51
r:16t r r c5 g4 eb4 c4 eb4 g4 c5 r r r r r c5 g4 eb4 c4 eb4 g4 c5 r r |
% bar 52 (p22 s3)
r:16t r r c5 ab4 eb4 c4 eb4 ab4 c5 r r r r r r b4 g4 d4 g4 b4 r r r |
% bar 53
r:16t r r c5 g4 eb4 c4 eb4 g4 c5 r r r r r c5 g4 eb4 c4 eb4 g4 c5 r r |
% bar 54 (p22 s4)
r:16t r r c5 g4 eb4 c4 eb4 g4 c5 r r r r r c5 g4 eb4 c4 eb4 g4 c5 r r |
% bar 55 (Allargando)
r:2 <c4 f4 ab4>:2 |
% bar 56
<c4 e4 f4 ab4>:2 <d4 f4 ab4 b4>:2 |
% bar 57 (final chord, fermata)
<c4 e4 g4 c5>:1 |
`,
    ped: `
% bar 1-6 (p18 s1-s2: no pedal staff)
r:1 | r:1 | r:1 | r:1 | r:1 | r:1 |
% bar 7 (p18 s3)
g2:1~ |
% bar 8
g2:4 g3 f#3 g3 |
% bar 9
g2:1~ |
% bar 10 (p18 s4)
g2:4 g3 f#3 g3 |
% bar 11
g2:1~ |
% bar 12
g2:4 bb3 c#3 d3 |
% bar 13 (p19 s1)
e2:2 f2:2 |
% bar 14
gb2:1 |
% bar 15
f2:2 ab2:2 |
% bar 16 (p19 s2)
a2:1 |
% bar 17
g#2:2 b2:2 |
% bar 18
c3:1 |
% bar 19 (p19 s3)
bb2:4 bb3 b3 b2 |
% bar 20
bb2:4 bb3 b3 b2 |
% bar 21
bb2:4 bb3 b3 d3 |
% bar 22 (p19 s4)
g3:4 g2:2~ g2:8 r:8 |
% bar 23 (ff, Anches Ped.)
c3:4~ c3:8. d3:16 eb3:4~ eb3:8. d3:16 |
% bar 24 (p20 s1)
c3:2. r:4 |
% bar 25
c3:4~ c3:8. d3:16 eb3:4~ eb3:8. f3:16 |
% bar 26
gb3:2. r:4 |
% bar 27 (p20 s2)
f3:4~ f3:8. eb3:16 f3:4~ f3:8 r:8 |
% bar 28
gb3:4~ gb3:8. f3:16 gb3:4~ gb3:8 r:8 |
% bar 29 (portato half notes)
f3:2 f#3:2 |
% bar 30 (p20 s3)
g3:2.~ g3:8 r:8 |
% bar 31 (octaves)
<c2 c3>:4~ <c2 c3>:8. <d2 d3>:16 <eb2 eb3>:4~ <eb2 eb3>:8. <d2 d3>:16 |
% bar 32
<c2 c3>:2. r:4 |
% bar 33 (p20 s4)
<c2 c3>:4~ <c2 c3>:8. <d2 d3>:16 <eb2 eb3>:4~ <eb2 eb3>:8. <f2 f3>:16 |
% bar 34
<gb2 gb3>:2. r:4 |
% bar 35
<f2 f3>:4~ <f2 f3>:8. <eb2 eb3>:16 <f2 f3>:4~ <f2 f3>:8 r:8 |
% bar 36 (p21 s1)
<gb2 gb3>:4~ <gb2 gb3>:8. <f2 f3>:16 <gb2 gb3>:4~ <gb2 gb3>:8 r:8 |
% bar 37
<g2 g3>:4 <ab2 ab3>:2 <g2 g3>:4 |
% bar 38
<c3 c4>:1~ |
% bar 39 (p21 s2)
<c3 c4>:1~ |
% bar 40
<c3 c4>:8 r:8 r:4 r:2 |
% bar 41
r:4 c3 b2 c3~ |
% bar 42 (p21 s3)
<c2 c3>:1 |
% bar 43
r:4 c3 b2 c3~ |
% bar 44
<c2 c3>:1 |
% bar 45 (p21 s4)
r:4 b2 c3:2 |
% bar 46
r:4 b2 c3:2 |
% bar 47
r:4 d3 eb3 eb2 |
% bar 48 (p22 s1)
ab2:4 c2 eb2 d2 |
% bar 49 (fff)
<c2 c3>:4~ <c2 c3>:8. <d2 d3>:16 <eb2 eb3>:4~ <eb2 eb3>:8. <f2 f3>:16 |
% bar 50 (p22 s2)
<gb2 gb3>:2. r:4 |
% bar 51
<c2 c3>:4~ <c2 c3>:8. <d2 d3>:16 <eb2 eb3>:4~ <eb2 eb3>:8. <f2 f3>:16 |
% bar 52 (p22 s3)
<f#2 f#3>:2 <g2 g3>:2 |
% bar 53
<c3 c4>:4 <ab2 ab3> <g2 g3> <f#2 f#3> |
% bar 54 (p22 s4)
<g2 g3>:4 <f2 f3> <eb2 eb3> <d2 d3> |
% bar 55 (Allargando)
<c2 c3>:4 r:4 <f2 f3>:2 |
% bar 56
<e2 e3>:2 <d2 d3>:2 |
% bar 57 (final chord, fermata)
<c2 c3>:1 |
`,
  },
  holds: [], // the final fermata (bar 57) is the last chord: no hold needed
  rit: [
    { bar: 55, beat: 2, factor: 0.6 }, // Allargando (printed under bar 55, from the rest) to the end
  ],
  registration: [
    // In force at the end of p. 17 (registration of p. 13, reeds still prepared: Récit fonds et
    // anches 8, 4; Positif fonds 8, 4; G.O. fonds 8, 4; Pédale fonds 32, 16, 8, 4 with tirasses),
    // in the P.R. setting the first half ends with: light great fonds (Flûte 8, Prestant 4) for
    // the Positif, swell coupled, box at 0.4. The tutti piston only sets the couplers; the stop
    // list then replaces its stops.
    { bar: 1, type: 'preset', preset: 'tutti' },
    {
      bar: 1,
      type: 'stops',
      stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'great_flute8', 'great_prestant4',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 1, type: 'swell', value: 0.4 }, // P.R. / CH. SW.
    {
      bar: 7, // mf G.P.R.: the G.O. fonds (Montre 8) join, as at G.P.R. in the first half
      type: 'stops',
      stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'great_principal8', 'great_flute8', 'great_prestant4',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 7, type: 'swell', value: 0.62 },
    { bar: 14, type: 'swell', value: 0.65 }, // cresc.
    { bar: 14, beat: 3, type: 'swell', value: 0.68 },
    { bar: 15, type: 'swell', value: 0.72 }, // Anches Pos.: no Positif division, so the box opens a step
    { bar: 15, beat: 3, type: 'swell', value: 0.75 },
    { bar: 16, type: 'swell', value: 0.78 }, // cresc.
    { bar: 16, beat: 3, type: 'swell', value: 0.8 },
    { bar: 17, type: 'swell', value: 0.83 },
    { bar: 17, beat: 3, type: 'swell', value: 0.85 },
    { bar: 18, type: 'swell', value: 0.88 }, // cresc.
    { bar: 18, beat: 3, type: 'swell', value: 0.9 },
    {
      bar: 19, // Anches G. / GR. Reeds add (only the Trompette 8 of the G.O. reeds exists here)
      type: 'stops',
      stops: [
        'great_principal8', 'great_flute8', 'great_prestant4', 'great_trompette8',
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 22, type: 'swell', value: 0.93 }, // cresc.
    { bar: 22, beat: 2, type: 'swell', value: 0.96 },
    { bar: 22, beat: 3, type: 'swell', value: 0.98 },
    { bar: 22, beat: 4, type: 'swell', value: 1 },
    {
      bar: 23, // ff, Anches Ped. / PED. Reeds
      type: 'stops',
      stops: [
        'great_principal8', 'great_flute8', 'great_prestant4', 'great_trompette8',
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
        'pedal_bombarde16',
      ],
    },
    // bar 40 "sempre ff": no change
    { bar: 49, type: 'preset', preset: 'tutti' }, // fff: full organ (adds 16', 2', Plein-Jeu), box open
  ],
  notes: [
    'Bars: 57 (bar 1 = first bar of p. 18). p18: s1 bars 1-3, s2 4-6, s3 7-9, s4 10-12; p19: s1 13-15, s2 16-18, s3 19-21, s4 22-23; p20: s1 24-26, s2 27-29, s3 30-32, s4 33-35; p21: s1 36-38, s2 39-41, s3 42-44, s4 45-47; p22: s1 48-49, s2 50-51, s3 52-53, s4 54-57.',
    'Manuals: P.R. / CH. SW. (printed in the last system of p. 17) stays in force at bar 1. To match the first half (which maps P.R. at its bar 53 to the great with light great stops and the swell coupled), bars 1-6 are on the great with Flûte 8 + Prestant 4; "mf G.P.R." at bar 7 stays on the great and adds the Montre 8. No other manual change is printed on pp. 18-22.',
    'Shared note heads (an upper-voice quarter or half sitting on the first note of a figuration group) are written once, with a spacer in the other voice: bars 12, 19-20, 31-39, 50 and 52.',
    'p18 bar 2: extra stems in the LH read as part of the chord figure; bar 4: LH read as G#3; bar 5: the hand alternation is written with rests; bar 10: a dot near the pedal note taken as a speck.',
    'p19 bar 17: RH double sharp written fx4; the beat-3 half note is D#5 (sharp on the D line, completing the chromatic line E5-D#5 to the D5 of bar 18); bar 18: LH chord read F#3 A3 D4 F#4 (the accidental before the top note is badly printed, read as a sharp); bar 22: LH beat-2 chord read Ab4 C5 F5; bar 23: pedal C3 and Eb3 tied over the beat as in the theme.',
    'p20 bars 26 and 28 (and p21 bar 36): Gb in the pedal against G in the manuals, as printed (the proof flags these clashes); bar 29: pedal half notes F3 and F#3 with portato marks; bar 30: natural on the LH B3; bar 32: a dot left of the LH sharp taken as a speck.',
    'p21 bar 37: the RH upper voice starts on beat 2; bar 39: a dot in the RH taken as a speck; bar 43: RH whole note C6 (second ledger line); bars 45-46: the pedal B2-C3 arc read as a slur, not a tie; bar 47: the arc from the RH Ab5 into the p22 chord read as a tie (Ab5 held, C6 added in bar 48).',
    'p22 bars 49-54: the manual figuration has 24 notes a bar against the 4/4 pedal, beamed in sixes: read as 16th-note sextuplets (no "6" is printed) and written :16t. The beams cross the staves; upper-staff notes are given to the RH, lower-staff notes to the LH. Confirmed against Ziegler\'s piano arrangement of the Toccata (Durand 1908, plate D. & F. 7193, scan in the Internet Archive item imslp-gothique-op25-bollmann-lon, p. 8): it prints "6" over the same groups, and its pitches for bars 49-54, including the shared D6 heads of bars 50 and 52, agree with this reading.',
    'p22: the arcs on the RH top Eb6 (bars 49-50, 51-52 and 53-54-55) join identical pitches and are read as ties; in bars 50 and 52 the D6 half note shares its head with the first sextuplet note of beat 3.',
    'p22 bar 50: Gb2/Gb3 pedal under Ab-C-Eb then Ab-C-D (augmented-sixth harmony, Gb spelled as printed); bar 52: F#2/F#3 pedal, then G; bar 53: pedal C, Ab, G, F# in octaves.',
    'p22 bar 56: the pedal E natural (E2/E3) sounds under the F minor chord of the manuals, with the LH E4 natural next to F4: an E-F clash, kept as printed (flagged by the proof). Second chord: natural read on B5 (and B4 in the LH), the displaced head is Ab5: D F Ab B (diminished seventh over D).',
    'p22 bar 57: final C major chord (E natural in both hands) with fermatas; no hold added. Allargando (bar 55) is a rit to 0.6 of the speed from bar 55 beat 2 to the end; no other tempo change is printed.',
    'Pedal notes above G3 are folded down an octave by the player (11 notes: Bb3/B3 in bars 12 and 19-21, Ab3 in bars 37 and 53, C4 in bars 38-40 and 53); octave doublings there become unisons.',
    'Registration: starts from the p. 13 registration (reeds prepared), then follows the printed entries: Anches Pos. bar 15 (no Positif division: shown as a swell-box step, since the Récit reed is already drawn), Anches G. bar 19 (Trompette 8 is the only great reed), Anches Ped. with ff bar 23 (Bombarde 16), full organ at fff bar 49. Crescendos (bars 14, 16, 18, 22) open the box in steps. No dynamic is printed at the start of p. 18; bar 1 continues the P.R. state that ends the first half (box 0.4), and mf G.P.R. at bar 7 uses the first half\'s G.P.R. level (Montre 8 added, box 0.62).',
  ],
};
