/**
 * Organ audio test harness (no 3D code).
 *
 * Stage 1 (worklet only):  OfflineAudioContext(6 ch) <- instrumented real worklet.
 * Stage 2 (full engine):   OfflineAudioContext(2 ch) <- real OrganAudioEngine graph
 *                          (panners, A/B convolver bank, master chain) <- same worklet.
 *
 * The message sequence fed to the worklet is produced by the REAL main.js methods
 * (noteOn, noteOff, _applyPreset, _setSwell, _startScore, _demoTick, stopDemo, _ensureAudio):
 * their source is extracted from /src/main.js at run time and executed against stubs
 * for the DOM / 3D objects and a virtual setTimeout clock, with the real
 * OrganAudioEngine control methods recording what they would post to the worklet.
 * So a fault in reference counting, scheduling or registration shows up here too,
 * and the harness tracks future edits to main.js automatically.
 *
 * What "should" sound is derived independently from the score (truth model below).
 *
 * Everything is exposed on window.harness (open /tools/audio-harness/index.html on the dev
 * server and call it from the console or from a browser-automation script).
 */
import { DEMO_SCORES, REGISTRATION_PRESETS } from '/src/demo-scores.js';
import { STOP_CATALOG } from '/src/pipe-layout.js';
import { OrganAudioEngine } from '/src/audio-engine.js';

const WORKLET_URL = '/tools/audio-harness/harness-worklet.js';
const STOP_BY_ID = new Map(STOP_CATALOG.map((s) => [s.id, s]));
const MIXTURE_RANKS = 4;
const COMPASS = { great: [36, 96], swell: [36, 96], pedal: [24, 55] };
const UI_COMPASS = { great: [36, 84], swell: [36, 84], pedal: [24, 55] };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Worklet A/B switch: `guard: false` on a run reproduces the pre-fix pipe speech behaviour.
const GUARD_OFF = { frame: 0, msg: { type: 'set_speech_fixes', peakGuard: false, restrike: false } };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---------------------------------------------------------------------------
// Virtual main-thread clock (setTimeout model, with optional main-thread stalls)
// ---------------------------------------------------------------------------
class VirtualClock {
  /**
   * @param {{ stalls?: Array<{at:number, dur:number}>, perTimerCostMs?: number }} opts
   *   stalls: intervals (ms, relative to clock zero) during which the main thread is busy
   *   and no timer can fire; timers that fall due inside one fire back to back at its end,
   *   in order, exactly as a blocked browser main thread does.
   */
  constructor(opts = {}) {
    this.now = 0;
    this.seq = 0;
    this.timers = [];
    this.cleared = new Set();
    this.stalls = (opts.stalls || []).slice().sort((a, b) => a.at - b.at);
    this.perTimerCostMs = opts.perTimerCostMs || 0;
    this.setTimeout = (fn, delay) => {
      const id = ++this.seq;
      const d = Math.max(0, Math.trunc(Number(delay) || 0));
      this.timers.push({ id, due: this.now + d, fn });
      this.now += this.perTimerCostMs;
      return id;
    };
    this.clearTimeout = (id) => {
      this.cleared.add(id);
    };
  }

  _afterStalls(t) {
    let out = t;
    for (const s of this.stalls) {
      if (out >= s.at && out < s.at + s.dur) out = s.at + s.dur;
    }
    return out;
  }

  runAll(limitMs = Infinity) {
    // A timer chain that keeps re-arming itself with a zero delay never lets virtual time
    // advance; in a browser that is a busy main thread, here it would be an endless loop
    // (and a renderer stuck at 100 % CPU). Stop and say so instead.
    let lastNow = this.now;
    let stuck = 0;
    for (;;) {
      if (this.now !== lastNow) { lastNow = this.now; stuck = 0; } else if (++stuck > 20000) {
        throw new Error(`VirtualClock: ${stuck} timers fired at t=${this.now} ms without time advancing (zero-delay timer loop)`);
      }
      let best = -1;
      for (let i = 0; i < this.timers.length; i++) {
        const t = this.timers[i];
        if (best < 0 || t.due < this.timers[best].due || (t.due === this.timers[best].due && t.id < this.timers[best].id)) best = i;
      }
      if (best < 0) return;
      const [t] = this.timers.splice(best, 1);
      if (this.cleared.has(t.id)) continue;
      if (t.due > limitMs) return;
      this.now = this._afterStalls(Math.max(this.now, t.due));
      t.fn();
    }
  }
}

// ---------------------------------------------------------------------------
// Real main.js methods, extracted from source and run against stubs
// ---------------------------------------------------------------------------
const MAIN_METHODS = [
  '_ensureAudio', '_toggleStop', '_applyPreset', '_clearActivePistonHighlight', '_syncCouplerButtons',
  '_setStops', '_setSwell', 'noteOn', 'noteOff', 'allNotesOff', '_fireAcousticClapper',
  '_startScore', '_cueScore', '_dispatchScoreEvent', '_demoTick', '_releaseAllNotes',
  'pauseDemo', 'resumeDemo', 'seekDemo', 'stopDemo',
];

let mainSourcePromise = null;
async function loadMainSource() {
  if (!mainSourcePromise) {
    mainSourcePromise = fetch('/src/main.js', { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error(`cannot fetch /src/main.js: ${r.status}`);
      return r.text();
    });
  }
  return mainSourcePromise;
}

function extractMethod(src, name) {
  const re = new RegExp(`\\n  (?:async )?${name.replace(/[$]/g, '\\$')}\\([^)]*\\) \\{\\n`);
  const m = re.exec(src);
  if (!m) throw new Error(`main.js method not found: ${name}`);
  const end = src.indexOf('\n  }\n', m.index + 1);
  if (end < 0) throw new Error(`main.js method end not found: ${name}`);
  return src.slice(m.index + 1, end + 4);
}

async function buildAppSimClass() {
  const src = await loadMainSource();
  const bodies = MAIN_METHODS.map((n) => extractMethod(src, n));
  const factory = new Function(
    'clamp', 'REGISTRATION_PRESETS', 'STOP_CATALOG', 'setTimeout', 'clearTimeout', 'document', 'performance',
    'setPressed', 'syncRangeFill',
    `return class AppSim {\n  constructor(init) { Object.assign(this, init); }\n${bodies.join('\n')}\n};`
  );
  return { factory, bodies: Object.fromEntries(MAIN_METHODS.map((n, i) => [n, bodies[i]])) };
}

const stubDocument = {
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
};

/** Real OrganAudioEngine control methods; only the port and the graph are replaced by a recorder. */
function makeRecordingAudio(clock, log) {
  const audio = Object.create(OrganAudioEngine.prototype);
  audio.ready = false;
  audio.ctx = null;
  audio.pendingIR = null;
  audio.initializing = null;
  audio.organNode = { port: { postMessage: (msg) => log.push({ tMs: clock.now, msg: JSON.parse(JSON.stringify(msg)) }) } };
  audio.unlockSync = () => {};
  audio.init = async () => { audio.ready = true; };
  audio.setListenerPose = () => {};
  audio.loadRaycastIR = () => {};
  audio.setWetMix = () => {};
  audio.setMasterVolume = () => {};
  audio.getSampleRate = () => 48000;
  return audio;
}

/**
 * Run the real main.js demo path for one score on a virtual clock.
 * Returns the worklet messages with the (virtual) main-thread time at which each was posted.
 */
