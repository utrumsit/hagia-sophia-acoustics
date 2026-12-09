/**
 * 2nd-Generation Real-Time Physical Modeling Cathedral Pipe Organ AudioWorkletProcessor
 *
 * Synthesized 100% from first-principles acoustic physics (zero audio samples,
 * zero OscillatorNodes, zero canned patches):
 *
 *   Outputs: 1 output with 6 independent mono channels (outputChannelCount: [6]):
 *     ch 0: pedal_left     (Pedal C-side tower)
 *     ch 1: great_left     (Great Grand-Orgue C-side chest)
 *     ch 2: swell_center   (Swell Récit Expressif post-louver shutters)
 *     ch 3: great_right    (Great Grand-Orgue C#-side chest)
 *     ch 4: pedal_right    (Pedal C#-side tower)
 *     ch 5: console_action (Pure modal physical synthesis of wooden tracker
 *                           pallet key-clicks, pedal thumps, & stop drawknob clunks)
 *
 *   Physical Engine Upgrades (Gen 2):
 *     1. High-Q 2nd-order frequency-scaled Kirchhoff-Helmholtz wall-loss & (ka)^2
 *        open-end bore filter with exact analytic phase & magnitude compensation at f0
 *     2. Nonlinear Bernoulli orifice / labium jet-sheet radiation + dual-port open-end
 *        dipole radiation (open metal pipes) & pure symmetric mouth radiation (stopped
 *        wooden Bourdons & Soubasses) + 1-pole scale radiation impedance filter
 *     3. Authentic jet-edge attack dynamics: crisp tracker speech, early mouth-chiff
 *        precursor, early 2nd/3rd-harmonic bloom lead (6–22 ms), and transient pitch
 *        pull-in (~10–16 cents settling smoothly into exact steady-state pitch)
 *     4. Per-pipe turbulent air-jet "living breath" micro-modulation (0.6–3.2 Hz
 *        non-periodic filtered turbulence in jet velocity & labium/slit clearance)
 *     5. French Cavaillé-Coll beating brass reeds (Trompette 8', Hautbois 8',
 *        Bombarde 16') with squared Bernoulli inverse-slit shallot pulse out to H16+
 *        and 3-formant conical brass horn radiation
 *     6. Windchest bellows spring-mass-damper dynamics, mechanical Swell Tremulant,
 *        and clean linear headroom (soft-limiting only above 0.78).
 */

// Load guard (see the constructor): process() taking more than LOAD_HIGH of real time for a
// second lowers the number of pipes allowed to sound; ten calm seconds start raising it again.
// Full organ needs about 0.18 on an idle laptop core, so 0.5 means something is badly wrong.
const LOAD_HIGH = 0.5;
const LOAD_LOW = 0.3;
const LOAD_MIN_VOICES = 64;
const LOAD_VOICE_STEP_DOWN = 24;
const LOAD_VOICE_STEP_UP = 8;
const LOAD_CALM_WINDOWS = 10;

// Open pipes have a DC blocker in the bore loop. Its phase lead cancels the loop delay near
// 0.04 f0, which gives the loop a second resonance there, passed at DC_MODE_GAIN with the usual
// corner of 0.01 f0. The bore filters must pass the fundamental at least DC_MODE_MARGIN more
// strongly than that, or the pipe locks onto the resonance and speaks a buzz at about 1/25 of its
// pitch (C7 of the 2' sounded 326 Hz instead of 8372 Hz). The corner is raised where needed
// (see the bore DC blocker in the pipe setup).
const DC_MODE_GAIN = 0.9694;
const DC_MODE_MARGIN = 0.010;

const STOP_DEFS = {
  // === GREAT (Grand-Orgue) ===
  great_montre16: {
    division: 'great',
    name: "Montre 16'",
    type: 'flue_open',
    ratio: 0.5,
    boreCut1: 6.5,
    boreCut2: 15.0,
    radCut: 11.0,
    dipoleMix: 0.05,
    jetDrive: 1.46,
    jetK: 0.946,
    oddOnly: false,
    chiffAmt: 0.42,
    chiffRatio: 2.58,
    bloomAmt: 0.28,
    pullCents: -14.5,
    breathNoise: 0.014,
    livingAmp: 0.013,
    livingK: 0.006,
    speechBase: 0.022,
    gain: 0.30,
    windDraw: 1.9,
    detuneSpread: 0.4,
  },
  great_principal8: {
    division: 'great',
    name: "Principal 8'",
    type: 'flue_open',
    ratio: 1.0,
    boreCut1: 7.2,
    boreCut2: 16.5,
    radCut: 16.5,
    dipoleMix: 0.03,
    jetDrive: 1.46,
    jetK: 0.946,          // Exact Principal slope H1..H16 within ~1.5 dB!
    oddOnly: false,
    chiffAmt: 0.44,
    chiffRatio: 2.68,
    bloomAmt: 0.62,
    pullCents: -14.5,
    breathNoise: 0.014,
    livingAmp: 0.013,
    livingK: 0.006,
    speechBase: 0.019,
    gain: 0.30,
    windDraw: 1.0,
    detuneSpread: 0.4,
  },
  great_flute8: {
    division: 'great',
    name: "Flûte Harmonique 8'",
    type: 'flue_open',
    ratio: 1.0,
    boreCut1: 5.8,
    boreCut2: 13.0,
    radCut: 18.0,
    dipoleMix: 0.02,
    jetDrive: 1.44,
    jetK: 0.655,          // Warm copper flute: H2 -9.5dB, H3 -18dB, H4 -26.5dB...
    oddOnly: false,
    chiffAmt: 0.32,
    chiffRatio: 2.25,
    bloomAmt: 0.11,
    pullCents: -14.5,
    breathNoise: 0.016,
    livingAmp: 0.014,
    livingK: 0.018,
    speechBase: 0.018,
    gain: 0.34,
    windDraw: 1.15,
    detuneSpread: 0.4,
  },
  great_prestant4: {
    division: 'great',
    name: "Prestant 4'",
    type: 'flue_open',
    ratio: 2.0,
    boreCut1: 6.8,
    boreCut2: 15.5,
    radCut: 13.5,
    dipoleMix: 0.03,
    jetDrive: 1.46,
    jetK: 0.928,          // Crisp octave Principal slope: H2 -3.5dB, H3 -7.5dB, H4 -12dB...
    oddOnly: false,
    chiffAmt: 0.44,
    chiffRatio: 2.72,
    bloomAmt: 0.56,
    pullCents: -14.5,
    breathNoise: 0.014,
    livingAmp: 0.013,
    livingK: 0.007,
    speechBase: 0.016,
    gain: 0.24,
    windDraw: 0.65,
    detuneSpread: 0.45,
  },
  great_doublette2: {
    division: 'great',
    name: "Doublette 2'",
    type: 'flue_open',
    ratio: 4.0,
    boreCut1: 6.2,
    boreCut2: 14.0,
    radCut: 9.0,
    dipoleMix: 0.04,
    jetDrive: 1.46,
    jetK: 0.925,
    oddOnly: false,
    chiffAmt: 0.42,
    chiffRatio: 2.75,
    bloomAmt: 0.28,
    pullCents: -13.5,
    breathNoise: 0.013,
    livingAmp: 0.012,
    livingK: 0.007,
    speechBase: 0.014,
    gain: 0.18,
    windDraw: 0.40,
    detuneSpread: 0.5,
  },
  great_pleinjeu: {
    division: 'great',
    name: 'Plein-Jeu IV',
    type: 'mixture',
    ranks: [4.0, 6.0, 8.0, 12.0],
    boreCut1: 6.2,
    boreCut2: 14.0,
    radCut: 9.0,
    dipoleMix: 0.04,
    jetDrive: 1.46,
    jetK: 0.92,
    oddOnly: false,
    chiffAmt: 0.34,
    chiffRatio: 2.7,
    bloomAmt: 0.24,
    pullCents: -12.0,
    breathNoise: 0.010,
    livingAmp: 0.012,
    livingK: 0.007,
    speechBase: 0.013,
    gain: 0.095,
    windDraw: 0.95,
    detuneSpread: 0.7,
  },
  great_trompette8: {
    division: 'great',
    name: "Trompette 8'",
    type: 'reed',
    ratio: 1.0,
    boreCut1: 7.5,
    boreCut2: 17.0,
    reedDrive: 1.44,
    jetK: 0.960,          // Blazing Cavaillé-Coll brass shallot pulse -> rich H1..H16+!
    // 3-formant Cavaillé-Coll French flared brass horn
    formant1: [1350, 1.45, 1.35],
    formant2: [2400, 1.50, 1.95],
    formant3: [3750, 1.65, 1.65],
    hornLpHz: 7500,
    directMix: 0.72,
    livingAmp: 0.012,
    livingK: 0.0028,
    speechBase: 0.015,
    gain: 0.22,
    windDraw: 1.45,
    detuneSpread: 0.5,
  },

  // === SWELL (Récit Expressif) ===
  swell_bourdon8: {
    division: 'swell',
    name: "Bourdon 8'",
    type: 'flue_stopped', // Closed wooden flue -> pure odd harmonics + subtle wood asymmetry!
    ratio: 1.0,
    boreCut1: 7.0,
    boreCut2: 15.5,
    radCut: 20.0,
    dipoleMix: 0.0,
    jetDrive: 1.44,
    jetK: 0.858,          // Exact odd harmonic series: H3 -12dB, H5 -23.5dB, H7 -34dB!
    oddOnly: true,
    woodAsym: 0.30,       // Authentic wooden mouth asymmetry -> H2 ~ -26 dB, H4 ~ -34 dB!
    chiffAmt: 0.48,
    chiffRatio: 3.02,     // Twelfth-harmonic Bourdon chiff!
    bloomAmt: 0.58,
    pullCents: -14.5,
    breathNoise: 0.015,
    livingAmp: 0.013,
    livingK: 0.008,
    speechBase: 0.019,
    gain: 0.35,
    windDraw: 0.85,
    detuneSpread: 0.4,
  },
  swell_gambe8: {
    division: 'swell',
    name: "Viole de Gambe 8'",
    type: 'flue_open',
    ratio: 1.0,
    boreCut1: 8.5,        // Narrow string scale: keen rosinous upper partials
    boreCut2: 19.0,
    radCut: 22.0,
    dipoleMix: 0.02,
    jetDrive: 1.46,
    jetK: 0.980,          // Keen string slope: H2 -1.4dB, H3 -3.0dB, H4 -5.2dB, H5 -7.8dB!
    oddOnly: false,
    chiffAmt: 0.42,
    chiffRatio: 2.95,
    bloomAmt: 0.72,
    pullCents: -14.5,
    breathNoise: 0.017,
    livingAmp: 0.013,
    livingK: 0.0022,
    speechBase: 0.018,
    gain: 0.34,
    windDraw: 0.75,
    detuneSpread: 0.4,
  },
  swell_celeste8: {
    division: 'swell',
    name: "Voix Céleste 8'",
    type: 'flue_open',
    ratio: 1.0,
    celesteCents: 5.2,    // Tuned +5.2 cents sharp -> lush acoustic wave-beating with Gambe!
    boreCut1: 7.8,
    boreCut2: 17.5,
    radCut: 13.5,
    dipoleMix: 0.03,
    jetDrive: 1.46,
    jetK: 0.974,
    oddOnly: false,
    chiffAmt: 0.35,
    chiffRatio: 2.9,
    bloomAmt: 0.36,
    pullCents: -15.0,
    breathNoise: 0.017,
    livingAmp: 0.013,
    livingK: 0.0035,
    speechBase: 0.022,
    gain: 0.22,
    windDraw: 0.75,
    detuneSpread: 0.35,
  },
  swell_flute4: {
    division: 'swell',
    name: "Flûte Octaviante 4'",
    type: 'flue_open',
    ratio: 2.0,
    boreCut1: 5.4,
    boreCut2: 12.0,
    radCut: 9.5,
    dipoleMix: 0.02,
    jetDrive: 1.40,
    jetK: 0.695,
    oddOnly: false,
    chiffAmt: 0.34,
    chiffRatio: 2.28,
    bloomAmt: 0.11,
    pullCents: -15.0,
    breathNoise: 0.016,
    livingAmp: 0.014,
    livingK: 0.018,
    speechBase: 0.016,
    gain: 0.26,
    windDraw: 0.65,
    detuneSpread: 0.4,
  },
  swell_hautbois8: {
    division: 'swell',
    name: "Hautbois 8'",
    type: 'reed',
    ratio: 1.0,
    boreCut1: 7.0,
    boreCut2: 15.5,
    reedDrive: 1.44,
    jetK: 0.918,          // Expressive nasal oboe pulse (peaked H4-H5, smooth treble rolloff)
    // 3-formant expressive nasal French Hautbois (strong 1.1-1.6 kHz peak, smooth rolloff >2.2 kHz)
    formant1: [1180, 2.35, 2.45],
    formant2: [1580, 2.55, 2.50],
    formant3: [2200, 2.40, 0.72],
    hornLpHz: 2650,
    directMix: 0.76,
    livingAmp: 0.012,
    livingK: 0.0048,
    speechBase: 0.018,
    gain: 0.22,
    windDraw: 0.95,
    detuneSpread: 0.45,
  },

  // === PEDAL (Pédale) ===
  pedal_soubasse32: {
    division: 'pedal',
    name: "Soubasse 32'",
    type: 'flue_stopped',
    ratio: 0.25,          // C2 (MIDI 36) -> 16.35 Hz; C3 (MIDI 48) -> 32.70 Hz
    boreCut1: 7.4,
    boreCut2: 16.5,
    radCut: 20.0,
    dipoleMix: 0.0,
    jetDrive: 1.44,
    jetK: 0.878,          // H3 ~ -10.5dB, H5 ~ -21dB, H7 ~ -31dB!
    oddOnly: true,
    woodAsym: 0.34,       // H2 ~ -24 dB, H4 ~ -33 dB!
    chiffAmt: 0.42,
    chiffRatio: 3.0,
    bloomAmt: 0.14,
    pullCents: -14.5,
    breathNoise: 0.014,
    livingAmp: 0.013,
    livingK: 0.007,
    speechBase: 0.028,
    gain: 0.42,
    windDraw: 3.2,
    detuneSpread: 0.3,
  },
  pedal_contrebasse16: {
    division: 'pedal',
    name: "Contrebasse 16'",
    type: 'flue_open',
    ratio: 0.5,
    boreCut1: 6.5,
    boreCut2: 14.5,
    radCut: 10.5,
    dipoleMix: 0.05,
    jetDrive: 1.46,
    jetK: 0.940,
    oddOnly: false,
    chiffAmt: 0.38,
    chiffRatio: 2.48,
    bloomAmt: 0.26,
    pullCents: -15.0,
    breathNoise: 0.014,
    livingAmp: 0.013,
    livingK: 0.006,
    speechBase: 0.026,
    gain: 0.38,
    windDraw: 2.4,
    detuneSpread: 0.35,
  },
  pedal_soubasse16: {
    division: 'pedal',
    name: "Soubasse 16'",
    type: 'flue_stopped',
    ratio: 0.5,
    boreCut1: 6.0,
    boreCut2: 13.5,
    radCut: 13.0,
    dipoleMix: 0.0,
    jetDrive: 1.42,
    jetK: 0.908,
    oddOnly: true,
    woodAsym: 0.105,
    chiffAmt: 0.42,
    chiffRatio: 3.0,
    bloomAmt: 0.16,
    pullCents: -15.0,
    breathNoise: 0.014,
    livingAmp: 0.013,
    livingK: 0.008,
    speechBase: 0.025,
    gain: 0.40,
    windDraw: 1.9,
    detuneSpread: 0.35,
  },
  pedal_principal8: {
    division: 'pedal',
    name: "Principal 8'",
    type: 'flue_open',
    ratio: 1.0,
    boreCut1: 6.6,
    boreCut2: 15.0,
    radCut: 11.0,
    dipoleMix: 0.05,
    jetDrive: 1.46,
    jetK: 0.944,
    oddOnly: false,
    chiffAmt: 0.42,
    chiffRatio: 2.64,
    bloomAmt: 0.30,
    pullCents: -15.0,
    breathNoise: 0.014,
    livingAmp: 0.013,
    livingK: 0.006,
    speechBase: 0.020,
    gain: 0.30,
    windDraw: 1.2,
    detuneSpread: 0.4,
  },
  pedal_bombarde16: {
    division: 'pedal',
    name: "Bombarde 16'",
    type: 'reed',
    ratio: 0.5,
    boreCut1: 7.5,
    boreCut2: 17.0,
    reedDrive: 1.44,
    jetK: 0.960,          // Massive pedal brass constriction -> dense H1..H16+!
    // 3-formant thunderous French Pedal Bombarde
    formant1: [340, 1.25, 1.30],
    formant2: [740, 1.40, 1.95],
    formant3: [1350, 1.55, 2.25],
    hornLpHz: 4200,
    directMix: 0.64,
    livingAmp: 0.0085,
    livingK: 0.0018,
    speechBase: 0.018,
    gain: 0.26,
    windDraw: 2.8,
    detuneSpread: 0.4,
  },
};

