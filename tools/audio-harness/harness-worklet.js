/**
 * Instrumented wrapper around the real organ worklet (src/organ-worklet.js is imported
 * unmodified). The subclass:
 *   - dispatches a schedule of worklet messages at exact render-quantum boundaries
 *     (deterministic replacement for main-thread port.postMessage timing),
 *   - probes per-note expectations ("these pipes must be sounding now"),
 *   - records voice steals, re-engagements, non-finite state, wind pressure, voice counts
 *     and the wall-clock cost of process() per time bucket.
 *
 * It is registered both as 'harness-organ' and under the production name
 * 'cathedral-organ-processor', so OrganAudioEngine.init() transparently gets it too.
 * Without a schedule it behaves exactly like the production processor.
 */
import './capture-shim.js';
import '../../src/organ-worklet.js';

const H = globalThis.__harness;
const Base = H.captured['cathedral-organ-processor'];

const PIPE_STATE_FIELDS = [
  'valve', 'rmsEst', 'lp1S', 'lp2S', 'senseS', 'peakTrack', 'lastOut', 'dcY1', 'boreDcY1',
  'radLpS1', 'chiffY1', 'bloomY1', 'hornLpS', 'f1Y1', 'f2Y1', 'f3Y1', 'freq', 'baseDelay',
  'attackRate', 'loopGain',
];

class HarnessOrganProcessor extends Base {
  constructor(options) {
    super(options);
    const po = (options && options.processorOptions) || {};
    this.hFrame = 0;
    this.hSchedule = [];
    this.hSi = 0;
    this.hExpect = [];
    this.hEi = 0;
    this.hTotalFrames = Infinity;
    this.hBucketFrames = Math.round(sampleRate * 0.1);
    this.hSpeakThreshold = 0.1;
    this.hReported = false;
    this.hTrace = null;
    this.hSnapshots = [];
    this._hResetStats();
    if (po.schedule) this._hConfigure(po);
  }

  _hResetStats() {
    this.hSteals = [];
    this.hReengage = [];
    this.hNonFinite = [];
    this.hProbeFailures = [];
    this.hProbeCount = 0;
    this.hProbePipeCount = 0;
    this.hBuckets = [];
    this.hCur = null;
    this.hMaxActive = 0;
    this.hMaxSounding = 0;
    this.hMinWind = Infinity;
    this.hMsgCount = 0;
    this.hSpawnCount = 0;
    this.hNonFiniteOut = 0;
    this.hTraceRows = [];
    this.hTraceCount = 0;
    this.hSnapshotOut = [];
  }

  _hConfigure(cfg) {
    this.hSchedule = cfg.schedule || [];
    this.hSi = 0;
    this.hExpect = cfg.expect || [];
    this.hEi = 0;
    this.hTotalFrames = cfg.totalFrames || Infinity;
    if (cfg.bucketSeconds) this.hBucketFrames = Math.max(128, Math.round(sampleRate * cfg.bucketSeconds));
    if (typeof cfg.speakThreshold === 'number') this.hSpeakThreshold = cfg.speakThreshold;
    this.hFrame = 0;
    this._hResetStats();
    this.hReported = false;
    // Optional: trace the state of pipes whose keyId starts with a prefix, every N quanta.
    this.hTrace = cfg.trace || null; // { prefix, everyQuanta, fromFrame, toFrame }
    // Optional: snapshot a pipe's bore delay line at given frames: [{ frame, keyId }]
    this.hSnapshots = (cfg.snapshots || []).slice();
    // Optional: meter every pipe's own output (pre zone-bus) while its key is held.
    if (cfg.perPipe && !this.hPerPipe) this._hInstallPipeMeters();
    this.hPerPipe = Boolean(cfg.perPipe);
    this.hPipeRecs = [];
    // Optional: deterministic Math.random for the whole worklet scope (per-trigger noise seeds).
    if (typeof cfg.seed === 'number') {
      let s = (cfg.seed >>> 0) || 1;
      Math.random = () => {
        s ^= s << 13; s >>>= 0;
        s ^= s >>> 17;
        s ^= s << 5; s >>>= 0;
        return s / 4294967296;
      };
    }
  }

