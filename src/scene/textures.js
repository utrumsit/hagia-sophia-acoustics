/**
 * Procedural texture library for the cathedral, organ and console.
 *
 * Everything is generated on canvases at startup, no external assets. Tiling PBR sets are
 * computed in linear albedo / meters of height / roughness and packed by `buildTextureSet`
 * (see `textures-core.js`) into `{ map, bumpMap, roughnessMap, normalMap }`:
 *
 *   limestone         coursed ashlar wall, 3.2 m tile (UV = world meters / 3.2)
 *   limestoneDressed  monolithic dressed stone for piers, ribs and mouldings (bed joints
 *                     only, running along constant V), 3.2 m tile
 *   plaster           limewashed vault web, 3.2 m tile
 *   marble            worn two-tone stone paving, 8 x 8 slabs of 0.55 m in a 4.4 m tile
 *   sanctuaryMarble   polished veined marble in 0.8 m slabs, 2.4 m tile
 *   oak               aged quarter-sawn oak boards, 1 m tile, grain along V
 *   pipeMetal         polished tin / spotted metal, neutral albedo meant to be tinted
 *   gilding, iron, velvet   small detail sets for the liturgical furnishings
 *
 * Stained glass and rose windows live in `textures-glass.js`.
 */

import * as THREE from 'three';
import {
  TAU, mulberry32, clamp01, smooth01, makeCanvas, resolveAnisotropy,
  bankField, takeField, releaseNoiseBank, fbmField, buildTextureSet, BANK_SIZE,
} from './textures-core.js';
import {
  createStainedGlassTexture, createRoseWindowTexture, createRoseTraceryTextures,
  createLancetTraceryTextures,
} from './textures-glass.js';

export { createStainedGlassTexture, createRoseWindowTexture, createRoseTraceryTextures, createLancetTraceryTextures };

// Physical size of one texture tile in meters. The material library maps the floor sets in
// world space with these; the stone and oak values must match `cathedral-layout.js`.
export const TEXTURE_TILE_METERS = {
  limestone: 3.2,
  limestoneDressed: 3.2,
  plaster: 3.2,
  marble: 4.4,
  sanctuaryMarble: 2.4,
  oak: 1.0,
  pipeMetal: 0.5,
};

// Base linear albedo of the main materials (before per-block variation and weathering).
const LIMESTONE_BASE = [0.5, 0.45, 0.365];
const DRESSED_STONE_BASE = [0.525, 0.475, 0.385];
const PLASTER_BASE = [0.6, 0.555, 0.465];
const PAVING_LIGHT_BASE = [0.41, 0.365, 0.285];
const PAVING_DARK_BASE = [0.16, 0.155, 0.15];
const OAK_BASE = [0.2, 0.118, 0.055];
const TIN_BASE = [0.82, 0.81, 0.79];

// ---------------------------------------------------------------------------
// 1. Limestone: coursed ashlar wall and monolithic dressed stone
// ---------------------------------------------------------------------------

/** Vertical joint positions (px) for one course, kept away from the joints in `avoid`. */
function makeCourseJoints(rng, size, minLen, maxLen, avoid) {
  let best = null;
  let bestScore = -1;
  for (let attempt = 0; attempt < 60; attempt++) {
    const n = 3 + ((rng() * 3) | 0);
    const weights = [];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const v = 0.55 + rng() * 0.9;
      weights.push(v);
      sum += v;
    }
    let ok = true;
    for (let i = 0; i < n; i++) {
      const len = (weights[i] / sum) * size;
      if (len < minLen || len > maxLen) ok = false;
    }
    if (!ok) continue;
    const joints = [];
    let acc = rng() * size;
    for (let i = 0; i < n; i++) {
      joints.push(Math.round(acc) % size);
      acc += (weights[i] / sum) * size;
    }
    let score = size;
    for (const j of joints) {
      for (const a of avoid) {
        let d = Math.abs(j - a);
        d = Math.min(d, size - d);
        if (d < score) score = d;
      }
    }
    if (score > bestScore) {
      best = joints;
      bestScore = score;
    }
    if (bestScore > 72) break;
  }
  return best.sort((a, b) => a - b);
}

