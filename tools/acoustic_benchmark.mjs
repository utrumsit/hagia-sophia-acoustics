/**
 * Deterministic Cathedral Pipe Organ Acoustic Fidelity Benchmark
 *
 * Run via Apple JavaScriptCore:
 *   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m tools/acoustic_benchmark.mjs
 *
 * Evaluates our dry physical-modeling AudioWorklet (src/organ-worklet.js) against
 * real dry pipe organ acoustic measurements (tools/reference_profiles.json) across:
 *   1. Multi-partial Harmonic Log-Spectral Distance (H1..H12 dB error)          [28%]
 *   2. Even/Odd Spectral Structure & Reed Formant Accuracy                      [22%]
 *   3. Attack Transient & Chiff Realism (precursor + bloom lead + pull-in)      [20%]
 *   4. Living Air Micro-Fluctuation (0.5–4.5 Hz organic breath shimmer)         [15%]
 *   5. Pitch Accuracy, Stability, Release & Headroom (16 Hz – 4.2 kHz)          [15%]
 */

const FS = 48000;
const BLOCK = 128;

// Deterministic PRNG so benchmark results are 100% reproducible
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loadWorkletClass() {
  const src = readFile('src/organ-worklet.js');
  let registeredCtor = null;

  globalThis.sampleRate = FS;
  globalThis.currentFrame = 0;
  globalThis.currentTime = 0;
  globalThis.AudioWorkletProcessor = class AudioWorkletProcessor {
    constructor() {
      this.telemetry = [];
      this.port = {
        onmessage: null,
        postMessage: (msg) => {
          this.telemetry.push(msg);
        },
      };
    }
  };
  globalThis.registerProcessor = (name, ctor) => {
    if (name === 'cathedral-organ-processor') registeredCtor = ctor;
  };

  // Run worklet source in global scope
  const runner = new Function(src);
  runner();

  if (!registeredCtor) {
    throw new Error('Failed to register cathedral-organ-processor');
  }
  return registeredCtor;
}

function createProcessor(ProcessorCtor, seed = 424242) {
  Math.random = makeRng(seed);
  const proc = new ProcessorCtor();
  // Clean dry measurement state: wide-open swell, no wind sag, no tremulant, no couplers
  proc.port.onmessage({ data: { type: 'set_swell', value: 1.0 } });
  proc.port.onmessage({ data: { type: 'set_wind_sag', enabled: false } });
  proc.port.onmessage({ data: { type: 'set_tremulant', enabled: false } });
  proc.port.onmessage({ data: { type: 'set_coupler', coupler: 'swellToGreat', enabled: false } });
  proc.port.onmessage({ data: { type: 'set_coupler', coupler: 'greatToPedal', enabled: false } });
  proc.port.onmessage({ data: { type: 'set_coupler', coupler: 'swellToPedal', enabled: false } });
  return proc;
}

function renderSingleNote(ProcessorCtor, stopId, manual, midi, holdSec = 2.2, releaseSec = 0.35, seed = 1001) {
  const proc = createProcessor(ProcessorCtor, seed);
  proc.port.onmessage({ data: { type: 'set_stops', stops: [stopId] } });

  // Warm up swell smoothing to 1.0
  const warmCh = Array.from({ length: 6 }, () => new Float32Array(BLOCK));
  for (let b = 0; b < 40; b++) {
    proc.process([], [warmCh]);
  }
  proc.telemetry.length = 0;

  const holdSamples = Math.ceil(holdSec * FS);
  const relSamples = Math.ceil(releaseSec * FS);
  const totalSamples = holdSamples + relSamples;
  const numBlocks = Math.ceil(totalSamples / BLOCK);
  const mono = new Float32Array(numBlocks * BLOCK);
  const channels = Array.from({ length: 6 }, () => new Float32Array(numBlocks * BLOCK));
  const blockBuf = Array.from({ length: 6 }, () => new Float32Array(BLOCK));

  let noteReleased = false;
  let hasNaN = false;
  let peakAbs = 0;

  proc.port.onmessage({ data: { type: 'note_on', manual, midi } });

  for (let b = 0; b < numBlocks; b++) {
    const startSample = b * BLOCK;
    if (!noteReleased && startSample >= holdSamples) {
      proc.port.onmessage({ data: { type: 'note_off', manual, midi } });
      noteReleased = true;
    }
    for (let c = 0; c < 6; c++) blockBuf[c].fill(0);
    proc.process([], [blockBuf]);

    for (let s = 0; s < BLOCK; s++) {
      let sumPipes = 0;
      for (let c = 0; c < 6; c++) {
        const v = blockBuf[c][s];
        if (!Number.isFinite(v)) hasNaN = true;
        channels[c][startSample + s] = v;
        // Sum acoustic pipe channels 0..4 (exclude ch 5 console_action for dry pipe tone analysis)
        if (c < 5) sumPipes += v;
      }
      mono[startSample + s] = sumPipes;
      const a = Math.abs(sumPipes);
      if (a > peakAbs) peakAbs = a;
    }
  }

  return {
    mono,
    channels,
    holdSamples,
    totalSamples: numBlocks * BLOCK,
    hasNaN,
    peakAbs,
    telemetry: proc.telemetry,
  };
}

