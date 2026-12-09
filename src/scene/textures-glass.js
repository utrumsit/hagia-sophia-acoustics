/**
 * Stained glass for the lancet windows and the three rose windows.
 *
 * The glass textures are meant for `emissiveMap` only (the glazing is backlit; its diffuse
 * colour should stay near black). They are painted the way a medieval window is built:
 * small pot-metal pieces (5-15 cm) with strong piece-to-piece luminance variation, lead
 * cames between every piece, iron saddle bars, borders, medallions and figures, then a
 * weathering pass (grime along the leads, streaky transmission). Stone is painted black in
 * the glass textures; the matching `*Tracery` sets hold the stone as albedo (glass black)
 * plus a normal map of the bar profile, so the scene lights the tracery like any stone.
 *
 * Lancet texture layout (1024 x 2048, same proportions as the original 512 x 1024 art):
 * a master pointed arch holding two lancet lights and an oculus.
 */

import {
  TAU, mulberry32, clamp01, makeCanvas, configureTexture, resolveAnisotropy,
  takeField, boxBlur, heightToNormalCanvas, linToByte, srgbByteToLin,
} from './textures-core.js';

export const LANCET_TEXTURE_SIZE = [1024, 2048];
export const ROSE_GLASS_SIZE = 2048;
export const ROSE_TRACERY_SIZE = 1024;

// Linear albedo of the tracery stone (matches the dressed limestone set).
const TRACERY_STONE = [0.535, 0.478, 0.38];
// Nominal sizes used to scale the tracery normal maps (meters).
const LANCET_NOMINAL_WIDTH_M = 3.0;
const ROSE_NOMINAL_DIAMETER_M = 8.2;
const TRACERY_RELIEF_M = 0.07;

// Pot-metal glass colours, sRGB bytes. Deep and saturated: most of a medieval window is dark.
const POT = {
  blue: [18, 46, 152],
  blueDeep: [8, 22, 92],
  blueLight: [50, 100, 208],
  ruby: [168, 16, 24],
  rubyDeep: [98, 8, 16],
  rubyLight: [214, 46, 30],
  green: [24, 108, 54],
  greenDeep: [10, 62, 34],
  gold: [228, 168, 40],
  amber: [198, 116, 24],
  purple: [96, 32, 100],
  murrey: [118, 30, 54],
  flesh: [216, 164, 126],
  white: [224, 230, 212],
  smoke: [140, 150, 138],
};

const BLUES = [POT.blue, POT.blue, POT.blueDeep, POT.blueDeep, POT.blueLight];
const RUBIES = [POT.ruby, POT.ruby, POT.rubyDeep, POT.rubyDeep, POT.rubyLight];
const GREENS = [POT.green, POT.greenDeep, POT.greenDeep, POT.blueDeep];
const ROBES = [POT.white, POT.green, POT.gold, POT.purple, POT.murrey, POT.amber, POT.smoke];

function lancetPath(x, y, w, h, archH) {
  const p = new Path2D();
  const cx = x + w * 0.5;
  p.moveTo(x, y + h);
  p.lineTo(x, y + archH);
  p.quadraticCurveTo(x, y + archH * 0.25, cx, y);
  p.quadraticCurveTo(x + w, y + archH * 0.25, x + w, y + archH);
  p.lineTo(x + w, y + h);
  p.closePath();
  return p;
}

function circlePath(cx, cy, r) {
  const p = new Path2D();
  p.arc(cx, cy, r, 0, TAU);
  return p;
}

function quatrefoilPath(cx, cy, r) {
  const a = r * 0.46;
  const b = r * 0.56;
  const xc = (a + Math.sqrt(2 * b * b - a * a)) * 0.5;
  const theta = Math.atan2(xc, xc - a);
  const p = new Path2D();
  for (let k = 0; k < 4; k++) {
    const phi = (k * Math.PI) / 2;
    p.arc(cx + Math.cos(phi) * a, cy + Math.sin(phi) * a, b, phi - theta, phi + theta);
  }
  p.closePath();
  return p;
}

function lozengePath(cx, cy, r) {
  const p = new Path2D();
  p.moveTo(cx, cy - r);
  p.quadraticCurveTo(cx + r * 0.62, cy - r * 0.62, cx + r, cy);
  p.quadraticCurveTo(cx + r * 0.62, cy + r * 0.62, cx, cy + r);
  p.quadraticCurveTo(cx - r * 0.62, cy + r * 0.62, cx - r, cy);
  p.quadraticCurveTo(cx - r * 0.62, cy - r * 0.62, cx, cy - r);
  p.closePath();
  return p;
}

function sectorPath(cx, cy, r0, r1, a0, a1) {
  const p = new Path2D();
  p.arc(cx, cy, r1, a0, a1);
  p.arc(cx, cy, r0, a1, a0, true);
  p.closePath();
  return p;
}

/**
 * Painter over two layers: `g` holds the coloured glass, `l` the black leads and ironwork.
 * Every piece is filled on `g` with its own luminance and outlined on `l`.
 */
class GlassPainter {
  constructor(w, h, seed) {
    this.w = w;
    this.h = h;
    this.glass = makeCanvas(w, h);
    this.lead = makeCanvas(w, h);
    this.g = this.glass.getContext('2d');
    this.l = this.lead.getContext('2d');
    this.rng = mulberry32(seed);
    this.g.fillStyle = '#000';
    this.g.fillRect(0, 0, w, h);
    this.l.strokeStyle = '#000';
    this.l.fillStyle = '#000';
    this.l.lineJoin = 'round';
    this.leadWidth = 3.0;
  }

  pick(list) {
    return list[(this.rng() * list.length) | 0];
  }

  /** Piece colour: base pot colour times a per-piece luminance (wide spread, a few bright). */
  css(base, lumScale = 1) {
    const lum = (0.42 + 0.84 * Math.pow(this.rng(), 1.8)) * lumScale;
    const r = Math.min(255, base[0] * lum) | 0;
    const g = Math.min(255, base[1] * lum) | 0;
    const b = Math.min(255, base[2] * lum) | 0;
    return `rgb(${r},${g},${b})`;
  }