// How far the peak hold may sit above the peak a polarity really reached in its last
// half-cycle before the waveshaper is normalised to that peak instead (see processBlock).
const PEAK_GUARD_TOLERANCE = 1.01;
// A key struck again while its pipe is still releasing only takes that pipe over if its pallet
// has not closed further than this (the pipe is in effect still speaking). Below it the pipe
// gets a fresh voice and the old one finishes its release (see _spawnOrReengagePipe).
const REENGAGE_MIN_VALVE = 0.5;
// A/B switches for the two speech fixes (message `set_speech_fixes { peakGuard, restrike }`),
// both on by default. Off reproduces the old behaviour, for listening comparisons and the
// test harness (tools/audio-harness).
let peakGuardEnabled = true;
let restrikeEnabled = true;

function fastHash(n) {
  let x = (n ^ 0x5bf03635) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = x ^ (x >>> 16);
  return ((x >>> 0) / 4294967296) * 2.0 - 1.0; // [-1, 1]
}

/** Bus limiter: linear up to 0.78, then a tanh knee that never exceeds 1. A safety net: see gBus. */
function softLimit(x) {
  const ax = Math.abs(x);
  if (ax <= 0.78) return x;
  return Math.sign(x) * (0.78 + 0.22 * Math.tanh((ax - 0.78) / 0.22));
}

function midiToFreq(midi) {
  return 440.0 * Math.pow(2.0, (midi - 69) / 12.0);
}

/**
 * Exact zone routing (0..4) matching src/pipe-layout.js getZoneIndexForNote():
 *   0: pedal_left   (pedal, even MIDI)
 *   1: great_left   (great, even MIDI)
 *   2: swell_center (swell)
 *   3: great_right  (great, odd MIDI)
 *   4: pedal_right  (pedal, odd MIDI)
 */
function getZoneIndex(division, midi) {
  if (division === 'swell') return 2;
  const isLeft = (midi & 1) === 0;
  if (division === 'pedal') return isLeft ? 0 : 4;
  return isLeft ? 1 : 3;
}

/**
 * Pure modal physical synthesizer for mechanical console action (Channel 5):
 * wooden tracker pallet key-click / keybed thump & carved oak stop drawknob clunk.
 * Zero audio samples — pure 2-mode damped spring-mass resonators!
 */
class MechanicalActionVoice {
  constructor() {
    this.active = false;
    this.age = 0;
    this.maxAge = 1600;
    this.m1Y1 = 0; this.m1Y2 = 0; this.m1A1 = 0; this.m1A2 = 0;
    this.m2Y1 = 0; this.m2Y2 = 0; this.m2A1 = 0; this.m2A2 = 0;
    this.noiseAmp = 0;
    this.noiseDecay = 0.96;
    this.rng = 135792468;
  }

  trigger(kind, fs, seed) {
    this.active = true;
    this.age = 0;
    this.m1Y1 = 0; this.m1Y2 = 0;
    this.m2Y1 = 0; this.m2Y2 = 0;
    this.rng = (seed * 2654435761) >>> 0 || 987654321;

    const jitter = 1.0 + fastHash(seed) * 0.06;
    let f1 = 155 * jitter;
    let r1 = Math.exp(-1.0 / (0.011 * fs));
    let g1 = 0.095;
    let f2 = 1180 * jitter;
    let r2 = Math.exp(-1.0 / (0.0045 * fs));
    let g2 = 0.060;
    let nAmp = 0.045;
    let nDec = Math.exp(-1.0 / (0.0025 * fs));
    this.maxAge = Math.floor(0.055 * fs);

    if (kind === 'pedal_down') {
      f1 = 96 * jitter;
      r1 = Math.exp(-1.0 / (0.016 * fs));
      g1 = 0.145;
      f2 = 520 * jitter;
      r2 = Math.exp(-1.0 / (0.007 * fs));
      g2 = 0.070;
      nAmp = 0.055;
      this.maxAge = Math.floor(0.075 * fs);
    } else if (kind === 'key_up') {
      f1 = 185 * jitter;
      r1 = Math.exp(-1.0 / (0.007 * fs));
      g1 = 0.036;
      f2 = 860 * jitter;
      r2 = Math.exp(-1.0 / (0.0035 * fs));
      g2 = 0.026;
      nAmp = 0.020;
      this.maxAge = Math.floor(0.035 * fs);
    } else if (kind === 'stop_clunk') {
      f1 = 215 * jitter;
      r1 = Math.exp(-1.0 / (0.018 * fs));
      g1 = 0.16;
      f2 = 690 * jitter;
      r2 = Math.exp(-1.0 / (0.009 * fs));
      g2 = 0.10;
      nAmp = 0.075;
      nDec = Math.exp(-1.0 / (0.004 * fs));
      this.maxAge = Math.floor(0.09 * fs);
    }

    const w1 = (2 * Math.PI * f1) / fs;
    const w2 = (2 * Math.PI * f2) / fs;
    this.m1A1 = -2 * r1 * Math.cos(w1);
    this.m1A2 = r1 * r1;
    this.m2A1 = -2 * r2 * Math.cos(w2);
    this.m2A2 = r2 * r2;
    this.noiseAmp = nAmp;
    this.noiseDecay = nDec;

    this.m1Y1 = g1 * r1 * Math.sin(w1);
    this.m2Y1 = g2 * r2 * Math.sin(w2);
  }