// Coherent Hann-windowed DFT magnitude at arbitrary frequency fHz
function dftMag(signal, start, len, fHz) {
  const end = Math.min(signal.length, start + len);
  const n = end - start;
  if (n < 16 || fHz <= 0 || fHz >= FS * 0.48) return 0;
  const w = (2 * Math.PI * fHz) / FS;
  let re = 0;
  let im = 0;
  const invN = 1 / (n - 1);
  let wSum = 0;
  for (let i = 0; i < n; i++) {
    const win = 0.5 - 0.5 * Math.cos(2 * Math.PI * i * invN);
    const x = signal[start + i] * win;
    const ph = w * i;
    re += x * Math.cos(ph);
    im -= x * Math.sin(ph);
    wSum += win;
  }
  return (2.0 * Math.hypot(re, im)) / Math.max(1e-9, wSum);
}

// Fine frequency peak search around expectedHz using coarse-to-fine golden search
function estimateFundamentalHz(signal, start, len, expectedHz) {
  const minF = expectedHz * Math.pow(2, -45 / 1200);
  const maxF = expectedHz * Math.pow(2, 45 / 1200);
  const steps = 36;
  let bestF = expectedHz;
  let bestM = -1;
  for (let i = 0; i <= steps; i++) {
    const f = minF + ((maxF - minF) * i) / steps;
    const m = dftMag(signal, start, len, f);
    if (m > bestM) {
      bestM = m;
      bestF = f;
    }
  }
  // Fine refinement (+/- 2.5 cents)
  let stepF = (maxF - minF) / steps;
  for (let iter = 0; iter < 5; iter++) {
    const fL = bestF - stepF * 0.5;
    const fR = bestF + stepF * 0.5;
    const mL = dftMag(signal, start, len, fL);
    const mR = dftMag(signal, start, len, fR);
    if (mL > bestM) {
      bestM = mL;
      bestF = fL;
    } else if (mR > bestM) {
      bestM = mR;
      bestF = fR;
    }
    stepF *= 0.5;
  }
  return { freq: bestF, mag: bestM };
}

function measureHarmonicsDb(signal, start, len, f0, count = 16) {
  const mags = new Float64Array(count);
  for (let k = 1; k <= count; k++) {
    const target = f0 * k;
    if (target >= FS * 0.46) {
      mags[k - 1] = 1e-9;
      continue;
    }
    // Search tiny +/- 6 cents around exact harmonic to catch slight dispersion
    let best = dftMag(signal, start, len, target);
    const df = target * 0.002;
    const m1 = dftMag(signal, start, len, target - df);
    const m2 = dftMag(signal, start, len, target + df);
    if (m1 > best) best = m1;
    if (m2 > best) best = m2;
    mags[k - 1] = Math.max(1e-9, best);
  }
  const h1 = Math.max(1e-9, mags[0]);
  const dbs = [];
  for (let k = 0; k < count; k++) {
    dbs.push(20 * Math.log10(mags[k] / h1));
  }
  return { mags, dbs };
}