async function simulateDemo(score, opts = {}) {
  const { factory } = await buildAppSimClass();
  const clock = new VirtualClock({ stalls: opts.stalls, perTimerCostMs: opts.perTimerCostMs });
  const noop = () => {};
  const AppSim = factory(clamp, REGISTRATION_PRESETS, STOP_CATALOG, clock.setTimeout, clock.clearTimeout, stubDocument, { now: () => clock.now }, noop, noop);
  const log = [];
  const app = new AppSim({
    // State exactly as CathedralOrganApp's constructor leaves it
    activeStops: new Set(REGISTRATION_PRESETS.fonds.stops),
    couplers: { ...REGISTRATION_PRESETS.fonds.couplers },
    tremulant: false,
    windSag: true,
    swellValue: 0.72,
    activeNotesCount: new Map(),
    keyEls: new Map(),
    stopButtons: new Map(),
    latchedPedals: new Set(),
    qwertyHeld: new Map(),
    demoPlaying: false,
    demoTimers: [],
    demoScore: null,
    demoPaused: false,
    demoIndex: 0,
    demoPosSec: 0,
    demoStartMs: 0,
    latestRaycastResult: null,
    console3d: { setKeyState: noop, setStopState: noop, setAllKeysUp: noop, setSwell: noop, setStops: noop },
    organ3d: { setSwell: noop },
    _pushListenerPoseToAudio: noop,
    _scheduleRaycast: noop,
    audio: null,
  });
  app.audio = makeRecordingAudio(clock, log);

  await app._ensureAudio(); // same registration push the Play button performs first
  app._startScore(score);
  if (typeof opts.beforeRun === 'function') opts.beforeRun(app, clock);
  clock.runAll(opts.limitMs ?? Infinity);
  return { log, app, endMs: clock.now };
}

// ---------------------------------------------------------------------------
// Truth model: what the score says must be sounding (independent of the app code)
// ---------------------------------------------------------------------------
function targetDivisions(manual, couplers) {
  const divs = [manual];
  if (manual === 'great' && couplers.swellToGreat) divs.push('swell');
  if (manual === 'pedal') {
    if (couplers.greatToPedal) divs.push('great');
    if (couplers.swellToPedal || (couplers.greatToPedal && couplers.swellToGreat)) divs.push('swell');
  }
  return divs;
}

function zoneIndexFor(division, midi) {
  if (division === 'swell') return 2;
  const left = (midi & 1) === 0;
  if (division === 'pedal') return left ? 0 : 4;
  return left ? 1 : 3;
}

function expectedKeyIds(manual, midi, reg) {
  const divs = targetDivisions(manual, reg.couplers);
  const ids = [];
  for (const stopId of reg.stops) {
    const def = STOP_BY_ID.get(stopId);
    if (!def || !divs.includes(def.division)) continue;
    const ranks = def.type === 'mixture' ? MIXTURE_RANKS : 1;
    for (let r = 0; r < ranks; r++) ids.push(`${manual}:${midi}:${stopId}:${r}`);
  }
  return ids;
}

function expectedZones(manual, midi, reg) {
  const divs = targetDivisions(manual, reg.couplers);
  const zones = new Set();
  for (const stopId of reg.stops) {
    const def = STOP_BY_ID.get(stopId);
    if (def && divs.includes(def.division)) zones.add(zoneIndexFor(def.division, midi));
  }
  return zones;
}

function buildTruth(score, initial = REGISTRATION_PRESETS.fonds) {
  const regs = [{ t: -1, stops: [...initial.stops], couplers: { ...initial.couplers } }];
  const intervals = [];
  const open = new Map();
  for (const ev of score.events) {
    const tr = Math.round(ev.t * 1000) / 1000; // main.js rounds to whole milliseconds
    if (ev.type === 'preset') {
      const p = REGISTRATION_PRESETS[ev.preset];
      if (p) regs.push({ t: tr, stops: [...p.stops], couplers: { ...p.couplers } });
    } else if (ev.type === 'stops') {
      regs.push({ t: tr, stops: [...ev.stops], couplers: { ...regs[regs.length - 1].couplers } });
    } else if (ev.type === 'on') {
      const k = `${ev.manual}:${ev.midi}`;
      if (!open.has(k)) open.set(k, []);
      open.get(k).push(tr);
    } else if (ev.type === 'off') {
      const k = `${ev.manual}:${ev.midi}`;
      const q = open.get(k);
      if (q && q.length) intervals.push({ manual: ev.manual, midi: ev.midi, on: q.shift(), off: tr });
    }
  }
  intervals.sort((a, b) => a.on - b.on);
  const regAt = (t) => {
    let r = regs[0];
    for (const x of regs) {
      if (x.t <= t) r = x;
      else break;
    }
    return r;
  };
  return { regs, intervals, regAt };
}

/** Per-note probes: at the end of every note (and once in the middle of long ones). */
function buildExpectations(truth, sampleRate, startOffsetSec, opts = {}) {
  const speak = opts.speakThreshold ?? 0.1;
  const out = [];
  for (const iv of truth.intervals) {
    const dur = iv.off - iv.on;
    const probes = [];
    probes.push({ t: iv.off - 0.006, kind: 'end', minRms: dur >= 0.25 ? speak : dur >= 0.07 ? 0.02 : 0 });
    if (dur > 0.5) probes.push({ t: iv.on + 0.3, kind: 'mid', minRms: speak });
    for (const p of probes) {
      const reg = truth.regAt(p.t);
      // A stop drawn moments ago on a held key is still speaking: only require presence then.
      const regAge = p.t - reg.t;
      const keyIds = expectedKeyIds(iv.manual, iv.midi, reg);
      if (!keyIds.length) continue;
      out.push({
        frame: Math.round((startOffsetSec + p.t) * sampleRate),
        kind: p.kind,
        note: `${iv.manual}:${iv.midi}@${iv.on.toFixed(3)}-${iv.off.toFixed(3)}`,
        minRms: regAge < 0.35 ? Math.min(p.minRms, 0) : p.minRms,
        keyIds,
      });
    }
  }
  out.sort((a, b) => a.frame - b.frame);
  return out;
}

// ---------------------------------------------------------------------------
// Signal analysis
// ---------------------------------------------------------------------------
function analyzeChannels(channels, sampleRate, windowSec = 0.05) {
  const win = Math.max(1, Math.round(windowSec * sampleRate));
  const nWin = Math.floor(channels[0].length / win);
  const res = { windowSec, windows: nWin, channels: [] };
  for (let c = 0; c < channels.length; c++) {
    const d = channels[c];
    let nonFinite = 0;
    let peak = 0;
    let clipped = 0;
    let maxStep = 0;
    let sumSq = 0;
    const rms = new Float32Array(nWin);
    for (let w = 0; w < nWin; w++) {
      let s2 = 0;
      const base = w * win;
      for (let i = 0; i < win; i++) {
        const v = d[base + i];
        if (!Number.isFinite(v)) { nonFinite++; continue; }
        const a = Math.abs(v);
        if (a > peak) peak = a;
        if (a >= 0.999) clipped++;
        if (base + i > 0) {
          const st = Math.abs(v - d[base + i - 1]);
          if (st > maxStep) maxStep = st;
        }
        s2 += v * v;
      }
      sumSq += s2;
      rms[w] = Math.sqrt(s2 / win);
    }
    res.channels.push({ nonFinite, peak, clipped, maxStep, rms, rmsTotal: Math.sqrt(sumSq / Math.max(1, nWin * win)) });
  }
  return res;
}

/** Windows in which the score requires a zone to sound but that zone's bus is (near) silent. */
function findZoneGaps(analysis, truth, startOffsetSec, opts = {}) {
  const thr = opts.silenceRms ?? 5e-4;
  const settle = opts.settleSec ?? 0.2;
  const w = analysis.windowSec;
  const gaps = [];
  const minRms = [Infinity, Infinity, Infinity, Infinity, Infinity];
  const expectedWindows = [0, 0, 0, 0, 0];
  for (let i = 0; i < analysis.windows; i++) {
    const t0 = i * w - startOffsetSec;
    const t1 = t0 + w;
    const need = new Set();
    for (const iv of truth.intervals) {
      if (iv.on > t0 - settle) break; // sorted by onset
      if (iv.off < t1) continue;
      const reg = truth.regAt(t0);
      if (t0 - reg.t < settle) continue;
      for (const z of expectedZones(iv.manual, iv.midi, reg)) need.add(z);
    }
    for (const z of need) {
      const r = analysis.channels[z].rms[i];
      expectedWindows[z]++;
      if (r < minRms[z]) minRms[z] = r;
      if (!(r >= thr)) gaps.push({ t: +(t0).toFixed(3), zone: z, rms: r });
    }
  }
  return { gaps, minRmsWhileExpected: minRms.map((v) => (v === Infinity ? null : +v.toExponential(3))), expectedWindows };
}