  processSample() {
    this.age++;
    let x = this.rng;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    this.rng = x >>> 0;
    const n = (((x >>> 0) / 2147483648.0) - 1.0) * this.noiseAmp;
    this.noiseAmp *= this.noiseDecay;

    const y1 = -this.m1A1 * this.m1Y1 - this.m1A2 * this.m1Y2;
    this.m1Y2 = this.m1Y1;
    this.m1Y1 = y1;

    const y2 = -this.m2A1 * this.m2Y1 - this.m2A2 * this.m2Y2;
    this.m2Y2 = this.m2Y1;
    this.m2Y1 = y2;

    if (this.age >= this.maxAge) {
      this.active = false;
    }
    return y1 + y2 + n * 0.45;
  }
}

/**
 * Single 2nd-generation physical organ pipe voice (pool-allocated, zero GC).
 */
class PhysicalPipe {
  constructor(bufSize) {
    this.bufSize = bufSize;
    this.mask = bufSize - 1;
    this.delayBuf = new Float32Array(bufSize);
    this.active = false;
    this.reset();
  }

  reset() {
    this.active = false;
    this.releasing = false;
    this.keyId = '';
    this.division = 'great';
    this.zoneIndex = 1;
    this.type = 'flue_open';
    this.wIdx = 0;

    // Acoustic bore & 2nd-order Kirchhoff-Helmholtz filter state
    this.freq = 261.63;
    this.baseDelay = 100.0;
    this.topTapDelay = 50.0;
    this.dipoleMix = 0.0;
    this.lp1A = 0.35; this.lp1S = 0;
    this.lp2A = 0.15; this.lp2S = 0;
    this.dispC = 0.0; this.dispX1 = 0; this.dispY1 = 0;
    this.reflSign = 1.0;

    // Nonlinear Bernoulli jet/shallot orifice & 1-pole scale impedance filter
    this.jetK = 0.94;
    this.oddOnly = false;
    this.woodAsym = 0.0;
    this.radLpA = 0.5;
    this.radLpS1 = 0;
    this.radGainComp = 1.0;

    // Bore internal DC blocker & output DC blocker
    this.boreDcX1 = 0; this.boreDcY1 = 0; this.boreDcR = 0.995;
    this.dcX1 = 0; this.dcY1 = 0;
    this.lastOut = 0;
    this.prevLivingWind = 1.0;
    this.rmsEst = 0;
    this.senseA = 0.9;
    this.senseS = 0;
    this.peakTrack = 0.32;
    this.peakDecay = 0.9999;
    // Per-polarity peak of the last completed half-cycle of the sensed bore wave, the running
    // peak of the half-cycle in progress, its sign, and whether the tracker has been reached
    // at least once since the pipe was triggered (see PEAK_GUARD_TOLERANCE).
    this.halfPeakPos = 0;
    this.halfPeakNeg = 0;
    this.halfRunPeak = 0;
    this.halfSign = 1;
    this.peakArmed = false;

    // Symmetric pure-fundamental bore exciter & loop regulation
    this.jetDrive = 1.46;
    this.loopMix = 0.16;
    this.loopGain = 1.05;
    this.startupBoost = 1.25;
    this.attackSeedDur = 600;

    // Attack dynamics: chiff resonator, early H2/H3 bloom resonator, pitch pull-in
    this.chiffAmt = 0.44;
    this.chiffB0 = 0; this.chiffA1 = 0; this.chiffA2 = 0;
    this.chiffY1 = 0; this.chiffY2 = 0;
    this.chiffEnv = 0;

    this.bloomAmt = 0.30;
    this.bloomB0 = 0; this.bloomA1 = 0; this.bloomA2 = 0;
    this.bloomY1 = 0; this.bloomY2 = 0;
    this.bloomEnv = 0;
    this.bloomDecay = 0.999;

    this.pullCents = -15.0;
    this.pullEnv = 1.0;
    this.pullDecay = 0.999;

    // Living turbulent air-jet micro-fluctuation (0.6 - 3.2 Hz organic drift)
    this.livingAmp = 0.013;
    this.livingK = 0.006;
    this.breathLp1 = 0; this.breathLp2 = 0;
    this.breathAlpha1 = 0.0002; this.breathAlpha2 = 0.00045;
    this.breathPhase = 0; this.breathInc = 0.0002;

    // Reed 3-formant conical brass horn resonators
    this.reedDirectMix = 0.30;
    this.hornLpA = 0.5; this.hornLpS = 0;
    this.hornLp2A = 0.0; this.hornLp2S = 0;
    this.f1B0 = 0; this.f1B2 = 0; this.f1A1 = 0; this.f1A2 = 0; this.f1G = 0;
    this.f1X1 = 0; this.f1X2 = 0; this.f1Y1 = 0; this.f1Y2 = 0;
    this.f2B0 = 0; this.f2B2 = 0; this.f2A1 = 0; this.f2A2 = 0; this.f2G = 0;
    this.f2X1 = 0; this.f2X2 = 0; this.f2Y1 = 0; this.f2Y2 = 0;
    this.f3B0 = 0; this.f3B2 = 0; this.f3A1 = 0; this.f3A2 = 0; this.f3G = 0;
    this.f3X1 = 0; this.f3X2 = 0; this.f3Y1 = 0; this.f3Y2 = 0;

    // Valve envelope & metadata
    this.valve = 0;
    this.attackRate = 0.0010;
    this.releaseRate = 0.0006;
    this.releaseBoreDecay = 0.92;
    this.breathNoise = 0.015;
    this.gain = 0.28;
    this.windDraw = 1.0;
    this.age = 0;
    this.rngState = 1234567;
  }

