/**
 * 3D Geometric Acoustic Raycaster & 5-Zone First-Order Ambisonics (FOA) IR Synthesizer
 *
 * Traces physical acoustic rays from ALL 5 cathedral organ pipe zones
 * (pedal_left, great_left, swell_center, great_right, pedal_right) through a
 * shared BVH-accelerated 3D Gothic cathedral mesh, modeling specular/diffuse
 * reflections, 6-band architectural absorption, ISO 9613-1 air absorption, and
 * stone-pier diffraction/occlusion.
 *
 * Synthesizes 5 x 4-channel First-Order Ambisonics (W, X, Y, Z) Impulse Responses
 * for real-time 360° head-tracked convolution, plus Schroeder acoustic metrics
 * (RT60 per band, EDT, C80, DRR), rich bounce-hit visualRays, and listenerArrivals
 * for the physical 3D acoustic wavefront explainer.
 *
 * World-space FOA encoding convention (for incoming unit vector inc = (incX, incY, incZ)
 * pointing FROM listener TOWARD incoming wavefront):
 *   ch 0 (W): omnidirectional pressure = 1.0
 *   ch 1 (X): world front/back (+Z/-Z) dipole = incZ
 *   ch 2 (Y): world left/right (-X/+X) dipole = incX
 *   ch 3 (Z): world up/down    (+Y/-Y) dipole = incY
 */

import { MATERIALS, NUM_BANDS, OCTAVE_BANDS } from './cathedral-geometry.js';

export const SPEED_OF_SOUND = 343.0; // m/s at ~20 C

// FOA stereo virtual-ear decode weights (matched 1:1 in src/audio-engine.js)
export const FOA_W_GAIN = 0.65;
export const FOA_DIR_GAIN = 0.45;
export const FOA_EAR_AZIMUTH_RAD = (70 * Math.PI) / 180; // ±70° forward-biased virtual ears

// Atmospheric air attenuation in Nepers/meter (power attenuation factor = exp(-alpha_air * d))
// Derived from ISO 9613-1 at 20 C, 55% RH for [125, 250, 500, 1000, 2000, 4000] Hz
const AIR_ATTEN_DB_PER_M = [0.00045, 0.0012, 0.0028, 0.0056, 0.0125, 0.032];
const toPowerAlpha = (db) => (db * Math.LN10) / 10.0;
const MILD_AIR_POWER_ALPHA = AIR_ATTEN_DB_PER_M.map(toPowerAlpha);
// Dry air (`params.furnish.dryAir`): a heated building in a frost, 15 C and 20% RH (ISO 9613-2,
// table 2). Dry air takes much more of the treble: at 4 kHz nearly three times as much.
const DRY_AIR_POWER_ALPHA = [0.0006, 0.0012, 0.0027, 0.0082, 0.0282, 0.0888].map(toPowerAlpha);

// Flat transparent 6-band spectral crossover compensation (zero bass-mud boost)
const BAND_COMP = [0.82, 0.90, 1.00, 1.05, 1.05, 0.95];

// ---------------------------------------------------------------------------
// The direct sound, on the same scale as the reverberation
// ---------------------------------------------------------------------------
// The tracer works in energy for a source of unit power: 1 / (4 pi d^2) arrives directly, and
// the histograms collect what arrives by way of the walls in the same unit. The audio engine
// plays the direct sound itself (one panner per pipe zone, no convolution), so to keep the
// balance between the two that the tracer found, it needs to know what an energy of 1 is
// worth in the impulse responses. That is `directGain` in the result (see Step 4), and these
// are the pieces of it. The engine calls directPathEnergy() every frame for where the
// listener is; the tracer calls it for the same thing, so the two cannot drift apart.

// The pipes stand in a case against the west wall: rays that would leave backwards (dz below
// EMIT_BEHIND) are sent forwards instead, with dz scaled by EMIT_SQUASH (Step 1b).
const EMIT_BEHIND = -0.22;
const EMIT_SQUASH = 0.68;

/**
 * How much more (or less) than an even sphere a pipe zone radiates in a direction whose z
 * component is `dirZ`: the density of the rays Step 1b emits, relative to uniform. Forwards it
 * is between 1.46 (straight down the nave) and 2.41; behind the case nothing is emitted.
 */
export function sourceDirectivity(dirZ) {
  if (dirZ < EMIT_BEHIND) return 0;
  const k2 = EMIT_SQUASH * EMIT_SQUASH;
  // A ray that left at dz = -s (s > 0.22) arrives at dz = c, with s^2 = c^2 / (k2 + (1 - k2) c^2).
  const s0 = -EMIT_BEHIND;
  const cMin = (EMIT_SQUASH * s0) / Math.sqrt(1 - (1 - k2) * s0 * s0);
  if (dirZ < cMin) return 1;
  const d = k2 + (1 - k2) * dirZ * dirZ;
  return 1 + k2 / (d * Math.sqrt(d)); // 1 + ds/dc
}

/**
 * Energy of the direct sound from a pipe zone at a listening position, in free field: before
 * air absorption and before anything stands in the way.
 */
export function directPathEnergy(sourcePos, listenerPos, directivityFn = sourceDirectivity) {
  const dx = listenerPos[0] - sourcePos[0];
  const dy = listenerPos[1] - sourcePos[1];
  const dz = listenerPos[2] - sourcePos[2];
  const dist = Math.max(0.25, Math.hypot(dx, dy, dz));
  return {
    dist,
    energy: directivityFn(dz / dist) / (4.0 * Math.PI * Math.max(2.0, dist * dist)),
  };
}

// Air absorption of the direct sound at 500 Hz, the band the engine's single gain stands for.
export const DIRECT_AIR_ALPHA = MILD_AIR_POWER_ALPHA[2];

// ---------------------------------------------------------------------------
// The direct sound round an obstacle
// ---------------------------------------------------------------------------
// A pipe division the listener cannot see is still heard directly, bent round whatever hides
// it: weaker, and duller the further the sound has to bend. The loss is Maekawa's for a
// screen, 10 log10(3 + 20 N) dB with N = 2 * detour * f / c, where the detour is how much
// longer the shortest path with one bend is than the straight line. Behind a pier that is a
// few decibels in the bass; deep in a transept arm, out of sight of the whole organ, about
// 15 dB at 500 Hz and 23 dB at 4 kHz. (Until 2026-12-09 anything hidden lost a flat 4.6 dB.)
const BEND_DIRECTIONS = 12;                      // directions tried round the straight line
const BEND_RADII = [0.25, 0.5, 1, 2, 4, 8, 16];  // metres off the line, then bisected
const BEND_MOST_LOSS = 10 ** -2.5;               // a single edge hides no more than about 25 dB
const BEND_NO_PATH = 10 ** -3.0;                 // no path with one bend: two corners to turn

function clearBetween(bvh, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const d = Math.hypot(dx, dy, dz);
  if (d < 2e-3) return true;
  return !bvh.isOccluded(a[0], a[1], a[2], dx / d, dy / d, dz / d, d - 1e-3);
}

/**
 * How much longer (m) than the straight line the shortest path from a to b is that bends once
 * and is clear on both legs; Infinity if none was found. The bend is looked for round three
 * points of the line: where it first meets something from either end, and half way between.
 */
function bendDetour(bvh, a, b) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const d = Math.hypot(ab[0], ab[1], ab[2]);
  if (d < 1e-3) return 0;
  const u = [ab[0] / d, ab[1] / d, ab[2] / d];
  // Two unit vectors across the line
  const axis = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let e1 = [u[1] * axis[2] - u[2] * axis[1], u[2] * axis[0] - u[0] * axis[2], u[0] * axis[1] - u[1] * axis[0]];
  const e1Len = Math.hypot(e1[0], e1[1], e1[2]);
  e1 = [e1[0] / e1Len, e1[1] / e1Len, e1[2] / e1Len];
  const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];

  const fromA = bvh.intersectClosest(a[0], a[1], a[2], u[0], u[1], u[2], d);
  const tA = fromA ? fromA.t : d * 0.5;
  const fromB = bvh.intersectClosest(b[0], b[1], b[2], -u[0], -u[1], -u[2], d);
  const tB = fromB ? d - fromB.t : d * 0.5;

  const p = [0, 0, 0];
  let best = Infinity;
  for (const t of [tA, 0.5 * (tA + tB), tB]) {
    for (let k = 0; k < BEND_DIRECTIONS; k++) {
      const ang = (k / BEND_DIRECTIONS) * 2 * Math.PI;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const cx = e1[0] * ca + e2[0] * sa, cy = e1[1] * ca + e2[1] * sa, cz = e1[2] * ca + e2[2] * sa;
      const reaches = (r) => {
        p[0] = a[0] + u[0] * t + cx * r;
        p[1] = a[1] + u[1] * t + cy * r;
        p[2] = a[2] + u[2] * t + cz * r;
        return clearBetween(bvh, a, p) && clearBetween(bvh, p, b);
      };
      let lo = 0;
      let hi = -1;
      for (const r of BEND_RADII) {
        if (reaches(r)) { hi = r; break; }
        lo = r;
      }
      if (hi < 0) continue;
      for (let i = 0; i < 6; i++) {
        const mid = 0.5 * (lo + hi);
        if (reaches(mid)) hi = mid; else lo = mid;
      }
      const detour = Math.hypot(t, hi) + Math.hypot(d - t, hi) - d;
      if (detour < best) best = detour;
    }
  }
  return best;
}

/**
 * Share of a pipe zone's direct energy that reaches the listener, per band: 1 with a clear
 * line of sight. A division is a few metres of pipes, so it is judged at five points of its
 * footprint; what can be seen arrives whole, the rest bent (see above).
 */