  /**
   * Wrap each voice's processBlock so its output is rendered into a scratch buffer first,
   * measured, then added to the zone bus. The audio result is the same sum; only the
   * accounting is new. One record per (voice, trigger): energy while the key is held, in
   * ~21 ms (or 2-period, whichever is longer) buckets.
   */
  _hInstallPipeMeters() {
    const self = this;
    const scratch = new Float32Array(256);
    for (const pipe of this.pipes) {
      const orig = pipe.processBlock;
      pipe.hRec = null;
      pipe.processBlock = function (zoneBuf, wind, n) {
        if (!self.hPerPipe) return orig.call(this, zoneBuf, wind, n);
        const wasReleasing = this.releasing;
        const ageBefore = this.age;
        scratch.fill(0, 0, n);
        orig.call(this, scratch, wind, n);
        let e = 0;
        for (let i = 0; i < n; i++) {
          const v = scratch[i];
          e += v * v;
          zoneBuf[i] += v;
        }
        let rec = this.hRec;
        const reengaged = this.hPrevRel === true && !wasReleasing;
        this.hPrevRel = wasReleasing;
        if (!rec || rec.keyId !== this.keyId || ageBefore === 0 || reengaged) {
          const bucketLen = Math.max(1024, Math.ceil((2 * sampleRate) / this.freq / 128) * 128);
          rec = { keyId: this.keyId, start: self.hFrame, freq: this.freq, bucketLen, held: 0, eHeld: 0, be: 0, bn: 0, buckets: [], re: reengaged ? 1 : 0 };
          this.hRec = rec;
          if (self.hPipeRecs.length < 60000) self.hPipeRecs.push(rec);
        }
        if (!wasReleasing) {
          rec.held += n;
          rec.eHeld += e;
          rec.be += e;
          rec.bn += n;
          if (rec.bn >= rec.bucketLen) {
            if (rec.buckets.length < 400) rec.buckets.push(Math.sqrt(rec.be / rec.bn));
            rec.be = 0;
            rec.bn = 0;
          }
        }
        return undefined;
      };
    }
  }

  _hTraceAndSnapshot() {
    const tr = this.hTrace;
    if (tr && this.hFrame >= (tr.fromFrame || 0) && this.hFrame <= (tr.toFrame || Infinity)) {
      this.hTraceCount = (this.hTraceCount || 0) + 1;
      if (this.hTraceCount % (tr.everyQuanta || 8) === 0 && this.hTraceRows.length < 20000) {
        for (let i = 0; i < this.maxVoices; i++) {
          const p = this.pipes[i];
          if (!p.active || !p.keyId.startsWith(tr.prefix)) continue;
          this.hTraceRows.push([
            +(this.hFrame / sampleRate).toFixed(4), p.keyId, p.releasing ? 1 : 0, +p.valve.toFixed(3), +p.rmsEst.toFixed(4),
            +p.peakTrack.toFixed(4), +Math.abs(p.senseS).toFixed(4), +Math.abs(p.lastOut).toFixed(5), +p.pullEnv.toFixed(4),
          ]);
        }
      }
    }
    while (this.hSnapshots.length && this.hSnapshots[0].frame <= this.hFrame) {
      const sn = this.hSnapshots.shift();
      for (let i = 0; i < this.maxVoices; i++) {
        const p = this.pipes[i];
        if (p.active && p.keyId === sn.keyId) {
          const n = p.bufSize;
          const wave = new Float32Array(n);
          for (let k = 0; k < n; k++) wave[k] = p.delayBuf[(p.wIdx + k) & p.mask]; // oldest -> newest
          this.hSnapshotOut.push({
            t: this.hFrame / sampleRate, keyId: sn.keyId, freq: p.freq, baseDelay: p.baseDelay, type: p.type,
            reflSign: p.reflSign, loopGain: p.loopGain, loopMix: p.loopMix, jetDrive: p.jetDrive, lp1A: p.lp1A, lp2A: p.lp2A,
            rmsEst: p.rmsEst, peakTrack: p.peakTrack, senseA: p.senseA, startupBoost: p.startupBoost, wave,
          });
          break;
        }
      }
    }
  }

  _handleMessage(msg) {
    if (msg && msg.type === 'harness_schedule') {
      this._hConfigure(msg);
      this.port.postMessage({ type: 'harness_ack' });
      return;
    }
    if (msg && msg.type === 'harness_dump') {
      this.port.postMessage({ type: 'harness_report', report: this._hBuildReport() });
      return;
    }
    if (msg && msg.type === 'harness_poke') {
      // Fault injection for negative tests: { pipeKeyPrefix, field, value } or { field, value } on the processor.
      if (msg.pipeKeyPrefix) {
        for (const p of this.pipes) {
          if (p.active && p.keyId.startsWith(msg.pipeKeyPrefix)) p[msg.field] = msg.value;
        }
      } else {
        this[msg.field] = msg.value;
      }
      return;
    }
    this.hMsgCount++;
    super._handleMessage(msg);
  }

