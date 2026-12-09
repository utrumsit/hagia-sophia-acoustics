// Léon Boëllmann, Suite gothique Op. 25 (Durand, Paris 1895): IV. Toccata, first half.
// Transcribed from the BnF/Gallica scan, pp. 13-17. The second half (pp. 18-22) is a separate file.
export default {
  title: 'Suite gothique: IV. Toccata (pages 13-17)',
  meter: [{ bar: 1, sig: '4/4' }],
  tempo: [{ bar: 1, bpm: 132, unit: '4' }],
  manuals: [
    { bar: 1, rh: 'swell', lh: 'swell', ped: 'pedal' },
    { bar: 20, rh: 'great', lh: 'great' },
    { bar: 35, rh: 'swell', lh: 'swell' },
    { bar: 53, rh: 'great', lh: 'great' },
  ],
  parts: {
    rh: `
% bar 1-2 (p13 system 1; Réc. pp leggierissimo)
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
% bar 3-5 (p13 system 2)
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
% bar 6-8 (p13 system 3)
c6:16 c5 eb5 c5 ab5 c5 eb5 c5 g5 c5 eb5 c5 ab5 c5 eb5 c5 |
db6:16 db5 f5 db5 ab5 db5 f5 db5 g5 db5 f5 db5 ab5 db5 f5 db5 |
c6:16 c5 eb5 c5 ab5 c5 eb5 c5 g5 c5 eb5 c5 ab5 c5 eb5 c5 |
% bar 9-11 (p14 system 1)
db6:16 db5 f5 db5 ab5 db5 f5 db5 c6 c5 eb5 c5 ab5 c5 eb5 c5 |
b4:16 d5 f5 b5 d6 d5 f5 d5 b5 d5 f5 d5 g5 d5 f5 d5 |
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
% bar 12-14 (p14 system 2)
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
c6:16 c5 eb5 c5 g5 c5 eb5 c5 f#5 c5 eb5 c5 g5 c5 eb5 c5 |
c6:16 c5 eb5 c5 ab5 c5 eb5 c5 g5 c5 eb5 c5 ab5 c5 eb5 c5 |
% bar 15-17 (p14 system 3)
db6:16 db5 f5 db5 ab5 db5 f5 db5 g5 db5 f5 db5 ab5 db5 f5 db5 |
c6:16 c5 eb5 c5 ab5 c5 eb5 c5 g5 c5 eb5 c5 ab5 c5 eb5 c5 |
b4:16 d5 f5 b5 d6 d5 f5 d5 b5 d5 f5 d5 b5 d5 f5 d5 |
% bar 18-19 (p14 system 4)
c6:16 c5 eb5 c5 ab5 c5 eb5 c5 g5 c5 eb5 c5 f5 ab4 c5 ab4 |
eb5:16 g4 c5 g4 c5 f4 ab4 f4 c5 eb4 g4 eb4 c5 d4 f4 d4 |
% bar 20-22 (p15 system 1; P.R. = Positif + Récit, on the great here)
r:8 eb4:4 f4 g4 eb4:8 |
f4:1 // r:4 c4:8 r b3 r c4 r |
r:8 g4:4 ab4 bb4 g4:8 |
% bar 23-25 (p15 system 2)
c5:1 // r:4 c4:8 r b3 r c4 r |
r:8 d5:4 eb5 f5 d5:8 |
ab5:2. g5:4 |
% bar 26-28 (p15 system 3; G.P.R. mf from bar 28)
eb5:2 d5:2 // s:4 bb4:16 ab4 g4 ab4 s:4 ab4:16 g4 f#4 g4 |
c5:1 // r:16 g4 ab4 g4 r f4 ab4 f4 r eb4 g4 eb4 r d4 f4 d4 |
r:8 eb4:4 f4 g4 eb4:8 |
% bar 29-30 (p15 system 4)
f4:1 |
r:8 g4:4 ab4 bb4 g4:8 |
% bar 31-33 (p16 system 1)
c5:1 |
r:8 d5:4 eb5 f5 d5:8 |
ab5:2. g5:4 |
% bar 34-36 (p16 system 2; the 16th line passes between the hands in bar 34; pp RÉC. at bar 35 beat 2)
eb5:2 d5:2 // s:4 bb4:16 a4 g#4 a4 s:4 bb4:16 a4 g#4 a4 |
@great g4:4 s:2. // s:4 d5:16 g4 bb4 g4 c#5 g4 bb4 g4 d5 g4 bb4 g4 |
g5:16 g4 bb4 g4 d5 g4 bb4 g4 c#5 g4 bb4 g4 d5 g4 bb4 g4 |
% bar 37-39 (p16 system 3)
g5:16 g4 bb4 g4 d5 g4 bb4 g4 c#5 g4 bb4 g4 d5 g4 bb4 g4 |
g5:16 g4 bb4 g4 d5 g4 bb4 g4 c#5 g4 bb4 g4 d5 g4 bb4 g4 |
g5:16 g4 bb4 g4 eb5 g4 bb4 g4 d5 g4 bb4 g4 eb5 g4 bb4 g4 |
% bar 40-42 (p16 system 4)
ab5:16 ab4 c5 ab4 eb5 ab4 c5 ab4 d5 ab4 c5 ab4 eb5 ab4 c5 ab4 |
g5:16 g4 bb4 g4 eb5 g4 bb4 g4 d5 g4 bb4 g4 eb5 g4 bb4 g4 |
ab5:16 ab4 c5 ab4 eb5 ab4 c5 ab4 g5 g4 bb4 g4 eb5 g4 bb4 g4 |
% bar 43-45 (p17 system 1)
f#4:16 a4 c5 f#5 a5 a4 c5 a4 f#5 a4 c5 a4 d5 a4 c5 a4 |
g5:16 g4 bb4 g4 d5 g4 bb4 g4 c#5 g4 bb4 g4 d5 g4 bb4 g4 |
g5:16 g4 bb4 g4 d5 g4 bb4 g4 c#5 g4 bb4 g4 d5 g4 bb4 g4 |
% bar 46-48 (p17 system 2)
g5:16 g4 bb4 g4 d5 g4 bb4 g4 c#5 g4 bb4 g4 d5 g4 bb4 g4 |
g5:16 g4 bb4 g4 eb5 g4 bb4 g4 d5 g4 bb4 g4 eb5 g4 bb4 g4 |
ab5:16 ab4 c5 ab4 eb5 ab4 c5 ab4 d5 ab4 c5 ab4 eb5 ab4 c5 ab4 |
% bar 49-51 (p17 system 3)
g5:16 g4 bb4 g4 eb5 g4 bb4 g4 d5 g4 bb4 g4 eb5 g4 bb4 g4 |
f#4:16 a4 c5 f#5 a5 a4 c5 a4 f#5 a4 c5 a4 f#5 a4 c5 a4 |
bb4:16 d5 g5 bb5 eb6 g5 bb5 g5 d6 g5 bb5 g5 bb5 d5 g5 d5 |
% bar 52-54 (p17 system 4; P.R. from bar 53, on the great as at bar 20)
g5:16 bb4 d5 bb4 eb5 g4 bb4 g4 d5 g4 bb4 g4 bb4 d4 g4 d4 |
r:8 bb4:4 c5 d5 bb4:8 |
c5:1 // r:4 g4:8 r f#4 r g4 r |
`,
    lh: `
% bar 1-2 (p13 system 1)
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 3-5 (p13 system 2)
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 6-8 (p13 system 3)
<ab3 c4 eb4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 eb4 ab4> r |
<ab3 db4 f4>:8 r <db4 f4 ab4> r <db4 f4 g4> r <db4 f4 ab4> r |
<ab3 c4 eb4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 eb4 ab4> r |
% bar 9-11 (p14 system 1)
<ab3 db4 f4>:8 r <db4 f4 ab4> r <ab3 c4 eb4> r <c4 eb4 ab4> r |
<b3 d4 f4>:8 r <d4 f4 b4> r <d4 f4 b4> r <b3 d4 f4 g4> r |
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
% bar 12-14 (p14 system 2)
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
<g3 c4 eb4>:8 r <c4 eb4 g4> r <c4 eb4 f#4> r <c4 eb4 g4> r |
<ab3 c4 eb4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 eb4 ab4> r |
% bar 15-17 (p14 system 3)
<ab3 db4 f4>:8 r <db4 f4 ab4> r <db4 f4 g4> r <db4 f4 ab4> r |
<ab3 c4 eb4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <c4 eb4 ab4> r |
<b3 d4 f4>:8 r <d4 f4 b4> r <d4 f4 b4> r <d4 f4 b4> r |
% bar 18-19 (p14 system 4; bass clef from bar 19 beat 2)
<c4 eb4 g4>:8 r <c4 eb4 ab4> r <c4 eb4 g4> r <ab3 c4 f4> r |
<g3 c4 eb4>:8 r <f3 ab3 c4> r <eb3 g3 c4> r <d3 f3 c4> r |
% bar 20-22 (p15 system 1)
c3:16 g3 c4 g3 d3 g3 c4 g3 eb3 g3 c4 g3 c3 g3 c4 g3 |
c3:16 f3 ab3 f3 c3 f3 ab3 f3 b2 f3 ab3 f3 c3 f3 ab3 f3 |
c3:16 e3 c4 e3 c3 f3 c4 f3 c3 g3 c4 g3 c3 e3 c4 e3 |
% bar 23-25 (p15 system 2)
c3:16 eb3 ab3 eb3 c3 eb3 ab3 eb3 b2 eb3 ab3 eb3 c3 eb3 ab3 eb3 |
f3:16 ab3 c4 ab3 eb3 ab3 c4 ab3 d3 ab3 c4 ab3 f3 ab3 c4 ab3 |
[b3:16 d4 f4 ab4]*3 c#4 d4 g4 d4 |
% bar 26-28 (p15 system 3)
f3:16 ab3 c4 f4 r:4 g3:16 b3 d4 f4 r:4 |
<c4 eb4>:8 r <f3 ab3 c4> r <eb3 g3 c4> r <d3 f3 c4> r |
c3:16 g3 c4 g3 d3 g3 c4 g3 eb3 g3 c4 g3 c3 g3 c4 g3 |
% bar 29-30 (p15 system 4)
c3:16 ab3 c4 ab3 [f3 ab3 c4 ab3]*3 |
c3:16 e3 c4 e3 c3 f3 c4 f3 c3 g3 c4 g3 c3 e3 c4 e3 |
% bar 31-33 (p16 system 1)
[eb3:16 ab3 c4 ab3]*4 |
f3:16 ab3 c4 ab3 eb3 ab3 c4 ab3 d3 ab3 c4 ab3 f3 ab3 c4 ab3 |
f#3:16 c4 eb4 c4 ab3 c4 eb4 c4 f#3 c4 eb4 c4 g3 c4 eb4 c4 |
% bar 34-36 (p16 system 2)
g#3:16 a3 c4 eb4 r:4 f#3:16 a3 c4 d4 r:4 |
@great g3:16 bb3 d4 g4 s:2. // s:2 <g3 bb3 c#4>:8 r <g3 bb3 d4> r |
<d3 g3 bb3>:8 r <g3 bb3 d4> r <g3 bb3 c#4> r <g3 bb3 d4> r |
% bar 37-39 (p16 system 3)
<d3 g3 bb3>:8 r <g3 bb3 d4> r <g3 bb3 c#4> r <g3 bb3 d4> r |
<d3 g3 bb3>:8 r <g3 bb3 d4> r <g3 bb3 c#4> r <g3 bb3 d4> r |
<eb3 g3 bb3>:8 r <g3 bb3 eb4> r <g3 bb3 d4> r <g3 bb3 eb4> r |
% bar 40-42 (p16 system 4)
<eb3 ab3 c4>:8 r <ab3 c4 eb4> r <ab3 c4 d4> r <ab3 c4 eb4> r |
<eb3 g3 bb3>:8 r <g3 bb3 eb4> r <g3 bb3 d4> r <g3 bb3 eb4> r |
<eb3 ab3 c4>:8 r <ab3 c4 eb4> r <eb3 g3 bb3> r <g3 bb3 eb4> r |
% bar 43-45 (p17 system 1)
<d3 a3 c4>:8 r <a3 c4 f#4> r <a3 c4 d4> r <d3 a3 c4> r |
<d3 g3 bb3>:8 r <g3 bb3 d4> r <g3 bb3 c#4> r <g3 bb3 d4> r |
<d3 g3 bb3>:8 r <g3 bb3 d4> r <g3 bb3 c#4> r <g3 bb3 d4> r |
% bar 46-48 (p17 system 2)
<d3 g3 bb3>:8 r <g3 bb3 d4> r <g3 bb3 c#4> r <g3 bb3 d4> r |
<eb3 g3 bb3>:8 r <g3 bb3 eb4> r <g3 bb3 d4> r <g3 bb3 eb4> r |
<eb3 ab3 c4>:8 r <ab3 c4 eb4> r <ab3 c4 d4> r <ab3 c4 eb4> r |
% bar 49-51 (p17 system 3; treble clef from bar 51 beat 2)
<eb3 g3 bb3>:8 r <g3 bb3 eb4> r <g3 bb3 d4> r <g3 bb3 eb4> r |
<d3 a3 c4>:8 r <a3 c4 f#4> r <a3 c4 d4> r <d3 a3 c4> r |
<g3 bb3>:8 r <g4 bb4 eb5> r <g4 bb4 d5> r <d4 g4 bb4> r |
% bar 52-54 (p17 system 4; bass clef again from bar 52 beat 2)
<bb3 d4 g4>:8 r <g3 bb3 eb4> r <g3 bb3 d4> r <d3 g3 bb3> r |
g3:16 d4 g4 d4 a3 d4 g4 d4 bb3 d4 g4 d4 g3 d4 g4 d4 |
g3:16 c4 eb4 c4 g3 c4 eb4 c4 f#3 c4 eb4 c4 g3 c4 eb4 c4 |
`,
    ped: `
% bar 1-2 (p13 system 1)
r:1 | r:1 |
% bar 3-5 (p13 system 2)
c3:4~ c3:8. d3:16 eb3:4~ eb3:8. d3:16 | c3:2. r:4 | c3:4~ c3:8. d3:16 eb3:4~ eb3:8. f3:16 |
% bar 6-8 (p13 system 3)
gb3:2. r:4 | f3:4~ f3:8. eb3:16 f3:4~ f3:8 r:8 | gb3:4~ gb3:8. f3:16 gb3:4~ gb3:8 r:8 |
% bar 9-11 (p14 system 1)
f3:2 f#3:2 | g3:2.~ g3:8 r:8 | c3:4~ c3:8. d3:16 eb3:4~ eb3:8. d3:16 |
% bar 12-14 (p14 system 2)
c3:2. r:4 | c3:4~ c3:8. d3:16 eb3:4~ eb3:8. f3:16 | gb3:2. r:4 |
% bar 15-17 (p14 system 3)
f3:4~ f3:8. eb3:16 f3:4~ f3:8 r:8 | gb3:4~ gb3:8. f3:16 gb3:4~ gb3:8 r:8 | g3:4 ab3:2 g3:4 |
% bar 18-19 (p14 system 4)
c4:1~ | c4:1~ |
% bar 20-22 (p15 system 1)
c4:8 r:8 r:4 r:2 | r:1 | r:1 |
% bar 23-25 (p15 system 2: no pedal staff printed)
r:1 | r:1 | r:1 |
% bar 26-28 (p15 system 3)
r:1 | r:1 | c2:1~ |
% bar 29-30 (p15 system 4)
c2:4 c3 b2 c3 | c2:1~ |
% bar 31-33 (p16 system 1)
c2:4 c3 b2 c3 | c2:1~ | c2:4 eb3 f#2 g2 |
% bar 34-36 (p16 system 2)
c3:2 d3:2 | g3:4 r:4 r:2 | g2:4~ g2:8. a2:16 bb2:4~ bb2:8. a2:16 |
% bar 37-39 (p16 system 3)
g2:2. r:4 | g2:4~ g2:8. a2:16 bb2:4~ bb2:8. c3:16 | db3:2. r:4 |
% bar 40-42 (p16 system 4)
c3:4~ c3:8. bb2:16 c3:4~ c3:8 r:8 | db3:4~ db3:8. c3:16 db3:4~ db3:8 r:8 | c3:2 c#3:2 |
% bar 43-45 (p17 system 1)
d3:2.~ d3:8 r:8 | g2:4~ g2:8. a2:16 bb2:4~ bb2:8. a2:16 | g2:2. r:4 |
% bar 46-48 (p17 system 2)
g2:4~ g2:8. a2:16 bb2:4~ bb2:8. c3:16 | db3:2. r:4 | c3:4~ c3:8. bb2:16 c3:4~ c3:8 r:8 |
% bar 49-51 (p17 system 3)
db3:4~ db3:8. c3:16 db3:4~ db3:8 r:8 | d3:4 eb3:2 d3:4 | g3:1~ |
% bar 52-54 (p17 system 4)
g3:1~ | g3:8 r:8 r:4 r:2 | r:1 |
`,
  },
  // Indication des jeux (p13): Récit fonds et anches 8 4; Positif fonds 8 4; G.O. fonds 8 4;
  // Pédale fonds 32 16 8 4 with tirasses (all anches préparées, not drawn in this half).
  // 'tutti' first so that the couplers (Récit to G.O., both tirasses) are on; each 'stops'
  // event then replaces the stop list and keeps them.
  registration: [
    { bar: 1, type: 'preset', preset: 'tutti' },
    {
      bar: 1, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'great_principal8', 'great_flute8', 'great_prestant4',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 1, type: 'swell', value: 0.22 }, // Réc. pp leggierissimo: box nearly closed
    // bar 20 P.R. (Positif + Récit): no Positif here, so the great carries positif-like fonds 8 4
    {
      bar: 20, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'great_flute8', 'great_prestant4',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 20, type: 'swell', value: 0.4 },
    // bar 28 G.P.R. mf: the full G.O. fonds 8 4 join, box opened
    {
      bar: 28, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'great_principal8', 'great_flute8', 'great_prestant4',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 28, type: 'swell', value: 0.62 },
    // bar 35 beat 2: pp Réc. again
    { bar: 35, beat: 2, type: 'swell', value: 0.22 },
    // bar 53 P.R. again
    {
      bar: 53, type: 'stops', stops: [
        'swell_bourdon8', 'swell_gambe8', 'swell_flute4', 'swell_hautbois8',
        'great_flute8', 'great_prestant4',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_soubasse16', 'pedal_principal8',
      ],
    },
    { bar: 53, type: 'swell', value: 0.4 },
  ],
  notes: [
    'First half only: bars 1-54 = scan pp. 13-17 (p13 bars 1-8, p14 bars 9-19, p15 bars 20-30, p16 bars 31-42, p17 bars 43-54). Every system was read with ledger-line guides and checked a second time against zoomed crops. The last bar is 54 (p17, system 4); nothing is tied into p18. No repeats are printed in this half, so nothing is written out.',
    'Time signature printed as a bare "4" (read as 4/4); Allegro, quarter = 132. No crescendo or decrescendo hairpins, fermatas, breath marks or rit. are printed in pp. 13-17, so there are no holds or rit and the box only moves at the printed manual and dynamic changes.',
    'Registration follows the Indication des jeux: Récit fonds et anches 8 4 = bourdon 8, gambe 8, flûte 4, hautbois 8 (this organ has no 4\' reed on the Récit; the voix céleste is left out as it is not a fonds stop); G.O. fonds 8 4 = principal 8, flûte 8, prestant 4; Pédale fonds 32 16 8 (no 4\' available) with both tirasses. Anches préparées are not drawn in this half.',
    'P.R. CH.SW. (bars 20-27 and 53-54): there is no Positif, so these bars are played on the great with positif-like fonds (flûte 8, prestant 4) and the Récit coupled; box 0.4 is editorial (no dynamic printed). G.P.R. GR.CH.SW. mf at bar 28 adds the G.O. principal 8 and opens the box to 0.62. pp RÉC. SW. at bar 35 beat 2 closes it to 0.22, as at bar 1.',
    'Bar 35: the RH g4 and the LH arpeggio on beat 1 end the G.P.R. phrase on the great; the swell starts at beat 2 where pp RÉC. is printed (written with @great voices).',
    'Clefs: the LH staff is in treble clef from bar 1 to bar 19 beat 1, bass clef from bar 19 beat 2, treble again from bar 51 beat 2, bass again from bar 52 beat 2.',
    'Bars 18-20 pedal: c4 (one ledger above the bass staff) tied across three bars, as printed. It lies above the pedal compass (top G3) and is folded down an octave by the player.',
    'Dissonances kept as printed: in bars 6, 8, 14 and 16 the manuals play G natural (g4, g5) over the pedal Gb3 (flats printed at the start of each bar); in bars 41 and 49 the pedal Db3 is held under d4/d5 on beat 3.',
    'Bars 1-5 and 11-13 LH chord 3 = <c4 eb4 f#4>: Eb4 and F#4 are printed side by side (a second); confirmed on the sharper p14 scan.',
    'Bar 25 LH: three groups of b3 d4 f4 ab4, then c#4 d4 g4 d4 (sharp printed before the first note). Soft scan; read from the ledger counts.',
    'Bar 26 and bar 34 LH: no rests are printed on beats 2 and 4 (the 16th line passes to the RH lower voice); written as rests. Bar 34: LH g#3 a3 c4 eb4 | f#3 a3 c4 d4; RH lower voice bb4 a4 g#4 a4 twice (the natural and sharp are printed once and carry through the bar; the b has no accidental, so it is Bb).',
    'Bar 27: LH beat 1 = <c4 eb4> (two heads, on the C4 and E4 ledgers); RH lower voice is a 16th rest and three 16ths on each beat (g4 ab4 g4, f4 ab4 f4, eb4 g4 eb4, d4 f4 d4) under the whole c5.',
    'Uncertain: bar 20 RH, a dot after the beat-2 f4 on the soft scan is read as a speck (a dotted quarter would overfill the bar). Bar 50 RH beats 3-4 top notes read f#5: the heads sit slightly high but on the F5 line, which matches the D7 harmony.',
    'Bar 43 (and 50) LH chords differ from the parallel bar 10: <d3 a3 c4>, <a3 c4 f#4>, <a3 c4 d4>, <d3 a3 c4>, checked at pixel level. Bar 51: RH top notes eb6 (third ledger) and d6; LH beat 1 = <g3 bb3>. Bar 52 LH beat 1 = <bb3 d4 g4> in treble clef.',
    'Not modelled: slurs, staccato dots and tenuto lines (RH lower voice in bars 21, 23, 54; pedal in bars 9-10 and 42), and the printed fingering 2 1 in bars 10, 17 and 51. Note values are as printed.',
  ],
};