function summarizeAnalysis(analysis) {
  return analysis.channels.map((c, i) => ({
    ch: i,
    nonFinite: c.nonFinite,
    peak: +c.peak.toFixed(4),
    clipped: c.clipped,
    maxStep: +c.maxStep.toFixed(4),
    rms: +c.rmsTotal.toFixed(5),
  }));
}

// ---------------------------------------------------------------------------
// Stage 1: worklet-only offline render
// ---------------------------------------------------------------------------
async function renderWorklet({ sampleRate = 48000, seconds, schedule, expect = [], bucketSeconds = 0.1, speakThreshold = 0.1, extra = {} }) {
  schedule = schedule.slice().sort((a, b) => a.frame - b.frame); // stable: keeps same-frame order
  expect = expect.slice().sort((a, b) => a.frame - b.frame);
  const frames = Math.ceil((seconds * sampleRate) / 128) * 128;
  const ctx = new OfflineAudioContext({ numberOfChannels: 6, length: frames, sampleRate });
  ctx.destination.channelInterpretation = 'discrete';
  await ctx.audioWorklet.addModule(WORKLET_URL);
  const processorErrors = [];
  const node = new AudioWorkletNode(ctx, 'harness-organ', {
    numberOfInputs: 0,
    numberOfOutputs: 1,
    outputChannelCount: [6],
    processorOptions: { schedule, expect, totalFrames: frames - 128, bucketSeconds, speakThreshold, ...extra },
  });
  node.onprocessorerror = (e) => processorErrors.push(String(e?.message || e));
  let report = null;
  const gotReport = new Promise((resolve) => {
    node.port.onmessage = (e) => {
      if (e.data && e.data.type === 'harness_report') {
        report = e.data.report;
        resolve();
      }
    };
  });
  node.connect(ctx.destination);
  const t0 = performance.now();
  const buffer = await ctx.startRendering();
  const renderMs = performance.now() - t0;
  await Promise.race([gotReport, sleep(3000)]);
  const channels = [];
  for (let c = 0; c < 6; c++) channels.push(buffer.getChannelData(c));
  return { channels, report, renderMs, seconds: frames / sampleRate, sampleRate, processorErrors };
}

function scheduleFromLog(log, sampleRate, startOffsetSec) {
  return log.map((e) => ({ frame: Math.round((startOffsetSec + e.tMs / 1000) * sampleRate), msg: e.msg }));
}

function cpuSummary(report, quantumSec) {
  // Wall-clock cost of process() per bucket, as a fraction of the audio time it produced.
  const loads = report.buckets.filter((b) => b.quanta > 0).map((b) => ({ t: b.t, load: b.ms / 1000 / (b.quanta * quantumSec), active: b.maxActive }));
  let worst = { load: 0 };
  let sum = 0;
  for (const l of loads) {
    sum += l.load;
    if (l.load > worst.load) worst = l;
  }
  return { meanLoad: +(sum / Math.max(1, loads.length)).toFixed(3), worstLoad: +worst.load.toFixed(3), worstAt: worst.t, worstActive: worst.active };
}

function compactReport(report, sampleRate) {
  const hardSteals = report.steals.filter((s) => !s.victimReleasing);
  const byStatus = {};
  for (const f of report.probeFailures) for (const p of f.problems) byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  return {
    messages: report.messages,
    spawns: report.spawns,
    maxActivePipes: report.maxActive,
    maxSoundingPipes: report.maxSounding,
    minWind: +report.minWind.toFixed(4),
    steals: report.steals.length,
    hardSteals: hardSteals.length,
    firstHardSteals: hardSteals.slice(0, 6),
    reengagements: report.reengage.length,
    nonFiniteStates: report.nonFinite.length,
    firstNonFinite: report.nonFinite.slice(0, 4),
    nonFiniteOutSamples: report.nonFiniteOut,
    notesProbed: report.probeCount,
    pipesProbed: report.probePipeCount,
    failedProbes: report.probeFailures.length,
    failedPipesByStatus: byStatus,
    heldAtEnd: report.heldAtEnd,
    cpu: cpuSummary(report, 128 / sampleRate),
  };
}

// ---------------------------------------------------------------------------
// Per-pipe output accounting: does each pipe deliver its sound while its key is held?
// ---------------------------------------------------------------------------
const NOMINAL_PREFIX = 'organ-harness-nominal:';

/**
 * Steady output level of every pipe (stop x key x rank), measured with the wind held at
 * nominal pressure: all stops of a division on one key at a time, 3 s holds, level taken
 * from the last 0.6 s. Stored in localStorage under `tag` so later runs can compare
 * what a note delivered against what that pipe sounds like once it has fully spoken.
 */
async function calibrateNominal(opts = {}) {
  const sampleRate = opts.sampleRate || 48000;
  const holdSec = opts.holdSec ?? 3.0;
  const gapSec = 0.4;
  const slot = holdSec + gapSec;
  const lo = opts.lo ?? 24;
  const hi = opts.hi ?? 96;
  const schedule = [];
  const fr = (t) => Math.round(t * sampleRate);
  schedule.push({ frame: 0, msg: { type: 'set_stops', stops: STOP_CATALOG.map((s) => s.id) } });
  for (const k of ['swellToGreat', 'greatToPedal', 'swellToPedal']) schedule.push({ frame: 0, msg: { type: 'set_coupler', coupler: k, enabled: false } });
  schedule.push({ frame: 0, msg: { type: 'set_swell', value: 1 } });
  schedule.push({ frame: 0, msg: { type: 'set_tremulant', enabled: false } });
  schedule.push({ frame: 0, msg: { type: 'set_wind_sag', enabled: false } });
  if (opts.guard === false) schedule.unshift(GUARD_OFF);
  let t = 0.2;
  for (let midi = lo; midi <= hi; midi++) {
    for (const manual of ['great', 'swell', 'pedal']) {
      // Couplers play manual keys from the pedalboard too, so manual ranks are needed down to MIDI 24.
      if (manual === 'pedal' && midi > COMPASS.pedal[1]) continue;
      schedule.push({ frame: fr(t), msg: { type: 'note_on', manual, midi } });
      schedule.push({ frame: fr(t + holdSec), msg: { type: 'note_off', manual, midi } });
    }
    t += slot;
  }
  const extra = { perPipe: true };
  if (typeof opts.seed === 'number') extra.seed = opts.seed;
  const r = await renderWorklet({ sampleRate, seconds: t + 0.2, schedule, extra });
  const table = {};
  const tailSec = 0.6;
  let slowest = { ms: 0 };
  for (const rec of r.report.pipeRecs) {
    const [, midi, stopId, rank] = rec.keyId.split(':');
    const nTail = Math.max(1, Math.round((tailSec * sampleRate) / rec.bucketLen));
    const tail = rec.buckets.slice(-nTail);
    if (!tail.length) continue;
    const lvl = Math.sqrt(tail.reduce((a, v) => a + v * v, 0) / tail.length);
    table[`${midi}:${stopId}:${rank}`] = +lvl.toPrecision(4);
    const idx = rec.buckets.findIndex((v) => v >= 0.5 * lvl);
    const ms = ((idx + 1) * rec.bucketLen * 1000) / sampleRate;
    if (ms > slowest.ms) slowest = { ms: Math.round(ms), keyId: rec.keyId };
  }
  const tag = opts.tag || 'default';
  localStorage.setItem(NOMINAL_PREFIX + tag, JSON.stringify(table));
  const byStop = {};
  for (const [k, v] of Object.entries(table)) {
    const stopId = k.split(':')[1];
    (byStop[stopId] = byStop[stopId] || []).push(v);
  }
  const levels = {};
  for (const [s, arr] of Object.entries(byStop)) {
    arr.sort((a, b) => a - b);
    levels[s] = { min: arr[0], med: arr[Math.floor(arr.length / 2)], max: arr[arr.length - 1] };
  }
  return { tag, entries: Object.keys(table).length, levels, slowest, nonFiniteStates: r.report.nonFinite.length, realtimeFactor: +((r.seconds * 1000) / r.renderMs).toFixed(1) };
}