  _allocateVoice() {
    const v = super._allocateVoice();
    if (v.active) {
      const rec = {
        t: this.hFrame / sampleRate,
        victim: v.keyId,
        victimReleasing: v.releasing,
        victimValve: +v.valve.toFixed(4),
        victimRms: +v.rmsEst.toFixed(5),
      };
      if (this.hSteals.length < 4000) this.hSteals.push(rec);
      if (this.hCur) {
        if (v.releasing) this.hCur.stealRel++;
        else this.hCur.stealHeld++;
      }
    }
    return v;
  }

  _spawnOrReengagePipe(keyId, pipeParams) {
    this.hSpawnCount++;
    for (let i = 0; i < this.maxVoices; i++) {
      const p = this.pipes[i];
      if (p.active && p.keyId === keyId) {
        if (this.hReengage.length < 4000) {
          this.hReengage.push({
            t: this.hFrame / sampleRate,
            keyId,
            wasReleasing: p.releasing,
            valve: +p.valve.toFixed(4),
            rms: +p.rmsEst.toFixed(5),
            ageMs: Math.round((p.age / sampleRate) * 1000),
          });
        }
        break;
      }
    }
    const before = this._hPendingSteal;
    this._hPendingSteal = keyId;
    const r = super._spawnOrReengagePipe(keyId, pipeParams);
    this._hPendingSteal = before;
    // Tag the most recent steal with the thief keyId (if a steal happened during this spawn).
    const last = this.hSteals[this.hSteals.length - 1];
    if (last && last.by === undefined && last.t === this.hFrame / sampleRate) last.by = keyId;
    return r;
  }

  _hNewBucket() {
    return {
      t: this.hFrame / sampleRate,
      ms: 0,
      quanta: 0,
      maxActive: 0,
      maxSounding: 0,
      minWind: Infinity,
      stealRel: 0,
      stealHeld: 0,
      pk: [0, 0, 0, 0, 0, 0],
      nonFinitePipes: 0,
    };
  }

  _hProbeExpectations() {
    const frame = this.hFrame;
    const exp = this.hExpect;
    while (this.hEi < exp.length && exp[this.hEi].frame <= frame) {
      const e = exp[this.hEi++];
      this.hProbeCount++;
      const problems = [];
      for (let k = 0; k < e.keyIds.length; k++) {
        const keyId = e.keyIds[k];
        this.hProbePipeCount++;
        let found = null;
        for (let i = 0; i < this.maxVoices; i++) {
          const p = this.pipes[i];
          // A re-struck key can have its old pipe still releasing next to the new one: prefer the held pipe.
          if (p.active && p.keyId === keyId) { found = p; if (!p.releasing) break; }
        }
        if (!found) {
          problems.push({ keyId, status: 'missing' });
        } else if (found.releasing) {
          problems.push({ keyId, status: 'releasing', valve: +found.valve.toFixed(3), rms: +found.rmsEst.toFixed(4) });
        } else if (!(found.rmsEst >= (e.minRms ?? this.hSpeakThreshold))) {
          problems.push({
            keyId,
            status: Number.isFinite(found.rmsEst) ? 'mute' : 'nonfinite',
            valve: +found.valve.toFixed(3),
            rms: +found.rmsEst.toFixed(4),
            ageMs: Math.round((found.age / sampleRate) * 1000),
            freq: +found.freq.toFixed(2),
          });
        }
      }
      if (problems.length && this.hProbeFailures.length < 3000) {
        this.hProbeFailures.push({
          t: +(frame / sampleRate).toFixed(4),
          note: e.note,
          kind: e.kind,
          expected: e.keyIds.length,
          problems,
        });
      }
    }
  }