function generateAshlar(o, anisotropy) {
  const N = 1024;
  const rng = mulberry32(o.seed);
  const cloud = takeField('cloud', N, o.shift, o.shift * 3 + 17);
  const cloud2 = takeField('cloud2', N, o.shift * 5 + 301, o.shift + 77);
  const fine = takeField('fine', N, o.shift * 7 + 13, o.shift * 2 + 5);
  const white = takeField('white', N, o.shift * 11 + 3, o.shift + 500);
  const bed = takeField('fibre', N, o.shift + 40, o.shift * 3 + 600, true); // faint bedding along the courses
  const drip = takeField('fibre', N, o.shift * 2 + 700, o.shift + 150);        // run-off streaks under bed joints

  // Course and block layout
  const courseOfRow = new Uint8Array(N);
  const courses = [];
  let y0 = 0;
  let firstBlock = 0;
  let prevJoints = [];
  let firstJoints = [];
  for (let c = 0; c < o.courses.length; c++) {
    const h = o.courses[c];
    let joints = [];
    if (!o.monolithic) {
      const avoid = c === o.courses.length - 1 ? prevJoints.concat(firstJoints) : prevJoints;
      joints = makeCourseJoints(rng, N, o.minLen, o.maxLen, avoid);
      if (c === 0) firstJoints = joints;
      prevJoints = joints;
    }
    const nBlocks = Math.max(1, joints.length);
    const blockAt = new Uint8Array(N);
    const dJoint = new Float32Array(N);
    const lxAt = new Uint16Array(N);
    const wrapAt = new Uint8Array(N);
    for (let x = 0; x < N; x++) {
      if (joints.length === 0) {
        blockAt[x] = 0;
        dJoint[x] = 1e6;
        lxAt[x] = x;
        continue;
      }
      let k = joints.length - 1;
      for (let j = 0; j < joints.length; j++) {
        if (joints[j] <= x) k = j;
      }
      if (x < joints[0]) k = joints.length - 1;
      const start = joints[k];
      const end = joints[(k + 1) % joints.length];
      const fromStart = (x - start + N) % N;
      const toEnd = (end - x + N) % N;
      blockAt[x] = k;
      wrapAt[x] = x < joints[0] ? 1 : 0; // part of the block that started before the tile edge
      lxAt[x] = fromStart;
      dJoint[x] = Math.min(fromStart + 0.5, toEnd - 0.5 < 0 ? 0.5 : toEnd - 0.5);
    }
    for (let y = y0; y < y0 + h; y++) courseOfRow[y] = c;
    courses.push({ y0, h, blockAt, dJoint, lxAt, wrapAt, first: firstBlock });
    firstBlock += nBlocks;
    y0 += h;
  }

  // Per-block character: tone, warmth, tooling direction, slight relief
  const total = firstBlock;
  const bTone = new Float32Array(total);
  const bWarm = new Float32Array(total);
  const bRough = new Float32Array(total);
  const bCos = new Float32Array(total);
  const bSin = new Float32Array(total);
  const bFreq = new Float32Array(total);
  const bTool = new Float32Array(total);
  const bH = new Float32Array(total);
  const bId = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    bId[i] = ((i * 7) % 32) / 31; // 32 identity levels, decoded by the stone shader
    const tone = 1 + (rng() - 0.5) * 2 * o.toneVar;
    bTone[i] = tone;
    bWarm[i] = (rng() - 0.5) * 0.07;
    bRough[i] = (rng() - 0.5) * 0.08;
    const ang = o.toolAngle + (rng() - 0.5) * o.toolAngleVar;
    bCos[i] = Math.cos(ang);
    bSin[i] = Math.sin(ang);
    bFreq[i] = TAU / (o.toolPitch * (0.8 + rng() * 0.5));
    bTool[i] = o.toolAmp * (0.35 + rng());
    bH[i] = (rng() - 0.5) * o.blockRelief;
  }

  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);
  const blockId = new Float32Array(N * N);
  const blockWrap = new Float32Array(N * N);
  const [baseR, baseG, baseB] = o.base;

  for (let y = 0; y < N; y++) {
    const C = courses[courseOfRow[y]];
    const ly = y - C.y0;
    const dyJ = Math.min(ly + 0.5, C.h - ly - 0.5);
    const row = y * N;
    for (let x = 0; x < N; x++) {
      const i = row + x;
      const blk = C.first + C.blockAt[x];
      const dxJ = C.dJoint[x];
      const cl = cloud[i];
      const c2 = cloud2[i];
      const fn = fine[i];
      const wh = white[i];

      // Distance to the nearest joint, with a ragged arris
      const d = (dxJ < dyJ ? dxJ : dyJ) + (fn - 0.5) * 1.5;
      const j = clamp01(o.jointHalf + 0.7 - d);
      const chip = smooth01((c2 - 0.6) / 0.14);
      const arrisW = 2 + chip * 6;
      const e = d < arrisW ? 1 - (d < 0 ? 0 : d) / arrisW : 0;

      // Stone body: per-block tone, mottling, grain and small vugs
      const pit = clamp01((0.165 - fn) * 22);
      const stain = clamp01(1 - Math.abs(c2 - 0.37) / 0.012) * smooth01((cl - 0.5) / 0.1); // faint iron staining
      const runLen = 30 + 90 * cl; // px; run-off under a bed joint dies out within 10-35 cm
      const run = ly < runLen ? smooth01((drip[i] - 0.7) / 0.12) * (1 - ly / runLen) * (1 - ly / runLen) : 0;
      let tone = bTone[blk] * (1 + (cl - 0.5) * 0.11 + (fn - 0.5) * 0.13 + (wh - 0.5) * 0.07 + (bed[i] - 0.5) * o.bedding);
      tone *= (1 - 0.13 * pit) * (1 - 0.035 * stain) * (1 - o.drips * run);
      let pr = baseR * tone * (1 + bWarm[blk]);
      let pg = baseG * tone;
      let pb = baseB * tone * (1 - bWarm[blk] * 1.4 - stain * 0.05);

      // Thin lime joint: mostly a little darker than the stone, paler where repointed
      if (j > 0) {
        const mt = 0.68 + 0.42 * smooth01((c2 - 0.55) / 0.15) + (wh - 0.5) * 0.08;
        const k = j * o.jointStrength;
        pr += (baseR * mt - pr) * k;
        pg += (baseG * mt * 0.99 - pg) * k;
        pb += (baseB * mt * 0.97 - pb) * k;
      }

      const tool = bTool[blk] * (0.25 + 0.75 * c2) * Math.sin((C.lxAt[x] * bCos[blk] + ly * bSin[blk]) * bFreq[blk] + cl * 16 + fn * 3);
      r[i] = pr;
      g[i] = pg;
      b[i] = pb;
      height[i] = bH[blk] + (cl - 0.5) * 0.0018 + (fn - 0.5) * 0.0005 + tool
        - pit * 0.0005 - e * e * o.arrisDepth * (1 + chip) - j * o.jointDepth;
      rough[i] = o.roughBase + bRough[blk] + (c2 - 0.5) * 0.1 + pit * 0.05 + j * 0.06;
      blockId[i] = bId[blk];
      blockWrap[i] = C.wrapAt[x];
    }
  }

  // Roughness map extras: R = block wraps in from the previous tile, B = block identity.
  // The stone shader turns these into a different tone for every block instance.
  return buildTextureSet({
    size: N, r, g, b, height, rough,
    auxR: blockWrap,
    auxB: blockId,
    tileMeters: TEXTURE_TILE_METERS.limestone,
    bumpSpan: 0.008,
    anisotropy,
  });
}