function measureAttackTransient(signal, f0, profile) {
  const atk = profile.attack;
  if (!atk) return null;

  // Frame length scales so we get at least ~3 cycles of f0 (min 12 ms, max 60 ms)
  const frameMs = Math.max(12, Math.min(60, (3.2 / f0) * 1000));
  const frameLen = Math.round((frameMs / 1000) * FS);
  const hopLen = Math.round(0.004 * FS); // 4 ms hop

  // Steady-state references at 0.8s..1.4s
  const ssStart = Math.round(0.8 * FS);
  const ssLen = Math.round(0.5 * FS);
  const ssH1 = Math.max(1e-9, dftMag(signal, ssStart, ssLen, f0));
  const bloomK = atk.bloomHarmonic || 2;
  const ssHk = Math.max(1e-9, dftMag(signal, ssStart, ssLen, f0 * bloomK));

  // Chiff band: 2.1*f0 .. 3.8*f0 (5 probe frequencies)
  const chiffFreqs = [2.15, 2.5, 2.85, 3.15, 3.6].map((r) => Math.min(FS * 0.42, f0 * r));
  const bandEnergy = (start, len) => {
    let e = 0;
    for (const cf of chiffFreqs) {
      const m = dftMag(signal, start, len, cf);
      e += m * m;
    }
    return Math.sqrt(e / chiffFreqs.length);
  };

  const ssChiffRatio = bandEnergy(ssStart, ssLen) / ssH1;

  // Track H1, Hk, and chiff ratio across 0 .. 220 ms
  const maxFrames = Math.ceil((0.24 * FS) / hopLen);
  let t35H1 = null;
  let t35Hk = null;
  let maxEarlyChiffRatio = 0;

  for (let f = 0; f < maxFrames; f++) {
    const pos = f * hopLen;
    const tMs = ((pos + frameLen * 0.5) / FS) * 1000;
    const mH1 = dftMag(signal, pos, frameLen, f0);
    const mHk = dftMag(signal, pos, frameLen, f0 * bloomK);

    if (t35H1 === null && mH1 >= 0.35 * ssH1) t35H1 = tMs;
    if (t35Hk === null && mHk >= 0.35 * ssHk) t35Hk = tMs;

    // Precursor chiff window: before H1 has locked to 50% steady state (and within first 65 ms)
    if (mH1 < 0.55 * ssH1 && tMs <= 65 && pos >= Math.round(0.003 * FS)) {
      const ch = bandEnergy(pos, frameLen);
      const ratio = ch / Math.max(ssH1 * 0.015, mH1);
      if (ratio > maxEarlyChiffRatio) maxEarlyChiffRatio = ratio;
    }
  }

  const chiffBoostDb = 20 * Math.log10(Math.max(1e-6, maxEarlyChiffRatio) / Math.max(1e-6, ssChiffRatio));
  const bloomLeadMs = t35H1 !== null && t35Hk !== null ? t35H1 - t35Hk : 0;

  // Transient pitch pull-in: measure fundamental frequency during early lock-in (20..95 ms) vs steady state
  // Use bandpass-filtered instantaneous frequency or short-frame DFT peak search
  const pullFrameLen = Math.max(Math.round((4.5 / f0) * FS), Math.round(0.022 * FS));
  let maxPullCents = 0;
  let signedPullCents = 0;
  for (const tStartMs of [12, 22, 34, 48, 64]) {
    const pStart = Math.round((tStartMs / 1000) * FS);
    const est = estimateFundamentalHz(signal, pStart, pullFrameLen, f0);
    // Only count frames where fundamental is audible (> 6% steady state)
    if (est.mag > 0.06 * ssH1) {
      const cents = 1200 * Math.log2(est.freq / f0);
      if (Math.abs(cents) > maxPullCents) {
        maxPullCents = Math.abs(cents);
        signedPullCents = cents;
      }
    }
  }

  return {
    chiffBoostDb,
    bloomLeadMs,
    pullInCents: maxPullCents,
    signedPullCents,
    t35H1: t35H1 ?? 0,
    t35Hk: t35Hk ?? 0,
  };
}