  trigger(params, fs) {
    this.active = true;
    this.releasing = false;
    this.keyId = params.keyId;
    this.division = params.division;
    this.zoneIndex = getZoneIndex(params.division, params.midi);
    this.type = params.type;
    this.wIdx = 0;
    this.age = 0;
    this.valve = 0;
    this.rmsEst = 0;
    this.senseS = 0;
    this.peakTrack = 0.22;
    this.halfPeakPos = 0;
    this.halfPeakNeg = 0;
    this.halfRunPeak = 0;
    this.halfSign = 1;
    this.peakArmed = false;

    this.lp1S = 0; this.lp2S = 0;
    this.dispX1 = 0; this.dispY1 = 0;
    this.radLpS1 = 0;
    this.hornLpS = 0;
    this.hornLp2S = 0;
    this.boreDcX1 = 0; this.boreDcY1 = 0;
    this.dcX1 = 0; this.dcY1 = 0;
    this.lastOut = 0;
    this.prevLivingWind = 1.0;
    this.chiffY1 = 0; this.chiffY2 = 0; this.chiffEnv = 1.0;
    this.bloomY1 = 0; this.bloomY2 = 0; this.bloomEnv = 1.0;
    this.pullEnv = 1.0;

    this.f1X1 = 0; this.f1X2 = 0; this.f1Y1 = 0; this.f1Y2 = 0;
    this.f2X1 = 0; this.f2X2 = 0; this.f2Y1 = 0; this.f2Y2 = 0;
    this.f3X1 = 0; this.f3X2 = 0; this.f3Y1 = 0; this.f3Y2 = 0;

    // Deterministic per-pipe micro-detuning (subtle real cathedral voicing tolerance)
    const pipeHash = fastHash(params.midi * 131 + params.stopHash * 17 + params.rankIdx * 53);
    const centsOffset = (params.celesteCents || 0) + pipeHash * (params.detuneSpread || 0.4);
    let freq = midiToFreq(params.midi) * params.ratio * Math.pow(2.0, centsOffset / 1200.0);

    while (freq > fs * 0.22) freq *= 0.5;
    while (freq < 16.0) freq *= 2.0;

    this.freq = freq;
    this.rngState = ((params.midi * 2654435761) ^ (params.stopHash * 40503) ^ ((Math.random() * 1e9) | 0)) >>> 0;
    if (this.rngState === 0) this.rngState = 987654321;

    const isStopped = params.type === 'flue_stopped';
    const isReed = params.type === 'reed';
    this.reflSign = isStopped ? -1.0 : 1.0;

    const pitchNorm = Math.max(0, Math.min(1, (Math.log2(freq) - 4.0) / 8.0));
    const w0 = (2.0 * Math.PI * freq) / fs;
    const cosW0 = Math.cos(w0);
    const sinW0 = Math.sin(w0);

    // Ultra-smooth peak envelope tracker (~22 cycles -> zero low-freq ripple!)
    const peakTauSec = Math.max(0.32, Math.min(1.4, 22.0 / freq));
    this.peakDecay = Math.exp(-1.0 / (peakTauSec * fs));
    // Pure fundamental-sensing 1-pole filter at 1.4*f0 (eliminates bore tanh blunt-peak null!)
    const fcSense = Math.min(fs * 0.35, freq * 1.4);
    this.senseA = Math.max(0.05, Math.min(0.998, Math.exp((-2.0 * Math.PI * fcSense) / fs)));

    // -------------------------------------------------------------------------
    // 1. High-Q 2nd-Order Frequency-Scaled Kirchhoff-Helmholtz Bore Filter
    // -------------------------------------------------------------------------
    const fc1 = Math.min(fs * 0.36, Math.max(freq * 4.2, freq * (params.boreCut1 || 6.8)));
    const fc2 = Math.min(fs * 0.42, Math.max(freq * 8.5, freq * (params.boreCut2 || 15.0)));
    const a1 = Math.max(0.03, Math.min(0.992, Math.exp((-2.0 * Math.PI * fc1) / fs)));
    const a2 = Math.max(0.02, Math.min(0.985, Math.exp((-2.0 * Math.PI * fc2) / fs)));
    this.lp1A = a1;
    this.lp2A = a2;

    const lp1Delay = Math.atan2(a1 * sinW0, 1.0 - a1 * cosW0) / Math.max(1e-7, w0);
    const lp1Mag = (1.0 - a1) / Math.sqrt(Math.max(1e-9, 1.0 - 2.0 * a1 * cosW0 + a1 * a1));

    const lp2Delay = Math.atan2(a2 * sinW0, 1.0 - a2 * cosW0) / Math.max(1e-7, w0);
    const lp2Mag = (1.0 - a2) / Math.sqrt(Math.max(1e-9, 1.0 - 2.0 * a2 * cosW0 + a2 * a2));

    // Gentle 1st-order allpass dispersion (flue pipes)
    const dispC = isReed ? 0.0 : -0.035;
    this.dispC = dispC;
    let dispDelay = 0;
    if (dispC !== 0) {
      const numRe = dispC + cosW0;
      const numIm = -sinW0;
      const denRe = 1.0 + dispC * cosW0;
      const denIm = -dispC * sinW0;
      const phiAp = Math.atan2(numIm, numRe) - Math.atan2(denIm, denRe);
      dispDelay = -phiAp / Math.max(1e-7, w0);
    }

    // Internal bore DC blocker for open/conical pipes, corner 0.01 f0. High in the compass the
    // bore low-passes (held below Nyquist) and the Hermite read of the delay line (at its worst,
    // half a sample) pass the fundamental too weakly to beat the blocker's own resonance (see
    // DC_MODE_GAIN). There the corner is raised to c*f0: the resonance then sits at
    // th = 2*pi*f/f0 with th*tan(th) = 2*pi*c and is passed at cos(th), which is set
    // DC_MODE_MARGIN below the fundamental. Lower pipes keep 0.01 f0 exactly; the floor on rDc
    // leaves room for the largest corner needed (about 0.11 rad per sample).
    const boreLpMag = lp1Mag * lp2Mag * (1.125 * Math.cos(0.5 * w0) - 0.125 * Math.cos(1.5 * w0));
    let dcCorner = 0.010;
    if (!isStopped && boreLpMag - DC_MODE_MARGIN < DC_MODE_GAIN) {
      const th = Math.acos(boreLpMag - DC_MODE_MARGIN);
      dcCorner = (th / (2.0 * Math.PI)) * Math.tan(th);
    }
    const rDc = isStopped ? 1.0 : Math.max(0.85, Math.min(0.9997, 1.0 - dcCorner * w0));
    this.boreDcR = rDc;
    let dcPhaseDelay = 0;
    let dcMagAtF0 = 1.0;
    if (!isStopped) {
      const numRe = 1.0 - cosW0;
      const numIm = sinW0;
      const denRe = 1.0 - rDc * cosW0;
      const denIm = rDc * sinW0;
      const phiDc = Math.atan2(numIm, numRe) - Math.atan2(denIm, denRe);
      dcPhaseDelay = -phiDc / Math.max(1e-7, w0);
      dcMagAtF0 = Math.hypot(numRe, numIm) / Math.max(1e-9, Math.hypot(denRe, denIm));
    }

    // Exact phase-compensated bore delay line length
    const periodSamples = isStopped ? fs / (2.0 * freq) : fs / freq;
    const totalFilterDelay = lp1Delay + lp2Delay + dispDelay + dcPhaseDelay;
    this.baseDelay = Math.max(3.5, Math.min(this.bufSize - 6, periodSamples - totalFilterDelay));

    // Fast partial zeroing of delayBuf: only clear the active circular window needed by Hermite taps!
    const clearSpan = Math.min(this.bufSize, Math.ceil(this.baseDelay) + 16);
    if (clearSpan >= this.bufSize - 16) {
      this.delayBuf.fill(0);
    } else {
      this.delayBuf.fill(0, 0, clearSpan);
      this.delayBuf.fill(0, this.bufSize - clearSpan, this.bufSize);
    }

    // For very deep 16'/32' bass pipes (< 75 Hz, where 1 round trip is 15-61 ms!),
    // seed a gentle initial acoustic puff across the bore so even 16.35 Hz Bombarde/Soubasse speaks reliably in ~90 ms!
    if (freq < 75.0) {
      const seedLen = Math.min(this.bufSize - 4, Math.ceil(periodSamples));
      const seedAmp = 0.075 * (1.0 - freq / 80.0);
      const stepPhase = (isStopped ? Math.PI : 2.0 * Math.PI) / Math.max(4, periodSamples);
      for (let k = 0; k < seedLen; k++) {
        this.delayBuf[(this.bufSize - seedLen + k) & this.mask] = seedAmp * Math.sin(k * stepPhase);
      }
    }

    // Dual-port acoustic dipole radiation tap (open metal pipes only)
    this.dipoleMix = isStopped || isReed ? 0.0 : (params.dipoleMix ?? 0.05);
    this.topTapDelay = Math.max(1.5, this.baseDelay * 0.48);

    // Bernoulli jet/shallot orifice constriction & 1-pole scale radiation impedance
    this.jetK = params.jetK ?? 0.94;
    this.oddOnly = Boolean(params.oddOnly);
    this.woodAsym = params.woodAsym ?? 0.0;
    const fcRad = Math.min(fs * 0.43, Math.max(freq * 1.4, freq * (params.radCut || 11.0)));
    this.radLpA = Math.max(0.02, Math.min(0.996, Math.exp((-2.0 * Math.PI * fcRad) / fs)));
    const radMagAtF0 = (1.0 - this.radLpA) / Math.sqrt(Math.max(1e-9, 1.0 - 2.0 * this.radLpA * cosW0 + this.radLpA * this.radLpA));
    this.radGainComp = 1.0 / Math.max(0.55, radMagAtF0);

    // Crisp tracker release bore damping
    const periodSec = periodSamples / fs;
    const targetReleaseTime = Math.max(0.036, Math.min(0.12, 0.038 + 0.08 * (1.0 - pitchNorm)));
    this.releaseBoreDecay = Math.max(0.42, Math.min(0.968, Math.pow(0.0015, periodSec / targetReleaseTime)));

    // -------------------------------------------------------------------------
    // 2. Pure Symmetric Limit-Cycle Loop Calibration + Crisp Tracker Speech Onset
    // -------------------------------------------------------------------------
    this.jetDrive = isReed ? (params.reedDrive || 1.44) : (params.jetDrive || 1.46);

    const bassFactor = Math.max(0, Math.min(1, (140.0 - freq) / 124.0));
    this.loopMix = Math.max(0.14, Math.min(0.28, 0.16 + pitchNorm * 0.06 + bassFactor * 0.08));
    const boreBaseDecay = isReed ? 0.992 : 0.994;
    const totalBoreMag = Math.max(0.80, lp1Mag * lp2Mag * dcMagAtF0 * boreBaseDecay);

    // Gentle steady-state gain -> pure symmetric fundamental standing wave (zero H3 cancellation!)
    const targetLoopGainAtF0 = 1.052;
    const requiredExciterGain = (targetLoopGainAtF0 / totalBoreMag - (1.0 - this.loopMix)) / this.loopMix;
    this.loopGain = requiredExciterGain / Math.max(0.25, this.jetDrive);

    // Crisp amplitude-gated tracker onset boost (drops to 0.000 well before steady state!)
    this.startupBoost = 1.15 + bassFactor * 1.85;
    this.attackSeedDur = Math.max(Math.round((0.014 + bassFactor * 0.032) * fs), Math.round(periodSamples * 1.35));

    // -------------------------------------------------------------------------
    // 3. Speech Envelope, Mouth Chiff Precursor, Early H2/H3 Bloom & Pitch Pull-In
    // -------------------------------------------------------------------------
    const lengthFactor = Math.sqrt(261.63 / Math.max(24.0, freq));
    const attackSec = Math.max(0.008, Math.min(0.065, (params.speechBase || 0.018) * Math.pow(lengthFactor, 0.36)));
    const releaseSec = Math.max(0.015, Math.min(0.045, 0.016 + 0.024 * (1.0 - pitchNorm)));
    this.attackRate = 1.0 / (attackSec * fs);
    this.releaseRate = 1.0 / (releaseSec * fs);

    this.chiffAmt = params.chiffAmt ?? 0.44;
    this.bloomAmt = params.bloomAmt ?? 0.30;
    this.breathNoise = params.breathNoise ?? 0.014;
    this.gain = params.gain ?? 0.28;
    this.windDraw = params.windDraw ?? 1.0;

    // Resonant mouth edge-tone chiff filter (2-pole resonator at chiffRatio * f0)
    const chiffFreq = Math.min(fs * 0.40, freq * (params.chiffRatio || 2.68));
    const wChiff = (2.0 * Math.PI * chiffFreq) / fs;
    const rChiff = Math.max(0.88, Math.min(0.988, 0.968 - pitchNorm * 0.025));
    this.chiffA1 = -2.0 * rChiff * Math.cos(wChiff);
    this.chiffA2 = rChiff * rChiff;
    this.chiffB0 = (1.0 - rChiff) * Math.sqrt(Math.max(1e-6, 1.0 - 2.0 * rChiff * Math.cos(2.0 * wChiff) + rChiff * rChiff));

    // Early harmonic bloom resonator (2*f0 for open pipes, 3*f0 for stopped Bourdons/Soubasses)
    const bloomMult = isStopped ? 3.0 : 2.0;
    const bloomFreq = Math.min(fs * 0.42, freq * bloomMult);
    const wBloom = (2.0 * Math.PI * bloomFreq) / fs;
    const rBloom = Math.max(0.94, Math.min(0.9965, Math.exp((-Math.PI * bloomFreq * 0.055) / fs)));
    this.bloomA1 = -2.0 * rBloom * Math.cos(wBloom);
    this.bloomA2 = rBloom * rBloom;
    this.bloomB0 = (1.0 - rBloom) * 2.8;
    const bloomTauSec = Math.max(0.018, Math.min(0.062, 0.026 * Math.pow(lengthFactor, 0.36)));
    this.bloomDecay = Math.exp(-1.0 / (bloomTauSec * fs));

    // Transient pitch pull-in (starts decaying smoothly once pallet passes half-open!)
    this.pullCents = isReed ? -3.5 : (params.pullCents ?? -15.5);
    const pullTauSec = Math.max(0.036, Math.min(0.072, 0.048 * Math.pow(lengthFactor, 0.28)));
    this.pullDecay = Math.exp(-1.0 / (pullTauSec * fs));

    // -------------------------------------------------------------------------
    // 4. Living Air-Jet Micro-Fluctuation (0.6 - 3.2 Hz Organic Breath Shimmer)
    // -------------------------------------------------------------------------
    this.livingAmp = params.livingAmp ?? 0.013;
    this.livingK = params.livingK ?? 0.006;
    const fBreath1 = 1.15 + Math.abs(pipeHash) * 0.85;
    const fBreath2 = 2.15 + Math.abs(fastHash(params.midi * 73 + params.stopHash)) * 1.15;
    this.breathAlpha1 = Math.min(0.05, (2.0 * Math.PI * fBreath1) / fs);
    this.breathAlpha2 = Math.min(0.05, (2.0 * Math.PI * fBreath2) / fs);
    this.breathLp1 = 0;
    this.breathLp2 = 0;
    this.breathPhase = Math.abs(pipeHash) * 6.2831853;
    this.breathInc = (2.0 * Math.PI * (0.9 + Math.abs(pipeHash) * 0.85)) / fs;

    // -------------------------------------------------------------------------
    // 5. French Cavaillé-Coll 3-Formant Conical Brass Horn (Reeds Only)
    // -------------------------------------------------------------------------
    if (isReed) {
      this.reedDirectMix = params.directMix ?? 0.32;
      const hornLp = Math.min(fs * 0.43, params.hornLpHz || 4800);
      this.hornLpA = Math.max(0.02, Math.min(0.98, Math.exp((-2.0 * Math.PI * hornLp) / fs)));
      if (params.hornLp2Hz) {
        const hornLp2 = Math.min(fs * 0.43, params.hornLp2Hz);
        this.hornLp2A = Math.max(0.02, Math.min(0.98, Math.exp((-2.0 * Math.PI * hornLp2) / fs)));
      } else {
        this.hornLp2A = 0.0;
      }

      const f1 = params.formant1 || [1220, 1.05, 1.45];
      const f2 = params.formant2 || [2200, 1.25, 1.55];
      const f3 = params.formant3 || [3450, 1.45, 1.30];
      this._designFormantBP(1, f1[0], f1[1], f1[2], fs);
      this._designFormantBP(2, f2[0], f2[1], f2[2], fs);
      this._designFormantBP(3, f3[0], f3[1], f3[2], fs);
    }
  }

