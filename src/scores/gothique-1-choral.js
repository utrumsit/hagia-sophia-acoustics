// Léon Boëllmann, Suite gothique Op. 25 (Durand, Paris 1895): I. Introduction–Choral.
// Transcribed from the scan (pp. 2-3), 45 bars, C minor, alla breve, Maestoso (half = 50).
export default {
  title: 'Suite gothique: I. Introduction–Choral',
  meter: [{ bar: 1, sig: '2/2' }],
  tempo: [{ bar: 1, bpm: 50, unit: '2' }],
  manuals: [
    { bar: 1, rh: 'great', lh: 'great', ped: 'pedal' },
    { bar: 9, rh: 'swell', lh: 'swell' },
    { bar: 17, rh: 'great', lh: 'great' },
    { bar: 24, rh: 'swell', lh: 'swell' },
    { bar: 31, rh: 'great', lh: 'great' },
    { bar: 43, rh: 'swell', lh: 'swell' },
  ],
  parts: {
    rh: `
% bar 1 (G.P.R. fff)
<eb5 g5 c6 eb6>:2 <c5 eb5>:2 |
% bar 2
<bb4 g5>:4 <c5 ab5> <d5 f5 bb5>:2 // eb5:2 s:2 |
% bar 3
c6:1 // g5:2 ab5:2 // c5:1 |
% bar 4 (breath)
<bb4 d5 g5 bb5>:1 |
% bar 5
g5:4 <f5 ab5> <g5 bb5>:2 // eb5:1 |
% bar 6
<eb5 c6>:4 <f5 d6> <g5 eb6>:2 |
% bar 7
d6:2 c6:2 // f#5:1 |
% bar 8 (fermata)
<eb5 g5 eb6>:1 |
% bar 9 (Récit p)
<eb4 g4 c5 eb5>:2 eb4:2~ |
% bar 10
g4:4 ab4 bb4:2 // eb4:2 d4:2 |
% bar 11
c5:1 // g4:2 ab4:2 // c4:1 |
% bar 12 (breath)
<d4 g4 bb4>:1 |
% bar 13
<eb4 g4>:4 <f4 ab4> <g4 bb4>:2~ |
% bar 14
<g4 c5>:4 <f4 d5> <g4 eb5>:2 |
% bar 15
d5:2 c5:2 // f#4:1 |
% bar 16 (fermata)
<g4 eb5>:1 |
% bar 17 (G.P.R. fff)
<d5 bb5>:2 <eb5 c6>:2~ // g5:1 |
% bar 18
c6:4 eb6 eb6 d6 // <eb5 ab5>:2 eb5:4 d5:4 |
% bar 19
<eb5 g5 eb6>:1~ |
% bar 20
<eb5 eb6>:2 <d5 d6>:2 // g5:1 |
% bar 21
<c5 c6>:2 <bb4 bb5>:2 // eb5:1~ |
% bar 22
<ab4 ab5>:2. <g4 g5>:4 // eb5:2 d5:2 |
% bar 23 (fermata)
<g4 bb4 eb5 g5>:1 |
% bar 24 (Récit p)
<g4 bb4>:2 c5:2~ |
% bar 25
c5:4 eb5 eb5 d5 // f4:2 ab4:2 |
% bar 26
<g4 eb5>:1~ |
% bar 27
eb5:2 d5:2 // g4:1 |
% bar 28
c5:2 bb4:2 // eb4:1~ |
% bar 29
ab4:1 // eb4:2 d4:2 |
% bar 30 (fermata)
<e4 g4>:1 |
% bar 31 (G.P.R. fff)
g5:2 ab5:2 // c5:1 |
% bar 32
g5:4 f5 eb5:2 // <b4 d5>:2 c5:2 |
% bar 33
<bb4 f5>:2 <g4 eb5>:2 |
% bar 34 (breath)
<f4 ab4 c5>:1 |
% bar 35
<g5 c6>:2 <f5 db6>:2 |
% bar 36
c6:4 bb5 ab5:2 // e5:2 f5:2 // c5:1 |
% bar 37
<d5 g5>:2 <c5 eb5>:2~ |
% bar 38
f5:1 // c5:2 d5:2 // ab4:1 |
% bar 39
<c5 eb5 g5>:1~ |
% bar 40
g5:1~ // <b4 d5>:2 <a4 c5>:2 |
% bar 41
<b4 d5 g5>:1~ |
% bar 42
<b4 d5 g5>:4 r:4 r:2 |
% bar 43 (Récit p, Rall.)
<c4 eb4 g4>:1~ |
% bar 44
g4:1~ // <b3 d4>:2 <a3 c4>:2 |
% bar 45 (fermata, decrescendo)
<b3 d4 g4>:1 |
`,
    lh: `
% bar 1
<c4 eb4 g4 c5>:2 <c4 eb4>:2 |
% bar 2
<bb3 g4>:4 <c4 ab4> <d4 f4 bb4>:2 // eb4:2 s:2 |
% bar 3
g4:2 <f4 ab4>:2 // c4:1 |
% bar 4
<bb3 d4 g4>:1 |
% bar 5 (printed eb4 in the beat-1 chord doubles the whole eb4: omitted)
g4:4 <f4 ab4> <g4 bb4>:2 // eb4:1 |
% bar 6
<eb4 c5>:4 <f4 d5> <g4 eb5>:2 |
% bar 7
d5:2 c5:2 // f#4:1 |
% bar 8
<bb3 eb4 g4 bb4>:1 |
% bar 9
c4:1 // c3:2 bb3:4 ab3:4 |
% bar 10
<g3 bb3>:2 <f3 ab3>:2 |
% bar 11
<eb3 g3>:2 <f3 ab3>:2 |
% bar 12
<g3 bb3>:1 |
% bar 13 (printed eb4 at beat 2 doubles the whole eb4: omitted)
eb4:1~ // eb3:2 s:4 d4:4 |
% bar 14
<c4 eb4>:2. bb3:4 |
% bar 15
<a3 c4>:2 <ab3 d4>:2 |
% bar 16
<eb3 bb3 eb4>:1 |
% bar 17
<d4 bb4>:2 <eb4 c5>:2~ // g4:1 |
% bar 18
<eb4 c5>:2 <ab4 bb4>:2 // f4:1 |
% bar 19
<eb4 g4 bb4>:1~ |
% bar 20
g4:1 // <eb4 c5>:2 d4:2 |
% bar 21
<c4 eb4 ab4>:2~ <bb3 eb4>:2~ |
% bar 22
<bb3 f4>:1~ |
% bar 23
<bb3 eb4>:1 |
% bar 24
d4:2 eb4:2~ // g3:2 c4:4 bb3:4 |
% bar 25
eb4:2 bb3:2 // ab3:2 f3:2 |
% bar 26
eb4:1~ // eb3:2 d4:2 |
% bar 27
eb4:1 // c4:2 bb3:2 |
% bar 28
c4:1~ // ab3:2 g3:2 |
% bar 29
c4:2 bb3:2 // f3:1 |
% bar 30
<c3 g3 c4>:1 |
% bar 31
g4:2 ab4:2 // c4:1 |
% bar 32
g4:1 // d4:2 <c4 eb4>:2 |
% bar 33
<db4 f4>:2 <bb3 eb4>:2 |
% bar 34
<ab3 c4>:1 |
% bar 35
<g4 bb4 c5>:2 <f4 ab4 db5>:2 |
% bar 36
c5:4 bb4 ab4:2 // e4:2 f4:2 |
% bar 37 (printed half g4 at beat 1 doubles the whole g4: omitted)
d4:2 <c4 eb4>:2~ // g4:1 |
% bar 38
<c4 f4>:1~ |
% bar 39
<c4 eb4 g4>:1~ |
% bar 40
g4:1~ // d4:2 eb4:2 |
% bar 41
<d4 g4>:1~ |
% bar 42 (R. SW. p at beat 3: bass clef)
<d4 g4>:4 r:4 s:2 // @swell s:2 g3:2~ |
% bar 43
g3:1~ // r:2 g2:2~ |
% bar 44
g3:2 eb3:2 // g2:1~ |
% bar 45 (fermata)
<g2 g3>:1 |
`,
    ped: `
% bar 1-4
<c3 c4>:2 <bb2 bb3>:4 <ab2 ab3>:4 | <g2 g3>:2 <f2 f3> | <eb2 eb3>:2 <f2 f3> | <g2 g3>:1 |
% bar 5-8
eb2:2 eb3:4 d3:4 | c3:2. bb2:4 | a2:2 ab2:2 | eb2:1 |
% bar 9-16 (Récit: pedal silent)
r:1 | r:1 | r:1 | r:1 | r:1 | r:1 | r:1 | r:1 |
% bar 17-23
g2:2 c3:4 bb2:4 | ab2:2 bb2:2 | eb2:2 d3:2 | c3:2 bb2:2 | ab2:2 g2:2 | f2:2 bb2:2 | eb2:1 |
% bar 24-30 (Récit: pedal silent)
r:1 | r:1 | r:1 | r:1 | r:1 | r:1 | r:1 |
% bar 31-34
e2:2 f2:2 | g2:2 c3:2 | db2:2 eb2:2 | f2:1 |
% bar 35-38
e2:2 f2:2 | g2:2 ab2:2 | bb2:2 c3:2~ | c3:2 ab2:2 |
% bar 39-42
r:2 g3:2~ // g2:1~ | g3:1~ // g2:1~ | g3:1~ // g2:1~ | <g2 g3>:4 r:4 r:2 |
% bar 43-45 (pedal silent; fermata on the last rest)
r:1 | r:1 | r:1 |
`,
  },
  holds: [
    { bar: 5, beat: 1, sec: 0.25 }, // breath comma after bar 4
    { bar: 9, beat: 1, sec: 1.2 }, // fermata, bar 8
    { bar: 13, beat: 1, sec: 0.25 }, // breath comma after bar 12
    { bar: 17, beat: 1, sec: 1.0 }, // fermata, bar 16
    { bar: 24, beat: 1, sec: 1.2 }, // fermata, bar 23
    { bar: 31, beat: 1, sec: 1.0 }, // fermata, bar 30
    { bar: 35, beat: 1, sec: 0.25 }, // breath comma after bar 34
    { bar: 46, beat: 1, sec: 1.5 }, // final fermata, bar 45
  ],
  rit: [{ bar: 43, toBar: 46, factor: 0.7 }],
  registration: [
    { bar: 1, type: 'preset', preset: 'tutti' },
    // Récit p: hands on the swell, box nearly closed; pedal rests.
    { bar: 9, type: 'swell', value: 0.38 },
    { bar: 17, type: 'preset', preset: 'tutti' },
    { bar: 24, type: 'swell', value: 0.38 },
    { bar: 31, type: 'preset', preset: 'tutti' },
    // R. SW. p from bar 42 beat 3 (the LH entry), then the final hairpin.
    { bar: 42, beat: 2, type: 'swell', value: 0.38 },
    { bar: 45, beat: 1.5, type: 'swell', value: 0.35 },
    { bar: 45, beat: 2, type: 'swell', value: 0.32 },
    { bar: 45, beat: 2.5, type: 'swell', value: 0.3 },
  ],
  notes: [
    'Complete: all 45 bars of the movement are transcribed (pp. 2-3 of the scan), each checked a second time against a zoomed crop with pitch guides.',
    'Manuals follow the printed indications: G.P.R. fff (bars 1-8, 17-23, 31-42 beat 2) on the great with the tutti; R. SW. p (bars 9-16, 24-30, 42 beat 3 to the end) on the swell with the box nearly closed. The pedal rests in every Récit passage.',
    'Unisons dropped: bar 5 (both hands print a quarter eb doubling the held whole eb), bar 13 LH (quarter eb4 at beat 2 doubles the held whole eb4), bar 37 LH (half g4 at beat 1 doubles the whole g4).',
    'Bar 1-4 pedal octaves are written at printed pitch; c4, bb3 and ab3 in bar 1 lie above the pedal compass and are folded down by the player (they then merge with the lower octave).',
    'Ties versus slurs: bar 19 LH bb4 to bar 20 c5 is a slur (only eb4 and g4 are tied); bar 18 RH arcs other than c6 and eb5 are slurs; bar 13 RH g4 is tied into bar 14 beat 1.',
    'Bar 17 RH beat 1 read as <d5 bb5> (doubling the LH <d4 bb4>), not c6: the head sits in the space above the A5 ledger with no ledger through it.',
    'Bar 9 LH lower voice printed as c3 (half), then bb3 and ab3 (quarters, stems down): an octave leap that is in the print, kept as written.',
    'Bar 40 LH beat 3 read as eb4 (no accidental printed; head on the E4 line), giving an A-C-Eb-G neighbour chord over the G pedal; bar 44 repeats it an octave lower (eb3).',
    'Bars 39-45 sustain a dominant pedal (G); the movement ends on a G major chord with a fermata and "Enchaînez" (go straight on into the Menuet). Breath commas after bars 4, 12 and 34 are short holds; fermatas at bars 8, 16, 23, 30 and 45.',
    'Rall. is printed over bar 43; modelled as a slowdown to 0.7 of the speed by the end. The final hairpin (decrescendo, bar 45) is a small swell-box closing within 0.38-0.30.',
    'Known compiler limit worked around: bar 20 LH is written as g4:1 // <eb4 c5>:2 d4:2 (same sound as the printed chords) so that the bar 21 eb4 tie resolves.',
  ],
};
