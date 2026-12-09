// Charles-Marie Widor, Symphonie pour orgue No. 5 in F minor, Op. 42 No. 1: V. Toccata, second half.
// J. Hamelle, Paris, nouvelle édition revue, corrigée et entièrement modifiée par l'auteur (1920),
// Sibley Music Library scan, Toccata pages 6-10 (printed pp. 47-51, files w48-w52).
// The first half (pp. 42-46) is a separate file; the halves are joined automatically.
export default {
  title: 'Toccata (Symphony No. 5), pages 6-10',
  meter: [
    { bar: 1, sig: '2/2' }, // the second half of a 4/2 bar that begins at the foot of p. 46
    { bar: 2, sig: '4/2' },
  ],
  tempo: [{ bar: 1, bpm: 118, unit: '4' }],
  manuals: [
    // "R. pp" (Récit, both hands) printed on p46 is still in force
    { bar: 1, rh: 'swell', lh: 'swell', ped: 'pedal' },
    // Editorial (coordinator): this organ's swell is too small for the printed ff and fff, so the
    // hands move to the great with the swell coupled at the ff of bar 14 (see notes).
    { bar: 14, rh: 'great', lh: 'great' },
    // bar 33: "G" over the RH (great); "PR" at the LH's last 8th of bar 32 (Récit kept, see notes)
    { bar: 33, rh: 'great', lh: 'swell' },
    // bar 40 beat 2: "G {" over both hands (the LH voice of bar 40 carries @great); bar 41 on
    { bar: 41, lh: 'great' },
  ],
  holds: [],
  rit: [],
  parts: {
    rh: `
% bar 1 (p47 system 1; D major, R. pp in force; half bar, continues the bar begun on p46)
f#5:16 e5 f#5 e5 c#5 a4 c#5 e5 g#5 e5 g#5 e5 c#5 a4 c#5 e5 |
% bar 2 (p47 system 1)
<c#5 e5 a5>:8 <c#5 e5 a5> r <c#5 e5 a5>:16 <c#5 e5 a5>
<a4 c#5 e5 g5>:8 <a4 c#5 e5 g5> r <a4 c#5 e5 g5>
<a4 c#5 e5 f#5> <a4 c#5 e5 f#5> r <a4 c#5 e5 f#5>
<a4 b4 d#5 g5> <a4 b4 d#5 g5> r <a4 b4 d#5 g5> |
% bar 3 (p47 system 2)
e5:16 d#5 e5 b4 g#4 e4 g#4 b4
<f#4 a#4 c#5 f#5>:8 <f#4 a#4 c#5 f#5> r <f#4 a#4 c#5 f#5>
f#5:16 d5 f#5 d5 b4 f#4 b4 d5
<f#4 a#4 c#5 f#5>:8 <f#4 a#4 c#5 f#5> r <f#4 a#4 c#5 f#5> |
% bar 4 (p47 systems 2-3)
f#5:16 d5 f#5 d5 b4 f#4 b4 d5
<g#4 b#4 d#5 g#5>:8 <g#4 b#4 d#5 g#5> r <g#4 b#4 d#5 g#5>
g#5:16 e5 g#5 e5 c#5 g#4 c#5 e5
<g#4 b#4 d#5 g#5>:8 <g#4 b#4 d#5 g#5> r <g#4 b#4 d#5 g#5> |
% bar 5 (p47 system 3; cresc. at beat 2)
g#5:16 e5 g#5 e5 c#5 g#4 c#5 e5 a5 e5 a5 e5 c#5 a4 c#5 e5
a5 d5 a5 d5 b4 a4 b4 d5 a5 f#5 a5 f#5 d5 a4 d5 f#5 |
% bar 6 (p47 system 4; decresc. hairpin on beat 4)
a5:16 e5 a5 e5 c#5 a4 c#5 e5 b5 g5 b5 g5 e5 b4 e5 g5
b#5 g5 b#5 g5 e5 b#4 e5 g5 c#6 g5 c#6 g5 e5 c#5 e5 c#5 |
% bar 7 (p47 systems 4-5; pp)
c#5:16 b4 c#5 b4 g#4 e#4 g#4 b4 d#5 b4 d#5 b4 g#4 d#4 g#4 b4
e5 c#5 e5 c#5 b4 e4 b4 c#5 e#5 c#5 e#5 c#5 b4 e#4 b4 c#5 |
% bar 8 (p47 system 5; cresc.)
f#5:16 c#5 f#5 c#5 a#4 f#4 a#4 c#5 e#5 dx5 e#5 c#5 a#4 e#4 a#4 c#5
e5 d#5 e5 c#5 a#4 e4 a#4 c#5 a#5 e5 a#5 e5 c#5 a#4 c#5 e5 |
% bar 9 (p48 system 1)
bb5:16 f5 bb5 f5 d5 bb4 d5 f5 a5 g#5 a5 f5 d5 a4 d5 f5
ab5 g5 ab5 f5 d5 ab4 d5 f5 d6 ab5 d6 ab5 f5 d5 f5 ab5 |
% bar 10 (p48 systems 1-2)
d6:16 a5 d6 a5 f#5 d5 f#5 a5 c#6 b#5 c#6 a5 f#5 c#5 f#5 a5
c6 b5 c6 a5 f#5 c5 f#5 a5 f#6 c6 f#6 c6 a5 f#5 a5 c6 |
% bar 11 (p48 system 2; mf)
e#6:16 dx6 e#6 c#6 b5 e#5 b5 c#6 f#6 c6 f#6 c6 a5 f#5 a5 c6
e#6 dx6 e#6 c#6 b5 e#5 b5 c#6 f#6 c6 f#6 c6 a5 f#5 a5 c6 |
% bar 12 (p48 system 3; cresc.)
[ e#6:16 dx6 e#6 c#6 b5 e#5 b5 c#6 ]*4 |
% bar 13 (p48 systems 3-4; key change to F major, f)
[ f6:16 e6 f6 c6 ab5 f5 ab5 c6 ]*4 |
% bar 14 (p48 system 4; ff)
[ f6:16 e6 f6 db6 cb6 f5 cb6 db6 ]*4 |
% bar 15 (p48 system 5; fff)
[ f6:16 e6 f6 db6 cb6 f5 cb6 db6 ]*4 |
% bar 16 (p48 system 5 - p49 system 1; sf, Maestoso)
f6:16 e6 f6 c6 a5 f5 a5 c6 e6 d6 e6 c6 a5 e5 a5 c6
d6 c6 d6 c6 a5 d5 a5 c6 e6 d6 e6 c6 a5 e5 a5 c6 |
% bar 17 (p49 system 1)
f6:16 e6 f6 c6 a5 f5 a5 c6 e6 d6 e6 c6 a5 e5 a5 c6
d6 c6 d6 c6 a5 d5 a5 c6 e6 b5 e6 b5 g5 f5 g5 b5 |
% bar 18 (p49 system 2)
c6:16 b5 c6 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 c5 e5 g5
a5 g5 a5 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 c5 e5 g5 |
% bar 19 (p49 systems 2-3)
c6:16 b5 c6 g5 e5 c5 e5 g5 b5 a5 b5 g5 e5 b4 e5 g5
a5 g5 a5 g5 e5 a4 e5 g5 b5 f#5 b5 f#5 d5 c5 d5 f#5 |
% bar 20 (p49 system 3)
g5:16 f#5 g5 d5 b4 g4 b4 d5 g5 f#5 g5 e5 c5 g4 c5 e5
g5 f#5 g5 d5 b4 g4 b4 d5 a5 g#5 a5 e5 c#5 a4 c#5 e5 |
% bar 21 (p49 system 4)
[ a5:16 g#5 a5 e5 c#5 a4 c#5 e5 ]*2
b5 f5 b5 f5 d5 b4 d5 f5 c#6 a5 c#6 a5 g5 c#5 g5 a5 |
% bar 22 (p49 systems 4-5)
[ d6:16 c#6 d6 a5 f5 d5 f5 a5 ]*2
b5 a5 b5 a5 f5 d5 f5 a5 c6 b5 c6 a5 f5 d5 f5 a5 |
% bar 23 (p49 system 5)
[ b5:16 a#5 b5 f#5 d#5 b4 d#5 f#5 ]*2
c#6 g5 c#6 g5 e5 c#5 e5 g5 d#6 b5 d#6 b5 a5 d#5 a5 b5 |
% bar 24 (p50 system 1; sempre staccato)
[ e6:16 d#6 e6 b5 g5 e5 g5 b5 ]*2
c6 b5 c6 b5 g5 e5 g5 b5 d6 b5 d6 b5 g5 e5 g5 b5 |
% bar 25 (p50 systems 1-2; natural printed on the B5 of beat 1, flat printed on the Bb5 of beat 4)
[ c6:16 b5 c6 g5 e5 c5 e5 g5 ]*2
d6 c#6 d6 a5 f5 d5 f5 a5 e6 d#6 e6 c6 bb5 g5 bb5 e6 |
% bar 26 (p50 system 2; beat 3 D6 read natural, no natural printed after the D#6 of beat 2)
f6:16 e6 f6 d6 a5 f5 a5 d6 e6 d#6 e6 c#6 bb5 g5 bb5 c#6
d6 c#6 d6 a5 f5 d5 f5 a5 c6 a5 c6 a5 e5 c5 e5 a5 |
% bar 27 (p50 system 3)
bb5:16 a5 bb5 a5 f5 bb4 f5 a5 bb5 g5 bb5 g5 e5 bb4 e5 g5
a5 g5 a5 g5 e5 a4 e5 g5 a5 f5 a5 f5 d5 a4 d5 f5 |
% bar 28 (p50 system 3; hands exchange: RH chords, LH 16ths; F# printed, F natural printed at beat 3)
<d5 f#5 a5>:8 <d5 f#5 a5> r <d5 f#5 a5>:16 <d5 f#5 a5>
<d5 g5 bb5 d6>:8 <d5 g5 bb5 d6> r <d5 g5 bb5 d6>
<bb4 f5 g5> <bb4 f5 g5> r <bb4 f5 g5> <bb4 e5 g5> <bb4 e5 g5> r <bb4 e5 g5> |
% bar 29 (p50 system 4; hands exchange back: RH 16ths, LH chords)
f6:16 d6 f6 d6 c6 f5 c6 d6 f6 d6 f6 d6 bb5 f5 bb5 d6
f6 c6 f6 c6 bb5 f5 bb5 c6 f6 c6 f6 c6 a5 f5 a5 c6 |
% bar 30 (p50 system 4)
d6 c6 d6 c6 f5 d5 f5 c6 d6 bb5 d6 bb5 f5 d5 f5 bb5
c6 bb5 c6 bb5 f5 c5 f5 bb5 c6 a5 c6 a5 f5 c5 f5 a5 |
% bar 31 (p50 system 5; diminuendo; same figures as bar 27)
bb5:16 a5 bb5 a5 f5 bb4 f5 a5 bb5 g5 bb5 g5 e5 bb4 e5 g5
a5 g5 a5 g5 e5 a4 e5 g5 a5 f5 a5 f5 d5 a4 d5 f5 |
% bar 32 (p50 system 5; beat 1 has D5 twice, as printed)
a5:16 f5 a5 f5 d5 d5 f5 a5 d6 bb5 d6 bb5 g5 d5 g5 bb5
g5 f5 g5 f5 c5 g4 c5 f5 g5 e5 g5 e5 bb4 g4 bb4 e5 |
% bar 33 (p51 system 1; "G"; bar 29 an octave lower)
f5:16 d5 f5 d5 c5 f4 c5 d5 f5 d5 f5 d5 bb4 f4 bb4 d5
f5 c5 f5 c5 bb4 f4 bb4 c5 f5 c5 f5 c5 a4 f4 a4 c5 |
% bar 34 (p51 system 1; bar 30 an octave lower)
d5 c5 d5 c5 f4 d4 f4 c5 d5 bb4 d5 bb4 f4 d4 f4 bb4
c5 bb4 c5 bb4 f4 c4 f4 bb4 c5 a4 c5 a4 f4 c4 f4 a4 |
% bar 35 (p51 system 2; bar 31 an octave lower, but the low notes are D4 D4 C4 A3 as printed)
bb4:16 a4 bb4 a4 f4 d4 f4 a4 bb4 g4 bb4 g4 e4 d4 e4 g4
a4 g4 a4 g4 e4 c4 e4 g4 a4 f4 a4 f4 d4 a3 d4 f4 |
% bar 36 (p51 system 2; bar 32 an octave lower, except beat 4 low notes C4 G3 C4, as printed)
a4:16 f4 a4 f4 d4 d4 f4 a4 d5 bb4 d5 bb4 g4 d4 g4 bb4
g4 f4 g4 f4 c4 g3 c4 f4 g4 e4 g4 e4 c4 g3 c4 e4 |
% bar 37 (p51 system 3; hands alternate: RH 16ths then chords)
f4:16 e4 f4 c4 a3 f3 a3 c4 <a3 d4 f4>:8 <a3 d4 f4> r:4
f4:16 e4 f4 c4 a3 f3 a3 c4 <a3 d4 f4>:8 <a3 d4 f4> r:4 |
% bar 38 (p51 system 3; G# printed in beat 2 holds through beat 3; C# printed in beat 4)
f4:16 e4 f4 c4 a3 f3 a3 c4 a4 g#4 a4 f4 d4 a3 d4 f4
a4 g#4 a4 f4 c4 a3 c4 f4 d5 c#5 d5 bb4 f4 d4 f4 bb4 |
% bar 39 (p51 system 4; cresc.; courtesy natural on the first C5)
c5:16 bb4 c5 bb4 f4 c4 f4 bb4 c5 bb4 c5 bb4 f4 c4 f4 bb4
c5 a4 c5 a4 f4 c4 f4 a4 c5 g4 c5 g4 f4 c4 f4 g4 |
% bar 40 (p51 system 4; "G {" from beat 2: the hands alternate, RH five 16ths then LH three; natural printed on B4)
c5:16 a4 c5 a4 f4 c4 f4 a4
c5 b4 c5 a4 f4 r r r f5 e5 f5 c5 a4 r r r a5 g#5 a5 f5 c5 r r r |
% bar 41 (p51 system 5; G# printed in group 1 and held in group 3; B natural printed in group 4)
a5:16 g#5 a5 f5 c5 r r r f5 e5 f5 c5 a4 r r r
a5 g#5 a5 f5 c5 r r r c6 b5 c6 a5 f5 r r r |
% bar 42 (p51 system 5; breve F6 tied on to the last bar; lower voice: whole rest, then fff chord)
f6:1~ f6:1~ // r:1 <f5 a5 c6>:1 |
% bar 43 (p51 system 5; beat 3: whole notes Bb5 and F5, and a lower voice F5 quarter (unison) slurred to a dotted half G5)
f6:1~ f6:1~ // <f5 a5 c6>:1 <f5 bb5>:1 // s:1 f5:4 g5:2. |
% bar 44 (p51 system 5; final breves with fermatas; slashed grace chord F5-A5 before the lower breve, played as a 32nd re-strike)
f6:1~ f6:1 // <f5 a5>:32 <f5 a5>:32~ <f5 a5>:16~ <f5 a5>:8~ <f5 a5>:4~ <f5 a5>:2~ <f5 a5>:1 |
`,
    lh: `
% bar 1 (p47 system 1)
<c#4 e4 f#4>:8 <c#4 e4 f#4> r <c#4 e4 f#4> <c#4 e4 g#4> <c#4 e4 g#4> r <c#4 e4 g#4> |
% bar 2 (p47 system 1)
a4:16 g#4 a4 e4 c#4 a3 c#4 e4 g4 f#4 g4 e4 c#4 a3 c#4 e4
f#4 e4 f#4 e4 c#4 a3 c#4 e4 g4 d#4 g4 d#4 b3 a3 b3 d#4 |
% bar 3 (p47 system 2)
<g#3 b3 e4>:8 <g#3 b3 e4> r <g#3 b3>
e4:16 c#4 e4 c#4 a#3 e3 a#3 c#4
<b3 d4>:8 <b3 d4> r <b3 d4>
e4:16 c#4 e4 c#4 a#3 e3 a#3 c#4 |
% bar 4 (p47 systems 2-3)
<b3 d4>:8 <b3 d4> r <b3 d4>
f#4:16 d#4 f#4 d#4 b#3 e3 b#3 d#4
<c#4 e4>:8 <c#4 e4> r <c#4 e4>
f#4:16 d#4 f#4 d#4 b#3 e3 b#3 d#4 |
% bar 5 (p47 system 3)
<c#4 e4>:8 <c#4 e4> r <c#4 e4> <c#4 e4 g4> <c#4 e4 g4> r <c#4 e4 g4>
<b3 d4 g4> <b3 d4 g4> r <b3 d4 g4> <d4 f#4 g4> <d4 f#4 g4> r <d4 f#4 g4> |
% bar 6 (p47 system 4)
<c#4 e4 g4>:8 <c#4 e4 g4> r <c#4 e4 g4> <b3 e4 g4> <b3 e4 g4> r <b3 e4 g4>
<bb3 e4 g4> <bb3 e4 g4> r <bb3 e4 g4> <a3 e4 g4> <a3 e4 g4> r <a3 e4 g4> |
% bar 7 (p47 systems 4-5; bass clef)
<g#3 b3 c#4>:8 <g#3 b3 c#4> r <g#3 b3 c#4> <f#3 b3 c#4> <f#3 b3 c#4> r <f#3 b3 c#4>
<a#3 b3 c#4> <a#3 b3 c#4> r <a#3 b3 c#4> <g#3 b3 c#4> <g#3 b3 c#4> r <g#3 b3 c#4> |
% bar 8 (p47 system 5; treble clef; lower voice: dotted whole A#3, then half C#4)
<c#4 f#4>:8 <c#4 f#4> r <c#4 f#4>:16 <c#4 f#4> <c#4 e#4>:8 <c#4 e#4> r <c#4 e#4>
<c#4 e4> <c#4 e4> r <c#4 e4> <e4 a#4> <e4 a#4> r <e4 a#4>
// a#3:1. c#4:2 |
% bar 9 (p48 system 1; lower voice dotted whole D4, then half F4)
<f4 bb4>:8 <f4 bb4> r <f4 bb4>:16 <f4 bb4> <f4 a4>:8 <f4 a4> r <f4 a4>
<f4 ab4> <f4 ab4> r <f4 ab4> <ab4 d5> <ab4 d5> r <ab4 d5>
// d4:1. f4:2 |
% bar 10 (p48 systems 1-2; lower voice F#4 whole tied to a half, then half A4)
<a4 d5>:8 <a4 d5> r <a4 d5>:16 <a4 d5> <a4 c#5>:8 <a4 c#5> r <a4 c#5>
<a4 c5> <a4 c5> r <a4 c5> <c5 f#5> <c5 f#5> r <c5 f#5>
// f#4:1~ f#4:2 a4:2 |
% bar 11 (p48 system 2; mf; lower voice halves G#4 A4 G#4 A4)
<c#5 e#5>:8 <c#5 e#5> r <b4 c#5>:16 <b4 c#5> <c5 f#5>:8 <c5 f#5> r <c5 f#5>
<c#5 e#5> <c#5 e#5> r <b4 c#5>:16 <b4 c#5> <c5 f#5>:8 <c5 f#5> r <c5 f#5>
// g#4:2 a4 g#4 a4 |
% bar 12 (p48 system 3)
<g#4 c#5 e#5>:8 <g#4 c#5 e#5> r <g#4 c#5> <g#4 c#5 e#5> <g#4 c#5 e#5> r <g#4 c#5>:16 <g#4 c#5>
<g#4 c#5 e#5>:8 <g#4 c#5 e#5> r <g#4 c#5 e#5> <g#4 c#5 e#5> <g#4 c#5 e#5> r <g#4 c#5> |
% bar 13 (p48 systems 3-4; F major)
<ab4 c5 f5>:8 <ab4 c5 f5> r <ab4 c5> <ab4 c5 f5> <ab4 c5 f5> r <ab4 c5>:16 <ab4 c5>
<ab4 c5 f5>:8 <ab4 c5 f5> r <ab4 c5> <ab4 c5 f5> <ab4 c5 f5> r <ab4 c5> |
% bar 14 (p48 system 4; ff; chord printed Ab, B natural, F)
<ab4 b4 f5>:8 <ab4 b4 f5> r <ab4 b4> <ab4 b4 f5> <ab4 b4 f5> r <ab4 b4>:16 <ab4 b4>
<ab4 b4 f5>:8 <ab4 b4 f5> r <ab4 b4> <ab4 b4 f5> <ab4 b4 f5> r <ab4 b4> |
% bar 15 (p48 system 5; fff)
<ab4 b4 f5>:8 <ab4 b4 f5> r <ab4 b4> <ab4 b4 f5> <ab4 b4 f5> r <ab4 b4>
<ab4 b4 f5> <ab4 b4 f5> r <ab4 b4> <ab4 b4 f5> <ab4 b4 f5> r <ab4 b4 f5> |
% bar 16 (p48 system 5 - p49 system 1; sf; lower voice halves F4 E4 D4 E4)
<a4 c5 f5>:8 <a4 c5 f5> r <a4 c5 f5>:16 <a4 c5 f5> <a4 c5 e5>:8 <a4 c5 e5> r <a4 c5 e5>
<a4 c5 d5> <a4 c5 d5> r <a4 c5 d5> <a4 c5 e5> <a4 c5 e5> r <a4 c5 e5>
// f4:2 e4 d4 e4 |
% bar 17 (p49 system 1; beat 4 B natural printed)
<a4 c5 f5>:8 <a4 c5 f5> r <a4 c5 f5>:16 <a4 c5 f5> <a4 c5 e5>:8 <a4 c5 e5> r <a4 c5 e5>
<a4 c5 d5> <a4 c5 d5> r <a4 c5 d5> <g4 b4 e5> <g4 b4 e5> r <g4 b4 e5>
// f4:2 e4 d4 e4 |
% bar 18 (p49 system 2; lower voice: breve C4)
<e4 g4 c5>:8 <e4 g4 c5> r <e4 g4 c5>:16 <e4 g4 c5> <e4 g4 b4>:8 <e4 g4 b4> r <e4 g4 b4>
<e4 g4 a4> <e4 g4 a4> r <e4 g4 a4> <e4 g4 b4> <e4 g4 b4> r <e4 g4 b4>
// c4:1~ c4:1 |
% bar 19 (p49 systems 2-3; beat 4 chord C4 D4 F#4 B4 as printed)
<e4 g4 c5>:8 <e4 g4 c5> r <e4 g4>:16 <e4 g4> <e4 g4 b4>:8 <e4 g4 b4> r <e4 g4 b4>
<e4 g4 a4> <e4 g4 a4> r <e4 g4 a4> <c4 d4 f#4 b4> <c4 d4 f#4 b4> r <c4 d4 f#4 b4> |
% bar 20 (p49 system 3)
<b3 d4 g4>:8 <b3 d4 g4> r <b3 d4>:16 <b3 d4> <c4 e4 g4>:8 <c4 e4 g4> r <c4 e4 g4>
<b3 d4 g4> <b3 d4 g4> r <b3 d4 g4> <c#4 e4 g4> <c#4 e4 g4> r <c#4 e4 g4> |
% bar 21 (p49 system 4)
[ <c#4 e4 a4>:8 <c#4 e4 a4> r <c#4 e4 a4> ]*2
<d4 f4 a4> <d4 f4 a4> r <d4 f4 a4> <e4 g4 a4> <e4 g4 a4> r <e4 g4 a4> |
% bar 22 (p49 systems 4-5)
<f4 a4>:8 <f4 a4> r <d4 f4>:16 <d4 f4> <f4 a4>:8 <f4 a4> r <d4 f4 a4>
<d4 f4 b4> <d4 f4 b4> r <d4 f4 b4> <d4 f4 c5> <d4 f4 c5> r <d4 f4 c5> |
% bar 23 (p49 system 5)
[ <d#4 f#4 b4>:8 <d#4 f#4 b4> r <d#4 f#4 b4> ]*2
<e4 g4 b4> <e4 g4 b4> r <e4 g4 b4> <f#4 a4 b4> <f#4 a4 b4> r <f#4 a4 b4> |
% bar 24 (p50 system 1; B natural printed)
<g4 b4>:8 <g4 b4> r <e4 g4>:16 <e4 g4> <g4 b4>:8 <g4 b4> r <e4 g4 b4>
<e4 g4 c5> <e4 g4 c5> r <e4 g4 c5> <e4 g4 d5> <e4 g4 d5> r <e4 g4 d5> |
% bar 25 (p50 systems 1-2)
[ <e4 g4 c5>:8 <e4 g4 c5> r <e4 g4> ]*2
<f4 a4 c5 d5> <f4 a4 c5 d5> r <f4 a4 c5> <g4 bb4 c5 e5> <g4 bb4 c5 e5> r <g4 bb4 c5 e5> |
% bar 26 (p50 system 2)
<f4 a4 d5 f5>:8 <f4 a4 d5 f5> r <f4 a4 d5>:16 <f4 a4 d5>
<g4 bb4 c#5 e5>:8 <g4 bb4 c#5 e5> r <g4 bb4 c#5 e5>
<f4 a4 d5> <f4 a4 d5> r <f4 a4 d5> <e4 a4 c5> <e4 a4 c5> r <e4 a4 c5> |
% bar 27 (p50 system 3)
<d4 a4 bb4>:8 <d4 a4 bb4> r <d4 a4 bb4> <e4 g4 bb4> <e4 g4 bb4> r <e4 g4 bb4>
<c#4 g4 a4> <c#4 g4 a4> r <c#4 g4 a4> <d4 f4 a4> <d4 f4 a4> r <d4 f4 a4> |
% bar 28 (p50 system 3; F# printed in beat 1, F natural printed in beat 3)
a4:16 f#4 a4 f#4 d4 bb3 d4 f#4 bb4 g4 bb4 g4 d4 bb3 d4 g4
g4 f4 g4 f4 d4 c4 d4 f4 g4 e4 g4 e4 d4 c4 d4 e4 |
% bar 29 (p50 system 4; the fourth chord of each beat drops the top F5, as printed)
<f4 c5 d5 f5>:8 <f4 c5 d5 f5> r <f4 c5 d5>:16 <f4 c5 d5>
<f4 bb4 d5 f5>:8 <f4 bb4 d5 f5> r <f4 bb4 d5>
<f4 bb4 c5 f5> <f4 bb4 c5 f5> r <f4 bb4 c5> <f4 a4 c5 f5> <f4 a4 c5 f5> r <f4 c5> |
% bar 30 (p50 system 4; last 8th an F3-F4 octave, F3 on the third ledger line)
<f4 c5 d5>:8 <f4 c5 d5> r <f4 c5>:16 <f4 c5>
<f4 bb4 d5>:8 <f4 bb4 d5> r <f4 bb4>
<f4 bb4 c5> <f4 bb4 c5> r <f4 bb4> <f4 a4 c5> <f4 a4 c5> r <f3 f4> |
% bar 31 (p50 system 5; beat 3 C natural: no sharp printed, unlike bar 27)
<d4 f4 bb4>:8 <d4 f4 bb4> r <d4 f4>:16 <d4 f4>
<d4 e4 bb4>:8 <d4 e4 bb4> r <d4 e4>
<c4 e4 a4> <c4 e4 a4> r <c4 e4> <c4 d4 a4> <c4 d4 a4> r <c4 d4> |
% bar 32 (p50 system 5; last 8th C6 marked "PR")
<bb3 d4 a4>:8 <bb3 d4 a4> r <f4 a4>:16 <f4 a4>
<g4 bb4 d5>:8 <g4 bb4 d5> r <g4 bb4 d5>
<c4 f4 g4> <c4 f4 g4> r <c4 f4> <c4 e4 g4> <c4 e4 g4> r @swell c6 |
% bar 33 (p51 system 1; "PR", 8va written over the whole system: sounding pitches written)
<c6 d6 f6>:8 <c6 d6 f6> r <c6 d6 f6>:16 <c6 d6 f6>
<bb5 d6 f6>:8 <bb5 d6 f6> r <bb5 d6 f6>
<bb5 c6 f6> <bb5 c6 f6> r <bb5 c6 f6> <a5 c6 f6> <a5 c6 f6> r <a5 c6 f6> |
% bar 34 (p51 system 1; 8va, sounding pitches: bar 30 LH an octave higher; last 8th Eb printed)
<f5 c6 d6>:8 <f5 c6 d6> r <f5 c6 d6>:16 <f5 c6 d6>
<f5 bb5 d6>:8 <f5 bb5 d6> r <f5 bb5 d6>
<f5 bb5 c6> <f5 bb5 c6> r <f5 bb5 c6> <f5 a5 c6> <f5 a5 c6> r <eb5 f5> |
% bar 35 (p51 system 2; 8va continues, sounding pitches; courtesy natural on E in beat 2)
<d5 f5 bb5>:8 <d5 f5 bb5> r <d5 f5 bb5>:16 <d5 f5 bb5>
<e5 g5 bb5>:8 <e5 g5 bb5> r <e5 g5 bb5>
<c5 e5 a5> <c5 e5 a5> r <c5 e5 a5>:16 <c5 e5 a5>
<d5 f5 a5>:8 <d5 f5 a5> r <d5 f5 a5> |
% bar 36 (p51 system 2; 8va, sounding pitches; beat 4 chord Bb-C-E-G)
<bb4 d5 a5>:8 <bb4 d5 a5> r <f5 a5>:16 <f5 a5>
<g5 bb5 d6>:8 <g5 bb5 d6> r <g5 bb5 d6>
<c5 f5 g5> <c5 f5 g5> r <c5 f5 g5> <bb4 c5 e5 g5> <bb4 c5 e5 g5> r <bb4 c5 e5 g5> |
% bar 37 (p51 system 3; 8va continues, sounding pitches; G# printed in beat 2, holding in beat 4)
<a4 c5 f5 a5>:4 r:4 a5:16 g#5 a5 f5 d5 a4 d5 f5
<c5 f5 a5>:4 r:4 a5:16 g#5 a5 f5 d5 a4 d5 f5 |
% bar 38 (p51 system 3; 8va, sounding pitches)
<c5 f5 a5>:4 r:4 <d5 f5 a5>:8 <d5 f5 a5> r <d5 f5 a5>:16 <d5 f5 a5>
<c5 f5 a5>:8 <c5 f5 a5> r <c5 f5 a5> <f5 bb5 d6> <f5 bb5 d6> r <f5 bb5 d6> |
% bar 39 (p51 system 4; 8va, sounding pitches; every group 8 8 r 8)
<f5 bb5 c6>:8 <f5 bb5 c6> r <f5 bb5 c6> <f5 bb5 c6> <f5 bb5 c6> r <f5 bb5 c6>
<f5 a5 c6> <f5 a5 c6> r <f5 a5 c6> <f5 g5 c6> <f5 g5 c6> r <f5 g5 c6> |
% bar 40 (p51 system 4; two 8th chords still under the 8va (sounding pitches), which ends there; "G {" from beat 2, written pitch)
<f5 a5 c6>:8 <f5 a5 c6> r:4 s:1.
// @great s:2 r:16 r r r r c4 f4 a4 r r r r r f4 a4 c5 r r r r r a4 c5 f5 |
% bar 41 (p51 system 5; LH three 16ths after each RH five)
r:16 r r r r c4 f4 a4 r r r r r f4 a4 c5
r r r r r a4 c5 f5 r r r r r c5 f5 a5 |
% bar 42 (p51 system 5; whole rest, then fff chord with Eb printed)
r:1 <eb4 f4 a4 c5>:1 |
% bar 43 (p51 system 5; Eb printed again; beat 3 whole notes Bb4 and D4; lower voice quarter D4-F4 (D4 a unison) then dotted half E4-G4, natural printed on E)
<eb4 f4 a4 c5>:1 <d4 bb4>:1 // s:1 <d4 f4>:4 <e4 g4>:2. |
% bar 44 (p51 system 5; final breve chord with fermata; slashed grace chord C4-F4-A4 before it, played as a 32nd re-strike)
<c4 f4 a4>:32 <c4 f4 a4>:32~ <c4 f4 a4>:16~ <c4 f4 a4>:8~ <c4 f4 a4>:4~ <c4 f4 a4>:2~ <c4 f4 a4>:1 |
`,
    ped: `
% bar 1-8 (p47: no pedal)
r:1 | r:1 r:1 | r:1 r:1 | r:1 r:1 | r:1 r:1 | r:1 r:1 | r:1 r:1 | r:1 r:1 |
% bar 9-11 (p48 systems 1-2: no pedal)
r:1 r:1 | r:1 r:1 | r:1 r:1 |
% bar 12 (p48 system 3; pedal enters ff)
r:4 r:8 c#4:8 e#4:1 r:2 |
% bar 13 (p48 systems 3-4; F tied across the system break)
r:4 r:8 c4:8 f4:2~ f4:2 r:2 |
% bar 14 (p48 system 4; upbeat printed B natural)
r:4 r:8 b3:8 f4:1 r:2 |
% bar 15 (p48 system 5; fff)
r:2 db3:4 r b3 r f4 r |
% bar 16 (p48 system 5 - p49 system 1; sf Maestoso: theme in octaves)
<f2 f3>:2 <e2 e3> <d2 d3> <e2 e3> |
% bar 17 (p49 system 1)
<f2 f3>:2 <e2 e3> <d2 d3> <e2 e3> |
% bar 18 (p49 system 2; breve)
<c2 c3>:1~ <c2 c3>:1 |
% bar 19 (p49 systems 2-3; naturals printed on the Bs)
<c3 c4>:2 <b2 b3> <a2 a3> <b2 b3> |
% bar 20 (p49 system 3; dotted whole, then a half rest)
<g2 g3>:1. r:2 |
% bar 21 (p49 system 4)
<g2 g3>:2 <g2 g3> <f2 f3> <e2 e3> |
% bar 22 (p49 systems 4-5; whole tied over the system break to a half)
<d2 d3>:1~ <d2 d3>:2 r:2 |
% bar 23 (p49 system 5)
<a2 a3>:2 <a2 a3> <g2 g3> <f#2 f#3> |
% bar 24 (p50 system 1; dotted whole, then a half rest)
<e2 e3>:1. r:2 |
% bar 25 (p50 systems 1-2)
<bb2 bb3>:2 <bb2 bb3> <a2 a3> <g2 g3> |
% bar 26 (p50 system 2)
<f2 f3>:2 <g2 g3> <f2 f3> <e2 e3> |
% bar 27 (p50 system 3; C# printed on both notes of beat 3)
<d2 d3>:2 <e2 e3> <c#2 c#3> <d2 d3> |
% bar 28 (p50 system 3; single notes, no octave)
bb2:1 c3:1 |
% bar 29 (p50 system 4; breve F2)
f2:1~ f2:1 |
% bar 30 (p50 system 4; two whole rests)
r:1 r:1 |
% bar 31 (p50 system 5; two whole rests)
r:1 r:1 |
% bar 32 (p50 system 5; whole, half, quarter and 8th rests, then an 8th F3)
r:1 r:2 r:4 r:8 f3:8 |
% bar 33 (p51 system 1; half note F4 on two ledger lines)
f4:2 r:2 r:2 r:4 r:8 f3:8 |
% bar 34 (p51 system 1)
f4:2 r:2 r:2 r:4 r:8 f3:8 |
% bar 35 (p51 system 2; quarter-note F4s; last 8th F2)
f4:4 r:4 r:4 r:8 f3:8 f4:4 r:4 r:4 r:8 f2:8 |
% bar 36 (p51 system 2)
f3:2 r:2 r:2 f3:4 r:4 |
% bar 37 (p51 system 3)
f2:4 r:4 r:2 f3:4 r:4 r:2 |
% bar 38 (p51 system 3)
f3:4 r:4 r:2 r:2 f3:4 r:4 |
% bar 39 (p51 system 4; F4 on two ledger lines)
f4:4 r:4 f4:4 r:4 r:2 f4:4 r:4 |
% bar 40 (p51 system 4)
f4:4 r:4 r:2 r:2 r:2 |
% bar 41 (p51 system 5; two whole rests)
r:1 r:1 |
% bar 42 (p51 system 5; whole rest, then F2 below the staff)
r:1 f2:1 |
% bar 43 (p51 system 5; Bb2 on the fourth line, twice)
bb2:1 bb2:1 |
% bar 44 (p51 system 5; breve octave F2-F3 with fermata; slashed grace note F2 before it, played as a 32nd re-strike)
f2:32 <f2 f3>:32~ <f2 f3>:16~ <f2 f3>:8~ <f2 f3>:4~ <f2 f3>:2~ <f2 f3>:1 |
`,
  },
  registration: [
    // 'tutti' for its couplers, then the Récit pp in force from p46 (as the first half ends):
    // bourdon 8 + gambe 8, box nearly closed
    { bar: 1, type: 'preset', preset: 'tutti' },
    { bar: 1, type: 'stops', stops: ['swell_bourdon8', 'swell_gambe8', 'pedal_soubasse16'] },
    { bar: 1, type: 'swell', value: 0.2 },
    // bar 5 cresc. (from beat 2), bar 6 decresc. hairpin on beat 4
    { bar: 5, beat: 2, type: 'swell', value: 0.28 },
    { bar: 5, beat: 3, type: 'swell', value: 0.36 },
    { bar: 5, beat: 4, type: 'swell', value: 0.44 },
    { bar: 6, type: 'swell', value: 0.5 },
    { bar: 6, beat: 4, type: 'swell', value: 0.36 },
    // bar 7 pp
    { bar: 7, type: 'swell', value: 0.2 },
    // bar 8 cresc., reaching mf at bar 11
    { bar: 8, beat: 2, type: 'swell', value: 0.26 },
    { bar: 8, beat: 4, type: 'swell', value: 0.32 },
    { bar: 9, type: 'swell', value: 0.38 },
    { bar: 9, beat: 3, type: 'swell', value: 0.44 },
    { bar: 10, type: 'swell', value: 0.5 },
    { bar: 10, beat: 3, type: 'swell', value: 0.55 },
    // bar 11 mf: add the flûte 4
    { bar: 11, type: 'stops', stops: ['swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'pedal_soubasse16'] },
    { bar: 11, type: 'swell', value: 0.6 },
    // bar 12 cresc.; the pedal enters ff (great fonds heard through the great-to-pedal coupler)
    { bar: 12, type: 'stops', stops: ['great_principal8', 'great_flute8', 'great_prestant4', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8', 'pedal_bombarde16'] },
    { bar: 12, type: 'swell', value: 0.66 },
    { bar: 12, beat: 3, type: 'swell', value: 0.72 },
    // bar 13 f
    { bar: 13, type: 'swell', value: 0.8 },
    // bar 14 ff
    { bar: 14, type: 'stops', stops: ['great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4', 'great_doublette2', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8', 'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8', 'pedal_bombarde16'] },
    { bar: 14, type: 'swell', value: 0.9 },
    // bar 15 fff (bar 16 sf Maestoso): full organ, hands on the great (editorial, see notes)
    { bar: 15, type: 'preset', preset: 'tutti' },
    // bar 31 diminuendo
    { bar: 31, type: 'stops', stops: ['great_principal8', 'great_flute8', 'great_prestant4', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8'] },
    { bar: 31, type: 'swell', value: 0.85 },
    { bar: 31, beat: 3, type: 'swell', value: 0.72 },
    { bar: 32, type: 'swell', value: 0.6 },
    { bar: 32, beat: 3, type: 'swell', value: 0.5 },
    // bar 33: RH on the great ("G": fonds 8 4 with the Récit coupled), LH on the Récit ("PR"), mf
    { bar: 33, type: 'stops', stops: ['great_principal8', 'great_flute8', 'great_prestant4', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8', 'pedal_soubasse16', 'pedal_principal8'] },
    { bar: 33, type: 'swell', value: 0.5 },
    // bar 39 cresc.
    { bar: 39, type: 'swell', value: 0.6 },
    { bar: 39, beat: 2, type: 'swell', value: 0.7 },
    { bar: 39, beat: 3, type: 'stops', stops: ['great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4', 'great_doublette2', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8'] },
    { bar: 39, beat: 3, type: 'swell', value: 0.8 },
    { bar: 39, beat: 4, type: 'swell', value: 0.9 },
    // bar 40 beat 2: "G {", both hands on the great; plein jeu
    { bar: 40, beat: 2, type: 'stops', stops: ['great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4', 'great_doublette2', 'great_pleinjeu', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8', 'pedal_bombarde16'] },
    { bar: 40, beat: 2, type: 'swell', value: 1 },
    // bar 41: the great trompette
    { bar: 41, type: 'stops', stops: ['great_montre16', 'great_principal8', 'great_flute8', 'great_prestant4', 'great_doublette2', 'great_pleinjeu', 'great_trompette8', 'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8', 'pedal_bombarde16'] },
    // bar 42 fff: full organ to the end
    { bar: 42, type: 'preset', preset: 'tutti' },
  ],
  notes: [
    // source and layout
    'Source: J. Hamelle 1920 edition (Sibley scan), Toccata pages 6-10 = printed pp. 47-51 (files w48-w52). 44 bars.',
    'Bar 1 is a 2/2 half bar: the second half of the 4/2 bar that begins at the foot of p. 46 (the join with the first-half file). Bars 2-44 are 4/2.',
    'Page/system -> bar map: p47 s1 bars 1-2, s2 bars 3-4 (first half), s3 bars 4-5, s4 bars 6-7, s5 bars 7-8; p48 s1 bars 9-10, s2 bars 10-11, s3 bars 12-13, s4 bars 13-14, s5 bars 15-16 (start); p49 s1 bars 16-17, s2 bars 18-19 (first half), s3 bars 19-20, s4 bars 21-22 (first half), s5 bars 22-23; p50 s1 bars 24-25 (first half), s2 bars 25-26, s3 bars 27-28, s4 bars 29-30, s5 bars 31-32; p51 s1 bars 33-34, s2 bars 35-36, s3 bars 37-38, s4 bars 39-40, s5 bars 41-44.',
    // tempo
    'Tempo: Allegro, quarter = 118 throughout. "Maestoso" at bar 16 (sf) carries no metronome mark, so the tempo is unchanged. No Rit./Rall. is printed in these pages; the only fermatas are on the final chord (no hold needed).',
    // manuals
    'Manuals: "R. pp" printed on p46 (both hands on the Récit) stays in force through bar 32; no other manual indication until bar 32. The fff of bars 15-30 is therefore played on the Récit (box open, tutti couplers), with the great fonds and reeds heard only through the great-to-pedal coupler.',
    'Editorial change by the coordinator: on this organ the swell has five stops and no reeds but the oboe, so the printed ff (bar 14) and fff (bars 15-30) cannot be reached on the Récit as Widor\'s large Récit could. The hands therefore move to the great at bar 14 (swell coupled; full organ from bar 15) and stay there through the diminuendo of bars 31-32, which is made by reducing the great to its 8\' and 4\' fonds and closing the box. From bar 33 the printed manuals apply again.',
    'Bar 32, last LH 8th, and bar 33: "PR" over the LH (Positif-Récit). This organ has no Positif, so the LH stays on the swell; "G" over the RH at bar 33 puts the RH on the great.',
    'Bar 40 beat 2: "G {" over both hands: from there both hands are on the great (the LH voice of bar 40 carries @great; manuals entry at bar 41).',
    'Bars 33-40 (to the two 8th chords at the start of bar 40): "8" with a dashed line over the LH staff, read as 8va; written here at sounding pitch (an octave above the printed notes).',
    // registration
    'Registration (none printed; derived from the dynamics): bar 1 "tutti" preset for its couplers, then swell bourdon 8 + gambe 8, pedal soubasse 16, box 0.2 (pp); bar 5 cresc. / bar 6 decresc. / bar 7 pp with the box; bar 8 cresc. opened gradually to bar 11 mf (+ swell flûte 4); bar 12 cresc. (pedal enters ff): great fonds 8 8 4, swell hautbois, pedal 16 16 8 + bombarde; bar 13 f; bar 14 ff (+ montre 16, doublette, soubasse 32); bar 15 fff: tutti. Bar 31 diminuendo: back to fonds, box closing to 0.5 by bar 32; bars 33-38 have no dynamic, mf assumed (great fonds 8 8 4 + swell); bar 39 cresc.: box opens, + montre 16, doublette, contrebasse 16; bar 40 beat 2 "G": + plein jeu, bombarde; bar 41 + great trompette; bar 42 fff: tutti to the end.',
    'Pedal F4 (bars 33-35, 39-40) lies above the pedal compass and is octave-folded by the engine (25 pedal notes folded).',
    // readings
    'Bar 9: Ab in the LH and RH second half by the flat printed earlier in the bar.',
    'Bars 14-15: the printed B natural of the diminished-seventh figure is written cb6 in the RH and b4 in the LH (same pitch).',
    'Bar 17 beat 4: RH F5 against the LH E-major chord and pedal E, as printed.',
    'Bar 18: breves in the LH lower voice (C4) and pedal (C2-C3).',
    'Bar 19 beat 4: LH chord C4-D4-F#4-B4 (natural on B, sharp on F, checked by zoom) over pedal B2-B3; the C4/B clash is as printed.',
    'Bar 21: the LH C#4 has one tall (or doubled-looking) sharp, read as a single sharp.',
    'Bar 22: pedal D2-D3 whole tied over the system break to a half.',
    'Bar 24: sharp on the D6 of beat 1 (confirmed by the natural printed on D6 in beat 4); B naturals printed; pedal E2-E3 dotted whole then half rest.',
    'Bar 25: a natural is printed on the RH B5 of beat 1 (checked by zoom), so beats 1-2 have B natural (C6-B5-C6 neighbour figure); the flat printed on the Bb5 of beat 4 confirms it. The LH Bb of beat 4 is by key signature.',
    'Bar 26 beat 3: RH D6 read as D natural; no natural is printed after the D#6 of beat 2 (harmony D minor). Uncertain.',
    'Bar 27 beat 1: LH cluster D4-A4-Bb4 against RH Bb5-A5, as printed.',
    'Bar 28: the hands exchange roles (RH chords, LH 16ths); F# printed in beat 1, F natural printed in beat 3; pedal single notes Bb2, C3.',
    'Bar 29: pedal breve F2. Bar 29 LH: the fourth chord of each beat omits the top F5, as printed.',
    'Bar 31 beat 3: LH C4 natural (no sharp printed); bar 27 has C#4 here, but bar 31 is harmonised differently (LH bass D4 D4 C4 C4), so C natural is kept.',
    'Bar 32 beat 1: RH has D5 twice in a row, as printed; LH Bb3-D4-A4.',
    'Bar 35: the RH low notes (D4 D4 C4 A3) differ from bar 31 an octave lower, as printed; courtesy natural on the LH E of beat 2.',
    'Bar 36 beat 4: LH chord Bb-C-E-G (written Bb3 C4 E4 G4, sounding an octave higher).',
    'Bar 37 beat 2: the second RH chord has an extra ink blob between C4 and A3 (possibly a Bb3); read as A3-D4-F4 like the first chord and both chords of beat 4, which are clean.',
    'Bars 37-38: G# printed once in a group and held through the bar; C#5 printed in bar 38 beat 4.',
    'Bar 39: courtesy natural on the first C5; a small extra notehead at C5 on the stem of the low C4 in beat 4 is treated as a plate blemish and omitted.',
    'Bars 40-41: the hands alternate, RH five 16ths then LH three 16ths in each quarter-beat group (rests written in each hand for the other\'s notes). Natural printed on B4 (bar 40) and B5 (bar 41); G# printed.',
    'Bar 40 pedal: after F4 quarter, quarter rest and half rest, the rest of the bar is a faint rest mark (read as rest); an odd curved mark near the end barline is unexplained and ignored.',
    'Bar 43: LH Eb4-F4-A4-C5 (F7) sounds over pedal Bb2, as printed. RH lower voice F5 quarter is a unison with the held F5 whole note, and the LH lower-voice D4 quarter with the held D4 whole; written as printed (the engine merges the unisons). Natural printed on the E4 of the dotted half E4-G4.',
    'Bar 44: slashed grace chords before the final breves (RH F5-A5, LH C4-F4-A4, pedal F2) at the same pitches as the chord: played as a 32nd re-strike on the beat.',
    // not modelled
    'Not modelled: staccato dots ("sempre staccato" from bar 24), slurs, hairpins and accents (used only for the swell-box timeline). No trills or ornaments other than the bar 44 grace chords.',
  ],
};
