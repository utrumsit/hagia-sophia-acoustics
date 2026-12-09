/**
 * Shared helpers for the procedural texture library (`textures.js`, `textures-glass.js`):
 * deterministic random numbers, a bank of precomputed tileable noise fields, canvas/texture
 * setup, and the packer that turns float fields (linear albedo, height in meters, roughness)
 * into a `{ map, bumpMap, roughnessMap, normalMap }` texture set.
 */

import * as THREE from 'three';

export const TAU = Math.PI * 2;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smooth01(t) {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

// Linear [0,1] -> sRGB byte lookup (4096 entries) so generators can work in linear albedo.
const LIN_TO_SRGB = new Uint8Array(4096);
for (let i = 0; i < 4096; i++) {
  const l = i / 4095;
  const s = l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
  LIN_TO_SRGB[i] = Math.round(s * 255);
}

export function linToByte(l) {
  return LIN_TO_SRGB[l <= 0 ? 0 : l >= 1 ? 4095 : (l * 4095 + 0.5) | 0];
}

export function srgbByteToLin(b) {
  const s = b / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** CSS colour string for a linear RGB triple. */
export function linCss(r, g, b) {
  return `rgb(${linToByte(r)},${linToByte(g)},${linToByte(b)})`;
}

export function resolveAnisotropy(rendererOrAniso, cap = 8) {
  if (typeof rendererOrAniso === 'number') {
    return Math.max(1, Math.min(16, rendererOrAniso));
  }
  if (rendererOrAniso && rendererOrAniso.capabilities && typeof rendererOrAniso.capabilities.getMaxAnisotropy === 'function') {
    return Math.max(1, Math.min(cap, rendererOrAniso.capabilities.getMaxAnisotropy()));
  }
  return Math.min(cap, 8);
}

export function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

export function configureTexture(canvas, { isColor = true, repeat = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Tileable gradient noise, evaluated once per field into Float32Arrays
// ---------------------------------------------------------------------------

/**
 * Adds one octave of tileable Perlin gradient noise (fx by fy lattice cells across the
 * image, so it wraps exactly) scaled by `amp` into `out` (size*size floats).
 */
export function addGradientNoise(out, size, fx, fy, seed, amp) {
  const rng = mulberry32(seed);
  const cells = fx * fy;
  const gx = new Float32Array(cells);
  const gy = new Float32Array(cells);
  for (let i = 0; i < cells; i++) {
    const a = rng() * TAU;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }

  const cx0 = new Int32Array(size);
  const cx1 = new Int32Array(size);
  const tx = new Float32Array(size);
  const sx = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    const p = (x * fx) / size;
    const i0 = Math.floor(p);
    const t = p - i0;
    cx0[x] = i0 % fx;
    cx1[x] = (i0 + 1) % fx;
    tx[x] = t;
    sx[x] = t * t * t * (t * (t * 6 - 15) + 10);
  }

  for (let y = 0; y < size; y++) {
    const p = (y * fy) / size;
    const j0 = Math.floor(p);
    const ty = p - j0;
    const ty1 = ty - 1;
    const sy = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
    const r0 = (j0 % fy) * fx;
    const r1 = ((j0 + 1) % fy) * fx;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const i0 = cx0[x];
      const i1 = cx1[x];
      const t = tx[x];
      const t1 = t - 1;
      const n00 = gx[r0 + i0] * t + gy[r0 + i0] * ty;
      const n10 = gx[r0 + i1] * t1 + gy[r0 + i1] * ty;
      const n01 = gx[r1 + i0] * t + gy[r1 + i0] * ty1;
      const n11 = gx[r1 + i1] * t1 + gy[r1 + i1] * ty1;
      const s = sx[x];
      const a = n00 + (n10 - n00) * s;
      const b = n01 + (n11 - n01) * s;
      out[row + x] += (a + (b - a) * sy) * amp;
    }
  }
}

/** Multi-octave tileable noise remapped to [0, 1] (mean close to 0.5). */
export function fbmField(size, fx, fy, octaves, seed, gain = 0.5) {
  const out = new Float32Array(size * size);
  let amp = 1;
  let ax = fx;
  let ay = fy;
  for (let o = 0; o < octaves; o++) {
    addGradientNoise(out, size, ax, ay, seed + o * 131, amp);
    amp *= gain;
    ax *= 2;
    ay *= 2;
  }
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < out.length; i++) {
    const v = out[i];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const inv = 1 / (hi - lo || 1);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) * inv;
  return out;
}

// Bank of 1024 px noise fields shared by every generator. Each generator reads them through
// `takeField` with its own offset, so one field serves many textures without correlation.
export const BANK_SIZE = 1024;
const bank = new Map();

const BANK_RECIPES = {
  cloud: () => fbmField(BANK_SIZE, 4, 4, 6, 11),        // broad mottling, 0.25 tile down to fine
  cloud2: () => fbmField(BANK_SIZE, 3, 3, 6, 23),
  fine: () => fbmField(BANK_SIZE, 48, 48, 4, 37),       // grain a few pixels across
  fibre: () => fbmField(BANK_SIZE, 192, 3, 3, 41),      // thin streaks running along Y
  wander: () => fbmField(BANK_SIZE, 6, 2, 3, 53),       // slow drift, smoother along Y
  white: () => {
    const out = new Float32Array(BANK_SIZE * BANK_SIZE);
    const rng = mulberry32(977);
    for (let i = 0; i < out.length; i++) out[i] = rng();
    return out;
  },
};

export function bankField(name) {
  let f = bank.get(name);
  if (!f) {
    f = BANK_RECIPES[name]();
    bank.set(name, f);
  }
  return f;
}

/** Frees the noise bank (it is rebuilt on demand if a generator runs again). */
export function releaseNoiseBank() {
  bank.clear();
}

/**
 * Copy of a bank field at `size` (power of two, at most BANK_SIZE), shifted by (ox, oy)
 * bank pixels with wrap-around and optionally transposed.
 */
export function takeField(name, size, ox = 0, oy = 0, transpose = false) {
  const src = bankField(name);
  const B = BANK_SIZE;
  const M = B - 1;
  const stride = B / size;
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const bx = (x * stride + ox) & M;
      const by = (y * stride + oy) & M;
      out[row + x] = transpose ? src[bx * B + by] : src[by * B + bx];
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Float fields -> texture set
// ---------------------------------------------------------------------------

/**
 * Tangent-space normal map canvas from a height field in meters (tileable or clamped).
 * With `texelMeters` the true size of one pixel, a material `normalScale` of 1 reproduces
 * the physical slopes. Matches three.js defaults (flipY canvas, +Y green).
 */
export function heightToNormalCanvas(height, w, h, texelMeters, { wrap = true, strength = 1 } = {}) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const inv = strength / (2 * texelMeters);
  for (let y = 0; y < h; y++) {
    const yu = wrap ? (y - 1 + h) % h : Math.max(0, y - 1);
    const yd = wrap ? (y + 1) % h : Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const xl = wrap ? (x - 1 + w) % w : Math.max(0, x - 1);
      const xr = wrap ? (x + 1) % w : Math.min(w - 1, x + 1);
      const dx = (height[y * w + xr] - height[y * w + xl]) * inv;
      const dy = (height[yd * w + x] - height[yu * w + x]) * inv;
      const il = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      d[i] = (-dx * il * 0.5 + 0.5) * 255 + 0.5;
      d[i + 1] = (dy * il * 0.5 + 0.5) * 255 + 0.5;
      d[i + 2] = (il * 0.5 + 0.5) * 255 + 0.5;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Packs float fields into a PBR texture set.
 *   r, g, b   linear albedo, 0..1
 *   height    meters (positive = out of the surface)
 *   rough     0..1
 * `bumpSpan` is the height range in meters mapped onto the 8-bit bump map (fallback for
 * consumers that have not switched to `normalMap`). The returned set also carries
 * `meanAlbedo` (linear RGB), `meanRoughness` and `tileMeters` for retuning exposure.
 *
 * Roughness is read from the green channel by three.js. `auxR` / `auxB` (0..1 fields)
 * optionally replace the red and blue channels of the roughness map with extra data for
 * shader extensions (the masonry sets store block identity there).
 */
export function buildTextureSet({ size, r, g, b, height, rough, tileMeters, bumpSpan, anisotropy = 8, normalStrength = 1, auxR = null, auxB = null }) {
  const n = size * size;
  const albedoCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);
  const aCtx = albedoCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aD = aImg.data;
  const bD = bImg.data;
  const rD = rImg.data;

  let hMean = 0;
  for (let i = 0; i < n; i++) hMean += height[i];
  hMean /= n;
  const bumpK = 255 / bumpSpan;

  let sr = 0;
  let sg = 0;
  let sb = 0;
  let sRough = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const lr = r[i];
    const lg = g[i];
    const lb = b[i];
    sr += lr;
    sg += lg;
    sb += lb;
    aD[o] = LIN_TO_SRGB[lr <= 0 ? 0 : lr >= 1 ? 4095 : (lr * 4095 + 0.5) | 0];
    aD[o + 1] = LIN_TO_SRGB[lg <= 0 ? 0 : lg >= 1 ? 4095 : (lg * 4095 + 0.5) | 0];
    aD[o + 2] = LIN_TO_SRGB[lb <= 0 ? 0 : lb >= 1 ? 4095 : (lb * 4095 + 0.5) | 0];
    aD[o + 3] = 255;

    let bv = 128 + (height[i] - hMean) * bumpK;
    bv = bv < 0 ? 0 : bv > 255 ? 255 : bv;
    bD[o] = bv;
    bD[o + 1] = bv;
    bD[o + 2] = bv;
    bD[o + 3] = 255;

    let rv = rough[i];
    sRough += rv;
    rv = rv < 0.03 ? 0.03 : rv > 1 ? 1 : rv;
    rv = rv * 255 + 0.5;
    rD[o] = auxR ? auxR[i] * 255 + 0.5 : rv;
    rD[o + 1] = rv;
    rD[o + 2] = auxB ? auxB[i] * 255 + 0.5 : rv;
    rD[o + 3] = 255;
  }
  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = heightToNormalCanvas(height, size, size, tileMeters / size, { wrap: true, strength: normalStrength });

  return {
    map: configureTexture(albedoCanvas, { isColor: true, repeat: true, anisotropy }),
    bumpMap: configureTexture(bumpCanvas, { isColor: false, repeat: true, anisotropy }),
    roughnessMap: configureTexture(roughCanvas, { isColor: false, repeat: true, anisotropy }),
    normalMap: configureTexture(normalCanvas, { isColor: false, repeat: true, anisotropy }),
    meanAlbedo: [sr / n, sg / n, sb / n],
    meanRoughness: sRough / n,
    tileMeters,
  };
}

/** Separable box blur (two passes approximate a Gaussian) on a w*h float field, in place. */
export function boxBlur(field, w, h, radius, passes = 2) {
  const tmp = new Float32Array(field.length);
  const win = radius * 2 + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let acc = 0;
      for (let k = -radius; k <= radius; k++) acc += field[row + Math.min(w - 1, Math.max(0, k))];
      for (let x = 0; x < w; x++) {
        tmp[row + x] = acc / win;
        acc += field[row + Math.min(w - 1, x + radius + 1)] - field[row + Math.max(0, x - radius)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -radius; k <= radius; k++) acc += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
      for (let y = 0; y < h; y++) {
        field[y * w + x] = acc / win;
        acc += tmp[Math.min(h - 1, y + radius + 1) * w + x] - tmp[Math.max(0, y - radius) * w + x];
      }
    }
  }
  return field;
}