  piece(path, base, lumScale = 1, leadWidth = this.leadWidth) {
    this.g.fillStyle = this.css(base, lumScale);
    this.g.fill(path);
    this.l.lineWidth = leadWidth;
    this.l.stroke(path);
  }

  clip(path, fn) {
    this.g.save();
    this.l.save();
    this.g.clip(path);
    this.l.clip(path);
    fn();
    this.g.restore();
    this.l.restore();
  }

  /** Continuous band of glass along a path with a lead on each side. */
  band(path, width, base, lumScale = 1) {
    const { g, l } = this;
    g.setLineDash([]);
    g.lineWidth = width;
    g.strokeStyle = this.css(base, lumScale);
    g.stroke(path);
    l.lineWidth = width + this.leadWidth * 2;
    l.stroke(path);
    l.globalCompositeOperation = 'destination-out';
    l.lineWidth = width;
    l.stroke(path);
    l.globalCompositeOperation = 'source-over';
  }

  /** Cuts a band into pieces of length `seg`, cycling through `colours`. */
  bandPieces(path, width, seg, colours) {
    const { g, l } = this;
    const n = colours.length;
    g.lineWidth = width;
    for (let k = 0; k < n; k++) {
      g.setLineDash([seg, seg * (n - 1)]);
      g.lineDashOffset = -k * seg;
      g.strokeStyle = this.css(colours[k], 1.05);
      g.stroke(path);
    }
    g.setLineDash([]);
    g.lineDashOffset = 0;
    l.setLineDash([this.leadWidth, seg - this.leadWidth]);
    l.lineWidth = width;
    l.stroke(path);
    l.setLineDash([]);
  }

  /** Row of small round "pearls" along a path. */
  pearls(path, diameter, spacing, base) {
    const { g } = this;
    g.save();
    g.lineCap = 'round';
    g.setLineDash([0.01, spacing]);
    g.lineDashOffset = -spacing * 0.5;
    g.lineWidth = diameter;
    g.strokeStyle = this.css(base, 0.95);
    g.stroke(path);
    g.restore();
  }

  /** Diagonal mosaic ground: lozenge quarries with small contrasting pieces at the nodes. */
  diaper(x, y, w, h, hx, grounds, nodes) {
    const hy = hx * 1.12;
    let row = 0;
    for (let cy = y - hy; cy < y + h + hy; cy += hy, row++) {
      const off = row & 1 ? hx : 0;
      for (let cx = x - hx + off; cx < x + w + hx; cx += hx * 2) {
        const p = new Path2D();
        p.moveTo(cx, cy - hy);
        p.lineTo(cx + hx, cy);
        p.lineTo(cx, cy + hy);
        p.lineTo(cx - hx, cy);
        p.closePath();
        this.piece(p, this.pick(grounds), 1, 2.2);
      }
    }
    if (!nodes) return;
    row = 0;
    const nr = hx * 0.3;
    for (let cy = y - hy; cy < y + h + hy; cy += hy, row++) {
      const off = row & 1 ? hx : 0;
      for (let cx = x + off; cx < x + w + hx; cx += hx * 2) {
        this.piece(circlePath(cx, cy, nr), this.pick(nodes), 1.15, 1.8);
      }
    }
  }

  /** Mosaic of annular pieces between two radii and two angles. */
  polarMosaic(cx, cy, r0, r1, a0, a1, cell, colours, lumScale = 1) {
    const rings = Math.max(1, Math.round((r1 - r0) / cell));
    const dr = (r1 - r0) / rings;
    for (let k = 0; k < rings; k++) {
      const ra = r0 + k * dr;
      const rb = ra + dr;
      const rm = (ra + rb) * 0.5;
      const n = Math.max(1, Math.round(((a1 - a0) * rm) / cell));
      const da = (a1 - a0) / n;
      for (let i = 0; i < n; i++) {
        this.piece(sectorPath(cx, cy, ra, rb, a0 + i * da, a0 + (i + 1) * da), this.pick(colours), lumScale, 2.2);
      }
    }
  }