/** Coursed ashlar wall: 9 courses of 0.31-0.42 m, blocks 0.5-1.1 m long, 6 mm joints. */
export function createLimestoneTextures(rendererOrAniso) {
  return generateAshlar({
    seed: 4109,
    shift: 0,
    courses: [115, 106, 128, 99, 122, 109, 134, 102, 109],
    minLen: 150,
    maxLen: 362,
    monolithic: false,
    base: LIMESTONE_BASE,
    toneVar: 0.012,
    drips: 0.07,
    jointHalf: 0.8,
    jointStrength: 0.85,
    jointDepth: 0.0016,
    arrisDepth: 0.0006,
    bedding: 0.06,
    blockRelief: 0.0012,
    toolAngle: 0.7,
    toolAngleVar: 1.5,
    toolPitch: 4.0,
    toolAmp: 0.00006,
    roughBase: 0.88,
  }, resolveAnisotropy(rendererOrAniso));
}

/**
 * Dressed stone for piers, shafts, ribs and mouldings: finer vertical tooling, no vertical
 * joints, faint bed joints every 0.44-0.6 m along V (so the member axis should map to V).
 */
export function createDressedStoneTextures(rendererOrAniso) {
  return generateAshlar({
    seed: 5227,
    shift: 389,
    courses: [166, 141, 192, 154, 179, 192],
    monolithic: true,
    base: DRESSED_STONE_BASE,
    toneVar: 0.008,
    drips: 0.04,
    jointHalf: 0.55,
    jointStrength: 0.45,
    jointDepth: 0.001,
    arrisDepth: 0.0003,
    bedding: 0.035,
    blockRelief: 0.0004,
    toolAngle: 0.0,
    toolAngleVar: 0.25,
    toolPitch: 3.4,
    toolAmp: 0.00004,
    roughBase: 0.8,
  }, resolveAnisotropy(rendererOrAniso));
}

// ---------------------------------------------------------------------------
// 2. Limewashed plaster for the vault webs
// ---------------------------------------------------------------------------

export function createPlasterTextures(rendererOrAniso) {
  const N = 512;
  const cloud = takeField('cloud', N, 211, 640);
  const cloud2 = takeField('cloud2', N, 97, 431);
  const fine = takeField('fine', N, 55, 708);
  const white = takeField('white', N, 9, 91);
  const brush = takeField('fibre', N, 300, 12, true); // strokes along U

  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);
  const courseH = 32; // faint ghost of the web coursing under the limewash, 0.2 m

  for (let y = 0; y < N; y++) {
    const gy = y % courseH;
    const ghostLine = clamp01(1 - Math.min(gy, courseH - gy) / 1.3);
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const cl = cloud[i];
      const c2 = cloud2[i];
      const fn = fine[i];
      const crack = clamp01(1 - Math.abs(c2 - 0.5) / 0.005) * smooth01((cl - 0.5) / 0.1);
      const ghost = ghostLine * smooth01((c2 - 0.48) / 0.16);
      let tone = 1 + (cl - 0.5) * 0.2 + (c2 - 0.5) * 0.1 + (fn - 0.5) * 0.05 + (white[i] - 0.5) * 0.03;
      tone *= (1 - 0.32 * crack) * (1 - 0.06 * ghost);
      r[i] = PLASTER_BASE[0] * tone;
      g[i] = PLASTER_BASE[1] * tone;
      b[i] = PLASTER_BASE[2] * tone * (1 - (0.5 - c2) * 0.1);
      height[i] = (cl - 0.5) * 0.005 + (fn - 0.5) * 0.0006 + (brush[i] - 0.5) * 0.0005
        - crack * 0.0012 - ghost * 0.0005;
      rough[i] = 0.92 + (c2 - 0.5) * 0.1;
    }
  }

  return buildTextureSet({
    size: N, r, g, b, height, rough,
    tileMeters: TEXTURE_TILE_METERS.plaster,
    bumpSpan: 0.008,
    anisotropy: resolveAnisotropy(rendererOrAniso),
  });
}

// ---------------------------------------------------------------------------
// 3. Worn stone paving: cream limestone and dark grey stone, 0.55 m slabs
// ---------------------------------------------------------------------------