function loadNominal(tag = 'default') {
  const raw = localStorage.getItem(NOMINAL_PREFIX + tag);
  return raw ? JSON.parse(raw) : null;
}

const dB = (x) => (x > 0 ? 10 * Math.log10(x) : -200);

/**
 * Compare what each pipe delivered while its key was held with that pipe's steady level.
 *   speechMs      time until the pipe first reaches half its steady level (-6 dB)
 *   dropoutMs     time spent below a quarter of its steady level (-12 dB) AFTER it had spoken
 *   deliveredDb   mean power over the held time relative to steady power
 * Notes are groups of pipes started by the same key at the same moment.
 */
function analyzePipeRecs(recs, nominal, sampleRate) {
  const rows = [];
  let unknown = 0;
  for (const rec of recs) {
    const [manual, midi, stopId, rank] = rec.keyId.split(':');
    const nom = nominal[`${midi}:${stopId}:${rank}`];
    if (!nom || rec.held <= 0) { unknown++; continue; }
    const bucketMs = (rec.bucketLen * 1000) / sampleRate;
    const idx = rec.buckets.findIndex((v) => v >= 0.5 * nom);
    let dropout = 0;
    if (idx >= 0) for (let i = idx + 1; i < rec.buckets.length; i++) if (rec.buckets[i] < 0.25 * nom) dropout += bucketMs;
    rows.push({
      keyId: rec.keyId, manual, midi: +midi, stopId, rank: +rank, start: rec.start, re: rec.re,
      heldMs: (rec.held * 1000) / sampleRate,
      nomPower: nom * nom * rec.held,
      power: rec.eHeld,
      deliveredDb: dB(rec.eHeld / rec.held / (nom * nom)),
      speechMs: idx >= 0 ? (idx + 1) * bucketMs : null,
      dropoutMs: dropout,
    });
  }
  // --- per stop ---
  const byStop = {};
  for (const r of rows) {
    const s = (byStop[r.stopId] = byStop[r.stopId] || { n: 0, long: 0, speech: [], neverSpoke: 0, dropoutMs: 0, dropoutPipes: 0, lost: 0 });
    s.n++;
    if (r.deliveredDb < -12 && r.heldMs >= 150) s.lost++;
    if (r.heldMs >= 300) {
      s.long++;
      if (r.speechMs === null) s.neverSpoke++;
      else s.speech.push(r.speechMs);
    }
    if (r.dropoutMs > 0) { s.dropoutPipes++; s.dropoutMs += r.dropoutMs; }
  }
  const stopSummary = {};
  for (const [id, s] of Object.entries(byStop)) {
    s.speech.sort((a, b) => a - b);
    const q = (p) => (s.speech.length ? Math.round(s.speech[Math.min(s.speech.length - 1, Math.floor(s.speech.length * p))]) : null);
    stopSummary[id] = {
      pipes: s.n, lostPipes150: s.lost, longPipes: s.long, speechMedMs: q(0.5), speechP90Ms: q(0.9), speechMaxMs: q(1),
      neverSpokeLong: s.neverSpoke, dropoutPipes: s.dropoutPipes, dropoutMs: Math.round(s.dropoutMs),
    };
  }
  // --- per note ---
  const notes = new Map();
  for (const r of rows) {
    const k = `${r.manual}:${r.midi}:${Math.round(r.start / 512)}`;
    let n = notes.get(k);
    if (!n) notes.set(k, (n = { manual: r.manual, midi: r.midi, t: r.start / sampleRate, heldMs: 0, power: 0, nomPower: 0, pipes: 0, weakPipes: 0 }));
    n.heldMs = Math.max(n.heldMs, r.heldMs);
    n.power += r.power;
    n.nomPower += r.nomPower;
    n.pipes++;
    if (r.deliveredDb < -12) n.weakPipes++;
  }
  const classes = { short: { max: 150 }, medium: { max: 400 }, long: { max: Infinity } };
  const noteSummary = {};
  for (const c of Object.keys(classes)) noteSummary[c] = { notes: 0, lost: 0, weak: 0, meanDb: 0, worstDb: 0 };
  const worst = [];
  for (const n of notes.values()) {
    n.db = dB(n.power / n.nomPower);
    const c = n.heldMs < 150 ? 'short' : n.heldMs < 400 ? 'medium' : 'long';
    const s = noteSummary[c];
    s.notes++;
    s.meanDb += n.db;
    if (n.db < s.worstDb) s.worstDb = n.db;
    if (n.db < -12) s.lost++;
    else if (n.db < -6) s.weak++;
    worst.push(n);
  }
  for (const s of Object.values(noteSummary)) {
    s.meanDb = s.notes ? +(s.meanDb / s.notes).toFixed(1) : null;
    s.worstDb = +s.worstDb.toFixed(1);
  }
  worst.sort((a, b) => a.db - b.db);
  return {
    pipeRecords: rows.length,
    unknown,
    notes: notes.size,
    noteSummary,
    stopSummary,
    totalDropoutMs: Math.round(rows.reduce((a, r) => a + r.dropoutMs, 0)),
    pipesWithDropout: rows.filter((r) => r.dropoutMs > 0).length,
    worstNotes: worst.slice(0, 8).map((n) => `${n.manual}:${n.midi}@${n.t.toFixed(2)}s held=${Math.round(n.heldMs)}ms ${n.db.toFixed(1)}dB (${n.weakPipes}/${n.pipes} pipes <-12dB)`),
    rows,
    noteList: [...notes.values()],
  };
}

/**
 * Replay one built-in demo exactly as the app would (real main.js code, virtual timers)
 * through the worklet and check every note.
 */
async function runDemo(opts = {}) {
  const score = opts.score || DEMO_SCORES.find((s) => s.id === opts.scoreId) || DEMO_SCORES[0];
  const sampleRate = opts.sampleRate || 48000;
  const startOffsetSec = opts.startOffsetSec ?? 0.05;
  const maxSeconds = opts.maxSeconds ?? score.duration + 0.5;
  const sim = await simulateDemo(score, { stalls: opts.stalls, perTimerCostMs: opts.perTimerCostMs });
  const truth = buildTruth(score);
  if (opts.maxSeconds) truth.intervals = truth.intervals.filter((iv) => iv.off < maxSeconds - startOffsetSec - 0.05);
  const schedule = scheduleFromLog(sim.log, sampleRate, startOffsetSec);
  if (opts.guard === false) schedule.unshift(GUARD_OFF);
  const expect = buildExpectations(truth, sampleRate, startOffsetSec, opts);
  const extra = {};
  if (opts.perPipe) extra.perPipe = true;
  if (typeof opts.seed === 'number') extra.seed = opts.seed;
  const r = await renderWorklet({ sampleRate, seconds: maxSeconds, schedule, expect, bucketSeconds: opts.bucketSeconds, extra });
  const analysis = analyzeChannels(r.channels, sampleRate, 0.05);
  const gaps = findZoneGaps(analysis, truth, startOffsetSec, opts);
  let pipes = null;
  if (opts.perPipe && r.report) {
    const nominal = loadNominal(opts.nominalTag);
    if (!nominal) throw new Error(`no nominal table "${opts.nominalTag || 'default'}": run harness.calibrateNominal() first`);
    pipes = analyzePipeRecs(r.report.pipeRecs, nominal, sampleRate);
  }
  const out = {
    score: score.id,
    sampleRate,
    seconds: +r.seconds.toFixed(2),
    renderMs: Math.round(r.renderMs),
    realtimeFactor: +((r.seconds * 1000) / r.renderMs).toFixed(1),
    processorErrors: r.processorErrors,
    scoreNotes: truth.intervals.length,
    messagesFromApp: sim.log.length,
    noteOnMsgs: sim.log.filter((e) => e.msg.type === 'note_on').length,
    noteOffMsgs: sim.log.filter((e) => e.msg.type === 'note_off').length,
    worklet: r.report ? compactReport(r.report, sampleRate) : null,
    channels: summarizeAnalysis(analysis),
    zoneGapCount: gaps.gaps.length,
    firstZoneGaps: gaps.gaps.slice(0, 12),
    minRmsWhileExpected: gaps.minRmsWhileExpected,
    expectedWindows: gaps.expectedWindows,
  };
  if (opts.detail && r.report) {
    out.probeFailures = r.report.probeFailures.slice(0, opts.detail === true ? 40 : opts.detail);
    out.steals = r.report.steals.slice(0, 40);
  }
  if (pipes) {
    const { rows, noteList, ...summary } = pipes;
    out.pipes = summary;
  }
  if (opts.keep) lastRun = { r, analysis, truth, sim, gaps, schedule, expect, pipes };
  return out;
}