function directShare(bvh, zonePos, spreadX, spreadY, listenerPos) {
  const share = new Float64Array(NUM_BANDS);
  const points = [
    [0, 0], [-0.35 * spreadX, 0], [0.35 * spreadX, 0], [0, -0.35 * spreadY], [0, 0.35 * spreadY],
  ];
  let centreHidden = false;
  for (let i = 0; i < points.length; i++) {
    const from = [zonePos[0] + points[i][0], zonePos[1] + points[i][1], zonePos[2]];
    if (clearBetween(bvh, from, listenerPos)) {
      for (let b = 0; b < NUM_BANDS; b++) share[b] += 1;
      continue;
    }
    if (i === 0) centreHidden = true;
    const detour = bendDetour(bvh, from, listenerPos);
    for (let b = 0; b < NUM_BANDS; b++) {
      if (!Number.isFinite(detour)) { share[b] += BEND_NO_PATH; continue; }
      const fresnel = (2 * detour * OCTAVE_BANDS[b]) / SPEED_OF_SOUND;
      share[b] += Math.max(BEND_MOST_LOSS, 1 / (3 + 20 * fresnel));
    }
  }
  for (let b = 0; b < NUM_BANDS; b++) share[b] /= points.length;
  return { share, centreHidden };
}

/**
 * What the synthesis of Step 3 makes of the tracer's energy, between 500 Hz and 1 kHz: the
 * power gain of an impulse response at one virtual ear, per unit of traced energy, per sample
 * of a histogram bin, before the output gain. Two things enter and nearly cancel: the ear's
 * decode of a diffuse field (FOA_W_GAIN^2 + FOA_DIR_GAIN^2 / 3 = 0.49) and the overlap of the
 * octave filters, which share one noise carrier and so add in amplitude (about 2.1 in power).
 * Measured on the synthesized responses at the bench, in the nave and at the altar: 1.0 to
 * 1.4 at 500 Hz and 1 kHz, the same at 44.1 and 48 kHz. Outside those bands the filter bank is
 * not flat (see ARCHITECTURE.md), so this is the balance at the middle of the organ's compass.
 */
export const REVERB_POWER_PER_ENERGY = 1.15;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Compact BVH over cathedral triangles for fast shared ray-mesh queries across all 5 zones.
 */
class TriangleBVH {
  constructor(triangles) {
    this.triangles = triangles;
    const n = triangles.length;
    this.triIndices = new Int32Array(n);
    this.triBounds = new Float32Array(n * 6);
    this.triCentroids = new Float32Array(n * 3);

    for (let i = 0; i < n; i++) {
      this.triIndices[i] = i;
      const t = triangles[i];
      const { v0, v1, v2 } = t;
      const b = i * 6;
      this.triBounds[b + 0] = Math.min(v0[0], v1[0], v2[0]);
      this.triBounds[b + 1] = Math.min(v0[1], v1[1], v2[1]);
      this.triBounds[b + 2] = Math.min(v0[2], v1[2], v2[2]);
      this.triBounds[b + 3] = Math.max(v0[0], v1[0], v2[0]);
      this.triBounds[b + 4] = Math.max(v0[1], v1[1], v2[1]);
      this.triBounds[b + 5] = Math.max(v0[2], v1[2], v2[2]);

      const c = i * 3;
      this.triCentroids[c + 0] = (v0[0] + v1[0] + v2[0]) / 3;
      this.triCentroids[c + 1] = (v0[1] + v1[1] + v2[1]) / 3;
      this.triCentroids[c + 2] = (v0[2] + v1[2] + v2[2]) / 3;
    }

    this.v0x = new Float32Array(n);
    this.v0y = new Float32Array(n);
    this.v0z = new Float32Array(n);
    this.e1x = new Float32Array(n);
    this.e1y = new Float32Array(n);
    this.e1z = new Float32Array(n);
    this.e2x = new Float32Array(n);
    this.e2y = new Float32Array(n);
    this.e2z = new Float32Array(n);
    this.nx = new Float32Array(n);
    this.ny = new Float32Array(n);
    this.nz = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const t = triangles[i];
      this.v0x[i] = t.v0[0];
      this.v0y[i] = t.v0[1];
      this.v0z[i] = t.v0[2];
      this.e1x[i] = t.e1[0];
      this.e1y[i] = t.e1[1];
      this.e1z[i] = t.e1[2];
      this.e2x[i] = t.e2[0];
      this.e2y[i] = t.e2[1];
      this.e2z[i] = t.e2[2];
      this.nx[i] = t.normal[0];
      this.ny[i] = t.normal[1];
      this.nz[i] = t.normal[2];
    }

    this.nodes = [];
    if (n > 0) {
      this._buildNode(0, n);
    }
    // Flatten BVH nodes into cache-friendly typed arrays for FTL/TurboFan JIT speed
    const numNodes = this.nodes.length;
    this.nMinX = new Float32Array(numNodes);
    this.nMinY = new Float32Array(numNodes);
    this.nMinZ = new Float32Array(numNodes);
    this.nMaxX = new Float32Array(numNodes);
    this.nMaxY = new Float32Array(numNodes);
    this.nMaxZ = new Float32Array(numNodes);
    this.nLeft = new Int32Array(numNodes);
    this.nRight = new Int32Array(numNodes);
    this.nStart = new Int32Array(numNodes);
    this.nCount = new Int32Array(numNodes);
    for (let i = 0; i < numNodes; i++) {
      const nd = this.nodes[i];
      this.nMinX[i] = nd.minX;
      this.nMinY[i] = nd.minY;
      this.nMinZ[i] = nd.minZ;
      this.nMaxX[i] = nd.maxX;
      this.nMaxY[i] = nd.maxY;
      this.nMaxZ[i] = nd.maxZ;
      this.nLeft[i] = nd.left;
      this.nRight[i] = nd.right;
      this.nStart[i] = nd.start;
      this.nCount[i] = nd.count;
    }
    this.numNodes = numNodes;
    this.nodes = null;