export function createMarbleFloorTextures(rendererOrAniso) {
  const N = 1024;
  const M = N - 1;
  const G = 8;
  const S = N / G; // 128 px per slab
  const half = (S - 1) * 0.5;
  const texel = TEXTURE_TILE_METERS.marble / N;
  const rng = mulberry32(8807);

  const cloudSrc = bankField('cloud');
  const cloud2Src = bankField('cloud2');
  const dirt = takeField('cloud2', N, 613, 250);
  const fine = takeField('fine', N, 401, 133);
  const white = takeField('white', N, 71, 300);

  const count = G * G;
  const sTone = new Float32Array(count);
  const sWarm = new Float32Array(count);
  const sRough = new Float32Array(count);
  const sAx = new Float32Array(count);
  const sAy = new Float32Array(count);
  const sLevel = new Float32Array(count);
  const sOx = new Int32Array(count);
  const sOy = new Int32Array(count);
  const sFlip = new Uint8Array(count);
  const sCrack = new Float32Array(count * 4); // px, py, nx, ny; nx = 0 and ny = 0 means none
  for (let i = 0; i < count; i++) {
    sTone[i] = 1 + (rng() - 0.5) * 0.34;
    sWarm[i] = (rng() - 0.5) * 0.12;
    sRough[i] = (rng() - 0.5) * 0.16;
    sAx[i] = (rng() - 0.5) * 0.007; // slab tilt (slope), about +-0.2 degrees
    sAy[i] = (rng() - 0.5) * 0.007;
    sLevel[i] = (rng() - 0.5) * 0.0008;
    sOx[i] = (rng() * N) | 0;
    sOy[i] = (rng() * N) | 0;
    sFlip[i] = (rng() * 8) | 0;
    if (rng() < 0.09) {
      const a = rng() * Math.PI;
      sCrack[i * 4] = half + (rng() - 0.5) * 50;
      sCrack[i * 4 + 1] = half + (rng() - 0.5) * 50;
      sCrack[i * 4 + 2] = Math.cos(a);
      sCrack[i * 4 + 3] = Math.sin(a);
    }
  }

  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const sy = (y / S) | 0;
    const ly = y - sy * S;
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const sx = (x / S) | 0;
      const lx = x - sx * S;
      const s = sy * G + sx;
      const dark = ((sx + sy) & 1) === 1;
      const fn = fine[i];
      const dt = dirt[i];

      let d = Math.min(lx, S - 1 - lx, ly, S - 1 - ly) + 0.5;
      d += (fn - 0.5) * 0.8;
      const j = clamp01(1.25 - d);
      const edge = d < 5 ? 1 - (d < 0 ? 0 : d) / 5 : 0;

      // Each slab is cut from a different part of the bed: its own window into the vein field
      let vx = lx;
      let vy = ly;
      const flip = sFlip[s];
      if (flip & 1) vx = S - 1 - lx;
      if (flip & 2) vy = S - 1 - ly;
      if (flip & 4) { const t = vx; vx = vy; vy = t; }
      const vi = ((vy * 2 + sOy[s]) & M) * BANK_SIZE + ((vx * 2 + sOx[s]) & M);
      const vn = cloudSrc[vi];
      const vn2 = cloud2Src[vi];
      const veinLine = clamp01(1 - Math.abs(vn - 0.5) / 0.016);
      const vein = veinLine * veinLine * smooth01((vn2 - 0.4) / 0.2);

      // Crack across a few slabs
      let crack = 0;
      const cnx = sCrack[s * 4 + 2];
      const cny = sCrack[s * 4 + 3];
      if (cnx !== 0 || cny !== 0) {
        const dist = Math.abs((lx - sCrack[s * 4]) * cnx + (ly - sCrack[s * 4 + 1]) * cny + (vn2 - 0.5) * 14);
        crack = clamp01(1.1 - dist);
      }

      let pr;
      let pg;
      let pb;
      let rg;
      if (dark) {
        const fossil = clamp01((fn - 0.8) * 9) * 0.05;
        const tone = sTone[s] * (1 + (vn2 - 0.5) * 0.45 + (fn - 0.5) * 0.16);
        const calcite = vein * 0.09 + fossil;
        pr = PAVING_DARK_BASE[0] * tone + calcite;
        pg = PAVING_DARK_BASE[1] * tone + calcite;
        pb = PAVING_DARK_BASE[2] * tone * (1 - sWarm[s]) + calcite * 0.95;
        rg = 0.3;
      } else {
        const tone = sTone[s] * (1 + (vn2 - 0.5) * 0.2 + (fn - 0.5) * 0.08) * (1 - 0.2 * vein) * (1 - 0.22 * edge * edge * edge);
        pr = PAVING_LIGHT_BASE[0] * tone * (1 + sWarm[s]);
        pg = PAVING_LIGHT_BASE[1] * tone;
        pb = PAVING_LIGHT_BASE[2] * tone * (1 - sWarm[s] * 1.5 - vein * 0.1);
        rg = 0.36;
      }

      // Grey dust settles toward the slab edges and in drifts across slabs
      const dust = clamp01(0.06 + 0.28 * edge * edge + 0.22 * smooth01((dt - 0.45) / 0.3));
      pr += (0.3 - pr) * dust;
      pg += (0.28 - pg) * dust;
      pb += (0.245 - pb) * dust;

      const dk = 1 - 0.45 * crack;
      pr *= dk;
      pg *= dk;
      pb *= dk;
      if (j > 0) {
        pr += (0.07 - pr) * j;
        pg += (0.065 - pg) * j;
        pb += (0.058 - pb) * j;
      }

      const rx = (lx - half) / half;
      const ry = (ly - half) / half;
      const chip = edge * smooth01((vn - 0.56) / 0.1);
      r[i] = pr;
      g[i] = pg;
      b[i] = pb;
      height[i] = sLevel[s] + ((lx - half) * sAx[s] + (ly - half) * sAy[s]) * texel
        - 0.0004 * (1 - 0.5 * (rx * rx + ry * ry))   // slabs dished by wear
        + (fn - 0.5) * 0.00006
        - chip * 0.0012 - crack * 0.0007 - j * 0.0016;
      rough[i] = rg + sRough[s] + (dt - 0.5) * 0.2 + (white[i] - 0.5) * 0.05
        + edge * 0.16 + dust * 0.35 + crack * 0.3 + j * 0.5 - vein * 0.03;
    }
  }

  return buildTextureSet({
    size: N, r, g, b, height, rough,
    tileMeters: TEXTURE_TILE_METERS.marble,
    bumpSpan: 0.005,
    anisotropy: resolveAnisotropy(rendererOrAniso, 16),
  });
}