function measureLivingAir(signal, f0) {
  // Analyze steady-state sustain from 0.85s to 2.15s in 32 ms windows stepped by 16 ms (~62.5 Hz modulation rate)
  const startSec = 0.85;
  const endSec = 2.12;
  const winLen = Math.max(Math.round(0.032 * FS), Math.round((3.0 / f0) * FS));
  const hop = Math.round(0.016 * FS);

  const rmsArr = [];
  const brightArr = [];

  for (let p = Math.round(startSec * FS); p + winLen < Math.round(endSec * FS); p += hop) {
    let e = 0;
    for (let i = 0; i < winLen; i++) {
      const v = signal[p + i];
      e += v * v;
    }
    rmsArr.push(Math.sqrt(e / winLen));

    const h1 = Math.max(1e-9, dftMag(signal, p, winLen, f0));
    const h2 = dftMag(signal, p, winLen, f0 * 2);
    const h3 = dftMag(signal, p, winLen, f0 * 3);
    const h4 = dftMag(signal, p, winLen, f0 * 4);
    brightArr.push((h2 + h3 + h4) / h1);
  }

  const stats = (arr) => {
    if (arr.length < 8) return 0;
    // Smooth with 3-point moving average to isolate 0.5-6 Hz organic drift (not high-freq noise)
    const sm = [];
    for (let i = 1; i < arr.length - 1; i++) {
      sm.push((arr[i - 1] + 2 * arr[i] + arr[i + 1]) * 0.25);
    }
    let mean = 0;
    for (const v of sm) mean += v;
    mean /= sm.length;
    if (mean <= 1e-9) return 0;
    let varSum = 0;
    for (const v of sm) {
      const d = v - mean;
      varSum += d * d;
    }
    return (Math.sqrt(varSum / sm.length) / mean) * 100.0; // percent CV
  };

  return {
    ampModPct: stats(rmsArr),
    timbreModPct: stats(brightArr),
  };
}