  _hBuildReport() {
    if (this.hCur) {
      this.hBuckets.push(this.hCur);
      this.hCur = null;
    }
    return {
      sampleRate,
      frames: this.hFrame,
      messages: this.hMsgCount,
      spawns: this.hSpawnCount,
      maxActive: this.hMaxActive,
      maxSounding: this.hMaxSounding,
      minWind: this.hMinWind,
      steals: this.hSteals,
      reengage: this.hReengage,
      nonFinite: this.hNonFinite,
      nonFiniteOut: this.hNonFiniteOut,
      probeCount: this.hProbeCount,
      probePipeCount: this.hProbePipeCount,
      probeFailures: this.hProbeFailures,
      buckets: this.hBuckets,
      trace: this.hTraceRows,
      snapshots: this.hSnapshotOut,
      pipeRecs: (this.hPipeRecs || []).map((r) => ({
        keyId: r.keyId, start: r.start, freq: r.freq, bucketLen: r.bucketLen, held: r.held, eHeld: r.eHeld, buckets: r.buckets, re: r.re,
      })),
      heldAtEnd: {
        great: [...this.heldNotes.great],
        swell: [...this.heldNotes.swell],
        pedal: [...this.heldNotes.pedal],
      },
      stopsAtEnd: [...this.stops],
      windPressure: this.windPressure,
      swellPos: this.swellPos,
    };
  }

  process(inputs, outputs, parameters) {
    // 1. Deliver scheduled messages that are due at or before this quantum.
    const sched = this.hSchedule;
    while (this.hSi < sched.length && sched[this.hSi].frame <= this.hFrame) {
      this._handleMessage(sched[this.hSi++].msg);
    }

    if (!this.hCur) this.hCur = this._hNewBucket();
    const cur = this.hCur;

    // 2. Run the real processor and time it.
    const t0 = Date.now();
    const keepAlive = super.process(inputs, outputs, parameters);
    cur.ms += Date.now() - t0;
    cur.quanta++;

    // 3. Voice / state probes.
    let active = 0;
    let sounding = 0;
    let nonFinitePipes = 0;
    for (let i = 0; i < this.maxVoices; i++) {
      const p = this.pipes[i];
      if (!p.active) continue;
      active++;
      if (!p.releasing) sounding++;
      if (!Number.isFinite(p.valve) || !Number.isFinite(p.rmsEst) || !Number.isFinite(p.lastOut) || !Number.isFinite(p.lp2S)) {
        nonFinitePipes++;
        if (this.hNonFinite.length < 200) {
          const bad = {};
          for (const f of PIPE_STATE_FIELDS) if (!Number.isFinite(p[f])) bad[f] = String(p[f]);
          this.hNonFinite.push({ t: +(this.hFrame / sampleRate).toFixed(4), keyId: p.keyId, zone: p.zoneIndex, bad });
        }
      }
    }
    if (!Number.isFinite(this.windPressure) || !Number.isFinite(this.swellPos) || !Number.isFinite(this.swLp2)) {
      if (this.hNonFinite.length < 200) {
        this.hNonFinite.push({
          t: +(this.hFrame / sampleRate).toFixed(4),
          keyId: '(processor)',
          bad: { windPressure: String(this.windPressure), swellPos: String(this.swellPos), swLp2: String(this.swLp2) },
        });
      }
    }
    if (active > cur.maxActive) cur.maxActive = active;
    if (sounding > cur.maxSounding) cur.maxSounding = sounding;
    if (this.windPressure < cur.minWind) cur.minWind = this.windPressure;
    cur.nonFinitePipes += nonFinitePipes;
    if (active > this.hMaxActive) this.hMaxActive = active;
    if (sounding > this.hMaxSounding) this.hMaxSounding = sounding;
    if (this.windPressure < this.hMinWind) this.hMinWind = this.windPressure;

    const out = outputs[0];
    if (out) {
      for (let c = 0; c < out.length && c < 6; c++) {
        const ch = out[c];
        let pk = cur.pk[c];
        for (let s = 0; s < ch.length; s++) {
          const v = ch[s];
          if (v !== v || v === Infinity || v === -Infinity) this.hNonFiniteOut++;
          const a = v < 0 ? -v : v;
          if (a > pk) pk = a;
        }
        cur.pk[c] = pk;
      }
    }

    // 4. Per-note expectations (are the pipes the score asks for actually sounding?).
    this._hProbeExpectations();
    if (this.hTrace || this.hSnapshots.length) this._hTraceAndSnapshot();

    this.hFrame += out && out[0] ? out[0].length : 128;

    if (this.hFrame - Math.round(cur.t * sampleRate) >= this.hBucketFrames) {
      this.hBuckets.push(cur);
      this.hCur = null;
    }

    if (!this.hReported && this.hFrame >= this.hTotalFrames) {
      this.hReported = true;
      this.port.postMessage({ type: 'harness_report', report: this._hBuildReport() });
    }
    return keepAlive;
  }
}

H.realRegister('harness-organ', HarnessOrganProcessor);
H.realRegister('cathedral-organ-processor', class extends HarnessOrganProcessor {});