/** Polished cream marble with grey veining in 0.8 m slabs (altar, sanctuary pavement). */
export function createSanctuaryMarbleTextures(rendererOrAniso) {
  const N = 512;
  const M = BANK_SIZE - 1;
  const G = 3;
  const S = N / G;
  const rng = mulberry32(9311);
  const cloudSrc = bankField('cloud');
  const cloud2Src = bankField('cloud2');
  const haze = takeField('cloud', N, 800, 77);
  const fine = takeField('fine', N, 222, 650);

  const sOx = [];
  const sOy = [];
  const sTone = [];
  for (let i = 0; i < G * G; i++) {
    sOx.push((rng() * BANK_SIZE) | 0);
    sOy.push((rng() * BANK_SIZE) | 0);
    sTone.push(1 + (rng() - 0.5) * 0.1);
  }

  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const sy = Math.min(G - 1, (y / S) | 0);
    const ly = y - sy * S;
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const sx = Math.min(G - 1, (x / S) | 0);
      const lx = x - sx * S;
      const s = sy * G + sx;
      const d = Math.min(lx, S - lx, ly, S - ly);
      const j = clamp01(1.1 - d);
      const vi = (((y * 3) | 0) + sOy[s] & M) * BANK_SIZE + ((((x * 3) | 0) + sOx[s]) & M);
      const vn = cloudSrc[vi];
      const vn2 = cloud2Src[vi];
      const thin = clamp01(1 - Math.abs(vn - 0.5) / 0.02);
      const broad = clamp01(1 - Math.abs(vn2 - 0.52) / 0.1);
      const vein = clamp01(thin * thin * 0.7 + broad * broad * 0.3);
      const tone = sTone[s] * (1 + (vn2 - 0.5) * 0.12 + (fine[i] - 0.5) * 0.04);
      let pr = 0.6 * tone;
      let pg = 0.585 * tone;
      let pb = 0.54 * tone;
      pr += (0.27 - pr) * vein;
      pg += (0.275 - pg) * vein;
      pb += (0.29 - pb) * vein;
      if (j > 0) {
        pr += (0.16 - pr) * j;
        pg += (0.15 - pg) * j;
        pb += (0.135 - pb) * j;
      }
      r[i] = pr;
      g[i] = pg;
      b[i] = pb;
      height[i] = -j * 0.001 - vein * 0.00004 + (haze[i] - 0.5) * 0.0003;
      rough[i] = 0.2 + (haze[i] - 0.5) * 0.14 + j * 0.6 + thin * 0.04;
    }
  }

  return buildTextureSet({
    size: N, r, g, b, height, rough,
    tileMeters: TEXTURE_TILE_METERS.sanctuaryMarble,
    bumpSpan: 0.004,
    anisotropy: resolveAnisotropy(rendererOrAniso, 16),
  });
}

// ---------------------------------------------------------------------------
// 4. Aged quarter-sawn oak boards (grain along V)
// ---------------------------------------------------------------------------