  _designFormantBP(idx, f0, Q, gain, fs) {
    const fc = Math.min(fs * 0.43, Math.max(90, f0));
    const w0 = (2.0 * Math.PI * fc) / fs;
    const cosw = Math.cos(w0);
    const sinw = Math.sin(w0);
    const alpha = sinw / (2.0 * Q);
    const a0 = 1.0 + alpha;
    const b0 = alpha / a0;
    const b2 = -alpha / a0;
    const a1 = (-2.0 * cosw) / a0;
    const a2 = (1.0 - alpha) / a0;
    if (idx === 1) {
      this.f1B0 = b0; this.f1B2 = b2; this.f1A1 = a1; this.f1A2 = a2; this.f1G = gain;
    } else if (idx === 2) {
      this.f2B0 = b0; this.f2B2 = b2; this.f2A1 = a1; this.f2A2 = a2; this.f2G = gain;
    } else {
      this.f3B0 = b0; this.f3B2 = b2; this.f3A1 = a1; this.f3A2 = a2; this.f3G = gain;
    }
  }

  _nextNoise() {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0;
    return ((x >>> 0) / 2147483648.0) - 1.0;
  }

  _readHermite(delaySamples) {
    const buf = this.delayBuf;
    const mask = this.mask;
    const rPos = this.wIdx - delaySamples;
    const i1 = Math.floor(rPos);
    const frac = rPos - i1;

    const y0 = buf[(i1 - 1) & mask];
    const y1 = buf[i1 & mask];
    const y2 = buf[(i1 + 1) & mask];
    const y3 = buf[(i1 + 2) & mask];

    const c0 = y1;
    const c1 = 0.5 * (y2 - y0);
    const c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
    const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
    return ((c3 * frac + c2) * frac + c1) * frac + c0;
  }

  /**
   * High-performance block processor: keeps pipe state & delayBuf hot in L1 cache,
   * computes slow 0.6-3.2 Hz living-breath trig once per 128-sample block, and uses
   * fast Padé rational tanh inside the tight sample loop (~5x faster than per-sample!).
   */
  processBlock(zoneBuf, windPressure, blockSize) {
    // 1. Control-rate living breath LFO update (0.6 - 3.2 Hz -> virtually constant over 2.67 ms block)
    // The noise generator's state stays in a plain local (no closure over it): a captured
    // variable lives on the heap, and the per-sample loop below updates it 128 times a block.
    let rng = this.rngState;

    // Scale 1-pole breath smoothing alpha cleanly to block rate
    const bAlpha1 = Math.min(0.45, this.breathAlpha1 * blockSize);
    const bAlpha2 = Math.min(0.45, this.breathAlpha2 * blockSize);
    const sqrtBlk = Math.sqrt(blockSize);
    rng ^= rng << 13;
    rng ^= rng >>> 17;
    rng ^= rng << 5;
    rng = rng >>> 0;
    this.breathLp1 += bAlpha1 * (((rng / 2147483648.0) - 1.0) * (11.0 / sqrtBlk) - this.breathLp1);
    rng ^= rng << 13;
    rng ^= rng >>> 17;
    rng ^= rng << 5;
    rng = rng >>> 0;
    this.breathLp2 += bAlpha2 * (((rng / 2147483648.0) - 1.0) * (9.0 / sqrtBlk) - this.breathLp2);
    this.breathPhase += this.breathInc * blockSize;
    if (this.breathPhase > 6.2831853) this.breathPhase -= 6.2831853;
    const breathWave = Math.max(-1.6, Math.min(1.6, 0.52 * this.breathLp1 + 0.34 * this.breathLp2 + 0.55 * Math.sin(this.breathPhase)));
    const breathTimbre = Math.max(-1.6, Math.min(1.6, 0.62 * this.breathLp2 + 0.48 * Math.cos(this.breathPhase * 1.37)));

    const livingWindTarget = 1.0 + this.livingAmp * breathWave;
    let livingWind = this.prevLivingWind;
    const livingWindStep = (livingWindTarget - livingWind) / blockSize;
    this.prevLivingWind = livingWindTarget;
    const kNow = Math.max(0.15, Math.min(0.985, this.jetK + this.livingK * breathTimbre));
    const windMul = 1.0 + (windPressure - 1.0) * 0.14;
    const breathPitchCents = breathWave * 0.22;

    // 2. Pull hot pipe fields into local scalars for tight register-only JIT inner loop
    const buf = this.delayBuf;
    const mask = this.mask;
    const bufMaxDelay = this.bufSize - 6;
    let wIdx = this.wIdx;
    let age = this.age;
    let valve = this.valve;
    const releasing = this.releasing;
    const attackRate = this.attackRate;
    const releaseRate = this.releaseRate;

    let pullEnv = this.pullEnv;
    const pullCents = this.pullCents;
    const pullDecay = this.pullDecay;
    const baseDelay = this.baseDelay;
    const topTapDelay = this.topTapDelay;

    const lp1A = this.lp1A, lp1B = 1.0 - lp1A;
    const lp2A = this.lp2A, lp2B = 1.0 - lp2A;
    let lp1S = this.lp1S, lp2S = this.lp2S;
    const dispC = this.dispC;
    let dispX1 = this.dispX1, dispY1 = this.dispY1;

    const reflSign = this.reflSign;
    const useBoreDc = reflSign > 0;
    const boreDcR = this.boreDcR;
    let boreDcX1 = this.boreDcX1, boreDcY1 = this.boreDcY1;

    const isReed = this.type === 'reed';
    const boreDecay = releasing ? this.releaseBoreDecay : (isReed ? 0.992 : 0.994);
    const peakGuard = peakGuardEnabled && !releasing;

    let rmsEst = this.rmsEst;
    const senseA = this.senseA, senseB = 1.0 - senseA;
    let senseS = this.senseS;
    let peakTrack = this.peakTrack;
    const peakDecay = this.peakDecay;
    let halfPeakPos = this.halfPeakPos, halfPeakNeg = this.halfPeakNeg;
    let halfRunPeak = this.halfRunPeak, halfSign = this.halfSign;
    let peakArmed = this.peakArmed;

    const loopMix = this.loopMix;
    const oneMinusLoopMix = 1.0 - loopMix;
    const loopGain = this.loopGain;
    const startupBoost = this.startupBoost;
    const jetDrive = this.jetDrive;
    const attackSeedDur = this.attackSeedDur;
    const invAttackSeedDur = attackSeedDur > 0 ? 1.0 / attackSeedDur : 0;
    const breathNoise = this.breathNoise;
    const gain = this.gain;

    let dcX1 = this.dcX1, dcY1 = this.dcY1;
    let lastDcOut = 0;

    // Type-specific local states
    let hornLpS = this.hornLpS, hornLp2S = this.hornLp2S;
    const hornLpA = this.hornLpA, hornLpB = 1.0 - hornLpA;
    const hornLp2A = this.hornLp2A, hornLp2B = 1.0 - hornLp2A;
    const reedDirectMix = this.reedDirectMix;
    const f1B0 = this.f1B0, f1B2 = this.f1B2, f1A1 = this.f1A1, f1A2 = this.f1A2, f1G = this.f1G;
    let f1X1 = this.f1X1, f1X2 = this.f1X2, f1Y1 = this.f1Y1, f1Y2 = this.f1Y2;
    const f2B0 = this.f2B0, f2B2 = this.f2B2, f2A1 = this.f2A1, f2A2 = this.f2A2, f2G = this.f2G;
    let f2X1 = this.f2X1, f2X2 = this.f2X2, f2Y1 = this.f2Y1, f2Y2 = this.f2Y2;
    const f3B0 = this.f3B0, f3B2 = this.f3B2, f3A1 = this.f3A1, f3A2 = this.f3A2, f3G = this.f3G;
    let f3X1 = this.f3X1, f3X2 = this.f3X2, f3Y1 = this.f3Y1, f3Y2 = this.f3Y2;

    const oddOnly = this.oddOnly;
    const woodAsym = this.woodAsym;
    const dipoleMix = this.dipoleMix;
    const radLpA = this.radLpA, radLpB = 1.0 - radLpA;
    let radLpS1 = this.radLpS1;
    const radScale = this.radGainComp * 0.85;
    let chiffEnv = this.chiffEnv, chiffY1 = this.chiffY1, chiffY2 = this.chiffY2;
    const chiffB0 = this.chiffB0, chiffA1 = this.chiffA1, chiffA2 = this.chiffA2, chiffMul = this.chiffAmt * 0.50;
    let bloomEnv = this.bloomEnv, bloomY1 = this.bloomY1, bloomY2 = this.bloomY2;
    const bloomB0 = this.bloomB0, bloomA1 = this.bloomA1, bloomA2 = this.bloomA2, bloomMul = this.bloomAmt * 0.50, bloomDecay = this.bloomDecay;

    const oneMinusK = Math.max(0.015, 1.0 - kNow);
    const oneMinusKReed = Math.max(0.025, 1.0 - kNow);
    const reedKScale = oneMinusKReed * oneMinusKReed * 2.8;
    const k2 = kNow * kNow;
    const oneMinusK2 = 1.0 - k2;

    for (let s = 0; s < blockSize; s++) {
      livingWind += livingWindStep;
      const windLiving = windPressure * livingWind;
      age++;
      if (!releasing) {
        if (valve < 1.0) {
          valve += attackRate;
          if (valve > 1.0) valve = 1.0;
        }
      } else {
        valve -= releaseRate;
        if (valve < 0.0) valve = 0.0;
      }

      const vSmooth = valve * valve * (3.0 - 2.0 * valve);
      const pJet = windLiving * vSmooth > 0 ? windLiving * vSmooth : 0;

      if (valve >= 0.45) pullEnv *= pullDecay;
      const pitchShift = windMul * (1.0 + (pullCents * pullEnv + breathPitchCents) * 0.00057762265);
      let delayNow = baseDelay / pitchShift;
      if (delayNow < 3.2) delayNow = 3.2;
      else if (delayNow > bufMaxDelay) delayNow = bufMaxDelay;

      const startupFactor = releasing ? 0.0 : (rmsEst < 0.2 ? 1.0 - rmsEst * 5.0 : 0.0);
      const loopGainNow = loopGain * (1.0 + startupBoost * startupFactor);

      // Inline cubic Hermite delay read
      const rPos = wIdx - delayNow;
      const i1 = rPos >= 0 ? (rPos | 0) : (Math.floor(rPos));
      const frac = rPos - i1;
      const y0 = buf[(i1 - 1) & mask];
      const y1h = buf[i1 & mask];
      const y2h = buf[(i1 + 1) & mask];
      const y3h = buf[(i1 + 2) & mask];
      const c1 = 0.5 * (y2h - y0);
      const c2 = y0 - 2.5 * y1h + 2.0 * y2h - 0.5 * y3h;
      const c3 = 0.5 * (y3h - y0) + 1.5 * (y1h - y2h);
      const pDel = ((c3 * frac + c2) * frac + c1) * frac + y1h;

      // 2nd-order Kirchhoff-Helmholtz bore filter
      lp1S = lp1B * pDel + lp1A * lp1S;
      lp2S = lp2B * lp1S + lp2A * lp2S;

      let pDisp = lp2S;
      if (dispC !== 0) {
        pDisp = dispC * lp2S + dispX1 - dispC * dispY1;
        dispX1 = lp2S;
        dispY1 = pDisp;
      }

      let pFilt = pDisp;
      if (useBoreDc) {
        pFilt = pDisp - boreDcX1 + boreDcR * boreDcY1;
        boreDcX1 = pDisp;
        boreDcY1 = pFilt;
      }

      const pRet = reflSign * pFilt * boreDecay;
      const absP = pRet < 0 ? -pRet : pRet;
      rmsEst += (absP - rmsEst) * 0.009;

      senseS = senseB * pFilt + senseA * senseS;
      const absS = senseS < 0 ? -senseS : senseS;
      if (absS > peakTrack) {
        peakTrack += (absS - peakTrack) * 0.14;
        peakArmed = true;
      } else {
        peakTrack *= peakDecay;
        if (peakTrack < 0.08) peakTrack = 0.08;
      }
      // Latch the peak of each half-cycle separately per polarity (used by the peak guard below).
      if (senseS >= 0) {
        if (halfSign < 0) {
          halfPeakNeg = halfRunPeak;
          halfRunPeak = 0;
          halfSign = 1;
        }
      } else if (halfSign > 0) {
        halfPeakPos = halfRunPeak;
        halfRunPeak = 0;
        halfSign = -1;
      }
      if (absS > halfRunPeak) halfRunPeak = absS;

      const quench = rmsEst < 0.25 ? 1.0 - rmsEst * 4.0 : 0.0;

      // Inline fast xorshift32 noise
      rng ^= rng << 13;
      rng ^= rng >>> 17;
      rng ^= rng << 5;
      rng = rng >>> 0;
      const noise = (rng / 2147483648.0) - 1.0;

      const attackKick = age < attackSeedDur ? 0.32 * (1.0 - age * invAttackSeedDur) : 0.0;
      const turbSeed = noise * (breathNoise + attackKick + 0.09 * quench) * pJet;

      // Fast rational Padé tanh(x) accurate to <0.001, zero transcendental cost!
      let tx = jetDrive * pRet + turbSeed;
      let qExc;
      if (tx >= 3.0) qExc = 1.0;
      else if (tx <= -3.0) qExc = -1.0;
      else {
        const tx2 = tx * tx;
        qExc = (tx * (27.0 + tx2)) / (27.0 + 9.0 * tx2);
      }

      let boreIn = oneMinusLoopMix * pRet + loopMix * pJet * loopGainNow * qExc + turbSeed * 0.24;
      if (boreIn > 2.0) boreIn = 2.0;
      else if (boreIn < -2.0) boreIn = -2.0;
      buf[wIdx] = boreIn;
      wIdx = (wIdx + 1) & mask;

      // Normalise the sensed bore wave to its own peak for the mouth / shallot waveshaper.
      // peakTrack is a two-sided peak hold with a slow release, which is what a settled,
      // symmetric standing wave needs. But the waveshapers are extremely steep near +/-1
      // (a reed at k = 0.96 loses 20 dB when its peak reaches only 0.90), so whenever the
      // hold is stale or was set by the other polarity the pipe went almost silent although
      // its bore was sounding: while the 2nd bore mode still competes after the attack
      // (asymmetric wave), after an amplitude overshoot, and when a pipe is re-engaged
      // during its release. The guard caps the divisor at the peak this polarity actually
      // reached in its last half-cycle (plus tolerance). A settled pipe never triggers it,
      // so steady tone is unchanged; attack (before the hold is first reached) and release
      // keep the original behaviour.
      let normDiv = peakTrack > 0.10 ? peakTrack : 0.10;
      if (peakGuard && peakArmed) {
        let halfRef = senseS >= 0 ? halfPeakPos : halfPeakNeg;
        if (halfRunPeak > halfRef) halfRef = halfRunPeak;
        halfRef *= PEAK_GUARD_TOLERANCE;
        if (halfRef < normDiv) normDiv = halfRef > 0.10 ? halfRef : 0.10;
      }
      let xNorm = senseS / normDiv;
      if (xNorm > 1.0) xNorm = 1.0;
      else if (xNorm < -1.0) xNorm = -1.0;
      const envAmp = rmsEst < 0.35714 ? rmsEst * 2.8 : 1.0;

      let rawOut;
      if (isReed) {
        const inv = 1.0 / (1.0 - kNow * xNorm);
        const shallotFlow = (inv * inv - 1.0) * reedKScale * envAmp;

        hornLpS = hornLpB * shallotFlow + hornLpA * hornLpS;
        let hornIn = hornLpS;
        if (hornLp2A > 0) {
          hornLp2S = hornLp2B * hornIn + hornLp2A * hornLp2S;
          hornIn = hornLp2S;
        }

        const y1 = f1B0 * hornIn + f1B2 * f1X2 - f1A1 * f1Y1 - f1A2 * f1Y2;
        f1X2 = f1X1; f1X1 = hornIn; f1Y2 = f1Y1; f1Y1 = y1;

        const y2 = f2B0 * hornIn + f2B2 * f2X2 - f2A1 * f2Y1 - f2A2 * f2Y2;
        f2X2 = f2X1; f2X1 = hornIn; f2Y2 = f2Y1; f2Y1 = y2;

        const y3 = f3B0 * hornIn + f3B2 * f3X2 - f3A1 * f3Y1 - f3A2 * f3Y2;
        f3X2 = f3X1; f3X1 = hornIn; f3Y2 = f3Y1; f3Y1 = y3;

        rawOut = (hornIn * reedDirectMix + y1 * f1G + y2 * f2G + y3 * f3G) * 0.72 * livingWind;
      } else {
        let mouthSig;
        if (oddOnly) {
          const oddFlow = (xNorm / (1.0 - k2 * xNorm * xNorm)) * oneMinusK2;
          const asymFlow = woodAsym !== 0 ? woodAsym * ((1.0 / (1.0 - 0.65 * xNorm) - 1.0) * 0.35 - 0.32 * xNorm) : 0;
          mouthSig = (oddFlow + asymFlow) * envAmp;
        } else {
          const openFlow = ((1.0 / (1.0 - kNow * xNorm) - 1.0) * oneMinusK) * envAmp * 1.5;
          if (dipoleMix > 0) {
            const tPos = wIdx - topTapDelay;
            const ti = tPos >= 0 ? (tPos | 0) : Math.floor(tPos);
            const tf = tPos - ti;
            const pTop = buf[ti & mask] * (1.0 - tf) + buf[(ti + 1) & mask] * tf;
            mouthSig = (1.0 - dipoleMix) * openFlow - dipoleMix * pTop * 0.22;
          } else {
            mouthSig = openFlow;
          }
        }

        radLpS1 = radLpB * mouthSig + radLpA * radLpS1;
        const rad = radLpS1 * radScale;

        chiffEnv *= 0.9991;
        const chiffDrive = noise * pJet * (0.10 + 0.90 * quench) * chiffEnv;
        const cOut = chiffB0 * chiffDrive - chiffA1 * chiffY1 - chiffA2 * chiffY2;
        chiffY2 = chiffY1; chiffY1 = cOut;

        bloomEnv *= bloomDecay;
        const bloomDrive = (noise * 0.65 + qExc * 0.35) * pJet * vSmooth * (0.10 + 0.90 * quench) * bloomEnv;
        const bOut = bloomB0 * bloomDrive - bloomA1 * bloomY1 - bloomA2 * bloomY2;
        bloomY2 = bloomY1; bloomY1 = bOut;

        rawOut = (rad + bOut * bloomMul + cOut * chiffMul + noise * breathNoise * 0.05 * pJet) * livingWind;
      }

      const dcOut = rawOut - dcX1 + 0.9990 * dcY1;
      dcX1 = rawOut;
      dcY1 = dcOut;
      const sampleOut = dcOut * gain;
      lastDcOut = sampleOut;
      zoneBuf[s] += sampleOut;
    }

    // 3. Write updated states back to pipe instance
    this.lastOut = lastDcOut;
    this.rngState = rng;
    this.wIdx = wIdx;
    this.age = age;
    this.valve = valve;
    this.pullEnv = pullEnv;
    this.lp1S = lp1S; this.lp2S = lp2S;
    this.dispX1 = dispX1; this.dispY1 = dispY1;
    this.boreDcX1 = boreDcX1; this.boreDcY1 = boreDcY1;
    this.rmsEst = rmsEst;
    this.senseS = senseS;
    this.peakTrack = peakTrack;
    this.halfPeakPos = halfPeakPos; this.halfPeakNeg = halfPeakNeg;
    this.halfRunPeak = halfRunPeak; this.halfSign = halfSign;
    this.peakArmed = peakArmed;
    this.dcX1 = dcX1; this.dcY1 = dcY1;

    if (isReed) {
      this.hornLpS = hornLpS; this.hornLp2S = hornLp2S;
      this.f1X1 = f1X1; this.f1X2 = f1X2; this.f1Y1 = f1Y1; this.f1Y2 = f1Y2;
      this.f2X1 = f2X1; this.f2X2 = f2X2; this.f2Y1 = f2Y1; this.f2Y2 = f2Y2;
      this.f3X1 = f3X1; this.f3X2 = f3X2; this.f3Y1 = f3Y1; this.f3Y2 = f3Y2;
    } else {
      this.radLpS1 = radLpS1;
      this.chiffEnv = chiffEnv; this.chiffY1 = chiffY1; this.chiffY2 = chiffY2;
      this.bloomEnv = bloomEnv; this.bloomY1 = bloomY1; this.bloomY2 = bloomY2;
    }

    if (releasing && valve <= 0.0001 && rmsEst < 0.00008 && Math.abs(lastDcOut) < 0.00008) {
      this.active = false;
    }
  }
}

