/**
 * GRAND-ORGUE v2 — Fullscreen Immersive 3D Cathedral Pipe Organ Application
 *
 * Integrates:
 *   - Photorealistic Three.js Gothic Cathedral (CathedralSceneManager)
 *   - 195-Pipe Monumental West Gallery Organ & Animated Swell Shutters (Organ3D)
 *   - Interactive 3D Organ Console with Depressing Keys, Pedals & Drawknobs (Console3D)
 *   - Physically Accurate Spherical Wavefronts & Scrubbable Acoustic Explainer (WavefrontVisualizer)
 *   - 6-Channel Physical Waveguide / Reed Pipe Organ AudioWorklet + 5-Zone HRTF/FOA Audio Engine
 *   - Background Web Worker 5-Zone FOA 3D Acoustic Raycaster & Live Schroeder EDC Plotter
 *   - 360° Free-Look Mouse Camera, WASD/Arrow Cathedral Walk, QWERTY, Web MIDI & Demo Concert Player
 */

import * as THREE from 'three';
import { DEFAULT_CATHEDRAL_PARAMS, OCTAVE_BANDS } from './cathedral-geometry.js';
import { STOP_CATALOG, getZonePositions } from './pipe-layout.js';
import { OrganAudioEngine } from './audio-engine.js';
import { REGISTRATION_PRESETS } from './demo-scores.js';
import { ERAS, REPERTOIRE, loadScore } from './repertoire.js';
import { parseMidiFile } from './midi-parser.js';
import { CathedralSceneManager } from './scene/cathedral-scene.js';
import { Organ3D } from './scene/organ-3d.js';
import { Console3D, CONSOLE_BENCH_CAMERA } from './scene/console-3d.js';
import { WavefrontVisualizer, renderExplainerTimeline } from './scene/wavefront-explainer.js';
import { MediaControls } from './media-controls.js';

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const VIEW_NAMES = { console: 'the console', nave: 'the nave', pipes: 'the pipes', altar: 'the altar', chapel: 'the side chapel' };
const YOUR_FILES = 'Your files'; // programme group for MIDI files the visitor opens
const TOUR_SEEN_KEY = 'organ.tourSeen';
const NARROW_SCREEN = '(max-width: 860px)';
const PANEL_IDS = ['drawer-stops', 'drawer-acoustics', 'drawer-keys', 'explainer-deck', 'sheet-more'];
const TOUR_OPENING_PIECE = 'bach_toccata_bwv565';
const AUTOPLAY_KEY = 'organ.autoplay';   // '0' once the visitor has switched playing on off
const AUTOPLAY_GAP_MS = 3000;            // the last chord rings in the building before the next piece
const RESUME_KEY = 'organ.resume';       // { piece, t }: the piece and the second it had reached, for a reload
const RESUME_SAVE_EVERY_MS = 2000;
const PIECE_PARAM = 'piece';             // ?piece=<id>: the address always names the current piece
const TEST_ERA = 'Test signals';         // never played on to, and never played on from

// Frame pacing (see _frameDue): shortest time between drawn frames, in ms
const FRAME_MS_MOVING = 14;          // up to 60 a second, also on a 120 Hz screen
const FRAME_MS_STILL = 31;           // 30 a second once the view has been still for a moment
const FRAME_MS_ECONOMY = 31;         // while the audio guard is on
const FRAME_MS_ECONOMY_STILL = 48;   // 20 a second
const FRAME_STILL_AFTER_MS = 1200;
// Audio guard (see _checkAudioGuard)
const GUARD_EVERY_MS = 2000;
const GUARD_UNDERRUNS = 3;           // dropouts within one check that count as trouble
const GUARD_LOAD = 0.5;              // synth using more than this share of real time
const GUARD_HOLD_MS = 60000;
// The reverberation follows the listener (see _retraceIfListenerMoved)
const LISTENER_RETRACE_METRES = 1.5;     // how far from the last traced spot before tracing again
const LISTENER_RETRACE_GAP_RT60 = 0.55;  // wait this share of the reverberation time between traces,
const LISTENER_RETRACE_GAP_MIN_MS = 1500; // within these limits: the engine has two convolver banks,
const LISTENER_RETRACE_GAP_MAX_MS = 4000; // and a third response in a row ends the first one's tail
const RAYCAST_GIVE_UP_MS = 15000;        // a trace that has not answered by then is taken for lost

const BAND_COLORS = [
  '#e06c53', // 125 Hz
  '#e8984a', // 250 Hz
  '#e8c962', // 500 Hz
  '#7bc983', // 1000 Hz
  '#5bb5d8', // 2000 Hz
  '#9e89e8', // 4000 Hz
];

const QWERTY_MAP = {
  KeyA: 0,  // C
  KeyW: 1,  // C#
  KeyS: 2,  // D
  KeyE: 3,  // D#
  KeyD: 4,  // E
  KeyF: 5,  // F
  KeyT: 6,  // F#
  KeyG: 7,  // G
  KeyY: 8,  // G#
  KeyH: 9,  // A
  KeyU: 10, // A#
  KeyJ: 11, // B
  KeyK: 12, // C+1
  KeyO: 13, // C#+1
  KeyL: 14, // D+1
  KeyP: 15, // D#+1
  Semicolon: 16, // E+1
  Quote: 17,     // F+1
};