export function createOakWoodTextures(rendererOrAniso) {
  const N = 1024;
  const M = N - 1;
  const rng = mulberry32(7103);
  const fibre = bankField('fibre');
  const wander = bankField('wander');
  const cloud = takeField('cloud', N, 150, 900);
  const cloud2 = takeField('cloud2', N, 480, 60);
  const fleck = fbmField(N, 28, 180, 2, 67); // ray-fleck ribbons: short across the grain

  // Five boards of unequal width across the 1 m tile
  const widths = [212, 188, 224, 176, 224];
  const nb = widths.length;
  const boardAt = new Uint8Array(N);
  const lxAt = new Uint16Array(N);
  const dSeam = new Float32Array(N);
  let x0 = 0;
  for (let k = 0; k < nb; k++) {
    for (let x = x0; x < x0 + widths[k]; x++) {
      boardAt[x] = k;
      lxAt[x] = x - x0;
      dSeam[x] = Math.min(x - x0 + 0.5, x0 + widths[k] - x - 0.5);
    }
    x0 += widths[k];
  }
  const bTone = [];
  const bWarm = [];
  const bSpacing = [];
  const bPlain = [];
  const bCx = [];
  const bPhase = [];
  const bFleck = [];
  const bShift = [];
  const bWander = [];
  for (let k = 0; k < nb; k++) {
    bTone.push(0.8 + rng() * 0.42);
    bWarm.push((rng() - 0.5) * 0.12);
    bSpacing.push(2.6 + rng() * 2.0);
    bPlain.push(k === 3); // one plain-sawn board with cathedral grain among quarter-sawn ones
    bCx.push(widths[k] * (0.35 + rng() * 0.3));
    bPhase.push(rng() * TAU);
    bFleck.push(k === 3 ? 0 : 0.35 + rng() * 0.65);
    bShift.push((rng() * N) | 0);
    bWander.push(10 + rng() * 22);
  }

  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const k = boardAt[x];
      const lx = lxAt[x];
      const yy = (y + bShift[k]) & M;
      const fi = yy * N + x;
      const wv = wander[fi] - 0.5;
      const fb = fibre[fi];

      // Growth rings: straight on quarter-sawn boards, arched on the plain-sawn one
      let t;
      if (bPlain[k]) {
        // Nested parabolic arches; 26 crests per tile keeps the figure periodic along V
        const dx = lx - bCx[k] + wv * 70;
        t = ((y + 0.045 * dx * dx) * 26) / N + wv * 0.6;
      } else {
        t = (lx + wv * bWander[k]) / bSpacing[k];
      }
      const ring = 0.5 + 0.5 * Math.sin(TAU * t + bPhase[k]);
      const late = ring * ring;
      const pore = clamp01((fb - 0.6) * 4.5) * (1 - late);
      const fl = fleck[((yy + ((lx * 0.2) | 0)) & M) * N + x];
      // Ray fleck: sparse pale ribbons, thinned out by a slow field so it comes in patches
      const fk = smooth01((fl - 0.66) / 0.1) * bFleck[k] * (0.35 + 0.65 * cloud2[i]);
      const ringMix = bPlain[k] ? 0.6 : 1;

      const ds = dSeam[x];
      const seam = clamp01(1.3 - ds);
      const bevel = ds < 3.5 ? 1 - ds / 3.5 : 0;

      let tone = bTone[k] * (1 + (fb - 0.5) * 0.24 + (cloud[i] - 0.5) * 0.2);
      tone *= (1 - 0.28 * ringMix * late) * (1 - 0.4 * pore) * (1 + 0.26 * fk) * (1 - 0.72 * seam);
      r[i] = OAK_BASE[0] * tone * (1 + bWarm[k]);
      g[i] = OAK_BASE[1] * tone * (1 + fk * 0.06);
      b[i] = OAK_BASE[2] * tone * (1 - bWarm[k] * 1.5);
      height[i] = late * 0.00006 + (fb - 0.5) * 0.00008 - pore * 0.00022 + fk * 0.00003
        + (cloud[i] - 0.5) * 0.0002 - bevel * bevel * 0.0006 - seam * 0.0008;
      rough[i] = 0.5 + (cloud2[i] - 0.5) * 0.18 - fk * 0.08 + pore * 0.3 - late * 0.05 + seam * 0.4;
    }
  }

  return buildTextureSet({
    size: N, r, g, b, height, rough,
    tileMeters: TEXTURE_TILE_METERS.oak,
    bumpSpan: 0.0016,
    anisotropy: resolveAnisotropy(rendererOrAniso),
  });
}

// ---------------------------------------------------------------------------
// 5. Organ pipe metal: polished tin / spotted metal
// ---------------------------------------------------------------------------

export function createPipeMetalTextures(rendererOrAniso) {
  const N = 512;
  const rng = mulberry32(1201);
  const cloud = takeField('cloud', N, 700, 420);
  const cloud2 = takeField('cloud2', N, 30, 880);
  const streak = takeField('fibre', N, 512, 256); // along V: planishing / scraping marks
  const wave = takeField('wander', N, 90, 610);

  // Tin-lead crystallisation spots: tileable cellular pattern, 14 x 14 cells
  const C = 14;
  const px = new Float32Array(C * C);
  const py = new Float32Array(C * C);
  const pv = new Float32Array(C * C);
  for (let i = 0; i < C * C; i++) {
    px[i] = rng();
    py[i] = rng();
    pv[i] = rng();
  }
  const cell = N / C;

  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);

  for (let y = 0; y < N; y++) {
    const gy = y / cell;
    const cy = gy | 0;
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const gx = x / cell;
      const cx = gx | 0;
      let d1 = 9;
      let d2 = 9;
      let v1 = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = (cy + oy + C) % C;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (cx + ox + C) % C;
          const id = ny * C + nx;
          const dx = cx + ox + px[id] - gx;
          const dy = cy + oy + py[id] - gy;
          const dd = dx * dx + dy * dy;
          if (dd < d1) {
            d2 = d1;
            d1 = dd;
            v1 = pv[id];
          } else if (dd < d2) {
            d2 = dd;
          }
        }
      }
      const border = clamp01(1 - (Math.sqrt(d2) - Math.sqrt(d1)) * 5);

      // Faint solder seam down the back of the pipe (u = 0 / 1)
      const su = Math.min(x, N - 1 - x);
      const seam = su < 4 ? 1 - su / 4 : 0;

      const tone = 1 + (v1 - 0.5) * 0.035 + (cloud[i] - 0.5) * 0.04 - border * 0.012 - seam * 0.08;
      r[i] = TIN_BASE[0] * tone;
      g[i] = TIN_BASE[1] * tone;
      b[i] = TIN_BASE[2] * tone;
      height[i] = (wave[i] - 0.5) * 0.00009 + (cloud[i] - 0.5) * 0.00003 + (streak[i] - 0.5) * 0.000006
        - border * 0.000004 + seam * 0.00012;
      rough[i] = 0.25 + (v1 - 0.5) * 0.08 + (cloud2[i] - 0.5) * 0.14 + (streak[i] - 0.5) * 0.05
        + border * 0.03 + seam * 0.25;
    }
  }

  return buildTextureSet({
    size: N, r, g, b, height, rough,
    tileMeters: TEXTURE_TILE_METERS.pipeMetal,
    bumpSpan: 0.0004,
    anisotropy: resolveAnisotropy(rendererOrAniso),
  });
}

