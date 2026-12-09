/**
 * 3D Physical Acoustic Wavefront Propagation & Interactive Scrubbable Acoustic Explainer
 *
 * Replaces arbitrary particle effects with physically grounded 3D acoustic wave
 * propagation obeying R(t) = c * t (c = 343.0 m/s):
 *
 *  1. Live Play Mode:
 *     - Launches Fresnel-shaded translucent 3D spherical acoustic pressure wavefronts
 *       directly from the exact sounding pipe-zone origin in the West Gallery.
 *     - Clipped in GLSL to the exact Gothic cathedral interior SDF (nave, pointed
 *       ribbed vault, transept crossing, East Apse) with a luminous pressure-contour
 *       intersection band right where the wavefront slices across the stone masonry!
 *     - Triggers flush surface-normal contact ripples when waves strike key walls/vaults.
 *
 *  2. Interactive Acoustic Explainer Mode (100% deterministic for any scrubbed t in [0, 0.85s]):
 *     - Layer A: Exact-radius primary expanding acoustic pressure sphere(s) (R = 343 * t)
 *                with Gothic masonry intersection contours.
 *     - Layer B: Flush surface-normal impact ripple rings at every traced bounce hit
 *                (color-coded by bounce order: 1st gold, 2nd coral, 3rd+ violet/cerulean).
 *     - Layer C: Secondary Huygens reflected wavefront hemispheres expanding back off
 *                key architectural surfaces (walls, vault, floor, piers, apse) at R_k = 343*(t - t_hit).
 *     - Layer D: Causal raycasted propagation paths truncated at exact d <= 343 * t,
 *                luminous leading wavefront tip orbs, and a pulsing cyan Listener Ear Arrival Halo.
 *
 *  3. Synced Echogram / Impulse Response Timeline Canvas Renderer (`renderExplainerTimeline`)
 *     & live educational physics callout (`getExplainerStatus`).
 */

import * as THREE from 'three';
import { ZONE_IDS, getZonePositions } from '../pipe-layout.js';

export const SPEED_OF_SOUND = 343.0; // m/s at ~20 C

const DEFAULT_CATHEDRAL = {
  length: 62,
  width: 18,
  vaultHeight: 24,
  loftY: 7.4,
  loftDepth: 5.4,
  listenerX: 0.0,
  listenerY: 1.65,
  listenerZ: 28.0,
};

const MATERIAL_LABELS = {
  limestone: 'Gothic Limestone Wall',
  vault: 'Ribbed Stone Vault',
  marble: 'Marble Nave Floor',
  oak_pews: 'Carved Oak Pews',
  stained_glass: 'Stained Glass Lancet',
  stone_pier: 'Clustered Stone Pier',
  wood_organ: 'Oak Organ Case & Loft',
};

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

// Scratch objects (zero per-frame GC allocations)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vN = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _col = new THREE.Color();

// Bounce-order palette
const COL_DIRECT = new THREE.Color(0x38f2ff);     // Luminous cyan
const COL_ORDER_0 = new THREE.Color(0xffd46b);    // Warm gold (emission -> 1st surface)
const COL_ORDER_1 = new THREE.Color(0xffa838);    // Amber-gold (1st reflection)
const COL_ORDER_2 = new THREE.Color(0xff5a6e);    // Coral-crimson (2nd reflection)
const COL_ORDER_3 = new THREE.Color(0x8a7dff);    // Violet-cerulean (3rd+ reflection)
const COL_ORDER_4 = new THREE.Color(0x4bc3ff);    // Deep cerulean (high-order diffuse)

// Primary wavefront palette
const COL_WAVE_PRIMARY = new THREE.Color(0xffcf6e);
const COL_WAVE_INTERSECT = new THREE.Color(0xfff2c6);
const COL_HUYGENS_1 = new THREE.Color(0xff9b38);
const COL_HUYGENS_1_WALL = new THREE.Color(0xffdfa0);
const COL_HUYGENS_2 = new THREE.Color(0xf05a8e);
const COL_HUYGENS_2_WALL = new THREE.Color(0xffb8d4);
const COL_HUYGENS_APSE = new THREE.Color(0x4be6ff);
const COL_HUYGENS_APSE_WALL = new THREE.Color(0xc2f8ff);

// ============================================================================
// CUSTOM GLSL SHADERS
// ============================================================================

const WAVEFRONT_SPHERE_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  void main() {
    vLocalDir = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    // Spheres & hemispheres are uniformly scaled, so mat3(modelMatrix) preserves unit normals cleanly
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const WAVEFRONT_SPHERE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uIntersectColor;
  uniform float uOpacity;
  uniform float uRadius;
  uniform float uIsHemisphere;
  uniform float uTime;
  uniform vec4 uBoundsA; // x: halfW, y: halfTransept, z: vaultHeight, w: length
  uniform vec4 uBoundsB; // x: zTranseptStart, y: zTranseptEnd, z: zApseStart, w: wallBandStrength

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalDir;

  // Signed distance inside the Gothic cathedral interior (>0 inside, <0 outside)
  float cathedralInteriorDist(vec3 p) {
    float halfW = uBoundsA.x;
    float halfTransept = uBoundsA.y;
    float vaultH = uBoundsA.z;
    float len = uBoundsA.w;

    float zT0 = uBoundsB.x;
    float zT1 = uBoundsB.y;
    float zApse = uBoundsB.z;

    // Smooth lateral widening in the North/South Transept crossing
    float inTransept = smoothstep(zT0 - 0.65, zT0 + 0.65, p.z)
                     * (1.0 - smoothstep(zT1 - 0.65, zT1 + 0.65, p.z));
    float activeHalfW = mix(halfW, halfTransept, inTransept);

    // Smooth East Apse 5-sided / curved taper beyond zApse
    float apseSpan = max(1.0, len - zApse);
    float apseT = clamp((p.z - zApse) / apseSpan, 0.0, 1.0);
    float apseFactor = sqrt(max(0.05, 1.0 - apseT * apseT * 0.90));
    float inApse = smoothstep(zApse - 0.5, zApse + 0.5, p.z);
    activeHalfW = mix(activeHalfW, halfW * apseFactor, inApse);

    float dX = activeHalfW - abs(p.x);
    float dZ = min(p.z, len - p.z);

    // Gothic pointed-arch ribbed vault profile
    float springY = vaultH * 0.56;
    float uNave = clamp(abs(p.x) / max(0.5, halfW), 0.0, 1.0);
    float naveCeil = springY + (vaultH - springY) * pow(1.0 - uNave, 0.72);

    // Transept cross-vault ceiling along Z for transept arms (|x| > halfW)
    float zTMid = 0.5 * (zT0 + zT1);
    float zTHalf = max(1.0, 0.5 * (zT1 - zT0));
    float uTrans = clamp(abs(p.z - zTMid) / zTHalf, 0.0, 1.0);
    float transCeil = springY + (vaultH * 0.93 - springY) * pow(1.0 - uTrans, 0.72);

    float inTranseptArm = smoothstep(halfW - 0.65, halfW + 0.65, abs(p.x));
    float ceilY = mix(naveCeil, transCeil, inTranseptArm * inTransept);
    ceilY -= apseT * apseT * (vaultH * 0.14);

    float dFloor = p.y;
    float dCeil = ceilY - p.y;

    return min(min(dX, dZ), min(dFloor, dCeil));
  }

  void main() {
    float dInt = cathedralInteriorDist(vWorldPos);
    if (dInt < -0.06) discard;

    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = abs(dot(N, V));

    // Luminous grazing Fresnel rim, nearly transparent center so architecture stays crystal clear
    float fresnel = pow(1.0 - ndotv, 2.25);
    float shell = 0.032 + fresnel * 0.68;

    // Glowing pressure-intersection contour right along the stone walls, floor, ribs & East Apse!
    float dPos = max(0.0, dInt);
    float wallBand = exp(-dPos * 3.1);
    float crispContour = exp(-dPos * 13.5);
    float wallStrength = uBoundsB.w;

    // Delicate physical pressure wave-crest harmonic modulation
    float waveMod = 0.90 + 0.10 * sin(uRadius * 1.15 - uTime * 2.8 + vLocalDir.y * 5.0);

    // Smoothly feather the equator rim of reflected Huygens hemispheres
    float hemiMask = mix(1.0, smoothstep(0.0, 0.20, vLocalDir.y), uIsHemisphere);

    float contourGlow = (wallBand * 0.62 + crispContour * 1.18) * wallStrength;
    float alpha = (shell * waveMod + contourGlow) * uOpacity * hemiMask;

    if (alpha < 0.004) discard;

    vec3 col = mix(uColor, uIntersectColor, clamp(wallBand * 0.78 + crispContour * 0.55, 0.0, 1.0));
    col += uIntersectColor * (crispContour * 0.55 * wallStrength);

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
  }
`;

const SURFACE_RIPPLE_VERT = /* glsl */ `
  varying vec2 vQuad;
  void main() {
    vQuad = position.xy; // [-1, 1]
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SURFACE_RIPPLE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uProgress; // 0..1 normalized lifetime
  uniform float uOpacity;

  varying vec2 vQuad;

  void main() {
    float r = length(vQuad);
    if (r > 1.0) discard;

    // Primary sharp expanding wavefront ring on the masonry surface
    float primaryPos = 0.84;
    float ring1 = exp(-pow((r - primaryPos) / 0.085, 2.0));

    // Secondary harmonic acoustic trailing wavelet
    float ring2 = exp(-pow((r - 0.52) / 0.10, 2.0)) * 0.45 * (1.0 - uProgress * 0.55);

    // Crisp central impact point that gleams briefly on contact
    float core = exp(-r * r * 36.0) * (1.0 - smoothstep(0.0, 0.55, uProgress));

    float edgeFade = smoothstep(1.0, 0.92, r);
    float intensity = (ring1 + ring2 + core * 0.95) * edgeFade;
    float alpha = intensity * uOpacity;

    if (alpha < 0.004) discard;

    // Hot luminous white-gold crest at ring peak
    vec3 hotCol = mix(uColor, vec3(1.0, 0.97, 0.90), clamp(ring1 * 0.55 + core * 0.7, 0.0, 1.0));
    gl_FragColor = vec4(hotCol, clamp(alpha, 0.0, 0.95));
  }
`;

const WAVEFRONT_TIP_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    float dist = max(1.2, -mvPos.z);
    gl_PointSize = clamp(aSize * (290.0 / dist), 3.0, 26.0);
  }
`;

const WAVEFRONT_TIP_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d2 = dot(p, p);
    if (d2 > 1.0) discard;

    float core = exp(-d2 * 10.5);
    float halo = exp(-d2 * 3.2) * 0.55;
    float alpha = (core + halo) * vAlpha;
    if (alpha < 0.005) discard;

    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.95), core * 0.75);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

// ============================================================================
// UTILITY HELPERS
// ============================================================================

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function normalizeBounds(cathedralParams) {
  const p = { ...DEFAULT_CATHEDRAL, ...(cathedralParams || {}) };
  const length = clamp(Number(p.length) || 62, 24, 120);
  const width = clamp(Number(p.width) || 18, 10, 40);
  const vaultHeight = clamp(Number(p.vaultHeight) || 24, 10, 48);
  const loftY = typeof p.loftY === 'number' ? p.loftY : 7.4;
  const loftDepth = typeof p.loftDepth === 'number' ? p.loftDepth : 5.4;
  const halfW = width * 0.5;
  const halfTransept = Math.min(halfW * 1.85, halfW + 11.0);

  return {
    length,
    width,
    vaultHeight,
    loftY,
    loftDepth,
    halfW,
    halfTransept,
    zTranseptStart: length * 0.58,
    zTranseptEnd: length * 0.78,
    zApseStart: length * 0.88,
    listenerPos: [
      typeof p.listenerX === 'number' ? p.listenerX : 0.0,
      typeof p.listenerY === 'number' ? p.listenerY : 1.65,
      typeof p.listenerZ === 'number' ? p.listenerZ : Math.min(28.0, length * 0.45),
    ],
  };
}