const STOP_BY_ID = new Map(STOP_CATALOG.map((s) => [s.id, s]));

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function midiToName(midi) {
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

/** Note name as it should be read aloud: "C sharp 3", not "C#3". */
function spokenNoteName(midi) {
  return `${NOTE_NAMES[((midi % 12) + 12) % 12].replace('#', ' sharp')} ${Math.floor(midi / 12) - 1}`;
}

/** Toggle state lives in aria-pressed; the stylesheet reads it from there. */
function setPressed(el, on) {
  if (el) el.setAttribute('aria-pressed', on ? 'true' : 'false');
}

/** Paint the filled part of a slider track (WebKit has no ::-moz-range-progress). */
function syncRangeFill(el) {
  if (!el) return;
  const min = parseFloat(el.min || '0');
  const max = parseFloat(el.max || '100');
  const frac = max > min ? (parseFloat(el.value) - min) / (max - min) : 0;
  el.style.setProperty('--fill', `${(clamp(frac, 0, 1) * 100).toFixed(1)}%`);
}

/** 83 -> "1:23" */
function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 83 -> "1 minute 23 seconds" */
function spokenDuration(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const parts = [];
  if (m) parts.push(`${m} minute${m === 1 ? '' : 's'}`);
  if (r || !m) parts.push(`${r} second${r === 1 ? '' : 's'}`);
  return parts.join(' ');
}

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Resolves after the browser has had a chance to paint. */
/**
 * Puts a line of text in an element that may be too narrow for it. When it does not fit, the
 * line travels slowly from right to left, pauses, and comes round again (as music players show
 * long titles); when it fits, it sits still. The measuring is redone whenever the element
 * changes width. People who ask for reduced motion get the cut-off line with an ellipsis.
 */
function setMarqueeText(el, text) {
  if (el._marqueeText === text) return;
  el._marqueeText = text;
  el.textContent = '';
  const track = document.createElement('span');
  track.className = 'marquee-track';
  const item = document.createElement('span');
  item.className = 'marquee-item';
  item.textContent = text;
  track.append(item);
  el.append(track);
  el.classList.add('marquee');

  const measure = () => {
    const style = getComputedStyle(el);
    const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const overflow = item.offsetWidth - room;
    const scrolling = overflow > 1 && !prefersReducedMotion();
    const copy = track.querySelector('.marquee-copy');
    if (scrolling && !copy) {
      const twin = item.cloneNode(true);
      twin.classList.add('marquee-copy');
      twin.setAttribute('aria-hidden', 'true');
      track.append(twin);
    } else if (!scrolling && copy) {
      copy.remove();
    }
    el.classList.toggle('is-scrolling', scrolling);
    if (scrolling) {
      const gap = 48; // px between the end of the line and its return (matches the CSS)
      const distance = item.offsetWidth + gap;
      el.style.setProperty('--marquee-distance', `${distance}px`);
      // 28 px a second, and a pause at the start that takes a fifth of each round
      el.style.setProperty('--marquee-time', `${(distance / 28 / 0.8).toFixed(1)}s`);
    }
  };
  if (!el._marqueeObserver && 'ResizeObserver' in window) {
    el._marqueeObserver = new ResizeObserver(() => el._marqueeMeasure?.());
    el._marqueeObserver.observe(el);
  }
  el._marqueeMeasure = measure;
  measure();
  document.fonts?.ready.then(() => { if (el._marqueeMeasure === measure) measure(); });
}

function nextPaint() {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

function wrapAngleDelta(delta) {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

class CathedralOrganApp {
  constructor() {
    this.canvas = document.getElementById('cathedral-webgl');
    this.edcCanvas = document.getElementById('edc-canvas');
    this.expTimelineCanvas = document.getElementById('exp-timeline-canvas');
    this.hoverTooltip = document.getElementById('hover-tooltip');

    // Architectural & Acoustic State
    this.cathedralParams = {
      ...DEFAULT_CATHEDRAL_PARAMS,
      listenerX: 0,
      listenerY: CONSOLE_BENCH_CAMERA?.pos?.[1] ?? 8.95,
      listenerZ: CONSOLE_BENCH_CAMERA?.pos?.[2] ?? 5.95,
      // What has been brought in from the Acoustics panel (FURNISHINGS in cathedral-geometry.js)
      furnish: {},
    };
    this.numRays = 3000;
    this.showRaysOverlay = false;

    // Organ Registration State
    this.activeStops = new Set(REGISTRATION_PRESETS.fonds.stops);
    this.couplers = { ...REGISTRATION_PRESETS.fonds.couplers };
    this.tremulant = false;
    this.windSag = true;
    this.swellValue = 0.72;

    // Input State
    this.qwertyManual = 'great';
    this.qwertyBaseMidi = 48; // C3
    this.pedalLatch = false;
    this.latchedPedals = new Set();
    this.keyEls = new Map();
    this.stopButtons = new Map();
    this.activeNotesCount = new Map();
    this.qwertyHeld = new Map();
    this.walkKeysHeld = new Set();
    this.lookKeysHeld = new Set();

    // Audio Engine
    this.audio = new OrganAudioEngine();
    this.audio.onTelemetry = (t) => this._updateTelemetry(t);
    this.latestZoneLevels = [0, 0, 0, 0, 0];
    this.latestTelemetry = {
      activePipes: 0,
      windPressure: 1.0,
      airDemand: 0,
      zoneLevels: [0, 0, 0, 0, 0],
      levelL: 0,
      levelR: 0,
    };

    // Player and programme state
    this.repertoire = [...REPERTOIRE];
    this.currentPieceId = this.repertoire[0]?.id ?? null;
    this.demoScore = null;
    this.demoPlaying = false;
    this.demoPaused = false;
    this.demoLoading = false;
    this.demoIndex = 0;
    this.demoPosSec = 0;
    this.demoStartMs = 0;
    this.demoTimers = [];
    this._playToken = 0;
    this._resume = null;          // { id, t }: what a reload or a link asked for, until it is cued
    this._lastResumeSaveMs = 0;
    this._importCount = 0;
    this._seekDragging = false;
    this._lastProgressMs = 0;
    // When a piece ends the next one follows, unless the visitor has turned that off.
    this.autoplay = true;
    try {
      this.autoplay = localStorage.getItem(AUTOPLAY_KEY) !== '0';
    } catch {
      // storage refused (private browsing): playing on stays the default
    }
    this._advanceTimer = null;
    // Lock screen, media keys and headphone buttons: each does what its button on screen does.
    this.mediaControls = new MediaControls({
      onPlay: () => { if (!this._isSounding()) this.togglePlay(); },
      onPause: () => { if (this._isSounding()) this.togglePlay(); },
      onNext: () => this._stepPiece(1),
      onPrevious: () => this._stepPiece(-1),
      onSeek: (sec) => this.seekDemo(sec),
    });

    // Panels, opening screen and tour
    this._openPanels = [];
    this.openingActive = true;
    this.tourStep = -1;
    this._toastTimer = null;
  }

  /**
   * Build the scene in stages, yielding to the browser between them so the opening screen can
   * report progress. `onStage(fraction, text)` is called before each stage.
   */
  async boot(onStage = () => {}) {
    onStage(0.18, 'Building the cathedral…');
    await nextPaint();
    this.sceneManager = new CathedralSceneManager(this.canvas, this.cathedralParams);
    this.camera = this.sceneManager.camera;
    this.camera.rotation.order = 'YXZ';

    onStage(0.45, 'Building the organ…');
    await nextPaint();
    const sharedTextures = this.sceneManager.textures || null;
    const organParent = this.sceneManager.organAnchorGroup || this.sceneManager.scene;
    this.organ3d = new Organ3D(organParent, {
      cathedralParams: this.cathedralParams,
      textures: sharedTextures,
    });

    onStage(0.68, 'Building the console…');
    await nextPaint();
    this.console3d = new Console3D(organParent, {
      textures: sharedTextures,
      loftY: this.cathedralParams.loftY,
      stopCatalog: STOP_CATALOG,
    });
    this.wavefront = new WavefrontVisualizer(this.cathedralParams);
    this.sceneManager.scene.add(this.wavefront.group);

    // Sync initial 3D console stops & swell
    this.console3d.setStops(this.activeStops);
    this.organ3d.setSwell(this.swellValue);
    this.console3d.setSwell(this.swellValue);

    // Camera Controller State (360° Free-Look + WASD Walk + Smooth Viewpoint Glide)
    this.currentView = 'console';
    this.camPos = new THREE.Vector3();
    this.camTargetPos = new THREE.Vector3();
    this.camYaw = 0;
    this.camTargetYaw = 0;
    this.camPitch = 0;
    this.camTargetPitch = 0;
    this.isPointerDragging = false;
    this.dragPointerId = null;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.pressed3DKey = null;

    // Raycasting helpers for 3D Console picking & audio listener vectors
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this._fwdVec = new THREE.Vector3();
    this._upVec = new THREE.Vector3();
    this._walkFwd = new THREE.Vector3();
    this._walkRight = new THREE.Vector3();
    this._lastHoverCheckMs = 0;
    this._lastPoseDomMs = 0;

    // Position camera immediately at Organist Console POV
    this._setCameraView('console', true);
    this._syncListenerParams();
    this.lastRaycastListenerPos = this.camPos.clone();

    // Interactive Acoustic Explainer State
    this.explainerActive = false;
    this.explainerPlaying = false;
    this.explainerTimeSec = 0;
    this.explainerMaxSec = 0.85;
    this.explainerSpeed = 0.02;
    this.explainerSourceFilter = 'all';
    this.explainerCutaway = true;
    this._expMilestonesRenderedKey = '';
    this._timelineLayout = null;

    // Raycaster Web Worker (cache-busted for v2 5-zone FOA protocol)
    this.worker = new Worker('./src/raycaster-worker.js?v=3', { type: 'module' });
    this.raycastJobId = 0;
    this.raycastDebounce = null;
    this._raycastTimerPending = false;  // a trace is scheduled and has not been sent yet
    this._raycastsOutstanding = 0;      // traces sent to the worker and not yet answered
    this._lastRaycastPostMs = 0;
    this.latestRaycastResult = null;
    this.worker.onmessage = (e) => this._onWorkerMessage(e.data);

    // Build the interface and bind events
    this._buildStopUI();
    this._buildKeyboard('kbd-great', 'great', 36, 84, false);
    this._buildKeyboard('kbd-swell', 'swell', 36, 84, false);
    this._buildKeyboard('kbd-pedal', 'pedal', 24, 55, true);
    this._bindHUDControls();
    this._bindPlayerControls();
    this._bindDialogs();
    this._bindOpeningAndTour();
    this._bindExplainerControls();
    this._bindCanvasInteraction();
    this._bindKeyboardEvents();
    this._bindMidiFileDrop();
    this._initMIDI();
    this._initPlayer();
    document.querySelectorAll('input[type="range"]').forEach(syncRangeFill);
    document.addEventListener('input', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'range') syncRangeFill(e.target);
    });

    window.addEventListener('resize', () => {
      this.sceneManager.resize();
      if (this.latestRaycastResult) {
        this._renderEDCGraph(this.latestRaycastResult.edcGraph, this.latestRaycastResult.irDuration);
        if (this.explainerActive) this._updateExplainerVisuals();
      }
    });

    // Synchronously unlock Web Audio inside ANY first user gesture (crucial for macOS Safari!)
    const unlockOnGesture = () => {
      if (this.audio.ready && this.audio.ctx?.state === 'running') return;
      this.audio.unlockSync();
      if (!this.audio.ready && !this.audio.initializing) {
        this._ensureAudio().catch(() => {});
      }
    };
    // touchend and click are listed because iOS does not count pointerdown as a gesture
    // that may start audio.
    for (const type of ['pointerdown', 'keydown', 'touchend', 'click']) {
      window.addEventListener(type, unlockOnGesture, { capture: true, passive: true });
    }

    // Trigger initial 5-zone FOA cathedral raycast immediately
    this._scheduleRaycast(0);

    // The first frames compile the shaders and bake the static lighting, whose bounces arrive
    // over about forty frames. All of that happens in the dark: the dimmer stays at zero until
    // the lighting has settled and the render resolution has been chosen, so nothing in the
    // scene changes once it is in view.
    onStage(0.88, 'Lighting the nave…');
    await nextPaint();
    const lighting = this.sceneManager.lighting;
    lighting?.setLightLevel?.(0);
    this._lastFrameTime = performance.now();
    this._loop = this._loop.bind(this);
    this._loop(performance.now());
    setInterval(() => this._checkAudioGuard(), GUARD_EVERY_MS);
    for (let frame = 0; frame < 400 && lighting && lighting.settled === false; frame++) {
      await this._measureFrameMs(1);
    }
    // Lower the resolution only if that really makes frames faster. When the machine is slow
    // for another reason (other programs, a cold start) fewer pixels do not help, and the
    // step is undone so the picture stays sharp.
    let typicalMs = await this._measureFrameMs(24);
    for (let step = 0; step < 2; step++) {
      if (!lighting?.stepResolutionDownIfSlow?.(typicalMs)) break;
      const afterMs = await this._measureFrameMs(24);
      if (afterMs > typicalMs * 0.92) {
        lighting.undoResolutionStep();
        break;
      }
      typicalMs = afterMs;
    }
    this._typicalFrameMs = typicalMs;
    onStage(1, '');
  }

  /** Typical (median) time per frame over the next `frames` animation frames. */
  _measureFrameMs(frames) {
    return new Promise((resolve) => {
      const deltas = [];
      let last = -1;
      const tick = (now) => {
        if (last >= 0) deltas.push(now - last);
        last = now;
        if (deltas.length < frames) {
          requestAnimationFrame(tick);
          return;
        }
        deltas.sort((a, b) => a - b);
        resolve(deltas[deltas.length >> 1]);
      };
      requestAnimationFrame(tick);
    });
  }

  /** Bring the building's lights up from black over `seconds` (0 = at once). */
  fadeLightsUp(seconds) {
    if (this._lightsUp) return;
    this._lightsUp = true;
    if (seconds <= 0) {
      this._lightFade = null;
      this.sceneManager.lighting?.setLightLevel?.(1);
    } else {
      this._lightFade = { elapsed: 0, duration: seconds, started: false, quietFrames: 0, waitedMs: 0, lastMs: 0 };
    }
  }

  _stepLightFade() {
    const fade = this._lightFade;
    if (!fade) return;
    const now = performance.now();
    const frameMs = fade.lastMs ? now - fade.lastMs : 16;
    fade.lastMs = now;
    // Start only once frames are arriving evenly (start-up work can still be finishing), and
    // never advance by more than one ordinary frame: a late frame then pauses the fade for
    // a moment instead of making the light jump.
    const lateMs = Math.max(34, (this._typicalFrameMs || 16) * 1.6);
    if (!fade.started) {
      fade.waitedMs += frameMs;
      fade.quietFrames = frameMs < lateMs ? fade.quietFrames + 1 : 0;
      if (fade.quietFrames < 4 && fade.waitedMs < 900) return;
      fade.started = true;
    }
    fade.elapsed += Math.min(frameMs, lateMs) / 1000;
    const x = clamp(fade.elapsed / fade.duration, 0, 1);
    const eased = x * x * (3 - 2 * x);
    // Squared so the first glimmer is faint, the way a dark-adapted eye sees a dimmer come up.
    this.sceneManager.lighting?.setLightLevel?.(eased * eased);
    if (x >= 1) this._lightFade = null;
  }

  // =========================================================================
  // AUDIO ENGINE LAZY UNLOCK
  // =========================================================================
  async _ensureAudio() {
    this.audio.unlockSync();
    if (!this.audio.ready) {
      const hadPendingIR = Boolean(this.audio.pendingIR);
      await this.audio.init();
      this.audio.setStops(this.activeStops);
      for (const [k, v] of Object.entries(this.couplers)) {
        this.audio.setCoupler(k, v);
      }
      this.audio.setSwell(this.swellValue);
      this.audio.setTremulant(this.tremulant);
      this.audio.setWindSag(this.windSag);

      const wetVal = parseFloat(document.getElementById('p-wet')?.value ?? '0.62');
      const volVal = parseFloat(document.getElementById('master-vol')?.value ?? '0.88');
      this.audio.setWetMix(wetVal);
      this.audio.setMasterVolume(volVal);

      this._pushListenerPoseToAudio();

      if (this.latestRaycastResult) {
        if (!hadPendingIR) {
          this.audio.loadRaycastIR(this.latestRaycastResult);
        }
        if (this.latestRaycastResult.sampleRate !== this.audio.getSampleRate()) {
          this._scheduleRaycast(40);
        }
      }
    } else if (this.audio.ctx && this.audio.ctx.state === 'suspended') {
      await this.audio.ctx.resume().catch(() => {});
    }
  }

  // =========================================================================
  // CAMERA VIEWPOINTS, 360° FREE-LOOK & WASD WALK
  // =========================================================================
  _getViewPresetPose(viewName) {
    const L = this.cathedralParams.length || 62;
    const benchPos = CONSOLE_BENCH_CAMERA?.pos || [0, 8.95, 5.95];
    const benchLook = CONSOLE_BENCH_CAMERA?.lookAt || [0, 8.38, 4.95];

    switch (viewName) {
      case 'console':
        return {
          pos: [benchPos[0], benchPos[1] + 0.14, benchPos[2] + 0.26],
          lookAt: [benchLook[0], benchLook[1] + 0.14, benchLook[2] - 0.18],
        };
      case 'nave':
        return { pos: [0, 1.75, Math.min(28, L * 0.48)], lookAt: [0, 9.6, 3.8] };
      case 'pipes':
        return { pos: [4.5, 11.2, 11.5], lookAt: [0, 10.8, 4.2] };
      case 'altar':
        return { pos: [0, 3.2, Math.max(20, L - 10)], lookAt: [0, 9.2, 4.2] };
      case 'chapel': {
        // Deep in the north transept arm, out of sight of the organ, looking back to the crossing
        const halfW = (this.cathedralParams.width || 18) * 0.5;
        const reach = Math.min(halfW * 1.85, halfW + 11);
        return { pos: [-(halfW + (reach - halfW) * 0.62), 1.75, L * 0.705], lookAt: [0, 6.5, L * 0.5] };
      }
      case 'explainer':
        return { pos: [4.8, 10.4, Math.min(34, L * 0.55)], lookAt: [-0.8, 8.6, Math.min(11, L * 0.18)] };
      default:
        return { pos: [...benchPos], lookAt: [...benchLook] };
    }
  }

  _setCameraView(viewName, immediate = false) {
    this.currentView = viewName;
    const { pos, lookAt } = this._getViewPresetPose(viewName);

    const dx = lookAt[0] - pos[0];
    const dy = lookAt[1] - pos[1];
    const dz = lookAt[2] - pos[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const pitch = Math.asin(clamp(dy / len, -0.98, 0.98));
    const yaw = Math.atan2(-dx / len, -dz / len);

    this.camTargetPos.set(pos[0], pos[1], pos[2]);
    // People who ask for reduced motion get a cut instead of a glide through the building.
    if (immediate || prefersReducedMotion()) {
      this.camPos.copy(this.camTargetPos);
      this.camYaw = yaw;
      this.camTargetYaw = yaw;
      this.camPitch = pitch;
      this.camTargetPitch = pitch;
      this._applyCameraTransform();
    } else {
      // Glide via shortest yaw angle
      this.camTargetYaw = this.camYaw + wrapAngleDelta(yaw - this.camYaw);
      this.camTargetPitch = pitch;
    }

    document.querySelectorAll('.cam-btn').forEach((btn) => {
      setPressed(btn, btn.dataset.view === viewName);
    });
    if (!immediate && VIEW_NAMES[viewName]) this._announce(`Now at ${VIEW_NAMES[viewName]}.`);

    // Re-raycast acoustics for the new viewpoint position
    if (!immediate) {
      this._syncListenerPosAndMaybeRaycast(true);
    }
  }

  _applyCameraTransform() {
    this.camera.position.copy(this.camPos);
    this.camera.rotation.set(this.camPitch, this.camYaw, 0, 'YXZ');
  }

  /**
   * Keeps the viewpoint inside the plan of the building: the nave and its aisles from end to
   * end, and the two transept arms level with the crossing. Pushed against a wall, the walker
   * slides along it. (The acoustic model allows the same places: `inArm` in
   * cathedral-geometry.js.)
   */
  _clampCameraPosition(vec) {
    const halfW = (this.cathedralParams.width || 18) * 0.5;
    const length = this.cathedralParams.length || 62;
    const maxY = (this.cathedralParams.vaultHeight || 24) - 2.2;
    vec.y = clamp(vec.y, 1.45, maxY);
    vec.z = clamp(vec.z, 2.2, length - 2.2);

    const mainHalf = halfW - 1.1;
    const beyond = Math.abs(vec.x) - mainHalf;
    if (beyond <= 0) return;
    const armHalf = Math.min(halfW * 1.85, halfW + 11) - 1.3;
    const armZ0 = length * 0.58 + 1.6;
    const armZ1 = length * 0.78 - 1.6;
    const outside = vec.z < armZ0 ? armZ0 - vec.z : vec.z > armZ1 ? vec.z - armZ1 : 0;
    if (outside < beyond) {
      // In an arm, or nearer to one than to the aisle
      vec.z = clamp(vec.z, armZ0, armZ1);
      vec.x = clamp(vec.x, -armHalf, armHalf);
    } else {
      vec.x = clamp(vec.x, -mainHalf, mainHalf);
    }
  }

  _pushListenerPoseToAudio() {
    this.camera.getWorldDirection(this._fwdVec);
    this._upVec.set(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    const pos = [this.camPos.x, this.camPos.y, this.camPos.z];
    this.audio.setListenerPose(
      pos,
      [this._fwdVec.x, this._fwdVec.y, this._fwdVec.z],
      [this._upVec.x, this._upVec.y, this._upVec.z]
    );
    this.wavefront.setListenerPosition?.(pos);
  }

  _syncListenerParams() {
    this.cathedralParams.listenerX = Number(this.camTargetPos.x.toFixed(2));
    this.cathedralParams.listenerY = Number(this.camTargetPos.y.toFixed(2));
    this.cathedralParams.listenerZ = Number(this.camTargetPos.z.toFixed(2));
  }

  /**
   * The listener is going somewhere else. The direct sound follows the camera every frame
   * (panners and head rotation, _pushListenerPoseToAudio). The reverberation is a trace from
   * one spot: `force` (a jump to a viewpoint) traces it again from the destination now, and a
   * walk is picked up by _retraceIfListenerMoved, which the frame loop calls.
   */
  _syncListenerPosAndMaybeRaycast(force = false) {
    this._syncListenerParams();
    if (force) this._scheduleRaycast(280);
  }

  /**
   * Trace the reverberation again when the listener is no longer where it was last traced
   * from. Called every frame; it starts at most one trace at a time, and waits between them
   * (see LISTENER_RETRACE_GAP_*), so a walk down the nave is followed in a few steps and the
   * last one lands where the walk ends. Until 2026-12-09 this only happened while Sound paths
   * was open: everywhere else the building kept the reverberation of the organ bench, which
   * is most of what is heard, and walking changed next to nothing.
   */
  _retraceIfListenerMoved() {
    if (this._raycastTimerPending) return;
    const now = performance.now();
    const sinceLast = now - this._lastRaycastPostMs;
    if (this._raycastsOutstanding > 0 && sinceLast < RAYCAST_GIVE_UP_MS) return;
    if (this.camTargetPos.distanceTo(this.lastRaycastListenerPos) < LISTENER_RETRACE_METRES) return;
    const rt60 = this.latestRaycastResult?.metrics?.rt60 || 3.5;
    const gapMs = clamp(rt60 * 1000 * LISTENER_RETRACE_GAP_RT60, LISTENER_RETRACE_GAP_MIN_MS, LISTENER_RETRACE_GAP_MAX_MS);
    if (sinceLast < gapMs) return;
    this._syncListenerParams();
    this._scheduleRaycast(0);
  }

  // =========================================================================
  // 3D CANVAS INTERACTION (CLICK 3D KEYS/STOPS OR DRAG 360° FREE-LOOK)
  // =========================================================================
  _updatePointerRay(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
  }

  _bindCanvasInteraction() {
    const el = this.canvas;
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointerdown', async (e) => {
      this._updatePointerRay(e.clientX, e.clientY);

      // Left-click: first test 3D Organ Console interactive keys, pedals & stop drawknobs!
      if (e.button === 0) {
        const hit = this.console3d.pickInteractive(this.raycaster);
        if (hit) {
          e.preventDefault();
          await this._ensureAudio();
          if (hit.type === 'key') {
            if (hit.manual === 'pedal' && this.pedalLatch) {
              if (this.latchedPedals.has(hit.midi)) {
                this.latchedPedals.delete(hit.midi);
                this.noteOff('pedal', hit.midi);
              } else {
                this.latchedPedals.add(hit.midi);
                this.noteOn('pedal', hit.midi);
              }
            } else {
              this.pressed3DKey = { manual: hit.manual, midi: hit.midi, pointerId: e.pointerId };
              this.noteOn(hit.manual, hit.midi);
              try { el.setPointerCapture(e.pointerId); } catch {}
            }
            return;
          }
          if (hit.type === 'stop' && hit.stopId) {
            this._toggleStop(hit.stopId);
            this._updateHoverTooltip(hit, e.clientX, e.clientY);
            return;
          }
        }
      }

      // Otherwise: begin smooth 360° free-look drag!
      this.isPointerDragging = true;
      this.dragPointerId = e.pointerId;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      el.classList.add('is-dragging');
      this.console3d.setHoverTarget?.(null);
      this._hideHoverTooltip();
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      // Smooth 360° camera look-around
      if (this.isPointerDragging && e.pointerId === this.dragPointerId) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;

        // A finger takes hold of the scene: drag right and the building slides right (the view
        // turns left). A mouse steers the view instead: drag right and you look right.
        const direction = e.pointerType === 'mouse' ? -1 : 1;
        const sens = 0.0042 * direction;
        this.camTargetYaw += dx * sens;
        this.camTargetPitch = clamp(this.camTargetPitch + dy * sens, -1.42, 1.42);
        return;
      }

      // Glissando across 3D keys if holding left button down on a 3D manual
      if (this.pressed3DKey && e.pointerId === this.pressed3DKey.pointerId) {
        this._updatePointerRay(e.clientX, e.clientY);
        const hit = this.console3d.pickInteractive(this.raycaster);
        if (hit && hit.type === 'key' && hit.manual === this.pressed3DKey.manual && hit.midi !== this.pressed3DKey.midi) {
          this.noteOff(this.pressed3DKey.manual, this.pressed3DKey.midi);
          this.pressed3DKey.midi = hit.midi;
          this.noteOn(hit.manual, hit.midi);
          this._updateHoverTooltip(hit, e.clientX, e.clientY);
        }
        return;
      }

      // Idle hover feedback for 3D keys & drawknobs (throttled ~30 Hz)
      const now = performance.now();
      if (now - this._lastHoverCheckMs < 32) return;
      this._lastHoverCheckMs = now;

      this._updatePointerRay(e.clientX, e.clientY);
      const hit = this.console3d.pickInteractive(this.raycaster);
      this.console3d.setHoverTarget?.(hit);
      if (hit) {
        el.classList.add('is-hovering-interactive');
        this._updateHoverTooltip(hit, e.clientX, e.clientY);
      } else {
        el.classList.remove('is-hovering-interactive');
        this._hideHoverTooltip();
      }
    });

    const endPointer = (e) => {
      if (this.isPointerDragging && e.pointerId === this.dragPointerId) {
        this.isPointerDragging = false;
        this.dragPointerId = null;
        el.classList.remove('is-dragging');
      }
      if (this.pressed3DKey && e.pointerId === this.pressed3DKey.pointerId) {
        this.noteOff(this.pressed3DKey.manual, this.pressed3DKey.midi);
        this.pressed3DKey = null;
      }
    };

    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('pointerleave', () => {
      this.console3d.setHoverTarget?.(null);
      this._hideHoverTooltip();
    });

    // Gentle scroll dolly along camera forward vector
    const walk = (metres) => {
      this.camera.getWorldDirection(this._fwdVec);
      this.camTargetPos.addScaledVector(this._fwdVec, metres);
      this._clampCameraPosition(this.camTargetPos);
      this._syncListenerPosAndMaybeRaycast(false);
    };
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      walk(-e.deltaY * 0.008);
    }, { passive: false });

    // Touch: two fingers moving apart walk forwards, together walk back.
    const touches = new Map();
    let pinchSpan = 0;
    const span = () => {
      const [a, b] = [...touches.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        pinchSpan = span();
        this.isPointerDragging = false;
        el.classList.remove('is-dragging');
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size !== 2) return;
      const now = span();
      walk((now - pinchSpan) * 0.06);
      pinchSpan = now;
    });
    const dropTouch = (e) => touches.delete(e.pointerId);
    el.addEventListener('pointerup', dropTouch);
    el.addEventListener('pointercancel', dropTouch);
  }

  _updateHoverTooltip(hit, x, y) {
    if (!this.hoverTooltip) return;
    let label = '';
    if (hit.type === 'key') {
      const divName = hit.manual === 'great' ? 'Great' : hit.manual === 'swell' ? 'Swell' : 'Pedal';
      label = `${divName} · ${midiToName(hit.midi)}`;
    } else if (hit.type === 'stop') {
      const spec = STOP_BY_ID.get(hit.stopId);
      const engaged = this.activeStops.has(hit.stopId);
      label = `${spec ? spec.name : hit.stopId} · ${engaged ? 'ON' : 'OFF'}`;
    }
    if (!label) return;
    this.hoverTooltip.textContent = label;
    this.hoverTooltip.style.left = `${x}px`;
    this.hoverTooltip.style.top = `${y}px`;
    this.hoverTooltip.classList.add('visible');
  }

  _hideHoverTooltip() {
    this.hoverTooltip?.classList.remove('visible');
  }

  // =========================================================================
  // MAIN 60 FPS RENDER & SIMULATION LOOP
  // =========================================================================
  _loop(now) {
    requestAnimationFrame(this._loop);
    if (!this._frameDue(now)) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastFrameTime) * 0.001));
    this._lastFrameTime = now;

    // 1. Process WASD / Arrow smooth cathedral walking
    this._stepWalkMovement(dt);

    // 2. Smoothly damp camera position, yaw & pitch
    const posLerp = 1 - Math.exp(-7.5 * dt);
    const rotLerp = 1 - Math.exp(-12.0 * dt);
    this.camPos.lerp(this.camTargetPos, posLerp);
    this.camYaw += (this.camTargetYaw - this.camYaw) * rotLerp;
    this.camPitch += (this.camTargetPitch - this.camPitch) * rotLerp;
    this._applyCameraTransform();

    // 3. Push live 3D head pose to 5-Zone HRTF + FOA Audio Engine every frame!
    this._pushListenerPoseToAudio();
    this._retraceIfListenerMoved();

    // Update Acoustics Lab listener coordinate readout ~10 Hz
    if (now - this._lastPoseDomMs > 100) {
      this._lastPoseDomMs = now;
      const readout = document.getElementById('listener-pos-readout');
      if (readout) {
        const yawDeg = Math.round((((-this.camYaw * 180) / Math.PI) % 360 + 360) % 360);
        readout.textContent = `${this.camPos.x.toFixed(1)}, ${this.camPos.y.toFixed(1)}, ${this.camPos.z.toFixed(1)} m · ${yawDeg}°`;
      }
    }

    this._updatePlayerProgress(now);
    this._stepLightFade();

    // 4. Advance Interactive Acoustic Explainer Timeline if playing
    if (this.explainerActive && this.explainerPlaying) {
      this.explainerTimeSec += dt * this.explainerSpeed;
      if (this.explainerTimeSec > this.explainerMaxSec) {
        this.explainerTimeSec = 0;
      }
      this._updateExplainerVisuals();
    }

    // 5. Update 3D subsystems
    this.organ3d.update(dt);
    this.console3d.update(dt);
    this.wavefront.update(dt, this.latestTelemetry);
    this.sceneManager.update(dt);

    // 6. Render frame
    this.sceneManager.render();
  }

  /**
   * Frame pacing: the sound matters more than the picture, and every frame drawn is work and
   * heat taken from it. While the view is moving, frames are drawn at up to 60 a second; once
   * it has been still for a moment, at 30 (dust, candles and keys still move, just less often);
   * and in economy (the audio guard, below) at 30 and 20.
   */
  _frameDue(now) {
    const lighting = this.sceneManager.lighting;
    // Start-up measures frame times and fades the lights up: leave those alone.
    if (!this._lightsUp || this._lightFade) {
      if (lighting) lighting.paced = false;
      return true;
    }
    const moving =
      this.walkKeysHeld.size > 0 ||
      this.lookKeysHeld.size > 0 ||
      (this.explainerActive && this.explainerPlaying) ||
      this.camPos.distanceToSquared(this.camTargetPos) > 1e-6 ||
      Math.abs(this.camTargetYaw - this.camYaw) > 1e-4 ||
      Math.abs(this.camTargetPitch - this.camPitch) > 1e-4;
    if (moving) this._lastMovedMs = now;
    const active = now - (this._lastMovedMs || 0) < FRAME_STILL_AFTER_MS;
    const interval = this._economy
      ? (active ? FRAME_MS_ECONOMY : FRAME_MS_ECONOMY_STILL)
      : (active ? FRAME_MS_MOVING : FRAME_MS_STILL);
    if (lighting) lighting.paced = interval > FRAME_MS_MOVING;
    // 2 ms of slack: animation frames arrive a little early as often as a little late
    return now - this._lastFrameTime >= interval - 2;
  }

  /**
   * Audio guard, every two seconds. If the browser reports dropouts or the synth reports that
   * it is short of time, the picture gives way: lowest resolution and a lower frame rate for
   * at least a minute, until a full minute passes without trouble. (The synth sheds pipes by
   * itself; see the load guard in organ-worklet.js.)
   */
  _checkAudioGuard() {
    if (!this.audio.ready || document.hidden) return;
    const health = this.audio.health();
    const underruns = health.underruns || 0;
    const newUnderruns = underruns - (this._guardUnderruns ?? underruns);
    this._guardUnderruns = underruns;
    const now = performance.now();
    const trouble = newUnderruns >= GUARD_UNDERRUNS || (health.load || 0) > GUARD_LOAD;
    if (trouble) {
      this._economyUntil = now + GUARD_HOLD_MS;
      if (!this._economy) {
        this._economy = true;
        this.sceneManager.lighting?.setEconomy?.(true);
        this.economyCount = (this.economyCount || 0) + 1;
        if (!this._economyAnnounced) {
          this._economyAnnounced = true;
          this._announce('The picture has been simplified to keep the sound steady.');
        }
      }
    } else if (this._economy && now > this._economyUntil) {
      this._economy = false;
      this.sceneManager.lighting?.setEconomy?.(false);
    }
  }

  _stepWalkMovement(dt) {
    // Shift + arrows: turn and look, for people who cannot drag.
    if (this.lookKeysHeld.size > 0) {
      const turn = (this.lookKeysHeld.has('ArrowLeft') ? 1 : 0) - (this.lookKeysHeld.has('ArrowRight') ? 1 : 0);
      const tilt = (this.lookKeysHeld.has('ArrowUp') ? 1 : 0) - (this.lookKeysHeld.has('ArrowDown') ? 1 : 0);
      this.camTargetYaw += turn * 1.5 * dt;
      this.camTargetPitch = clamp(this.camTargetPitch + tilt * 1.0 * dt, -1.42, 1.42);
    }
    if (this.walkKeysHeld.size === 0) return;

    let fwdInput = 0;
    let rightInput = 0;
    let vertInput = 0;

    if (this.walkKeysHeld.has('ArrowUp') || this.walkKeysHeld.has('KeyW')) fwdInput += 1;
    if (this.walkKeysHeld.has('ArrowDown') || this.walkKeysHeld.has('KeyS')) fwdInput -= 1;
    if (this.walkKeysHeld.has('ArrowRight') || this.walkKeysHeld.has('KeyD')) rightInput += 1;
    if (this.walkKeysHeld.has('ArrowLeft') || this.walkKeysHeld.has('KeyA')) rightInput -= 1;
    if (this.walkKeysHeld.has('KeyQ')) vertInput -= 1;
    if (this.walkKeysHeld.has('KeyE')) vertInput += 1;

    if (fwdInput === 0 && rightInput === 0 && vertInput === 0) return;

    const speed = 7.5; // m/s smooth walk through the 62m nave
    this.camera.getWorldDirection(this._walkFwd);
    // Keep horizontal walk level when on the nave floor; allow 3D fly-walk in elevated views
    if (this.currentView === 'nave' || this.currentView === 'altar' || this.currentView === 'chapel') {
      this._walkFwd.y = 0;
    }
    if (this._walkFwd.lengthSq() > 1e-6) this._walkFwd.normalize();
    this._walkRight.crossVectors(this._walkFwd, THREE.Object3D.DEFAULT_UP).normalize();

    this.camTargetPos.addScaledVector(this._walkFwd, fwdInput * speed * dt);
    this.camTargetPos.addScaledVector(this._walkRight, rightInput * speed * dt);
    if (vertInput !== 0) {
      this.camTargetPos.y += vertInput * 4.5 * dt;
    }

    this._clampCameraPosition(this.camTargetPos);
    this._syncListenerPosAndMaybeRaycast(false);
  }

  // =========================================================================
  // ORGAN STOPS, PRESETS, SWELL & 2-WAY 3D CONSOLE SYNC
  // =========================================================================
  _buildStopUI() {
    const containers = {
      great: document.querySelector('#stops-great .stop-list'),
      swell: document.querySelector('#stops-swell .stop-list'),
      pedal: document.querySelector('#stops-pedal .stop-list'),
    };
    this.stopButtons.clear();

    for (const s of STOP_CATALOG) {
      const container = containers[s.division];
      if (!container) continue;
      // "Montre 16'" -> name "Montre", engraved on the knob face "16"; "Plein-Jeu IV" -> "IV".
      const pitchMatch = /^(.*?)\s+(\d+'|[IVX]+)$/.exec(s.name);
      const stopName = pitchMatch ? pitchMatch[1] : s.name;
      const pitch = pitchMatch ? pitchMatch[2].replace("'", '') : '';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `stop-knob${s.reed ? ' reed-stop' : ''}`;
      btn.dataset.stopId = s.id;
      btn.setAttribute('aria-label', `${s.name.replace("'", ' foot')}, ${s.meta}`);
      setPressed(btn, this.activeStops.has(s.id));
      btn.innerHTML = `
        <span class="knob-face" aria-hidden="true">${pitch}</span>
        <span class="stop-text" aria-hidden="true">
          <span class="stop-name" lang="fr">${stopName}</span>
          <span class="stop-meta">${s.meta}</span>
        </span>
      `;
      btn.addEventListener('click', async () => {
        await this._ensureAudio();
        this._toggleStop(s.id);
      });
      container.appendChild(btn);
      this.stopButtons.set(s.id, btn);
    }
  }

  _toggleStop(stopId) {
    const engaged = !this.activeStops.has(stopId);
    if (engaged) this.activeStops.add(stopId);
    else this.activeStops.delete(stopId);

    setPressed(this.stopButtons.get(stopId), engaged);
    this.console3d.setStopState(stopId, engaged);
    if (this.audio.ready) {
      this.audio.setStop(stopId, engaged);
    }
    this._clearActivePistonHighlight();
  }

  _sync3DConsoleStops() {
    for (const s of STOP_CATALOG) {
      this.console3d.setStopState(s.id, this.activeStops.has(s.id));
    }
  }

  _applyPreset(presetId) {
    const preset = REGISTRATION_PRESETS[presetId];
    if (!preset) return;

    this.activeStops = new Set(preset.stops);
    for (const [id, btn] of this.stopButtons.entries()) {
      const on = this.activeStops.has(id);
      setPressed(btn, on);
      this.console3d.setStopState(id, on);
    }
    this.couplers = { ...preset.couplers };
    this._syncCouplerButtons();

    this.tremulant = Boolean(preset.tremulant);
    setPressed(document.getElementById('btn-tremulant'), this.tremulant);

    if (typeof preset.swell === 'number') {
      this._setSwell(preset.swell);
    }

    if (this.audio.ready) {
      this.audio.setStops(this.activeStops);
      for (const [k, v] of Object.entries(this.couplers)) {
        this.audio.setCoupler(k, v);
      }
      this.audio.setTremulant(this.tremulant);
    }

    document.querySelectorAll('.piston-btn').forEach((b) => {
      setPressed(b, b.dataset.preset === presetId);
    });
  }

  /** Replace the whole registration with the given stop ids (score 'stops' events). */
  _setStops(stops) {
    this.activeStops = new Set(stops);
    for (const [id, btn] of this.stopButtons.entries()) {
      const on = this.activeStops.has(id);
      setPressed(btn, on);
      this.console3d.setStopState(id, on);
    }
    if (this.audio.ready) this.audio.setStops(this.activeStops);
  }

  _clearActivePistonHighlight() {
    document.querySelectorAll('.piston-btn').forEach((b) => setPressed(b, false));
  }

  _syncCouplerButtons() {
    setPressed(document.getElementById('cpl-swell-great'), this.couplers.swellToGreat);
    setPressed(document.getElementById('cpl-great-pedal'), this.couplers.greatToPedal);
    setPressed(document.getElementById('cpl-swell-pedal'), this.couplers.swellToPedal);
  }

  _setSwell(val) {
    this.swellValue = clamp(val, 0, 1);
    const openPct = Math.round(this.swellValue * 100);
    const slider = document.getElementById('swell-slider');
    if (slider) {
      slider.value = this.swellValue.toFixed(2);
      slider.setAttribute('aria-valuetext', `${openPct} percent open`);
      syncRangeFill(slider);
    }
    const label = document.getElementById('v-swell');
    if (label) label.textContent = `${openPct}% open`;

    this.organ3d.setSwell(this.swellValue);
    this.console3d.setSwell(this.swellValue);
    if (this.audio.ready) {
      this.audio.setSwell(this.swellValue);
    }
  }

  // =========================================================================
  // NOTE TRIGGERING (AUDIO + 3D CONSOLE KEYS + 3D PIPE MOUTHS + WAVEFRONTS)
  // =========================================================================
  noteOn(manual, midi) {
    const key = `${manual}:${midi}`;
    const count = (this.activeNotesCount.get(key) || 0) + 1;
    this.activeNotesCount.set(key, count);

    const el = this.keyEls.get(key);
    if (el) el.classList.add('active');

    // Depress the 3D key or pedal
    this.console3d.setKeyState(manual, midi, true);

    if (this.audio.ready) {
      this.audio.noteOn(manual, midi);
    }
  }

  noteOff(manual, midi) {
    const key = `${manual}:${midi}`;
    const count = Math.max(0, (this.activeNotesCount.get(key) || 1) - 1);
    if (count === 0) {
      this.activeNotesCount.delete(key);
      const el = this.keyEls.get(key);
      if (el) el.classList.remove('active');
      this.console3d.setKeyState(manual, midi, false);
    } else {
      // Still held by another source (demo + player, keyboard + mouse, ...): the synth holds one
      // note per key, so releasing it here would silence a key that is still down.
      this.activeNotesCount.set(key, count);
      return;
    }

    if (this.audio.ready) {
      this.audio.noteOff(manual, midi);
    }
  }

  allNotesOff() {
    this.stopDemo();
    this.latchedPedals.clear();
    this.qwertyHeld.clear();
    this.activeNotesCount.clear();
    this.console3d.setAllKeysUp?.();
    for (const el of this.keyEls.values()) el.classList.remove('active');
    if (this.audio.ready) this.audio.allNotesOff();
  }

  // =========================================================================
  // COMPACT HUD KEYBOARDS (2-WAY SYNCED WITH 3D CONSOLE)
  // =========================================================================
  _buildKeyboard(containerId, manual, minMidi, maxMidi, isPedal) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    const naturals = [];
    for (let m = minMidi; m <= maxMidi; m++) {
      if (!BLACK_PCS.has(m % 12)) naturals.push(m);
    }
    const natWidthPct = 100 / naturals.length;
    let natIdx = 0;

    let pointerDownManual = false;
    let currentDragMidi = null;
    let keyboardHeldMidi = null; // note being sounded with Space or Enter
    let activateKeyDown = false;
    // One tab stop per manual: middle C on the manuals, the lowest C on the pedalboard.
    const firstFocusMidi = clamp(isPedal ? 36 : 60, minMidi, maxMidi);

    const handleReleaseAll = () => {
      if (pointerDownManual && currentDragMidi !== null) {
        if (!(isPedal && this.pedalLatch)) {
          this.noteOff(manual, currentDragMidi);
        }
      }
      pointerDownManual = false;
      currentDragMidi = null;
    };
    window.addEventListener('pointerup', handleReleaseAll);
    window.addEventListener('pointercancel', handleReleaseAll);

    const toggleLatchedPedal = (m) => {
      if (this.latchedPedals.has(m)) {
        this.latchedPedals.delete(m);
        this.noteOff('pedal', m);
      } else {
        this.latchedPedals.add(m);
        this.noteOn('pedal', m);
      }
    };

    for (let m = minMidi; m <= maxMidi; m++) {
      const pc = m % 12;
      const isBlack = BLACK_PCS.has(pc);
      const el = document.createElement('button');
      el.type = 'button';
      el.tabIndex = m === firstFocusMidi ? 0 : -1;
      el.dataset.midi = String(m);
      el.setAttribute('aria-label', spokenNoteName(m));

      if (!isBlack) {
        el.className = isPedal ? 'pedal-nat' : 'key-white';
        if (pc === 0) el.textContent = `C${Math.floor(m / 12) - 1}`;
        natIdx++;
      } else {
        el.className = isPedal ? 'pedal-sharp' : 'key-black';
        const sharpW = natWidthPct * (isPedal ? 0.56 : 0.62);
        const leftPct = natIdx * natWidthPct - sharpW * 0.5;
        el.style.left = `${leftPct}%`;
        el.style.width = `${sharpW}%`;
      }

      el.addEventListener('pointerdown', async (e) => {
        e.preventDefault();
        await this._ensureAudio();
        if (isPedal && this.pedalLatch) {
          toggleLatchedPedal(m);
          return;
        }
        pointerDownManual = true;
        currentDragMidi = m;
        this.noteOn(manual, m);
      });

      el.addEventListener('pointerenter', () => {
        if (!pointerDownManual || (isPedal && this.pedalLatch)) return;
        if (currentDragMidi !== m) {
          if (currentDragMidi !== null) this.noteOff(manual, currentDragMidi);
          currentDragMidi = m;
          this.noteOn(manual, m);
        }
      });

      container.appendChild(el);
      this.keyEls.set(`${manual}:${m}`, el);
    }

    // Keyboard access: arrows move along the manual, Space or Enter sounds the focused key
    // for as long as it is held.
    const releaseKeyboardNote = () => {
      activateKeyDown = false;
      if (keyboardHeldMidi === null) return;
      this.noteOff(manual, keyboardHeldMidi);
      keyboardHeldMidi = null;
    };

    container.addEventListener('keydown', async (e) => {
      const el = e.target instanceof Element ? e.target.closest('[data-midi]') : null;
      if (!el || e.metaKey || e.ctrlKey || e.altKey) return;
      const midi = Number(el.dataset.midi);

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        let next = midi + (e.key === 'ArrowRight' ? 1 : -1);
        if (e.key === 'Home') next = minMidi;
        if (e.key === 'End') next = maxMidi;
        const nextEl = this.keyEls.get(`${manual}:${clamp(next, minMidi, maxMidi)}`);
        if (nextEl && nextEl !== el) {
          releaseKeyboardNote();
          el.tabIndex = -1;
          nextEl.tabIndex = 0;
          nextEl.focus();
        }
        return;
      }

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        activateKeyDown = true;
        await this._ensureAudio();
        if (isPedal && this.pedalLatch) {
          toggleLatchedPedal(midi);
          return;
        }
        if (!activateKeyDown) return; // released while the audio engine was starting
        releaseKeyboardNote();
        activateKeyDown = true;
        keyboardHeldMidi = midi;
        this.noteOn(manual, midi);
      }
    });
    container.addEventListener('keyup', (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      releaseKeyboardNote();
    });
    container.addEventListener('focusout', releaseKeyboardNote);
  }

  // =========================================================================
  // FLOATING HUD DRAWERS & CONTROLS
  // =========================================================================
  /**
   * Show or hide a panel. With `focus`, keyboard focus follows: into the panel when it opens,
   * back to its button when it closes.
   */
  _setDrawerOpen(drawerId, open, { focus = false } = {}) {
    const drawer = document.getElementById(drawerId);
    if (!drawer) return;
    const wasOpen = drawer.classList.contains('open');
    drawer.classList.toggle('open', open);

    // Every button that opens this panel (top bar on a wide screen, tab bar on a phone)
    const buttons = [...document.querySelectorAll(`[aria-controls="${drawerId}"]`)];
    for (const b of buttons) b.setAttribute('aria-expanded', String(open));
    const btn = buttons.find((b) => b.offsetParent !== null) || buttons[0];
    if (!open) drawer.classList.remove('large');

    this._openPanels = this._openPanels.filter((id) => id !== drawerId);
    if (open) this._openPanels.push(drawerId);

    // The two bottom panels share one place.
    if (open && drawerId === 'drawer-keys' && this.explainerActive) {
      this._setExplainerMode(false);
    }
    // On a phone every panel is a sheet in the same place, so only one is up at a time.
    if (open && window.matchMedia(NARROW_SCREEN).matches) {
      for (const id of PANEL_IDS) {
        if (id === drawerId || !document.getElementById(id)?.classList.contains('open')) continue;
        if (id === 'explainer-deck') this._setExplainerMode(false);
        else this._setDrawerOpen(id, false);
      }
      this._setPlayerExpanded(false);
    }
    // Sound paths has no tab of its own; it is reached through More.
    document.querySelector('.tab[data-tab="sheet-more"]')?.classList.toggle(
      'is-active', Boolean(document.getElementById('explainer-deck')?.classList.contains('open')));
    if (open && drawerId === 'drawer-acoustics' && this.latestRaycastResult) {
      requestAnimationFrame(() => {
        this._renderEDCGraph(this.latestRaycastResult.edcGraph, this.latestRaycastResult.irDuration);
      });
    }

    if (focus && open) {
      drawer.querySelector('.panel-title')?.focus({ preventScroll: true });
    } else if (wasOpen && !open && drawer.contains(document.activeElement)) {
      btn?.focus({ preventScroll: true });
    }
  }

  /** Escape closes whatever was opened last. Returns true if something closed. */
  /** Phone layout: open the small player into a sheet with every control, or fold it again. */
  _setPlayerExpanded(expanded) {
    const player = document.getElementById('player');
    if (!player || player.classList.contains('expanded') === expanded) return;
    player.classList.toggle('expanded', expanded);
    document.querySelector('.tab[data-tab="music"]')?.setAttribute('aria-expanded', String(expanded));
    if (!expanded) return;
    for (const id of PANEL_IDS) {
      if (!document.getElementById(id)?.classList.contains('open')) continue;
      if (id === 'explainer-deck') this._setExplainerMode(false);
      else this._setDrawerOpen(id, false);
    }
  }

  /** Phone layout: tab bar, sheet handles and the More sheet. */
  _bindPhoneLayout() {
    const narrow = window.matchMedia(NARROW_SCREEN);
    const player = document.getElementById('player');

    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        if (target === 'music') {
          this._setPlayerExpanded(!player.classList.contains('expanded'));
          return;
        }
        const open = document.getElementById(target)?.classList.contains('open');
        this._setDrawerOpen(target, !open, { focus: true });
      });
    });

    // A handle on every sheet: drag up for more room, down to put the sheet away. A tap, or
    // Enter from a keyboard, switches between the two heights.
    const addHandle = (sheet, { resizable, close }) => {
      const handle = document.createElement('button');
      handle.type = 'button';
      handle.className = 'sheet-grabber';
      handle.setAttribute('aria-label', resizable ? 'Make this panel taller or shorter' : 'Fold the player away');
      sheet.prepend(handle);
      let startY = 0;
      let dy = 0;
      let dragging = false;
      const settle = () => {
        if (!resizable) close();
        else sheet.classList.toggle('large');
      };
      handle.addEventListener('pointerdown', (e) => {
        dragging = true;
        startY = e.clientY;
        dy = 0;
        try { handle.setPointerCapture(e.pointerId); } catch {}
        sheet.classList.add('dragging');
      });
      handle.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        dy = e.clientY - startY;
        sheet.style.transform = `translateY(${Math.max(0, dy)}px)`;
      });
      const end = () => {
        if (!dragging) return;
        dragging = false;
        sheet.classList.remove('dragging');
        sheet.style.transform = '';
        if (dy > 70) {
          if (resizable && sheet.classList.contains('large')) sheet.classList.remove('large');
          else close();
        } else if (dy < -30) {
          if (resizable) sheet.classList.add('large');
        } else if (Math.abs(dy) < 6) {
          settle();
        }
      };
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
      handle.addEventListener('click', (e) => { if (e.detail === 0) settle(); });
    };
    for (const id of PANEL_IDS) {
      const sheet = document.getElementById(id);
      if (!sheet) continue;
      addHandle(sheet, {
        resizable: true,
        close: () => (id === 'explainer-deck' ? this._setExplainerMode(false) : this._setDrawerOpen(id, false)),
      });
    }
    if (player) addHandle(player, { resizable: false, close: () => this._setPlayerExpanded(false) });

    // More
    document.getElementById('more-paths')?.addEventListener('click', () => this._setExplainerMode(true, { focus: true }));
    document.getElementById('more-help')?.addEventListener('click', () => {
      this._setDrawerOpen('sheet-more', false);
      this._openDialog('help');
    });
    document.getElementById('more-tour')?.addEventListener('click', () => {
      this._setDrawerOpen('sheet-more', false);
      this.startTour();
    });
    document.getElementById('more-hide')?.addEventListener('click', () => {
      this._setDrawerOpen('sheet-more', false);
      this.setControlsHidden(true);
    });

    // Turning the device or resizing the window across the breakpoint
    narrow.addEventListener('change', (e) => {
      if (e.matches) {
        const keep = this._openPanels[this._openPanels.length - 1];
        for (const id of PANEL_IDS) {
          if (id === keep || !document.getElementById(id)?.classList.contains('open')) continue;
          if (id === 'explainer-deck') this._setExplainerMode(false);
          else this._setDrawerOpen(id, false);
        }
      } else {
        this._setPlayerExpanded(false);
        this._setDrawerOpen('sheet-more', false);
      }
    });
  }

  /** Hide every control for an uninterrupted view, or bring them back. */
  setControlsHidden(hidden) {
    const ui = document.querySelector('.ui');
    const showButton = document.getElementById('btn-show-ui');
    if (!ui || !showButton || this.openingActive || !!this.controlsHidden === hidden) return;
    this.controlsHidden = hidden;
    document.body.classList.toggle('ui-hidden', hidden);
    ui.inert = hidden;
    showButton.hidden = !hidden;
    clearTimeout(this._showButtonTimer);
    if (hidden) {
      showButton.focus({ preventScroll: true });
      this._wakeShowButton();
      this._announce('Controls hidden. Press 0 or Escape to bring them back.');
    } else {
      document.getElementById('btn-hide-ui')?.focus({ preventScroll: true });
      this._announce('Controls shown.');
    }
  }

  /** The Show controls button fades away while the pointer and keyboard are still. */
  _wakeShowButton() {
    if (!this.controlsHidden) return;
    const showButton = document.getElementById('btn-show-ui');
    showButton.classList.remove('idle');
    clearTimeout(this._showButtonTimer);
    this._showButtonTimer = setTimeout(() => showButton.classList.add('idle'), 2600);
  }

  _closeTopLayer() {
    if (this.controlsHidden) {
      this.setControlsHidden(false);
      return true;
    }
    if (this.tourStep >= 0) {
      this._endTour();
      return true;
    }
    if (document.getElementById('player')?.classList.contains('expanded')) {
      this._setPlayerExpanded(false);
      return true;
    }
    const top = this._openPanels[this._openPanels.length - 1];
    if (!top) return false;
    if (top === 'explainer-deck') this._setExplainerMode(false);
    else this._setDrawerOpen(top, false);
    return true;
  }

  /** Say something to screen-reader users without moving focus. */
  _announce(message) {
    const el = document.getElementById('sr-status');
    if (!el) return;
    el.textContent = '';
    setTimeout(() => { el.textContent = message; }, 60);
  }

  /** Show a message that everyone needs to see (failures). It is announced as an alert. */
  _toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('visible'), 7000);
  }

  _bindHUDControls() {
    // Viewpoints
    document.querySelectorAll('.cam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._setCameraView(btn.dataset.view, false);
      });
    });

    // Panel buttons
    const bindToggle = (btnId, drawerId) => {
      const btn = document.getElementById(btnId);
      const drawer = document.getElementById(drawerId);
      if (!btn || !drawer) return;
      btn.addEventListener('click', () => {
        this._setDrawerOpen(drawerId, !drawer.classList.contains('open'), { focus: true });
      });
    };
    bindToggle('toggle-stops', 'drawer-stops');
    bindToggle('toggle-acoustics', 'drawer-acoustics');
    bindToggle('toggle-keys', 'drawer-keys');

    document.querySelectorAll('.drawer-close').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.close;
        if (target === 'explainer-deck') {
          this._setExplainerMode(false);
        } else {
          this._setDrawerOpen(target, false);
        }
      });
    });

    // Traced rays overlay
    document.getElementById('chk-show-rays')?.addEventListener('change', (e) => {
      this.showRaysOverlay = e.target.checked;
      if (this.sceneManager.setRaycastVisuals) {
        this.sceneManager.setRaycastVisuals(
          this.latestRaycastResult?.visualRays || [],
          this.showRaysOverlay
        );
      }
    });

    // Combinations
    document.querySelectorAll('.piston-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await this._ensureAudio();
        this._applyPreset(btn.dataset.preset);
      });
    });

    // Couplers and wind
    const bindCoupler = (id, key) => {
      document.getElementById(id)?.addEventListener('click', async () => {
        await this._ensureAudio();
        this.couplers[key] = !this.couplers[key];
        this._syncCouplerButtons();
        this.audio.setCoupler(key, this.couplers[key]);
      });
    };
    bindCoupler('cpl-swell-great', 'swellToGreat');
    bindCoupler('cpl-great-pedal', 'greatToPedal');
    bindCoupler('cpl-swell-pedal', 'swellToPedal');

    document.getElementById('btn-tremulant')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      await this._ensureAudio();
      this.tremulant = !this.tremulant;
      setPressed(btn, this.tremulant);
      this.audio.setTremulant(this.tremulant);
    });

    document.getElementById('btn-wind-sag')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      await this._ensureAudio();
      this.windSag = !this.windSag;
      setPressed(btn, this.windSag);
      this.audio.setWindSag(this.windSag);
    });

    document.getElementById('swell-slider')?.addEventListener('input', async (e) => {
      const value = parseFloat(e.target.value);
      await this._ensureAudio();
      this._setSwell(value);
    });
    this._setSwell(this.swellValue);

    // Volume and reverberation level
    const volume = document.getElementById('master-vol');
    const syncVolumeText = () => volume?.setAttribute('aria-valuetext', `${Math.round(parseFloat(volume.value) * 100)} percent`);
    volume?.addEventListener('input', () => {
      this.audio.setMasterVolume(parseFloat(volume.value));
      syncVolumeText();
    });
    syncVolumeText();

    const wet = document.getElementById('p-wet');
    const syncWetText = () => {
      const pct = Math.round(parseFloat(wet.value) * 100);
      document.getElementById('v-wet').textContent = `${pct}%`;
      wet.setAttribute('aria-valuetext', `${pct} percent`);
    };
    wet?.addEventListener('input', () => {
      syncWetText();
      this.audio.setWetMix(parseFloat(wet.value));
    });
    if (wet) syncWetText();

    // The building and the tracer
    const bindRoomSlider = (id, labelId, paramKey, formatFn, spokenFn, rebuildArch = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.setAttribute('aria-valuetext', spokenFn(parseFloat(el.value)));
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        document.getElementById(labelId).textContent = formatFn(v);
        el.setAttribute('aria-valuetext', spokenFn(v));
        if (paramKey) {
          this.cathedralParams[paramKey] = v;
        } else if (id === 'p-rays') {
          this.numRays = Math.round(v);
        }
        if (rebuildArch) {
          this.sceneManager.rebuildArchitecture(this.cathedralParams);
          this.organ3d.rebuild?.(this.cathedralParams);
          this.wavefront.setCathedralParams?.(this.cathedralParams);
          this.audio.updateZonePositions?.(getZonePositions(this.cathedralParams));
          this._clampCameraPosition(this.camTargetPos);
        }
        this._scheduleRaycast(130);
      });
    };

    bindRoomSlider('p-length', 'v-length', 'length', (v) => `${v} m`, (v) => `${v} metres`, true);
    bindRoomSlider('p-height', 'v-height', 'vaultHeight', (v) => `${v} m`, (v) => `${v} metres`, true);
    bindRoomSlider('p-damping', 'v-damping', 'damping', (v) => `${v.toFixed(2)}×`, (v) => `${v.toFixed(2)} times the default`, false);
    bindRoomSlider('p-rays', 'v-rays', null, (v) => `${v}`, (v) => `${v} rays`, false);

    // What is brought into the building: each switch changes the acoustic model, and the scene
    // where there is something to see
    document.querySelectorAll('[data-furnish]').forEach((box) => {
      box.addEventListener('change', () => {
        this.cathedralParams.furnish = { ...this.cathedralParams.furnish, [box.dataset.furnish]: box.checked };
        this.sceneManager.setFurnishings(this.cathedralParams.furnish);
        this._scheduleRaycast(130);
      });
    });

    document.getElementById('btn-clapper')?.addEventListener('click', async () => {
      await this._ensureAudio();
      this._fireAcousticClapper();
    });

    document.getElementById('btn-panic')?.addEventListener('click', () => {
      this.allNotesOff();
      this._announce('All notes off.');
    });

    // Keyboard panel
    document.querySelectorAll('[data-target-manual]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-target-manual]').forEach((b) => setPressed(b, b === btn));
        this.qwertyManual = btn.dataset.targetManual;
      });
    });

    document.getElementById('btn-oct-down')?.addEventListener('click', () => this._shiftOctave(-12));
    document.getElementById('btn-oct-up')?.addEventListener('click', () => this._shiftOctave(12));

    document.getElementById('btn-pedal-latch')?.addEventListener('click', (e) => {
      this.pedalLatch = !this.pedalLatch;
      setPressed(e.currentTarget, this.pedalLatch);
      if (!this.pedalLatch) {
        for (const m of this.latchedPedals) this.noteOff('pedal', m);
        this.latchedPedals.clear();
      }
    });
  }

  _fireAcousticClapper() {
    if (this.audio.ready) this.audio.triggerImpulseTest();
  }

  /**
   * What, if anything, is disturbing playback. Type `__organApp.audioHealth()` in the browser
   * console after hearing a fault. All counts are since the page loaded:
   *   underruns     the browser failed to deliver audio in time (the machine was too busy)
   *   lateEvents    score events that reached the synth after their time (page stalled > 120 ms)
   *   hardSteals    held pipes cut off because all 160 voices were in use
   *   steals        dying pipes cut short for the same reason (rarely audible)
   *   load          share of real time the synth needed over the last second (0.18 is full
   *                 organ on an idle laptop; near 1 means dropouts)
   *   voiceLimit    pipes allowed at once right now (160 unless the load guard has cut it)
   *   economy       true while the picture is simplified to protect the sound; economyCount
   *                 says how many times that has happened
   */
  audioHealth() {
    return { ...this.audio.health(), economy: !!this._economy, economyCount: this.economyCount || 0 };
  }

  // =========================================================================
  // INTERACTIVE ACOUSTIC EXPLAINER MODE (SCRUBBABLE 0–800 ms TIMELINE)
  // =========================================================================
  _bindExplainerControls() {
    document.getElementById('toggle-explainer')?.addEventListener('click', () => {
      this._setExplainerMode(!this.explainerActive, { focus: true });
    });

    const playBtn = document.getElementById('btn-exp-play');
    playBtn?.addEventListener('click', () => {
      this.explainerPlaying = !this.explainerPlaying;
      this._syncExplainerPlayBtn();
    });

    document.getElementById('btn-exp-restart')?.addEventListener('click', () => {
      this.explainerTimeSec = 0;
      this._updateExplainerVisuals();
    });

    document.getElementById('btn-exp-audition')?.addEventListener('click', async () => {
      await this._ensureAudio();
      if (this.audio.ready) this.audio.triggerImpulseTest();
      this.explainerTimeSec = 0;
      this.explainerPlaying = true;
      this._syncExplainerPlayBtn();
      this._updateExplainerVisuals();
    });

    document.querySelectorAll('[data-exp-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-exp-speed]').forEach((b) => setPressed(b, b === btn));
        this.explainerSpeed = parseFloat(btn.dataset.expSpeed) || 0.02;
      });
    });

    document.getElementById('exp-source-filter')?.addEventListener('change', (e) => {
      const v = e.target.value;
      this.explainerSourceFilter = v === 'all' ? 'all' : parseInt(v, 10);
      this._updateExplainerVisuals();
    });

    document.getElementById('chk-exp-cutaway')?.addEventListener('change', (e) => {
      this.explainerCutaway = e.target.checked;
      if (this.explainerActive) {
        this.sceneManager.setExplainerCutaway?.(this.explainerCutaway);
      }
    });

    const scrubber = document.getElementById('exp-scrubber');
    scrubber?.addEventListener('input', () => {
      this.explainerPlaying = false;
      this._syncExplainerPlayBtn();
      this.explainerTimeSec = parseFloat(scrubber.value) * 0.001;
      this._updateExplainerVisuals();
    });

    // Click / drag directly on the Echogram Timeline Canvas to scrub!
    if (this.expTimelineCanvas) {
      let scrubbing = false;
      const seekFromEvent = (e) => {
        let nextTime;
        if (this._timelineLayout && typeof this._timelineLayout.timeAtClientX === 'function') {
          nextTime = this._timelineLayout.timeAtClientX(e.clientX);
        } else {
          const rect = this.expTimelineCanvas.getBoundingClientRect();
          const frac = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
          nextTime = frac * this.explainerMaxSec;
        }
        this.explainerPlaying = false;
        this._syncExplainerPlayBtn();
        this.explainerTimeSec = clamp(nextTime, 0, this.explainerMaxSec);
        this._updateExplainerVisuals();
      };
      this.expTimelineCanvas.addEventListener('pointerdown', (e) => {
        scrubbing = true;
        this.expTimelineCanvas.setPointerCapture(e.pointerId);
        seekFromEvent(e);
      });
      this.expTimelineCanvas.addEventListener('pointermove', (e) => {
        if (scrubbing) seekFromEvent(e);
      });
      this.expTimelineCanvas.addEventListener('pointerup', () => {
        scrubbing = false;
      });
    }
  }

  _setExplainerMode(enabled, { focus = false } = {}) {
    this.explainerActive = enabled;
    if (enabled) {
      this._setDrawerOpen('drawer-keys', false);
      // Glide to grand elevated acoustic vantage if currently close at the console
      if (this.currentView === 'console' || this.currentView === 'pipes') {
        this._setCameraView('explainer', false);
      }
      this.explainerTimeSec = 0.035; // Start at an immediately dramatic 35ms expanding sphere!
      this.explainerPlaying = true;
    } else {
      this.explainerPlaying = false;
    }

    this._setDrawerOpen('explainer-deck', enabled, { focus });
    this._syncExplainerPlayBtn();
    this.wavefront.setExplainerMode(enabled);
    this.sceneManager.setExplainerCutaway?.(enabled && this.explainerCutaway);

    if (enabled) {
      requestAnimationFrame(() => this._updateExplainerVisuals());
    }
  }

  _syncExplainerPlayBtn() {
    const btn = document.getElementById('btn-exp-play');
    if (!btn) return;
    btn.textContent = this.explainerPlaying ? 'Pause' : 'Play';
  }

  _updateExplainerVisuals() {
    if (!this.explainerActive) return;

    const tSec = clamp(this.explainerTimeSec, 0, this.explainerMaxSec);
    const tMs = tSec * 1000;
    const radiusM = tSec * 343.0;

    // Update 3D wavefront geometry deterministically
    this.wavefront.setExplainerTime(tSec, this.explainerSourceFilter);

    // Update scrubber & numeric badge
    const scrubber = document.getElementById('exp-scrubber');
    if (scrubber) {
      scrubber.value = tMs.toFixed(1);
      scrubber.setAttribute('aria-valuetext', `${Math.round(tMs)} milliseconds, ${radiusM.toFixed(0)} metres travelled`);
      syncRangeFill(scrubber);
    }
    const readout = document.getElementById('exp-time-readout');
    if (readout) readout.textContent = `${tMs.toFixed(1)} ms, ${radiusM.toFixed(1)} m travelled`;

    // Query live physics status & milestones
    const status = this.wavefront.getExplainerStatus
      ? this.wavefront.getExplainerStatus(tSec, this.explainerSourceFilter)
      : null;

    if (status) {
      const titleEl = document.getElementById('exp-stage-title');
      const descEl = document.getElementById('exp-stage-desc');
      const bounceEl = document.getElementById('exp-bounce-count');
      const arrEl = document.getElementById('exp-arrival-count');
      if (titleEl) titleEl.textContent = status.activeStageTitle || `t = ${tMs.toFixed(1)} ms`;
      if (descEl) descEl.textContent = status.activeStageDescription || '';
      if (bounceEl) bounceEl.textContent = `${status.activeBounceCount ?? 0} wall hits`;
      if (arrEl) arrEl.textContent = `${status.arrivedAtListenerCount ?? 0} arrivals at your ears`;

      this._renderExplainerMilestones(status.milestones || [], tSec);
    }

    // Draw synchronized echogram timeline
    if (this.expTimelineCanvas && renderExplainerTimeline) {
      this._timelineLayout = renderExplainerTimeline(
        this.expTimelineCanvas,
        this.latestRaycastResult,
        tSec,
        this.explainerMaxSec,
        status?.milestones || []
      );
    }
  }

  _renderExplainerMilestones(milestones, currentTimeSec) {
    const container = document.getElementById('exp-milestones');
    if (!container || !milestones.length) return;

    const key = milestones.map((m) => `${m.label}:${Math.round((m.timeSec ?? m.time ?? 0) * 1000)}`).join('|');
    if (key !== this._expMilestonesRenderedKey) {
      this._expMilestonesRenderedKey = key;
      container.innerHTML = '';
      for (const m of milestones) {
        const msTime = (m.timeSec ?? m.time ?? 0);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'milestone-pill';
        btn.dataset.timeSec = String(msTime);
        btn.innerHTML = `<span class="ms-time">${Math.round(msTime * 1000)} ms</span><span>${m.label || m.title}</span>`;
        btn.addEventListener('click', () => {
          this.explainerPlaying = false;
          this._syncExplainerPlayBtn();
          this.explainerTimeSec = clamp(msTime, 0, this.explainerMaxSec);
          this._updateExplainerVisuals();
        });
        container.appendChild(btn);
      }
    }

    // Highlight nearest active milestone
    let activeIdx = 0;
    for (let i = 0; i < milestones.length; i++) {
      const mt = milestones[i].timeSec ?? milestones[i].time ?? 0;
      if (currentTimeSec >= mt - 0.002) activeIdx = i;
    }
    Array.from(container.children).forEach((el, idx) => {
      if (idx === activeIdx) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    });
  }

  // =========================================================================
  // QWERTY ORGAN PLAYING + WASD/ARROW CATHEDRAL WALKING
  // =========================================================================
  _isWalkModeActive() {
    const keysOpen = document.getElementById('drawer-keys')?.classList.contains('open');
    return this.currentView !== 'console' && !keysOpen;
  }

  _shiftOctave(delta) {
    this.qwertyBaseMidi = clamp(this.qwertyBaseMidi + delta, 24, 72);
    const lowOct = Math.floor(this.qwertyBaseMidi / 12) - 1;
    const hiNote = this.qwertyBaseMidi + 17;
    const el = document.getElementById('kbd-octave');
    if (el) el.textContent = `C${lowOct}–${midiToName(hiNote)}`;
  }

  _bindKeyboardEvents() {
    window.addEventListener('keydown', async (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Dialogs and the opening screen handle their own keys.
      if (this.openingActive || document.querySelector('dialog[open]')) return;

      if (e.code === 'Escape') {
        if (this._closeTopLayer()) e.preventDefault();
        return;
      }

      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === '?') {
        e.preventDefault();
        this._openDialog('help');
        return;
      }
      if (e.code === 'Digit0' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (!e.repeat) this.setControlsHidden(!this.controlsHidden);
        return;
      }

      // Space plays or pauses the piece, unless a button has focus (then it presses the button).
      if (e.code === 'Space') {
        if (tag === 'BUTTON' || tag === 'A') return;
        e.preventDefault();
        if (!e.repeat) this.togglePlay();
        return;
      }

      // Arrow keys walk; with Shift they turn and tilt the view.
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        if (e.shiftKey) this.lookKeysHeld.add(e.code);
        else this.walkKeysHeld.add(e.code);
        return;
      }

      // WASD + Q/E walk through cathedral when in Nave / Pipes / Altar / Explainer walk mode
      if (
        this._isWalkModeActive() &&
        (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD' || e.code === 'KeyQ' || e.code === 'KeyE')
      ) {
        e.preventDefault();
        this.walkKeysHeld.add(e.code);
        return;
      }

      if (e.repeat) return;

      // Quick camera viewpoint hotkeys (1-5)
      if (e.code === 'Digit1') { this._setCameraView('console'); return; }
      if (e.code === 'Digit2') { this._setCameraView('nave'); return; }
      if (e.code === 'Digit3') { this._setCameraView('pipes'); return; }
      if (e.code === 'Digit4') { this._setCameraView('altar'); return; }
      if (e.code === 'Digit5') { this._setCameraView('chapel'); return; }

      if (e.code === 'KeyZ') { this._shiftOctave(-12); return; }
      if (e.code === 'KeyX') { this._shiftOctave(12); return; }

      if (e.code === 'BracketLeft') {
        await this._ensureAudio();
        this._setSwell(this.swellValue - 0.08);
        return;
      }
      if (e.code === 'BracketRight') {
        await this._ensureAudio();
        this._setSwell(this.swellValue + 0.08);
        return;
      }

      if (e.code in QWERTY_MAP) {
        e.preventDefault();
        await this._ensureAudio();
        const manual = e.shiftKey ? 'pedal' : this.qwertyManual;
        const base = e.shiftKey ? 36 : this.qwertyBaseMidi;
        const midi = base + QWERTY_MAP[e.code];
        this.qwertyHeld.set(e.code, { manual, midi });
        this.noteOn(manual, midi);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.walkKeysHeld.delete(e.code);
      this.lookKeysHeld.delete(e.code);
      if (e.key === 'Shift') this.lookKeysHeld.clear();
      const held = this.qwertyHeld.get(e.code);
      if (held) {
        this.qwertyHeld.delete(e.code);
        this.noteOff(held.manual, held.midi);
      }
    });

    window.addEventListener('blur', () => {
      this.walkKeysHeld.clear();
      this.lookKeysHeld.clear();
      for (const held of this.qwertyHeld.values()) {
        this.noteOff(held.manual, held.midi);
      }
      this.qwertyHeld.clear();
    });
  }

  // =========================================================================
  // WEB MIDI
  // =========================================================================
  async _initMIDI() {
    const label = document.getElementById('midi-readout');
    const setStatus = (txt) => {
      if (label) label.textContent = txt;
    };
    if (!navigator.requestMIDIAccess) {
      setStatus('not supported in this browser');
      return;
    }
    try {
      const access = await navigator.requestMIDIAccess();
      const bindInputs = () => {
        let count = 0;
        for (const input of access.inputs.values()) {
          count++;
          input.onmidimessage = (msg) => this._onMIDIMessage(msg.data);
        }
        setStatus(count > 0 ? `${count} connected` : 'none connected');
      };
      bindInputs();
      access.onstatechange = bindInputs;
    } catch {
      setStatus('access was refused');
    }
  }

  async _onMIDIMessage(data) {
    if (!data || data.length < 2) return;
    const status = data[0] & 0xf0;
    const channel = data[0] & 0x0f;
    const d1 = data[1];
    const d2 = data[2] || 0;

    const manual = channel === 2 ? 'pedal' : channel === 1 ? 'swell' : this.qwertyManual;

    if (status === 0x90 && d2 > 0) {
      await this._ensureAudio();
      this.noteOn(manual, d1);
    } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
      this.noteOff(manual, d1);
    } else if (status === 0xb0) {
      if (d1 === 11 || d1 === 7) {
        await this._ensureAudio();
        this._setSwell(d2 / 127);
      } else if (d1 === 123) {
        this.allNotesOff();
      }
    }
  }

  // =========================================================================
  // BACKGROUND 5-ZONE FOA RAYCASTER WORKER & SCHROEDER EDC GRAPH
  // =========================================================================
  _scheduleRaycast(delayMs) {
    clearTimeout(this.raycastDebounce);
    const badge = document.getElementById('raycast-status');
    if (badge) {
      badge.textContent = 'Tracing…';
      badge.classList.add('busy');
    }

    this._raycastTimerPending = true;
    this.raycastDebounce = setTimeout(() => {
      this._raycastTimerPending = false;
      const id = ++this.raycastJobId;
      const params = { ...this.cathedralParams };
      this._raycastsOutstanding++;
      this._lastRaycastPostMs = performance.now();
      this.lastRaycastListenerPos.set(params.listenerX, params.listenerY, params.listenerZ);
      this.worker.postMessage({
        id,
        params,
        options: {
          sampleRate: this.audio.getSampleRate(),
          numRays: this.numRays,
          maxBounces: 140,
          maxDuration: 8.5,
          seed: 1337,
        },
        // Where the reverberation has its calibrated level; every other spot is relative to it.
        referenceListener: this._getViewPresetPose('console').pos,
      });
    }, delayMs);
  }

  _onWorkerMessage(msg) {
    this._raycastsOutstanding = Math.max(0, this._raycastsOutstanding - 1);
    if (msg.id !== this.raycastJobId) return;
    const badge = document.getElementById('raycast-status');
    badge?.classList.remove('busy');

    if (!msg.ok) {
      if (badge) badge.textContent = 'Tracing failed';
      this._toast('The acoustics could not be traced for this building. Try moving a slider back.');
      console.error('Raycaster worker error:', msg.error);
      return;
    }

    const res = msg.result;
    this.latestRaycastResult = res;
    if (badge) badge.textContent = res.metrics ? `Rings for ${res.metrics.rt60.toFixed(1)} s` : 'Traced';

    // Push 5-zone FOA impulse responses into real-time head-tracked AudioEngine (click-free A/B crossfade!)
    this.audio.loadRaycastIR(res);

    // Feed real 3D traced paths & hits to both WavefrontVisualizer and optional 3D Ray Overlay
    this.wavefront.setRaycastData(res, this.cathedralParams);
    if (this.sceneManager.setRaycastVisuals) {
      this.sceneManager.setRaycastVisuals(res.visualRays || [], this.showRaysOverlay);
    }

    // Update Acoustics Lab metrics
    const m = res.metrics;
    if (m) {
      document.getElementById('m-rt60').textContent = `${m.rt60.toFixed(2)} s`;
      document.getElementById('m-edt').textContent = `${m.edt.toFixed(2)} s`;
      document.getElementById('m-c80').textContent = `${m.c80 >= 0 ? '+' : ''}${m.c80.toFixed(1)} dB`;
      document.getElementById('m-vol').textContent = `${m.volume.toLocaleString()} m³`;
      document.getElementById('m-bounces').textContent = `${(m.totalBounces / 1000).toFixed(1)}k`;
      document.getElementById('m-time').textContent = `${m.computeMs} ms`;

      const rtLow = m.bandRt60?.[0]?.rt60?.toFixed(1) || '—';
      const rtMid = m.bandRt60?.[2]?.rt60?.toFixed(1) || '—';
      const rtHi = m.bandRt60?.[5]?.rt60?.toFixed(1) || '—';
      const sumEl = document.getElementById('band-rt60-summary');
      if (sumEl) sumEl.textContent = `Low notes (125 Hz) ring for ${rtLow} s, the middle (500 Hz) for ${rtMid} s and high notes (4 kHz) for ${rtHi} s.`;
      if (document.getElementById('drawer-acoustics')?.classList.contains('open')) {
        this._announce(`Traced. The room now rings for ${m.rt60.toFixed(1)} seconds.`);
      }
    }

    this._renderEDCGraph(res.edcGraph, res.irDuration);

    if (this.explainerActive) {
      this._updateExplainerVisuals();
    }
  }

  _renderEDCGraph(edcGraph, irDuration = 6.0) {
    if (!this.edcCanvas || !edcGraph) return;
    const canvas = this.edcCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(rect.width * dpr);
    const H = Math.round(rect.height * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0f0c0a';
    ctx.fillRect(0, 0, W, H);

    const padL = 44 * dpr;
    const padR = 10 * dpr;
    const padT = 22 * dpr;
    const padB = 22 * dpr;
    const gw = W - padL - padR;
    const gh = H - padT - padB;

    const graphFont = "'Atkinson Hyperlegible Next', system-ui, sans-serif";
    ctx.font = `500 ${11 * dpr}px ${graphFont}`;
    ctx.strokeStyle = 'rgba(243, 236, 220, 0.14)';
    ctx.lineWidth = 1 * dpr;

    for (const db of [0, -20, -40, -60]) {
      const y = padT + ((-db) / 65) * gh;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + gw, y);
      ctx.stroke();
      ctx.fillStyle = '#c4b8a5';
      ctx.fillText(`${db} dB`, 4 * dpr, y + 4 * dpr);
    }

    const maxSec = Math.max(2, Math.ceil(irDuration));
    const step = Math.max(1, Math.round(maxSec / 4));
    for (let s = 0; s <= maxSec; s += step) {
      const x = padL + (s / irDuration) * gw;
      if (x > padL + gw + 2) continue;
      ctx.fillStyle = '#c4b8a5';
      ctx.fillText(`${s} s`, x - 6 * dpr, H - 6 * dpr);
    }

    edcGraph.forEach((band, bIdx) => {
      const pts = band.points;
      if (!pts || pts.length < 2) return;
      ctx.strokeStyle = BAND_COLORS[bIdx % BAND_COLORS.length];
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const x = padL + (i / (pts.length - 1)) * gw;
        const db = clamp(pts[i], -65, 0);
        const y = padT + ((-db) / 65) * gh;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    let lx = padL;
    ctx.font = `600 ${11 * dpr}px ${graphFont}`;
    OCTAVE_BANDS.forEach((f, i) => {
      const label = f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`;
      ctx.fillStyle = BAND_COLORS[i];
      ctx.fillText(label, lx, 13 * dpr);
      lx += ctx.measureText(label).width + 10 * dpr;
    });
  }

  // =========================================================================
  // TELEMETRY FROM 6-CHANNEL AUDIO WORKLET
  // =========================================================================
  _updateTelemetry(t) {
    this.latestTelemetry = t;
    if (Array.isArray(t.zoneLevels) && t.zoneLevels.length >= 5) {
      this.latestZoneLevels = t.zoneLevels;
    }

    const mmH2O = t.windPressure * 85.0;
    const windEl = document.getElementById('wind-readout');
    if (windEl) windEl.textContent = mmH2O.toFixed(1);

    const barEl = document.getElementById('wind-bar-fill');
    if (barEl) {
      const pct = clamp(((t.windPressure - 0.85) / 0.18) * 100, 0, 100);
      barEl.style.width = `${pct}%`;
    }

    const pipesEl = document.getElementById('pipes-readout');
    if (pipesEl) pipesEl.textContent = `${t.activePipes} of 160`;
  }

  // =========================================================================
  // MIDI FILES: DROP ANYWHERE, OR "OPEN A MIDI FILE" IN THE PROGRAMME
  // =========================================================================
  _bindMidiFileDrop() {
    window.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file) this._importMidiFile(file);
    });

    const input = document.getElementById('midi-file-input');
    document.getElementById('btn-open-midi')?.addEventListener('click', () => input?.click());
    input?.addEventListener('change', () => {
      const file = input.files?.[0];
      input.value = '';
      if (file) this._importMidiFile(file);
    });
  }

  async _importMidiFile(file) {
    if (!/\.(mid|midi)$/i.test(file.name)) {
      this._toast(`“${file.name}” is not a MIDI file. Choose a file ending in .mid or .midi.`);
      return;
    }
    try {
      const parsed = parseMidiFile(await file.arrayBuffer(), file.name);
      if (!parsed.events.some((ev) => ev.type === 'on')) throw new Error('no notes');
      const id = `import_${++this._importCount}`;
      this.repertoire.unshift({
        id,
        title: file.name.replace(/\.(mid|midi)$/i, '').replace(/_+/g, ' ').trim() || 'Untitled',
        composer: 'Opened from your computer',
        composerSort: '',
        years: '',
        era: YOUR_FILES,
        durationSec: parsed.duration,
        excerpt: false,
        kind: 'midi',
        score: { ...parsed, id },
      });
      this._renderProgramme(document.getElementById('programme-search')?.value || '');
      document.getElementById('programme')?.close();
      await this.playPiece(id);
    } catch (err) {
      console.error('MIDI import failed:', err);
      this._toast(`“${file.name}” could not be read as a MIDI file.`);
    }
  }

  // =========================================================================
  // DIALOGS: PROGRAMME AND HELP
  // =========================================================================
  _openDialog(id) {
    const dialog = document.getElementById(id);
    if (!dialog || dialog.open) return;
    dialog.showModal();
    if (id === 'programme') {
      // Bring the piece that is playing to the middle of the list. Only the list is moved:
      // scrollIntoView would also shift the dialog itself and push its title out of sight.
      const list = document.getElementById('programme-list');
      const current = list?.querySelector('.piece-row[aria-current="true"]');
      dialog.scrollTop = 0;
      if (list && current) {
        const offset = current.getBoundingClientRect().top - list.getBoundingClientRect().top;
        list.scrollTop += offset - (list.clientHeight - current.offsetHeight) / 2;
      }
    }
  }

  _bindDialogs() {
    document.getElementById('btn-programme')?.addEventListener('click', () => this._openDialog('programme'));
    document.getElementById('btn-programme-2')?.addEventListener('click', () => this._openDialog('programme'));
    document.getElementById('btn-help')?.addEventListener('click', () => this._openDialog('help'));
    document.getElementById('btn-hide-ui')?.addEventListener('click', () => this.setControlsHidden(true));
    this._bindPhoneLayout();
    document.getElementById('btn-show-ui')?.addEventListener('click', () => this.setControlsHidden(false));
    for (const type of ['pointermove', 'pointerdown', 'keydown']) {
      window.addEventListener(type, () => this._wakeShowButton(), { passive: true });
    }

    document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.closeDialog)?.close());
    });
    // A click on the dimmed backdrop closes the dialog.
    document.querySelectorAll('dialog').forEach((dialog) => {
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog.close();
      });
    });

    const search = document.getElementById('programme-search');
    search?.addEventListener('input', () => this._renderProgramme(search.value));

    // Up and down arrows walk the list of pieces.
    const list = document.getElementById('programme-list');
    list?.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const rows = Array.from(list.querySelectorAll('.piece-row'));
      const idx = rows.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      rows[clamp(idx + (e.key === 'ArrowDown' ? 1 : -1), 0, rows.length - 1)]?.focus();
    });
    search?.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      list?.querySelector('.piece-row')?.focus();
    });
  }

  // =========================================================================
  // PROGRAMME (THE PIECE PICKER)
  // =========================================================================
  _initPlayer() {
    this._renderProgramme('');
    this._syncPlayerUI();
  }

  _pieceById(id) {
    return this.repertoire.find((piece) => piece.id === id) || null;
  }

  /** Pieces in the order the programme prints them: your files, then era by era. */
  _orderedPieces(pieces = this.repertoire) {
    const eras = [...new Set([YOUR_FILES, ...ERAS, ...pieces.map((piece) => piece.era)])];
    return eras.flatMap((era) => pieces.filter((piece) => piece.era === era));
  }

  _renderProgramme(query = '') {
    const list = document.getElementById('programme-list');
    if (!list) return;
    const fold = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const words = fold(query).split(/\s+/).filter(Boolean);
    const matches = this._orderedPieces().filter((piece) => {
      const haystack = fold(`${piece.title} ${piece.catalog || ''} ${piece.composer} ${piece.era}`);
      return words.every((word) => haystack.includes(word));
    });

    list.textContent = '';
    let era = null;
    let composer = null;
    let group = null;
    for (const piece of matches) {
      if (piece.era !== era) {
        era = piece.era;
        composer = null;
        const heading = document.createElement('h3');
        heading.className = 'era-title';
        heading.textContent = era;
        list.appendChild(heading);
      }
      if (piece.composer !== composer) {
        composer = piece.composer;
        const heading = document.createElement('h4');
        heading.className = 'composer-title';
        heading.textContent = composer;
        if (piece.years) {
          const years = document.createElement('span');
          years.textContent = piece.years;
          heading.appendChild(years);
        }
        group = document.createElement('ul');
        list.append(heading, group);
      }
      const item = document.createElement('li');
      item.appendChild(this._buildPieceRow(piece));
      group.appendChild(item);
    }

    const total = this.repertoire.length;
    const count = document.getElementById('programme-count');
    if (count) {
      count.textContent = words.length
        ? `${matches.length} of ${total} pieces match.`
        : `${total} pieces. Choose one to hear it.`;
    }
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'paper-empty';
      empty.textContent = `Nothing matches “${query.trim()}”. Try a composer’s surname, or one word from a title.`;
      list.appendChild(empty);
    }
  }

  _buildPieceRow(piece) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'piece-row';
    row.dataset.pieceId = piece.id;

    const title = document.createElement('span');
    title.className = 'piece-title';
    title.textContent = piece.title;
    if (piece.catalog) {
      const catalog = document.createElement('small');
      catalog.textContent = piece.catalog;
      title.appendChild(catalog);
    }

    const leader = document.createElement('span');
    leader.className = 'piece-leader';
    leader.setAttribute('aria-hidden', 'true');

    const time = document.createElement('span');
    time.className = 'piece-time';
    const clock = document.createElement('span');
    clock.setAttribute('aria-hidden', 'true');
    clock.textContent = formatClock(piece.durationSec);
    const spoken = document.createElement('span');
    spoken.className = 'sr-only';
    spoken.textContent = `, ${spokenDuration(piece.durationSec)}. `;
    time.append(clock, spoken);

    const note = document.createElement('span');
    note.className = 'piece-note';

    row.append(title, leader, time, note);
    this._refreshPieceRow(row, piece);
    row.addEventListener('click', () => {
      document.getElementById('programme')?.close();
      this.playPiece(piece.id);
    });
    return row;
  }

  /** Mark the row of the piece that is playing, and print its note line. */
  _refreshPieceRow(row, piece) {
    const current = piece.id === this.currentPieceId && (this.demoPlaying || this.demoLoading);
    if (current) row.setAttribute('aria-current', 'true');
    else row.removeAttribute('aria-current');
    const parts = [];
    if (current) parts.push(this.demoPaused ? 'Paused' : 'Playing now');
    if (piece.excerpt) parts.push('Excerpt');
    if (piece.credit) parts.push(piece.credit);
    const note = row.querySelector('.piece-note');
    if (note) {
      note.textContent = parts.join('. ');
      note.hidden = parts.length === 0;
    }
  }

  // =========================================================================
  // PLAYER
  // =========================================================================
  _bindPlayerControls() {
    document.getElementById('btn-demo-play')?.addEventListener('click', () => this.togglePlay());
    document.getElementById('btn-demo-prev')?.addEventListener('click', () => this._stepPiece(-1));
    document.getElementById('btn-demo-next')?.addEventListener('click', () => this._stepPiece(1));

    // Dragging the slider only previews the time; the jump happens on release.
    const seek = document.getElementById('demo-seek');
    seek?.addEventListener('input', () => {
      this._seekDragging = true;
      const elapsed = document.getElementById('demo-elapsed');
      if (elapsed) elapsed.textContent = formatClock(parseFloat(seek.value));
    });
    seek?.addEventListener('change', () => {
      this._seekDragging = false;
      this.seekDemo(parseFloat(seek.value));
    });

    const autoplay = document.getElementById('chk-autoplay');
    if (autoplay) {
      autoplay.checked = this.autoplay;
      autoplay.addEventListener('change', () => {
        this.autoplay = autoplay.checked;
        if (!this.autoplay) this._cancelAutoAdvance();
        try {
          localStorage.setItem(AUTOPLAY_KEY, this.autoplay ? '1' : '0');
        } catch {
          // storage refused: the choice lasts for this visit
        }
      });
    }
  }

  /** A piece is sounding, or the next one is about to follow it. */
  _isSounding() {
    return (this.demoPlaying && !this.demoPaused) || this.demoLoading || this._advanceTimer !== null;
  }

  togglePlay() {
    // In the pause between two pieces, the button stops the next one from starting.
    if (this._cancelAutoAdvance()) {
      this._announce('Stopped.');
      return;
    }
    if (this.demoLoading) return;
    if (this.demoPlaying && !this.demoPaused) {
      this.pauseDemo();
      this._announce('Paused.');
    } else if (this.demoPlaying) {
      this._resumeWithAudio();
    } else if (this.currentPieceId) {
      const from = this._resume && this._resume.id === this.currentPieceId ? this._resume.t : 0;
      this.playPiece(this.currentPieceId, from);
    }
  }

  /**
   * Resume a paused piece. After a reload the piece is waiting where it was left and nothing
   * has made a sound yet, so this may be the moment the audio engine starts: like playPiece,
   * it has to begin inside the click or key press.
   */
  async _resumeWithAudio() {
    this.audio.unlockSync();
    this.mediaControls.hold(this.audio.ctx?.sampleRate);
    if (!this.audio.ready) {
      const token = this._playToken;
      try {
        await this._ensureAudio();
      } catch (err) {
        console.error('Could not start the audio engine:', err);
        return;
      }
      if (token !== this._playToken || !this.demoPlaying || !this.demoPaused) return;
    }
    this.resumeDemo();
  }

  /** What the opening screen starts: the piece a reload or a link left waiting, else the opening piece. */
  _playOpeningPiece() {
    if (this.demoPlaying && this.demoPaused) {
      this._resumeWithAudio();
      return;
    }
    const opener = this._pieceById(TOUR_OPENING_PIECE) || this.repertoire[0];
    const id = this._resume?.id ?? opener?.id;
    if (id) this.playPiece(id, this._resume?.id === id ? this._resume.t : 0);
  }

  /**
   * Put back what the last visit, or a link, left: `?piece=<id>` names a piece, and
   * localStorage remembers the piece that was playing and how far it had got. The piece is
   * cued paused at that point (registration included), with its page on the music desk. It
   * does not start by itself: a browser lets nothing sound before a click or a key press.
   */
  async restoreSession(linkedId) {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(RESUME_KEY) || 'null');
    } catch {
      saved = null;
    }
    const linked = linkedId ? this._pieceById(linkedId) : null;
    // A link wins over what was playing last time; the saved second only counts for its own piece.
    const piece = linked || (!linkedId && saved ? this._pieceById(saved.piece) : null);
    if (!piece) return;
    const t = saved && saved.piece === piece.id && Number.isFinite(saved.t) ? Math.max(0, saved.t) : 0;
    this._resume = { id: piece.id, t };
    this.currentPieceId = piece.id;
    this._syncAddress();
    const token = this._playToken;
    try {
      const score = await loadScore(piece.id);
      // Something was started while the score was on its way: that is what the visitor wants.
      if (token !== this._playToken || this.demoPlaying || this.demoLoading) return;
      const from = t < score.duration - 2 ? t : 0;
      this._resume = null;
      this.demoScore = score;
      this.demoPlaying = true;
      this.demoPaused = true;
      this.console3d?.setSheetMusic?.(score, piece);
      this.console3d?.setSheetTime?.(from);
      this._cueScore(from, true, false);
      this._syncPlayerUI();
    } catch (err) {
      console.warn('Could not bring back the last piece:', piece.id, err);
    }
  }

  /** Keep `?piece=` in the address in step with the current piece (other parameters stay). */
  _syncAddress() {
    try {
      const piece = this._pieceById(this.currentPieceId);
      const url = new URL(window.location.href);
      // A file the visitor opened has no address anyone else could use.
      if (piece && piece.era !== YOUR_FILES) url.searchParams.set(PIECE_PARAM, piece.id);
      else url.searchParams.delete(PIECE_PARAM);
      if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
    } catch {
      // an address that cannot be rewritten (a sandboxed frame): the player works without it
    }
  }

  /** Remember the current piece and its position for the next load of the page. */
  _saveResume() {
    if (!this._everPlayed) return; // nothing has been chosen yet
    const piece = this._pieceById(this.currentPieceId);
    if (!piece) return;
    this._lastResumeSaveMs = performance.now();
    try {
      if (piece.era === YOUR_FILES) {
        localStorage.removeItem(RESUME_KEY); // the file itself is gone after a reload
        return;
      }
      let t = 0;
      if (this.demoPlaying) t = this.demoPaused ? this.demoPosSec : (performance.now() - this.demoStartMs) / 1000;
      localStorage.setItem(RESUME_KEY, JSON.stringify({ piece: piece.id, t: Math.max(0, Math.round(t * 10) / 10) }));
    } catch {
      // storage refused (private browsing): a reload starts from the beginning
    }
  }

  _stepPiece(direction) {
    const order = this._orderedPieces();
    if (!order.length) return;
    const idx = order.findIndex((piece) => piece.id === this.currentPieceId);
    const next = order[(idx + direction + order.length) % order.length];
    this.playPiece(next.id);
  }

  /**
   * The piece has run to its end: if playing on is switched on, start the one after it in the
   * programme once the building has had a moment to ring. Returns whether one is on its way.
   * Test signals are left out at both ends, and the programme goes round to its start.
   */
  _queueNextPiece() {
    if (!this.autoplay) return false;
    const current = this._pieceById(this.currentPieceId);
    if (!current || current.era === TEST_ERA) return false;
    const order = this._orderedPieces().filter((piece) => piece.era !== TEST_ERA);
    const idx = order.findIndex((piece) => piece.id === current.id);
    if (idx < 0 || order.length < 2) return false;
    const next = order[(idx + 1) % order.length];
    this._advanceTimer = setTimeout(() => {
      this._advanceTimer = null;
      this.playPiece(next.id);
    }, AUTOPLAY_GAP_MS);
    this._syncPlayerUI();
    return true;
  }

  /** Call off the piece that was about to follow. Returns whether there was one. */
  _cancelAutoAdvance() {
    if (this._advanceTimer === null) return false;
    clearTimeout(this._advanceTimer);
    this._advanceTimer = null;
    this._syncPlayerUI();
    return true;
  }

  /** Load a piece from the catalogue (fetching it if need be) and play it, from the start unless told otherwise. */
  async playPiece(id, fromSec = 0) {
    const piece = this._pieceById(id);
    if (!piece) return;
    const token = ++this._playToken;
    this.stopDemo();
    this._resume = null;
    this.currentPieceId = id;
    this._syncAddress();
    this.demoLoading = true;
    // Still inside the click or key press that asked for the piece, which is the only moment a
    // browser lets the media controls' sound start (see media-controls.js).
    this.audio.unlockSync();
    this.mediaControls.hold(this.audio.ctx?.sampleRate);
    this._syncPlayerUI();
    try {
      const [score] = await Promise.all([piece.score || loadScore(piece.id), this._ensureAudio()]);
      if (token !== this._playToken) return;
      this.demoLoading = false;
      this._startScore(score, fromSec > 0 && fromSec < score.duration - 2 ? fromSec : 0);
      this._announce(`Playing ${piece.title}${piece.composer ? `, ${piece.composer}` : ''}.`);
    } catch (err) {
      if (token !== this._playToken) return;
      this.demoLoading = false;
      this._syncPlayerUI();
      console.error('Could not play piece:', id, err);
      this._toast(`“${piece.title}” could not be loaded. ${err?.message || ''}`.trim());
    }
  }

  /** Start a loaded score. Everything below here is what tools/audio-harness replays. */
  _startScore(score, fromSec = 0) {
    this.stopDemo();
    this.demoScore = score;
    this.demoPlaying = true;
    this.demoPaused = false;
    // The page on the console's music desk shows this piece (not there in the audio harness).
    this.console3d?.setSheetMusic?.(score, this._pieceById?.(score.id) || score);
    this.console3d?.setSheetTime?.(fromSec);
    this._cueScore(fromSec, true, true);
    this._syncPlayerUI?.();
    this._demoTick();
  }

  /**
   * Move the score position to `sec`. With `registration`, the stops, couplers and swell are
   * put in the state the score has reached by then; with `sound`, notes that are being held
   * at that moment start speaking.
   */
  _cueScore(sec, registration, sound) {
    const events = this.demoScore.events;
    const held = new Map();
    let i = 0;
    for (; i < events.length && events[i].t < sec; i++) {
      const ev = events[i];
      if (ev.type === 'on') held.set(`${ev.manual}:${ev.midi}`, ev);
      else if (ev.type === 'off') held.delete(`${ev.manual}:${ev.midi}`);
      else if (registration && ev.type !== 'clapper') this._dispatchScoreEvent(ev);
    }
    if (sound) {
      for (const ev of held.values()) this.noteOn(ev.manual, ev.midi);
    }
    this.demoIndex = i;
    this.demoPosSec = sec;
    this.demoStartMs = performance.now() - sec * 1000;
  }

  _dispatchScoreEvent(ev) {
    if (ev.type === 'on') this.noteOn(ev.manual, ev.midi);
    else if (ev.type === 'off') this.noteOff(ev.manual, ev.midi);
    else if (ev.type === 'preset') this._applyPreset(ev.preset);
    else if (ev.type === 'stops') this._setStops(ev.stops);
    else if (ev.type === 'swell') this._setSwell(ev.value);
    else if (ev.type === 'clapper') this._fireAcousticClapper();
  }

  /** One timer at a time: play everything that is due, then sleep until the next event. */
  _demoTick() {
    if (!this.demoPlaying || this.demoPaused) return;
    const score = this.demoScore;
    const events = score.events;
    const nowSec = (performance.now() - this.demoStartMs) / 1000;
    // Each event is stamped with the moment it should sound on the audio clock, a fixed
    // 120 ms after its place in the score. The worklet holds it until then, so this timer
    // firing late (a slow frame, a busy machine) no longer makes the music stumble.
    const audio = this.audio;
    const timed = typeof audio.scoreEventTime === 'function';
    try {
      while (this.demoIndex < events.length && events[this.demoIndex].t <= nowSec + 0.0005) {
        const ev = events[this.demoIndex++];
        if (timed) audio.scheduleAt = audio.scoreEventTime(this.demoStartMs + ev.t * 1000);
        this._dispatchScoreEvent(ev);
      }
    } finally {
      if (timed) audio.scheduleAt = null;
    }
    // Same half-millisecond tolerance as the events above: the timer below is rounded to whole
    // milliseconds, so without it the last fraction of a millisecond is a zero-delay timer loop.
    if (this.demoIndex >= events.length && nowSec + 0.0005 >= score.duration) {
      this.stopDemo();
      if (!this._queueNextPiece?.()) this._announce?.('The piece has ended.');
      return;
    }
    const nextSec = this.demoIndex < events.length ? events[this.demoIndex].t : score.duration;
    const delayMs = Math.max(0, Math.round(nextSec * 1000 - (performance.now() - this.demoStartMs)));
    this.demoTimers = [setTimeout(() => this._demoTick(), delayMs)];
  }

  _releaseAllNotes() {
    this.activeNotesCount.clear();
    this.console3d.setAllKeysUp?.();
    for (const el of this.keyEls.values()) el.classList.remove('active');
    if (this.audio.ready) this.audio.allNotesOff();
  }

  pauseDemo() {
    if (!this.demoPlaying || this.demoPaused) return;
    this.demoPaused = true;
    this.demoPosSec = (performance.now() - this.demoStartMs) / 1000;
    for (const id of this.demoTimers) clearTimeout(id);
    this.demoTimers = [];
    this._releaseAllNotes();
    this._syncPlayerUI?.();
  }

  resumeDemo() {
    if (!this.demoPlaying || !this.demoPaused) return;
    this.demoPaused = false;
    // Leave the stops as the listener may have changed them; only re-sound the held notes.
    this._cueScore(this.demoPosSec, false, true);
    this._syncPlayerUI?.();
    this._demoTick();
  }

  seekDemo(sec) {
    if (!this.demoPlaying || !this.demoScore) return;
    const target = clamp(sec, 0, Math.max(0, this.demoScore.duration - 0.25));
    for (const id of this.demoTimers) clearTimeout(id);
    this.demoTimers = [];
    this._releaseAllNotes();
    this._cueScore(target, true, !this.demoPaused);
    this._updatePlayerProgress?.(performance.now(), true);
    this._syncMediaControls?.();
    this._demoTick();
  }

  stopDemo() {
    this.demoPlaying = false;
    this.demoPaused = false;
    this.demoIndex = 0;
    this.demoPosSec = 0;
    for (const id of this.demoTimers) clearTimeout(id);
    this.demoTimers = [];
    // Whatever was going to follow the last piece is called off with it.
    clearTimeout(this._advanceTimer);
    this._advanceTimer = null;

    this.activeNotesCount.clear();
    this.console3d.setAllKeysUp?.();
    for (const el of this.keyEls.values()) el.classList.remove('active');
    if (this.audio.ready) this.audio.allNotesOff();
    this._syncPlayerUI?.();
  }

  _syncPlayerUI() {
    const piece = this._pieceById(this.currentPieceId);
    // The pause before the next piece counts as playing: the button there stops it coming.
    const sounding = (this.demoPlaying && !this.demoPaused) || this._advanceTimer !== null;

    const btn = document.getElementById('btn-demo-play');
    if (btn) {
      btn.dataset.state = this.demoLoading ? 'loading' : sounding ? 'playing' : 'stopped';
      // A piece cued at its very start (a link to it) has nothing to resume.
      btn.setAttribute('aria-label', sounding ? 'Pause' : this.demoPaused && this.demoPosSec > 0 ? 'Resume' : 'Play');
      btn.setAttribute('aria-busy', String(this.demoLoading));
    }

    const title = document.getElementById('now-title');
    const composer = document.getElementById('now-composer');
    const started = this.demoPlaying || this.demoLoading;
    if (title && composer) {
      if (piece && (started || this._everPlayed)) {
        setMarqueeText(title, piece.catalog ? `${piece.title}, ${piece.catalog}` : piece.title);
        composer.textContent = this.demoLoading ? 'Loading…' : piece.composer;
      } else {
        setMarqueeText(title, 'Choose a piece');
        composer.textContent = 'or play the keys on the console';
      }
    }
    if (started) this._everPlayed = true;

    const duration = this.demoScore && this.demoPlaying ? this.demoScore.duration : piece?.durationSec || 0;
    const seek = document.getElementById('demo-seek');
    if (seek) {
      seek.max = String(Math.max(1, Math.round(duration)));
      seek.disabled = !this.demoPlaying;
    }
    const total = document.getElementById('demo-total');
    if (total) total.textContent = formatClock(duration);

    document.querySelectorAll('#programme-list .piece-row').forEach((row) => {
      const rowPiece = this._pieceById(row.dataset.pieceId);
      if (rowPiece) this._refreshPieceRow(row, rowPiece);
    });
    this._updatePlayerProgress(performance.now(), true);
    this._syncMediaControls();
  }

  /** Give the lock screen and the media keys the piece, its state and its position. */
  _syncMediaControls() {
    if (!this._everPlayed) return;
    const piece = this._pieceById(this.currentPieceId);
    if (!piece) return;
    const duration = this.demoScore && this.demoPlaying ? this.demoScore.duration : 0;
    const position = !this.demoPlaying ? 0 : this.demoPaused ? this.demoPosSec : (performance.now() - this.demoStartMs) / 1000;
    this.mediaControls.update({
      title: piece.catalog ? `${piece.title}, ${piece.catalog}` : piece.title,
      artist: piece.composer,
      playing: this._isSounding(),
      duration,
      position,
    });
    // Every change of state passes through here (play, pause, seek, stop, the next piece).
    this._saveResume();
  }

  _updatePlayerProgress(now, force = false) {
    if (!force && now - this._lastProgressMs < 250) return;
    this._lastProgressMs = now;
    if (this._seekDragging) return;

    const duration = this.demoScore && this.demoPlaying ? this.demoScore.duration : 0;
    let pos = 0;
    if (this.demoPlaying) {
      pos = this.demoPaused ? this.demoPosSec : (performance.now() - this.demoStartMs) / 1000;
      pos = clamp(pos, 0, duration);
    }
    if (this.demoPlaying) this.console3d?.setSheetTime(pos);
    if (this.demoPlaying && !this.demoPaused && now - this._lastResumeSaveMs > RESUME_SAVE_EVERY_MS) this._saveResume();
    const seek = document.getElementById('demo-seek');
    if (seek) {
      const value = String(Math.round(pos));
      if (seek.value !== value) seek.value = value;
      seek.setAttribute('aria-valuetext', `${spokenDuration(pos)} of ${spokenDuration(duration)}`);
      syncRangeFill(seek);
    }
    const elapsed = document.getElementById('demo-elapsed');
    if (elapsed) elapsed.textContent = formatClock(pos);
    // The phone layout's small player draws its progress as a line.
    document.getElementById('player')?.style.setProperty('--progress', duration > 0 ? `${((pos / duration) * 100).toFixed(1)}%` : '0%');
  }

  // =========================================================================
  // OPENING SCREEN AND TOUR
  // =========================================================================
  _bindOpeningAndTour() {
    document.getElementById('btn-begin-tour')?.addEventListener('click', () => {
      this._dismissOpening();
      this.startTour();
    });
    document.getElementById('btn-begin-skip')?.addEventListener('click', () => {
      this._dismissOpening();
      this._rememberTourSeen();
      // Nobody should arrive in a silent building: of the first visitors from Hacker News,
      // four in five never heard a note. The click that enters is the gesture audio needs,
      // so the opening piece starts here as it does on the tour.
      this._playOpeningPiece();
      document.getElementById('btn-demo-play')?.focus({ preventScroll: true });
    });
    document.getElementById('tour-next')?.addEventListener('click', () => this._goToTourStep(this.tourStep + 1));
    document.getElementById('tour-back')?.addEventListener('click', () => this._goToTourStep(this.tourStep - 1));
    document.getElementById('tour-end')?.addEventListener('click', () => this._endTour());
    document.getElementById('btn-replay-tour')?.addEventListener('click', () => {
      document.getElementById('help')?.close();
      this.startTour();
    });
  }

  /** The scene is built: turn the loader into the welcome. */
  showWelcome() {
    const opening = document.getElementById('opening');
    if (!opening) return;
    // The lights come up behind the welcome while its backdrop thins; nothing on it moves.
    opening.dataset.state = 'ready';
    stopLoaderBreathing();
    document.getElementById('opening-status').textContent = '';
    this.fadeLightsUp(prefersReducedMotion() ? 0.8 : 3.2);
    document.getElementById('btn-begin-tour')?.focus({ preventScroll: true });
    this._openScoreOnDesk();
  }

  _dismissOpening({ instant = false } = {}) {
    stopLoaderBreathing();
    // No welcome (a returning visitor): the scene itself fades in from black.
    this.fadeLightsUp(instant ? 0 : prefersReducedMotion() ? 0.8 : 2.4);
    this.openingActive = false;
    const opening = document.getElementById('opening');
    if (opening) opening.dataset.state = 'gone';
    document.querySelector('.ui')?.removeAttribute('inert');
    document.querySelector('main')?.removeAttribute('inert');
    this._openScoreOnDesk();
  }

  /**
   * Before anything has been played, open the first piece on the console's music desk, so the
   * page there is never blank. Fetching it now also means it starts sooner when asked for.
   */
  _openScoreOnDesk() {
    if (this._deskScoreAsked) return;
    this._deskScoreAsked = true;
    const piece = this._pieceById(TOUR_OPENING_PIECE) || this.repertoire[0];
    if (!piece) return;
    Promise.resolve(piece.score || loadScore(piece.id))
      .then((score) => {
        // Not if a piece is on the desk already, or one from the last visit is on its way there.
        if (!this.demoScore && !this._resume) this.console3d?.setSheetMusic(score, piece);
      })
      .catch(() => {});
  }

  _rememberTourSeen() {
    try {
      localStorage.setItem(TOUR_SEEN_KEY, '1');
    } catch {
      // Private browsing may refuse storage; the tour simply shows again next time.
    }
  }

  _tourSteps() {
    const steps = [
      {
        title: 'Listen from the nave',
        text: 'You are standing on the nave floor, and the organ is up in the west gallery. This is Bach’s Toccata in D minor. None of it is recorded: the pipes, the wind that feeds them and the ring of the stone are being worked out as you listen.',
        enter: () => {
          this._setCameraView('nave', false);
          const opener = this._pieceById(TOUR_OPENING_PIECE) || this.repertoire[0];
          if (opener && !(this.demoPlaying && this.currentPieceId === opener.id)) this.playPiece(opener.id);
          else if (this.demoPaused) this.resumeDemo();
        },
      },
      {
        title: 'Walk about',
        text: 'Drag to look around, and walk with the arrow keys. Head for the altar: the pipes grow distant while the building keeps ringing, because your ears are wherever you stand.',
        enter: () => {
          if (this.currentView === 'console') this._setCameraView('nave', false);
        },
      },
      {
        title: 'Sit at the console',
        text: 'This is the organist’s bench, and the music has stopped so you can play. Click the keys and pedals, or use your computer keyboard: the row from A to L plays the white notes. The knobs at either side are the stops. Pull a few and the sound changes.',
        enter: () => {
          this._cancelAutoAdvance();
          this.pauseDemo();
          this._setCameraView('console', false);
        },
      },
      {
        title: 'Rebuild the cathedral',
        text: 'The Acoustics panel is open on the right. Drag “Nave length” and the echo is traced again for the new building. When you are done, the programme at the bottom has the rest of the music.',
        enter: () => {
          this._setCameraView('nave', false);
          this._setDrawerOpen('drawer-acoustics', true);
          if (this.demoPaused) this.resumeDemo();
        },
      },
    ];
    // The same tour in the words of a touch screen and of the phone layout.
    if (window.matchMedia('(pointer: coarse)').matches) {
      steps[1].text = 'Drag to look around, and pinch with two fingers to walk. Console, Nave, Pipes and Altar at the top take you straight there. Head for the altar: the pipes grow distant while the building keeps ringing, because your ears are wherever you stand.';
      steps[2].text = 'This is the organist’s bench, and the music has stopped so you can play. Tap the keys and pedals, or open Keyboard for larger ones. The knobs at either side are the stops. Pull a few and the sound changes.';
    }
    if (window.matchMedia(NARROW_SCREEN).matches) {
      steps[3].text = 'The Acoustics panel is open below. Drag “Nave length” and the echo is traced again for the new building. When you are done, tap the title above the tab bar for the rest of the music.';
    }
    return steps;
  }

  startTour() {
    this._goToTourStep(0);
  }

  _goToTourStep(index) {
    const steps = this._tourSteps();
    if (index >= steps.length) {
      this._endTour();
      return;
    }
    const step = steps[clamp(index, 0, steps.length - 1)];
    this.tourStep = clamp(index, 0, steps.length - 1);

    const card = document.getElementById('tour');
    if (!card) return;
    card.hidden = false;
    document.getElementById('tour-step').textContent = `Step ${this.tourStep + 1} of ${steps.length}`;
    document.getElementById('tour-title').textContent = step.title;
    document.getElementById('tour-text').textContent = step.text;
    document.getElementById('tour-back').hidden = this.tourStep === 0;
    document.getElementById('tour-next').textContent = this.tourStep === steps.length - 1 ? 'Finish' : 'Next';
    step.enter();
    document.getElementById('tour-title').focus({ preventScroll: true });
  }

  _endTour() {
    this.tourStep = -1;
    const card = document.getElementById('tour');
    if (card) card.hidden = true;
    this._rememberTourSeen();
    this._announce('The tour is over. Help, in the top bar, lists every shortcut.');
    document.getElementById('btn-programme')?.focus({ preventScroll: true });
  }
}

/** Light the loader's pipes up to `fraction` and show what is being built. */
/** End the loader's slow pulse at the end of its current cycle, so it never cuts mid-way. */
function stopLoaderBreathing() {
  const pipes = document.querySelector('#opening .loader-pipes.breathing');
  if (!pipes) return;
  const stop = () => pipes.classList.remove('breathing');
  pipes.addEventListener('animationiteration', stop, { once: true });
  setTimeout(stop, 3200);
}

// The pipes light one after another at a steady pace, however unevenly the stages finish.
// Each pipe is given its start time as a transition delay, so the browser can carry the
// sequence on by itself while the next stage keeps the page busy.
const PIPE_STAGGER_MS = 110;
let pipeClockMs = 0;

function setLoaderStage(fraction, text) {
  const pipes = document.querySelectorAll('#opening .lp');
  const lit = Math.round(fraction * pipes.length);
  const now = performance.now();
  pipes.forEach((pipe, i) => {
    if (i >= lit || pipe.classList.contains('lit')) return;
    pipeClockMs = Math.max(now, pipeClockMs + PIPE_STAGGER_MS);
    pipe.style.transitionDelay = `${Math.round(pipeClockMs - now)}ms`;
    pipe.classList.add('lit');
  });
  const status = document.getElementById('opening-status');
  if (status && text) status.textContent = text;
}

function showLoaderError(err) {
  console.error(err);
  const status = document.getElementById('opening-status');
  if (!status) return;
  const noWebGL = /webgl/i.test(String(err?.message || err));
  status.textContent = noWebGL
    ? 'This needs WebGL 2, and this browser or device did not provide it. A current Chrome, Firefox, Safari or Edge on a computer with a graphics chip should work.'
    : `The scene could not be built (${err?.message || 'unknown error'}). Reloading the page sometimes helps.`;
  status.classList.add('is-error');
}

window.addEventListener('DOMContentLoaded', async () => {
  const q = new URLSearchParams(window.location.search);
  const app = new CathedralOrganApp();
  window.__organApp = app;

  try {
    await app.boot(setLoaderStage);
  } catch (err) {
    showLoaderError(err);
    return;
  }

  // Dev / screenshot hooks (any of these also skips the welcome):
  //   ?view=console|nave|pipes|altar   start at a camera preset
  //   ?cam=x,y,z,lx,ly,lz              start at an arbitrary pose (position + look-at, meters)
  //   ?hud=0                           hide the interface
  //   ?intro=0                         skip the welcome and tour; ?intro=1 always shows them
  // And one for everybody: ?piece=<id> opens that piece (see restoreSession).
  app.restoreSession(q.get(PIECE_PARAM));
  // The frame loop saves the position while a piece plays; a hidden tab has no frames, and a
  // reload should find the second the piece had really reached.
  window.addEventListener('pagehide', () => app._saveResume());
  document.addEventListener('visibilitychange', () => { if (document.hidden) app._saveResume(); });
  const view = q.get('view');
  if (view) app._setCameraView(view, true);
  const cam = (q.get('cam') || '').split(',').map(Number);
  if (cam.length === 6 && cam.every(Number.isFinite)) {
    const [x, y, z, lx, ly, lz] = cam;
    const dx = lx - x;
    const dy = ly - y;
    const dz = lz - z;
    const len = Math.hypot(dx, dy, dz) || 1;
    app.camPos.set(x, y, z);
    app.camTargetPos.copy(app.camPos);
    app.camYaw = app.camTargetYaw = Math.atan2(-dx / len, -dz / len);
    app.camPitch = app.camTargetPitch = Math.asin(clamp(dy / len, -0.98, 0.98));
    app._applyCameraTransform();
  }
  if (q.get('hud') === '0') {
    const ui = document.querySelector('.ui');
    if (ui) ui.style.display = 'none';
  }

  let tourSeen = false;
  try {
    tourSeen = localStorage.getItem(TOUR_SEEN_KEY) === '1';
  } catch {
    tourSeen = false;
  }
  const devSkip = q.has('view') || q.has('cam') || q.get('hud') === '0' || q.get('intro') === '0';
  if (q.get('intro') !== '1' && (devSkip || tourSeen)) app._dismissOpening({ instant: devSkip });
  else app.showWelcome();
});