// ---------------------------------------------------------------------------
// 6. Small detail sets: gold leaf, forged iron, velvet pile
// ---------------------------------------------------------------------------

/** Burnished gold leaf: uneven burnish, faint leaf laps, red bole showing where worn. */
export function createGildingTextures(rendererOrAniso) {
  const N = 256;
  const cloud = takeField('cloud', N, 333, 111);
  const cloud2 = takeField('cloud2', N, 620, 705);
  const fine = takeField('fine', N, 40, 950);
  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);
  const leaf = 64; // one leaf of gold, about 8 cm on a 0.32 m tile
  for (let y = 0; y < N; y++) {
    const ly = y % leaf;
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const lx = (x + ((y / leaf) | 0) * 23) % leaf;
      const lap = clamp01(1 - Math.min(lx, ly) / 1.5);
      const wear = smooth01((cloud2[i] - 0.8) / 0.1) * smooth01((fine[i] - 0.45) / 0.2);
      const tone = 0.93 + (cloud[i] - 0.5) * 0.07 - lap * 0.03;
      let pr = 1.0 * tone;
      let pg = 0.77 * tone;
      let pb = 0.34 * tone;
      pr += (0.3 - pr) * wear;
      pg += (0.07 - pg) * wear;
      pb += (0.04 - pb) * wear;
      r[i] = Math.min(1, pr);
      g[i] = pg;
      b[i] = pb;
      height[i] = (cloud[i] - 0.5) * 0.0003 + (fine[i] - 0.5) * 0.00004 + lap * 0.00003;
      rough[i] = 0.3 + (cloud[i] - 0.5) * 0.2 + (fine[i] - 0.5) * 0.08 + wear * 0.35 + lap * 0.05;
    }
  }
  return buildTextureSet({
    size: N, r, g, b, height, rough,
    tileMeters: 0.32,
    bumpSpan: 0.0008,
    anisotropy: resolveAnisotropy(rendererOrAniso),
  });
}

/** Forged, blackened iron: hammer facets, pitting and brown oxide in the hollows. */
export function createWroughtIronTextures(rendererOrAniso) {
  const N = 256;
  const cloud = takeField('cloud', N, 905, 512);
  const cloud2 = takeField('cloud2', N, 128, 333);
  const fine = takeField('fine', N, 640, 20);
  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const rust = smooth01((cloud2[i] - 0.56) / 0.16);
    const pit = clamp01((0.25 - fine[i]) * 10);
    const tone = 1 + (cloud[i] - 0.5) * 0.5 + (fine[i] - 0.5) * 0.2;
    r[i] = 0.036 * tone + rust * 0.045;
    g[i] = 0.034 * tone + rust * 0.018;
    b[i] = 0.034 * tone + rust * 0.006;
    height[i] = (cloud[i] - 0.5) * 0.0012 - pit * 0.0003 + (fine[i] - 0.5) * 0.0001;
    rough[i] = 0.52 + (cloud[i] - 0.5) * 0.3 + rust * 0.3 + pit * 0.15;
  }
  return buildTextureSet({
    size: N, r, g, b, height, rough,
    tileMeters: 0.4,
    bumpSpan: 0.002,
    anisotropy: resolveAnisotropy(rendererOrAniso),
  });
}

/** Velvet: albedo is a neutral multiplier (crushed-nap patches), normal carries the pile. */
export function createVelvetTextures(rendererOrAniso) {
  const N = 256;
  const cloud = takeField('cloud', N, 77, 300);
  const fine = takeField('fine', N, 303, 404);
  const white = takeField('white', N, 12, 640);
  const r = new Float32Array(N * N);
  const g = new Float32Array(N * N);
  const b = new Float32Array(N * N);
  const height = new Float32Array(N * N);
  const rough = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const nap = 0.78 + (cloud[i] - 0.5) * 0.5 + (fine[i] - 0.5) * 0.12 + (white[i] - 0.5) * 0.08;
    r[i] = g[i] = b[i] = clamp01(nap);
    height[i] = (white[i] - 0.5) * 0.00025 + (fine[i] - 0.5) * 0.0003 + (cloud[i] - 0.5) * 0.001;
    rough[i] = 0.95;
  }
  return buildTextureSet({
    size: N, r, g, b, height, rough,
    tileMeters: 0.5,
    bumpSpan: 0.002,
    anisotropy: resolveAnisotropy(rendererOrAniso),
  });
}

// ---------------------------------------------------------------------------
// 7. Fallback environment map (the lighting rig may replace scene.environment)
// ---------------------------------------------------------------------------

/**
 * Low-dynamic-range painted approximation of the interior: dark vault above, a band of
 * window glow at clerestory height, warm stone at the horizon, dark floor below.
 */