let lastRun = null;

// ---------------------------------------------------------------------------
// Stage 2: the real OrganAudioEngine graph, rendered offline
// ---------------------------------------------------------------------------
const irCache = new Map();
const LISTENERS = {
  console: { pos: [0, 8.95, 5.95], forward: [0, 0, -1], up: [0, 1, 0] },
  nave: { pos: [0, 1.75, 28.0], forward: [0, 0, -1], up: [0, 1, 0] },
};

// The app's console viewpoint (_getViewPresetPose('console').pos in main.js, default building).
const APP_REFERENCE_LISTENER = [0, 8.87, 6.17];

/** Real raycast impulse response, computed by the app's own worker with the app's options. */
async function computeIR({ sampleRate = 48000, listenerPos = LISTENERS.console.pos, numRays = 3000 } = {}) {
  const key = `${sampleRate}|${listenerPos.join(',')}|${numRays}`;
  if (irCache.has(key)) return irCache.get(key);
  const { DEFAULT_CATHEDRAL_PARAMS } = await import('/src/cathedral-geometry.js');
  const worker = new Worker('/src/raycaster-worker.js?v=3', { type: 'module' });
  const result = await new Promise((resolve, reject) => {
    worker.onmessage = (e) => (e.data.ok ? resolve(e.data.result) : reject(new Error(e.data.error)));
    worker.onerror = (e) => reject(new Error(e.message || 'raycaster worker failed'));
    worker.postMessage({
      id: 1,
      params: { ...DEFAULT_CATHEDRAL_PARAMS, listenerX: listenerPos[0], listenerY: listenerPos[1], listenerZ: listenerPos[2] },
      options: { sampleRate, numRays, maxBounces: 140, maxDuration: 8.5, seed: 1337 },
      // As the app does: the level of the reverberation is that of the bench, wherever the listener is.
      referenceListener: APP_REFERENCE_LISTENER,
    });
  });
  worker.terminate();
  irCache.set(key, result);
  return result;
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

/**
 * Build the real engine on an OfflineAudioContext (4 channels: 0/1 = what reaches the
 * speakers, 2/3 = the master bus before the limiter) and render a worklet schedule through it.
 *   irLoads: [{ t, ir }] impulse responses handed to engine.loadRaycastIR at context time t
 *   (t = 0 reproduces the app: the first IR is loaded as the audio engine starts).
 */
async function renderEngine(opts) {
  const sampleRate = opts.sampleRate || 48000;
  const schedule = (opts.schedule || []).slice().sort((a, b) => a.frame - b.frame);
  const expect = (opts.expect || []).slice().sort((a, b) => a.frame - b.frame);
  const frames = Math.ceil((opts.seconds * sampleRate) / 128) * 128;
  const ctx = new OfflineAudioContext({ numberOfChannels: 4, length: frames, sampleRate });
  ctx.destination.channelInterpretation = 'discrete';
  await ctx.audioWorklet.addModule(WORKLET_URL);
  const engine = new OrganAudioEngine();
  engine.ctx = ctx; // the engine only creates its own realtime context when it has none
  const notes = [];
  let initError = null;
  try {
    if (opts.pendingIR) engine.loadRaycastIR(opts.pendingIR); // app: raycast finished before first gesture
    await engine.init();
  } catch (e) {
    initError = String(e && e.message ? e.message : e);
  }
  if (!engine.organNode) return { initError, engineReady: engine.ready };
  if (opts.pendingIR) for (let i = 0; i < 12; i++) await nextFrame(); // staggered buffer assignment + crossfade scheduling
  engine.setWetMix(opts.wetMix ?? 0.62);
  engine.setMasterVolume(opts.masterVolume ?? 0.88);
  const pose = opts.listener || LISTENERS.console;
  engine.setListenerPose(pose.pos, pose.forward, pose.up);
  // setListenerPose is throttled to one update per 32 ms and init() has just applied the
  // default pose, so the call above is dropped (the app repeats it every frame; here nothing
  // does). Apply it directly, or every render is heard from the default nave position.
  engine._applyListenerPose(true);

  const split = ctx.createChannelSplitter(2);
  const merge = ctx.createChannelMerger(4);
  engine.masterGain.connect(split);
  split.connect(merge, 0, 2);
  split.connect(merge, 1, 3);
  merge.connect(ctx.destination);

  let report = null;
  let acked = null;
  const ack = new Promise((r) => (acked = r));
  let gotReport = null;
  const reportP = new Promise((r) => (gotReport = r));
  engine.organNode.port.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'harness_ack') acked();
    if (e.data && e.data.type === 'harness_report') { report = e.data.report; gotReport(); }
  });
  engine.organNode.port.postMessage({
    type: 'harness_schedule', schedule, expect, totalFrames: frames - 128, bucketSeconds: opts.bucketSeconds || 0.1, ...(opts.extra || {}),
  });
  await Promise.race([ack, sleep(2000)]);

  const loads = (opts.irLoads || []).slice().sort((a, b) => a.t - b.t);
  const loadNow = async (ld) => {
    try {
      engine.loadRaycastIR(ld.ir);
    } catch (e) {
      notes.push(`loadRaycastIR threw at t=${ld.t}: ${e.message}`);
    }
    // the engine staggers buffer assignment over animation frames (after a short fade-out if the
    // bank it refills is still ringing), then schedules the crossfade
    for (let i = 0; i < 12; i++) await nextFrame();
    if (ld.waitMs) await sleep(ld.waitMs); // let wall-clock timers (bank cleanup) run at this context time
  };
  for (const ld of loads) {
    if (ld.t <= 0) await loadNow(ld);
    else {
      const at = Math.round((ld.t * sampleRate) / 128) * 128 / sampleRate;
      ctx.suspend(at).then(async () => { await loadNow(ld); ctx.resume(); });
    }
  }
  for (const pz of opts.pauses || []) {
    // pure wall-clock pause at a context time (lets pending setTimeout work run "during" playback)
    const at = Math.round((pz.t * sampleRate) / 128) * 128 / sampleRate;
    ctx.suspend(at).then(async () => { await sleep(pz.ms); ctx.resume(); });
  }

  const t0 = performance.now();
  const buffer = await ctx.startRendering();
  const renderMs = performance.now() - t0;
  await Promise.race([reportP, sleep(3000)]);
  const channels = [];
  for (let c = 0; c < 4; c++) channels.push(buffer.getChannelData(c));
  return { channels, report, renderMs, seconds: frames / sampleRate, sampleRate, engine, notes, initError };
}

/**
 * Two impulse-response loads in quick succession on the real engine (no rendering needed):
 * the second load starts `lead` ms before the first load's bank-cleanup timer is due.
 * Reports, per lead, whether the bank that ends up active still holds the impulse response
 * in both convolvers (a 2-sample buffer there means that half of the reverb is silent).
 * With irSampleRate != sampleRate it shows what a rate-mismatched impulse response does.
 */
