/**
 * Cathedral Organ 3D Spatial Audio Engine (6-Channel HRTF Direct + 5-Zone Head-Tracked FOA Reverb)
 *
 * Consumes the 6-channel Real-Time Physical Modeling Pipe Organ AudioWorklet:
 *   ch 0..4: 5 physical organ pipe spatial zones (pedal_left, great_left, swell_center, great_right, pedal_right)
 *   ch 5:    console_action (synthesized wooden tracker key-clicks & stop-knob mechanical clunks)
 *
 * Direct Sound Path:
 *   - 5 PannerNodes placed at the exact 3D pipe-rank coordinates in the West Gallery. They
 *     only place the sound; how loud each zone's direct sound is at the listener comes from
 *     the tracer's own figures (see _applyDirectLevels), so that direct and reverberant sound
 *     stand in the ratio the tracer found, wherever the listener is.
 *   - 1 HRTF PannerNode placed at the 3D organ console (0, 8.6, 4.9) for realistic proximity mechanical action
 *
 * Reverb Path:
 *   - Two banks (A/B), each convolving the 5 pipe zones, summed to mono, into a shared 4-channel
 *     First-Order Ambisonics (FOA: W, X, Y, Z) soundfield with two 2-channel ConvolverNodes
 *     (convWX=[W,X], convYZ=[Y,Z] — 100% Web Audio spec compliant across Safari, Chrome & Firefox).
 *   - A new impulse response (the listener walked, the building changed) goes into the bank that
 *     is not in use, and the sound going INTO the two banks is crossfaded: see loadRaycastIR().
 *   - Zero-latency 360° real-time 3D Head-Tracked FOA-to-Stereo Decoder driven every frame by
 *     setListenerPose(pos, forward, up).
 */

import { getZonePositions } from './pipe-layout.js';
import {
  FOA_W_GAIN, FOA_DIR_GAIN, FOA_EAR_AZIMUTH_RAD,
  directPathEnergy, DIRECT_AIR_ALPHA,
} from './raycaster.js';

const NUM_ZONES = 5;
// How far behind its nominal time a score event sounds (see scoreEventTime). Long enough to
// cover a slow frame or a garbage collection on the page; short enough that the keys on the
// console still move with the sound.
const SCORE_EVENT_DELAY_SEC = 0.12;

/**
 * Output mastering. The organ is mixed at a level where full organ in this building reaches
 * up to +10.8 dBFS, so the master bus is turned down by a fixed amount until the loudest
 * passage of the built-in repertoire just fits, and nothing else touches the dynamics.
 *
 * OUTPUT_TRIM_DB was calibrated with tools/audio-harness (real engine, default building,
 * reverb mix 0.62, volume slider 0.88): the loudest peak found, the ending of Widor's Toccata
 * heard from the console, then lands at -1 dBFS at the speaker. The same passage peaks up to
 * 2.5 dB lower from one performance to the next, because the pipes' noise and phases differ.
 * The trim multiplies into the master gain, so the volume slider keeps its meaning and
 * everything upstream is untouched.
 *
 * It was -12.6 dB until 2026-12-09. Then the direct sound took its level from the tracer
 * (_applyDirectLevels), which at the bench is some 11 dB more of it: the same rendering of the
 * same passage (harness seed 1, the whole Toccata from the console) peaked 5.2 dB higher on
 * the master bus, and the trim came down by that much. With it the loudest peak found from
 * the bench is the end of Boëllmann's Toccata, at -1.0 dBFS; Widor's is at -3.4 dBFS as it was
 * for that seed, and the limiter stays idle through both. The bench is as loud as it was; the
 * nave viewpoint is now 7 to 8 dB below it and the altar about 10 dB (they were 3 and 5),
 * which is the distance between them and the bench that the tracer finds.
 *
 * It was -17.8 dB until later the same day. The worklet's zone buses then came down 8 dB
 * (gBus in organ-worklet.js), because full organ was being flattened by their soft limiter,
 * and the trim went up by as much. With the peaks no longer flattened the loudest passages
 * came out 0.4 dB higher, so the trim is 0.46 dB lower than that: -10.3 dB. The ends of
 * Boëllmann's Toccata and of the opening of Widor's (the excerpt) are again the loudest, at
 * about -1.0 dBFS, with the limiter idle.
 *
 * OUTPUT_LIMITER is the safety net behind it. Below its threshold a DynamicsCompressorNode
 * only applies its fixed make-up gain (+0.85 dB with these values, already counted in the
 * trim), so at the calibrated level the signal passes unchanged. Above it (slider past the
 * default, a livelier building, a very large chord) it holds the output at about full
 * scale. The release is the slowest the node offers, so that a reverberation tail is not
 * turned back up faster than it dies away. Changing threshold, knee or ratio changes the
 * make-up gain, and the trim must then be measured again.
 */
export const OUTPUT_TRIM_DB = -10.3;
export const OUTPUT_TRIM = Math.pow(10, OUTPUT_TRIM_DB / 20);

export const OUTPUT_LIMITER = { thresholdDb: -1.5, kneeDb: 0, ratio: 20, attackSec: 0.001, releaseSec: 1.0 };

/**
 * The two buses. `mix` is the Reverberation level slider, 0 to 1.
 * At PHYSICAL_MIX (where the slider starts) the balance between the direct sound and the
 * reverberation is the tracer's; either side of it the listener has moved it by taste.
 */