export function createCathedralEnvMap(renderer) {
  const w = 1024;
  const h = 512;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, '#100f12');
  vGrad.addColorStop(0.24, '#1d1b1e');
  vGrad.addColorStop(0.42, '#3a332b');
  vGrad.addColorStop(0.54, '#2e2720');
  vGrad.addColorStop(0.75, '#191614');
  vGrad.addColorStop(1.0, '#0f0e0e');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'lighter';

  // Tall window glows along both flanks (south warmer and brighter than north)
  const bands = [
    { uStart: 0.08, uEnd: 0.42, core: 'rgba(255, 236, 205, 0.95)', halo: 'rgba(120, 140, 200, 0.35)' },
    { uStart: 0.58, uEnd: 0.92, core: 'rgba(200, 215, 255, 0.7)', halo: 'rgba(70, 90, 170, 0.3)' },
  ];
  for (const band of bands) {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const wx = (band.uStart + (i / (count - 1)) * (band.uEnd - band.uStart)) * w;
      const wy = h * 0.33;
      const rad = 46;
      const grad = ctx.createRadialGradient(wx, wy, 3, wx, wy, rad);
      grad.addColorStop(0.0, band.core);
      grad.addColorStop(0.45, band.halo);
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(wx, wy, rad * 0.45, rad * 1.25, 0, 0, TAU);
      ctx.fill();
    }
  }

  // West rose and east apse glazing
  const glow = (ux, uy, rad, inner, outer) => {
    const gx = ux * w;
    const gy = uy * h;
    const grad = ctx.createRadialGradient(gx, gy, rad * 0.08, gx, gy, rad);
    grad.addColorStop(0.0, inner);
    grad.addColorStop(0.6, outer);
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, rad, 0, TAU);
    ctx.fill();
  };
  glow(0.5, 0.3, 80, 'rgba(235, 215, 225, 0.85)', 'rgba(90, 70, 150, 0.35)');
  glow(0.0, 0.36, 80, 'rgba(240, 225, 200, 0.8)', 'rgba(60, 90, 180, 0.32)');
  glow(1.0, 0.36, 80, 'rgba(240, 225, 200, 0.8)', 'rgba(60, 90, 180, 0.32)');

  // Warm candle-level bounce near the horizon
  for (let i = 0; i < 10; i++) {
    const cx = (i / 10 + 0.05) * w;
    const cy = h * 0.55;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 40);
    grad.addColorStop(0.0, 'rgba(255, 200, 130, 0.4)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;
  eqTex.needsUpdate = true;

  if (!renderer) {
    return eqTex;
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();

  // Keep a reference so the scene can dispose the render target on teardown
  envRT.texture.userData._renderTarget = envRT;
  return envRT.texture;
}

// ---------------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------------

/**
 * Builds every texture the scene uses. Existing keys (`limestone`, `marble`, `oak`,
 * `pipeMetal`, `stainedGlass[4]`, `roseWindows[3]`, `envMap`) keep their shapes; the tiling
 * sets gain `normalMap`. Additional optional keys:
 *   limestoneDressed, plaster, sanctuaryMarble, gilding, iron, velvet   texture sets
 *   roseTracery[3]    { map (RGBA: stone bars, black glass, alpha = disc), normalMap }
 *   lancetTracery     { map, normalMap } stone tracery shared by the four lancet variants
 *   generationMs      time spent generating, for profiling
 *   dispose()         releases everything created here
 */
export function createCathedralTextureLibrary(renderer) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  const lib = {
    limestone: createLimestoneTextures(renderer),
    limestoneDressed: createDressedStoneTextures(renderer),
    plaster: createPlasterTextures(renderer),
    marble: createMarbleFloorTextures(renderer),
    sanctuaryMarble: createSanctuaryMarbleTextures(renderer),
    oak: createOakWoodTextures(renderer),
    pipeMetal: createPipeMetalTextures(renderer),
    gilding: createGildingTextures(renderer),
    iron: createWroughtIronTextures(renderer),
    velvet: createVelvetTextures(renderer),
    stainedGlass: [
      createStainedGlassTexture(0, renderer),
      createStainedGlassTexture(1, renderer),
      createStainedGlassTexture(2, renderer),
      createStainedGlassTexture(3, renderer),
    ],
    lancetTracery: createLancetTraceryTextures(renderer),
    roseWindows: [
      createRoseWindowTexture(0, renderer),
      createRoseWindowTexture(1, renderer),
      createRoseWindowTexture(2, renderer),
    ],
    roseTracery: [
      createRoseTraceryTextures(0, renderer),
      createRoseTraceryTextures(1, renderer),
      createRoseTraceryTextures(2, renderer),
    ],
    envMap: createCathedralEnvMap(renderer),
  };
  releaseNoiseBank();

  lib.generationMs = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;

  lib.dispose = () => {
    const disposeSet = (set) => {
      if (!set) return;
      for (const v of Object.values(set)) {
        if (v && v.isTexture) v.dispose();
      }
    };
    for (const key of ['limestone', 'limestoneDressed', 'plaster', 'marble', 'sanctuaryMarble', 'oak', 'pipeMetal', 'gilding', 'iron', 'velvet', 'lancetTracery']) {
      disposeSet(lib[key]);
    }
    for (const t of lib.stainedGlass) t.dispose();
    for (const t of lib.roseWindows) t.dispose();
    for (const s of lib.roseTracery) disposeSet(s);
    const rt = lib.envMap && lib.envMap.userData && lib.envMap.userData._renderTarget;
    if (rt) rt.dispose();
  };

  return lib;
}