    this._stack = new Int32Array(64);
    this._hitResult = { t: 0, triIdx: -1, nx: 0, ny: 0, nz: 0 };
  }

  _buildNode(start, end) {
    const nodeIdx = this.nodes.length;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let cMinX = Infinity, cMinY = Infinity, cMinZ = Infinity;
    let cMaxX = -Infinity, cMaxY = -Infinity, cMaxZ = -Infinity;

    for (let i = start; i < end; i++) {
      const idx = this.triIndices[i];
      const b = idx * 6;
      if (this.triBounds[b + 0] < minX) minX = this.triBounds[b + 0];
      if (this.triBounds[b + 1] < minY) minY = this.triBounds[b + 1];
      if (this.triBounds[b + 2] < minZ) minZ = this.triBounds[b + 2];
      if (this.triBounds[b + 3] > maxX) maxX = this.triBounds[b + 3];
      if (this.triBounds[b + 4] > maxY) maxY = this.triBounds[b + 4];
      if (this.triBounds[b + 5] > maxZ) maxZ = this.triBounds[b + 5];

      const c = idx * 3;
      const cx = this.triCentroids[c + 0];
      const cy = this.triCentroids[c + 1];
      const cz = this.triCentroids[c + 2];
      if (cx < cMinX) cMinX = cx;
      if (cy < cMinY) cMinY = cy;
      if (cz < cMinZ) cMinZ = cz;
      if (cx > cMaxX) cMaxX = cx;
      if (cy > cMaxY) cMaxY = cy;
      if (cz > cMaxZ) cMaxZ = cz;
    }

    const count = end - start;
    const node = {
      minX, minY, minZ,
      maxX, maxY, maxZ,
      left: -1,
      right: -1,
      start,
      count,
    };
    this.nodes.push(node);

    if (count <= 4) return nodeIdx;

    const ex = cMaxX - cMinX;
    const ey = cMaxY - cMinY;
    const ez = cMaxZ - cMinZ;
    let axis = 0;
    if (ey > ex && ey >= ez) axis = 1;
    else if (ez > ex && ez > ey) axis = 2;

    const splitPos =
      axis === 0
        ? 0.5 * (cMinX + cMaxX)
        : axis === 1
          ? 0.5 * (cMinY + cMaxY)
          : 0.5 * (cMinZ + cMaxZ);

    let mid = start;
    for (let i = start; i < end; i++) {
      const idx = this.triIndices[i];
      if (this.triCentroids[idx * 3 + axis] < splitPos) {
        const tmp = this.triIndices[i];
        this.triIndices[i] = this.triIndices[mid];
        this.triIndices[mid] = tmp;
        mid++;
      }
    }

    if (mid === start || mid === end) {
      mid = (start + end) >> 1;
    }

    node.left = this._buildNode(start, mid);
    node.right = this._buildNode(mid, end);
    node.count = 0;
    return nodeIdx;
  }

  intersectClosest(ox, oy, oz, dx, dy, dz, maxT = 1e6) {
    if (this.numNodes === 0) return null;
    const invX = Math.abs(dx) > 1e-9 ? 1.0 / dx : 1e9;
    const invY = Math.abs(dy) > 1e-9 ? 1.0 / dy : 1e9;
    const invZ = Math.abs(dz) > 1e-9 ? 1.0 / dz : 1e9;

    const nMinX = this.nMinX, nMinY = this.nMinY, nMinZ = this.nMinZ;
    const nMaxX = this.nMaxX, nMaxY = this.nMaxY, nMaxZ = this.nMaxZ;
    const nLeft = this.nLeft, nRight = this.nRight, nStart = this.nStart, nCount = this.nCount;
    const triIndices = this.triIndices;
    const v0xA = this.v0x, v0yA = this.v0y, v0zA = this.v0z;
    const e1xA = this.e1x, e1yA = this.e1y, e1zA = this.e1z;
    const e2xA = this.e2x, e2yA = this.e2y, e2zA = this.e2z;

    const stack = this._stack;
    let sp = 0;
    stack[sp++] = 0;

    let bestT = maxT;
    let bestTri = -1;

    while (sp > 0) {
      const ni = stack[--sp];
      const t1 = (nMinX[ni] - ox) * invX;
      const t2 = (nMaxX[ni] - ox) * invX;
      let tmin = t1 < t2 ? t1 : t2;
      let tmax = t1 > t2 ? t1 : t2;

      const t3 = (nMinY[ni] - oy) * invY;
      const t4 = (nMaxY[ni] - oy) * invY;
      const tymin = t3 < t4 ? t3 : t4;
      const tymax = t3 > t4 ? t3 : t4;
      if (tymin > tmin) tmin = tymin;
      if (tymax < tmax) tmax = tymax;

      const t5 = (nMinZ[ni] - oz) * invZ;
      const t6 = (nMaxZ[ni] - oz) * invZ;
      const tzmin = t5 < t6 ? t5 : t6;
      const tzmax = t5 > t6 ? t5 : t6;
      if (tzmin > tmin) tmin = tzmin;
      if (tzmax < tmax) tmax = tzmax;

      if (tmax < 0 || tmin > tmax || tmin > bestT) continue;

      const cnt = nCount[ni];
      if (cnt > 0) {
        const start = nStart[ni];
        const end = start + cnt;
        for (let i = start; i < end; i++) {
          const idx = triIndices[i];
          const e1x = e1xA[idx], e1y = e1yA[idx], e1z = e1zA[idx];
          const e2x = e2xA[idx], e2y = e2yA[idx], e2z = e2zA[idx];

          const px = dy * e2z - dz * e2y;
          const py = dz * e2x - dx * e2z;
          const pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-8 && det < 1e-8) continue;

          const invDet = 1.0 / det;
          const tx = ox - v0xA[idx];
          const ty = oy - v0yA[idx];
          const tz = oz - v0zA[idx];
          const u = (tx * px + ty * py + tz * pz) * invDet;
          if (u < -1e-5 || u > 1.00001) continue;

          const qx = ty * e1z - tz * e1y;
          const qy = tz * e1x - tx * e1z;
          const qz = tx * e1y - ty * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * invDet;
          if (v < -1e-5 || u + v > 1.00001) continue;

          const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
          if (t > 1e-4 && t < bestT) {
            bestT = t;
            bestTri = idx;
          }
        }
      } else {
        stack[sp++] = nLeft[ni];
        stack[sp++] = nRight[ni];
      }
    }

    if (bestTri < 0) return null;
    let nx = this.nx[bestTri];
    let ny = this.ny[bestTri];
    let nz = this.nz[bestTri];
    if (nx * dx + ny * dy + nz * dz > 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const res = this._hitResult;
    res.t = bestT;
    res.triIdx = bestTri;
    res.nx = nx;
    res.ny = ny;
    res.nz = nz;
    return res;
  }

  isOccluded(ox, oy, oz, dx, dy, dz, maxT) {
    if (this.numNodes === 0) return false;
    const invX = Math.abs(dx) > 1e-9 ? 1.0 / dx : 1e9;
    const invY = Math.abs(dy) > 1e-9 ? 1.0 / dy : 1e9;
    const invZ = Math.abs(dz) > 1e-9 ? 1.0 / dz : 1e9;

    const nMinX = this.nMinX, nMinY = this.nMinY, nMinZ = this.nMinZ;
    const nMaxX = this.nMaxX, nMaxY = this.nMaxY, nMaxZ = this.nMaxZ;
    const nLeft = this.nLeft, nRight = this.nRight, nStart = this.nStart, nCount = this.nCount;
    const triIndices = this.triIndices;
    const v0xA = this.v0x, v0yA = this.v0y, v0zA = this.v0z;
    const e1xA = this.e1x, e1yA = this.e1y, e1zA = this.e1z;
    const e2xA = this.e2x, e2yA = this.e2y, e2zA = this.e2z;

    const stack = this._stack;
    let sp = 0;
    stack[sp++] = 0;

    while (sp > 0) {
      const ni = stack[--sp];
      const t1 = (nMinX[ni] - ox) * invX;
      const t2 = (nMaxX[ni] - ox) * invX;
      let tmin = t1 < t2 ? t1 : t2;
      let tmax = t1 > t2 ? t1 : t2;

      const t3 = (nMinY[ni] - oy) * invY;
      const t4 = (nMaxY[ni] - oy) * invY;
      const tymin = t3 < t4 ? t3 : t4;
      const tymax = t3 > t4 ? t3 : t4;
      if (tymin > tmin) tmin = tymin;
      if (tymax < tmax) tmax = tymax;

      const t5 = (nMinZ[ni] - oz) * invZ;
      const t6 = (nMaxZ[ni] - oz) * invZ;
      const tzmin = t5 < t6 ? t5 : t6;
      const tzmax = t5 > t6 ? t5 : t6;
      if (tzmin > tmin) tmin = tzmin;
      if (tzmax < tmax) tmax = tzmax;

      if (tmax < 0 || tmin > tmax || tmin > maxT) continue;

      const cnt = nCount[ni];
      if (cnt > 0) {
        const start = nStart[ni];
        const end = start + cnt;
        for (let i = start; i < end; i++) {
          const idx = triIndices[i];
          const e1x = e1xA[idx], e1y = e1yA[idx], e1z = e1zA[idx];
          const e2x = e2xA[idx], e2y = e2yA[idx], e2z = e2zA[idx];

          const px = dy * e2z - dz * e2y;
          const py = dz * e2x - dx * e2z;
          const pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-8 && det < 1e-8) continue;

          const invDet = 1.0 / det;
          const tx = ox - v0xA[idx];
          const ty = oy - v0yA[idx];
          const tz = oz - v0zA[idx];
          const u = (tx * px + ty * py + tz * pz) * invDet;
          if (u < 0 || u > 1) continue;

          const qx = ty * e1z - tz * e1y;
          const qy = tz * e1x - tx * e1z;
          const qz = tx * e1y - ty * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * invDet;
          if (v < 0 || u + v > 1) continue;

          const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
          if (t > 1e-3 && t < maxT - 1e-3) return true;
        }
      } else {
        stack[sp++] = nLeft[ni];
        stack[sp++] = nRight[ni];
      }
    }
    return false;
  }
}

/**
 * Sample cosine-weighted hemisphere vector around surface normal (nx, ny, nz).
 */
function sampleCosineHemisphere(nx, ny, nz, u1, u2, out) {
  const r = Math.sqrt(u1);
  const phi = 2.0 * Math.PI * u2;
  const x = r * Math.cos(phi);
  const y = r * Math.sin(phi);
  const z = Math.sqrt(Math.max(0, 1.0 - u1));

  let tx, ty, tz;
  if (Math.abs(nx) < 0.9) {
    tx = 0; ty = -nz; tz = ny;
  } else {
    tx = nz; ty = 0; tz = -nx;
  }
  const tLen = 1.0 / Math.hypot(tx, ty, tz);
  tx *= tLen; ty *= tLen; tz *= tLen;

  const bx = ny * tz - nz * ty;
  const by = nz * tx - nx * tz;
  const bz = nx * ty - ny * tx;

  out[0] = tx * x + bx * y + nx * z;
  out[1] = ty * x + by * y + ny * z;
  out[2] = tz * x + bz * y + nz * z;
}

/**
 * 2nd-order Butterworth filter designer for 6-band octave-splitting filter bank.
 */
function designBiquad(type, f0, Q, fs) {
  const w0 = (2 * Math.PI * Math.min(f0, fs * 0.45)) / fs;
  const cosw = Math.cos(w0);
  const sinw = Math.sin(w0);
  const alpha = sinw / (2 * Q);

  let b0, b1, b2, a0, a1, a2;
  if (type === 'lowpass') {
    b0 = (1 - cosw) * 0.5;
    b1 = 1 - cosw;
    b2 = (1 - cosw) * 0.5;
    a0 = 1 + alpha;
    a1 = -2 * cosw;
    a2 = 1 - alpha;
  } else if (type === 'highpass') {
    b0 = (1 + cosw) * 0.5;
    b1 = -(1 + cosw);
    b2 = (1 + cosw) * 0.5;
    a0 = 1 + alpha;
    a1 = -2 * cosw;
    a2 = 1 - alpha;
  } else {
    b0 = sinw * 0.5;
    b1 = 0;
    b2 = -sinw * 0.5;
    a0 = 1 + alpha;
    a1 = -2 * cosw;
    a2 = 1 - alpha;
  }

  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0,
  };
}

function buildBandBiquads(fs) {
  const coeffs = new Array(NUM_BANDS);
  for (let b = 0; b < NUM_BANDS; b++) {
    if (b === 0) {
      coeffs[b] = designBiquad('lowpass', 177, 0.7071, fs);
    } else if (b === NUM_BANDS - 1) {
      coeffs[b] = designBiquad('highpass', 2828, 0.7071, fs);
    } else {
      coeffs[b] = designBiquad('bandpass', OCTAVE_BANDS[b], 1.414, fs);
    }
  }
  return coeffs;
}

/**
 * Compute Schroeder RT60 (T30), EDT, C80, and DRR from an energy histogram.
 */