async function irRaceTest({ leads = [60, 30, 20, 12, 6, 2, -5], sampleRate = 48000, irSampleRate } = {}) {
  const irRate = irSampleRate || sampleRate;
  const irSamples = Math.round(irRate * 0.2);
  const mk = () => { const a = new Float32Array(irSamples); a[10] = 0.5; return a; };
  const ir = { zoneFoaIRs: Array.from({ length: 5 }, () => [mk(), mk(), mk(), mk()]), irSamples, sampleRate: irRate };
  const realST = window.setTimeout;
  const rows = [];
  for (const lead of leads) {
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: 128 * 8, sampleRate });
    await ctx.audioWorklet.addModule(WORKLET_URL);
    const engine = new OrganAudioEngine();
    engine.ctx = ctx;
    const row = { lead };
    try {
      engine.loadRaycastIR(ir); // pending, as in the app before the first gesture
      await engine.init();
      row.initOk = true;
      for (let i = 0; i < 6; i++) await nextFrame();
      if (irRate !== sampleRate) {
        row.activeBankBufferLengths = engine.banks[engine.activeBank].convolvers.map((c) => (c.buffer ? c.buffer.length : 0));
        rows.push(row);
        continue;
      }
      await sleep(600);
      let armedAt = null;
      // The cleanup timer is the one whose delay is the engine's own ring-out time for this response.
      const cleanupMs = engine._bankCleanupDelayMs(irSamples / irRate);
      window.setTimeout = (fn, ms, ...a) => {
        if (ms === cleanupMs && armedAt === null) armedAt = performance.now();
        return realST(fn, ms, ...a);
      };
      engine.loadRaycastIR(ir);
      const tStart = performance.now();
      while (armedAt === null && performance.now() - tStart < 2000) await nextFrame();
      window.setTimeout = realST;
      const target = (armedAt ?? performance.now()) + cleanupMs - lead;
      while (performance.now() < target) await sleep(1);
      engine.loadRaycastIR(ir);
      for (let i = 0; i < 14; i++) await nextFrame();
      await sleep(cleanupMs + 300); // let every cleanup timer run
      row.activeBankBufferLengths = engine.banks[engine.activeBank].convolvers.map((c) => (c.buffer ? c.buffer.length : 0));
      row.reverbIntact = row.activeBankBufferLengths.every((n) => n === irSamples);
    } catch (e) {
      row.error = String(e && e.message ? e.message : e);
    } finally {
      window.setTimeout = realST;
    }
    rows.push(row);
  }
  return rows;
}

function highpass(x, sampleRate, fc) {
  // 2nd-order Butterworth high-pass (what small speakers / ears make of sub-bass)
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / Math.SQRT2;
  const a0 = 1 + alpha;
  const b0 = (1 + cos) / 2 / a0, b1 = -(1 + cos) / a0, b2 = b0;
  const a1 = (-2 * cos) / a0, a2 = (1 - alpha) / a0;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}

/** Output-level view of an engine render: levels, overs, limiter gain reduction, silent stretches. */
function analyzeEngineOutput(r, opts = {}) {
  const sr = r.sampleRate;
  const a = analyzeChannels(r.channels, sr, 0.05);
  const post = a.channels.slice(0, 2);
  const pre = a.channels.slice(2, 4);
  const n = a.windows;
  let over1 = 0;
  for (let c = 0; c < 2; c++) for (let i = 0; i < r.channels[c].length; i++) if (Math.abs(r.channels[c][i]) > 1.0) over1++;
  const gr = [];
  for (let i = 0; i < n; i++) {
    const pr = Math.hypot(pre[0].rms[i], pre[1].rms[i]);
    const po = Math.hypot(post[0].rms[i], post[1].rms[i]);
    gr.push(pr > 1e-4 ? 20 * Math.log10(po / pr) : 0);
  }
  const hp = [highpass(r.channels[0], sr, opts.audibleHz || 120), highpass(r.channels[1], sr, opts.audibleHz || 120)];
  const ah = analyzeChannels(hp, sr, 0.05);
  const audible = [];
  const full = [];
  for (let i = 0; i < n; i++) {
    audible.push(Math.hypot(ah.channels[0].rms[i], ah.channels[1].rms[i]));
    full.push(Math.hypot(post[0].rms[i], post[1].rms[i]));
  }
  const minGr = Math.min(...gr);
  return {
    nonFinite: a.channels.map((c) => c.nonFinite),
    peakPost: post.map((c) => +c.peak.toFixed(3)),
    peakPre: pre.map((c) => +c.peak.toFixed(3)),
    samplesOver1: over1,
    rmsPost: post.map((c) => +c.rmsTotal.toFixed(4)),
    maxGainReductionDb: +minGr.toFixed(1),
    windowsWithGr6dB: gr.filter((g) => g < -6).length,
    gr, audible, full, windowSec: 0.05,
  };
}

/** A demo through the full engine, as in the app: IR loaded as the engine starts, then Play. */
async function runEngineDemo(opts = {}) {
  const score = DEMO_SCORES.find((s) => s.id === opts.scoreId) || DEMO_SCORES[0];
  const sampleRate = opts.sampleRate || 48000;
  const startOffsetSec = opts.startOffsetSec ?? 0.05;
  const maxSeconds = opts.maxSeconds ?? score.duration + 0.5;
  const listener = LISTENERS[opts.view || 'console'];
  const ir = opts.noIR ? null : await computeIR({ sampleRate: opts.irSampleRate || sampleRate, listenerPos: listener.pos });
  const sim = await simulateDemo(score, { stalls: opts.stalls });
  const truth = buildTruth(score);
  truth.intervals = truth.intervals.filter((iv) => iv.off < maxSeconds - startOffsetSec - 0.05);
  const schedule = scheduleFromLog(sim.log, sampleRate, startOffsetSec);
  const expect = buildExpectations(truth, sampleRate, startOffsetSec, opts);
  const r = await renderEngine({
    sampleRate, seconds: maxSeconds, schedule, expect, listener,
    pendingIR: opts.irAsPending ? ir : null,
    irLoads: ir && !opts.irAsPending ? [{ t: 0, ir }, ...(opts.extraIrLoads || []).map((x) => ({ ...x, ir }))] : [],
    pauses: opts.pauses,
    wetMix: opts.wetMix, masterVolume: opts.masterVolume,
  });
  if (!r.channels) return { initError: r.initError, engineReady: r.engineReady };
  const out = analyzeEngineOutput(r, opts);
  // silent stretches: a zone must sound (truth) but the speakers get (almost) nothing
  const silent = [];
  const w = out.windowSec;
  for (let i = 0; i < out.full.length; i++) {
    const t0 = i * w - startOffsetSec;
    let need = false;
    for (const iv of truth.intervals) {
      if (iv.on > t0 - 0.25) break;
      if (iv.off >= t0 + w) { need = true; break; }
    }
    if (need && out.full[i] < (opts.silenceRms ?? 2e-3)) silent.push({ t: +t0.toFixed(2), rms: +out.full[i].toExponential(2) });
  }
  const { gr, audible, full, ...summary } = out;
  const res = {
    score: score.id, view: opts.view || 'console', sampleRate, seconds: +r.seconds.toFixed(2),
    realtimeFactor: +((r.seconds * 1000) / r.renderMs).toFixed(1),
    initError: r.initError, notes: r.notes, activeBank: r.engine.activeBank,
    output: summary,
    silentWindows: silent.length, firstSilent: silent.slice(0, 10),
    worklet: r.report ? compactReport(r.report, sampleRate) : null,
  };
  if (opts.envelope) {
    const step = opts.envelope === true ? 4 : opts.envelope;
    res.envelope = [];
    for (let i = 0; i < full.length; i += step) {
      const seg = (arr) => Math.sqrt(arr.slice(i, i + step).reduce((s, v) => s + v * v, 0) / step);
      res.envelope.push(`${(i * w - startOffsetSec).toFixed(1)}s full=${seg(full).toFixed(3)} >120Hz=${seg(audible).toFixed(3)} gr=${Math.min(...gr.slice(i, i + step)).toFixed(1)}dB`);
    }
  }
  if (opts.keep) lastRun = { r, out, truth };
  return res;
}