function inferInwardNormal(pos, prevPos, nextPos, bounds) {
  // Prefer exact geometric reflection bisector if both incoming & outgoing rays exist
  if (prevPos && nextPos) {
    const inX = pos[0] - prevPos[0];
    const inY = pos[1] - prevPos[1];
    const inZ = pos[2] - prevPos[2];
    const inLen = Math.hypot(inX, inY, inZ);

    const outX = nextPos[0] - pos[0];
    const outY = nextPos[1] - pos[1];
    const outZ = nextPos[2] - pos[2];
    const outLen = Math.hypot(outX, outY, outZ);

    if (inLen > 1e-4 && outLen > 1e-4) {
      const bx = outX / outLen - inX / inLen;
      const by = outY / outLen - inY / inLen;
      const bz = outZ / outLen - inZ / inLen;
      const bLen = Math.hypot(bx, by, bz);
      if (bLen > 0.12) {
        return [bx / bLen, by / bLen, bz / bLen];
      }
    }
  }

  // Fallback: nearest cathedral interior boundary inward normal
  const [x, y, z] = pos;
  const dFloor = Math.abs(y);
  const dCeil = Math.abs(bounds.vaultHeight - y);
  const activeHalfW =
    z >= bounds.zTranseptStart && z <= bounds.zTranseptEnd ? bounds.halfTransept : bounds.halfW;
  const dLeft = Math.abs(x + activeHalfW);
  const dRight = Math.abs(activeHalfW - x);
  const dWest = Math.abs(z);
  const dEast = Math.abs(bounds.length - z);

  const minD = Math.min(dFloor, dCeil, dLeft, dRight, dWest, dEast);
  if (minD === dFloor) return [0, 1, 0];
  if (minD === dCeil) {
    const nx = -Math.sign(x) * 0.38;
    const ny = -0.92;
    const len = Math.hypot(nx, ny);
    return [nx / len, ny / len, 0];
  }
  if (minD === dLeft) return [1, 0, 0];
  if (minD === dRight) return [-1, 0, 0];
  if (minD === dWest) return [0, 0, 1];
  return [0, 0, -1];
}

function inferMaterialKey(pos, normal, bounds) {
  const [x, y, z] = pos;
  const ny = normal ? normal[1] : 0;
  if (y < 0.75 || ny > 0.72) return 'marble';
  if (y > bounds.vaultHeight * 0.60 || ny < -0.55) return 'vault';
  if (z > bounds.zApseStart && y > 4.0) return 'stained_glass';
  if (z < bounds.loftDepth + 1.2 && y >= bounds.loftY - 0.8) return 'wood_organ';
  const activeHalfW =
    z >= bounds.zTranseptStart && z <= bounds.zTranseptEnd ? bounds.halfTransept : bounds.halfW;
  if (Math.abs(x) < activeHalfW * 0.74 && y < bounds.vaultHeight * 0.56) return 'stone_pier';
  return 'limestone';
}

function classifyArchitecturalRegion(hit, bounds) {
  const [x, y, z] = hit.pos;
  const [nx, ny, nz] = hit.normal;
  if (z > bounds.length * 0.80 && nz < -0.25) return 'apse';
  if (y > bounds.vaultHeight * 0.58 || ny < -0.45) return 'vault';
  if (y < 1.1 && ny > 0.5) return 'floor';
  if (Math.abs(x) > bounds.halfW * 0.96) return x < 0 ? 'transept_left' : 'transept_right';
  if (Math.abs(x) > bounds.halfW * 0.72) return x < 0 ? 'wall_left' : 'wall_right';
  return 'pier';
}

function colorForOrder(order, targetColor) {
  if (order <= 0) return targetColor.copy(COL_ORDER_0);
  if (order === 1) return targetColor.copy(COL_ORDER_1);
  if (order === 2) return targetColor.copy(COL_ORDER_2);
  if (order === 3) return targetColor.copy(COL_ORDER_3);
  return targetColor.copy(COL_ORDER_4);
}

function colorForLiveFrequency(freqHint, zoneIndex, targetColor) {
  if (typeof freqHint === 'number' && Number.isFinite(freqHint) && freqHint > 0) {
    if (freqHint < 155) return targetColor.setHex(0xff9f36); // Deep 32'/16' Pedal amber-bronze
    if (freqHint < 520) return targetColor.setHex(0xffd770); // Great Principal warm gold
    if (freqHint < 1200) return targetColor.setHex(0xffe9a8); // Bright 4'/2' champagne
    return targetColor.setHex(0x8be8ff); // High Mixture / Swell crystalline silver-cyan
  }
  // Fallback by organ division zone
  if (zoneIndex === 0 || zoneIndex === 4) return targetColor.setHex(0xffa43b); // Pedal towers
  if (zoneIndex === 2) return targetColor.setHex(0x8ee6ff); // Recessed Swell box
  return targetColor.setHex(0xffd873); // Great chests
}

// ============================================================================
// DYNAMIC ARCHITECTURAL MILESTONES
// ============================================================================

export function computeArchitecturalMilestones(raycastResult, cathedralParams, parsedData = null) {
  const bounds = normalizeBounds(cathedralParams);
  const zones = getZonePositions(cathedralParams);
  const refOrgan = zones[2] ? zones[2].pos : [0, 10.8, 4.2];
  const listener = bounds.listenerPos;

  const directDist = Math.hypot(
    listener[0] - refOrgan[0],
    listener[1] - refOrgan[1],
    listener[2] - refOrgan[2]
  );

  // Use measured raycast direct arrival if present, else exact Euclidean d/c
  let tDirect = directDist / SPEED_OF_SOUND;
  if (raycastResult && typeof raycastResult.directDelayMs === 'number' && raycastResult.directDelayMs > 1) {
    tDirect = raycastResult.directDelayMs / 1000;
  } else if (parsedData && parsedData.minDirectSec > 0.001) {
    tDirect = parsedData.minDirectSec;
  }

  // First architectural reflection (nearest vault/wall/gallery impact)
  let tFirstBounce = Math.min(bounds.vaultHeight - refOrgan[1], bounds.halfW, refOrgan[1]) / SPEED_OF_SOUND;
  if (parsedData && parsedData.earliestBounceSec > 0.002 && parsedData.earliestBounceSec < tDirect * 1.4) {
    tFirstBounce = parsedData.earliestBounceSec;
  }
  tFirstBounce = clamp(tFirstBounce, 0.008, Math.max(0.02, tDirect * 0.72));

  // Early nave wall & clustered pier reflections arriving at listener (~25-45 ms after direct)
  let tEarly = tDirect + 0.038;
  if (parsedData && parsedData.earlyMedianSec > tDirect + 0.012 && parsedData.earlyMedianSec < tDirect + 0.10) {
    tEarly = parsedData.earlyMedianSec;
  }

  // East Apse wall impact & return
  const distToApse = Math.max(12, bounds.length - refOrgan[2]);
  const tApseImpact = distToApse / SPEED_OF_SOUND;

  // East Apse back-wall return / dense diffuse cathedral reverb onset
  const distApseToListener = Math.max(6, Math.abs(bounds.length - listener[2]));
  const tApseReturn = (distToApse + distApseToListener) / SPEED_OF_SOUND;
  const tDiffuse = clamp(Math.max(tApseReturn + 0.09, tDirect + 0.24), 0.26, 0.56);

  const milestones = [
    {
      id: 'emission',
      shortLabel: 'Emit',
      label: 'Pipe Mouth Emission',
      timeSec: 0.0,
      timeMs: 0,
      color: '#ffd46b',
      description:
        'Compressed windsheet oscillation radiates spherical acoustic pressure waves outward at 343 m/s from the West Gallery organ pipes.',
    },
    {
      id: 'first_bounce',
      shortLabel: 'Vault/Wall',
      label: 'First Vault & Gallery Reflection',
      timeSec: Number(tFirstBounce.toFixed(4)),
      timeMs: Math.round(tFirstBounce * 1000),
      color: '#ffa838',
      description:
        'The expanding wavefront strikes the nearest ribbed vault stone and nave walls, launching secondary Huygens reflected domes back into the space.',
    },
    {
      id: 'direct_arrival',
      shortLabel: 'Direct',
      label: 'Direct Sound Arrival at Listener',
      timeSec: Number(tDirect.toFixed(4)),
      timeMs: Math.round(tDirect * 1000),
      color: '#38f2ff',
      description: `Unobstructed spherical pressure front reaches the listener (${directDist.toFixed(1)} m away), establishing crisp binaural localization & initial transient clarity.`,
    },
    {
      id: 'early_reflections',
      shortLabel: 'Early Refl.',
      label: 'Nave Wall & Pier Early Reflections',
      timeSec: Number(tEarly.toFixed(4)),
      timeMs: Math.round(tEarly * 1000),
      color: '#ff7a59',
      description:
        '1st- and 2nd-order reflections off the limestone nave walls, clustered stone piers, and ribbed vault arrive within the 80 ms clarity window (C80), creating spatial envelopment.',
    },
    {
      id: 'apse_impact',
      shortLabel: 'East Apse',
      label: 'East Apse Back-Wall Impact',
      timeSec: Number(tApseImpact.toFixed(4)),
      timeMs: Math.round(tApseImpact * 1000),
      color: '#ff5a82',
      description: `The primary acoustic shell reaches the ${bounds.length.toFixed(0)} m East Apse stained glass & stone choir, reflecting a monumental return wave back down the nave.`,
    },
    {
      id: 'diffuse_reverb',
      shortLabel: 'Diffuse',
      label: 'Diffuse Cathedral Reverberation',
      timeSec: Number(tDiffuse.toFixed(4)),
      timeMs: Math.round(tDiffuse * 1000),
      color: '#9b82ff',
      description:
        'Intersecting 3rd+ order Huygens wavefronts from the East Apse, transept wings, and stone vaults merge into the lush, enveloping Gothic reverberation tail.',
    },
  ];

  // Ensure strictly monotonic ordering for unusual tiny/huge listener positions
  milestones.sort((a, b) => a.timeSec - b.timeSec);
  return milestones;
}

// ============================================================================
// MAIN WAVEFRONT VISUALIZER CLASS
// ============================================================================

export class WavefrontVisualizer {
  constructor(cathedralParams = {}) {
    this.bounds = normalizeBounds(cathedralParams);
    this.cathedralParams = { ...DEFAULT_CATHEDRAL, ...(cathedralParams || {}) };
    this.zonePositions = getZonePositions(this.cathedralParams);

    this.group = new THREE.Group();
    this.group.name = 'AcousticWavefrontVisualizer';

    // Mode & timeline state
    this.explainerMode = false;
    this.explainerTime = 0.0;
    this.maxExplainerTime = 0.85;
    this.sourceFilter = 'all'; // 'all' | 0 | 1 | 2 | 3 | 4
    this.liveRaysVisible = false;
    this.liveTimeScale = 1.0 / 6.0; // Gentle ~1/6x visual speed in live play (~57.2 m/s)
    this._elapsed = 0.0;
    this._explainerDirty = true;

    // Parsed raycast state
    this.raycastResult = null;
    this.parsedRays = [];
    this.allHits = [];
    this.huygensCandidates = [];
    this.listenerArrivals = [];
    this.liveBounceTargetsByZone = [[], [], [], [], []];
    this.milestones = computeArchitecturalMilestones(null, this.cathedralParams, null);

    // Shared Three.js geometries
    this._geoLiveSphere = new THREE.SphereGeometry(1, 36, 24);
    this._geoExplainerSphere = new THREE.SphereGeometry(1, 48, 32);
    this._geoHuygensDome = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
    this._geoRippleQuad = new THREE.PlaneGeometry(2, 2);

    // Sub-groups for crisp mode toggling
    this._liveGroup = new THREE.Group();
    this._liveGroup.name = 'LiveWavefronts';
    this.group.add(this._liveGroup);

    this._explainerGroup = new THREE.Group();
    this._explainerGroup.name = 'AcousticExplainer';
    this._explainerGroup.visible = false;
    this.group.add(this._explainerGroup);

    // Optional live-mode static ray overlay group (when user toggles "3D Acoustic Rays")
    this._liveRaysGroup = new THREE.Group();
    this._liveRaysGroup.name = 'LiveAcousticRays';
    this._liveRaysGroup.visible = false;
    this.group.add(this._liveRaysGroup);

    // Build all GPU pools once (zero runtime allocation)
    this._initLivePool();
    this._initExplainerPrimarySpheres();
    this._initExplainerHuygensDomes();
    this._initRipplePools();
    this._initCausalRaysAndTips();
    this._initListenerBeacon();
    this._initLiveRaysOverlay();

    // Populate synthetic architectural bounce targets so live ripples & explainer work immediately
    this._buildFallbackBounceData();
    this._syncShaderBounds();
  }

  // --------------------------------------------------------------------------
  // POOL INITIALIZATION
  // --------------------------------------------------------------------------