  /**
   * Irregular quadrilateral mosaic covering the box (x, y, w, h); `colourAt(mx, my)` returns
   * the pot colour for the piece centred there. Call inside `clip`.
   */
  quadMosaic(x, y, w, h, cell, colourAt, lumScale = 1) {
    const nx = Math.ceil(w / cell) + 1;
    const ny = Math.ceil(h / cell) + 1;
    const pts = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        pts.push(x + (i - 0.5 + (this.rng() - 0.5) * 0.62) * cell, y + (j - 0.5 + (this.rng() - 0.5) * 0.62) * cell);
      }
    }
    const at = (i, j) => (j * (nx + 1) + i) * 2;
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i + 1, j + 1);
        const d = at(i, j + 1);
        const p = new Path2D();
        p.moveTo(pts[a], pts[a + 1]);
        p.lineTo(pts[b], pts[b + 1]);
        p.lineTo(pts[c], pts[c + 1]);
        p.lineTo(pts[d], pts[d + 1]);
        p.closePath();
        const mx = (pts[a] + pts[b] + pts[c] + pts[d]) * 0.25;
        const my = (pts[a + 1] + pts[b + 1] + pts[c + 1] + pts[d + 1]) * 0.25;
        this.piece(p, colourAt(mx, my), lumScale, 2.2);
      }
    }
  }

  /** Dark painted trace lines (drapery folds), on the glass layer. */
  traceLines(x0, y0, x1, y1, count, spread) {
    const { g } = this;
    g.save();
    g.strokeStyle = 'rgba(14, 9, 6, 0.55)';
    g.lineWidth = 1.4;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count - 0.5;
      const sx = x0 + u * spread * 0.7;
      const ex = x1 + u * spread * 1.3;
      g.beginPath();
      g.moveTo(sx, y0);
      g.quadraticCurveTo((sx + ex) * 0.5 + (this.rng() - 0.5) * spread * 0.5, (y0 + y1) * 0.5, ex, y1);
      g.stroke();
    }
    g.restore();
  }

  /**
   * A narrative medallion reduced to what reads from the nave: a ground colour, two or
   * three standing figures (robes, pale heads, a halo) and a strip of earth.
   */
  scene(cx, cy, r, shape, grounds, altGround) {
    const rng = this.rng;
    const nFig = 2 + ((rng() * 2) | 0);
    const figs = [];
    for (let k = 0; k < nFig; k++) {
      figs.push({
        x: cx + (k - (nFig - 1) / 2) * r * (1.15 / nFig) + (rng() - 0.5) * r * 0.1,
        y: cy + r * 0.16,
        rx: r * (0.16 + rng() * 0.05),
        ry: r * (0.5 + rng() * 0.1),
        a: this.pick(ROBES),
        b: rng() < 0.5 ? this.pick(ROBES) : altGround,
        halo: rng() < 0.6,
      });
    }
    const earth = cy + r * 0.7;
    this.clip(shape, () => {
      this.quadMosaic(cx - r, cy - r, r * 2, r * 2, Math.max(16, r / 4.6), (mx, my) => {
        for (const f of figs) {
          const dx = (mx - f.x) / f.rx;
          const dy = (my - f.y) / f.ry;
          if (dx * dx + dy * dy < 1) return dy < 0.05 ? f.a : f.b;
        }
        if (my > earth) return this.pick(GREENS);
        return this.pick(grounds);
      });
      for (const f of figs) {
        const hr = r * 0.085;
        const hy = f.y - f.ry - hr * 0.3;
        if (f.halo) this.piece(circlePath(f.x, hy, hr * 1.75), rng() < 0.7 ? POT.gold : POT.rubyLight, 1.2);
        this.piece(circlePath(f.x, hy, hr), rng() < 0.5 ? POT.flesh : POT.white, 1.25);
        this.traceLines(f.x, f.y - f.ry * 0.6, f.x, f.y + f.ry, 5, f.rx * 1.6);
      }
    });
    this.band(shape, Math.max(6, r * 0.055), POT.white, 1.2);
  }

  /** Iron saddle bar. */
  bar(x, y, w, thickness = 7) {
    this.l.fillRect(x, y - thickness * 0.5, w, thickness);
  }
}

// Multiplicative weathering layer: streaky transmission and exterior corrosion, 512 px.
let weatherCanvas = null;
function getWeatherCanvas() {
  if (weatherCanvas) return weatherCanvas;
  const N = 512;
  const cloud = takeField('cloud', N, 31, 760);
  const fine = takeField('fine', N, 640, 12);
  const streak = takeField('fibre', N, 200, 420);
  weatherCanvas = makeCanvas(N, N);
  const ctx = weatherCanvas.getContext('2d');
  const img = ctx.createImageData(N, N);
  const d = img.data;
  for (let i = 0; i < N * N; i++) {
    let v = 0.5 + 0.5 * cloud[i];
    v *= 0.72 + 0.56 * streak[i];
    v *= 1 - 0.55 * clamp01((0.3 - fine[i]) * 6); // pitting and corrosion specks
    const byte = Math.max(0, Math.min(255, v * 255)) | 0;
    d[i * 4] = byte;
    d[i * 4 + 1] = byte;
    d[i * 4 + 2] = byte;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return weatherCanvas;
}

/**
 * Composites glass + leads with weathering onto the painter's glass canvas:
 * grime haloes along the leads, the multiplicative weathering layer at two scales, then
 * the leads themselves.
 */
function finishGlass(painter, seed) {
  const { g, glass, lead, w, h } = painter;
  const rng = mulberry32(seed);

  // Soft dark halo around leads (dirt collects against the cames)
  const sw = Math.max(1, w >> 3);
  const sh = Math.max(1, h >> 3);
  const small = makeCanvas(sw, sh);
  const sctx = small.getContext('2d');
  sctx.imageSmoothingEnabled = true;
  sctx.drawImage(lead, 0, 0, sw, sh);
  g.save();
  g.imageSmoothingEnabled = true;
  g.globalAlpha = 0.6;
  g.drawImage(small, 0, 0, w, h);
  const tiny = makeCanvas(Math.max(1, w >> 5), Math.max(1, h >> 5));
  tiny.getContext('2d').drawImage(small, 0, 0, tiny.width, tiny.height);
  g.globalAlpha = 0.45;
  g.drawImage(tiny, 0, 0, w, h);
  g.restore();

  // Weathering: fine tile, then a magnified crop for window-scale unevenness
  const weather = getWeatherCanvas();
  g.save();
  g.globalCompositeOperation = 'multiply';
  const ox = -((rng() * 512) | 0);
  const oy = -((rng() * 512) | 0);
  for (let y = oy; y < h; y += 512) {
    for (let x = ox; x < w; x += 512) g.drawImage(weather, x, y);
  }
  const cx = (rng() * 300) | 0;
  const cy = (rng() * 200) | 0;
  g.globalAlpha = 0.85;
  g.drawImage(weather, cx, cy, 96, Math.round((96 * h) / w), 0, 0, w, h);
  g.restore();

  g.drawImage(lead, 0, 0);
  return glass;
}

function meanLinearOfCanvas(canvas) {
  const s = makeCanvas(32, 32);
  const ctx = s.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < d.length; i += 4) {
    r += srgbByteToLin(d[i]);
    g += srgbByteToLin(d[i + 1]);
    b += srgbByteToLin(d[i + 2]);
  }
  const n = d.length / 4;
  return [r / n, g / n, b / n];
}

// ---------------------------------------------------------------------------
// Lancet windows
// ---------------------------------------------------------------------------