// ---------------------------------------------------------------------------
// Stop sweep: every stop alone, every key of its division
// ---------------------------------------------------------------------------
function registrationMessages(stops, couplers = { swellToGreat: false, greatToPedal: false, swellToPedal: false }, swell = 1.0) {
  const msgs = [{ type: 'set_stops', stops: [...stops] }];
  for (const [k, v] of Object.entries(couplers)) msgs.push({ type: 'set_coupler', coupler: k, enabled: v });
  msgs.push({ type: 'set_swell', value: swell });
  msgs.push({ type: 'set_tremulant', enabled: false });
  msgs.push({ type: 'set_wind_sag', enabled: true });
  return msgs;
}

/**
 * One stop, one key at a time: hold `holdSec`, release, wait `gapSec`.
 * Measures on the stop's zone bus: steady level, time to reach half of it, residual after release.
 */
async function sweepStop(stopId, opts = {}) {
  const def = STOP_BY_ID.get(stopId);
  if (!def) throw new Error(`unknown stop ${stopId}`);
  const sampleRate = opts.sampleRate || 48000;
  const holdSec = opts.holdSec ?? 0.7;
  const gapSec = opts.gapSec ?? 0.3;
  const range = opts.range || (opts.fullMidiCompass ? COMPASS : UI_COMPASS)[def.division];
  const manual = def.division;
  const slot = holdSec + gapSec;
  const start = 0.1;
  const schedule = [];
  const expect = [];
  const fr = (t) => Math.round(t * sampleRate);
  for (const m of registrationMessages([stopId], undefined, opts.swell ?? 1.0)) schedule.push({ frame: 0, msg: m });
  if (opts.guard === false) schedule.unshift(GUARD_OFF);
  const notes = [];
  for (let midi = range[0]; midi <= range[1]; midi++) {
    const t = start + (midi - range[0]) * slot;
    notes.push({ midi, t });
    schedule.push({ frame: fr(t), msg: { type: 'note_on', manual, midi } });
    schedule.push({ frame: fr(t + holdSec), msg: { type: 'note_off', manual, midi } });
    expect.push({
      frame: fr(t + holdSec - 0.006),
      kind: 'end',
      note: `${manual}:${midi}`,
      minRms: opts.speakThreshold ?? 0.1,
      keyIds: expectedKeyIds(manual, midi, { stops: [stopId], couplers: {} }),
    });
  }
  const seconds = start + notes.length * slot + 0.2;
  const r = await renderWorklet({ sampleRate, seconds, schedule, expect });
  const rows = [];
  const rmsOf = (ch, a, b) => {
    let s = 0;
    let n = 0;
    let bad = 0;
    for (let i = fr(a); i < fr(b) && i < ch.length; i++) {
      const v = ch[i];
      if (!Number.isFinite(v)) { bad++; continue; }
      s += v * v;
      n++;
    }
    return { rms: Math.sqrt(s / Math.max(1, n)), bad };
  };
  for (const n of notes) {
    const zone = zoneIndexFor(def.division, n.midi);
    const ch = r.channels[zone];
    const steady = rmsOf(ch, n.t + holdSec - 0.2, n.t + holdSec);
    const early = rmsOf(ch, n.t + 0.05, n.t + 0.15);
    const tail = rmsOf(ch, n.t + holdSec + gapSec - 0.05, n.t + holdSec + gapSec);
    // speech time: first 10 ms window whose RMS reaches half the steady RMS
    let speechMs = null;
    for (let k = 0; k < Math.floor((holdSec * 1000) / 10); k++) {
      const w = rmsOf(ch, n.t + k * 0.01, n.t + (k + 1) * 0.01);
      if (w.rms >= 0.5 * steady.rms && steady.rms > 0) { speechMs = (k + 1) * 10; break; }
    }
    let peak = 0;
    for (let i = fr(n.t); i < fr(n.t + slot) && i < ch.length; i++) {
      const a = Math.abs(ch[i]);
      if (a > peak) peak = a;
    }
    // leakage into other zone buses during this note
    rows.push({
      midi: n.midi,
      zone,
      steadyRms: steady.rms,
      earlyRms: early.rms,
      tailRms: tail.rms,
      speechMs,
      peak,
      nonFinite: steady.bad + early.bad + tail.bad,
    });
  }
  const levels = rows.map((x) => x.steadyRms).filter((v) => v > 0).sort((a, b) => a - b);
  const median = levels.length ? levels[Math.floor(levels.length / 2)] : 0;
  const silent = rows.filter((x) => !(x.steadyRms >= 1e-4));
  const weak = rows.filter((x) => x.steadyRms >= 1e-4 && x.steadyRms < median * 0.25);
  const slow = rows.filter((x) => x.speechMs === null || x.speechMs > 250);
  const hung = rows.filter((x) => x.tailRms > Math.max(1e-4, x.steadyRms * 0.05));
  const fmt = (x) => ({ midi: x.midi, steady: +x.steadyRms.toExponential(2), speechMs: x.speechMs, tail: +x.tailRms.toExponential(2) });
  return {
    stopId,
    sampleRate,
    notes: rows.length,
    range,
    medianSteadyRms: +median.toExponential(3),
    minSteadyRms: +Math.min(...rows.map((x) => x.steadyRms)).toExponential(3),
    maxSteadyRms: +Math.max(...rows.map((x) => x.steadyRms)).toExponential(3),
    maxPeak: +Math.max(...rows.map((x) => x.peak)).toFixed(4),
    maxSpeechMs: Math.max(...rows.map((x) => x.speechMs ?? 9999)),
    nonFinite: rows.reduce((a, x) => a + x.nonFinite, 0),
    silent: silent.map(fmt),
    weak: weak.map(fmt),
    slow: slow.map(fmt),
    hung: hung.map(fmt),
    worklet: r.report ? {
      nonFiniteStates: r.report.nonFinite.length,
      failedProbes: r.report.probeFailures.length,
      firstFailedProbes: r.report.probeFailures.slice(0, 6),
      steals: r.report.steals.length,
      maxActive: r.report.maxActive,
    } : null,
    rows: opts.rows ? rows.map((x) => ({ ...fmt(x), early: +x.earlyRms.toExponential(2), peak: +x.peak.toFixed(4) })) : undefined,
    realtimeFactor: +((r.seconds * 1000) / r.renderMs).toFixed(1),
  };
}

async function sweepAllStops(opts = {}) {
  const out = [];
  for (const s of STOP_CATALOG) {
    if (opts.stops && !opts.stops.includes(s.id)) continue;
    out.push(await sweepStop(s.id, opts));
  }
  return out;
}

/**
 * Registration presets across the compass: for each preset, each manual, hold a key
 * (optionally an octave pair / chord) and verify every expected pipe speaks.
 */