class CathedralOrganProcessor extends AudioWorkletProcessor {
  constructor() {
    super();

    let bufSize = 2048;
    while (bufSize < Math.ceil(sampleRate / 12)) bufSize *= 2;

    this.maxVoices = 160;
    this.pipes = Array.from({ length: this.maxVoices }, () => new PhysicalPipe(bufSize));
    // Pre-allocated per-zone block accumulators + anti-click de-pop tail on voice stealing
    this.zoneBufs = Array.from({ length: 5 }, () => new Float32Array(256));
    this.stealTails = new Float64Array(5);

    // Mechanical console action voice pool (Channel 5: key-clicks & stop clunks)
    this.actionVoices = Array.from({ length: 12 }, () => new MechanicalActionVoice());
    this.actionSeq = 1;

    this.stops = new Set([
      'great_principal8',
      'great_prestant4',
      'swell_bourdon8',
      'pedal_soubasse16',
      'pedal_principal8',
    ]);
    this.couplers = {
      swellToGreat: true,
      greatToPedal: false,
      swellToPedal: false,
    };

    this.heldNotes = {
      great: new Set(),
      swell: new Set(),
      pedal: new Set(),
    };

    // Windchest bellows physics (nominal = 1.0, ~85 mmH2O)
    this.windPressure = 1.0;
    this.windVel = 0.0;
    this.windSagEnabled = true;
    this.tremulant = false;
    this.tremPhase = 0;

    // Swell Expression Box (0 = closed mahogany shutters, 1 = wide open)
    this.swellTarget = 0.72;
    this.swellPos = 0.72;
    this.swLp1 = 0;
    this.swLp2 = 0;

    // Acoustic clapper burst state
    this.clapperRemaining = 0;
    this.clapperTotal = 0;
    this.clapperLp = 0;

    // Telemetry (~24 Hz back to main thread)
    this.telemetryCounter = 0;
    this.zoneMeters = new Float32Array(5);

    this.stopHashes = {};
    let idx = 1;
    for (const key of Object.keys(STOP_DEFS)) {
      this.stopHashes[key] = idx++;
    }

    // Messages that carry a time (`at`, in context seconds) wait here until that time comes.
    // Scores are played this way: the page posts each event a little ahead of when it should
    // sound, so a stall on the page's main thread no longer delays the notes (see
    // OrganAudioEngine.scoreEventTime). Kept sorted by time; equal times keep their order.
    this.scheduled = [];
    // Counters for audioHealth() on the page
    this.steals = 0;        // a pipe that was dying away was cut short to free a voice
    this.hardSteals = 0;    // a pipe that was still held was cut off (audible)
    this.lateEvents = 0;    // timed events that arrived after their time had passed
    this.maxLateSec = 0;
    this.peakPipes = 0;

    // Load guard. The processor times its own work against the clock (Date.now(): coarse, but
    // it averages out over a second of blocks). When the audio thread is short of time, on a
    // hot or busy machine, a late block is a dropout, which is far worse than a shorter tail:
    // so the number of pipes allowed to sound is lowered until there is headroom again.
    this.loadGuard = true;
    this.voiceLimit = this.maxVoices;   // soft limit, LOAD_MIN_VOICES..maxVoices
    this.load = 0;                      // fraction of real time spent in process(), last window
    this.loadMs = 0;
    this.loadFrames = 0;
    this.loadCalmWindows = 0;

    this.port.onmessage = (e) => this._receive(e.data);
  }