const PHYSICAL_MIX = 0.62;
const dryBusGain = (mix) => Math.cos(mix * Math.PI * 0.5) * 1.15 + (1 - mix) * 0.12;
const wetBusGain = (mix) => Math.sin(mix * Math.PI * 0.5) * 0.92;
// directGain of a trace assumes both buses at the same gain; this makes up for where they stand.
const DIRECT_BUS_MAKEUP = wetBusGain(PHYSICAL_MIX) / dryBusGain(PHYSICAL_MIX);
// Until the first trace arrives: its value for the default building at 48 kHz.
const DEFAULT_DIRECT_GAIN = 34.5;
// The reverberation's bass, turned down near the pipes (see _applyDirectLevels): a low shelf at
// WET_BASS_HZ, WET_BASS_MAX_DB where the direct sound is at least WET_BASS_NEAR_DB strong, none
// at all at WET_BASS_FAR_DB and below, in a straight line (in dB) between.
const WET_BASS_HZ = 140;
const WET_BASS_MAX_DB = -9;
const WET_BASS_NEAR_DB = 4;            // direct strength: 11 dB at the bench, 4 among the pipes,
const WET_BASS_FAR_DB = -6;            // -6 in the nave, -12 at the altar, -23 in the chapel
const WET_BASS_TAU_SEC = 0.25;
const DIRECT_BASS_HZ = 160;                // below this the direct sound is not panned (see init)
const DIRECT_LEVEL_TAU_SEC = 0.06; // direct levels glide: a walk, a trace that finds a zone hidden
const DIRECT_SHELF_HZ = 1500;        // corner of the treble loss of a zone heard round an obstacle

// Changing the impulse response (see loadRaycastIR)
const IR_SWAP_FADE_SEC = 0.28;   // crossfade of the sound entering the old and the new bank
const BANK_MUTE_SEC = 0.05;      // fade-out of a bank that is still ringing when it has to be refilled

const SIN_EAR = Math.sin(FOA_EAR_AZIMUTH_RAD);
const COS_EAR = Math.cos(FOA_EAR_AZIMUTH_RAD);

function readVec3(v, fallback) {
  if (!v) return fallback;
  if (Array.isArray(v) || ArrayBuffer.isView(v)) {
    const x = Number(v[0]), y = Number(v[1]), z = Number(v[2]);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) return [x, y, z];
    return fallback;
  }
  const x = Number(v.x), y = Number(v.y), z = Number(v.z);
  if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) return [x, y, z];
  return fallback;
}