  _createWavefrontMaterial(colorHex, intersectHex, isHemisphere = false, wallBandStrength = 1.0) {
    const b = this.bounds;
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uIntersectColor: { value: new THREE.Color(intersectHex) },
        uOpacity: { value: 0.0 },
        uRadius: { value: 1.0 },
        uIsHemisphere: { value: isHemisphere ? 1.0 : 0.0 },
        uTime: { value: 0.0 },
        uBoundsA: { value: new THREE.Vector4(b.halfW, b.halfTransept, b.vaultHeight, b.length) },
        uBoundsB: {
          value: new THREE.Vector4(b.zTranseptStart, b.zTranseptEnd, b.zApseStart, wallBandStrength),
        },
      },
      vertexShader: WAVEFRONT_SPHERE_VERT,
      fragmentShader: WAVEFRONT_SPHERE_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  }

  _createRippleMaterial(colorHex = 0xffbe3b) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uProgress: { value: 0.0 },
        uOpacity: { value: 0.0 },
      },
      vertexShader: SURFACE_RIPPLE_VERT,
      fragmentShader: SURFACE_RIPPLE_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }

  _initLivePool() {
    this._liveWaves = [];
    const maxLiveSpheres = 14;
    for (let i = 0; i < maxLiveSpheres; i++) {
      const mat = this._createWavefrontMaterial(0xffd770, 0xfff3cc, false, 0.85);
      const mesh = new THREE.Mesh(this._geoLiveSphere, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 10;
      this._liveGroup.add(mesh);
      this._liveWaves.push({
        active: false,
        mesh,
        mat,
        origin: new THREE.Vector3(),
        zoneIndex: 2,
        age: 0,
        radius: 0.2,
        maxRadius: 72,
        strength: 0.8,
        triggeredTargets: new Set(),
      });
    }
    this._liveWaveCursor = 0;
  }

  _initExplainerPrimarySpheres() {
    this._explainerSpheres = [];
    this._originMarkers = [];
    const markerGeo = new THREE.SphereGeometry(0.32, 16, 12);

    for (let z = 0; z < 5; z++) {
      const mat = this._createWavefrontMaterial(
        COL_WAVE_PRIMARY.getHex(),
        COL_WAVE_INTERSECT.getHex(),
        false,
        1.15
      );
      const mesh = new THREE.Mesh(this._geoExplainerSphere, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 12;
      this._explainerGroup.add(mesh);
      this._explainerSpheres.push({ mesh, mat, zoneIndex: z });

      const mMat = new THREE.MeshBasicMaterial({
        color: 0xffe48f,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const marker = new THREE.Mesh(markerGeo, mMat);
      marker.visible = false;
      marker.renderOrder = 18;
      this._explainerGroup.add(marker);
      this._originMarkers.push(marker);
    }
  }

  _initExplainerHuygensDomes() {
    this._huygensDomes = [];
    const maxDomes = 14;
    for (let i = 0; i < maxDomes; i++) {
      const mat = this._createWavefrontMaterial(
        COL_HUYGENS_1.getHex(),
        COL_HUYGENS_1_WALL.getHex(),
        true,
        0.72
      );
      const mesh = new THREE.Mesh(this._geoHuygensDome, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 11;
      this._explainerGroup.add(mesh);
      this._huygensDomes.push({ mesh, mat });
    }
  }

  _initRipplePools() {
    // Live mode dynamic contact ripples
    this._liveRipples = [];
    const maxLiveRipples = 36;
    for (let i = 0; i < maxLiveRipples; i++) {
      const mat = this._createRippleMaterial(0xffc966);
      const mesh = new THREE.Mesh(this._geoRippleQuad, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 14;
      this._liveGroup.add(mesh);
      this._liveRipples.push({
        active: false,
        mesh,
        mat,
        age: 0,
        duration: 0.9,
        maxRadius: 3.4,
        strength: 0.6,
      });
    }
    this._liveRippleCursor = 0;

    // Explainer mode deterministic surface-impact ripples
    this._explainerRipples = [];
    const maxExplainerRipples = 96;
    for (let i = 0; i < maxExplainerRipples; i++) {
      const mat = this._createRippleMaterial(0xffbe3b);
      const mesh = new THREE.Mesh(this._geoRippleQuad, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 15;
      this._explainerGroup.add(mesh);
      this._explainerRipples.push({ mesh, mat });
    }
  }

  _initCausalRaysAndTips() {
    this._maxRaySegments = 1600;
    const maxVerts = this._maxRaySegments * 2;
    this._rayPosAttr = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3);
    this._rayColAttr = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3);
    this._rayPosAttr.setUsage(THREE.DynamicDrawUsage);
    this._rayColAttr.setUsage(THREE.DynamicDrawUsage);

    const rayGeo = new THREE.BufferGeometry();
    rayGeo.setAttribute('position', this._rayPosAttr);
    rayGeo.setAttribute('color', this._rayColAttr);
    rayGeo.setDrawRange(0, 0);

    const rayMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._causalRayLines = new THREE.LineSegments(rayGeo, rayMat);
    this._causalRayLines.frustumCulled = false;
    this._causalRayLines.renderOrder = 13;
    this._explainerGroup.add(this._causalRayLines);

    // Wavefront frontier leading tip orbs
    this._maxTips = 256;
    this._tipPosAttr = new THREE.BufferAttribute(new Float32Array(this._maxTips * 3), 3);
    this._tipColAttr = new THREE.BufferAttribute(new Float32Array(this._maxTips * 3), 3);
    this._tipSizeAttr = new THREE.BufferAttribute(new Float32Array(this._maxTips), 1);
    this._tipAlphaAttr = new THREE.BufferAttribute(new Float32Array(this._maxTips), 1);
    this._tipPosAttr.setUsage(THREE.DynamicDrawUsage);
    this._tipColAttr.setUsage(THREE.DynamicDrawUsage);
    this._tipSizeAttr.setUsage(THREE.DynamicDrawUsage);
    this._tipAlphaAttr.setUsage(THREE.DynamicDrawUsage);

    const tipGeo = new THREE.BufferGeometry();
    tipGeo.setAttribute('position', this._tipPosAttr);
    tipGeo.setAttribute('aColor', this._tipColAttr);
    tipGeo.setAttribute('aSize', this._tipSizeAttr);
    tipGeo.setAttribute('aAlpha', this._tipAlphaAttr);
    tipGeo.setDrawRange(0, 0);

    const tipMat = new THREE.ShaderMaterial({
      vertexShader: WAVEFRONT_TIP_VERT,
      fragmentShader: WAVEFRONT_TIP_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._wavefrontTips = new THREE.Points(tipGeo, tipMat);
    this._wavefrontTips.frustumCulled = false;
    this._wavefrontTips.renderOrder = 17;
    this._explainerGroup.add(this._wavefrontTips);
  }

  _initListenerBeacon() {
    this._listenerGroup = new THREE.Group();
    this._listenerGroup.name = 'ListenerArrivalBeacon';
    this._explainerGroup.add(this._listenerGroup);

    // Subtle ear-height reference ring
    const baseRingGeo = new THREE.RingGeometry(0.32, 0.42, 40);
    baseRingGeo.rotateX(-Math.PI * 0.5);
    const baseRingMat = new THREE.MeshBasicMaterial({
      color: 0x38f2ff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._listenerBaseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
    this._listenerBaseRing.renderOrder = 16;
    this._listenerGroup.add(this._listenerBaseRing);

    // Vertical drop-line from ear height down to marble nave floor
    const dropGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -1.65, 0),
    ]);
    const dropMat = new THREE.LineBasicMaterial({
      color: 0x38f2ff,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._listenerDropLine = new THREE.Line(dropGeo, dropMat);
    this._listenerGroup.add(this._listenerDropLine);

    // Glowing listener core flash orb
    const orbGeo = new THREE.SphereGeometry(0.24, 20, 14);
    this._listenerOrbMat = new THREE.MeshBasicMaterial({
      color: 0x6ef7ff,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._listenerOrb = new THREE.Mesh(orbGeo, this._listenerOrbMat);
    this._listenerOrb.renderOrder = 18;
    this._listenerGroup.add(this._listenerOrb);

    // 3 concentric expanding cyan/gold arrival halo rings
    this._listenerHalos = [];
    for (let i = 0; i < 3; i++) {
      const mat = this._createRippleMaterial(0x38f2ff);
      const mesh = new THREE.Mesh(this._geoRippleQuad, mat);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 17;
      this._listenerGroup.add(mesh);
      this._listenerHalos.push({ mesh, mat });
    }

    this._updateListenerBeaconPosition();
  }

  _initLiveRaysOverlay() {
    const maxVerts = this._maxRaySegments * 2;
    this._liveRayPosAttr = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3);
    this._liveRayColAttr = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this._liveRayPosAttr);
    geo.setAttribute('color', this._liveRayColAttr);
    geo.setDrawRange(0, 0);

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._liveRayLines = new THREE.LineSegments(geo, mat);
    this._liveRayLines.frustumCulled = false;
    this._liveRayLines.renderOrder = 9;
    this._liveRaysGroup.add(this._liveRayLines);
  }

  // --------------------------------------------------------------------------
  // CONFIGURATION & RAYCAST DATA INGESTION
  // --------------------------------------------------------------------------

  attachTo(scene) {
    if (scene && this.group.parent !== scene) {
      scene.add(this.group);
    }
    return this;
  }

  setCathedralParams(cathedralParams) {
    this.cathedralParams = { ...this.cathedralParams, ...(cathedralParams || {}) };
    this.bounds = normalizeBounds(this.cathedralParams);
    this.zonePositions = getZonePositions(this.cathedralParams);
    this._syncShaderBounds();
    this._updateListenerBeaconPosition();
    this.milestones = computeArchitecturalMilestones(
      this.raycastResult,
      this.cathedralParams,
      this._parsedSummary
    );
    if (this.explainerMode) {
      this._explainerDirty = true;
      this._applyExplainerState();
    }
  }

  setListenerPosition(pos) {
    if (!pos) return;
    if (Array.isArray(pos)) {
      this.cathedralParams.listenerX = pos[0];
      this.cathedralParams.listenerY = pos[1];
      this.cathedralParams.listenerZ = pos[2];
    } else if (typeof pos === 'object') {
      this.cathedralParams.listenerX = pos.x ?? this.cathedralParams.listenerX;
      this.cathedralParams.listenerY = pos.y ?? this.cathedralParams.listenerY;
      this.cathedralParams.listenerZ = pos.z ?? this.cathedralParams.listenerZ;
    }
    this.bounds = normalizeBounds(this.cathedralParams);
    this._updateListenerBeaconPosition();
    this.milestones = computeArchitecturalMilestones(
      this.raycastResult,
      this.cathedralParams,
      this._parsedSummary
    );
    if (this.explainerMode) {
      this._explainerDirty = true;
      this._applyExplainerState();
    }
  }

  setLiveTimeScale(scale) {
    if (typeof scale === 'number' && Number.isFinite(scale) && scale > 0.01) {
      this.liveTimeScale = clamp(scale, 0.02, 1.0);
    }
  }

  setRaysVisible(visible) {
    this.liveRaysVisible = Boolean(visible);
    this._liveRaysGroup.visible = !this.explainerMode && this.liveRaysVisible;
  }

  _syncShaderBounds() {
    const b = this.bounds;
    const setMatBounds = (mat) => {
      mat.uniforms.uBoundsA.value.set(b.halfW, b.halfTransept, b.vaultHeight, b.length);
      mat.uniforms.uBoundsB.value.x = b.zTranseptStart;
      mat.uniforms.uBoundsB.value.y = b.zTranseptEnd;
      mat.uniforms.uBoundsB.value.z = b.zApseStart;
    };

    for (let i = 0; i < this._liveWaves.length; i++) setMatBounds(this._liveWaves[i].mat);
    for (let i = 0; i < this._explainerSpheres.length; i++) setMatBounds(this._explainerSpheres[i].mat);
    for (let i = 0; i < this._huygensDomes.length; i++) setMatBounds(this._huygensDomes[i].mat);
  }

  _updateListenerBeaconPosition() {
    const [lx, ly, lz] = this.bounds.listenerPos;
    this._listenerGroup.position.set(lx, ly, lz);
    const dropPos = this._listenerDropLine.geometry.attributes.position;
    if (dropPos) {
      dropPos.setXYZ(0, 0, 0, 0);
      dropPos.setXYZ(1, 0, -Math.max(0.1, ly - 0.04), 0);
      dropPos.needsUpdate = true;
    }
  }

  /**
   * Consumes real 3D raycasted data from `acoustics-engineer` (`raycastCathedralReverb`).
   * Gracefully handles both rich `hits: [{ pos, normal, dist, time, order, matKey, energy }]`
   * and plain `points: [[x,y,z], ...]` formats, plus optional `listenerArrivals`.
   */
  setRaycastData(raycastResult, cathedralParams = null) {
    if (cathedralParams) {
      this.cathedralParams = { ...this.cathedralParams, ...cathedralParams };
      this.bounds = normalizeBounds(this.cathedralParams);
      this.zonePositions = getZonePositions(this.cathedralParams);
      this._syncShaderBounds();
      this._updateListenerBeaconPosition();
    }

    this.raycastResult = raycastResult || null;
    this.parsedRays = [];
    this.allHits = [];
    this.listenerArrivals = [];
    this.liveBounceTargetsByZone = [[], [], [], [], []];

    const rawRays = raycastResult && Array.isArray(raycastResult.visualRays) ? raycastResult.visualRays : [];
    const bounds = this.bounds;

    let minDirectSec = Infinity;
    let earliestBounceSec = Infinity;
    const earlyArrivalTimes = [];

    for (let rIdx = 0; rIdx < rawRays.length; rIdx++) {
      const raw = rawRays[rIdx];
      if (!raw) continue;

      const zoneIndex =
        typeof raw.zoneIndex === 'number'
          ? clamp(Math.round(raw.zoneIndex), 0, 4)
          : raw.side === 0
            ? 1
            : raw.side === 1
              ? 3
              : 2;

      const isDirect = Boolean(raw.isDirect);
      const rawPoints = Array.isArray(raw.points) ? raw.points : [];
      const rawHits = Array.isArray(raw.hits) ? raw.hits : [];

      // Normalize polyline vertices + cumulative distances
      let pts = rawPoints;
      if (pts.length < 2 && rawHits.length > 0) {
        const origin = this.zonePositions[zoneIndex] ? this.zonePositions[zoneIndex].pos : [0, 10.6, 4.5];
        pts = [origin, ...rawHits.map((h) => h.pos).filter(Boolean)];
      }
      if (pts.length < 2) continue;

      const cumDist = new Float32Array(pts.length);
      cumDist[0] = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        cumDist[i] = cumDist[i - 1] + segLen;
      }

      if (isDirect) {
        const dSec = cumDist[pts.length - 1] / SPEED_OF_SOUND;
        if (dSec > 0.002 && dSec < minDirectSec) minDirectSec = dSec;
      }

      // Normalize bounce hits for this ray
      const rayHits = [];
      if (rawHits.length > 0) {
        for (let hIdx = 0; hIdx < rawHits.length; hIdx++) {
          const h = rawHits[hIdx];
          if (!h || !Array.isArray(h.pos)) continue;
          const dist =
            typeof h.dist === 'number' && Number.isFinite(h.dist)
              ? h.dist
              : typeof h.time === 'number' && Number.isFinite(h.time)
                ? h.time * SPEED_OF_SOUND
                : cumDist[Math.min(hIdx + 1, pts.length - 1)];
          const time =
            typeof h.time === 'number' && Number.isFinite(h.time) ? h.time : dist / SPEED_OF_SOUND;
          const order = typeof h.order === 'number' ? h.order : hIdx + 1;
          const prevP = pts[Math.min(hIdx, pts.length - 1)];
          const nextP = hIdx + 2 < pts.length ? pts[hIdx + 2] : null;
          let normal = Array.isArray(h.normal) && h.normal.length === 3 ? h.normal : null;
          if (normal) {
            const nLen = Math.hypot(normal[0], normal[1], normal[2]);
            normal = nLen > 1e-4 ? [normal[0] / nLen, normal[1] / nLen, normal[2] / nLen] : null;
          }
          if (!normal) normal = inferInwardNormal(h.pos, prevP, nextP, bounds);

          const matKey = h.matKey || inferMaterialKey(h.pos, normal, bounds);
          const energy =
            typeof h.energy === 'number' && Number.isFinite(h.energy)
              ? clamp(h.energy, 0.01, 2.0)
              : Math.pow(0.74, Math.max(0, order - 1));

          const normHit = {
            pos: [h.pos[0], h.pos[1], h.pos[2]],
            normal,
            dist,
            time,
            order,
            matKey,
            energy,
            zoneIndex,
          };
          rayHits.push(normHit);
          this.allHits.push(normHit);
          if (order === 1 && time > 0.004 && time < earliestBounceSec) {
            earliestBounceSec = time;
          }
        }
      } else if (!isDirect && pts.length >= 2) {
        // Synthesize accurate hits from plain polyline points
        const lastBounceIdx = pts.length - 1;
        for (let i = 1; i <= lastBounceIdx; i++) {
          const pos = pts[i];
          const prevPos = pts[i - 1];
          const nextPos = i + 1 < pts.length ? pts[i + 1] : null;
          // Skip endpoint if it sits right at the listener ear
          const dListener = Math.hypot(
            pos[0] - bounds.listenerPos[0],
            pos[1] - bounds.listenerPos[1],
            pos[2] - bounds.listenerPos[2]
          );
          if (i === lastBounceIdx && dListener < 1.2) continue;

          const normal = inferInwardNormal(pos, prevPos, nextPos, bounds);
          const dist = cumDist[i];
          const time = dist / SPEED_OF_SOUND;
          const order = i;
          const matKey = inferMaterialKey(pos, normal, bounds);
          const energy = Math.pow(0.75, i - 1);

          const normHit = {
            pos: [pos[0], pos[1], pos[2]],
            normal,
            dist,
            time,
            order,
            matKey,
            energy,
            zoneIndex,
          };
          rayHits.push(normHit);
          this.allHits.push(normHit);
          if (order === 1 && time > 0.004 && time < earliestBounceSec) {
            earliestBounceSec = time;
          }
        }
      }

      this.parsedRays.push({
        zoneIndex,
        isDirect,
        points: pts,
        cumDist,
        totalDist: cumDist[pts.length - 1],
        hits: rayHits,
      });
    }

    // Sort all hits chronologically for crisp deterministic selection
    this.allHits.sort((a, b) => a.time - b.time);

    // Parse or synthesize listenerArrivals
    const rawArrivals =
      raycastResult && Array.isArray(raycastResult.listenerArrivals)
        ? raycastResult.listenerArrivals
        : [];
    if (rawArrivals.length > 0) {
      for (let i = 0; i < rawArrivals.length; i++) {
        const a = rawArrivals[i];
        if (!a || typeof a.time !== 'number' || !Number.isFinite(a.time)) continue;
        const order = typeof a.order === 'number' ? a.order : a.isDirect ? 0 : 1;
        const zoneIndex = typeof a.zoneIndex === 'number' ? clamp(Math.round(a.zoneIndex), 0, 4) : 2;
        const energy =
          typeof a.energy === 'number' && Number.isFinite(a.energy) ? Math.max(1e-6, a.energy) : 0.25;
        const isDirect = Boolean(a.isDirect || order === 0);
        this.listenerArrivals.push({
          time: a.time,
          order,
          zoneIndex,
          hitPos: Array.isArray(a.hitPos) ? a.hitPos : null,
          normal: Array.isArray(a.normal) && a.normal.length === 3 ? a.normal : null,
          matKey: a.matKey || null,
          energy,
          isDirect,
        });
        if (isDirect && a.time < minDirectSec) minDirectSec = a.time;
        if (!isDirect && order <= 2 && a.time > 0.01) earlyArrivalTimes.push(a.time);

        // Also promote real late-order bounce hits (with exact wall position & normal)
        // into `allHits` so scrubbing 300ms..820ms shows authentic diffuse stone ripples & domes!
        if (!isDirect && Array.isArray(a.hitPos) && a.hitPos.length === 3) {
          const dToEar = Math.hypot(
            bounds.listenerPos[0] - a.hitPos[0],
            bounds.listenerPos[1] - a.hitPos[1],
            bounds.listenerPos[2] - a.hitPos[2]
          );
          const hitTime = Math.max(0.01, a.time - dToEar / SPEED_OF_SOUND);
          if (hitTime > 0.16 && hitTime <= this.maxExplainerTime) {
            let n = Array.isArray(a.normal) && a.normal.length === 3 ? a.normal : null;
            if (n) {
              const nLen = Math.hypot(n[0], n[1], n[2]);
              n = nLen > 1e-4 ? [n[0] / nLen, n[1] / nLen, n[2] / nLen] : null;
            }
            if (!n) n = inferInwardNormal(a.hitPos, null, bounds.listenerPos, bounds);
            this.allHits.push({
              pos: [a.hitPos[0], a.hitPos[1], a.hitPos[2]],
              normal: n,
              dist: hitTime * SPEED_OF_SOUND,
              time: hitTime,
              order,
              matKey: a.matKey && a.matKey !== 'direct' ? a.matKey : inferMaterialKey(a.hitPos, n, bounds),
              energy: clamp(Math.sqrt(energy) * 0.85, 0.08, 0.9),
              zoneIndex,
            });
          }
        }
      }
      // Re-sort after promoting late-order arrival hits
      this.allHits.sort((a, b) => a.time - b.time);
    } else {
      this._synthesizeFallbackArrivals();
      for (let i = 0; i < this.listenerArrivals.length; i++) {
        const a = this.listenerArrivals[i];
        if (!a.isDirect && a.order <= 2) earlyArrivalTimes.push(a.time);
      }
    }
    this.listenerArrivals.sort((a, b) => a.time - b.time);

    // If no real rays existed yet, populate architectural fallbacks so Explainer Mode is never blank
    if (this.allHits.length === 0) {
      this._buildFallbackBounceData();
    } else {
      this._buildHuygensCandidates();
      this._buildLiveBounceTargets();
    }

    // Compute milestone summary stats
    earlyArrivalTimes.sort((a, b) => a - b);
    const earlyMedianSec =
      earlyArrivalTimes.length > 0
        ? earlyArrivalTimes[Math.floor(earlyArrivalTimes.length * 0.35)]
        : 0;
    this._parsedSummary = {
      minDirectSec: Number.isFinite(minDirectSec) ? minDirectSec : 0,
      earliestBounceSec: Number.isFinite(earliestBounceSec) ? earliestBounceSec : 0,
      earlyMedianSec,
    };

    this.milestones = computeArchitecturalMilestones(
      this.raycastResult,
      this.cathedralParams,
      this._parsedSummary
    );

    this._rebuildLiveRaysOverlay();

    if (this.explainerMode) {
      this._explainerDirty = true;
      this._applyExplainerState();
    }
  }

  _synthesizeFallbackArrivals() {
    const b = this.bounds;
    const listener = b.listenerPos;
    const zones = this.zonePositions;

    // Direct arrivals from all 5 organ zones
    for (let z = 0; z < zones.length; z++) {
      const p = zones[z].pos;
      const d = Math.hypot(listener[0] - p[0], listener[1] - p[1], listener[2] - p[2]);
      this.listenerArrivals.push({
        time: d / SPEED_OF_SOUND,
        order: 0,
        zoneIndex: z,
        hitPos: null,
        energy: 1.0,
        isDirect: true,
      });
    }

    // Approximate listener arrivals from traced 1st/2nd/3rd-order hits (image-source path to listener)
    const maxSample = Math.min(this.allHits.length, 160);
    const step = Math.max(1, Math.floor(this.allHits.length / Math.max(1, maxSample)));
    for (let i = 0; i < this.allHits.length; i += step) {
      const h = this.allHits[i];
      const dToEar = Math.hypot(
        listener[0] - h.pos[0],
        listener[1] - h.pos[1],
        listener[2] - h.pos[2]
      );
      const tTotal = (h.dist + dToEar) / SPEED_OF_SOUND;
      if (tTotal > 1.2) continue;
      const atten = (h.energy * 14.0) / Math.max(8.0, (h.dist + dToEar) * 0.5);
      this.listenerArrivals.push({
        time: tTotal,
        order: h.order,
        zoneIndex: h.zoneIndex,
        hitPos: h.pos,
        energy: clamp(atten, 0.003, 0.65),
        isDirect: false,
      });
    }
  }

  /**
   * Builds spatially diverse representative architectural hit points for secondary
   * Huygens reflected domes (covering walls, vault, floor, piers, transepts, East Apse).
   */
  _buildHuygensCandidates() {
    const bounds = this.bounds;
    // Pool 1st- and 2nd-order hits (prefer 1st-order architectural strikes + select dramatic 2nd-order)
    const eligible = this.allHits.filter((h) => h.order >= 1 && h.order <= 2 && h.time < 0.55);

    // Group by architectural region so every major landmark gets representation!
    const regionBuckets = new Map();
    for (let i = 0; i < eligible.length; i++) {
      const h = eligible[i];
      const reg = classifyArchitecturalRegion(h, bounds);
      if (!regionBuckets.has(reg)) regionBuckets.set(reg, []);
      regionBuckets.get(reg).push(h);
    }

    // Sort each region bucket: 1st-order first, higher energy first, cleaner early arrival
    for (const list of regionBuckets.values()) {
      list.sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order;
        return b.energy - a.energy || a.time - b.time;
      });
    }

    const regionPriority = [
      'vault',
      'wall_left',
      'wall_right',
      'apse',
      'floor',
      'pier',
      'transept_left',
      'transept_right',
    ];

    const selected = [];
    const minSepSq = 4.2 * 4.2;
    const isFarEnough = (cand) => {
      for (let i = 0; i < selected.length; i++) {
        const s = selected[i];
        const dx = cand.pos[0] - s.pos[0];
        const dy = cand.pos[1] - s.pos[1];
        const dz = cand.pos[2] - s.pos[2];
        if (dx * dx + dy * dy + dz * dz < minSepSq) return false;
      }
      return true;
    };

    // Round-robin across architectural regions to guarantee rich spatial coverage (up to 40 candidates
    // so even when filtering to a single organ zone we still get plenty of crisp domes!)
    for (let round = 0; round < 6 && selected.length < 40; round++) {
      for (let r = 0; r < regionPriority.length && selected.length < 40; r++) {
        const list = regionBuckets.get(regionPriority[r]);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const cand = list[i];
          if (isFarEnough(cand)) {
            selected.push({ ...cand, region: regionPriority[r] });
            break;
          }
        }
      }
    }

    // Also select spatially distributed late-stage diffuse Huygens domes (0.20s .. 0.78s)
    // so scrubbing through the Diffuse Cathedral Reverberation stage (350ms..800ms) keeps
    // authentic violet/cerulean reflected wavefronts peeling off vaults, apse, and nave walls!
    const lateEligible = this.allHits.filter((h) => h.time >= 0.20 && h.time <= 0.78);
    const lateTargetCount = 24;
    if (lateEligible.length > 0) {
      const step = Math.max(1, Math.floor(lateEligible.length / lateTargetCount));
      for (let i = 0; i < lateEligible.length && selected.length < 64; i += step) {
        const cand = lateEligible[i];
        selected.push({
          ...cand,
          region: classifyArchitecturalRegion(cand, bounds),
        });
      }
    }

    this.huygensCandidates = selected;
  }

  _buildLiveBounceTargets() {
    this.liveBounceTargetsByZone = [[], [], [], [], []];
    const minSepSq = 5.5 * 5.5;

    for (let z = 0; z < 5; z++) {
      const origin = this.zonePositions[z] ? this.zonePositions[z].pos : [0, 10.6, 4.5];
      const bucket = this.liveBounceTargetsByZone[z];

      // Gather 1st-order hits for this zone (or fallback to any zone if sparse)
      const zoneHits = this.allHits.filter((h) => h.order === 1 && h.zoneIndex === z);
      const sourceList = zoneHits.length >= 6 ? zoneHits : this.allHits.filter((h) => h.order === 1);

      for (let i = 0; i < sourceList.length && bucket.length < 10; i++) {
        const h = sourceList[i];
        let tooClose = false;
        for (let j = 0; j < bucket.length; j++) {
          const dx = h.pos[0] - bucket[j].pos[0];
          const dy = h.pos[1] - bucket[j].pos[1];
          const dz = h.pos[2] - bucket[j].pos[2];
          if (dx * dx + dy * dy + dz * dz < minSepSq) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;
        const dist = Math.hypot(
          h.pos[0] - origin[0],
          h.pos[1] - origin[1],
          h.pos[2] - origin[2]
        );
        bucket.push({
          pos: h.pos,
          normal: h.normal,
          dist,
          matKey: h.matKey,
        });
      }
      bucket.sort((a, b) => a.dist - b.dist);
    }
  }

  /**
   * Generates clean geometric reflection points from cathedral bounds before the
   * first Web Worker raycast finishes so neither Live Mode nor Explainer Mode is ever empty.
   */
  _buildFallbackBounceData() {
    const b = this.bounds;
    const synthPoints = [
      { pos: [0, b.vaultHeight - 0.6, 12], normal: [0, -1, 0], matKey: 'vault', region: 'vault' },
      { pos: [-b.halfW + 0.2, 11.5, 16], normal: [1, 0, 0], matKey: 'limestone', region: 'wall_left' },
      { pos: [b.halfW - 0.2, 11.5, 16], normal: [-1, 0, 0], matKey: 'limestone', region: 'wall_right' },
      { pos: [0, 0.08, 17], normal: [0, 1, 0], matKey: 'marble', region: 'floor' },
      { pos: [-b.halfW * 0.55, 8.0, 24], normal: [0.85, 0.1, -0.52], matKey: 'stone_pier', region: 'pier' },
      { pos: [b.halfW * 0.55, 8.0, 24], normal: [-0.85, 0.1, -0.52], matKey: 'stone_pier', region: 'pier' },
      { pos: [0, b.vaultHeight - 0.6, 30], normal: [0, -1, 0], matKey: 'vault', region: 'vault' },
      { pos: [-b.halfW + 0.2, 10.0, 32], normal: [1, 0, 0], matKey: 'limestone', region: 'wall_left' },
      { pos: [b.halfW - 0.2, 10.0, 32], normal: [-1, 0, 0], matKey: 'limestone', region: 'wall_right' },
      { pos: [-b.halfTransept + 0.3, 12.0, b.length * 0.68], normal: [1, 0, 0], matKey: 'limestone', region: 'transept_left' },
      { pos: [b.halfTransept - 0.3, 12.0, b.length * 0.68], normal: [-1, 0, 0], matKey: 'limestone', region: 'transept_right' },
      { pos: [0, 11.5, b.length - 0.3], normal: [0, 0, -1], matKey: 'stained_glass', region: 'apse' },
    ];

    this.huygensCandidates = [];
    const centerOrigin = this.zonePositions[2] ? this.zonePositions[2].pos : [0, 11.4, 3.3];

    for (let i = 0; i < synthPoints.length; i++) {
      const sp = synthPoints[i];
      const dist = Math.hypot(
        sp.pos[0] - centerOrigin[0],
        sp.pos[1] - centerOrigin[1],
        sp.pos[2] - centerOrigin[2]
      );
      this.huygensCandidates.push({
        pos: sp.pos,
        normal: sp.normal,
        dist,
        time: dist / SPEED_OF_SOUND,
        order: 1,
        matKey: sp.matKey,
        energy: 0.82,
        zoneIndex: i % 5,
        region: sp.region,
      });
    }

    for (let z = 0; z < 5; z++) {
      const origin = this.zonePositions[z] ? this.zonePositions[z].pos : centerOrigin;
      this.liveBounceTargetsByZone[z] = synthPoints.slice(0, 9).map((sp) => ({
        pos: sp.pos,
        normal: sp.normal,
        dist: Math.hypot(sp.pos[0] - origin[0], sp.pos[1] - origin[1], sp.pos[2] - origin[2]),
        matKey: sp.matKey,
      }));
      this.liveBounceTargetsByZone[z].sort((a, b) => a.dist - b.dist);
    }
  }

  _rebuildLiveRaysOverlay() {
    const posArr = this._liveRayPosAttr.array;
    const colArr = this._liveRayColAttr.array;
    let segCount = 0;

    for (let r = 0; r < this.parsedRays.length && segCount < this._maxRaySegments; r++) {
      const ray = this.parsedRays[r];
      const pts = ray.points;
      const maxSegsForRay = Math.min(pts.length - 1, 5);
      for (let i = 0; i < maxSegsForRay && segCount < this._maxRaySegments; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (ray.isDirect) {
          _col.copy(COL_DIRECT);
        } else {
          colorForOrder(i, _col);
        }
        const fade = Math.pow(0.76, i);
        const vOff = segCount * 6;
        posArr[vOff + 0] = a[0];
        posArr[vOff + 1] = a[1];
        posArr[vOff + 2] = a[2];
        posArr[vOff + 3] = b[0];
        posArr[vOff + 4] = b[1];
        posArr[vOff + 5] = b[2];

        colArr[vOff + 0] = _col.r * fade;
        colArr[vOff + 1] = _col.g * fade;
        colArr[vOff + 2] = _col.b * fade;
        colArr[vOff + 3] = _col.r * fade * 0.85;
        colArr[vOff + 4] = _col.g * fade * 0.85;
        colArr[vOff + 5] = _col.b * fade * 0.85;
        segCount++;
      }
    }

    this._liveRayPosAttr.needsUpdate = true;
    this._liveRayColAttr.needsUpdate = true;
    this._liveRayLines.geometry.setDrawRange(0, segCount * 2);
  }

  // --------------------------------------------------------------------------
  // LIVE PLAY MODE: REAL-TIME EXPANDING SPHERICAL WAVEFRONTS
  // --------------------------------------------------------------------------

  /**
   * Launches a physically grounded expanding Fresnel-shaded spherical acoustic
   * pressure wavefront from the exact 3D pipe-zone origin `zonePos`.
   *
   * Also supports shorthand `emitLiveWave(zoneIndex, strength, freqHint)`.
   */
  emitLiveWave(zonePos, zoneIndex = 2, strength = 0.75, freqHint = null) {
    if (this.explainerMode) return;

    let originArr;
    let zIdx;
    let amp;
    let freq;

    if (typeof zonePos === 'number') {
      // Shorthand overload: (zoneIndex, strength, freqHint)
      zIdx = clamp(Math.round(zonePos), 0, 4);
      amp = typeof zoneIndex === 'number' ? zoneIndex : 0.75;
      freq = typeof strength === 'number' ? strength : null;
      originArr = this.zonePositions[zIdx] ? this.zonePositions[zIdx].pos : [0, 10.6, 4.5];
    } else {
      zIdx = clamp(Math.round(Number(zoneIndex) || 0), 0, 4);
      amp = typeof strength === 'number' ? strength : 0.75;
      freq = freqHint;
      if (Array.isArray(zonePos) && zonePos.length >= 3) {
        originArr = zonePos;
      } else if (zonePos && typeof zonePos === 'object' && typeof zonePos.x === 'number') {
        originArr = [zonePos.x, zonePos.y, zonePos.z];
      } else {
        originArr = this.zonePositions[zIdx] ? this.zonePositions[zIdx].pos : [0, 10.6, 4.5];
      }
    }

    const wave = this._liveWaves[this._liveWaveCursor];
    this._liveWaveCursor = (this._liveWaveCursor + 1) % this._liveWaves.length;

    wave.active = true;
    wave.origin.set(originArr[0], originArr[1], originArr[2]);
    wave.zoneIndex = zIdx;
    wave.age = 0;
    wave.radius = 0.35;
    wave.maxRadius = Math.hypot(this.bounds.length, this.bounds.halfTransept, this.bounds.vaultHeight) * 1.05;
    wave.strength = clamp(amp, 0.12, 1.35);
    wave.triggeredTargets.clear();

    colorForLiveFrequency(freq, zIdx, _col);
    wave.mat.uniforms.uColor.value.copy(_col);
    wave.mat.uniforms.uIntersectColor.value.copy(_col).lerp(COL_WAVE_INTERSECT, 0.55);
    wave.mat.uniforms.uRadius.value = wave.radius;
    wave.mat.uniforms.uOpacity.value = 0.32 * wave.strength;

    wave.mesh.position.copy(wave.origin);
    wave.mesh.scale.setScalar(wave.radius);
    wave.mesh.visible = true;
  }

  _spawnLiveContactRipple(pos, normal, strength, color) {
    const rip = this._liveRipples[this._liveRippleCursor];
    this._liveRippleCursor = (this._liveRippleCursor + 1) % this._liveRipples.length;

    rip.active = true;
    rip.age = 0;
    rip.duration = 0.85;
    rip.maxRadius = 2.8 + strength * 1.4;
    rip.strength = clamp(strength * 0.65, 0.15, 0.72);

    _vN.set(normal[0], normal[1], normal[2]).normalize();
    _quat.setFromUnitVectors(Z_AXIS, _vN);
    rip.mesh.position.set(
      pos[0] + _vN.x * 0.06,
      pos[1] + _vN.y * 0.06,
      pos[2] + _vN.z * 0.06
    );
    rip.mesh.quaternion.copy(_quat);
    rip.mesh.scale.setScalar(0.3);
    rip.mat.uniforms.uColor.value.copy(color);
    rip.mat.uniforms.uProgress.value = 0.0;
    rip.mat.uniforms.uOpacity.value = rip.strength;
    rip.mesh.visible = true;
  }

  /**
   * Advances Live Mode spherical wavefronts & wall-contact ripples.
   * Call every animation frame with frame delta `dt` (seconds).
   */
  update(dt, audioTelemetry = null) {
    const safeDt = clamp(Number(dt) || 0, 0, 0.1);
    this._elapsed += safeDt;

    if (this.explainerMode) {
      // Gentle shader phase drift on active Explainer shells so contours feel alive even when paused
      for (let i = 0; i < this._explainerSpheres.length; i++) {
        if (this._explainerSpheres[i].mesh.visible) {
          this._explainerSpheres[i].mat.uniforms.uTime.value = this._elapsed;
        }
      }
      for (let i = 0; i < this._huygensDomes.length; i++) {
        if (this._huygensDomes[i].mesh.visible) {
          this._huygensDomes[i].mat.uniforms.uTime.value = this._elapsed;
        }
      }
      return;
    }

    const effSpeed = SPEED_OF_SOUND * this.liveTimeScale;

    // Advance active live expanding spherical wavefronts
    for (let i = 0; i < this._liveWaves.length; i++) {
      const w = this._liveWaves[i];
      if (!w.active) continue;

      const prevR = w.radius;
      w.age += safeDt;
      w.radius += effSpeed * safeDt;

      if (w.radius >= w.maxRadius) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }

      // Check architectural contact targets crossed on this frame -> spawn subtle stone ripple!
      const targets = this.liveBounceTargetsByZone[w.zoneIndex];
      if (targets) {
        for (let t = 0; t < targets.length; t++) {
          if (w.triggeredTargets.has(t)) continue;
          const tgt = targets[t];
          if (prevR < tgt.dist && w.radius >= tgt.dist) {
            w.triggeredTargets.add(t);
            const distAtten = 1.0 / (1.0 + tgt.dist * 0.045);
            this._spawnLiveContactRipple(
              tgt.pos,
              tgt.normal,
              w.strength * distAtten,
              w.mat.uniforms.uColor.value
            );
          }
        }
      }

      // Natural 1/r spherical spreading + smooth arrival & end fade
      const fadeIn = Math.min(1.0, w.age / 0.04);
      const spreadAtten = 1.0 / (1.0 + w.radius * 0.068);
      const endFade = 1.0 - Math.pow(w.radius / w.maxRadius, 2.2);
      const opacity = 0.42 * w.strength * fadeIn * spreadAtten * endFade;

      if (opacity < 0.008) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }

      w.mesh.scale.setScalar(w.radius);
      w.mat.uniforms.uRadius.value = w.radius;
      w.mat.uniforms.uOpacity.value = opacity;
      w.mat.uniforms.uTime.value = this._elapsed;
    }

    // Advance active live surface contact ripples
    for (let i = 0; i < this._liveRipples.length; i++) {
      const r = this._liveRipples[i];
      if (!r.active) continue;
      r.age += safeDt;
      if (r.age >= r.duration) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const p = r.age / r.duration;
      const radius = 0.25 + (r.maxRadius - 0.25) * Math.pow(p, 0.72);
      const opacity = r.strength * Math.pow(1.0 - p, 1.85);
      r.mesh.scale.setScalar(radius);
      r.mat.uniforms.uProgress.value = p;
      r.mat.uniforms.uOpacity.value = opacity;
    }

    // Optional subtle telemetry pulse if no explicit note trigger was called (kept intentionally quiet)
    void audioTelemetry;
  }

  // --------------------------------------------------------------------------
  // INTERACTIVE ACOUSTIC EXPLAINER MODE (100% DETERMINISTIC SCRUBBING)
  // --------------------------------------------------------------------------

  _normalizeSourceFilter(filter) {
    if (filter === undefined) return this.sourceFilter;
    if (filter === null || filter === 'all' || filter === -1 || filter === '') return 'all';
    if (typeof filter === 'number' && Number.isFinite(filter)) {
      return clamp(Math.round(filter), 0, 4);
    }
    const str = String(filter).trim().toLowerCase();
    if (str === 'all') return 'all';
    const byId = ZONE_IDS.indexOf(str);
    if (byId >= 0) return byId;
    const asNum = Number(str);
    if (Number.isFinite(asNum) && asNum >= 0 && asNum <= 4) return Math.round(asNum);
    return 'all';
  }

  setExplainerMode(enabled) {
    const next = Boolean(enabled);
    this.explainerMode = next;
    this._explainerGroup.visible = next;
    this._liveGroup.visible = !next;
    this._liveRaysGroup.visible = !next && this.liveRaysVisible;

    if (next) {
      // Clear any active live ripples/waves so returning to live mode later starts fresh
      for (let i = 0; i < this._liveWaves.length; i++) {
        this._liveWaves[i].active = false;
        this._liveWaves[i].mesh.visible = false;
      }
      for (let i = 0; i < this._liveRipples.length; i++) {
        this._liveRipples[i].active = false;
        this._liveRipples[i].mesh.visible = false;
      }
      this._explainerDirty = true;
      this._applyExplainerState();
    }
  }

  setSourceFilter(sourceFilter) {
    const norm = this._normalizeSourceFilter(sourceFilter);
    if (norm !== this.sourceFilter) {
      this.sourceFilter = norm;
      this._explainerDirty = true;
      if (this.explainerMode) this._applyExplainerState();
    }
  }

  /**
   * Deterministically sets the Acoustic Explainer state for ANY scrubbed timestamp `tSec`
   * (forward or backward, 0.000 s .. 0.850 s) and optional `sourceFilter` ('all' | 0..4 | zoneId).
   */
  setExplainerTime(tSec, sourceFilter = undefined) {
    const clampedT = clamp(Number(tSec) || 0, 0, this.maxExplainerTime);
    const normFilter = this._normalizeSourceFilter(sourceFilter);

    const changed =
      Math.abs(clampedT - this.explainerTime) > 1e-6 || normFilter !== this.sourceFilter;

    this.explainerTime = clampedT;
    this.sourceFilter = normFilter;

    if (changed || this._explainerDirty) {
      this._explainerDirty = false;
      if (this.explainerMode) {
        this._applyExplainerState();
      }
    }
  }

  _matchesFilter(zoneIndex) {
    return this.sourceFilter === 'all' || this.sourceFilter === zoneIndex;
  }

  _applyExplainerState() {
    const tSec = this.explainerTime;
    const radius = SPEED_OF_SOUND * tSec;
    const maxCathedralDiag = Math.hypot(
      this.bounds.length,
      this.bounds.halfTransept * 2,
      this.bounds.vaultHeight
    );

    // ------------------------------------------------------------------
    // LAYER A: Primary Expanding Acoustic Pressure Sphere(s) (R = 343*t)
    // ------------------------------------------------------------------
    const allZonesActive = this.sourceFilter === 'all';
    const zoneGainScale = allZonesActive ? 0.56 : 1.0;

    for (let z = 0; z < 5; z++) {
      const slot = this._explainerSpheres[z];
      const marker = this._originMarkers[z];
      const zInfo = this.zonePositions[z];
      const active = this._matchesFilter(z) && Boolean(zInfo);

      if (!active) {
        slot.mesh.visible = false;
        marker.visible = false;
        continue;
      }

      const [ox, oy, oz] = zInfo.pos;
      marker.position.set(ox, oy, oz);
      marker.visible = true;
      const pulse = tSec < 0.025 ? 1.35 - (tSec / 0.025) * 0.45 : 0.82;
      marker.scale.setScalar(pulse);
      marker.material.opacity = tSec < 0.04 ? 0.95 : 0.48;

      if (radius < 0.12 || radius > maxCathedralDiag * 1.35) {
        slot.mesh.visible = false;
        continue;
      }

      // Physical 1/r attenuation with smooth fade past ~260ms so secondary domes take center stage
      const spreadAtten = 1.0 / (1.0 + radius * 0.036);
      const lateFade = 1.0 - clamp((tSec - 0.19) / 0.22, 0.0, 1.0);
      const opacity = 0.78 * zoneGainScale * spreadAtten * (0.18 + 0.82 * lateFade);

      if (opacity < 0.015) {
        slot.mesh.visible = false;
        continue;
      }

      // Tint Swell slightly cooler silver-gold when isolated or in multi-zone view
      if (z === 2) {
        slot.mat.uniforms.uColor.value.setHex(0x9ee9ff);
        slot.mat.uniforms.uIntersectColor.value.setHex(0xe5fbff);
      } else if (z === 0 || z === 4) {
        slot.mat.uniforms.uColor.value.setHex(0xffb444);
        slot.mat.uniforms.uIntersectColor.value.setHex(0xffe8b5);
      } else {
        slot.mat.uniforms.uColor.value.copy(COL_WAVE_PRIMARY);
        slot.mat.uniforms.uIntersectColor.value.copy(COL_WAVE_INTERSECT);
      }

      slot.mesh.position.set(ox, oy, oz);
      slot.mesh.scale.setScalar(radius);
      slot.mat.uniforms.uRadius.value = radius;
      slot.mat.uniforms.uOpacity.value = opacity;
      slot.mat.uniforms.uTime.value = this._elapsed;
      slot.mesh.visible = true;
    }

    // ------------------------------------------------------------------
    // LAYER B: Flush Surface Impact Ripple Rings (order 1, 2, 3+)
    // ------------------------------------------------------------------
    const rippleLifetimeSec = 0.26;
    const rippleSpeed = 18.0; // m/s across the masonry stone
    let ripUsed = 0;
    const maxRipples = this._explainerRipples.length;

    // Collect hits active at tSec (most recent impacts prioritized so scrubbing at 400ms still shows crisp rings!)
    const activeHitIndices = [];
    for (let i = 0; i < this.allHits.length; i++) {
      const h = this.allHits[i];
      if (!this._matchesFilter(h.zoneIndex)) continue;
      if (h.time > tSec) break; // allHits is sorted chronologically!
      const age = tSec - h.time;
      if (age <= rippleLifetimeSec) {
        activeHitIndices.push(i);
      }
    }

    // If more active ripples than pool slots, stride evenly prioritizing newest + lower order
    const hitStride =
      activeHitIndices.length > maxRipples
        ? activeHitIndices.length / maxRipples
        : 1.0;

    for (let k = 0; k < activeHitIndices.length && ripUsed < maxRipples; k += hitStride) {
      const h = this.allHits[activeHitIndices[Math.floor(k)]];
      const age = tSec - h.time;
      const progress = clamp(age / rippleLifetimeSec, 0.0, 1.0);
      const ripRadius = Math.max(0.28, age * rippleSpeed);
      const opacity = clamp(Math.exp(-age * 9.5) * (0.55 + 0.45 * h.energy), 0.0, 0.95);

      if (opacity < 0.015) continue;

      const slot = this._explainerRipples[ripUsed++];
      _vN.set(h.normal[0], h.normal[1], h.normal[2]).normalize();
      _quat.setFromUnitVectors(Z_AXIS, _vN);

      slot.mesh.position.set(
        h.pos[0] + _vN.x * 0.065,
        h.pos[1] + _vN.y * 0.065,
        h.pos[2] + _vN.z * 0.065
      );
      slot.mesh.quaternion.copy(_quat);
      slot.mesh.scale.setScalar(ripRadius);

      colorForOrder(h.order, _col);
      slot.mat.uniforms.uColor.value.copy(_col);
      slot.mat.uniforms.uProgress.value = progress;
      slot.mat.uniforms.uOpacity.value = opacity;
      slot.mesh.visible = true;
    }

    for (let i = ripUsed; i < maxRipples; i++) {
      this._explainerRipples[i].mesh.visible = false;
    }

    // ------------------------------------------------------------------
    // LAYER C: Secondary Huygens Reflected Wavefront Domes
    // ------------------------------------------------------------------
    let domeUsed = 0;
    const maxDomes = this._huygensDomes.length;
    const maxDomeDt = 0.28;

    for (let i = 0; i < this.huygensCandidates.length && domeUsed < maxDomes; i++) {
      const cand = this.huygensCandidates[i];
      if (!this._matchesFilter(cand.zoneIndex)) continue;
      if (tSec <= cand.time) continue;

      const dt = tSec - cand.time;
      if (dt > maxDomeDt) continue;

      const rDome = SPEED_OF_SOUND * dt;
      if (rDome < 0.15) continue;

      const fadeIn = clamp(dt / 0.006, 0.0, 1.0);
      const spreadAtten = 1.0 / (1.0 + rDome * 0.085);
      const ageFade = Math.pow(1.0 - dt / maxDomeDt, 1.45);
      const opacity = 0.52 * fadeIn * spreadAtten * ageFade * clamp(cand.energy + 0.35, 0.4, 1.15);

      if (opacity < 0.012) continue;

      const slot = this._huygensDomes[domeUsed++];
      _vN.set(cand.normal[0], cand.normal[1], cand.normal[2]).normalize();
      _quat.setFromUnitVectors(UP_AXIS, _vN);

      slot.mesh.position.set(
        cand.pos[0] + _vN.x * 0.04,
        cand.pos[1] + _vN.y * 0.04,
        cand.pos[2] + _vN.z * 0.04
      );
      slot.mesh.quaternion.copy(_quat);
      slot.mesh.scale.setScalar(rDome);

      if (cand.region === 'apse') {
        slot.mat.uniforms.uColor.value.copy(COL_HUYGENS_APSE);
        slot.mat.uniforms.uIntersectColor.value.copy(COL_HUYGENS_APSE_WALL);
      } else if (cand.order >= 2) {
        slot.mat.uniforms.uColor.value.copy(COL_HUYGENS_2);
        slot.mat.uniforms.uIntersectColor.value.copy(COL_HUYGENS_2_WALL);
      } else {
        slot.mat.uniforms.uColor.value.copy(COL_HUYGENS_1);
        slot.mat.uniforms.uIntersectColor.value.copy(COL_HUYGENS_1_WALL);
      }

      slot.mat.uniforms.uRadius.value = rDome;
      slot.mat.uniforms.uOpacity.value = opacity;
      slot.mat.uniforms.uTime.value = this._elapsed;
      slot.mesh.visible = true;
    }

    for (let i = domeUsed; i < maxDomes; i++) {
      this._huygensDomes[i].mesh.visible = false;
    }

    // ------------------------------------------------------------------
    // LAYER D: Causal Ray Frontiers (d <= 343 * t) & Glowing Tips
    // ------------------------------------------------------------------
    const dMax = radius;
    const posArr = this._rayPosAttr.array;
    const colArr = this._rayColAttr.array;
    const tipPos = this._tipPosAttr.array;
    const tipCol = this._tipColAttr.array;
    const tipSize = this._tipSizeAttr.array;
    const tipAlpha = this._tipAlphaAttr.array;

    let segCount = 0;
    let tipCount = 0;

    if (dMax > 0.05) {
      for (let r = 0; r < this.parsedRays.length && segCount < this._maxRaySegments; r++) {
        const ray = this.parsedRays[r];
        if (!this._matchesFilter(ray.zoneIndex)) continue;

        const pts = ray.points;
        const cum = ray.cumDist;

        for (let i = 0; i < pts.length - 1 && segCount < this._maxRaySegments; i++) {
          const d0 = cum[i];
          if (d0 >= dMax) break; // Strict acoustic causality!

          const d1 = cum[i + 1];
          const a = pts[i];
          const b = pts[i + 1];

          let endX = b[0];
          let endY = b[1];
          let endZ = b[2];
          let isLeadingEdge = false;

          if (d1 > dMax && d1 > d0 + 1e-5) {
            const frac = (dMax - d0) / (d1 - d0);
            endX = a[0] + (b[0] - a[0]) * frac;
            endY = a[1] + (b[1] - a[1]) * frac;
            endZ = a[2] + (b[2] - a[2]) * frac;
            isLeadingEdge = true;
          }

          if (ray.isDirect) {
            _col.copy(COL_DIRECT);
          } else {
            colorForOrder(i, _col);
          }

          // Gently dim older trail segments behind the active advancing wavefront
          const trailBehind = Math.max(0, dMax - d1);
          const trailFade = ray.isDirect ? 0.95 : clamp(Math.exp(-trailBehind * 0.018), 0.22, 1.0);
          const orderFade = ray.isDirect ? 1.0 : Math.pow(0.84, Math.min(i, 6));
          const bright = trailFade * orderFade;

          const vOff = segCount * 6;
          posArr[vOff + 0] = a[0];
          posArr[vOff + 1] = a[1];
          posArr[vOff + 2] = a[2];
          posArr[vOff + 3] = endX;
          posArr[vOff + 4] = endY;
          posArr[vOff + 5] = endZ;

          colArr[vOff + 0] = _col.r * bright * 0.65;
          colArr[vOff + 1] = _col.g * bright * 0.65;
          colArr[vOff + 2] = _col.b * bright * 0.65;
          colArr[vOff + 3] = _col.r * bright * (isLeadingEdge ? 1.25 : 0.92);
          colArr[vOff + 4] = _col.g * bright * (isLeadingEdge ? 1.25 : 0.92);
          colArr[vOff + 5] = _col.b * bright * (isLeadingEdge ? 1.25 : 0.92);
          segCount++;

          if (isLeadingEdge && tipCount < this._maxTips) {
            const tOff = tipCount * 3;
            tipPos[tOff + 0] = endX;
            tipPos[tOff + 1] = endY;
            tipPos[tOff + 2] = endZ;
            tipCol[tOff + 0] = _col.r;
            tipCol[tOff + 1] = _col.g;
            tipCol[tOff + 2] = _col.b;
            tipSize[tipCount] = ray.isDirect ? 1.7 : Math.max(0.85, 1.45 - i * 0.14);
            tipAlpha[tipCount] = ray.isDirect ? 1.0 : clamp(orderFade * 0.95, 0.35, 0.95);
            tipCount++;
            break;
          }
        }
      }
    }

    this._rayPosAttr.needsUpdate = true;
    this._rayColAttr.needsUpdate = true;
    this._causalRayLines.geometry.setDrawRange(0, segCount * 2);

    this._tipPosAttr.needsUpdate = true;
    this._tipColAttr.needsUpdate = true;
    this._tipSizeAttr.needsUpdate = true;
    this._tipAlphaAttr.needsUpdate = true;
    this._wavefrontTips.geometry.setDrawRange(0, tipCount);

    // ------------------------------------------------------------------
    // LISTENER EAR ARRIVAL HALO (100% deterministic pulse on arrivals)
    // ------------------------------------------------------------------
    this._updateListenerArrivalHalos(tSec);
  }

  _updateListenerArrivalHalos(tSec) {
    const pulseWindow = 0.065; // 65ms glowing arrival ring expansion around listener ears
    const recentPulses = [];

    for (let i = this.listenerArrivals.length - 1; i >= 0; i--) {
      const arr = this.listenerArrivals[i];
      if (arr.time > tSec) continue;
      if (tSec - arr.time > pulseWindow) break;
      if (!this._matchesFilter(arr.zoneIndex)) continue;

      recentPulses.push(arr);
      if (recentPulses.length >= 12) break;
    }

    // Pick up to 3 most prominent recent pulses (always prioritizing Direct arrival)
    recentPulses.sort((a, b) => {
      if (a.isDirect !== b.isDirect) return a.isDirect ? -1 : 1;
      return b.energy - a.energy || b.time - a.time;
    });

    let maxFlash = 0;
    let directFlash = false;

    for (let h = 0; h < this._listenerHalos.length; h++) {
      const slot = this._listenerHalos[h];
      const pulse = recentPulses[h];
      if (!pulse) {
        slot.mesh.visible = false;
        continue;
      }

      const age = tSec - pulse.time;
      const prog = clamp(age / pulseWindow, 0.0, 1.0);
      const strength = pulse.isDirect ? 1.0 : clamp(0.45 + Math.sqrt(pulse.energy) * 0.55, 0.4, 0.92);
      const haloRadius = 0.45 + prog * (pulse.isDirect ? 3.2 : 2.1);
      const opacity = strength * Math.pow(1.0 - prog, 1.5);

      if (opacity > maxFlash) maxFlash = opacity;
      if (pulse.isDirect) directFlash = true;

      slot.mesh.scale.setScalar(haloRadius);
      slot.mat.uniforms.uColor.value.copy(
        pulse.isDirect ? COL_DIRECT : pulse.order <= 2 ? COL_ORDER_1 : COL_ORDER_3
      );
      slot.mat.uniforms.uProgress.value = prog;
      slot.mat.uniforms.uOpacity.value = opacity;
      slot.mesh.visible = true;
    }

    // Modulate central listener ear beacon glow
    const baseOpacity = 0.28 + maxFlash * 0.72;
    this._listenerOrbMat.opacity = baseOpacity;
    this._listenerOrbMat.color.copy(directFlash ? COL_DIRECT : maxFlash > 0.2 ? COL_ORDER_1 : COL_DIRECT);
    this._listenerOrb.scale.setScalar(1.0 + maxFlash * 1.15);
    this._listenerBaseRing.material.opacity = 0.45 + maxFlash * 0.55;
  }

  // --------------------------------------------------------------------------
  // EDUCATIONAL PHYSICS STATUS CARD DATA
  // --------------------------------------------------------------------------

  /**
   * Returns live educational acoustic status for `@app-integrator`'s Physics Callout Card.
   */
  getExplainerStatus(currentTimeSec = this.explainerTime, sourceFilter = undefined) {
    const tSec = clamp(Number(currentTimeSec) || 0, 0, this.maxExplainerTime);
    const filter = this._normalizeSourceFilter(sourceFilter);
    const radiusMeters = SPEED_OF_SOUND * tSec;

    // Count bounces reached & find dominant recent architectural surface
    let activeBounceCount = 0;
    let activeFirstOrderCount = 0;
    let activeHigherOrderCount = 0;
    let lastHitMat = null;

    for (let i = 0; i < this.allHits.length; i++) {
      const h = this.allHits[i];
      if (h.time > tSec) break;
      if (filter !== 'all' && h.zoneIndex !== filter) continue;
      activeBounceCount++;
      if (h.order === 1) activeFirstOrderCount++;
      else activeHigherOrderCount++;
      lastHitMat = h.matKey;
    }

    // Count acoustic arrivals at the listener's ears
    let arrivedAtListenerCount = 0;
    let directArrived = false;
    for (let i = 0; i < this.listenerArrivals.length; i++) {
      const a = this.listenerArrivals[i];
      if (a.time > tSec) break;
      if (filter !== 'all' && a.zoneIndex !== filter) continue;
      arrivedAtListenerCount++;
      if (a.isDirect) directArrived = true;
    }

    // Identify active architectural milestone stage
    const milestones = this.milestones;
    let activeStage = milestones[0] || {
      id: 'emission',
      label: 'Pipe Mouth Emission',
      description: 'Acoustic pressure wavefront radiating from the organ pipes.',
    };
    for (let i = 0; i < milestones.length; i++) {
      if (tSec + 0.0015 >= milestones[i].timeSec) {
        activeStage = milestones[i];
      } else {
        break;
      }
    }

    const dominantSurface = lastHitMat ? MATERIAL_LABELS[lastHitMat] || lastHitMat : 'Air Column';

    return {
      timeSec: tSec,
      timeMs: Number((tSec * 1000).toFixed(1)),
      radiusMeters: Number(radiusMeters.toFixed(1)),
      activeStageId: activeStage.id,
      activeStageTitle: activeStage.label,
      activeStageDescription: activeStage.description,
      activeBounceCount,
      activeFirstOrderCount,
      activeHigherOrderCount,
      arrivedAtListenerCount,
      directArrived,
      dominantSurface,
      milestones,
    };
  }

  dispose() {
    this._geoLiveSphere.dispose();
    this._geoExplainerSphere.dispose();
    this._geoHuygensDome.dispose();
    this._geoRippleQuad.dispose();

    for (let i = 0; i < this._liveWaves.length; i++) this._liveWaves[i].mat.dispose();
    for (let i = 0; i < this._explainerSpheres.length; i++) this._explainerSpheres[i].mat.dispose();
    for (let i = 0; i < this._originMarkers.length; i++) {
      this._originMarkers[i].geometry.dispose();
      this._originMarkers[i].material.dispose();
    }
    for (let i = 0; i < this._huygensDomes.length; i++) this._huygensDomes[i].mat.dispose();
    for (let i = 0; i < this._liveRipples.length; i++) this._liveRipples[i].mat.dispose();
    for (let i = 0; i < this._explainerRipples.length; i++) this._explainerRipples[i].mat.dispose();
    for (let i = 0; i < this._listenerHalos.length; i++) this._listenerHalos[i].mat.dispose();

    this._causalRayLines.geometry.dispose();
    this._causalRayLines.material.dispose();
    this._wavefrontTips.geometry.dispose();
    this._wavefrontTips.material.dispose();
    this._liveRayLines.geometry.dispose();
    this._liveRayLines.material.dispose();

    this._listenerBaseRing.geometry.dispose();
    this._listenerBaseRing.material.dispose();
    this._listenerDropLine.geometry.dispose();
    this._listenerDropLine.material.dispose();
    this._listenerOrb.geometry.dispose();
    this._listenerOrbMat.dispose();
  }
}

// ============================================================================
// SYNCED ECHOGRAM / IMPULSE RESPONSE TIMELINE CANVAS RENDERER
// ============================================================================

/**
 * Draws the exact acoustic echogram / impulse arrival spikes (color-coded by Direct /
 * Early / Late) with clickable milestone markers and a razor-sharp live vertical playhead.
 *
 * Returns interactive layout helpers `{ maxTimeSec, milestoneHits, timeAtClientX(clientX) }`
 * so clicking or dragging directly on the echogram scrubs smoothly!
 */
export function renderExplainerTimeline(
  canvas,
  raycastResult,
  currentTimeSec = 0,
  maxTimeSec = 0.85,
  milestones = null
) {
  if (!canvas || typeof canvas.getContext !== 'function') return null;

  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const cssW = canvas.clientWidth || canvas.width || 640;
  const cssH = canvas.clientHeight || canvas.height || 96;
  if (cssW < 10 || cssH < 10) return null;

  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.scale(dpr, dpr);

  const safeMaxT = Math.max(0.1, Number(maxTimeSec) || 0.85);
  const curT = clamp(Number(currentTimeSec) || 0, 0, safeMaxT);

  const padL = 34;
  const padR = 14;
  const padT = 20;
  const padB = 20;
  const plotW = Math.max(10, cssW - padL - padR);
  const plotH = Math.max(10, cssH - padT - padB);

  const xOf = (t) => padL + clamp(t / safeMaxT, 0, 1) * plotW;

  // 1. Background panel
  ctx.clearRect(0, 0, cssW, cssH);
  const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
  bgGrad.addColorStop(0, 'rgba(12, 11, 18, 0.82)');
  bgGrad.addColorStop(1, 'rgba(18, 15, 24, 0.90)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, cssW, cssH);

  // Resolve milestones (use provided list or compute defaults)
  const resolvedMilestones =
    Array.isArray(milestones) && milestones.length > 0
      ? milestones
      : computeArchitecturalMilestones(raycastResult, null, null);

  // Locate Direct arrival time for Early (C80) vs Late shading
  const directMsObj = resolvedMilestones.find((m) => m.id === 'direct_arrival');
  const tDirect = directMsObj
    ? directMsObj.timeSec
    : raycastResult && typeof raycastResult.directDelayMs === 'number'
      ? raycastResult.directDelayMs / 1000
      : 0.07;

  // 2. Shaded Acoustic Windows: Early Reflections (tDirect .. tDirect + 80ms) & Late Diffuse Tail
  const xDirect = xOf(tDirect);
  const xEarlyEnd = xOf(Math.min(safeMaxT, tDirect + 0.08));
  ctx.fillStyle = 'rgba(255, 196, 86, 0.065)';
  ctx.fillRect(xDirect, padT, Math.max(0, xEarlyEnd - xDirect), plotH);
  ctx.fillStyle = 'rgba(138, 125, 255, 0.045)';
  ctx.fillRect(xEarlyEnd, padT, Math.max(0, padL + plotW - xEarlyEnd), plotH);

  // Subtle horizontal dB gridlines (0 dB, -20 dB, -40 dB)
  const dbMin = -48;
  const yOfDb = (db) => padT + clamp(-db / -dbMin, 0, 1) * plotH;

  ctx.strokeStyle = 'rgba(255, 240, 210, 0.08)';
  ctx.lineWidth = 1;
  ctx.font = "11px 'Atkinson Hyperlegible Next', system-ui, sans-serif";
  ctx.fillStyle = 'rgba(220, 208, 188, 0.8)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  const dbTicks = [0, -20, -40];
  for (let i = 0; i < dbTicks.length; i++) {
    const db = dbTicks[i];
    const y = yOfDb(db);
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    ctx.fillText(`${db}`, padL - 5, y);
  }

  // Vertical millisecond gridlines every 100 ms
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let ms = 0; ms <= Math.round(safeMaxT * 1000); ms += 100) {
    const x = xOf(ms / 1000);
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.065)';
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220, 208, 188, 0.8)';
    ctx.fillText(`${ms}ms`, x, padT + plotH + 5);
  }

  // 3. Gather Echogram Spikes from `listenerArrivals` (or fallback from `visualRays` + `edcGraph`)
  const spikes = [];
  let maxEnergy = 1e-6;

  if (raycastResult && Array.isArray(raycastResult.listenerArrivals) && raycastResult.listenerArrivals.length > 0) {
    for (let i = 0; i < raycastResult.listenerArrivals.length; i++) {
      const a = raycastResult.listenerArrivals[i];
      if (!a || typeof a.time !== 'number' || a.time > safeMaxT) continue;
      const e = Math.max(1e-6, Number(a.energy) || 0.05);
      if (e > maxEnergy) maxEnergy = e;
      spikes.push({
        time: a.time,
        energy: e,
        isDirect: Boolean(a.isDirect || a.order === 0),
        order: typeof a.order === 'number' ? a.order : a.isDirect ? 0 : 1,
      });
    }
  } else if (raycastResult && Array.isArray(raycastResult.visualRays) && raycastResult.visualRays.length > 0) {
    // Derive representative spikes from visualRays if listenerArrivals isn't populated
    for (let r = 0; r < raycastResult.visualRays.length; r++) {
      const ray = raycastResult.visualRays[r];
      if (!ray) continue;
      if (ray.isDirect && Array.isArray(ray.points) && ray.points.length >= 2) {
        const a = ray.points[0];
        const b = ray.points[ray.points.length - 1];
        const t = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / SPEED_OF_SOUND;
        if (t <= safeMaxT) {
          maxEnergy = Math.max(maxEnergy, 1.0);
          spikes.push({ time: t, energy: 1.0, isDirect: true, order: 0 });
        }
      } else if (Array.isArray(ray.hits)) {
        for (let h = 0; h < ray.hits.length; h++) {
          const hit = ray.hits[h];
          if (!hit || typeof hit.time !== 'number' || hit.time > safeMaxT) continue;
          const e = Math.max(0.005, hit.energy || Math.pow(0.7, hit.order || 1));
          if (e > maxEnergy) maxEnergy = e;
          spikes.push({ time: hit.time, energy: e, isDirect: false, order: hit.order || h + 1 });
        }
      }
    }
  }

  // Always ensure at least a clean synthetic direct + diffuse echogram preview if raycast hasn't finished yet
  if (spikes.length === 0) {
    maxEnergy = 1.0;
    spikes.push({ time: tDirect, energy: 1.0, isDirect: true, order: 0 });
    for (let k = 1; k <= 48; k++) {
      const t = tDirect + 0.012 + k * 0.0155;
      if (t > safeMaxT) break;
      const e = Math.exp(-(t - tDirect) * 3.8) * (0.35 + 0.35 * Math.sin(k * 2.1) * Math.sin(k * 2.1));
      spikes.push({ time: t, energy: Math.max(0.004, e), isDirect: false, order: t < tDirect + 0.08 ? 1 : 3 });
    }
  }

  // 4. Optional Schroeder EDC decay envelope overlay (subtle background guide)
  if (raycastResult && Array.isArray(raycastResult.edcGraph) && raycastResult.edcGraph.length > 0) {
    const midBand = raycastResult.edcGraph[Math.min(2, raycastResult.edcGraph.length - 1)];
    const irDur = raycastResult.irDuration || 4.0;
    if (midBand && midBand.points && midBand.points.length > 2) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < midBand.points.length; i++) {
        const t = tDirect + (i / (midBand.points.length - 1)) * irDur;
        if (t > safeMaxT) break;
        const db = clamp(midBand.points[i], dbMin, 0);
        const x = xOf(t);
        const y = yOfDb(db);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.22)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
  }

  // 5. Draw Echogram Impulse Spikes (Direct = cyan, Early = gold, Late = violet/coral)
  const baseY = padT + plotH;
  for (let i = 0; i < spikes.length; i++) {
    const s = spikes[i];
    const x = xOf(s.time);
    const db = clamp(10 * Math.log10(Math.max(1e-6, s.energy / maxEnergy)), dbMin, 0);
    const topY = yOfDb(db);
    const reached = s.time <= curT + 0.001;

    let stroke;
    let width = 1.4;
    if (s.isDirect) {
      stroke = reached ? 'rgba(56, 242, 255, 0.98)' : 'rgba(56, 242, 255, 0.38)';
      width = 2.4;
    } else if (s.order <= 2 && s.time <= tDirect + 0.095) {
      stroke = reached ? 'rgba(255, 190, 59, 0.92)' : 'rgba(255, 190, 59, 0.28)';
      width = 1.6;
    } else {
      stroke = reached ? 'rgba(155, 130, 255, 0.85)' : 'rgba(155, 130, 255, 0.24)';
      width = 1.25;
    }

    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, topY);
    ctx.stroke();

    // Glowing impulse cap for reached Direct & strong Early spikes
    if (reached && (s.isDirect || db > -16)) {
      ctx.fillStyle = s.isDirect ? '#98f9ff' : '#ffe599';
      ctx.beginPath();
      ctx.arc(x, topY, s.isDirect ? 2.6 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 6. Subtle shaded progress sweep up to current playhead
  const xCur = xOf(curT);
  const sweepGrad = ctx.createLinearGradient(padL, 0, xCur, 0);
  sweepGrad.addColorStop(0, 'rgba(56, 242, 255, 0.02)');
  sweepGrad.addColorStop(1, 'rgba(56, 242, 255, 0.10)');
  ctx.fillStyle = sweepGrad;
  ctx.fillRect(padL, padT, Math.max(0, xCur - padL), plotH);

  // 7. Milestone Markers along top rail
  const milestoneHits = [];
  ctx.font = "600 11px 'Atkinson Hyperlegible Next', system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let lastLabelRight = -Infinity;
  for (let i = 0; i < resolvedMilestones.length; i++) {
    const m = resolvedMilestones[i];
    if (m.timeSec > safeMaxT) continue;
    const mx = xOf(m.timeSec);
    const reached = curT + 0.0015 >= m.timeSec;

    // Faint vertical guide
    ctx.strokeStyle = reached ? 'rgba(255, 224, 150, 0.22)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(mx, padT);
    ctx.lineTo(mx, baseY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Diamond milestone marker
    const my = padT - 1;
    ctx.fillStyle = reached ? m.color || '#ffd46b' : 'rgba(210, 200, 185, 0.35)';
    ctx.beginPath();
    ctx.moveTo(mx, my - 4);
    ctx.lineTo(mx + 4, my);
    ctx.lineTo(mx, my + 4);
    ctx.lineTo(mx - 4, my);
    ctx.closePath();
    ctx.fill();

    // Non-overlapping short label above diamond
    const label = m.shortLabel || m.label;
    const textW = ctx.measureText(label).width;
    const clampedX = clamp(mx, padL + textW * 0.5, padL + plotW - textW * 0.5);
    if (clampedX - textW * 0.5 > lastLabelRight + 5) {
      ctx.fillStyle = reached ? 'rgba(255, 244, 218, 0.90)' : 'rgba(205, 198, 185, 0.45)';
      ctx.fillText(label, clampedX, 9);
      lastLabelRight = clampedX + textW * 0.5;
    }

    milestoneHits.push({
      id: m.id,
      timeSec: m.timeSec,
      x: mx,
      y: my,
      radius: 10,
      milestone: m,
    });
  }

  // 8. Razor-sharp Live Vertical Playhead + Distance Pill
  ctx.strokeStyle = '#38f2ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(xCur, padT - 4);
  ctx.lineTo(xCur, baseY + 2);
  ctx.stroke();

  // Playhead glowing crown
  ctx.fillStyle = '#d4fdff';
  ctx.beginPath();
  ctx.arc(xCur, padT - 4, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Compact live readout pill near playhead
  const pillText = `${(curT * 1000).toFixed(0)} ms · ${(curT * SPEED_OF_SOUND).toFixed(1)} m`;
  ctx.font = "600 11.5px 'Atkinson Hyperlegible Next', system-ui, sans-serif";
  const pillW = ctx.measureText(pillText).width + 12;
  const pillH = 16;
  const pillX = clamp(xCur + 6, padL + 2, padL + plotW - pillW - 2);
  const pillY = padT + 4;

  ctx.fillStyle = 'rgba(10, 18, 26, 0.88)';
  ctx.strokeStyle = 'rgba(56, 242, 255, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(pillX, pillY, pillW, pillH, 4);
  } else {
    ctx.rect(pillX, pillY, pillW, pillH);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#c8fbff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, pillX + 6, pillY + pillH * 0.5 + 0.5);

  ctx.restore();

  const meta = {
    padL,
    padR,
    padT,
    padB,
    plotW,
    plotH,
    maxTimeSec: safeMaxT,
    milestoneHits,
    timeAtClientX(clientX) {
      const rect = canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const frac = clamp((localX - padL) / plotW, 0, 1);
      return frac * safeMaxT;
    },
  };
  canvas._explainerTimelineMeta = meta;
  return meta;
}