  /** A message from the page: act on it now, or queue it if it carries a time still to come. */
  _receive(msg) {
    if (typeof msg.at === 'number') {
      if (msg.at > currentTime) {
        // Never hold anything for more than a second: a wrong clock must not swallow notes.
        const at = Math.min(msg.at, currentTime + 1);
        const queue = this.scheduled;
        let i = queue.length;
        while (i > 0 && queue[i - 1].at > at) i--;
        queue.splice(i, 0, { at, msg });
        return;
      }
      this.lateEvents++;
      this.maxLateSec = Math.max(this.maxLateSec, currentTime - msg.at);
    } else if (msg.type === 'all_notes_off' && this.scheduled.length) {
      // Playback was paused, moved or stopped. Notes still waiting are dropped; anything else
      // waiting (stops, couplers, swell) takes effect now, so the organ matches the console.
      const waiting = this.scheduled;
      this.scheduled = [];
      for (const item of waiting) {
        if (item.msg.type !== 'note_on' && item.msg.type !== 'note_off') this._handleMessage(item.msg);
      }
    }
    this._handleMessage(msg);
  }

  /** Once a second: how much of real time process() took, and what the voice limit should be. */
  _judgeLoad() {
    this.load = this.loadMs / ((this.loadFrames / sampleRate) * 1000);
    this.loadMs = 0;
    this.loadFrames = 0;
    if (!this.loadGuard) {
      this.voiceLimit = this.maxVoices;
      return;
    }
    if (this.load > LOAD_HIGH) {
      this.loadCalmWindows = 0;
      this.voiceLimit = Math.max(LOAD_MIN_VOICES, this.voiceLimit - LOAD_VOICE_STEP_DOWN);
    } else if (this.load < LOAD_LOW) {
      if (++this.loadCalmWindows >= LOAD_CALM_WINDOWS && this.voiceLimit < this.maxVoices) {
        this.voiceLimit = Math.min(this.maxVoices, this.voiceLimit + LOAD_VOICE_STEP_UP);
        this.loadCalmWindows = LOAD_CALM_WINDOWS - 2;   // then one step every two seconds
      }
    } else {
      this.loadCalmWindows = 0;
    }
  }

