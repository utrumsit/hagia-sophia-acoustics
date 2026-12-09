// Charles-Marie Widor, Symphonie pour orgue No. 5 in F minor, Op. 42 No. 1: V. Toccata, first half.
// Transcribed from J. Hamelle, Paris (1920, "nouvelle édition revue, corrigée et entièrement modifiée
// par l'auteur"), Sibley Music Library scan, pp. 43-47 of the scan set (w43-w47).
// The second half (w48-w52) is a separate file.
export default {
  title: 'Toccata (Symphony No. 5), pages 1-5',
  meter: [
    { bar: 1, sig: '4/2' },
    // bar 35 is split by the page turn: its first half (end of w47) is here, its second half
    // (top of w48) is bar 1 of the second-half file, which is marked 2/2 for the same reason.
    { bar: 35, sig: '2/2' },
  ],
  tempo: [{ bar: 1, bpm: 118, unit: '4' }],
  manuals: [
    { bar: 1, rh: 'great', lh: 'great', ped: 'pedal' },
    // bar 33: "R. pp" (Récit), both hands
    { bar: 33, rh: 'swell', lh: 'swell' },
  ],
  parts: {
    rh: `
% bar 1 (w43 s1; fff)
f6:16 e6 f6 c6 a5 f5 a5 c6 e6 d6 e6 c6 a5 f5 a5 c6 d6 c6 d6 c6 a5 f5 a5 c6 e6 d6 e6 c6 a5 f5 a5 c6 |
% bar 2 (w43 s1-s2)
f6:16 e6 f6 c6 a5 f5 a5 c6 e6 d6 e6 c6 a5 f5 a5 c6 d6 c6 d6 c6 a5 f5 a5 c6 e6 b5 e6 b5 g5 f5 g5 b5 |
% bar 3 (w43 s2)
c6:16 b5 c6 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 c5 e5 g5 a5 g5 a5 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 c5 e5 g5 |
% bar 4 (w43 s3)
c6:16 b5 c6 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 c5 e5 g5 a5 g5 a5 g5 e5 c5 e5 g5 b5 f#5 b5 f#5 d5 c5 d5 f#5 |
% bar 5 (w43 s3-s4)
g5:16 f#5 g5 d5 b4 g4 b4 d5 a5 g#5 a5 e5 c#5 a4 c#5 e5 a5 f5 a5 f5 d5 a4 d5 f5 a5 g#5 a5 e5 c#5 a4 c#5 e5 |
% bar 6 (w43 s4)
a5:16 f5 a5 f5 d5 a4 d5 f5 b5 a#5 b5 f#5 d#5 b4 d#5 f#5 b5 g5 b5 g5 e5 b4 e5 g5 b5 a#5 b5 f#5 d#5 b4 d#5 f#5 |
% bar 7 (w44 s1)
b5:16 g5 b5 g5 e5 b4 e5 g5 c6 b5 c6 g5 e5 c5 e5 g5 c6 f5 c6 f5 d5 c5 d5 f5 c6 a5 c6 a5 f5 c5 f5 a5 |
% bar 8 (w44 s1-s2)
c6:16 g5 c6 g5 e5 c5 e5 g5 c#6 bb5 c#6 bb5 g5 c#5 g5 bb5 d6 c#6 d6 bb5 g5 d5 g5 bb5 e6 d#6 e6 c6 bb5 g5 bb5 e6 |
% bar 9 (w44 s2; pedal enters ff)
f6:16 e6 f6 c6 a5 f5 a5 c6 e6 d6 e6 c6 a5 f5 a5 c6 d6 c6 d6 c6 a5 f5 a5 c6 e6 d6 e6 c6 a5 f5 a5 c6 |
% bar 10 (w44 s3)
f6:16 e6 f6 c6 a5 f5 a5 c6 e6 d6 e6 c6 a5 f5 a5 c6 d6 c6 d6 c6 a5 f5 a5 c6 e6 b5 e6 b5 g5 f5 g5 b5 |
% bar 11 (w44 s3-s4)
c6:16 b5 c6 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 c5 e5 g5 a5 g5 a5 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 c5 e5 g5 |
% bar 12 (w44 s4)
c6:16 b5 c6 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 c5 e5 g5 a5 g5 a5 g5 e5 c5 e5 g5 b5 f#5 b5 f#5 d5 c5 d5 f#5 |
% bar 13 (w44 s5; F#5 and B4 natural carried from g1 through the bar)
g5:16 f#5 g5 d5 b4 g4 b4 d5 g5 f#5 g5 e5 c5 g4 c5 e5 g5 f#5 g5 d5 b4 g4 b4 d5 a5 g#5 a5 e5 c#5 a4 c#5 e5 |
% bar 14 (w45 s1)
a5:16 g#5 a5 e5 c#5 a4 c#5 e5 a5 g#5 a5 e5 c#5 a4 c#5 e5 b5 f5 b5 f5 d5 b4 d5 f5 c#6 a5 c#6 a5 g5 c#5 g5 a5 |
% bar 15 (w45 s1-s2)
d6:16 c#6 d6 a5 f5 d5 f5 a5 d6 c#6 d6 a5 f5 d5 f5 a5 b5 a5 b5 a5 f5 d5 f5 a5 c6 b5 c6 a5 f5 d5 f5 a5 |
% bar 16 (w45 s2)
b5:16 a#5 b5 f#5 d#5 b4 d#5 f#5 b5 a#5 b5 f#5 d#5 b4 d#5 f#5 c#6 g5 c#6 g5 e5 c#5 e5 g5 d#6 b5 d#6 b5 a5 d#5 a5 b5 |
% bar 17 (w45 s3; D#6 and B5 natural carried from g1; natural on D6 in g4)
e6:16 d#6 e6 b5 g5 e5 g5 b5 e6 d#6 e6 b5 g5 e5 g5 b5 c6 b5 c6 b5 g5 e5 g5 b5 d6 b5 d6 b5 g5 e5 g5 b5 |
% bar 18 (w45 s3-s4)
c6:16 b5 c6 g5 e5 c5 e5 g5 c6 b5 c6 g5 e5 c5 e5 g5 d6 c#6 d6 a5 f5 d5 f5 a5 e6 d#6 e6 c6 bb5 g5 bb5 e6 |
% bar 19 (w45 s4)
f6:16 e6 f6 d6 a5 f5 a5 d6 e6 d#6 e6 c#6 bb5 g5 bb5 c#6 d6 c#6 d6 a5 f5 d5 f5 a5 c6 a5 c6 a5 e5 c5 e5 a5 |
% bar 20 (w45 s5)
bb5:16 a5 bb5 a5 f5 bb4 f5 a5 bb5 g5 bb5 g5 e5 bb4 e5 g5 a5 g5 a5 g5 e5 a4 e5 g5 a5 f5 a5 f5 d5 a4 d5 f5 |
% bar 21 (w46 s1; hands exchange: RH chords, LH sixteenths)
<d5 f#5 a5>:8 <d5 f#5 a5> r <d5 f#5 a5>:16 <d5 f#5 a5> <d5 g5 bb5 d6>:8 <d5 g5 bb5 d6> r <d5 g5 bb5 d6>
<bb4 f5 g5> <bb4 f5 g5> r <bb4 f5 g5> <bb4 e5 g5> <bb4 e5 g5> r <bb4 e5 g5> |
% bar 22 (w46 s1-s2; decrescendo hairpin under g1)
f5:16 e5 f5 c5 a4 f4 a4 c5 e5 d5 e5 c5 a4 f4 a4 c5 d5 c5 d5 c5 a4 f4 a4 c5 e5 c5 e5 c5 a4 f4 a4 c5 |
% bar 23 (w46 s2; crescendo hairpin over g3)
<a4 c5 f5>:8 <a4 c5 f5> r <a4 c5 f5>:16 <a4 c5 f5> <a4 c5 e5>:8 <a4 c5 e5> r <a4 c5 e5>
<a4 c5 d5> <a4 c5 d5> r <a4 c5 d5> <b4 d5 a5> <b4 d5 a5> r <b4 d5 b5> |
% bar 24 (w46 s3; decrescendo hairpin under g1)
e5:16 d#5 e5 b4 g#4 e4 g#4 b4 d#5 c#5 d#5 b4 g#4 e4 g#4 b4 c#5 b4 c#5 b4 g#4 e4 g#4 b4 d#5 b4 d#5 b4 g#4 e4 g#4 b4 |
% bar 25 (w46 s3-s4; RH chords again)
<g#4 b4 e5>:8 <g#4 b4 e5> r <g#4 b4 e5>:16 <g#4 b4 e5> <g#4 b4 d#5>:8 <g#4 b4 d#5> r <g#4 b4 d#5>
<g#4 b4 c#5> <g#4 b4 c#5> r <g#4 b4 c#5> <a#4 c#5 g#5> <a#4 c#5 g#5> r <a#4 c#5 a#5> |
% bar 26 (w46 s4)
eb5:16 d5 eb5 bb4 g4 eb4 g4 bb4 d5 bb4 d5 bb4 g4 eb4 g4 bb4 c#5 bb4 c#5 bb4 g4 eb4 g4 bb4 g5 f#5 g5 c#5 bb4 g4 bb4 c#5 |
% bar 27 (w46 s5; f5 in g2 is f#5 by the sharp in g1)
g5:16 f#5 g5 d5 b4 g4 b4 d5 f#5 d5 f#5 d5 b4 g4 b4 d5 e#5 d5 e#5 d5 b4 g4 b4 d5 b5 a#5 b5 e#5 d5 b4 d5 e#5 |
% bar 28 (w47 s1; a#5 from g1 holds through g2, natural a5 printed in g3)
b5:16 a#5 b5 f#5 d#5 b4 d#5 f#5 a#5 f#5 a#5 f#5 d#5 b4 d#5 f#5 a5 f#5 a5 f#5 d#5 b4 d#5 f#5 d#6 a5 d#6 a5 f#5 d#5 f#5 a5 |
% bar 29 (w47 s1-s2; sf in the pedal)
d6:16 c#6 d6 bb5 f5 d5 f5 bb5 eb6 a5 eb6 a5 gb5 eb5 gb5 a5 d6 c#6 d6 bb5 f5 d5 f5 bb5 eb6 a5 eb6 a5 gb5 eb5 gb5 a5 |
% bar 30 (w47 s2; c#6 from g1 holds through the bar)
d6 c#6 d6 bb5 f5 d5 f5 bb5 d6 c#6 d6 bb5 f5 d5 f5 bb5 d6 c#6 d6 bb5 f5 d5 f5 bb5 d6 c#6 d6 bb5 f5 d5 f5 bb5 |
% bar 31 (w47 s3; mf)
d6:16 c#6 d6 a5 f5 d5 f5 a5 d6 c#6 d6 a5 f5 d5 f5 a5 d6 c#6 d6 a5 f5 d5 f5 a5 d6 c#6 d6 a5 f5 d5 f5 a5 |
% bar 32 (w47 s3-s4; p; decrescendo hairpin under g4)
d6 c#6 d6 g#5 f5 d5 f5 g#5 d6 c#6 d6 g#5 f5 d5 f5 g#5 d6 c#6 d6 g#5 f5 d5 f5 g#5 d6 c#6 d6 g#5 f5 d5 f5 g#5 |
% bar 33 (w47 s4; double bar, key of D major; R. pp)
<f#5 a5 d6>:8 <f#5 a5 d6> r <f#5 a5 d6>:16 <f#5 a5 d6> <d5 f#5 a5 c#6>:8 <d5 f#5 a5 c#6> r <d5 f#5 a5 c#6>
<d5 f#5 a5 b5> <d5 f#5 a5 b5> r <d5 f#5 a5 b5> <d5 f#5 a5 c#6> <d5 f#5 a5 c#6> r <d5 f#5 a5 c#6> |
% bar 34 (w47 s5)
<f#5 a5 d6>:8 <f#5 a5 d6> r <f#5 a5 d6>:16 <f#5 a5 d6> <d5 f#5 a5 c#6>:8 <d5 f#5 a5 c#6> r <d5 f#5 a5 c#6>
<d5 f#5 a5 b5> <d5 f#5 a5 b5> r <d5 f#5 a5 b5> <d5 e5 g#5 c#6> <d5 e5 g#5 c#6> r <d5 e5 g#5 c#6> |
% bar 35, first half only (w47 s5 g1-2; 2/2). Its g3-4 are on w48 and open the second-half file.
a5:16 g#5 a5 e5 c#5 a4 c#5 e5 g#5 f#5 g#5 e5 c#5 a4 c#5 e5 |
`,
    lh: `
% bar 1 (w43 s1)
<f4 a4 c5 f5>:8 <f4 a4 c5 f5> r <f4 a4 c5>:16 <f4 a4 c5> <f4 a4 c5 e5>:8 <f4 a4 c5 e5> r <f4 a4 c5 e5>
<f4 a4 c5 d5> <f4 a4 c5 d5> r <f4 a4 c5 d5> <f4 a4 c5 e5> <f4 a4 c5 e5> r <f4 a4 c5 e5> |
% bar 2 (w43 s1-s2)
<f4 a4 c5 f5>:8 <f4 a4 c5 f5> r <f4 a4 c5>:16 <f4 a4 c5> <f4 a4 c5 e5>:8 <f4 a4 c5 e5> r <f4 a4 c5 e5>
<f4 a4 c5 d5> <f4 a4 c5 d5> r <f4 a4 c5 d5> <g4 b4 e5> <g4 b4 e5> r <g4 b4 e5> |
% bar 3 (w43 s2)
<c4 e4 g4 c5>:8 <c4 e4 g4 c5> r <c4 e4 g4>:16 <c4 e4 g4> <c4 e4 g4 b4>:8 <c4 e4 g4 b4> r <c4 e4 g4 b4>
<c4 e4 g4 a4> <c4 e4 g4 a4> r <c4 e4 g4 a4> <c4 e4 g4 b4> <c4 e4 g4 b4> r <c4 e4 g4 b4> |
% bar 4 (w43 s3)
<c4 e4 g4 c5>:8 <c4 e4 g4 c5> r <c4 e4 g4>:16 <c4 e4 g4> <c4 e4 g4 b4>:8 <c4 e4 g4 b4> r <c4 e4 g4 b4>
<c4 e4 g4 a4> <c4 e4 g4 a4> r <c4 e4 g4 a4> <d4 f#4 b4> <d4 f#4 b4> r <d4 f#4 b4> |
% bar 5 (w43 s3-s4)
<g3 b3 d4 g4>:8 <g3 b3 d4 g4> r <b3 d4>:16 <b3 d4> <c#4 e4 g4>:8 <c#4 e4 g4> r <c#4 e4 g4>
<d4 f4 g4> <d4 f4 g4> r <d4 f4 g4> <c#4 e4 g4> <c#4 e4 g4> r <c#4 e4 g4> |
% bar 6 (w43 s4)
<g3 d4 f4>:8 <g3 d4 f4> r <d4 f4>:16 <d4 f4> <d#4 f#4 a#4>:8 <d#4 f#4 a#4> r <d#4 f#4 a#4>
<e4 g4 a#4> <e4 g4 a#4> r <e4 g4 a#4> <d#4 f#4 a#4> <d#4 f#4 a#4> r <d#4 f#4 a#4> |
% bar 7 (w44 s1)
<g3 e4 g4>:8 <g3 e4 g4> r <e4 g4>:16 <e4 g4> <e4 g4 bb4>:8 <e4 g4 bb4> r <e4 g4 bb4>
<d4 f4 bb4> <d4 f4 bb4> r <d4 f4 bb4> <f4 a4 bb4> <f4 a4 bb4> r <f4 a4 bb4> |
% bar 8 (w44 s1-s2)
<e4 g4 bb4>:8 <e4 g4 bb4> r <e4 g4 bb4> <eb4 g4 bb4 c#5> <eb4 g4 bb4 c#5> r <eb4 g4 bb4 c#5>
<d4 g4 bb4 d5> <d4 g4 bb4 d5> r <d4 g4 bb4 d5> <c4 g4 bb4 e5> <c4 g4 bb4 e5> r <c4 g4 bb4 e5> |
% bar 9 (w44 s2)
<f4 a4 c5 f5>:8 <f4 a4 c5 f5> r <f4 a4 c5>:16 <f4 a4 c5> <f4 a4 c5 e5>:8 <f4 a4 c5 e5> r <f4 a4 c5 e5>
<f4 a4 c5 d5> <f4 a4 c5 d5> r <f4 a4 c5 d5> <f4 a4 c5 e5> <f4 a4 c5 e5> r <f4 a4 c5 e5> |
% bar 10 (w44 s3)
<f4 a4 c5 f5>:8 <f4 a4 c5 f5> r <f4 a4 c5>:16 <f4 a4 c5> <f4 a4 c5 e5>:8 <f4 a4 c5 e5> r <f4 a4 c5 e5>
<f4 a4 c5 d5> <f4 a4 c5 d5> r <f4 a4 c5 d5> <g4 b4 e5> <g4 b4 e5> r <g4 b4 e5> |
% bar 11 (w44 s3-s4)
<c4 e4 g4 c5>:8 <c4 e4 g4 c5> r <c4 e4 g4>:16 <c4 e4 g4> <c4 e4 g4 b4>:8 <c4 e4 g4 b4> r <c4 e4 g4 b4>
<c4 e4 g4 a4> <c4 e4 g4 a4> r <c4 e4 g4 a4> <c4 e4 g4 b4> <c4 e4 g4 b4> r <c4 e4 g4 b4> |
% bar 12 (w44 s4)
<c4 e4 g4 c5>:8 <c4 e4 g4 c5> r <c4 e4 g4>:16 <c4 e4 g4> <c4 e4 g4 b4>:8 <c4 e4 g4 b4> r <c4 e4 g4 b4>
<c4 e4 g4 a4> <c4 e4 g4 a4> r <c4 e4 g4 a4> <d4 f#4 b4> <d4 f#4 b4> r <d4 f#4 b4> |
% bar 13 (w44 s5)
<g3 b3 d4 g4>:8 <g3 b3 d4 g4> r <b3 d4>:16 <b3 d4> <c4 e4 g4>:8 <c4 e4 g4> r <c4 e4 g4>
<b3 d4 g4> <b3 d4 g4> r <b3 d4 g4> <c#4 e4 g4> <c#4 e4 g4> r <c#4 e4 g4> |
% bar 14 (w45 s1)
<c#4 e4 a4>:8 <c#4 e4 a4> r <c#4 e4 a4> <c#4 e4 a4> <c#4 e4 a4> r <c#4 e4 a4>
<d4 f4 a4> <d4 f4 a4> r <d4 f4 a4> <e4 g4 a4> <e4 g4 a4> r <e4 g4 a4> |
% bar 15 (w45 s1-s2)
<f4 a4>:8 <f4 a4> r <d4 f4>:16 <d4 f4> <f4 a4>:8 <f4 a4> r <f4 a4>
<d4 f4 b4> <d4 f4 b4> r <d4 f4 b4> <d4 f4 c5> <d4 f4 c5> r <d4 f4 c5> |
% bar 16 (w45 s2)
<d#4 f#4 b4>:8 <d#4 f#4 b4> r <d#4 f#4 b4> <d#4 f#4 b4> <d#4 f#4 b4> r <d#4 f#4 b4>
<e4 g4 b4> <e4 g4 b4> r <e4 g4 b4> <f#4 a4 b4> <f#4 a4 b4> r <f#4 a4 b4> |
% bar 17 (w45 s3)
<g4 b4>:8 <g4 b4> r <e4 g4>:16 <e4 g4> <g4 b4>:8 <g4 b4> r <e4 g4 b4>
<e4 g4 c5> <e4 g4 c5> r <e4 g4 c5> <e4 g4 d5> <e4 g4 d5> r <e4 g4 d5> |
% bar 18 (w45 s3-s4; the eighth after each rest is printed with fewer notes)
<e4 g4 c5>:8 <e4 g4 c5> r <e4 g4> <e4 g4 c5> <e4 g4 c5> r <e4 g4>
<f4 a4 c5 d5> <f4 a4 c5 d5> r <f4 a4 c5> <g4 bb4 c5 e5> <g4 bb4 c5 e5> r <g4 bb4 c5 e5> |
% bar 19 (w45 s4)
<f4 a4 d5 f5>:8 <f4 a4 d5 f5> r <f4 a4 d5>:16 <f4 a4 d5> <g4 bb4 c#5 e5>:8 <g4 bb4 c#5 e5> r <g4 bb4 c#5 e5>
<f4 a4 d5> <f4 a4 d5> r <f4 a4 d5> <e4 a4 c5> <e4 a4 c5> r <e4 a4 c5> |
% bar 20 (w45 s5)
<d4 a4 bb4>:8 <d4 a4 bb4> r <d4 a4 bb4> <e4 g4 bb4> <e4 g4 bb4> r <e4 g4 bb4>
<c#4 g4 a4> <c#4 g4 a4> r <c#4 g4 a4> <d4 f4 a4> <d4 f4 a4> r <d4 f4 a4> |
% bar 21 (w46 s1; treble clef)
a4:16 f#4 a4 f#4 d4 bb3 d4 f#4 bb4 g4 bb4 g4 d4 bb3 d4 g4 g4 f4 g4 f4 d4 c4 d4 f4 g4 e4 g4 e4 d4 c4 d4 e4 |
% bar 22 (w46 s1-s2; bass clef from the end of the bar)
<a3 c4 f4>:8 <a3 c4 f4> r <a3 c4 f4>:16 <a3 c4 f4> <a3 c4 e4>:8 <a3 c4 e4> r <a3 c4 e4>
<a3 c4 d4> <a3 c4 d4> r <a3 c4 d4> <a3 c4 e4> <a3 c4 e4> r <a3 c4 e4> |
% bar 23 (w46 s2; bass clef)
f4:16 e4 f4 c4 a3 f3 a3 c4 e4 d4 e4 c4 a3 f3 a3 c4 d4 c4 d4 c4 a3 f3 a3 c4 d4 b3 d4 b3 a3 f3 a3 b3 |
% bar 24 (w46 s3; bass clef; crescendo hairpin under g1)
<g#3 b3 e4>:8 <g#3 b3 e4> r <g#3 b3 e4> <g#3 b3 d#4> <g#3 b3 d#4> r <g#3 b3 d#4>
<g#3 b3 c#4> <g#3 b3 c#4> r <g#3 b3 c#4> <g#3 b3 d#4> <g#3 b3 d#4> r <g#3 b3 d#4> |
% bar 25 (w46 s3-s4; bass clef)
e4:16 d#4 e4 b3 g#3 e3 g#3 b3 d#4 c#4 d#4 b3 g#3 e3 g#3 b3 c#4 b3 c#4 b3 g#3 e3 g#3 b3 c#4 a#3 c#4 a#3 g#3 e3 g#3 a#3 |
% bar 26 (w46 s4; bass clef, treble clef from g4; the g1 sixteenths have no eb4)
<g3 bb3 eb4>:8 <g3 bb3 eb4> r <g3 bb3>:16 <g3 bb3> <g3 bb3 d4>:8 <g3 bb3 d4> r <g3 bb3 d4>
<g3 bb3 c#4> <g3 bb3 c#4> r <g3 bb3 c#4> <bb3 c#4 g4> <bb3 c#4 g4> r <bb3 c#4 g4> |
% bar 27 (w46 s5; treble clef; the g1 sixteenths have no g4)
<b3 d4 g4>:8 <b3 d4 g4> r <b3 d4>:16 <b3 d4> <b3 d4 f#4>:8 <b3 d4 f#4> r <b3 d4 f#4>
<b3 d4 e#4> <b3 d4 e#4> r <b3 d4 e#4> <d4 e#4 b4> <d4 e#4 b4> r <d4 e#4 b4> |
% bar 28 (w47 s1; treble clef; the g1 sixteenths have no b4)
<d#4 f#4 b4>:8 <d#4 f#4 b4> r <d#4 f#4>:16 <d#4 f#4> <d#4 f#4 a#4>:8 <d#4 f#4 a#4> r <d#4 f#4 a#4>
<d#4 f#4 a4> <d#4 f#4 a4> r <d#4 f#4 a4> <f#4 a4 d#5> <f#4 a4 d#5> r <f#4 a4 d#5> |
% bar 29 (w47 s1-s2; the g2 last eighth has no eb5, the g4 last eighth has it)
<f4 bb4 d5>:8 <f4 bb4 d5> r <d4 f4 bb4>:16 <d4 f4 bb4> <gb4 a4 eb5>:8 <gb4 a4 eb5> r <gb4 a4>
<f4 bb4 d5> <f4 bb4 d5> r <d4 f4 bb4>:16 <d4 f4 bb4> <gb4 a4 eb5>:8 <gb4 a4 eb5> r <gb4 a4 eb5> |
% bar 30 (w47 s2)
<f4 bb4 d5>:8 <f4 bb4 d5> r <d4 f4 bb4>:16 <d4 f4 bb4> <f4 bb4 d5>:8 <f4 bb4 d5> r <d4 f4 bb4>
<f4 bb4 d5> <f4 bb4 d5> r <d4 f4 bb4> <f4 bb4 d5> <f4 bb4 d5> r <d4 f4 bb4> |
% bar 31 (w47 s3; treble clef)
<f4 a4 d5>:8 <f4 a4 d5> r <d4 f4 a4>:16 <d4 f4 a4> <f4 a4 d5>:8 <f4 a4 d5> r <d4 f4 a4> <f4 a4 d5> <f4 a4 d5> r <d4 f4 a4> <f4 a4 d5> <f4 a4 d5> r <d4 f4 a4> |
% bar 32 (w47 s3-s4; the eighth after each rest has no d5)
<f4 g#4 d5> <f4 g#4 d5> r <f4 g#4> <f4 g#4 d5> <f4 g#4 d5> r <f4 g#4> <f4 g#4 d5> <f4 g#4 d5> r <f4 g#4> <f4 g#4 d5> <f4 g#4 d5> r <f4 g#4> |
% bar 33 (w47 s4; treble clef)
d5:16 c#5 d5 a4 f#4 d4 f#4 a4 c#5 b4 c#5 a4 f#4 d4 f#4 a4 b4 a4 b4 a4 f#4 d4 f#4 a4 c#5 a4 c#5 a4 f#4 d4 f#4 a4 |
% bar 34 (w47 s5)
d5 c#5 d5 a4 f#4 d4 f#4 a4 c#5 b4 c#5 a4 f#4 d4 f#4 a4 b4 a4 b4 a4 f#4 d4 f#4 a4 c#5 g#4 c#5 g#4 e4 d4 e4 g#4 |
% bar 35, first half only (w47 s5 g1-2; the g1 sixteenths have no a4)
<c#4 e4 a4>:8 <c#4 e4 a4> r <c#4 e4>:16 <c#4 e4> <c#4 e4 g#4>:8 <c#4 e4 g#4> r <c#4 e4 g#4> |
`,
    ped: `
% bar 1-6 (w43): rests
r:1 r:1 | r:1 r:1 | r:1 r:1 | r:1 r:1 | r:1 r:1 | r:1 r:1 |
% bar 7-8 (w44 s1-s2): rests
r:1 r:1 | r:1 r:1 |
% bar 9 (w44 s2; ff)
f4:4. f2:8 e4:4. f2:8 d4:4. f2:8 e4:4. f2:8 |
% bar 10 (w44 s3)
f4:4. f2:8 e4:4. f2:8 d4:4. f2:8 e4:4. g2:8 |
% bar 11 (w44 s3-s4; whole note tied over the system break)
c4:1~ c4:2 r:2 |
% bar 12 (w44 s4)
c4:4. c2:8 b3:4. c2:8 a3:4. c2:8 b3:4. d2:8 |
% bar 13 (w44 s5)
g3:1. r:2 |
% bar 14 (w45 s1)
g3:4. g2:8 g3:4. g2:8 f3:4. f2:8 e3:4. e2:8 |
% bar 15 (w45 s1-s2; whole note tied over the system break)
d3:1~ d3:2 r:2 |
% bar 16 (w45 s2)
a3:4. a2:8 a3:4. a2:8 g3:4. g2:8 f#3:4. f#2:8 |
% bar 17 (w45 s3)
e3:1. r:2 |
% bar 18 (w45 s3-s4)
bb3:4. bb2:8 bb3:4. bb2:8 a3:4. a2:8 g3:4. g2:8 |
% bar 19 (w45 s4)
f3:4. f2:8 g3:4. g2:8 f3:4. f2:8 e3:4. e2:8 |
% bar 20 (w45 s5)
d3:4. d2:8 e3:4. e2:8 c#3:4. c#2:8 d3:4. d2:8 |
% bar 21 (w46 s1)
bb2:1 c3:1 |
% bar 22 (w46 s1-s2)
f2:2 r:2 r:1 |
% bar 23 (w46 s2)
r:1 r:2 f2:4 r:4 |
% bar 24 (w46 s3)
e2:4 r:4 r:2 r:1 |
% bar 25 (w46 s3-s4)
r:1 r:2 e2:4 r:4 |
% bar 26 (w46 s4; eb3 slurred, not tied, to the g2 of bar 27)
eb2:4 r:4 r:2 r:2 eb3:2 |
% bar 27 (w46 s5)
g2:2 r:2 r:2 g3:2 |
% bar 28 (w47 s1; slurred from g3, slurred on to bb3)
b2:2 r:2 r:2 b3:2 |
% bar 29 (w47 s1-s2; sf on each bb3)
bb3:2 r:4 r:8 bb2:8 bb3:2 r:4 r:8 bb2:8 |
% bar 30 (w47 s2; sf)
bb3:2 r:2 r:1 |
% bars 31-35 (w47 s3-s5; bar 35 is the 2/2 first half): whole rests
r:1 r:1 |
r:1 r:1 |
r:1 r:1 |
r:1 r:1 |
r:1 |
`,
  },
  registration: [
    // fff: full organ, all couplers, box open
    { bar: 1, type: 'preset', preset: 'tutti' },
    // bar 31 mf: G.O. fonds 8 4 with the Récit (fonds and hautbois) coupled
    { bar: 31, type: 'stops', stops: ['great_principal8', 'great_flute8', 'great_prestant4', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8'] },
    { bar: 31, type: 'swell', value: 0.7 },
    // bar 32 p: G.O. flûte 8 with the Récit fonds coupled
    { bar: 32, type: 'stops', stops: ['great_flute8', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'pedal_soubasse16'] },
    { bar: 32, type: 'swell', value: 0.45 },
    // bar 32 g4: decrescendo hairpin
    { bar: 32, beat: 4, type: 'swell', value: 0.32 },
    // bar 33 "R. pp": Récit bourdon 8 + gambe 8, box nearly closed
    { bar: 33, type: 'stops', stops: ['swell_bourdon8', 'swell_gambe8', 'pedal_soubasse16'] },
    { bar: 33, type: 'swell', value: 0.2 },
  ],
  notes: [
    "First half only: bars 1-34 and the first half of bar 35, exactly what is printed on scan pages w43-w47. Each 4/2 bar is four half-note groups of eight sixteenths, called g1-g4 below. Page/system to bar map: w43 s1 = b1 + b2 g1-2, s2 = b2 g3-4 + b3, s3 = b4 + b5 g1-2, s4 = b5 g3-4 + b6; w44 s1 = b7 + b8 g1-2, s2 = b8 g3-4 + b9, s3 = b10 + b11 g1-2, s4 = b11 g3-4 + b12, s5 = b13; w45 s1 = b14 + b15 g1-2, s2 = b15 g3-4 + b16, s3 = b17 + b18 g1-2, s4 = b18 g3-4 + b19, s5 = b20; w46 s1 = b21 + b22 g1-2, s2 = b22 g3-4 + b23, s3 = b24 + b25 g1-2, s4 = b25 g3-4 + b26, s5 = b27; w47 s1 = b28 + b29 g1-2, s2 = b29 g3-4 + b30, s3 = b31 + b32 g1-2, s4 = b32 g3-4 + b33, s5 = b34 + b35 g1-2.",
    "PAGE-TURN BAR: bar 35 crosses from w47 to w48. This file has only its first half (g1-2, the end of w47 s5) and marks bar 35 as 2/2. The second half (g3-4, the first two groups of w48 s1, before its first barline) is bar 1 of widor-toccata-b.js, which that file also marks 2/2. Concatenated, the two files give the music once with no gap or repeat; only bar 35 shows as two 2/2 bars. The two groups were read independently here too (RH f#5 e5 f#5 e5 c#5 a4 c#5 e5 | g#5 e5 g#5 e5 c#5 a4 c#5 e5, LH <c#4 e4 f#4> and <c#4 e4 g#4> eighths) and match the second-half file. No tie crosses the page turn (the pedal rests).",
    "Key signature one flat to bar 32; double bar and two sharps (D major) at bar 33. Every accidental is written out. An accidental holds for its staff and octave to the end of the bar, also across system and page breaks. Courtesy accidentals reprinted at a new system are followed.",
    "Readings that depend on held accidentals or that look unusual (all checked against zoomed crops): bar 6 g3 LH a#4 held. Bar 7 g2 RH b5 natural held. Bar 8 g2 LH eb4. Bar 13 f#5 held in g2-g3. Bar 17 g4 natural on d6. Bar 24 g2/g4 RH d#5 held from g1 (Emaj7, as bar 22 has Fmaj7; the LH prints the sharp on d#4). Bar 26 g2 is printed d5 bb4 d5 bb4 with no lower neighbour, unlike the parallel bars. Bar 27 g2 f5 is f#5 by the sharp in g1 (Gmaj7), and e#5/e#4 in g3-g4. Bar 28: the g1 accidental on a5 is a sharp (both stems pass the upper bar), so a#5 holds through g2. LH g2 has a#4. Naturals are printed on a5/a4 in g3. Bar 29 g4 (new system): flats are reprinted on eb6 and gb5 but not on eb5, which is held from g2 (the chord is the same diminished seventh as g2). Bar 30: c#6 from g1 holds through the bar. Bar 34 g4 RH chord is <d5 e5 g#5 c#6> (D5/E5 heads printed side by side).",
    "Chords on the sixteenths or on the eighth after a rest are often printed with fewer notes than the eighths around them. They are kept as printed: bar 18 (LH), bars 26, 27, 28, 29, 30, 31 and 35 (g1 LH sixteenths), bar 29 g2 (LH eighth <gb4 a4> without eb5, though g4 has eb5) and bar 32 (LH eighths <f4 g#4> without d5).",
    "Pedal slurs, not ties: eb3 (b26 g4) to g2 (b27), g3 (b27 g4) to b2 natural (b28), and b3 natural (b28 g4) to bb3 (b29). The pitches differ, so nothing is tied. Pedal notes above G3 (e.g. the f4-e4-d4 line in bars 9-12) are octave-folded by the app (22 notes).",
    "Dynamics and registration: fff tutti from bar 1. The short hairpins in bars 22-25 are not played with the box: they are under or over single staves, and in bar 24 a decrescendo under the RH comes with a crescendo under the LH. The sf on the pedal bb3 in bars 29-30 is not rendered either. Editorial registration on this two-manual organ (no Positif): bar 31 mf = G.O. principal 8, flûte 8 and prestant 4, with the Récit (bourdon, gambe, flûte 4, hautbois) coupled, box 0.7. Bar 32 p = G.O. flûte 8 with the Récit fonds coupled, box 0.45, then 0.32 at the g4 decrescendo. Bar 33 'R. {pp' is printed between the staves with a brace, so both hands go to the Récit (bourdon 8 + gambe 8, box 0.2). The second half continues pp on the Récit. No fermata, rit. or tempo change is printed in this half, so there are no holds or rit.",
    "Uncertain or editorial: the meter (4/2) and tempo (quarter = 118) are set by the brief. Bar 26 g2: an ink mark hangs from the top pedal line above the half rest; it is read as a smudge, not a note. Bar 21 g2: the RH eighth after the rest is taken as the same <d5 g5 bb5 d6> chord as the two before it. Nothing else is unreadable.",
  ],
};
