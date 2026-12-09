/**
 * Procedural textures for the organ case and pipes.
 *
 *  - Pipe shade tile: a 0.75 m x 0.75 m panel of acanthus scrollwork above a solid lower border.
 *    Its colour is toned gold leaf and its alpha channel is the carving's height, so a
 *    stack of alpha-tested shells (see patchShellRelief in organ-materials.js) can cut the
 *    pierced silhouette at the back and the rounded relief toward the front.
 *  - Frieze rinceau: a tileable 1 m x 0.5 m scroll, used as carved oak (the shared oak
 *    texture shaded by the relief) with a matching bump map.
 *  - Leaf band: a row of upright acanthus leaves for the urn bodies.
 *  - Patina: three octaves of tileable noise that the oak shader samples in world space
 *    for polish, grime and dust variation.
 *  - Pipe roughness: lengthwise scraping streaks, blotches and handling marks.
 *
 * Every function returns null when there is no DOM (headless use).
 */

import * as THREE from 'three';

/** Tile sizes, in meters, that the carving textures were drawn for. */
export const RINCEAU_TILE = { width: 1.0, height: 0.5 };
export const SHADE_TILE = { width: 0.75, height: 0.75 };
export const LEAF_TILE = { width: 0.5 };

// Gold leaf over carved wood, in sRGB bytes: burnished high points, toned leaf in the
// hollows, and the dirt and old size that collect in the deepest cuts.
const GILT_HIGH = [232, 202, 142];
const GILT_LOW = [142, 106, 60];
const GILT_DIRT = [70, 46, 24];
const GILT_BOLE = [122, 72, 44];       // clay ground showing where the leaf is rubbed through
const SHADE_DOME_RADIUS_PX = 22;       // edge rounding of the pierced carving (1 px = 0.73 mm)
const FRIEZE_DOME_RADIUS_PX = 9;

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finishTexture(canvas, { color = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Texture from raw bytes (row 0 = top of the drawing). Used where the alpha channel
 * carries data: a canvas would premultiply it into the colour.
 */
function dataTexture(bytes, W, H, { channels = 4, color = false, wrapS = THREE.RepeatWrapping, wrapT = THREE.RepeatWrapping, anisotropy = 8 } = {}) {
  const row = W * channels;
  const flipped = new Uint8Array(bytes.length);
  for (let y = 0; y < H; y++) flipped.set(bytes.subarray(y * row, (y + 1) * row), (H - 1 - y) * row);
  const tex = new THREE.DataTexture(flipped, W, H, channels === 4 ? THREE.RGBAFormat : THREE.RedFormat);
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Shape lists: each drawing is a list of tapered strokes and filled polygons, rendered in
// three shrinking passes so the height field steps up toward the middle of every element.
// ---------------------------------------------------------------------------

function strokePath(ctx, pts, w0, w1, scale) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const n = pts.length - 1;
  for (let k = 0; k < n; k++) {
    const t = k / Math.max(1, n - 1);
    ctx.lineWidth = Math.max(0.5, (w0 + (w1 - w0) * t) * scale);
    ctx.beginPath();
    ctx.moveTo(pts[k][0], pts[k][1]);
    ctx.lineTo(pts[k + 1][0], pts[k + 1][1]);
    ctx.stroke();
  }
}

function fillPoly(ctx, pts, cx, cy, scale) {
  ctx.beginPath();
  for (let k = 0; k < pts.length; k++) {
    const x = cx + (pts[k][0] - cx) * scale;
    const y = cy + (pts[k][1] - cy) * scale;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

/** Leaf outline: base at (x, y), pointing along `angle`, with scalloped edges. */
function leafShape(x, y, angle, length, width, lobes = 3) {
  const pts = [];
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const steps = 14;
  const side = (sign) => {
    const out = [];
    for (let k = 0; k <= steps; k++) {
      const s = k / steps;
      const env = Math.pow(Math.sin(Math.PI * Math.pow(s, 0.75)), 0.85);
      const scallop = 1 - 0.2 * Math.abs(Math.sin(Math.PI * lobes * s));
      const hw = width * env * scallop * sign;
      out.push([x + ca * length * s - sa * hw, y + sa * length * s + ca * hw]);
    }
    return out;
  };
  pts.push(...side(1));
  pts.push(...side(-1).reverse());
  return { pts, cx: x + ca * length * 0.5, cy: y + sa * length * 0.5, rib: [[x, y], [x + ca * length * 0.92, y + sa * length * 0.92]] };
}

function renderShapes(ctx, W, H, shapes, tones, wrapX = true, wrapY = true) {
  const passes = [
    { tone: tones[0], strokeScale: 1.0, polyScale: 1.0 },
    { tone: tones[1], strokeScale: 0.62, polyScale: 0.78 },
    { tone: tones[2], strokeScale: 0.28, polyScale: 0.5 },
  ];
  const offsetsX = wrapX ? [-W, 0, W] : [0];
  const offsetsY = wrapY ? [-H, 0, H] : [0];
  for (const pass of passes) {
    ctx.strokeStyle = pass.tone;
    ctx.fillStyle = pass.tone;
    for (const ox of offsetsX) {
      for (const oy of offsetsY) {
        ctx.save();
        ctx.translate(ox, oy);
        for (const s of shapes) {
          if (s.type === 'stroke') strokePath(ctx, s.pts, s.w0, s.w1, pass.strokeScale);
          else if (s.type === 'poly') fillPoly(ctx, s.pts, s.cx, s.cy, pass.polyScale);
          else if (s.type === 'disc') {
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r * (0.35 + 0.65 * pass.polyScale), 0, Math.PI * 2);
            ctx.fill();
          } else if (s.type === 'band') {
            // Horizontal moulding: full height, then narrower toward its crown.
            const inset = (s.y1 - s.y0) * 0.5 * (1 - pass.polyScale);
            ctx.fillRect(-2, s.y0 + inset, W + 4, s.y1 - s.y0 - inset * 2);
          }
        }
        // Leaf midribs sit proud of the leaf surface.
        if (pass === passes[2]) {
          for (const s of shapes) {
            if (s.type === 'poly' && s.rib) strokePath(ctx, s.rib, s.ribW, s.ribW * 0.4, 1);
          }
        }
        ctx.restore();
      }
    }
  }
}

/**
 * One row of scrollwork: an undulating stem with a volute, a rosette and leaves under
 * every arch. `flip` starts the row with a downward arch.
 */
function rinceauRow(shapes, { W, yRow, rowH, lobes, xShift = 0, flip = false, leafScale = 1 }) {
  const lobeW = W / lobes;
  const amp = rowH * 0.3;
  const stemW = rowH * 0.095;
  const first = flip ? -1 : 1;

  const stem = [];
  for (let k = 0; k <= 96; k++) {
    const x = (k / 96) * W;
    stem.push([x + xShift, yRow - first * amp * Math.sin((Math.PI * x) / lobeW)]);
  }
  shapes.push({ type: 'stroke', pts: stem, w0: stemW, w1: stemW });

  for (let k = 0; k < lobes; k++) {
    const sign = (k % 2 === 0 ? 1 : -1) * first; // +1: stem arches upward (toward -y) over this lobe
    const x0 = k * lobeW + xShift;
    const cx = x0 + lobeW * 0.52;
    const cy = yRow + sign * amp * 0.12;
    const rho0 = Math.min(lobeW * 0.47, rowH * 0.5);
    const rhoEnd = rho0 * 0.14;
    const turns = 1.55;
    const dir = sign; // curl under the arch of the stem
    const spiral = [];
    const at = (t) => {
      const rho = (rho0 - rhoEnd) * Math.pow(1 - t, 1.2) + rhoEnd;
      const th = Math.PI + dir * t * turns * Math.PI * 2;
      return [cx + rho * Math.cos(th), cy - rho * Math.sin(th) * 0.92, rho, th];
    };
    for (let s = 0; s <= 60; s++) {
      const p = at(s / 60);
      spiral.push([p[0], p[1]]);
    }
    shapes.push({ type: 'stroke', pts: spiral, w0: stemW * 0.95, w1: stemW * 0.55 });

    // Rosette at the eye of the volute.
    const eye = at(1);
    shapes.push({ type: 'disc', x: eye[0], y: eye[1], r: rhoEnd * 1.15 });
    for (let pz = 0; pz < 5; pz++) {
      const a = (pz / 5) * Math.PI * 2;
      shapes.push({ type: 'disc', x: eye[0] + Math.cos(a) * rhoEnd * 1.2, y: eye[1] + Math.sin(a) * rhoEnd * 1.2, r: rhoEnd * 0.62 });
    }

    // Leaves springing outward from the volute.
    for (const t of [0.04, 0.16, 0.28, 0.4, 0.54]) {
      const p = at(t);
      const outward = Math.atan2(-(Math.sin(p[3])) * 0.92, Math.cos(p[3]));
      const lean = outward - dir * 0.75;
      const len = (p[2] * 0.66 + rowH * 0.05) * leafScale;
      const leaf = leafShape(p[0], p[1], lean, len, len * 0.34, 3);
      shapes.push({ type: 'poly', ...leaf, ribW: stemW * 0.3 });
    }
    // A leaf on the far side of the stem fills the spandrel between two volutes.
    const sx = x0 + lobeW * 0.5;
    const syy = yRow - sign * amp;
    const up = sign > 0 ? -Math.PI / 2 : Math.PI / 2;
    const spLeaf = leafShape(sx, syy, up, rowH * 0.34 * leafScale, rowH * 0.1, 2);
    shapes.push({ type: 'poly', ...spLeaf, ribW: stemW * 0.3 });
    for (const lean of [-0.95, 0.95]) {
      const side = leafShape(sx, syy, up + lean, rowH * 0.27 * leafScale, rowH * 0.085, 2);
      shapes.push({ type: 'poly', ...side, ribW: stemW * 0.25 });
    }
  }
}

function friezeShapes(W, H) {
  const shapes = [];
  const rowH = H / 2;
  for (let r = 0; r < 2; r++) {
    rinceauRow(shapes, { W, yRow: (r + 0.5) * rowH, rowH, lobes: 4, xShift: (r % 2) * (W / 8) });
  }
  return shapes;
}

/**
 * Pipe-shade panel. The lower edge (canvas bottom) is a solid moulding; above it stand
 * three rows of scrolls, the largest lowest. The tile is used with mirrored repeat in U,
 * so the stems meet in a point on every mirror line, where a rosette covers the joint.
 */
function shadeShapes(W, H) {
  const shapes = [];
  const border = H * 0.04;
  shapes.push({ type: 'band', y0: H - border, y1: H + 2 });
  const rows = [
    { rowH: H * 0.37, lobes: 3, flip: false },
    { rowH: H * 0.31, lobes: 4, flip: true },
    { rowH: H * 0.31, lobes: 4, flip: false },
  ];
  let yBottom = H - border * 0.6;
  for (const row of rows) {
    // Rows overlap a little so the pierced carving stays in one piece.
    const yRow = yBottom - row.rowH * 0.5;
    rinceauRow(shapes, { W, yRow, rowH: row.rowH, lobes: row.lobes, flip: row.flip, leafScale: 1.12 });
    for (const x of [0, W]) {
      shapes.push({ type: 'disc', x, y: yRow, r: row.rowH * 0.11 });
      for (let pz = 0; pz < 6; pz++) {
        const a = (pz / 6) * Math.PI * 2;
        shapes.push({ type: 'disc', x: x + Math.cos(a) * row.rowH * 0.12, y: yRow + Math.sin(a) * row.rowH * 0.12, r: row.rowH * 0.06 });
      }
    }
    yBottom -= row.rowH * 0.93;
  }
  return shapes;
}

function leafBandShapes(W, H) {
  const shapes = [];
  const count = 4;
  const pitch = W / count;
  for (let k = 0; k < count; k++) {
    const x = (k + 0.5) * pitch;
    // Tall leaf rising from the bottom edge, flanked by a shorter one in each gap.
    const tall = leafShape(x, H * 0.985, -Math.PI / 2, H * 0.86, pitch * 0.4, 4);
    shapes.push({ type: 'poly', ...tall, ribW: pitch * 0.05 });
    const short = leafShape(x + pitch * 0.5, H * 0.985, -Math.PI / 2, H * 0.5, pitch * 0.26, 3);
    shapes.push({ type: 'poly', ...short, ribW: pitch * 0.04 });
    // Veins.
    for (const s of [-1, 1]) {
      for (const f of [0.25, 0.45, 0.63]) {
        const y0 = H * (0.985 - 0.86 * f);
        shapes.push({ type: 'stroke', pts: [[x, y0], [x + s * pitch * 0.2 * (1 - f * 0.6), y0 - H * 0.13]], w0: pitch * 0.028, w1: pitch * 0.012 });
      }
    }
  }
  // Beaded band along the top edge.
  for (let k = 0; k < count * 6; k++) {
    shapes.push({ type: 'disc', x: (k + 0.5) * (W / (count * 6)), y: H * 0.045, r: H * 0.03 });
  }
  return shapes;
}

// ---------------------------------------------------------------------------
// Height fields
// ---------------------------------------------------------------------------

/** Separable box blur of a float field (clamped at the edges). */
function boxBlur(src, W, H, radius, passes = 2) {
  let a = Float32Array.from(src);
  let b = new Float32Array(src.length);
  const span = radius * 2 + 1;
  for (let p = 0; p < passes * 2; p++) {
    const horizontal = p % 2 === 0;
    const n = horizontal ? W : H;
    const m = horizontal ? H : W;
    for (let j = 0; j < m; j++) {
      let sum = 0;
      const at = (i) => (horizontal ? a[j * W + Math.min(n - 1, Math.max(0, i))] : a[Math.min(n - 1, Math.max(0, i)) * W + j]);
      for (let i = -radius; i <= radius; i++) sum += at(i);
      for (let i = 0; i < n; i++) {
        if (horizontal) b[j * W + i] = sum / span; else b[i * W + j] = sum / span;
        sum += at(i + radius + 1) - at(i - radius);
      }
    }
    [a, b] = [b, a];
  }
  return a;
}

/**
 * Rounded relief from a list of shapes: the stepped drawing gives every element its
 * internal structure (ribs, leaf crowns), and a distance transform of the silhouette
 * rounds the edges over `domeRadius` pixels, as a carver's gouge leaves them.
 * Returns heights 0..1 (0 = cut through).
 */
function reliefHeight(W, H, shapes, { wrapX = true, wrapY = true, domeRadius = 12 } = {}) {
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  renderShapes(ctx, W, H, shapes, ['rgb(105,105,105)', 'rgb(185,185,185)', 'rgb(250,250,250)'], wrapX, wrapY);
  const px = ctx.getImageData(0, 0, W, H).data;
  const steps = new Float32Array(W * H);
  for (let i = 0; i < steps.length; i++) steps[i] = px[i * 4] / 255;

  // Chamfer (3-4) distance to the nearest cut-through pixel, in pixels. The tile edges
  // count as solid so that a tiling drawing is not rounded off along them.
  const BIG = 1e6;
  const d = new Float32Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = steps[i] > 0.2 ? BIG : 0;
  const relax = (x, y, i, dx, dy, cost) => {
    const xx = x + dx;
    const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= W || yy >= H) return;
    const v = d[yy * W + xx] + cost;
    if (v < d[i]) d[i] = v;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (d[i] === 0) continue;
      relax(x, y, i, -1, 0, 1); relax(x, y, i, 0, -1, 1); relax(x, y, i, -1, -1, 1.4142); relax(x, y, i, 1, -1, 1.4142);
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (d[i] === 0) continue;
      relax(x, y, i, 1, 0, 1); relax(x, y, i, 0, 1, 1); relax(x, y, i, 1, 1, 1.4142); relax(x, y, i, -1, 1, 1.4142);
    }
  }

  const soft = boxBlur(steps, W, H, 2, 2);
  const out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) {
    if (d[i] === 0) continue;
    const u = Math.min(1, d[i] / domeRadius);
    const dome = Math.sqrt(1 - (1 - u) * (1 - u));
    out[i] = Math.min(1, dome * (0.4 + 0.6 * soft[i]));
  }
  return out;
}