function analyzeEnergyCurve(energyBins, binSec, directEnergy) {
  const n = energyBins.length;
  const schroeder = new Float64Array(n);
  let sum = 0;
  for (let i = n - 1; i >= 0; i--) {
    sum += energyBins[i];
    schroeder[i] = sum;
  }
  const totalE = schroeder[0];
  if (totalE <= 1e-20) {
    return { rt60: 0, edt: 0, c80: 0, drr: 0, edcDb: new Float32Array(n) };
  }

  const edcDb = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    edcDb[i] = schroeder[i] > 1e-20 ? 10 * Math.log10(schroeder[i] / totalE) : -90;
  }

  const fitDecayTime = (hiDb, loDb) => {
    let iStart = -1, iEnd = -1;
    for (let i = 0; i < n; i++) {
      if (iStart < 0 && edcDb[i] <= hiDb) iStart = i;
      if (iStart >= 0 && edcDb[i] <= loDb) {
        iEnd = i;
        break;
      }
    }
    if (iStart < 0) return 0;
    if (iEnd < 0 || iEnd <= iStart + 2) iEnd = Math.min(n - 1, iStart + 10);

    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    const count = iEnd - iStart + 1;
    for (let i = iStart; i <= iEnd; i++) {
      const t = i * binSec;
      const y = edcDb[i];
      sx += t;
      sy += y;
      sxx += t * t;
      sxy += t * y;
    }
    const denom = count * sxx - sx * sx;
    if (Math.abs(denom) < 1e-12) return 0;
    const slope = (count * sxy - sx * sy) / denom;
    if (slope >= -0.1) return 0;
    return -60.0 / slope;
  };

  const rt60 = fitDecayTime(-5, -35);
  const edt = fitDecayTime(0, -10);

  let firstBin = 0;
  for (let i = 0; i < n; i++) {
    if (energyBins[i] > 1e-18) {
      firstBin = i;
      break;
    }
  }
  const splitBin = Math.min(n, firstBin + Math.round(0.08 / binSec));
  let eEarly = 0, eLate = 0;
  for (let i = firstBin; i < n; i++) {
    if (i < splitBin) eEarly += energyBins[i];
    else eLate += energyBins[i];
  }
  const c80 = 10 * Math.log10((eEarly + 1e-18) / (eLate + 1e-18));
  const revEnergy = Math.max(1e-18, totalE - directEnergy);
  const drr = 10 * Math.log10((directEnergy + 1e-18) / revEnergy);

  return { rt60, edt, c80, drr, edcDb };
}

/**
 * Helper to compute virtual stereo ear decode power of a 4-channel FOA IR
 * at any horizontal head yaw (in radians: 0 = facing +Z East, PI = facing -Z West).
 * Exported for deterministic verification & calibration checks!
 */
export function evaluateFoaStereoDecodePower(foaChannels, yawRad = Math.PI) {
  const [wCh, xCh, yCh] = foaChannels;
  const n = wCh.length;
  // Forward in world space: (sin(yaw), 0, cos(yaw)); Up = (0, 1, 0)
  // Right = forward x up = (-cos(yaw), 0, sin(yaw))
  const fwdX = Math.sin(yawRad);
  const fwdZ = Math.cos(yawRad);
  const rightX = -Math.cos(yawRad);
  const rightZ = Math.sin(yawRad);

  const sinA = Math.sin(FOA_EAR_AZIMUTH_RAD);
  const cosA = Math.cos(FOA_EAR_AZIMUTH_RAD);

  const dirLx = -sinA * rightX + cosA * fwdX;
  const dirLz = -sinA * rightZ + cosA * fwdZ;
  const dirRx = sinA * rightX + cosA * fwdX;
  const dirRz = sinA * rightZ + cosA * fwdZ;

  const gXL = FOA_DIR_GAIN * dirLz;
  const gYL = FOA_DIR_GAIN * dirLx;
  const gXR = FOA_DIR_GAIN * dirRz;
  const gYR = FOA_DIR_GAIN * dirRx;

  let powerL = 0;
  let powerR = 0;
  for (let i = 0; i < n; i++) {
    const w = wCh[i];
    const x = xCh[i];
    const y = yCh[i];
    const l = FOA_W_GAIN * w + gXL * x + gYL * y;
    const r = FOA_W_GAIN * w + gXR * x + gYR * y;
    powerL += l * l;
    powerR += r * r;
  }
  return { powerL, powerR, avgPower: 0.5 * (powerL + powerR) };
}

/**
 * Headphone stereo for one first-order ambisonic response.
 * Same gains as evaluateFoaStereoDecodePower. Yaw 0 faces +Z (east).
 * The up channel is not used; the organ decoder is horizontal too.
 */
export function decodeFoaToStereo(foaChannels, yawRad = 0) {
  const [wCh, xCh, yCh] = foaChannels;
  const n = wCh.length;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const fwdX = Math.sin(yawRad);
  const fwdZ = Math.cos(yawRad);
  const rightX = -Math.cos(yawRad);
  const rightZ = Math.sin(yawRad);
  const sinA = Math.sin(FOA_EAR_AZIMUTH_RAD);
  const cosA = Math.cos(FOA_EAR_AZIMUTH_RAD);
  const dirLx = -sinA * rightX + cosA * fwdX;
  const dirLz = -sinA * rightZ + cosA * fwdZ;
  const dirRx = sinA * rightX + cosA * fwdX;
  const dirRz = sinA * rightZ + cosA * fwdZ;
  const gXL = FOA_DIR_GAIN * dirLz;
  const gYL = FOA_DIR_GAIN * dirLx;
  const gXR = FOA_DIR_GAIN * dirRz;
  const gYR = FOA_DIR_GAIN * dirRx;
  for (let i = 0; i < n; i++) {
    const w = wCh[i];
    const x = xCh[i];
    const y = yCh[i];
    left[i] = FOA_W_GAIN * w + gXL * x + gYL * y;
    right[i] = FOA_W_GAIN * w + gXR * x + gYR * y;
  }
  return { left, right };
}

function generateZoneCarriers(seed, zIdx, irSamples, sampleRate, whiteW, whiteX, whiteY, whiteZ) {
  const silentSamples = Math.min(irSamples, Math.floor(0.006 * sampleRate));
  const buildEndSamples = Math.min(irSamples, Math.floor(0.036 * sampleRate));
  const invBuildLen = 1.0 / Math.max(1, buildEndSamples - silentSamples);
  const invU32 = 1.0 / 4294967296.0;

  let rngW = (seed ^ Math.imul(0x9e3779b9, zIdx + 1)) >>> 0 || 1;
  let rngX = (seed ^ Math.imul(0x85ebca6b, zIdx + 2)) >>> 0 || 3;
  let rngY = (seed ^ Math.imul(0xc2b2ae35, zIdx + 3)) >>> 0 || 5;
  let rngZ = (seed ^ Math.imul(0x27d4eb2f, zIdx + 4)) >>> 0 || 7;

  for (let i = 0; i < silentSamples; i++) {
    whiteW[i] = 0;
    whiteX[i] = 0;
    whiteY[i] = 0;
    whiteZ[i] = 0;
  }
  for (let i = silentSamples; i < irSamples; i++) {
    let gain = 1.0;
    if (i < buildEndSamples) {
      const t = (i - silentSamples) * invBuildLen;
      gain = 0.35 + 0.65 * t * t;
    }
    const gScale = 2.0 * gain;

    rngW ^= rngW << 13; rngW ^= rngW >>> 17; rngW ^= rngW << 5;
    const w1 = (rngW >>> 0) * invU32;
    rngW ^= rngW << 13; rngW ^= rngW >>> 17; rngW ^= rngW << 5;
    const w2 = (rngW >>> 0) * invU32;
    rngW ^= rngW << 13; rngW ^= rngW >>> 17; rngW ^= rngW << 5;
    whiteW[i] = (w1 + w2 + (rngW >>> 0) * invU32 - 1.5) * gScale;

    rngX ^= rngX << 13; rngX ^= rngX >>> 17; rngX ^= rngX << 5;
    const x1 = (rngX >>> 0) * invU32;
    rngX ^= rngX << 13; rngX ^= rngX >>> 17; rngX ^= rngX << 5;
    const x2 = (rngX >>> 0) * invU32;
    rngX ^= rngX << 13; rngX ^= rngX >>> 17; rngX ^= rngX << 5;
    whiteX[i] = (x1 + x2 + (rngX >>> 0) * invU32 - 1.5) * gScale;

    rngY ^= rngY << 13; rngY ^= rngY >>> 17; rngY ^= rngY << 5;
    const y1 = (rngY >>> 0) * invU32;
    rngY ^= rngY << 13; rngY ^= rngY >>> 17; rngY ^= rngY << 5;
    const y2 = (rngY >>> 0) * invU32;
    rngY ^= rngY << 13; rngY ^= rngY >>> 17; rngY ^= rngY << 5;
    whiteY[i] = (y1 + y2 + (rngY >>> 0) * invU32 - 1.5) * gScale;

    rngZ ^= rngZ << 13; rngZ ^= rngZ >>> 17; rngZ ^= rngZ << 5;
    const z1 = (rngZ >>> 0) * invU32;
    rngZ ^= rngZ << 13; rngZ ^= rngZ >>> 17; rngZ ^= rngZ << 5;
    const z2 = (rngZ >>> 0) * invU32;
    rngZ ^= rngZ << 13; rngZ ^= rngZ >>> 17; rngZ ^= rngZ << 5;
    whiteZ[i] = (z1 + z2 + (rngZ >>> 0) * invU32 - 1.5) * gScale;
  }
}