// Layout in 1024 x 2048 pixels (the original 512 x 1024 art scaled by two).
const LANCET = {
  w: 1024,
  h: 2048,
  master: { x: 36, y: 36, w: 952, h: 1976, arch: 500 },
  lights: [
    { x: 80, y: 540, w: 404, h: 1456, arch: 230 },
    { x: 540, y: 540, w: 404, h: 1456, arch: 230 },
  ],
  oculus: { x: 512, y: 364, r: 176 },
};

/** Stone of the lancet window: everything outside the lights, plus mullions and rings. */
function drawLancetStone(ctx, scale, css) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = css;
  ctx.strokeStyle = css;
  const m = LANCET.master;
  const outside = new Path2D();
  outside.rect(0, 0, LANCET.w, LANCET.h);
  outside.addPath(lancetPath(m.x, m.y, m.w, m.h, m.arch));
  ctx.fill(outside, 'evenodd');
  ctx.lineJoin = 'round';
  ctx.lineWidth = 44;
  ctx.stroke(lancetPath(m.x, m.y, m.w, m.h, m.arch));
  ctx.lineWidth = 30;
  for (const lt of LANCET.lights) ctx.stroke(lancetPath(lt.x, lt.y, lt.w, lt.h, lt.arch));
  ctx.lineWidth = 34;
  ctx.stroke(circlePath(LANCET.oculus.x, LANCET.oculus.y, LANCET.oculus.r));
  ctx.fillRect(LANCET.w * 0.5 - 28, LANCET.lights[0].y + 120, 56, LANCET.h);
  ctx.fillRect(0, LANCET.h - 40, LANCET.w, 40);
  ctx.restore();
}

const LANCET_STYLES = [
  // 0: blue ground, ruby medallions (Chartres-type narrative window)
  {
    kind: 'medallion', ground: BLUES, nodes: [POT.ruby, POT.rubyLight], medGround: RUBIES, medAlt: POT.blue,
    border: [POT.ruby, POT.blue, POT.gold, POT.blue], shapes: ['circle', 'quatrefoil'], spandrel: RUBIES,
  },
  // 1: ruby ground, blue medallions
  {
    kind: 'medallion', ground: RUBIES, nodes: [POT.blueLight, POT.gold], medGround: BLUES, medAlt: POT.ruby,
    border: [POT.blue, POT.white, POT.blue, POT.green], shapes: ['lozenge', 'circle'], spandrel: BLUES,
  },
  // 2: blue and green ground, murrey and ruby medallions
  {
    kind: 'medallion', ground: [POT.blueDeep, POT.blue, POT.greenDeep, POT.green, POT.blueDeep],
    nodes: [POT.gold, POT.amber], medGround: [POT.ruby, POT.murrey, POT.rubyDeep, POT.purple], medAlt: POT.green,
    border: [POT.green, POT.gold, POT.ruby, POT.gold], shapes: ['quatrefoil', 'lozenge'], spandrel: GREENS,
  },
  // 3: standing figures under canopies, counterchanged grounds (clerestory / apse type)
  {
    kind: 'figure', ground: BLUES, nodes: [POT.gold], medGround: RUBIES, medAlt: POT.blue,
    border: [POT.gold, POT.ruby, POT.white, POT.blue], shapes: ['circle'], spandrel: BLUES,
  },
];

function paintLancetBorder(P, lt, style) {
  const fillet = 6;
  const bw = Math.round(lt.w * 0.085);
  const edge = lancetPath(lt.x, lt.y, lt.w, lt.h, lt.arch);
  // Clear fillet against the stone, cut into short lengths
  P.band(edge, fillet * 2, POT.white, 0.8);
  P.l.setLineDash([2.4, 46]);
  P.l.lineWidth = fillet * 2;
  P.l.stroke(edge);
  P.l.setLineDash([]);
  // Coloured border band with pearls
  const k = fillet + bw * 0.5;
  const mid = lancetPath(lt.x + k, lt.y + k * 1.1, lt.w - 2 * k, lt.h - k * 2.1, lt.arch - k * 0.4);
  P.band(mid, bw, style.border[0]);
  P.bandPieces(mid, bw, 36, style.border);
  P.pearls(mid, bw * 0.28, 36, P.rng() < 0.5 ? POT.white : POT.gold);
  return fillet + bw;
}

function paintMedallionLight(P, lt, style, lightIndex) {
  const edge = lancetPath(lt.x, lt.y, lt.w, lt.h, lt.arch);
  P.clip(edge, () => {
    P.diaper(lt.x, lt.y, lt.w, lt.h, 15, style.ground, style.nodes);

    const inset = Math.round(lt.w * 0.085) + 6;
    const innerW = lt.w - inset * 2;
    const r = innerW * 0.5 * 0.97;
    const top = lt.y + lt.arch * 0.62;
    const bottom = lt.y + lt.h - inset;
    const count = Math.max(2, Math.round((bottom - top) / (r * 2.25)));
    const pitch = (bottom - top) / count;
    const cx = lt.x + lt.w * 0.5;

    for (let m = 0; m < count; m++) {
      const cy = top + pitch * (m + 0.5);
      const kind = style.shapes[(m + lightIndex) % style.shapes.length];
      const shape = kind === 'quatrefoil' ? quatrefoilPath(cx, cy, r)
        : kind === 'lozenge' ? lozengePath(cx, cy, r) : circlePath(cx, cy, r);
      P.scene(cx, cy, r, shape, style.medGround, style.medAlt);

      // Foliate bosses in the gaps at each side between medallions
      if (m < count - 1) {
        const by = cy + pitch * 0.5;
        for (const sign of [-1, 1]) {
          const bx = cx + sign * innerW * 0.36;
          P.piece(circlePath(bx, by, innerW * 0.115), P.pick([POT.green, POT.gold, POT.white]), 1.1);
          P.piece(circlePath(bx, by, innerW * 0.05), P.pick([POT.ruby, POT.gold]), 1.2);
        }
      }
    }

    paintLancetBorder(P, lt, style);

    // Saddle bars at each medallion centre and between medallions
    for (let m = 0; m <= count * 2; m++) P.bar(lt.x, top + (pitch * m) / 2, lt.w, 7);
  });
}