function normalizeVec3(v, fallback) {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (!Number.isFinite(len) || len < 1e-6) return fallback;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Linear-interpolation resampler for an impulse response traced at another sample rate than
 * the AudioContext runs at. Tap amplitudes are kept as traced: that is closest in level to
 * the trace at the context rate that normally replaces this one a moment later.
 */
function resampleImpulseResponse(src, srcRate, dstRate) {
  const n = Math.max(1, Math.round((src.length * dstRate) / srcRate));
  const out = new Float32Array(n);
  const step = srcRate / dstRate;
  const last = src.length - 1;
  for (let i = 0; i < n; i++) {
    const pos = i * step;
    const i0 = Math.min(last, Math.floor(pos));
    const i1 = Math.min(last, i0 + 1);
    out[i] = src[i0] + (src[i1] - src[i0]) * (pos - i0);
  }
  return out;
}

export class OrganAudioEngine {
  constructor() {
    this.ctx = null;
    this.organNode = null;
    this.splitter = null;

    // 5 direct pipe-zone HRTF panners + 1 console mechanical action HRTF panner
    this.zonePanners = [];
    this.zoneDirectGains = [];
    this.consolePanner = null;
    this.consoleGain = null;

    // Direct-sound level, from the latest trace (see loadRaycastIR and _applyDirectLevels)
    this.directGain = DEFAULT_DIRECT_GAIN;
    this.directOcclusion = [1, 1, 1, 1, 1];
    this.directTrebleDb = [0, 0, 0, 0, 0];
    this.zoneDirectShelves = [];

    this.dryGain = null;
    this.wetGain = null;
    this.wetBass = null;
    this.directStrengthDb = -120;
    this.masterGain = null;
    this.compressor = null;

    // Shared 4-channel First-Order Ambisonics (FOA) summing bus
    this.busW = null;
    this.busX = null;
    this.busY = null;
    this.busZ = null;

    // Real-time 3D head-tracked FOA-to-stereo decoder matrix GainNodes
    this.decoder = null;

    // Two FOA convolution banks: one in use, one free for the next impulse response
    this.banks = [];
    this.activeBank = 0;

    this.zones = getZonePositions();
    this.consolePos = [0, 8.6, 4.9];

    // Default Nave Listener pose facing West toward the organ (-Z)
    this.listenerPose = {
      pos: [0, 1.75, 28.0],
      forward: [0, 0, -1],
      up: [0, 1, 0],
    };

    this.ready = false;
    this.initializing = null;
    this._fadeCleanupTimer = null;
    this._bankMuteTimer = null;
    this._irLoadSeq = 0;
    this._silent2Ch = null;
    this._lastAppliedPoseKey = '';
    this._lastPoseUpdateMs = 0;
    this.reverbIn = null;

    this.wetMix = PHYSICAL_MIX;
    this.masterVolume = 0.85;
    this.scheduleAt = null;       // context time stamped on worklet messages while set (score playback)
    this.workletHealth = null;    // latest counters from the worklet (see health())
    this.pendingIR = null;
    this.onTelemetry = null;
    this.onStateChange = null;
  }

  /**
   * Synchronously creates/resumes AudioContext inside a user gesture call stack
   * (critical for macOS Safari / WebKit where user activation expires across any `await`!).
   */
  unlockSync() {
    // On iPhone and iPad the ring/silent switch mutes Web Audio unless the page says it is
    // playing media. (Safari 16.4 and later; harmless elsewhere.)
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch {
      // not supported
    }
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      // 'balanced' is 480 frames in Chrome on a Mac. Whether a larger buffer rides out a busy
      // machine better is not settled: measured on 2026-12-07 with several contexts running the
      // synth side by side under a saturated CPU, 480, 1024, 2944 and 8192 frames all played
      // without a dropout (.playwright-mcp/audio-probe/buffer-ab.js). Two single runs of the
      // whole app had hundreds of dropouts, one at 1536 frames and one at 480, so those were
      // the machine and not the buffer.
      this.ctx = new AudioCtx({ latencyHint: 'balanced' });
      this.ctx.onstatechange = () => {
        if (this.onStateChange) this.onStateChange(this.ctx.state);
      };
    }
    // Not just 'suspended': iOS reports 'interrupted' after a call, a lock or a trip to another app.
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      this.ctx.resume().catch(() => {});
    }
    // Classic Safari/WebKit silent 1-sample kick inside synchronous user gesture
    try {
      const buf = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // ignore if already running
    }
  }

  async init() {
    // Always unlock synchronously BEFORE any await so Safari keeps the user gesture!
    this.unlockSync();

    if (this.ready) {
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume().catch(() => {});
      }
      return;
    }
    if (this.initializing) return this.initializing;

    this.initializing = (async () => {
      try {
        if (!this.ctx) this.unlockSync();

        // Cache-bust worklet URL so browsers always load the latest anti-click worklet
        await this.ctx.audioWorklet.addModule('./src/organ-worklet.js?v=8');
        this.organNode = new AudioWorkletNode(this.ctx, 'cathedral-organ-processor', {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [6],
        });

        this.organNode.onprocessorerror = (err) => {
          console.error('[OrganAudioEngine] AudioWorklet processor error:', err);
        };

        this.organNode.port.onmessage = (e) => {
          if (e.data && e.data.type === 'telemetry') {
            if (e.data.health) this.workletHealth = e.data.health;
            if (this.onTelemetry) this.onTelemetry(e.data);
          }
        };

        // Master mix, fixed output trim and safety limiter (see OUTPUT_TRIM_DB, OUTPUT_LIMITER)
        this.dryGain = this.ctx.createGain();
        this.wetGain = this.ctx.createGain();
        this.consoleGain = this.ctx.createGain();
        // Keep mechanical console action ultra-subtle so key/stop clicks never sound like audio pops
        this.consoleGain.gain.value = 0.08;
        this.masterGain = this.ctx.createGain();

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = OUTPUT_LIMITER.thresholdDb;
        this.compressor.knee.value = OUTPUT_LIMITER.kneeDb;
        this.compressor.ratio.value = OUTPUT_LIMITER.ratio;
        this.compressor.attack.value = OUTPUT_LIMITER.attackSec;
        // The node starts with its gain closed and opens at the release rate: with the slow
        // release, anything played in its first second would fade in. Let it open fast first.
        this.compressor.release.value = 0.02;
        this.compressor.release.setValueAtTime(OUTPUT_LIMITER.releaseSec, this.ctx.currentTime + 0.2);

        // Split 6-channel worklet output into 6 independent mono channels
        this.splitter = this.ctx.createChannelSplitter(6);
        this.organNode.connect(this.splitter);

        // --- 1. Direct 3D Spatial Sound: 5 Pipe Zone 3D Panners ---
        // Equal-power 3D panning avoids 10 extra HRTF convolvers on the audio thread
        // (eliminating dropouts during heavy Tutti stop pulls!) while preserving exact
        // 3D pipe-rank azimuth alongside 5-zone head-tracked FOA reverb!
        // The panners only give direction (rolloffFactor 0: no distance law of their own). The
        // level is the gain in front of each one, set from the tracer's physics every time the
        // listener moves (_applyDirectLevels). Until 2026-12-09 the panners' own law did it
        // (flat within 6 m, then gentler than 1/d), unrelated to the level of the reverberation:
        // against the tracer the direct sound was 11 dB too quiet at the bench and 7 dB in the
        // nave, so the bench sounded hardly closer to the pipes than the altar.
        this.zonePanners = [];
        this.zoneDirectGains = [];
        this.zoneDirectShelves = [];
        for (let z = 0; z < NUM_ZONES; z++) {
          const level = this.ctx.createGain();
          level.gain.value = 0;

          // Sound bent round an obstacle loses treble (the trace's directTrebleDb); 0 dB, and
          // so no filter at all, for a zone in plain sight.
          const shelf = this.ctx.createBiquadFilter();
          shelf.type = 'highshelf';
          shelf.frequency.value = DIRECT_SHELF_HZ;
          shelf.gain.value = 0;

          const panner = this.ctx.createPanner();
          panner.panningModel = 'equalpower';
          panner.distanceModel = 'inverse';
          panner.rolloffFactor = 0;
          panner.coneInnerAngle = 360;
          panner.coneOuterAngle = 360;
          panner.coneOuterGain = 1;

          this._setPannerPosition(panner, this.zones[z].pos);
          this.splitter.connect(level, z);
          level.connect(shelf);
          shelf.connect(panner);
          panner.connect(this.dryGain);

          // Below DIRECT_BASS_HZ the direct sound goes to both ears alike. A head casts no
          // shadow at these wavelengths, and the equal-power panner put each pedal note almost
          // wholly on its own side (19 dB between the ears, the side changing with every
          // semitone, since the pedal stands in two towers). The low part is taken out of the
          // panner's input and fed to the middle at the same power: panner in = x - LP(x),
          // middle = LP(x) / sqrt(2) to each ear.
          const bass = this.ctx.createBiquadFilter();
          bass.type = 'lowpass';
          bass.frequency.value = DIRECT_BASS_HZ;
          bass.Q.value = -6.0206;             // dB, for this filter type: 0.5, two real poles, no peak
          const bassOut = this.ctx.createGain();
          bassOut.gain.value = -1;
          const bassMiddle = this.ctx.createGain();
          bassMiddle.gain.value = Math.SQRT1_2;
          shelf.connect(bass);
          bass.connect(bassOut);
          bassOut.connect(panner);
          bass.connect(bassMiddle);
          bassMiddle.connect(this.dryGain);
          this.zonePanners.push(panner);
          this.zoneDirectGains.push(level);
          this.zoneDirectShelves.push(shelf);
        }

        // --- 2. Console Mechanical Action (Channel 5): Close-Proximity Panner ---
        this.consolePanner = this.ctx.createPanner();
        this.consolePanner.panningModel = 'equalpower';
        this.consolePanner.distanceModel = 'inverse';
        this.consolePanner.refDistance = 1.2;
        this.consolePanner.maxDistance = 40.0;
        this.consolePanner.rolloffFactor = 1.5;
        this._setPannerPosition(this.consolePanner, this.consolePos);

        this.splitter.connect(this.consolePanner, 5);
        this.consolePanner.connect(this.consoleGain);
        this.consoleGain.connect(this.masterGain);

        // --- 3. Shared 4-Channel First-Order Ambisonics (FOA: W, X, Y, Z) Bus ---
        const makeMonoBus = () => {
          const g = this.ctx.createGain();
          g.channelCount = 1;
          g.channelCountMode = 'explicit';
          g.channelInterpretation = 'discrete';
          return g;
        };
        this.busW = makeMonoBus();
        this.busX = makeMonoBus();
        this.busY = makeMonoBus();
        this.busZ = makeMonoBus();

        // --- 4. Dual A/B Ultra-Lean FOA Convolution Banks (ONLY 2 ConvolverNodes per bank!) ---
        // Direct sound uses all 5 independent 3D PannerNodes above (exact 3D pipe coordinates!).
        // Wet raycasted 3D FOA cathedral reverb sums all 5 zones into 1 shared FOA convolver pair
        // (convWX=[W,X], convYZ=[Y,Z] = 10x lighter than 20 convolvers -> ZERO clicks/freezes!).
        this.reverbIn = makeMonoBus();
        for (let z = 0; z < NUM_ZONES; z++) {
          this.splitter.connect(this.reverbIn, z);
        }

        const silent2Ch = this.ctx.createBuffer(2, 2, this.ctx.sampleRate);
        this._silent2Ch = silent2Ch;
        this.banks = [];
        for (let b = 0; b < 2; b++) {
          // What a bank is fed (inGain) is what changes hands between impulse responses. Its
          // outputs stay open, so that whatever it has already been fed rings out in full.
          const inGain = makeMonoBus();
          inGain.gain.value = b === 0 ? 1.0 : 0.0;
          this.reverbIn.connect(inGain);

          const bankWX = this.ctx.createGain();
          bankWX.channelCount = 2;
          bankWX.channelCountMode = 'explicit';
          bankWX.channelInterpretation = 'discrete';
          bankWX.gain.value = 1.0;

          const bankYZ = this.ctx.createGain();
          bankYZ.channelCount = 2;
          bankYZ.channelCountMode = 'explicit';
          bankYZ.channelInterpretation = 'discrete';
          bankYZ.gain.value = 1.0;

          const splitWX = this.ctx.createChannelSplitter(2);
          const splitYZ = this.ctx.createChannelSplitter(2);
          bankWX.connect(splitWX);
          bankYZ.connect(splitYZ);
          splitWX.connect(this.busW, 0);
          splitWX.connect(this.busX, 1);
          splitYZ.connect(this.busY, 0);
          splitYZ.connect(this.busZ, 1);

          const convWX = this.ctx.createConvolver();
          convWX.normalize = false;
          convWX.buffer = silent2Ch;
          inGain.connect(convWX);
          convWX.connect(bankWX);

          const convYZ = this.ctx.createConvolver();
          convYZ.normalize = false;
          convYZ.buffer = silent2Ch;
          inGain.connect(convYZ);
          convYZ.connect(bankYZ);

          this.banks.push({
            convolvers: [convWX, convYZ],
            inGain,
            bankWX,
            bankYZ,
            splitWX,
            splitYZ,
            irSeconds: 0,     // length of the impulse response it holds (0: the silent stand-in)
            ringsUntilMs: 0,  // performance.now() until which it is still sounding a tail
          });
        }

        // --- 5. Zero-Latency Real-Time 3D Head-Tracked FOA-to-Stereo Decoder ---
        const decoderMerger = this.ctx.createChannelMerger(2);
        const makeMatrixGain = (initial = 0) => {
          const g = this.ctx.createGain();
          g.gain.value = initial;
          return g;
        };

        const gWL = makeMatrixGain(FOA_W_GAIN);
        const gWR = makeMatrixGain(FOA_W_GAIN);
        const gXL = makeMatrixGain(0);
        const gYL = makeMatrixGain(0);
        const gZL = makeMatrixGain(0);
        const gXR = makeMatrixGain(0);
        const gYR = makeMatrixGain(0);
        const gZR = makeMatrixGain(0);

        this.busW.connect(gWL); gWL.connect(decoderMerger, 0, 0);
        this.busW.connect(gWR); gWR.connect(decoderMerger, 0, 1);
        this.busX.connect(gXL); gXL.connect(decoderMerger, 0, 0);
        this.busX.connect(gXR); gXR.connect(decoderMerger, 0, 1);
        this.busY.connect(gYL); gYL.connect(decoderMerger, 0, 0);
        this.busY.connect(gYR); gYR.connect(decoderMerger, 0, 1);
        this.busZ.connect(gZL); gZL.connect(decoderMerger, 0, 0);
        this.busZ.connect(gZR); gZR.connect(decoderMerger, 0, 1);

        decoderMerger.connect(this.wetGain);
        this.decoder = { decoderMerger, gWL, gWR, gXL, gYL, gZL, gXR, gYR, gZR };

        // Master bus routing
        this.dryGain.connect(this.masterGain);
        // The reverberation's bass shelf; its gain follows the listener (_applyDirectLevels).
        this.wetBass = this.ctx.createBiquadFilter();
        this.wetBass.type = 'lowshelf';
        this.wetBass.frequency.value = WET_BASS_HZ;
        this.wetBass.gain.value = 0;
        this.wetGain.connect(this.wetBass);
        this.wetBass.connect(this.masterGain);
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this._applyMix();
        this.masterGain.gain.value = this.masterVolume * OUTPUT_TRIM;

        this.ready = true;
        this._applyListenerPose(true);
        this._applyDirectLevels(true);

        if (this.pendingIR) {
          const ir = this.pendingIR;
          this.pendingIR = null;
          // The instrument is usable without reverb: a failing impulse response must not
          // reject init(), or the caller never pushes the registration or starts playback.
          try {
            this.loadRaycastIR(ir);
          } catch (irErr) {
            console.warn('[OrganAudioEngine] Could not load the pending impulse response:', irErr);
          }
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        if (this.onStateChange) this.onStateChange(this.ctx.state);
      } catch (err) {
        console.error('[OrganAudioEngine] Failed to initialize audio:', err);
        this.initializing = null;
        throw err;
      }
    })();

    return this.initializing;
  }

  _setPannerPosition(panner, pos) {
    if (!panner || !pos) return;
    const [x, y, z] = pos;
    if (panner.positionX && this.ctx) {
      const now = this.ctx.currentTime;
      panner.positionX.setValueAtTime(x, now);
      panner.positionY.setValueAtTime(y, now);
      panner.positionZ.setValueAtTime(z, now);
    } else if (typeof panner.setPosition === 'function') {
      panner.setPosition(x, y, z);
    }
  }

  /**
   * Synchronize the 5 pipe-zone HRTF PannerNodes and console PannerNode with architectural coordinates.
   */
  updateZonePositions(zones, consolePos = null) {
    if (Array.isArray(zones) && zones.length === NUM_ZONES) {
      this.zones = zones;
      if (this.ready && this.zonePanners.length === NUM_ZONES) {
        for (let z = 0; z < NUM_ZONES; z++) {
          this._setPannerPosition(this.zonePanners[z], zones[z].pos);
        }
        this._applyDirectLevels(false);
      }
    }
    if (consolePos) {
      this.consolePos = readVec3(consolePos, this.consolePos);
      if (this.ready && this.consolePanner) {
        this._setPannerPosition(this.consolePanner, this.consolePos);
      }
    }
  }

  /**
   * Update real-time 3D listener position & head orientation (called every frame from camera).
   * Smoothly rotates BOTH the 5 HRTF direct panners (via AudioListener) AND the raycasted
   * 4-channel FOA reverb soundfield (via zero-latency GainNode rotation matrix).
   *
   * @param {Array<number>|{x,y,z}} pos     World-space ear position in meters
   * @param {Array<number>|{x,y,z}} forward World-space unit look direction
   * @param {Array<number>|{x,y,z}} up      World-space unit up direction
   */
  setListenerPose(pos, forward, up = [0, 1, 0]) {
    this.listenerPose.pos = readVec3(pos, this.listenerPose.pos);
    this.listenerPose.forward = normalizeVec3(readVec3(forward, this.listenerPose.forward), [0, 0, -1]);
    this.listenerPose.up = normalizeVec3(readVec3(up, this.listenerPose.up), [0, 1, 0]);
    if (this.ready && this.ctx) {
      this._applyListenerPose(false);
    }
  }

  /**
   * Convenience wrapper for yaw/pitch Euler head orientation (yawRad=0 -> +Z East, PI -> -Z West).
   */
  setListenerOrientation(yawRad, pitchRad = 0, pos = null) {
    const cosP = Math.cos(pitchRad);
    const fx = Math.sin(yawRad) * cosP;
    const fy = Math.sin(pitchRad);
    const fz = Math.cos(yawRad) * cosP;
    const targetPos = pos ? readVec3(pos, this.listenerPose.pos) : this.listenerPose.pos;
    this.setListenerPose(targetPos, [fx, fy, fz], [0, 1, 0]);
  }

  /**
   * How loud each pipe zone's direct sound is where the listener stands: the tracer's formula
   * for it (inverse square from the zone, its radiation pattern, air), what the latest trace
   * found standing in the way, and the trace's `directGain`, which puts it on the scale of the
   * reverberation. Called whenever the listener moves and whenever a trace comes into use.
   */
  _applyDirectLevels(immediate = false) {
    if (!this.ready || !this.ctx || this.zoneDirectGains.length !== NUM_ZONES) return;
    const now = this.ctx.currentTime;
    let power = 0;
    for (let z = 0; z < NUM_ZONES; z++) {
      const path = directPathEnergy(this.zones[z].pos, this.listenerPose.pos);
      const energy = path.energy * Math.exp(-DIRECT_AIR_ALPHA * path.dist);
      const gain = this.directGain * DIRECT_BUS_MAKEUP * Math.sqrt(energy) * (this.directOcclusion[z] ?? 1);
      const param = this.zoneDirectGains[z].gain;
      const shelf = this.zoneDirectShelves[z]?.gain;
      const trebleDb = Math.max(-24, Math.min(0, this.directTrebleDb[z] ?? 0));
      if (immediate) {
        param.cancelScheduledValues(now);
        param.setValueAtTime(gain, now);
        shelf?.cancelScheduledValues(now);
        shelf?.setValueAtTime(trebleDb, now);
      } else {
        param.setTargetAtTime(gain, now, DIRECT_LEVEL_TAU_SEC);
        shelf?.setTargetAtTime(trebleDb, now, DIRECT_LEVEL_TAU_SEC);
      }
      power += gain * gain;
    }

    // Close to the pipes the bass of the reverberation is about as strong as the direct sound,
    // and at one pitch the two add or cancel: at the bench neighbouring pedal notes stood up to
    // 15 dB apart, and in a moving pedal line each note beat against the tail of the last (a
    // slow waver, heard 2026-12-09). The tracer's lowest band stops at 88 Hz, so what the
    // reverberation does under the 16' notes is extrapolated anyway. Where the direct sound is
    // strong the reverberation therefore gives way to it below WET_BASS_HZ; far from the pipes,
    // where the reverberation is all the bass there is, it is left as traced.
    this.directStrengthDb = 10 * Math.log10(power / NUM_ZONES + 1e-12);
    if (this.wetBass) {
      const t = Math.max(0, Math.min(1, (this.directStrengthDb - WET_BASS_FAR_DB) / (WET_BASS_NEAR_DB - WET_BASS_FAR_DB)));
      const db = WET_BASS_MAX_DB * t;
      if (immediate) {
        this.wetBass.gain.cancelScheduledValues(now);
        this.wetBass.gain.setValueAtTime(db, now);
      } else {
        this.wetBass.gain.setTargetAtTime(db, now, WET_BASS_TAU_SEC);
      }
    }
  }

  _applyListenerPose(immediate = false) {
    const { pos, forward, up } = this.listenerPose;
    const [px, py, pz] = pos;
    const [fx, fy, fz] = forward;
    const [ux, uy, uz] = up;

    // Dirty-check & throttle (~30 Hz) so smooth camera glides never pile up AudioParam queues!
    const poseKey = `${px.toFixed(2)},${py.toFixed(2)},${pz.toFixed(2)}|${fx.toFixed(3)},${fy.toFixed(3)},${fz.toFixed(3)}|${ux.toFixed(3)},${uy.toFixed(3)},${uz.toFixed(3)}`;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!immediate && (poseKey === this._lastAppliedPoseKey || nowMs - this._lastPoseUpdateMs < 32)) return;
    this._lastAppliedPoseKey = poseKey;
    this._lastPoseUpdateMs = nowMs;

    this._applyDirectLevels(immediate);

    const now = this.ctx.currentTime;
    const tau = 0.028;

    // NEVER call cancelScheduledValues() before setTargetAtTime() — that snaps the AudioParam
    // back to its last setValueAtTime value for 1 sample, causing loud clicks/pops while moving!
    const setSmooth = (param, val) => {
      if (immediate) {
        if (typeof param.cancelAndHoldAtTime === 'function') {
          try { param.cancelAndHoldAtTime(now); } catch {}
        }
        param.setValueAtTime(val, now);
      } else {
        param.setTargetAtTime(val, now, tau);
      }
    };

    // 1. Update Web Audio API AudioListener (drives all 6 3D PannerNodes)
    const listener = this.ctx.listener;
    if (listener.positionX && listener.forwardX && listener.upX) {
      setSmooth(listener.positionX, px);
      setSmooth(listener.positionY, py);
      setSmooth(listener.positionZ, pz);
      setSmooth(listener.forwardX, fx);
      setSmooth(listener.forwardY, fy);
      setSmooth(listener.forwardZ, fz);
      setSmooth(listener.upX, ux);
      setSmooth(listener.upY, uy);
      setSmooth(listener.upZ, uz);
    } else {
      if (typeof listener.setPosition === 'function') {
        listener.setPosition(px, py, pz);
      }
      if (typeof listener.setOrientation === 'function') {
        listener.setOrientation(fx, fy, fz, ux, uy, uz);
      }
    }

    // 2. Update Real-Time 3D FOA Head-Rotation Matrix
    // Right-handed basis: right = normalize(forward x up)
    let rx = fy * uz - fz * uy;
    let ry = fz * ux - fx * uz;
    let rz = fx * uy - fy * ux;
    const rLen = Math.hypot(rx, ry, rz);
    if (rLen > 1e-5) {
      rx /= rLen; ry /= rLen; rz /= rLen;
    } else {
      // Looking straight up/down fallback
      rx = 1; ry = 0; rz = 0;
    }

    // Virtual stereo ear unit directions (±70° from forward):
    //   dirL = -SIN_EAR * right + COS_EAR * forward
    //   dirR = +SIN_EAR * right + COS_EAR * forward
    const dirLx = -SIN_EAR * rx + COS_EAR * fx;
    const dirLy = -SIN_EAR * ry + COS_EAR * fy;
    const dirLz = -SIN_EAR * rz + COS_EAR * fz;

    const dirRx = SIN_EAR * rx + COS_EAR * fx;
    const dirRy = SIN_EAR * ry + COS_EAR * fy;
    const dirRz = SIN_EAR * rz + COS_EAR * fz;

    // World-space FOA channel mapping: X = world +Z, Y = world +X, Z = world +Y
    const vXL = FOA_DIR_GAIN * dirLz;
    const vYL = FOA_DIR_GAIN * dirLx;
    const vZL = FOA_DIR_GAIN * dirLy;

    const vXR = FOA_DIR_GAIN * dirRz;
    const vYR = FOA_DIR_GAIN * dirRx;
    const vZR = FOA_DIR_GAIN * dirRy;

    const d = this.decoder;
    if (d) {
      setSmooth(d.gXL.gain, vXL);
      setSmooth(d.gYL.gain, vYL);
      setSmooth(d.gZL.gain, vZL);
      setSmooth(d.gXR.gain, vXR);
      setSmooth(d.gYR.gain, vYR);
      setSmooth(d.gZR.gain, vZR);
    }
  }

  getSampleRate() {
    return this.ctx ? this.ctx.sampleRate : 48000;
  }

  _applyMix() {
    if (!this.ctx || !this.dryGain || !this.wetGain) return;
    const now = this.ctx.currentTime;
    const dry = dryBusGain(this.wetMix);
    const wet = wetBusGain(this.wetMix);
    this.dryGain.gain.setTargetAtTime(dry, now, 0.03);
    this.wetGain.gain.setTargetAtTime(wet, now, 0.03);
  }

  setWetMix(val) {
    this.wetMix = Math.max(0, Math.min(1, Number(val)));
    this._applyMix();
  }

  setMasterVolume(val) {
    this.masterVolume = Math.max(0, Math.min(1.5, Number(val)));
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.masterVolume * OUTPUT_TRIM, now, 0.025);
    }
  }

  /**
   * Put a freshly traced impulse response into use. This happens every few metres while the
   * listener walks, so it must be inaudible as an event.
   *
   * The response goes into the bank that is not in use (one ConvolverNode buffer per animation
   * frame, so the audio thread never rebuilds several long FFT tables at once). Then the sound
   * going INTO the two banks is crossfaded, not what comes out of them: everything already
   * played keeps ringing through the response it was played into, to the end of its tail, and
   * only new sound takes the new one. (Crossfading the outputs, as this used to do, threw away
   * the tail of everything played before the change: a final chord dying away was cut short
   * the moment the listener took a step.) The old bank is emptied once its tail is over.
   *
   * There are only two banks. If the free one is still ringing when the next response arrives
   * (two changes within one reverberation time), its remaining tail is faded out first.
   */
  loadRaycastIR(raycastResult) {
    if (!raycastResult) return;

    if (raycastResult.zones || raycastResult.consolePos) {
      this.updateZonePositions(raycastResult.zones, raycastResult.consolePos);
    }

    if (!this.ready || !this.ctx) {
      this.pendingIR = raycastResult;
      return;
    }

    const { zoneFoaIRs, irSamples, sampleRate } = raycastResult;
    if (!Array.isArray(zoneFoaIRs) || zoneFoaIRs.length !== NUM_ZONES) {
      return;
    }

    // Energy-preserving blend across all 5 raycasted organ zones into 1 unified FOA IR pair
    // (1 / sqrt(5) ≈ 0.4472 preserves exact 0 dB unity steady-state stereo power!)
    const invSqrt5 = 1.0 / Math.sqrt(NUM_ZONES);
    const blendAll = (chIdx) => {
      const z0 = zoneFoaIRs[0][chIdx];
      const z1 = zoneFoaIRs[1][chIdx];
      const z2 = zoneFoaIRs[2][chIdx];
      const z3 = zoneFoaIRs[3][chIdx];
      const z4 = zoneFoaIRs[4][chIdx];
      const out = new Float32Array(irSamples);
      for (let i = 0; i < irSamples; i++) {
        out[i] = (z0[i] + z1[i] + z2[i] + z3[i] + z4[i]) * invSqrt5;
      }
      return out;
    };

    // A ConvolverNode only accepts a buffer at the context's own rate (NotSupportedError
    // otherwise). The first trace runs before the AudioContext exists and assumes 48 kHz, so
    // on an output device running at another rate (44.1 kHz, 96 kHz) it has to be converted.
    const ctxRate = this.ctx.sampleRate;
    const irRate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : ctxRate;
    const atCtxRate = (chIdx) => {
      const blended = blendAll(chIdx);
      return irRate === ctxRate ? blended : resampleImpulseResponse(blended, irRate, ctxRate);
    };
    const irChannels = [atCtxRate(0), atCtxRate(1), atCtxRate(2), atCtxRate(3)];
    const bufSamples = irChannels[0].length;

    const bufWX = this.ctx.createBuffer(2, bufSamples, ctxRate);
    bufWX.copyToChannel(irChannels[0], 0);
    bufWX.copyToChannel(irChannels[1], 1);

    const bufYZ = this.ctx.createBuffer(2, bufSamples, ctxRate);
    bufYZ.copyToChannel(irChannels[2], 0);
    bufYZ.copyToChannel(irChannels[3], 1);

    const buffers = [bufWX, bufYZ];
    const irSeconds = bufSamples / ctxRate;
    const seq = ++this._irLoadSeq;
    // This load refills the bank that is not in use. A cleanup still pending from the previous
    // change would overwrite the buffers assigned below with silence, and the reverb (most of
    // the level at the default mix) would be gone until the next trace.
    clearTimeout(this._fadeCleanupTimer);
    clearTimeout(this._bankMuteTimer);
    const nextBankIdx = 1 - this.activeBank;
    const curBank = this.banks[this.activeBank];
    const nextBank = this.banks[nextBankIdx];

    // Stagger assigning 1 ConvolverNode buffer per animation frame (~16ms apart)
    // so CoreAudio NEVER stalls rebuilding several long FFT partition tables at once!
    const scheduleStep = (fn) => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fn);
      else setTimeout(fn, 16);
    };

    const assignStep = (idx) => {
      if (seq !== this._irLoadSeq || !this.ctx) return; // Superseded by a newer response
      if (idx < buffers.length) {
        nextBank.convolvers[idx].buffer = buffers[idx];
        scheduleStep(() => assignStep(idx + 1));
        return;
      }

      // Both buffers are in. The bank has been fed nothing since, so opening its outputs is silent.
      const now = this.ctx.currentTime;
      for (const g of [nextBank.bankWX.gain, nextBank.bankYZ.gain]) {
        g.cancelScheduledValues(now);
        g.setValueAtTime(1.0, now);
      }
      nextBank.irSeconds = irSeconds;
      nextBank.ringsUntilMs = 0;

      // The direct sound changes with the reverberation it belongs to: its scale (a new
      // building), and which zones this trace found hidden from the listener.
      if (Number.isFinite(raycastResult.directGain) && raycastResult.directGain > 0) {
        this.directGain = raycastResult.directGain;
      }
      if (Array.isArray(raycastResult.directOcclusion) && raycastResult.directOcclusion.length === NUM_ZONES) {
        this.directOcclusion = raycastResult.directOcclusion.slice();
      }
      if (Array.isArray(raycastResult.directTrebleDb) && raycastResult.directTrebleDb.length === NUM_ZONES) {
        this.directTrebleDb = raycastResult.directTrebleDb.slice();
      }
      this._applyDirectLevels(false);

      const fadeInput = (gainParam, target) => {
        gainParam.cancelScheduledValues(now);
        gainParam.setValueAtTime(gainParam.value, now);
        gainParam.linearRampToValueAtTime(target, now + IR_SWAP_FADE_SEC);
      };
      fadeInput(curBank.inGain.gain, 0.0);
      fadeInput(nextBank.inGain.gain, 1.0);

      this.activeBank = nextBankIdx;

      // The old bank rings out, then gives its buffers up (also staggered 1 per frame).
      clearTimeout(this._fadeCleanupTimer);
      const silent2Ch = this._silent2Ch;
      if (curBank.irSeconds <= 0 || !silent2Ch) return;
      const ringMs = this._bankCleanupDelayMs(curBank.irSeconds);
      curBank.ringsUntilMs = performance.now() + ringMs;
      this._fadeCleanupTimer = setTimeout(() => {
        if (seq !== this._irLoadSeq || this.banks[this.activeBank] === curBank) return;
        curBank.irSeconds = 0;
        curBank.ringsUntilMs = 0;
        const clearIdx = (ci) => {
          // A newer load is filling this bank: leave it alone.
          if (seq !== this._irLoadSeq) return;
          if (this.banks[this.activeBank] === curBank || ci >= curBank.convolvers.length) return;
          curBank.convolvers[ci].buffer = silent2Ch;
          scheduleStep(() => clearIdx(ci + 1));
        };
        clearIdx(0);
      }, ringMs);
    };

    // From here on the bank being refilled takes in no new sound.
    const t0 = this.ctx.currentTime;
    nextBank.inGain.gain.cancelScheduledValues(t0);
    nextBank.inGain.gain.setValueAtTime(0.0, t0);

    if (nextBank.ringsUntilMs > performance.now()) {
      // Still sounding the tail of the response before last. Replacing a convolver's buffer
      // cuts its output dead, so fade that tail out first.
      for (const g of [nextBank.bankWX.gain, nextBank.bankYZ.gain]) {
        g.cancelScheduledValues(t0);
        g.setValueAtTime(g.value, t0);
        g.linearRampToValueAtTime(0.0, t0 + BANK_MUTE_SEC);
      }
      this._bankMuteTimer = setTimeout(() => assignStep(0), Math.round(BANK_MUTE_SEC * 1000) + 15);
    } else {
      assignStep(0);
    }
  }

  /** How long after a change of impulse response the old bank is emptied: when its tail is over. */
  _bankCleanupDelayMs(irSeconds) {
    return Math.round((IR_SWAP_FADE_SEC + irSeconds + 0.2) * 1000);
  }

  postWorklet(msg) {
    if (this.organNode) {
      // While a score event is being dispatched, everything it posts carries that event's time.
      if (this.scheduleAt !== null && this.scheduleAt !== undefined) msg.at = this.scheduleAt;
      this.organNode.port.postMessage(msg);
    }
  }

  /**
   * When a score event due at `performanceMs` (on the performance.now() clock) should sound, in
   * AudioContext seconds. It is SCORE_EVENT_DELAY_SEC later than its nominal moment: the page
   * posts the event when its timer fires, the worklet holds it until this time, and any timer
   * that fires up to that much late (a long frame, garbage collection, a busy machine) costs
   * nothing. Without this, every stall on the main thread was heard as a stumble in fast music.
   *
   * The two clocks are tied together by watching currentTime, which the main thread only sees
   * move in steps of one audio callback: it is never ahead of the truth, so the largest
   * difference seen is the right one. It is let slip by 1 ms for each second that passes, so
   * that it follows clock drift, and thrown away after a jump (the context was suspended).
   *
   * Times never go backwards from one call to the next. Events are asked for in score order,
   * and the worklet applies them in time order: two events at the same instant ("clear the
   * stops", then "draw these three"; a key released and struck again) must keep their order.
   * When the slip was per call, the second of such a pair was stamped 0.1 ms before the first
   * and the organ did them in reverse: stops cleared after they were drawn, restruck notes
   * silenced.
   */
  scoreEventTime(performanceMs) {
    if (!this.ctx) return null;
    const nowSec = performance.now() / 1000;
    const seen = this.ctx.currentTime - nowSec;
    if (this._clockOffset === undefined || seen > this._clockOffset || seen < this._clockOffset - 0.1) {
      this._clockOffset = seen;
    } else {
      this._clockOffset -= Math.min(1e-3, Math.max(0, nowSec - this._clockSeenSec) * 1e-3);
    }
    this._clockSeenSec = nowSec;
    let at = performanceMs / 1000 + this._clockOffset + SCORE_EVENT_DELAY_SEC;
    // A step back of more than a moment is a new clock (suspended context), not a reordering.
    if (this._lastEventAt !== undefined && at < this._lastEventAt && at > this._lastEventAt - 0.05) at = this._lastEventAt;
    this._lastEventAt = at;
    return at;
  }

  /** Counts that say whether playback is being disturbed, and by what (see App.audioHealth). */
  health() {
    const stats = this.ctx && this.ctx.playbackStats;
    return {
      ...(this.workletHealth || {}),
      // Audio the browser could not deliver in time (Chrome 131+): the output device ran dry
      underruns: stats ? stats.fallbackFramesEvents ?? stats.underrunEvents ?? null : null,
      underrunSeconds: stats ? stats.fallbackFramesDuration ?? stats.underrunDuration ?? null : null,
      state: this.ctx ? this.ctx.state : 'none',
      sampleRate: this.ctx ? this.ctx.sampleRate : null,
      baseLatencyMs: this.ctx ? Math.round((this.ctx.baseLatency || 0) * 1000) : null,
      outputLatencyMs: this.ctx ? Math.round((this.ctx.outputLatency || 0) * 1000) : null,
    };
  }

  noteOn(manual, midi) {
    this.postWorklet({ type: 'note_on', manual, midi });
  }

  noteOff(manual, midi) {
    this.postWorklet({ type: 'note_off', manual, midi });
  }

  allNotesOff() {
    this.postWorklet({ type: 'all_notes_off' });
  }

  setStop(stopId, enabled) {
    this.postWorklet({ type: 'set_stop', stopId, enabled });
  }

  setStops(stopIds) {
    this.postWorklet({ type: 'set_stops', stops: Array.from(stopIds) });
  }

  setCoupler(coupler, enabled) {
    this.postWorklet({ type: 'set_coupler', coupler, enabled });
  }

  setSwell(val) {
    this.postWorklet({ type: 'set_swell', value: val });
  }

  setTremulant(enabled) {
    this.postWorklet({ type: 'set_tremulant', enabled });
  }

  setWindSag(enabled) {
    this.postWorklet({ type: 'set_wind_sag', enabled });
  }

  triggerImpulseTest() {
    this.postWorklet({ type: 'impulse_test' });
  }
}