function synthesizeBandFoa(
  biquad,
  whiteW, whiteX, whiteY, whiteZ,
  outW, outX, outY, outZ,
  binAmp, binCx, binCy, binCz, binDiff,
  directOffsetSamples, binSamples, invBinSamples, maxSampleIdx
) {
  const b0 = biquad.b0, b1 = biquad.b1, b2 = biquad.b2, a1 = biquad.a1, a2 = biquad.a2;
  let wx1 = 0, wx2 = 0, wy1 = 0, wy2 = 0;
  let xx1 = 0, xx2 = 0, xy1 = 0, xy2 = 0;
  let yx1 = 0, yx2 = 0, yy1 = 0, yy2 = 0;
  let zx1 = 0, zx2 = 0, zy1 = 0, zy2 = 0;

  let i = 0;
  while (i < maxSampleIdx) {
    const binF = (i + directOffsetSamples) * invBinSamples;
    const bIdx = binF | 0;
    const bNext = bIdx + 1;
    const blockEnd = Math.min(
      maxSampleIdx,
      Math.max(i + 1, Math.floor(bNext * binSamples) - directOffsetSamples)
    );
    const frac0 = binF - bIdx;

    const a0 = binAmp[bIdx], a1v = binAmp[bNext];
    const cx0 = binCx[bIdx], cx1 = binCx[bNext];
    const cy0 = binCy[bIdx], cy1 = binCy[bNext];
    const cz0 = binCz[bIdx], cz1 = binCz[bNext];
    const d0 = binDiff[bIdx], d1 = binDiff[bNext];

    let amp = a0 + (a1v - a0) * frac0;
    const dAmp = (a1v - a0) * invBinSamples;
    let cx = cx0 + (cx1 - cx0) * frac0;
    const dCx = (cx1 - cx0) * invBinSamples;
    let cy = cy0 + (cy1 - cy0) * frac0;
    const dCy = (cy1 - cy0) * invBinSamples;
    let cz = cz0 + (cz1 - cz0) * frac0;
    const dCz = (cz1 - cz0) * invBinSamples;
    let diff = d0 + (d1 - d0) * frac0;
    const dDiff = (d1 - d0) * invBinSamples;

    const isSilent = a0 === 0 && a1v === 0;
    for (; i < blockEnd; i++) {
      const w0 = whiteW[i];
      const nw = b0 * w0 + b1 * wx1 + b2 * wx2 - a1 * wy1 - a2 * wy2;
      wx2 = wx1; wx1 = w0; wy2 = wy1; wy1 = nw;

      const x0 = whiteX[i];
      const nx = b0 * x0 + b1 * xx1 + b2 * xx2 - a1 * xy1 - a2 * xy2;
      xx2 = xx1; xx1 = x0; xy2 = xy1; xy1 = nx;

      const y0 = whiteY[i];
      const ny = b0 * y0 + b1 * yx1 + b2 * yx2 - a1 * yy1 - a2 * yy2;
      yx2 = yx1; yx1 = y0; yy2 = yy1; yy1 = ny;

      const z0 = whiteZ[i];
      const nz = b0 * z0 + b1 * zx1 + b2 * zx2 - a1 * zy1 - a2 * zy2;
      zx2 = zx1; zx1 = z0; zy2 = zy1; zy1 = nz;

      if (!isSilent) {
        const wSig = amp * nw;
        const dSig = amp * diff;
        outW[i] += wSig;
        outX[i] += cx * wSig + dSig * nx;
        outY[i] += cy * wSig + dSig * ny;
        outZ[i] += cz * wSig + dSig * nz;
        amp += dAmp;
        cx += dCx;
        cy += dCy;
        cz += dCz;
        diff += dDiff;
      }
    }
  }
}

function smoothHistogram2Pass(raw, dst, tmpSm, prefix, radii, irBins) {
  let sum = 0;
  prefix[0] = 0;
  for (let i = 0; i < irBins; i++) {
    sum += raw[i];
    prefix[i + 1] = sum;
  }
  for (let i = 0; i < irBins; i++) {
    const r = radii[i];
    const j0 = i > r ? i - r : 0;
    const j1 = i + r < irBins ? i + r : irBins - 1;
    tmpSm[i] = (prefix[j1 + 1] - prefix[j0]) / (j1 - j0 + 1);
  }
  sum = 0;
  prefix[0] = 0;
  for (let i = 0; i < irBins; i++) {
    sum += tmpSm[i];
    prefix[i + 1] = sum;
  }
  for (let i = 0; i < irBins; i++) {
    const r = radii[i];
    const j0 = i > r ? i - r : 0;
    const j1 = i + r < irBins ? i + r : irBins - 1;
    dst[i] = (prefix[j1 + 1] - prefix[j0]) / (j1 - j0 + 1);
  }
}

/**
 * Main entry point: runs 5-zone 3D geometric acoustic raycasting in the cathedral
 * and synthesizes 5 x 4-channel First-Order Ambisonics (W, X, Y, Z) Impulse Responses.
 */