function paintFigureLight(P, lt, style, lightIndex) {
  const edge = lancetPath(lt.x, lt.y, lt.w, lt.h, lt.arch);
  const ground = lightIndex === 0 ? RUBIES : BLUES;
  const nodes = lightIndex === 0 ? [POT.blueLight] : [POT.gold, POT.rubyLight];
  const rng = P.rng;
  P.clip(edge, () => {
    P.diaper(lt.x, lt.y, lt.w, lt.h, 17, ground, nodes);

    const inset = Math.round(lt.w * 0.085) + 6;
    const cx = lt.x + lt.w * 0.5;
    const innerW = lt.w - inset * 2;
    const baseY = lt.y + lt.h - inset - lt.h * 0.1;
    const headR = innerW * 0.11;
    const headY = lt.y + lt.arch + lt.h * 0.2;

    // Architectural canopy over the figure: gable and pinnacles in white and yellow glass
    const canopyBase = headY - headR * 2.6;
    const canopyTop = lt.y + lt.arch * 0.55;
    const canopy = new Path2D();
    canopy.moveTo(cx - innerW * 0.5, canopyBase);
    canopy.lineTo(cx - innerW * 0.5, canopyTop + 60);
    canopy.lineTo(cx - innerW * 0.4, canopyTop + 10);
    canopy.lineTo(cx - innerW * 0.3, canopyTop + 80);
    canopy.lineTo(cx, canopyTop - 40);
    canopy.lineTo(cx + innerW * 0.3, canopyTop + 80);
    canopy.lineTo(cx + innerW * 0.4, canopyTop + 10);
    canopy.lineTo(cx + innerW * 0.5, canopyTop + 60);
    canopy.lineTo(cx + innerW * 0.5, canopyBase);
    canopy.quadraticCurveTo(cx, canopyBase - innerW * 0.42, cx - innerW * 0.5, canopyBase);
    canopy.closePath();
    P.clip(canopy, () => {
      P.quadMosaic(lt.x, canopyTop - 60, lt.w, canopyBase - canopyTop + 80, 26, (mx, my) => {
        const u = Math.abs(mx - cx) / innerW;
        if (u < 0.1 && my > canopyTop + 90) return lightIndex === 0 ? POT.blue : POT.ruby;
        return rng() < 0.6 ? POT.white : rng() < 0.6 ? POT.gold : POT.amber;
      }, 1.05);
    });
    P.band(canopy, 5, POT.white, 1.0);

    // Pedestal with an inscription strip
    const ped = new Path2D();
    ped.rect(lt.x + inset, baseY, innerW, lt.h * 0.1);
    P.clip(ped, () => {
      P.quadMosaic(lt.x + inset, baseY, innerW, lt.h * 0.1, 30, () => (rng() < 0.5 ? POT.amber : rng() < 0.5 ? POT.green : POT.murrey));
    });
    const strip = new Path2D();
    strip.rect(lt.x + inset + 10, baseY + 14, innerW - 20, 26);
    P.piece(strip, POT.white, 1.1);

    // The figure: halo, head, mantle over a tunic
    const mantle = P.pick([POT.green, POT.purple, POT.murrey, POT.gold, POT.white]);
    const tunic = lightIndex === 0 ? P.pick([POT.blue, POT.white, POT.gold]) : P.pick([POT.ruby, POT.white, POT.green]);
    const body = new Path2D();
    const sh = headY + headR * 1.1;
    body.moveTo(cx - innerW * 0.2, sh + 20);
    body.quadraticCurveTo(cx - innerW * 0.22, sh - 8, cx, sh - 14);
    body.quadraticCurveTo(cx + innerW * 0.22, sh - 8, cx + innerW * 0.2, sh + 20);
    body.quadraticCurveTo(cx + innerW * 0.36, (sh + baseY) * 0.5, cx + innerW * 0.3, baseY);
    body.lineTo(cx - innerW * 0.3, baseY);
    body.quadraticCurveTo(cx - innerW * 0.36, (sh + baseY) * 0.5, cx - innerW * 0.2, sh + 20);
    body.closePath();
    P.piece(circlePath(cx, headY, headR * 1.9), POT.gold, 1.2);
    P.clip(body, () => {
      const sway = (rng() - 0.5) * innerW * 0.1;
      P.quadMosaic(cx - innerW * 0.4, sh - 20, innerW * 0.8, baseY - sh + 30, 34, (mx, my) => {
        const t = (my - sh) / (baseY - sh);
        const centre = cx + sway * t;
        return Math.abs(mx - centre) < innerW * (0.06 + 0.08 * t) ? tunic : mantle;
      });
      P.traceLines(cx, sh + 30, cx, baseY, 9, innerW * 0.5);
    });
    P.band(body, 3, POT.smoke, 0.6);
    P.piece(circlePath(cx, headY, headR), POT.flesh, 1.2);

    paintLancetBorder(P, lt, style);
    for (let y = lt.y + lt.arch; y < lt.y + lt.h; y += 182) P.bar(lt.x, y, lt.w, 7);
  });
}