async function sweepPreset(presetId, opts = {}) {
  const preset = REGISTRATION_PRESETS[presetId];
  if (!preset) throw new Error(`unknown preset ${presetId}`);
  const sampleRate = opts.sampleRate || 48000;
  const holdSec = opts.holdSec ?? 0.6;
  const gapSec = opts.gapSec ?? 0.3;
  const chord = opts.chord || [0];
  const slot = holdSec + gapSec;
  const schedule = [];
  const expect = [];
  const fr = (t) => Math.round(t * sampleRate);
  for (const m of registrationMessages(preset.stops, preset.couplers, preset.swell)) schedule.push({ frame: 0, msg: m });
  if (preset.tremulant) schedule.push({ frame: 0, msg: { type: 'set_tremulant', enabled: true } });
  let t = 0.1;
  const reg = { stops: preset.stops, couplers: preset.couplers };
  const truth = { intervals: [], regAt: () => ({ t: -1, ...reg }) };
  for (const manual of ['great', 'swell', 'pedal']) {
    const [lo, hi] = UI_COMPASS[manual];
    for (let midi = lo; midi <= hi; midi += opts.step || 1) {
      for (const off of chord) {
        const m = midi + off;
        if (m > COMPASS[manual][1]) continue;
        const keyIds = expectedKeyIds(manual, m, reg);
        if (!keyIds.length) continue;
        schedule.push({ frame: fr(t), msg: { type: 'note_on', manual, midi: m } });
        schedule.push({ frame: fr(t + holdSec), msg: { type: 'note_off', manual, midi: m } });
        expect.push({ frame: fr(t + holdSec - 0.006), kind: 'end', note: `${manual}:${m}`, minRms: opts.speakThreshold ?? 0.1, keyIds });
        truth.intervals.push({ manual, midi: m, on: t, off: t + holdSec });
      }
      t += slot;
    }
  }
  schedule.sort((a, b) => a.frame - b.frame);
  expect.sort((a, b) => a.frame - b.frame);
  if (opts.guard === false) schedule.unshift(GUARD_OFF);
  const extra = {};
  if (opts.perPipe) extra.perPipe = true;
  if (typeof opts.seed === 'number') extra.seed = opts.seed;
  const r = await renderWorklet({ sampleRate, seconds: t + 0.3, schedule, expect, extra });
  const analysis = analyzeChannels(r.channels, sampleRate, 0.05);
  const gaps = findZoneGaps(analysis, truth, 0, opts);
  let pipes;
  if (opts.perPipe) {
    const nominal = loadNominal(opts.nominalTag);
    if (!nominal) throw new Error(`no nominal table "${opts.nominalTag || 'default'}": run harness.calibrateNominal() first`);
    const { rows, noteList, ...summary } = analyzePipeRecs(r.report.pipeRecs, nominal, sampleRate);
    pipes = summary;
    if (opts.keep) lastRun = { r, analysis, pipes: { rows, noteList, ...summary } };
  }
  return {
    presetId,
    pipes,
    notes: truth.intervals.length,
    worklet: compactReport(r.report, sampleRate),
    firstFailedProbes: r.report.probeFailures.slice(0, opts.detail || 5),
    channels: summarizeAnalysis(analysis),
    zoneGapCount: gaps.gaps.length,
    firstZoneGaps: gaps.gaps.slice(0, 8),
    minRmsWhileExpected: gaps.minRmsWhileExpected,
  };
}

/**
 * What is the bore of a pipe actually doing? Takes the pipe's delay line (oldest -> newest)
 * and reports the level and the strongest oscillation frequency in its most recent part,
 * relative to the pitch the pipe is supposed to sound.
 */
function analyzeBoreWave(wave, sampleRate, meta) {
  const n = wave.length;
  const span = Math.min(n, Math.max(512, Math.ceil(meta.baseDelay * 3)));
  const x = wave.subarray(n - span);
  let mean = 0;
  for (let i = 0; i < span; i++) mean += x[i];
  mean /= span;
  let s2 = 0;
  let pk = 0;
  for (let i = 0; i < span; i++) {
    const v = x[i] - mean;
    s2 += v * v;
    if (Math.abs(v) > pk) pk = Math.abs(v);
  }
  const rms = Math.sqrt(s2 / span);
  // Goertzel magnitude at harmonics 1..24 of the nominal pitch (Hann window)
  const mags = [];
  for (let h = 1; h <= 24; h++) {
    const f = meta.freq * h;
    if (f > sampleRate * 0.48) break;
    const w = (2 * Math.PI * f) / sampleRate;
    let re = 0;
    let im = 0;
    for (let i = 0; i < span; i++) {
      const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (span - 1));
      const v = (x[i] - mean) * win;
      re += v * Math.cos(w * i);
      im -= v * Math.sin(w * i);
    }
    mags.push((2 * Math.hypot(re, im)) / (span * 0.5));
  }
  let best = 0;
  for (let h = 1; h < mags.length; h++) if (mags[h] > mags[best]) best = h;
  return {
    rms: +rms.toFixed(4),
    peak: +pk.toFixed(4),
    dc: +mean.toFixed(4),
    strongestHarmonic: best + 1,
    harmonicMags: mags.slice(0, 12).map((v) => +v.toFixed(4)),
  };
}

/** Arbitrary message script: [{ t (sec), msg }] plus optional expectations [{ t, keyIds, minRms }]. */
async function runScript(opts) {
  const sampleRate = opts.sampleRate || 48000;
  const schedule = opts.script.map((e) => ({ frame: Math.round(e.t * sampleRate), msg: e.msg })).sort((a, b) => a.frame - b.frame);
  const expect = (opts.expect || []).map((e) => ({
    frame: Math.round(e.t * sampleRate), kind: e.kind || 'probe', note: e.note || '', minRms: e.minRms ?? 0.1, keyIds: e.keyIds,
  })).sort((a, b) => a.frame - b.frame);
  const extra = {};
  if (opts.trace) extra.trace = { ...opts.trace, fromFrame: Math.round((opts.trace.from || 0) * sampleRate), toFrame: Math.round((opts.trace.to ?? 1e9) * sampleRate) };
  if (opts.snapshots) extra.snapshots = opts.snapshots.map((s) => ({ frame: Math.round(s.t * sampleRate), keyId: s.keyId })).sort((a, b) => a.frame - b.frame);
  if (typeof opts.seed === 'number') extra.seed = opts.seed;
  const r = await renderWorklet({ sampleRate, seconds: opts.seconds, schedule, expect, bucketSeconds: opts.bucketSeconds, extra });
  const analysis = analyzeChannels(r.channels, sampleRate, opts.windowSec || 0.05);
  const out = {
    worklet: compactReport(r.report, sampleRate),
    probeFailures: r.report.probeFailures.slice(0, 30),
    channels: summarizeAnalysis(analysis),
    realtimeFactor: +((r.seconds * 1000) / r.renderMs).toFixed(1),
  };
  if (opts.trace) out.trace = r.report.trace;
  if (opts.snapshots) {
    out.snapshots = r.report.snapshots.map((s) => {
      const { wave, ...meta } = s;
      return { ...meta, bore: analyzeBoreWave(wave, sampleRate, s) };
    });
  }
  if (opts.envelope) {
    out.envelope = analysis.channels.map((c) => Array.from(c.rms, (v) => +v.toExponential(2)));
  }
  if (opts.reengage) out.reengage = r.report.reengage.slice(0, 40);
  if (opts.buckets) {
    out.buckets = r.report.buckets.map((b) => ({
      t: +b.t.toFixed(2),
      active: b.maxActive,
      sounding: b.maxSounding,
      wind: +b.minWind.toFixed(4),
      load: +(b.ms / 1000 / Math.max(1e-9, (b.quanta * 128) / sampleRate)).toFixed(3),
      pk: b.pk.map((v) => +v.toFixed(4)),
    }));
  }
  if (opts.keep) lastRun = { r, analysis };
  return out;
}

window.harness = {
  DEMO_SCORES,
  REGISTRATION_PRESETS,
  STOP_CATALOG,
  VirtualClock,
  simulateDemo,
  buildTruth,
  buildExpectations,
  renderWorklet,
  analyzeChannels,
  findZoneGaps,
  runDemo,
  sweepStop,
  sweepAllStops,
  sweepPreset,
  runScript,
  calibrateNominal,
  loadNominal,
  analyzePipeRecs,
  computeIR,
  irRaceTest,
  renderEngine,
  analyzeEngineOutput,
  runEngineDemo,
  LISTENERS,
  OrganAudioEngine,
  expectedKeyIds,
  getLastRun: () => lastRun,
  loadMainSource,
  extractMethod,
  ready: true,
};
document.getElementById('log').textContent = 'Organ audio harness ready: window.harness';