function rangeScore(val, minOk, maxOk, softMargin) {
  if (val >= minOk && val <= maxOk) return 100;
  const dist = val < minOk ? minOk - val : val - maxOk;
  return Math.max(0, 100 * Math.exp(-Math.pow(dist / softMargin, 1.5)));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function runBenchmark() {
  const ref = JSON.parse(readFile('tools/reference_profiles.json'));
  const ProcessorCtor = loadWorkletClass();

  const stopIds = Object.keys(ref.stops);
  const stopReports = [];

  let sumLsdScore = 0;
  let sumStructScore = 0;
  let sumAttackScore = 0;
  let attackCount = 0;
  let sumLivingScore = 0;

  let anyNaN = false;
  let maxDcOffset = 0;
  let maxReleaseResidualDb = -120;

  // Track 6-channel spatial routing & console action
  let isSixChannel = false;
  let consoleActionPeak = 0;
  let hasZoneLevels = false;
  let zoneRoutingCorrect = 0;
  let zoneRoutingTotal = 0;

  for (let idx = 0; idx < stopIds.length; idx++) {
    const stopId = stopIds[idx];
    const prof = ref.stops[stopId];
    const render = renderSingleNote(ProcessorCtor, stopId, prof.manual, prof.midi, 2.2, 0.35, 2000 + idx * 97);
    if (render.hasNaN) anyNaN = true;

    // Check 6-channel & zone routing
    const chPeaks = render.channels.map((ch) => {
      let pk = 0;
      for (let i = 0; i < ch.length; i++) {
        const a = Math.abs(ch[i]);
        if (a > pk) pk = a;
      }
      return pk;
    });
    if (chPeaks[2] > 1e-4 || chPeaks[3] > 1e-4 || chPeaks[4] > 1e-4 || chPeaks[5] > 1e-5) {
      isSixChannel = true;
    }
    if (chPeaks[5] > consoleActionPeak) consoleActionPeak = chPeaks[5];
    if (render.telemetry.some((t) => Array.isArray(t.zoneLevels) && t.zoneLevels.length === 5)) {
      hasZoneLevels = true;
    }

    const expectedZone = prof.manual === 'swell' ? 2 : (prof.midi & 1) === 0 ? (prof.manual === 'pedal' ? 0 : 1) : (prof.manual === 'pedal' ? 4 : 3);
    zoneRoutingTotal++;
    let dominantZone = 0;
    for (let z = 1; z < 5; z++) {
      if (chPeaks[z] > chPeaks[dominantZone]) dominantZone = z;
    }
    if (dominantZone === expectedZone && chPeaks[expectedZone] > 1e-4) zoneRoutingCorrect++;

    // Steady-state window (0.75s .. 1.95s)
    const ssStart = Math.round(0.75 * FS);
    const ssLen = Math.round(1.15 * FS);

    // DC offset
    let dcSum = 0;
    for (let i = ssStart; i < ssStart + ssLen; i++) dcSum += render.mono[i];
    const dcOff = Math.abs(dcSum / ssLen);
    if (dcOff > maxDcOffset) maxDcOffset = dcOff;

    // Release decay check: RMS in last 50 ms of 350 ms release vs steady state RMS
    let ssRms = 0;
    for (let i = ssStart; i < ssStart + Math.round(0.2 * FS); i++) ssRms += render.mono[i] * render.mono[i];
    ssRms = Math.sqrt(ssRms / Math.round(0.2 * FS));

    const relTailStart = render.holdSamples + Math.round(0.28 * FS);
    const relTailLen = Math.round(0.05 * FS);
    let tailRms = 0;
    for (let i = relTailStart; i < relTailStart + relTailLen; i++) tailRms += render.mono[i] * render.mono[i];
    tailRms = Math.sqrt(tailRms / relTailLen);
    const relDb = 20 * Math.log10(Math.max(1e-7, tailRms) / Math.max(1e-7, ssRms));
    if (relDb > maxReleaseResidualDb) maxReleaseResidualDb = relDb;

    // Fundamental estimation
    const est = estimateFundamentalHz(render.mono, ssStart, Math.round(0.6 * FS), prof.expectedHz);
    const centsErr = 1200 * Math.log2(est.freq / prof.expectedHz);

    // 1. Multi-partial Harmonic Log-Spectral Distance (H1..H12)
    const { mags, dbs } = measureHarmonicsDb(render.mono, ssStart, ssLen, est.freq, 16);
    let sqErr = 0;
    let wTot = 0;
    for (let k = 1; k < 12; k++) {
      // Weight H2..H8 highest (1.0), H9..H12 slightly gentler (0.65), floor at -55 dB
      const w = k < 8 ? 1.0 : 0.65;
      const measClamped = Math.max(-55, dbs[k]);
      const refClamped = Math.max(-55, prof.harmonicsDb[k]);
      const diff = measClamped - refClamped;
      sqErr += w * diff * diff;
      wTot += w;
    }
    const lsdDb = Math.sqrt(sqErr / wTot);
    const lsdScore = clamp(100 * Math.exp(-Math.pow(lsdDb / 13.5, 1.45)), 0, 100);
    sumLsdScore += lsdScore;

    // 2. Even/Odd Spectral Structure & Formant Accuracy
    let numCentroid = 0;
    let denCentroid = 0;
    for (let k = 0; k < 16; k++) {
      numCentroid += (k + 1) * mags[k];
      denCentroid += mags[k];
    }
    const centroidH = numCentroid / Math.max(1e-9, denCentroid);
    const centroidScore = rangeScore(centroidH, prof.centroidHarmonicRange[0], prof.centroidHarmonicRange[1], 1.6);

    let specificStructScore = 100;
    let structNote = '';
    if (prof.family === 'flue_stopped') {
      const oddAvg = (dbs[2] + dbs[4]) * 0.5;
      const evenAvg = (dbs[1] + dbs[3] + dbs[5]) / 3;
      const oddOverEvenDb = oddAvg - evenAvg;
      specificStructScore = oddOverEvenDb >= prof.oddOverEvenMinDb
        ? 100
        : clamp(100 * Math.exp(-Math.pow((prof.oddOverEvenMinDb - oddOverEvenDb) / 10.0, 1.4)), 0, 100);
      structNote = `odd>even ${oddOverEvenDb.toFixed(1)}dB`;
    } else if (prof.family === 'flue_open') {
      const evenP = mags[1] * mags[1] + mags[3] * mags[3] + mags[5] * mags[5];
      const oddP = mags[0] * mags[0] + mags[2] * mags[2] + mags[4] * mags[4];
      const eoDb = 10 * Math.log10(Math.max(1e-12, evenP) / Math.max(1e-12, oddP));
      specificStructScore = rangeScore(eoDb, prof.evenToOddDbRange[0], prof.evenToOddDbRange[1], 5.5);
      structNote = `E/O ${eoDb.toFixed(1)}dB`;
    } else if (prof.family === 'reed') {
      // Check formant band peak & upper harmonic richness H8..H16
      const [fLo, fHi] = prof.formantBandHz;
      let peakFormantDb = -80;
      for (let k = 1; k < 16; k++) {
        const fk = est.freq * (k + 1);
        if (fk >= fLo && fk <= fHi && dbs[k] > peakFormantDb) peakFormantDb = dbs[k];
      }
      const fScore = peakFormantDb >= prof.formantBoostMinDb
        ? 100
        : clamp(100 * Math.exp(-Math.pow((prof.formantBoostMinDb - peakFormantDb) / 8.0, 1.4)), 0, 100);

      let upperSum = 0;
      for (let k = 7; k < 16; k++) upperSum += dbs[k];
      const upperAvgDb = upperSum / 9;
      const uScore = upperAvgDb >= prof.upperHarmonicsH8to16MinDb
        ? 100
        : clamp(100 * Math.exp(-Math.pow((prof.upperHarmonicsH8to16MinDb - upperAvgDb) / 10.0, 1.4)), 0, 100);

      specificStructScore = 0.55 * fScore + 0.45 * uScore;
      structNote = `formantPk ${peakFormantDb.toFixed(1)}dB, H8-16 ${upperAvgDb.toFixed(1)}dB`;
    }
    const structScore = 0.4 * centroidScore + 0.6 * specificStructScore;
    sumStructScore += structScore;

    // 3. Attack Transient & Chiff Realism (for flue pipes)
    let atkReport = null;
    let atkScore = null;
    if (prof.attack) {
      atkReport = measureAttackTransient(render.mono, est.freq, prof);
      const chiffSc = atkReport.chiffBoostDb >= prof.attack.chiffPrecursorMinDb
        ? 100
        : clamp(100 * Math.exp(-Math.pow((prof.attack.chiffPrecursorMinDb - atkReport.chiffBoostDb) / 5.0, 1.4)), 0, 100);
      const bloomSc = rangeScore(
        atkReport.bloomLeadMs,
        prof.attack.bloomLeadMsRange[0],
        prof.attack.bloomLeadMsRange[1],
        8.0
      );
      const pullSc = rangeScore(
        atkReport.pullInCents,
        prof.attack.pitchPullInCentsRange[0],
        prof.attack.pitchPullInCentsRange[1],
        6.5
      );
      atkScore = 0.35 * chiffSc + 0.35 * bloomSc + 0.30 * pullSc;
      sumAttackScore += atkScore;
      attackCount++;
    }

    // 4. Living Air Micro-Fluctuation
    const living = measureLivingAir(render.mono, est.freq);
    const ampSc = rangeScore(living.ampModPct, prof.livingAir.ampModPctRange[0], prof.livingAir.ampModPctRange[1], 0.55);
    const timSc = rangeScore(living.timbreModPct, prof.livingAir.timbreModPctRange[0], prof.livingAir.timbreModPctRange[1], 0.9);
    const livingScore = 0.5 * ampSc + 0.5 * timSc;
    sumLivingScore += livingScore;

    stopReports.push({
      stopId,
      label: prof.label,
      freqHz: est.freq,
      centsErr,
      lsdDb,
      lsdScore,
      centroidH,
      structScore,
      structNote,
      atkReport,
      atkScore,
      living,
      livingScore,
      relDb,
      h1to8: dbs.slice(0, 8).map((v) => Number(v.toFixed(1))),
    });
  }

  // 5. Pitch Sweep (16 Hz – 4.2 kHz) & Full Tutti Chord Headroom Stress Test
  const pitchErrors = [];
  for (let i = 0; i < ref.pitchSweep.length; i++) {
    const item = ref.pitchSweep[i];
    const render = renderSingleNote(ProcessorCtor, item.stopId, item.manual, item.midi, 1.3, 0.25, 5000 + i * 31);
    if (render.hasNaN) anyNaN = true;
    const est = estimateFundamentalHz(render.mono, Math.round(0.55 * FS), Math.round(0.65 * FS), item.expectedHz);
    const cents = Math.abs(1200 * Math.log2(est.freq / item.expectedHz));
    pitchErrors.push({ ...item, measuredHz: est.freq, cents });
  }
  const meanPitchCents = pitchErrors.reduce((a, b) => a + b.cents, 0) / pitchErrors.length;
  const maxPitchCents = Math.max(...pitchErrors.map((p) => p.cents));

  // Polyphonic Tutti Headroom & CPU benchmark (12-note full cathedral chord, all major stops engaged!)
  const tuttiProc = createProcessor(ProcessorCtor, 9999);
  tuttiProc.port.onmessage({
    data: {
      type: 'set_stops',
      stops: [
        'great_montre16', 'great_principal8', 'great_prestant4', 'great_doublette2', 'great_pleinjeu', 'great_trompette8',
        'swell_bourdon8', 'swell_gambe8', 'swell_hautbois8',
        'pedal_soubasse32', 'pedal_contrebasse16', 'pedal_bombarde16',
      ],
    },
  });
  const chordNotes = [
    ['pedal', 24], ['pedal', 36],
    ['great', 48], ['great', 55], ['great', 60], ['great', 64], ['great', 67], ['great', 72],
    ['swell', 55], ['swell', 60], ['swell', 64], ['swell', 67],
  ];
  for (const [m, n] of chordNotes) tuttiProc.port.onmessage({ data: { type: 'note_on', manual: m, midi: n } });

  const t0 = performance.now();
  const tuttiBlock = Array.from({ length: 6 }, () => new Float32Array(BLOCK));
  const tuttiBlocks = Math.ceil((1.0 * FS) / BLOCK); // 1.0 sec audio
  let tuttiPeak = 0;
  for (let b = 0; b < tuttiBlocks; b++) {
    for (let c = 0; c < 6; c++) tuttiBlock[c].fill(0);
    tuttiProc.process([], [tuttiBlock]);
    for (let c = 0; c < 6; c++) {
      for (let s = 0; s < BLOCK; s++) {
        const v = tuttiBlock[c][s];
        if (!Number.isFinite(v)) anyNaN = true;
        const a = Math.abs(v);
        if (a > tuttiPeak) tuttiPeak = a;
      }
    }
  }
  const tuttiRenderMs = performance.now() - t0;
  const lastTelem = tuttiProc.telemetry[tuttiProc.telemetry.length - 1] || {};

  // Compute sub-scores
  const harmonicScore = sumLsdScore / stopIds.length;
  const structureScore = sumStructScore / stopIds.length;
  const attackScore = attackCount > 0 ? sumAttackScore / attackCount : 0;
  const livingScore = sumLivingScore / stopIds.length;

  const pitchMeanSc = rangeScore(meanPitchCents, 0, 2.5, 4.0);
  const pitchMaxSc = rangeScore(maxPitchCents, 0, 5.5, 8.0);
  const dcSc = maxDcOffset < 0.003 ? 100 : clamp(100 * Math.exp(-(maxDcOffset - 0.003) / 0.01), 0, 100);
  const relSc = maxReleaseResidualDb <= -40 ? 100 : clamp(100 - (maxReleaseResidualDb + 40) * 3.0, 0, 100);
  const headroomSc = !anyNaN && tuttiPeak <= 0.995 && tuttiPeak >= 0.05 ? 100 : anyNaN ? 0 : 60;
  const stabilityScore = 0.35 * pitchMeanSc + 0.25 * pitchMaxSc + 0.15 * dcSc + 0.15 * relSc + 0.10 * headroomSc;

  const overallScore =
    0.28 * harmonicScore +
    0.22 * structureScore +
    0.20 * attackScore +
    0.15 * livingScore +
    0.15 * stabilityScore;

  // Print detailed deterministic report
  print('========================================================================');
  print('  GRAND-ORGUE v2 — DETERMINISTIC PHYSICAL ACOUSTIC FIDELITY BENCHMARK');
  print('========================================================================');
  for (const r of stopReports) {
    const atkStr = r.atkReport
      ? `chiff +${r.atkReport.chiffBoostDb.toFixed(1)}dB | H-lead ${r.atkReport.bloomLeadMs.toFixed(1)}ms | pull ${r.atkReport.pullInCents.toFixed(1)}¢ (${r.atkScore.toFixed(0)})`
      : 'reed attack';
    print(
      `${r.stopId.padEnd(18)} | LSD ${r.lsdDb.toFixed(1).padStart(4)}dB (${r.lsdScore.toFixed(0).padStart(3)}) | ` +
      `C=${r.centroidH.toFixed(2)} ${r.structNote.padEnd(24)} (${r.structScore.toFixed(0).padStart(3)}) | ` +
      `Air ${r.living.ampModPct.toFixed(2)}%/${r.living.timbreModPct.toFixed(2)}% (${r.livingScore.toFixed(0).padStart(3)}) | ${atkStr}`
    );
    print(`   H1..H8 (dB): [${r.h1to8.join(', ')}] | pitch ${r.centsErr >= 0 ? '+' : ''}${r.centsErr.toFixed(1)}¢ | rel ${r.relDb.toFixed(1)}dB`);
  }
  print('------------------------------------------------------------------------');
  print(`Pitch Sweep (16 Hz – 4.2 kHz): mean ${meanPitchCents.toFixed(2)}¢, max ${maxPitchCents.toFixed(2)}¢`);
  for (const p of pitchErrors) {
    print(`   ${p.stopId.padEnd(18)} MIDI ${String(p.midi).padStart(2)}: target ${p.expectedHz.toFixed(2).padStart(7)} Hz -> ${p.measuredHz.toFixed(2).padStart(7)} Hz (${p.cents.toFixed(2)}¢)`);
  }
  print('------------------------------------------------------------------------');
  print(`6-Channel Architecture: ${isSixChannel ? 'YES (6-ch spatial zones + console_action)' : 'NO (legacy 2-ch stereo)'}`);
  print(`Zone Routing Match:     ${zoneRoutingCorrect}/${zoneRoutingTotal} | Console Action Peak: ${consoleActionPeak.toFixed(4)} | zoneLevels telemetry: ${hasZoneLevels}`);
  print(`Tutti Stress (12 notes, ${lastTelem.activePipes || '?'} active pipes): peak=${tuttiPeak.toFixed(3)}, 1.0s rendered in ${tuttiRenderMs.toFixed(1)} ms (${(1000 / Math.max(1, tuttiRenderMs)).toFixed(1)}x realtime), NaNs=${anyNaN}`);
  print('========================================================================');
  print(`  1. Harmonic Log-Spectral Distance (28%): ${harmonicScore.toFixed(1)} / 100`);
  print(`  2. Spectral Structure & Formants  (22%): ${structureScore.toFixed(1)} / 100`);
  print(`  3. Attack Transient & Chiff       (20%): ${attackScore.toFixed(1)} / 100`);
  print(`  4. Living Air Micro-Fluctuation   (15%): ${livingScore.toFixed(1)} / 100`);
  print(`  5. Pitch Stability & Headroom     (15%): ${stabilityScore.toFixed(1)} / 100`);
  print('------------------------------------------------------------------------');
  print(`  OVERALL ACOUSTIC FIDELITY SCORE:         ${overallScore.toFixed(1)} / 100`);
  print('========================================================================');

  if (anyNaN) {
    throw new Error('Benchmark FAILED: NaN/Inf detected in audio output!');
  }
}

runBenchmark();