function paintOculus(P, style) {
  const { x, y, r } = LANCET.oculus;
  P.clip(circlePath(x, y, r), () => {
    P.polarMosaic(x, y, 0, r, 0, TAU, 30, style.spandrel === BLUES ? RUBIES : BLUES);
    const lobes = 6;
    for (let k = 0; k < lobes; k++) {
      const a = (k / lobes) * TAU - Math.PI / 2;
      const lx = x + Math.cos(a) * r * 0.57;
      const ly = y + Math.sin(a) * r * 0.57;
      const lr = r * 0.27;
      P.clip(circlePath(lx, ly, lr), () => {
        P.polarMosaic(lx, ly, lr * 0.42, lr, 0, TAU, 24, style.ground);
        P.piece(circlePath(lx, ly, lr * 0.42), P.pick([POT.gold, POT.white, POT.rubyLight]), 1.15);
      });
      P.band(circlePath(lx, ly, lr), 6, POT.white, 1.1);
    }
    P.clip(circlePath(x, y, r * 0.27), () => {
      P.polarMosaic(x, y, r * 0.1, r * 0.27, 0, TAU, 22, style.medGround);
      P.piece(circlePath(x, y, r * 0.1), POT.gold, 1.25);
    });
    P.band(circlePath(x, y, r * 0.27), 6, POT.white, 1.1);
    P.band(circlePath(x, y, r - 22), 10, style.border[0], 1.0);
    P.bandPieces(circlePath(x, y, r - 22), 10, 30, [style.border[0], POT.white, style.border[1], POT.white]);
  });
}

/**
 * Stained-glass lancet window, variant 0-3. Emissive art: glass colours on black, stone
 * and everything outside the pointed arch black.
 */
export function createStainedGlassTexture(variant = 0, rendererOrAniso) {
  const n = LANCET_STYLES.length;
  const v = ((variant % n) + n) % n;
  const style = LANCET_STYLES[v];
  const P = new GlassPainter(LANCET.w, LANCET.h, 2203 + v * 197);

  // Glazing of the tracery head between the lights: small dark quarries
  const m = LANCET.master;
  P.clip(lancetPath(m.x, m.y, m.w, m.h, m.arch), () => {
    P.diaper(m.x, m.y, m.w, LANCET.lights[0].y + 260 - m.y, 14, style.spandrel, [POT.gold]);
  });
  paintOculus(P, style);
  LANCET.lights.forEach((lt, i) => {
    if (style.kind === 'figure') paintFigureLight(P, lt, style, i);
    else paintMedallionLight(P, lt, style, i);
  });

  const canvas = finishGlass(P, 91 + v * 13);
  drawLancetStone(P.g, 1, '#000');

  const tex = configureTexture(canvas, { isColor: true, repeat: false, anisotropy: resolveAnisotropy(rendererOrAniso) });
  tex.userData.meanLinear = meanLinearOfCanvas(canvas);
  return tex;
}

// Fine multiplicative grain for the painted tracery stone, 256 px.
let grainCanvas = null;
function getGrainCanvas() {
  if (grainCanvas) return grainCanvas;
  const N = 256;
  const cloud = takeField('cloud', N, 500, 90);
  const fine = takeField('fine', N, 77, 310);
  grainCanvas = makeCanvas(N, N);
  const ctx = grainCanvas.getContext('2d');
  const img = ctx.createImageData(N, N);
  const d = img.data;
  for (let i = 0; i < N * N; i++) {
    const byte = Math.min(255, (0.84 + 0.2 * cloud[i] + 0.12 * (fine[i] - 0.5)) * 255) | 0;
    d[i * 4] = byte;
    d[i * 4 + 1] = byte;
    d[i * 4 + 2] = byte;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return grainCanvas;
}

/** Multiplies the opaque (stone) part of a mask canvas by fine grain, keeping its alpha. */
function stoneFill(ctx, w, h) {
  const grain = getGrainCanvas();
  const tmp = makeCanvas(w, h);
  const tctx = tmp.getContext('2d');
  for (let y = 0; y < h; y += 256) {
    for (let x = 0; x < w; x += 256) tctx.drawImage(grain, x, y);
  }
  tctx.globalCompositeOperation = 'destination-in';
  tctx.drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(tmp, 0, 0);
  ctx.restore();
}

function stoneCss(scale = 1) {
  return `rgb(${linToByte(TRACERY_STONE[0] * scale)},${linToByte(TRACERY_STONE[1] * scale)},${linToByte(TRACERY_STONE[2] * scale)})`;
}

/** Normal map of rounded stone bars from a mask canvas (opaque where stone). */
function traceryNormalFromMask(maskCanvas, w, h, texelMeters, blurRadius) {
  const ctx = maskCanvas.getContext('2d', { willReadFrequently: true });
  const d = ctx.getImageData(0, 0, w, h).data;
  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) height[i] = (d[i * 4 + 3] / 255) * TRACERY_RELIEF_M;
  boxBlur(height, w, h, blurRadius, 2);
  return heightToNormalCanvas(height, w, h, texelMeters, { wrap: false, strength: 0.6 });
}

/**
 * Stone tracery of the lancet window (shared by the four variants):
 * `map` = stone albedo with black glass areas, `normalMap` = bar relief.
 */
export function createLancetTraceryTextures(rendererOrAniso) {
  const w = 512;
  const h = 1024;
  const aniso = resolveAnisotropy(rendererOrAniso);
  const mask = makeCanvas(w, h);
  const mctx = mask.getContext('2d', { willReadFrequently: true });
  drawLancetStone(mctx, 0.5, stoneCss());
  const normalCanvas = traceryNormalFromMask(mask, w, h, LANCET_NOMINAL_WIDTH_M / w, 3);
  stoneFill(mctx, w, h);

  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(mask, 0, 0);
  return {
    map: configureTexture(canvas, { isColor: true, repeat: false, anisotropy: aniso }),
    normalMap: configureTexture(normalCanvas, { isColor: false, repeat: false, anisotropy: aniso }),
  };
}

// ---------------------------------------------------------------------------
// Rose windows
// ---------------------------------------------------------------------------