function heightToCanvas(height, W, H) {
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  for (let i = 0; i < height.length; i++) {
    const v = Math.round(height[i] * 255);
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Oak (from the shared texture when available) shaded by a relief height field. */
function reliefOnOak(height, W, H, oakImage, metersWide) {
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  if (oakImage && oakImage.width) {
    // The shared oak tile covers 1 m; repeat it across the canvas at that scale.
    const tile = Math.max(8, Math.round(W / metersWide));
    for (let y = 0; y < H; y += tile) {
      for (let x = 0; x < W; x += tile) ctx.drawImage(oakImage, x, y, tile, tile);
    }
  } else {
    ctx.fillStyle = 'rgb(70,48,30)';
    ctx.fillRect(0, 0, W, H);
  }
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 0; i < height.length; i++) {
    // Ground of the carving falls into shadow and collects dark wax; high points are rubbed.
    const k = 0.46 + 0.68 * height[i];
    d[i * 4] = Math.min(255, d[i * 4] * k);
    d[i * 4 + 1] = Math.min(255, d[i * 4 + 1] * k);
    d[i * 4 + 2] = Math.min(255, d[i * 4 + 2] * k);
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Tileable value noise, `cells` lattice cells across the tile, smooth interpolation. */
function valueNoise(N, cells, rand) {
  const lattice = new Float32Array(cells * cells);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
  const out = new Float32Array(N * N);
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) {
    const gy = (y / N) * cells;
    const y0 = Math.floor(gy);
    const ty = smooth(gy - y0);
    for (let x = 0; x < N; x++) {
      const gx = (x / N) * cells;
      const x0 = Math.floor(gx);
      const tx = smooth(gx - x0);
      const a = lattice[(y0 % cells) * cells + (x0 % cells)];
      const b = lattice[(y0 % cells) * cells + ((x0 + 1) % cells)];
      const c = lattice[((y0 + 1) % cells) * cells + (x0 % cells)];
      const e = lattice[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * N + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + e) * tx * ty;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Texture set
// ---------------------------------------------------------------------------

/**
 * Builds the texture set.
 * @param {object} [opts]
 * @param {HTMLCanvasElement|HTMLImageElement} [opts.oakImage] shared oak albedo to carve into
 * @returns {object|null} { shadeMap, shadeBump, reliefMap, reliefBump, leafMap, leafBump,
 *   patina, pipeRoughness }
 */
export function createCarvingTextures({ oakImage = null } = {}) {
  if (typeof document === 'undefined') return null;

  // --- Pipe-shade panel: colour = toned gilding, alpha = carving height ---
  const SW = 1024;
  const SH = 1024;
  const shadeHeight = reliefHeight(SW, SH, shadeShapes(SW, SH), { wrapX: false, wrapY: false, domeRadius: SHADE_DOME_RADIUS_PX });
  const wearLow = valueNoise(SW, 6, mulberry32(4117));
  const wearFine = valueNoise(SW, 96, mulberry32(977));
  const shadeBytes = new Uint8Array(SW * SH * 4);
  const bumpBytes = new Uint8Array(SW * SH);
  for (let i = 0; i < SW * SH; i++) {
    const h = shadeHeight[i];
    // Leaf tone follows the relief; the deepest cuts hold dirt.
    const t = Math.pow(h, 1.7);
    const dirt = Math.max(0, 1 - h * 2.4);
    // The leaf is rubbed through to the bole on a few of the highest points.
    const rub = Math.max(0, Math.min(1, (h - 0.9) * 10)) * Math.max(0, Math.min(1, (wearLow[i] * 0.6 + wearFine[i] * 0.4 - 0.6) * 8));
    const tone = 0.9 + 0.2 * wearFine[i];
    for (let c = 0; c < 3; c++) {
      let v = GILT_LOW[c] + (GILT_HIGH[c] - GILT_LOW[c]) * t;
      v += (GILT_DIRT[c] - v) * dirt * 0.85;
      v += (GILT_BOLE[c] - v) * rub * 0.5;
      shadeBytes[i * 4 + c] = Math.max(0, Math.min(255, Math.round(v * tone)));
    }
    shadeBytes[i * 4 + 3] = Math.round(h * 255);
    bumpBytes[i] = Math.round(h * 255);
  }
  const shadeOpts = { wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.RepeatWrapping };
  const shadeMap = dataTexture(shadeBytes, SW, SH, { ...shadeOpts, channels: 4, color: true });
  const shadeBump = dataTexture(bumpBytes, SW, SH, { ...shadeOpts, channels: 1 });

  // --- Frieze rinceau (1.0 m x 0.5 m tile) on oak ---
  const RW = 1024;
  const RH = 512;
  const friezeHeight = reliefHeight(RW, RH, friezeShapes(RW, RH), { domeRadius: FRIEZE_DOME_RADIUS_PX });
  const reliefCanvas = reliefOnOak(friezeHeight, RW, RH, oakImage, RINCEAU_TILE.width);

  // --- Leaf band (0.5 m x 0.5 m tile, tiles along U only) ---
  const LW = 512;
  const LH = 512;
  const leafHeight = reliefHeight(LW, LH, leafBandShapes(LW, LH), { wrapY: false, domeRadius: FRIEZE_DOME_RADIUS_PX });
  const leafCanvas = reliefOnOak(leafHeight, LW, LH, oakImage, LEAF_TILE.width);

  // --- Patina noise: R = broad polish and tone, G = hand-sized blotches, B = fine grime ---
  const PN = 256;
  const pr = mulberry32(60113);
  const octaves = [[3, 7], [14, 31], [64, 128]].map(([c0, c1]) => {
    const a = valueNoise(PN, c0, pr);
    const b = valueNoise(PN, c1, pr);
    return (i) => a[i] * 0.65 + b[i] * 0.35;
  });
  const patinaBytes = new Uint8Array(PN * PN * 4);
  for (let i = 0; i < PN * PN; i++) {
    for (let c = 0; c < 3; c++) patinaBytes[i * 4 + c] = Math.round(Math.max(0, Math.min(1, (octaves[c](i) - 0.5) * 1.7 + 0.5)) * 255);
    patinaBytes[i * 4 + 3] = 255;
  }
  const patina = dataTexture(patinaBytes, PN, PN, { channels: 4, anisotropy: 4 });

  // --- Pipe roughness: scraped and burnished sheet, with duller blotches and streaks ---
  const PW = 512;
  const PH = 512;
  const rough = makeCanvas(PW, PH);
  const rctx = rough.getContext('2d');
  rctx.fillStyle = 'rgb(150,150,150)';
  rctx.fillRect(0, 0, PW, PH);
  const rr = mulberry32(90211);
  for (let k = 0; k < 520; k++) {
    const x = rr() * PW;
    const y = rr() * PH;
    const rad = 10 + rr() * 60;
    const v = rr() < 0.45 ? 255 : 70;
    const alpha = 0.05 + rr() * 0.13;
    for (const ox of [-PW, 0, PW]) {
      for (const oy of [-PH, 0, PH]) {
        // Blotches are taller than wide: oxide and handling marks run down the pipe.
        rctx.save();
        rctx.translate(x + ox, y + oy);
        rctx.scale(1, 2.6);
        const g = rctx.createRadialGradient(0, 0, 0, 0, 0, rad);
        g.addColorStop(0, `rgba(${v},${v},${v},${alpha})`);
        g.addColorStop(1, `rgba(${v},${v},${v},0)`);
        rctx.fillStyle = g;
        rctx.fillRect(-rad, -rad, rad * 2, rad * 2);
        rctx.restore();
      }
    }
  }
  for (let k = 0; k < 420; k++) {
    const x = Math.floor(rr() * PW);
    const v = rr() < 0.5 ? 255 : 90;
    rctx.fillStyle = `rgba(${v},${v},${v},${0.03 + rr() * 0.08})`;
    rctx.fillRect(x, 0, 1 + Math.floor(rr() * 3), PH);
  }

  return {
    shadeMap,
    shadeBump,
    reliefMap: finishTexture(reliefCanvas, { color: true }),
    reliefBump: finishTexture(heightToCanvas(friezeHeight, RW, RH), { color: false }),
    leafMap: finishTexture(leafCanvas, { color: true }),
    leafBump: finishTexture(heightToCanvas(leafHeight, LW, LH), { color: false }),
    patina,
    pipeRoughness: finishTexture(rough, { color: false, anisotropy: 4 }),
  };
}