  _triggerAction(kind) {
    let slot = this.actionVoices[0];
    for (let i = 0; i < this.actionVoices.length; i++) {
      if (!this.actionVoices[i].active) {
        slot = this.actionVoices[i];
        break;
      }
      if (this.actionVoices[i].age > slot.age) slot = this.actionVoices[i];
    }
    slot.trigger(kind, sampleRate, this.actionSeq++);
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'note_on':
        this._noteOn(msg.manual, msg.midi);
        break;
      case 'note_off':
        this._noteOff(msg.manual, msg.midi);
        break;
      case 'all_notes_off':
        this._allNotesOff();
        break;
      case 'set_load_guard':
        // Tests switch it off so an offline render on a slow machine stays repeatable.
        this.loadGuard = !!msg.enabled;
        break;
      case 'set_stop':
        this._triggerAction('stop_clunk');
        if (msg.enabled) {
          this.stops.add(msg.stopId);
          this._engageStopOnHeldNotes(msg.stopId);
        } else {
          this.stops.delete(msg.stopId);
          this._releaseStopPipes(msg.stopId);
        }
        break;
      case 'set_stops': {
        const nextSet = new Set(msg.stops);
        let changed = nextSet.size !== this.stops.size;
        for (const oldId of this.stops) {
          if (!nextSet.has(oldId)) {
            this._releaseStopPipes(oldId);
            changed = true;
          }
        }
        for (const newId of nextSet) {
          if (!this.stops.has(newId)) {
            this.stops.add(newId);
            this._engageStopOnHeldNotes(newId);
            changed = true;
          }
        }
        this.stops = nextSet;
        if (changed) this._triggerAction('stop_clunk');
        break;
      }
      case 'set_coupler':
        this.couplers[msg.coupler] = Boolean(msg.enabled);
        this._triggerAction('stop_clunk');
        this._syncCoupledNotes();
        break;
      case 'set_swell': {
        // A non-finite value would stick in the swell smoother and mute the swell zones for good.
        const swellValue = Number(msg.value);
        if (Number.isFinite(swellValue)) this.swellTarget = Math.max(0, Math.min(1, swellValue));
        break;
      }
      case 'set_tremulant':
        this.tremulant = Boolean(msg.enabled);
        break;
      case 'set_wind_sag':
        this.windSagEnabled = Boolean(msg.enabled);
        break;
      case 'set_speech_fixes':
        if (msg.peakGuard !== undefined) peakGuardEnabled = Boolean(msg.peakGuard);
        if (msg.restrike !== undefined) restrikeEnabled = Boolean(msg.restrike);
        break;
      case 'impulse_test':
        this.clapperTotal = Math.floor(0.0045 * sampleRate);
        this.clapperRemaining = this.clapperTotal;
        this.clapperLp = 0;
        break;
    }
  }

  _getTargetDivisionsForManual(manual) {
    const divs = [manual];
    if (manual === 'great' && this.couplers.swellToGreat) divs.push('swell');
    if (manual === 'pedal') {
      if (this.couplers.greatToPedal) divs.push('great');
      if (this.couplers.swellToPedal) divs.push('swell');
      if (this.couplers.greatToPedal && this.couplers.swellToGreat && !divs.includes('swell')) {
        divs.push('swell');
      }
    }
    return divs;
  }

  _noteOn(manual, midi) {
    if (!this.heldNotes[manual]) return;
    // A non-finite note number becomes a non-finite pipe frequency, which spreads through the
    // shared wind model to every pipe and silences the whole organ until reload (an infinite
    // one never leaves the frequency-folding loop in trigger()).
    if (typeof midi !== 'number' || !(midi >= 0 && midi <= 127)) return;
    if (this.heldNotes[manual].has(midi)) return;
    this.heldNotes[manual].add(midi);

    this._triggerAction(manual === 'pedal' ? 'pedal_down' : 'key_down');

    const divisions = this._getTargetDivisionsForManual(manual);
    for (const stopId of this.stops) {
      const def = STOP_DEFS[stopId];
      if (!def || !divisions.includes(def.division)) continue;
      this._spawnStopPipes(stopId, def, manual, midi);
    }
  }

  _noteOff(manual, midi) {
    if (!this.heldNotes[manual]) return;
    const wasHeld = this.heldNotes[manual].delete(midi);
    if (wasHeld) this._triggerAction('key_up');

    const prefix = `${manual}:${midi}:`;
    for (let i = 0; i < this.maxVoices; i++) {
      const p = this.pipes[i];
      if (p.active && !p.releasing && p.keyId.startsWith(prefix)) {
        p.releasing = true;
      }
    }
  }

  _allNotesOff() {
    this.heldNotes.great.clear();
    this.heldNotes.swell.clear();
    this.heldNotes.pedal.clear();
    for (let i = 0; i < this.maxVoices; i++) {
      if (this.pipes[i].active) this.pipes[i].releasing = true;
    }
  }

  _engageStopOnHeldNotes(stopId) {
    const def = STOP_DEFS[stopId];
    if (!def) return;
    for (const manual of ['great', 'swell', 'pedal']) {
      const divs = this._getTargetDivisionsForManual(manual);
      if (!divs.includes(def.division)) continue;
      for (const midi of this.heldNotes[manual]) {
        this._spawnStopPipes(stopId, def, manual, midi);
      }
    }
  }

  _releaseStopPipes(stopId) {
    const tag = `:${stopId}:`;
    for (let i = 0; i < this.maxVoices; i++) {
      const p = this.pipes[i];
      if (p.active && !p.releasing && p.keyId.includes(tag)) {
        p.releasing = true;
      }
    }
  }

  _syncCoupledNotes() {
    for (const manual of ['great', 'pedal']) {
      const divs = this._getTargetDivisionsForManual(manual);
      for (const midi of this.heldNotes[manual]) {
        for (const stopId of this.stops) {
          const def = STOP_DEFS[stopId];
          if (!def) continue;
          const shouldPlay = divs.includes(def.division);
          const keyPrefix = `${manual}:${midi}:${stopId}:`;
          let alreadyPlaying = false;
          for (let i = 0; i < this.maxVoices; i++) {
            const p = this.pipes[i];
            if (p.active && !p.releasing && p.keyId.startsWith(keyPrefix)) {
              alreadyPlaying = true;
              if (!shouldPlay) p.releasing = true;
            }
          }
          if (shouldPlay && !alreadyPlaying) {
            this._spawnStopPipes(stopId, def, manual, midi);
          }
        }
      }
    }
  }

  _allocateVoice() {
    let free = null;
    let active = 0;
    for (let i = 0; i < this.maxVoices; i++) {
      if (this.pipes[i].active) active++;
      else if (!free) free = this.pipes[i];
    }
    // Under the load guard's limit a free voice is used. Over it, a pipe that is dying away
    // is reused instead; a held pipe is never cut off for the guard's sake.
    if (free && active < this.voiceLimit) return free;
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < this.maxVoices; i++) {
      const p = this.pipes[i];
      if (p.releasing) {
        const score = p.valve + p.rmsEst;
        if (score < bestScore) {
          bestScore = score;
          best = p;
        }
      }
    }
    if (best) return best;
    if (free) return free;
    let oldest = this.pipes[0];
    for (let i = 1; i < this.maxVoices; i++) {
      if (this.pipes[i].age > oldest.age) oldest = this.pipes[i];
    }
    return oldest;
  }

  _spawnOrReengagePipe(keyId, pipeParams) {
    // If an identical pipe is already sounding (e.g., rapid stop pull/push), keep it instead of doubling voices!
    let releasingPipe = null;
    for (let i = 0; i < this.maxVoices; i++) {
      const p = this.pipes[i];
      if (p.active && p.keyId === keyId) {
        if (!p.releasing) return;
        if (!releasingPipe || p.valve > releasingPipe.valve) releasingPipe = p;
      }
    }
    if (releasingPipe) {
      // The same key again while its pipe is still dying away (a mordent or a repeated note).
      // Taking the releasing pipe over only works while its pallet is still mostly open: once
      // the bore has been damped it has to build up again without any of the speech onset
      // that trigger() provides (attack seed, chiff, bass puff, fresh peak tracker), which
      // left the repeated note silent or far too quiet for 100-400 ms. Past that point the
      // old pipe finishes its release and the note speaks on a fresh voice.
      if (!restrikeEnabled || releasingPipe.valve >= REENGAGE_MIN_VALVE) {
        releasingPipe.releasing = false;
        return;
      }
    }
    const voice = this._allocateVoice();
    if (voice.active) {
      if (voice.releasing) this.steals++;
      else this.hardSteals++;
    }
    // Anti-click de-pop: if stealing an active voice, smoothly decay its exact last output sample on that zone bus!
    if (voice.active && voice.lastOut !== 0) {
      this.stealTails[voice.zoneIndex] += voice.lastOut;
    }
    voice.trigger(pipeParams, sampleRate);
  }

  _spawnStopPipes(stopId, def, manual, midi) {
    const stopHash = this.stopHashes[stopId] || 1;

    if (def.type === 'mixture') {
      for (let r = 0; r < def.ranks.length; r++) {
        let ratio = def.ranks[r];
        if (midi >= 60 && r >= 3) ratio *= 0.5;
        if (midi >= 72 && r >= 2) ratio *= 0.5;
        if (midi >= 84 && r >= 1) ratio *= 0.5;
        const keyId = `${manual}:${midi}:${stopId}:${r}`;
        this._spawnOrReengagePipe(keyId, {
          ...def,
          type: 'flue_open',
          ratio,
          keyId,
          midi,
          stopHash,
          rankIdx: r,
        });
      }
      return;
    }

    const keyId = `${manual}:${midi}:${stopId}:0`;
    this._spawnOrReengagePipe(keyId, {
      ...def,
      keyId,
      midi,
      stopHash,
      rankIdx: 0,
    });
  }

  process(inputs, outputs) {
    const out = outputs[0];
    if (!out || out.length < 2) return true;
    const numCh = out.length;
    const is6Ch = numCh >= 6;
    const blockSize = out[0].length;
    const startedMs = Date.now();

    // Timed events whose moment falls in this block (to the nearest block: 2.7 ms at 48 kHz)
    if (this.scheduled.length) {
      const horizon = currentTime + (blockSize * 0.5) / sampleRate;
      while (this.scheduled.length && this.scheduled[0].at <= horizon) {
        this._handleMessage(this.scheduled.shift().msg);
      }
    }

    let activeCount = 0;
    let airDemand = 0;
    for (let i = 0; i < this.maxVoices; i++) {
      const p = this.pipes[i];
      if (p.active) {
        activeCount++;
        airDemand += p.windDraw * p.valve;
      }
    }

    const dtBlock = blockSize / sampleRate;
    if (this.windSagEnabled) {
      const targetP = Math.max(0.92, 1.0 - Math.min(0.055, airDemand * 0.0014));
      const kSpring = 42.0;
      const cDamp = 10.5;
      const acc = kSpring * (targetP - this.windPressure) - cDamp * this.windVel;
      this.windVel += acc * dtBlock;
      this.windPressure = Math.max(0.88, Math.min(1.04, this.windPressure + this.windVel * dtBlock));
    } else {
      this.windPressure += (1.0 - this.windPressure) * 0.12;
      this.windVel = 0;
    }

    this.swellPos += (this.swellTarget - this.swellPos) * 0.08;
    const swCutoff = 420.0 * Math.pow(36.0, this.swellPos);
    const swAlpha = Math.min(0.96, 1.0 - Math.exp((-2.0 * Math.PI * swCutoff) / sampleRate));
    const swGain = 0.22 + 0.78 * Math.pow(this.swellPos, 1.15);

    const tremInc = (2.0 * Math.PI * 5.45) / sampleRate;

    let pk0 = 0, pk1 = 0, pk2 = 0, pk3 = 0, pk4 = 0;

    // Zero the 5 pre-allocated per-zone block buffers
    const zb0 = this.zoneBufs[0];
    const zb1 = this.zoneBufs[1];
    const zb2 = this.zoneBufs[2];
    const zb3 = this.zoneBufs[3];
    const zb4 = this.zoneBufs[4];
    zb0.fill(0, 0, blockSize);
    zb1.fill(0, 0, blockSize);
    zb2.fill(0, 0, blockSize);
    zb3.fill(0, 0, blockSize);
    zb4.fill(0, 0, blockSize);

    // Block-rate Swell Tremulant LFO (5.45 Hz -> smooth over 2.67 ms block)
    let swellWind = this.windPressure;
    if (this.tremulant) {
      this.tremPhase += tremInc * blockSize;
      if (this.tremPhase > 6.2831853) this.tremPhase -= 6.2831853;
      const lfo = Math.sin(this.tremPhase) + 0.14 * Math.sin(2.0 * this.tremPhase);
      swellWind *= 1.0 + 0.028 * lfo;
    }

    // Process each active physical pipe in a cache-hot 128-sample inner block loop!
    for (let i = 0; i < this.maxVoices; i++) {
      const pipe = this.pipes[i];
      if (!pipe.active) continue;
      const zi = pipe.zoneIndex;
      pipe.processBlock(this.zoneBufs[zi], zi === 2 ? swellWind : this.windPressure, blockSize);
    }

    // Zone-bus level. It was 0.34 until 2026-12-09: full organ then ran up to 7.6 dB over the
    // knee of softLimit on every loud chord, and the flattened peaks came out as fuzz in the
    // treble (up to -12 dB against the music between 8 and 16 kHz). At 0.136, 8 dB lower, the
    // loudest passage of the repertoire stays under the knee, and OUTPUT_TRIM_DB in
    // audio-engine.js gives the 8 dB back after the mix, where there is room for it.
    const gBus = 0.136;
    let st0 = this.stealTails[0];
    let st1 = this.stealTails[1];
    let st2 = this.stealTails[2];
    let st3 = this.stealTails[3];
    let st4 = this.stealTails[4];
    for (let s = 0; s < blockSize; s++) {
      st0 *= 0.988; st1 *= 0.988; st2 *= 0.988; st3 *= 0.988; st4 *= 0.988;
      let z0 = zb0[s] + st0;
      let z1 = zb1[s] + st1;
      let z2 = zb2[s] + st2;
      let z3 = zb3[s] + st3;
      let z4 = zb4[s] + st4;

      this.swLp1 += swAlpha * (z2 - this.swLp1);
      this.swLp2 += swAlpha * (this.swLp1 - this.swLp2);
      if (!Number.isFinite(this.swLp2)) {
        this.swLp1 = 0;
        this.swLp2 = 0;
      }
      z2 = this.swLp2 * swGain;

      if (this.clapperRemaining > 0) {
        const progress = 1.0 - this.clapperRemaining / this.clapperTotal;
        const env = Math.pow(1.0 - progress, 2.4);
        const raw = (Math.random() * 2 - 1) * env * 0.85;
        this.clapperLp += 0.42 * (raw - this.clapperLp);
        const clap = (this.clapperLp + raw * 0.35) * 0.55;
        z0 += clap * 0.8;
        z1 += clap;
        z2 += clap;
        z3 += clap;
        z4 += clap * 0.8;
        this.clapperRemaining--;
      }

      let consoleAct = 0;
      for (let i = 0; i < this.actionVoices.length; i++) {
        const av = this.actionVoices[i];
        if (av.active) consoleAct += av.processSample();
      }

      // Finite NaN/Inf firewall before output so a convolver can NEVER be poisoned!
      z0 = Number.isFinite(z0) ? softLimit(z0 * gBus) : 0;
      z1 = Number.isFinite(z1) ? softLimit(z1 * gBus) : 0;
      z2 = Number.isFinite(z2) ? softLimit(z2 * gBus) : 0;
      z3 = Number.isFinite(z3) ? softLimit(z3 * gBus) : 0;
      z4 = Number.isFinite(z4) ? softLimit(z4 * gBus) : 0;
      consoleAct = Number.isFinite(consoleAct) ? softLimit(consoleAct * 0.064) : 0;

      if (is6Ch) {
        out[0][s] = z0;
        out[1][s] = z1;
        out[2][s] = z2;
        out[3][s] = z3;
        out[4][s] = z4;
        out[5][s] = consoleAct;
      } else {
        out[0][s] = softLimit(z0 * 0.9 + z1 * 0.85 + z2 * 0.707 + z3 * 0.25 + z4 * 0.15 + consoleAct * 0.3);
        out[1][s] = softLimit(z4 * 0.9 + z3 * 0.85 + z2 * 0.707 + z1 * 0.25 + z0 * 0.15 + consoleAct * 0.3);
      }

      const a0 = Math.abs(z0); if (a0 > pk0) pk0 = a0;
      const a1 = Math.abs(z1); if (a1 > pk1) pk1 = a1;
      const a2 = Math.abs(z2); if (a2 > pk2) pk2 = a2;
      const a3 = Math.abs(z3); if (a3 > pk3) pk3 = a3;
      const a4 = Math.abs(z4); if (a4 > pk4) pk4 = a4;
    }
    this.stealTails[0] = Math.abs(st0) < 1e-7 ? 0 : st0;
    this.stealTails[1] = Math.abs(st1) < 1e-7 ? 0 : st1;
    this.stealTails[2] = Math.abs(st2) < 1e-7 ? 0 : st2;
    this.stealTails[3] = Math.abs(st3) < 1e-7 ? 0 : st3;
    this.stealTails[4] = Math.abs(st4) < 1e-7 ? 0 : st4;

    this.zoneMeters[0] = Math.max(pk0, this.zoneMeters[0] * 0.84);
    this.zoneMeters[1] = Math.max(pk1, this.zoneMeters[1] * 0.84);
    this.zoneMeters[2] = Math.max(pk2, this.zoneMeters[2] * 0.84);
    this.zoneMeters[3] = Math.max(pk3, this.zoneMeters[3] * 0.84);
    this.zoneMeters[4] = Math.max(pk4, this.zoneMeters[4] * 0.84);

    this.loadMs += Date.now() - startedMs;
    this.loadFrames += blockSize;
    if (this.loadFrames >= sampleRate) this._judgeLoad();

    this.telemetryCounter += blockSize;
    if (this.telemetryCounter >= Math.floor(sampleRate / 24)) {
      this.telemetryCounter = 0;
      const zLevels = [
        this.zoneMeters[0],
        this.zoneMeters[1],
        this.zoneMeters[2],
        this.zoneMeters[3],
        this.zoneMeters[4],
      ];
      if (activeCount > this.peakPipes) this.peakPipes = activeCount;
      this.port.postMessage({
        type: 'telemetry',
        activePipes: activeCount,
        health: { steals: this.steals, hardSteals: this.hardSteals, lateEvents: this.lateEvents, maxLateMs: this.maxLateSec * 1000, peakPipes: this.peakPipes, load: this.load, voiceLimit: this.voiceLimit },
        windPressure: this.windPressure,
        airDemand,
        zoneLevels: zLevels,
        levelL: Math.min(1, Math.max(zLevels[0], zLevels[1], zLevels[2] * 0.75)),
        levelR: Math.min(1, Math.max(zLevels[4], zLevels[3], zLevels[2] * 0.75)),
      });
    }

    return true;
  }
}

registerProcessor('cathedral-organ-processor', CathedralOrganProcessor);