const ROSE_STYLES = [
  // 0: west rose, 12-fold, blue and ruby balanced
  {
    petals: 12, rot: 0, innerGround: [BLUES, RUBIES], outerGround: [RUBIES, BLUES],
    medGround: [RUBIES, BLUES], rim: [POT.blue, POT.ruby, POT.gold, POT.green], foil: [POT.gold, POT.white],
  },
  // 1: north transept rose, 16-fold, cool: blue and violet with little red
  {
    petals: 16, rot: Math.PI / 16, innerGround: [BLUES, [POT.blueDeep, POT.purple, POT.blue]], outerGround: [BLUES, BLUES],
    medGround: [[POT.purple, POT.murrey, POT.rubyDeep], RUBIES], rim: [POT.blue, POT.purple, POT.white, POT.blueLight],
    foil: [POT.white, POT.blueLight],
  },
  // 2: south transept rose, 12-fold, warm: ruby and gold
  {
    petals: 12, rot: Math.PI / 12, innerGround: [RUBIES, [POT.ruby, POT.amber, POT.rubyDeep]], outerGround: [RUBIES, [POT.murrey, POT.ruby, POT.rubyDeep]],
    medGround: [BLUES, [POT.green, POT.greenDeep, POT.blue]], rim: [POT.ruby, POT.gold, POT.amber, POT.blue],
    foil: [POT.gold, POT.amber],
  },
];

// Radii of the tracery tiers as fractions of the glazed radius R.
const ROSE = {
  eye: 0.115,       // central oculus
  innerStart: 0.15,
  innerShoulder: 0.455,
  innerApex: 0.535,
  outerStart: 0.565,
  outerShoulder: 0.8,
  outerApex: 0.878,
  foilRadius: 0.915,
  foilSize: 0.04,
  rim: 0.965,
  mainBar: 0.016,   // half thickness of the primary spokes
  minorBar: 0.011,
};

function polar(cx, cy, r, a) {
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
}

/** One radiating light: parallel-sided between two spokes, pointed head toward the rim. */
function roseLightPath(cx, cy, R, r0, rShoulder, rApex, aL, aR, halfBar) {
  const p = new Path2D();
  const dIn = Math.asin(Math.min(0.99, (halfBar * R) / (r0 * R)));
  const dSh = Math.asin(Math.min(0.99, (halfBar * R) / (rShoulder * R)));
  const aMid = (aL + aR) * 0.5;
  const steps = 5;
  for (let s = 0; s <= steps; s++) {
    const rr = r0 + ((rShoulder - r0) * s) / steps;
    const dd = Math.asin(Math.min(0.99, halfBar / rr));
    const [x, y] = polar(cx, cy, rr * R, aL + dd);
    if (s === 0) p.moveTo(x, y);
    else p.lineTo(x, y);
  }
  const rc = rShoulder + (rApex - rShoulder) * 0.8;
  let [qx, qy] = polar(cx, cy, rc * R, aL + dSh + (aMid - aL - dSh) * 0.12);
  let [ax, ay] = polar(cx, cy, rApex * R, aMid);
  p.quadraticCurveTo(qx, qy, ax, ay);
  [qx, qy] = polar(cx, cy, rc * R, aR - dSh - (aR - dSh - aMid) * 0.12);
  [ax, ay] = polar(cx, cy, rShoulder * R, aR - dSh);
  p.quadraticCurveTo(qx, qy, ax, ay);
  for (let s = steps - 1; s >= 0; s--) {
    const rr = r0 + ((rShoulder - r0) * s) / steps;
    const dd = Math.asin(Math.min(0.99, halfBar / rr));
    const [x, y] = polar(cx, cy, rr * R, aR - dd);
    p.lineTo(x, y);
  }
  p.arc(cx, cy, r0 * R, aR - dIn, aL + dIn, true);
  p.closePath();
  return p;
}

/** All glazed openings of a rose as paths. */
function roseOpenings(S, style) {
  const cx = S * 0.5;
  const cy = S * 0.5;
  const R = S * 0.475;
  const n = style.petals;
  const openings = [circlePath(cx, cy, ROSE.eye * R)];
  for (let i = 0; i < n; i++) {
    const a0 = style.rot + (i / n) * TAU;
    const a1 = style.rot + ((i + 1) / n) * TAU;
    openings.push(roseLightPath(cx, cy, R, ROSE.innerStart, ROSE.innerShoulder, ROSE.innerApex, a0, a1, ROSE.mainBar));
  }
  for (let i = 0; i < n * 2; i++) {
    const a0 = style.rot + (i / (n * 2)) * TAU;
    const a1 = style.rot + ((i + 1) / (n * 2)) * TAU;
    const bar = i % 2 === 0 ? ROSE.mainBar : ROSE.minorBar;
    openings.push(roseLightPath(cx, cy, R, ROSE.outerStart, ROSE.outerShoulder, ROSE.outerApex, a0, a1, (bar + ROSE.minorBar) * 0.5));
    const [fx, fy] = polar(cx, cy, ROSE.foilRadius * R, a0);
    openings.push(circlePath(fx, fy, ROSE.foilSize * R));
  }
  return openings;
}

/** Draws the stone of a rose (full square minus the openings) in `css` onto a clear canvas. */
function drawRoseStone(ctx, S, style, css) {
  ctx.save();
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  for (const p of roseOpenings(S, style)) ctx.fill(p);
  ctx.restore();
}

/**
 * Rose window glass, variant 0 west, 1 north (cool), 2 south (warm). Emissive art with the
 * stone tracery painted black; alpha is 1 inside the disc and 0 in the corners.
 */