export function raycastCathedralReverb(cathedral, options = {}) {
  const tStart = performance.now();

  const sampleRate = options.sampleRate || 48000;
  const numRays = Math.max(1000, Math.min(60000, options.numRays || 3500));
  const maxBounces = Math.max(16, Math.min(500, options.maxBounces || 150));
  // The organ asks for 8.5 s and never hits the ceiling. A church whose
  // measured T30 is about 11 s needs a longer response to see the -35 dB
  // point, so the ceiling is 24 s. The default stays 8.5 s.
  const maxDuration = Math.max(2.0, Math.min(24, options.maxDuration || 8.5));
  const omni = options.emission === 'omni';
  const damping = cathedral.params.damping ?? 1.0;
  const scatteringMult = cathedral.params.scattering ?? 1.0;
  const AIR_POWER_ALPHA = cathedral.params.furnish?.dryAir ? DRY_AIR_POWER_ALPHA : MILD_AIR_POWER_ALPHA;
  const seed = options.seed ?? 1337;

  const zones =
    cathedral.zones && cathedral.zones.length >= 1
      ? cathedral.zones
      : [
          { id: 'pedal_left', index: 0, pos: [-5.2, 10.2, 4.4], label: 'Pedal Left Tower' },
          { id: 'great_left', index: 1, pos: [-2.6, 10.6, 4.5], label: 'Great Left Chest' },
          { id: 'swell_center', index: 2, pos: [0.0, 11.4, 3.3], label: 'Swell Expressive Box' },
          { id: 'great_right', index: 3, pos: [2.6, 10.6, 4.5], label: 'Great Right Chest' },
          { id: 'pedal_right', index: 4, pos: [5.2, 10.2, 4.4], label: 'Pedal Right Tower' },
        ];
  const numZones = zones.length;

  const bvh = new TriangleBVH(cathedral.triangles);
  const rand = mulberry32(seed);

  // Precompute material reflectivity, scattering & matKey lookup per triangle
  const triCount = cathedral.triangles.length;
  const triRefl = new Float32Array(triCount * NUM_BANDS);
  const triScat = new Float32Array(triCount);
  const triMatKeys = new Array(triCount);
  for (let i = 0; i < triCount; i++) {
    const matKey = cathedral.triangles[i].matKey || 'limestone';
    triMatKeys[i] = matKey;
    const library = cathedral.materials || MATERIALS;
    const mat = library[matKey] || MATERIALS[matKey];
    if (!mat) throw new Error(`Unknown acoustic material "${matKey}"`);
    for (let b = 0; b < NUM_BANDS; b++) {
      const alpha = Math.max(0.005, Math.min(0.95, mat.absorption[b] * damping));
      triRefl[i * NUM_BANDS + b] = 1.0 - alpha;
    }
    triScat[i] = Math.max(0.04, Math.min(0.98, mat.scattering * scatteringMult));
  }

  const [lx, ly, lz] = cathedral.listener.pos;

  // 5-Zone x 6-Band FOA Energy & Directional Intensity Histograms (2ms bins)
  const binSec = 0.002;
  const numBins = Math.ceil(maxDuration / binSec);
  const histW = Array.from({ length: numZones }, () =>
    Array.from({ length: NUM_BANDS }, () => new Float64Array(numBins))
  );
  const histX = Array.from({ length: numZones }, () =>
    Array.from({ length: NUM_BANDS }, () => new Float64Array(numBins))
  );
  const histY = Array.from({ length: numZones }, () =>
    Array.from({ length: NUM_BANDS }, () => new Float64Array(numBins))
  );
  const histZ = Array.from({ length: numZones }, () =>
    Array.from({ length: NUM_BANDS }, () => new Float64Array(numBins))
  );

  // Discrete early FOA reflection taps per zone
  const earlyTaps = Array.from({ length: numZones }, () => []);
  const directEnergies = new Float64Array(numZones);
  const directBandEnergies = Array.from({ length: numZones }, () => new Float64Array(NUM_BANDS));
  const directTimes = new Float64Array(numZones);
  const directOccluded = new Array(numZones).fill(false);
  const directShares = Array.from({ length: numZones }, () => new Float64Array(NUM_BANDS).fill(1));

  // Representative 3D visual rays (with full bounce-hit metadata for 3D overlay & Explainer Mode)
  const visualRays = [];
  const maxVisualPerZone = 22;

  // Listener arrival events for the Acoustic Explainer echogram & listener ear halo
  const listenerArrivals = [];
  const arrivalBins = new Array(85).fill(null).map(() => []); // 10ms time buckets across 0..850ms

  const raysPerZone = Math.max(160, Math.floor(numRays / numZones));
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let totalBounces = 0;
  let totalHitsAtListener = 0;
  let minArrivalTime = Infinity;

  const bandEnergy = new Float64Array(NUM_BANDS);
  const diffDir = [0, 0, 0];

  // --- Step 1: Trace all 5 Physical Organ Pipe Zones through the Shared BVH ---
  for (let zIdx = 0; zIdx < numZones; zIdx++) {
    const zone = zones[zIdx];
    const [sx0, sy0, sz0] = zone.pos;
    const zoneRayWeight = 1.0 / raysPerZone;

    // Step 1a: Direct sound path (Zone -> Listener) for metrics, pre-delay alignment & Explainer
    {
      const dx = lx - sx0;
      const dy = ly - sy0;
      const dz = lz - sz0;
      const dist = Math.hypot(dx, dy, dz);
      const safeDist = Math.max(0.25, dist);
      const ux = dx / safeDist, uy = dy / safeDist, uz = dz / safeDist;
      // What stands in the way, and how much of the zone gets round it (the same footprint as
      // the rays of Step 1b)
      const through = dist > 0.35
        ? directShare(bvh, zone.pos, zIdx === 2 ? 1.5 : 1.1, zIdx === 0 || zIdx === 4 ? 1.8 : 1.3, cathedral.listener.pos)
        : null;
      const occluded = Boolean(through && through.centreHidden);
      directOccluded[zIdx] = occluded;
      if (through) directShares[zIdx].set(through.share);
      const midShare = directShares[zIdx][2];

      const tDirect = safeDist / SPEED_OF_SOUND;
      directTimes[zIdx] = tDirect;
      if (tDirect < minArrivalTime) minArrivalTime = tDirect;

      // The same radiation pattern as the rays below, so direct and reflected sound add up to
      // one source. (Until 2026-12-09 this was an even sphere while the rays went forwards.)
      const freeField = directPathEnergy(
        zone.pos,
        cathedral.listener.pos,
        omni ? () => 1 : sourceDirectivity,
      ).energy;
      let eDirectSum = 0;
      for (let b = 0; b < NUM_BANDS; b++) {
        const air = Math.exp(-AIR_POWER_ALPHA[b] * safeDist);
        const bandDiff = directShares[zIdx][b];
        directBandEnergies[zIdx][b] = freeField * air * bandDiff;
        eDirectSum += freeField * air * bandDiff;
      }
      directEnergies[zIdx] = eDirectSum;

      visualRays.push({
        zoneIndex: zIdx,
        source: zone.id,
        isDirect: true,
        points: [[sx0, sy0, sz0], [lx, ly, lz]],
        hits: [
          {
            pos: [lx, ly, lz],
            normal: [-ux, -uy, -uz],
            dist: safeDist,
            time: tDirect,
            order: 0,
            matKey: 'listener',
            energy: midShare,
          },
        ],
        hitListener: !occluded,
        energy: midShare,
        order: 0,
      });

      listenerArrivals.push({
        time: tDirect,
        order: 0,
        zoneIndex: zIdx,
        hitPos: [sx0, sy0, sz0],
        normal: [ux, uy, uz],
        matKey: 'direct',
        energy: eDirectSum,
      });
    }

    // Step 1b: Monte Carlo Acoustic Ray Tracing from this pipe zone
    // Spread origins gently over the real physical pipe chest footprint
    const sp = zone.spread;
    const spreadX = sp ? sp[0] : zIdx === 2 ? 1.5 : 1.1;
    const spreadY = sp ? sp[1] : zIdx === 0 || zIdx === 4 ? 1.8 : 1.3;
    const spreadZ = sp ? sp[2] : 0.25;
    let zoneVisualCount = 0;
    const visualStride = Math.max(1, Math.floor(raysPerZone / maxVisualPerZone));

    for (let r = 0; r < raysPerZone; r++) {
      let ox = sx0 + (rand() - 0.5) * spreadX;
      let oy = sy0 + (rand() - 0.5) * spreadY;
      let oz = sz0 + (rand() - 0.3) * spreadZ;

      // Stratified Fibonacci sphere emission biased naturally forward into the nave
      const u = (r + rand()) / raysPerZone;
      const yDir = 1.0 - 2.0 * u;
      const rad = Math.sqrt(Math.max(0, 1.0 - yDir * yDir));
      const theta = goldenAngle * r + rand() * 0.3;
      let dx = Math.cos(theta) * rad;
      let dy = yDir;
      let dz = Math.sin(theta) * rad;

      if (!omni && dz < EMIT_BEHIND) dz = Math.abs(dz) * EMIT_SQUASH; // see sourceDirectivity()
      const dNorm = 1.0 / Math.hypot(dx, dy, dz);
      dx *= dNorm; dy *= dNorm; dz *= dNorm;

      for (let b = 0; b < NUM_BANDS; b++) bandEnergy[b] = zoneRayWeight;

      let totalDist = 0;
      const recordVisual = zoneVisualCount < maxVisualPerZone && r % visualStride === 0;
      const vPoints = recordVisual ? [[ox, oy, oz]] : null;
      const vHits = recordVisual ? [] : null;
      let vHitListener = false;

      for (let bounce = 1; bounce <= maxBounces; bounce++) {
        const hit = bvh.intersectClosest(ox, oy, oz, dx, dy, dz, 400.0);
        if (!hit) break;

        totalBounces++;
        const segDist = hit.t;
        totalDist += segDist;
        const arrTime = totalDist / SPEED_OF_SOUND;
        if (arrTime >= maxDuration) break;

        const hx = ox + dx * segDist;
        const hy = oy + dy * segDist;
        const hz = oz + dz * segDist;
        const nx = hit.nx, ny = hit.ny, nz = hit.nz;
        const triIdx = hit.triIdx;

        // Apply air absorption along segment + material surface reflection
        const reflBase = triIdx * NUM_BANDS;
        let maxBandE = 0;
        for (let b = 0; b < NUM_BANDS; b++) {
          const e = bandEnergy[b] * Math.exp(-AIR_POWER_ALPHA[b] * segDist) * triRefl[reflBase + b];
          bandEnergy[b] = e;
          if (e > maxBandE) maxBandE = e;
        }

        if (recordVisual && bounce <= 5) {
          vPoints.push([hx, hy, hz]);
          vHits.push({
            pos: [hx, hy, hz],
            normal: [nx, ny, nz],
            dist: totalDist,
            time: arrTime,
            order: bounce,
            matKey: triMatKeys[triIdx],
            energy: Math.min(1, Math.sqrt(bandEnergy[2] / zoneRayWeight)),
          });
        }

        if (maxBandE < zoneRayWeight * 3.0e-8) break;

        const px = hx + nx * 0.015;
        const py = hy + ny * 0.015;
        const pz = hz + nz * 0.015;

        const dotIn = dx * nx + dy * ny + dz * nz;
        const rx = dx - 2.0 * dotIn * nx;
        const ry = dy - 2.0 * dotIn * ny;
        const rz = dz - 2.0 * dotIn * nz;

        const scat = triScat[triIdx];

        // Unbiased strided Next-Event Estimation (NEE):
        // full NEE on bounces 1..14 for crisp early architecture, strided in late diffuse tail
        const neeStride = bounce <= 14 ? 1 : bounce <= 44 ? 2 : 4;
        const doNee = neeStride === 1 || ((bounce + r + zIdx) % neeStride === 0);

        const toLx = lx - px;
        const toLy = ly - py;
        const toLz = lz - pz;
        const distToListener = Math.hypot(toLx, toLy, toLz);
        const totalListenerDist = totalDist + distToListener;
        const tListen = totalListenerDist / SPEED_OF_SOUND;

        if (doNee && distToListener > 0.35 && tListen < maxDuration) {
          const ux = toLx / distToListener;
          const uy = toLy / distToListener;
          const uz = toLz / distToListener;
          const cosOut = ux * nx + uy * ny + uz * nz;

          if (cosOut > 0.01 && !bvh.isOccluded(px, py, pz, ux, uy, uz, distToListener)) {
            totalHitsAtListener++;

            // Physical BRDF: specular + diffuse on bounces 1..4, smooth cosine diffuse after bounce 4
            // (eliminates late Monte Carlo fireflies & pulsing!)
            const specAlign = Math.max(0, ux * rx + uy * ry + uz * rz);
            let brdf;
            if (bounce <= 4) {
              const diffuseBrdf = (scat * cosOut) / Math.PI;
              const specPower = 10.0;
              const specBrdf =
                ((1.0 - scat) * (specPower + 2.0) * Math.pow(specAlign, specPower)) / (2.0 * Math.PI);
              brdf = diffuseBrdf + Math.min(0.85, specBrdf);
            } else {
              brdf = cosOut / Math.PI;
            }

            const rawGeom = brdf / Math.max(4.0, distToListener * distToListener);
            const geomFactor = Math.min(0.06, rawGeom) * neeStride;

            // Incoming arrival unit direction (FROM listener TOWARD hit surface)
            const incX = -ux;
            const incY = -uy;
            const incZ = -uz;

            const bin = Math.floor(tListen / binSec);
            if (bin >= 0 && bin < numBins) {
              const saveTap = bounce <= 2 && tListen < 0.16 && geomFactor > 0.0022;
              const tapBands = saveTap ? new Float32Array(NUM_BANDS) : null;
              let contribMid = 0;

              for (let b = 0; b < NUM_BANDS; b++) {
                const airToL = Math.exp(-AIR_POWER_ALPHA[b] * distToListener);
                const contrib = bandEnergy[b] * geomFactor * airToL;
                histW[zIdx][b][bin] += contrib;
                // FOA dipoles: X = incZ (+Z/-Z), Y = incX (+X/-X), Z = incY (+Y/-Y)
                histX[zIdx][b][bin] += contrib * incZ;
                histY[zIdx][b][bin] += contrib * incX;
                histZ[zIdx][b][bin] += contrib * incY;
                if (saveTap) tapBands[b] = contrib;
                if (b === 2) contribMid = contrib;
              }

              if (saveTap) {
                earlyTaps[zIdx].push({
                  time: tListen,
                  bands: tapBands,
                  incX,
                  incY,
                  incZ,
                  sign: bounce % 2 === 1 ? -1 : 1,
                });
              }

              // Record stratified notable early/mid listener arrivals (0..850ms) for Explainer echogram
              if (tListen < 0.85 && bounce <= 12 && contribMid > 0) {
                const aBucket = Math.min(84, Math.floor(tListen * 100));
                const list = arrivalBins[aBucket];
                if (list.length < 3 || contribMid > list[list.length - 1].energy) {
                  const entry = {
                    time: tListen,
                    order: bounce,
                    zoneIndex: zIdx,
                    hitPos: [hx, hy, hz],
                    normal: [nx, ny, nz],
                    matKey: triMatKeys[triIdx],
                    energy: contribMid,
                  };
                  if (list.length < 3) {
                    list.push(entry);
                  } else {
                    list[list.length - 1] = entry;
                  }
                  // Keep top-3 strongest per 10ms bucket sorted descending by energy
                  for (let k = list.length - 1; k > 0 && list[k].energy > list[k - 1].energy; k--) {
                    const tmp = list[k];
                    list[k] = list[k - 1];
                    list[k - 1] = tmp;
                  }
                }
              }
            }

            if (recordVisual && bounce <= 3 && !vHitListener && specAlign > 0.6) {
              vHitListener = true;
            }
          }
        }

        // Sample next bounce direction (hybrid specular + Lambertian diffuse)
        if (rand() < scat) {
          sampleCosineHemisphere(nx, ny, nz, rand(), rand(), diffDir);
          dx = diffDir[0]; dy = diffDir[1]; dz = diffDir[2];
        } else {
          sampleCosineHemisphere(nx, ny, nz, rand(), rand(), diffDir);
          const micro = 0.08 * scat;
          dx = rx * (1 - micro) + diffDir[0] * micro;
          dy = ry * (1 - micro) + diffDir[1] * micro;
          dz = rz * (1 - micro) + diffDir[2] * micro;
          const invL = 1.0 / Math.hypot(dx, dy, dz);
          dx *= invL; dy *= invL; dz *= invL;
        }

        ox = px; oy = py; oz = pz;
      }

      if (recordVisual && vPoints.length >= 2) {
        zoneVisualCount++;
        visualRays.push({
          zoneIndex: zIdx,
          source: zone.id,
          isDirect: false,
          points: vPoints,
          hits: vHits,
          hitListener: vHitListener,
          energy: Math.min(1, Math.sqrt(bandEnergy[2] / zoneRayWeight) * 2.5 + 0.25),
          order: vPoints.length - 1,
        });
      }
    }
  }

  // Finalize compact sorted listenerArrivals list (~200 items max) with normalized relative energies
  {
    const reflArrivals = [];
    for (let b = 0; b < arrivalBins.length; b++) {
      for (const item of arrivalBins[b]) reflArrivals.push(item);
    }
    let maxDirectE = 1e-18;
    for (let i = 0; i < listenerArrivals.length; i++) {
      if (listenerArrivals[i].energy > maxDirectE) maxDirectE = listenerArrivals[i].energy;
    }
    let maxReflE = 1e-18;
    for (let i = 0; i < reflArrivals.length; i++) {
      if (reflArrivals[i].energy > maxReflE) maxReflE = reflArrivals[i].energy;
    }
    // Scale reflected arrival energies smoothly relative to direct sound for echogram display
    for (let i = 0; i < listenerArrivals.length; i++) {
      listenerArrivals[i].energy = Math.min(1.0, listenerArrivals[i].energy / maxDirectE);
    }
    // Cap reflected arrivals to ~195 strongest/representative
    reflArrivals.sort((a, b) => a.time - b.time);
    const step = reflArrivals.length > 195 ? reflArrivals.length / 195 : 1;
    for (let f = 0; f < reflArrivals.length && listenerArrivals.length < 200; f += step) {
      const item = reflArrivals[Math.floor(f)];
      item.energy = Math.min(0.85, Math.sqrt(item.energy / maxReflE) * 0.72);
      listenerArrivals.push(item);
    }
    listenerArrivals.sort((a, b) => a.time - b.time);
  }

  // --- Step 2: Acoustic Analysis (Schroeder Backward Integration across all 5 zones) ---
  const combinedBroadband = new Float64Array(numBins);
  const pooledBandW = Array.from({ length: NUM_BANDS }, () => new Float64Array(numBins));
  const bandMetrics = [];
  const reflectionRt60 = [];

  // The histograms hold reflections only. Decay times, clarity and the direct-to-reverberant
  // ratio are measures of everything that arrives, so the direct sound of each zone goes in
  // at its own arrival time before they are taken. (Until 2026-12-09 it was left out: clarity
  // near the organ came out too low, and the ratio subtracted a direct sound that was not there.)
  const withDirect = (curve, energyOfZone) => {
    const whole = Float64Array.from(curve);
    let direct = 0;
    for (let z = 0; z < numZones; z++) {
      const e = energyOfZone(z);
      whole[Math.min(numBins - 1, Math.floor(directTimes[z] / binSec))] += e;
      direct += e;
    }
    return { whole, direct };
  };

  for (let b = 0; b < NUM_BANDS; b++) {
    const bandSum = pooledBandW[b];
    for (let i = 0; i < numBins; i++) {
      let s = 0;
      for (let z = 0; z < numZones; z++) s += histW[z][b][i];
      bandSum[i] = s;
      if (b === 2 || b === 3) combinedBroadband[i] += s * 0.5;
    }
    // The length of the impulse responses goes by the reflections alone, as it always has.
    reflectionRt60.push(analyzeEnergyCurve(bandSum, binSec, 0).rt60);
    const all = withDirect(bandSum, (z) => directBandEnergies[z][b]);
    const m = analyzeEnergyCurve(all.whole, binSec, all.direct);
    bandMetrics.push({
      freq: OCTAVE_BANDS[b],
      rt60: m.rt60,
      edt: m.edt,
      c80: m.c80,
      edcDb: m.edcDb,
    });
  }

  const allBroadband = withDirect(combinedBroadband, (z) => 0.5 * (directBandEnergies[z][2] + directBandEnergies[z][3]));
  const broadbandMetrics = analyzeEnergyCurve(allBroadband.whole, binSec, allBroadband.direct);

  const maxBandRt60 = Math.max(
    1.8,
    ...reflectionRt60.map((rt) => (Number.isFinite(rt) ? rt : 0))
  );
  let irDuration = Math.min(maxDuration, Math.max(2.2, maxBandRt60 * 1.15));
  if (Number.isFinite(options.irSeconds) && options.irSeconds > 0) {
    irDuration = Math.min(maxDuration, options.irSeconds);
  }
  const irSamples = Math.floor(irDuration * sampleRate);
  const irBins = Math.min(numBins, Math.ceil(irDuration / binSec));

  // Pre-delay aligned to nearest direct arrival so organ keys feel crisp and responsive
  // while preserving inter-zone arrival offsets and exact room early reflections
  // The organ trims the response so the first arrival sits at the start of
  // the buffer (the dry sound is played separately, on a delay). An offline
  // mix of several singers needs every response on one clock, so
  // keepAbsoluteTime leaves t = 0 at the moment the sound is emitted.
  const directDelayOffset = options.keepAbsoluteTime
    ? 0
    : Number.isFinite(minArrivalTime)
      ? Math.max(0, minArrivalTime - 0.002)
      : 0;
  const directBin = Math.floor(directDelayOffset / binSec);

  // --- Step 3: Synthesize 5 x 4-Channel First-Order Ambisonics (W, X, Y, Z) IRs ---
  const zoneFoaIRs = Array.from({ length: numZones }, () => [
    new Float32Array(irSamples), // W (omni)
    new Float32Array(irSamples), // X (+Z/-Z)
    new Float32Array(irSamples), // Y (+X/-X)
    new Float32Array(irSamples), // Z (+Y/-Y)
  ]);

  const biquads = buildBandBiquads(sampleRate);

  // Reusable scratch buffers for zero-GC synthesis
  const whiteW = new Float32Array(irSamples);
  const whiteX = new Float32Array(irSamples);
  const whiteY = new Float32Array(irSamples);
  const whiteZ = new Float32Array(irSamples);

  const tmpSm = new Float64Array(irBins);
  const envW = new Float64Array(irBins);
  const envX = new Float64Array(irBins);
  const envY = new Float64Array(irBins);
  const envZ = new Float64Array(irBins);

  // Per-bin FOA mixing parameters (precomputed once per zone & band)
  const binAmp = new Float32Array(irBins);
  const binCx = new Float32Array(irBins);
  const binCy = new Float32Array(irBins);
  const binCz = new Float32Array(irBins);
  const binDiff = new Float32Array(irBins);

  // Adaptive 2-pass Gaussian-like kernel radius table (identical for W, X, Y, Z to preserve Cauchy-Schwarz)
  const radii = new Int32Array(irBins);
  for (let i = 0; i < irBins; i++) {
    const tRel = Math.max(0, (i - directBin) * binSec);
    radii[i] =
      tRel < 0.045
        ? 1
        : tRel < 0.12
          ? 4
          : tRel < 0.30
            ? 14
            : tRel < 0.70
              ? 32
              : 55;
  }

  const prefixBuf = new Float64Array(irBins + 1);

  // Pre-smooth pooled omnidirectional late-tail reference per band for ultra-silky variance reduction > 0.45s
  const pooledSmoothW = Array.from({ length: NUM_BANDS }, () => new Float64Array(irBins));
  for (let b = 0; b < NUM_BANDS; b++) {
    smoothHistogram2Pass(pooledBandW[b], pooledSmoothW[b], tmpSm, prefixBuf, radii, irBins);
    const invZ = 1.0 / numZones;
    for (let i = 0; i < irBins; i++) pooledSmoothW[b][i] *= invZ;
  }

  const binSamples = binSec * sampleRate;
  const invBinSamples = 1.0 / binSamples;
  const directOffsetSamples = Math.floor(directDelayOffset * sampleRate);
  const fadeInSamples = Math.min(irSamples, Math.floor(0.004 * sampleRate));
  const fadeOutSamples = Math.min(irSamples, Math.floor(0.18 * sampleRate));
  const maxSampleIdx = Math.min(
    irSamples,
    Math.floor((irBins - 1) * binSamples) - directOffsetSamples
  );

  for (let zIdx = 0; zIdx < numZones; zIdx++) {
    const [outW, outX, outY, outZ] = zoneFoaIRs[zIdx];

    generateZoneCarriers(seed, zIdx, irSamples, sampleRate, whiteW, whiteX, whiteY, whiteZ);

    for (let b = 0; b < NUM_BANDS; b++) {
      smoothHistogram2Pass(histW[zIdx][b], envW, tmpSm, prefixBuf, radii, irBins);
      smoothHistogram2Pass(histX[zIdx][b], envX, tmpSm, prefixBuf, radii, irBins);
      smoothHistogram2Pass(histY[zIdx][b], envY, tmpSm, prefixBuf, radii, irBins);
      smoothHistogram2Pass(histZ[zIdx][b], envZ, tmpSm, prefixBuf, radii, irBins);

      const poolRef = pooledSmoothW[b];
      const bwComp = BAND_COMP[b];

      for (let i = 0; i < irBins; i++) {
        const tRel = Math.max(0, (i - directBin) * binSec);
        let eW = envW[i];
        if (tRel > 0.45) {
          const blend = Math.min(0.35, (tRel - 0.45) * 0.7);
          eW = eW * (1.0 - blend) + poolRef[i] * blend;
        }
        if (eW <= 1e-22) {
          binAmp[i] = 0;
          binCx[i] = 0;
          binCy[i] = 0;
          binCz[i] = 0;
          binDiff[i] = 0;
          continue;
        }
        binAmp[i] = Math.sqrt(eW) * bwComp;

        const invE = 1.0 / Math.max(eW, envW[i], 1e-22);
        let cx = envX[i] * invE;
        let cy = envY[i] * invE;
        let cz = envZ[i] * invE;
        const r2 = cx * cx + cy * cy + cz * cz;
        if (r2 > 0.990025) {
          const s = 0.995 / Math.sqrt(r2);
          cx *= s;
          cy *= s;
          cz *= s;
          binDiff[i] = Math.sqrt((1.0 - 0.990025) / 3.0);
        } else {
          binDiff[i] = Math.sqrt(Math.max(0, (1.0 - r2) / 3.0));
        }
        binCx[i] = cx;
        binCy[i] = cy;
        binCz[i] = cz;
      }

      synthesizeBandFoa(
        biquads[b],
        whiteW, whiteX, whiteY, whiteZ,
        outW, outX, outY, outZ,
        binAmp, binCx, binCy, binCz, binDiff,
        directOffsetSamples, binSamples, invBinSamples, maxSampleIdx
      );
    }

    // Add discrete 1st/2nd-order architectural early reflections directly in 3D FOA space
    const taps = earlyTaps[zIdx];
    for (let k = 0; k < taps.length; k++) {
      const tap = taps[k];
      const tRel = tap.time - directDelayOffset;
      if (tRel < 0.002 || tRel >= irDuration - 0.01) continue;
      const sIdx = Math.floor(tRel * sampleRate);
      if (sIdx <= 1 || sIdx >= irSamples - 2) continue;

      let amp = 0;
      for (let b = 0; b < NUM_BANDS; b++) amp += Math.sqrt(tap.bands[b]);
      amp *= 0.062 * tap.sign;

      const aW = amp;
      const aX = amp * tap.incZ;
      const aY = amp * tap.incX;
      const aZ = amp * tap.incY;

      // 3-tap warm limestone kernel [0.22, 0.56, 0.22]
      outW[sIdx - 1] += aW * 0.22; outW[sIdx] += aW * 0.56; outW[sIdx + 1] += aW * 0.22;
      outX[sIdx - 1] += aX * 0.22; outX[sIdx] += aX * 0.56; outX[sIdx + 1] += aX * 0.22;
      outY[sIdx - 1] += aY * 0.22; outY[sIdx] += aY * 0.56; outY[sIdx + 1] += aY * 0.22;
      outZ[sIdx - 1] += aZ * 0.22; outZ[sIdx] += aZ * 0.56; outZ[sIdx + 1] += aZ * 0.22;
    }

    // Click-free 4ms fade-in & 180ms cosine-squared fade-out across all 4 FOA channels
    for (let ch = 0; ch < 4; ch++) {
      const buf = zoneFoaIRs[zIdx][ch];
      // The 4 ms fade exists so an organ buffer that starts on the direct
      // sound does not click. With absolute time the start of the buffer
      // is silence before the direct sound, and fading it would eat a
      // singer who is standing close.
      if (!options.keepAbsoluteTime) {
        for (let i = 0; i < fadeInSamples; i++) {
          buf[i] *= i / fadeInSamples;
        }
      }
      const tailStart = irSamples - fadeOutSamples;
      for (let i = 0; i < fadeOutSamples; i++) {
        const g = Math.cos((i / fadeOutSamples) * Math.PI * 0.5);
        buf[tailStart + i] *= g * g;
      }
    }
  }

  // --- Step 4: Exact 0 dB Unity-Power Normalization Across Summed FOA Stereo Decode ---
  // Measure exact yaw-averaged (0°, 90°, 180°, 270°) decoded stereo power per zone:
  //   P_z = FOA_W_GAIN^2 * E[W_z^2] + 0.5 * FOA_DIR_GAIN^2 * (E[X_z^2] + E[Y_z^2])
  // Using one global scalar normGain preserves natural relative distance attenuation
  // between the 5 organ zones (e.g. recessed Swell vs Great/Pedal facade) while locking
  // average steady-state decoded stereo power to exact 0.0 dB (1.0)!
  const w2 = FOA_W_GAIN * FOA_W_GAIN;
  const d2Half = 0.5 * FOA_DIR_GAIN * FOA_DIR_GAIN;
  let totalDecodePower = 0;
  for (let z = 0; z < numZones; z++) {
    const [chW, chX, chY] = zoneFoaIRs[z];
    let eW = 0, eX = 0, eY = 0;
    for (let i = 0; i < irSamples; i++) {
      eW += chW[i] * chW[i];
      eX += chX[i] * chX[i];
      eY += chY[i] * chY[i];
    }
    totalDecodePower += w2 * eW + d2Half * (eX + eY);
  }

  //
  // That scalar is right for one listening position only. Scaled like this at every position,
  // the reverberation would be equally loud beside the pipes and at the far end of the nave.
  // So a caller that moves the listener passes `options.outputGain`: the gain this function
  // returned (`outputGain`) for the same building traced from its reference position (the
  // organ bench). Every other position is then scaled by that one number and keeps the level
  // the tracer found for it, louder or quieter than the bench.
  const avgDecodePower = totalDecodePower / numZones;
  const fixedGain = Number(options.outputGain);
  const hasFixedGain = Number.isFinite(fixedGain) && fixedGain > 0;
  // preserveLevel skips the 0 dB normalisation. Several singers in one mix
  // must keep the loudness the path length gave them. The organ does not
  // set this flag, so its gain is unchanged.
  const preserveLevel = options.preserveLevel === true;
  let outputGain = preserveLevel
    ? 1
    : hasFixedGain
      ? fixedGain
      : avgDecodePower > 1e-18
        ? Math.sqrt(1.0 / avgDecodePower)
        : 1.0;

  if (!hasFixedGain && !preserveLevel) {
    let rawPeak = 0;
    for (let z = 0; z < numZones; z++) {
      for (let c = 0; c < 4; c++) {
        const buf = zoneFoaIRs[z][c];
        for (let i = 0; i < irSamples; i++) {
          const a = buf[i] < 0 ? -buf[i] : buf[i];
          if (a > rawPeak) rawPeak = a;
        }
      }
    }
    if (rawPeak * outputGain > 0.92) outputGain = 0.92 / rawPeak;
  }

  for (let z = 0; z < numZones; z++) {
    for (let c = 0; c < 4; c++) {
      const buf = zoneFoaIRs[z][c];
      for (let i = 0; i < irSamples; i++) buf[i] *= outputGain;
    }
  }

  // Downsample 6-band Schroeder EDC curves (~160 points) for Acoustics Lab UI graph
  const graphPoints = 160;
  const edcGraph = bandMetrics.map((m) => {
    const pts = new Float32Array(graphPoints);
    for (let i = 0; i < graphPoints; i++) {
      const idx = Math.min(irBins - 1, Math.floor((i / (graphPoints - 1)) * (irBins - 1)));
      pts[i] = m.edcDb[idx];
    }
    return { freq: m.freq, rt60: m.rt60, points: pts };
  });

  const computeMs = Math.round(performance.now() - tStart);

  return {
    sampleRate,
    irDuration,
    irSamples,
    zoneFoaIRs, // [5][4] Float32Arrays: zone -> [W, X, Y, Z]
    zones,
    consolePos: cathedral.consolePos || [0, 8.6, 4.9],
    listenerPos: cathedral.listener.pos,
    bounds: cathedral.bounds,
    directDelayMs: Math.round(directDelayOffset * 1000 * 10) / 10,
    directDelayOffset,
    directTimes: Array.from(directTimes),
    // Energy that reaches the listener per zone and octave band, for a source of unit power:
    // the direct path, and everything that arrives by way of the walls.
    bandEnergies: {
      direct: directBandEnergies.map((a) => Array.from(a)),
      reverberant: histW.map((bands) => bands.map((h) => { let e = 0; for (let i = 0; i < irBins; i++) e += h[i]; return e; })),
    },
    // Gain for the engine's direct sound: a zone whose direct energy here is E is played at
    // directGain * sqrt(E) into its panner, when the dry and wet buses stand at the same gain.
    // The 2 is the panner's: it gives each ear half the power of a source straight ahead.
    directGain: outputGain * Math.sqrt(2.0 * binSamples * REVERB_POWER_PER_ENERGY),
    // For the engine's direct sound, per zone: the gain of what gets round whatever is in the
    // way (500 Hz), and how much more than that the treble loses (2 and 4 kHz against 500 Hz, dB)
    directOcclusion: directShares.map((share) => Math.sqrt(share[2])),
    directTrebleDb: directShares.map((share) => 10 * Math.log10(Math.sqrt(share[4] * share[5]) / share[2])),
    outputGain,                       // what the impulse responses were multiplied by
    rawDecodePower: avgDecodePower,   // their mean decoded power before that
    visualRays,
    listenerArrivals,
    metrics: {
      rt60: broadbandMetrics.rt60,
      edt: broadbandMetrics.edt,
      c80: broadbandMetrics.c80,
      drr: broadbandMetrics.drr,
      volume: Math.round(cathedral.volume),
      surfaceArea: Math.round(cathedral.totalArea),
      meanFreePath: cathedral.meanFreePath,
      numRays,
      totalBounces,
      totalHitsAtListener,
      computeMs,
      bandRt60: bandMetrics.map((m) => ({ freq: m.freq, rt60: m.rt60 })),
    },
    edcGraph,
  };
}