export function createRoseWindowTexture(variant = 0, rendererOrAniso) {
  const n = ROSE_STYLES.length;
  const v = ((variant % n) + n) % n;
  const style = ROSE_STYLES[v];
  const S = ROSE_GLASS_SIZE;
  const cx = S * 0.5;
  const cy = S * 0.5;
  const R = S * 0.475;
  const P = new GlassPainter(S, S, 6151 + v * 311);
  const petals = style.petals;
  const cell = S * 0.0135;

  // Rim zone behind the foils
  P.polarMosaic(cx, cy, ROSE.outerShoulder * R, R, 0, TAU, cell, [style.rim[0], style.rim[0], style.rim[1], POT.blueDeep]);

  // Outer tier of lights
  for (let i = 0; i < petals * 2; i++) {
    const a0 = style.rot + (i / (petals * 2)) * TAU;
    const a1 = style.rot + ((i + 1) / (petals * 2)) * TAU;
    const aMid = (a0 + a1) * 0.5;
    const ground = style.outerGround[i % 2];
    P.clip(sectorPath(cx, cy, ROSE.innerApex * R, ROSE.outerApex * R + 4, a0, a1), () => {
      P.polarMosaic(cx, cy, ROSE.innerApex * R, ROSE.outerApex * R + 4, a0, a1, cell, ground);
      const rm = 0.7 * R;
      const mr = rm * Math.sin(Math.PI / (petals * 2)) * 0.74;
      const [mx, my] = polar(cx, cy, rm, aMid);
      const shape = i % 2 === 0 ? circlePath(mx, my, mr) : quatrefoilPath(mx, my, mr);
      P.scene(mx, my, mr, shape, style.medGround[i % 2], POT.white);
      const [tx, ty] = polar(cx, cy, 0.6 * R, aMid);
      P.piece(circlePath(tx, ty, mr * 0.34), P.pick(style.foil), 1.15);
      const [ux, uy] = polar(cx, cy, 0.81 * R, aMid);
      P.piece(circlePath(ux, uy, mr * 0.3), P.pick(style.foil), 1.15);
    });
    const [fx, fy] = polar(cx, cy, ROSE.foilRadius * R, a0);
    const fr = ROSE.foilSize * R;
    P.clip(circlePath(fx, fy, fr + 2), () => {
      P.polarMosaic(fx, fy, fr * 0.45, fr + 2, 0, TAU, cell * 0.8, [style.rim[2], style.rim[3]], 1.05);
      P.piece(circlePath(fx, fy, fr * 0.45), P.pick(style.foil), 1.25);
    });
  }

  // Inner tier of lights
  for (let i = 0; i < petals; i++) {
    const a0 = style.rot + (i / petals) * TAU;
    const a1 = style.rot + ((i + 1) / petals) * TAU;
    const aMid = (a0 + a1) * 0.5;
    const ground = style.innerGround[i % 2];
    P.clip(sectorPath(cx, cy, ROSE.eye * R, ROSE.innerApex * R + 2, a0, a1), () => {
      P.polarMosaic(cx, cy, ROSE.eye * R, ROSE.innerApex * R + 2, a0, a1, cell, ground);
      const rm = 0.36 * R;
      const mr = rm * Math.sin(Math.PI / petals) * 0.76;
      const [mx, my] = polar(cx, cy, rm, aMid);
      const shape = i % 2 === 0 ? quatrefoilPath(mx, my, mr) : circlePath(mx, my, mr);
      P.scene(mx, my, mr, shape, style.medGround[(i + 1) % 2], POT.white);
      const [tx, ty] = polar(cx, cy, 0.225 * R, aMid);
      P.piece(circlePath(tx, ty, mr * 0.36), P.pick(style.foil), 1.2);
      const [ux, uy] = polar(cx, cy, 0.47 * R, aMid);
      P.piece(circlePath(ux, uy, mr * 0.34), P.pick(style.foil), 1.15);
    });
  }

  // Central eye
  P.clip(circlePath(cx, cy, ROSE.innerStart * R), () => {
    P.polarMosaic(cx, cy, 0.05 * R, ROSE.innerStart * R, 0, TAU, cell, style.medGround[0]);
    P.scene(cx, cy, 0.072 * R, circlePath(cx, cy, 0.072 * R), style.innerGround[0], POT.gold);
  });

  // Iron armature rings through the lights
  P.l.lineWidth = 5;
  for (const rr of [0.265, 0.455, 0.645, 0.76]) P.l.stroke(circlePath(cx, cy, rr * R));

  const canvas = finishGlass(P, 173 + v * 29);

  // Stone tracery in black, then clear the corners outside the disc
  const stone = makeCanvas(S, S);
  drawRoseStone(stone.getContext('2d'), S, style, '#000');
  P.g.drawImage(stone, 0, 0);
  P.g.save();
  P.g.globalCompositeOperation = 'destination-in';
  P.g.fillStyle = '#000';
  P.g.fill(circlePath(cx, cy, S * 0.5));
  P.g.restore();

  const tex = configureTexture(canvas, { isColor: true, repeat: false, anisotropy: resolveAnisotropy(rendererOrAniso) });
  tex.userData.meanLinear = meanLinearOfCanvas(canvas);
  return tex;
}

/**
 * Stone bar tracery matching `createRoseWindowTexture(variant)`:
 * `map` RGBA (stone albedo, glass black, alpha 0 outside the disc), `normalMap` bar relief.
 */
export function createRoseTraceryTextures(variant = 0, rendererOrAniso) {
  const n = ROSE_STYLES.length;
  const style = ROSE_STYLES[((variant % n) + n) % n];
  const S = ROSE_TRACERY_SIZE;
  const aniso = resolveAnisotropy(rendererOrAniso);

  const mask = makeCanvas(S, S);
  const mctx = mask.getContext('2d', { willReadFrequently: true });
  drawRoseStone(mctx, S, style, stoneCss());
  const normalCanvas = traceryNormalFromMask(mask, S, S, ROSE_NOMINAL_DIAMETER_M / S, 3);
  stoneFill(mctx, S, S);

  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fill(circlePath(S * 0.5, S * 0.5, S * 0.5));
  ctx.save();
  ctx.clip(circlePath(S * 0.5, S * 0.5, S * 0.5));
  ctx.drawImage(mask, 0, 0);
  ctx.restore();

  return {
    map: configureTexture(canvas, { isColor: true, repeat: false, anisotropy: aniso }),
    normalMap: configureTexture(normalCanvas, { isColor: false, repeat: false, anisotropy: aniso }),
  };
}
