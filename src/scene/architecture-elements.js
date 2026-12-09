/**
 * Architecture elements: the repeated Gothic building blocks (piers, shaft bundles, bay
 * storeys, windows, rib vaults) built from the kit in `architecture-kit.js`.
 *
 * Wall elements are built in a wall-local frame: X runs along the wall (centred on the bay),
 * Y is world height, and Z points out of the wall into the room with the inner face at z = 0.
 * Every builder returns a `Parts` list whose roles are mapped to materials by the shell:
 *   'wall'  ashlar masonry        'trim'  moulded / carved stone     'rib'    vault ribs
 *   'web'   vault webbing         'shadow' triforium back wall       'glass'  stained glass
 *   'boss'  gilded keystone carving
 */

import * as THREE from 'three';
import {
  makeArch, archNodes, halfArchNodes, ProfilePath, prepProfile, sweep, sweepLine, lathe,
  faceGeo, rectPts, boxGeo, Parts, webCell, lightContour, buildTracery, rosette, loftRings,
  translate, GLASS_ARCH_RATIO,
} from './architecture-kit.js';
import { wallRibSpringY } from './cathedral-layout.js';

const V3 = THREE.Vector3;
const AX = new V3(1, 0, 0);
const AY = new V3(0, 1, 0);
const AZ = new V3(0, 0, 1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Matrix that turns a +Z-facing face at z = 0 into a -Z-facing face at z = -depth. */
export function backFace(depth) {
  return new THREE.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, -depth);
}

// ---------------------------------------------------------------------------
// Moulding profiles
// ---------------------------------------------------------------------------

// Radial depth of the arcade archivolt, from the soffit to where it meets the wall face.
export const ARCHIVOLT_DEPTH = 0.57;

/**
 * Two-order archivolt with soffit rolls, hollows and a hood mould on each face.
 * x: across the wall (-T .. 0, the room-side face at 0); y: radial depth into the masonry.
 */
export function archivoltProfile(T = 1.0) {
  const k = T / 1.0;
  const half = new ProfilePath();
  half.to(0, 0).to(0.105, 0)
    .arc(0.135, 0.075, 0.075, -90, 60, 5)
    .to(0.18, 0.175).to(0.195, 0.205).to(0.21, 0.22)
    .to(0.335, 0.22)
    .arc(0.365, 0.295, 0.075, -90, 60, 5)
    .to(0.41, 0.395).to(0.425, 0.425).to(0.44, 0.44)
    .to(0.5, 0.44)
    .to(0.545, 0.455).to(0.56, 0.5).to(0.54, 0.55).to(0.5, ARCHIVOLT_DEPTH);
  const pts = [];
  for (let i = half.pts.length - 1; i >= 0; i--) pts.push([-T * 0.5 - half.pts[i][0] * k, half.pts[i][1]]);
  for (let i = 1; i < half.pts.length; i++) pts.push([-T * 0.5 + half.pts[i][0] * k, half.pts[i][1]]);
  return prepProfile(pts);
}

/** String course: weathered top, roll nose and undercut. x: projection from the wall, y: height. */
export function stringProfile(scale = 1) {
  const p = new ProfilePath();
  p.to(0, -0.1).to(0.045, -0.1).to(0.06, -0.075).to(0.062, -0.05)
    .arc(0.085, -0.01, 0.045, -115, 85, 5)
    .to(0.04, 0.07).to(0, 0.105);
  return prepProfile(p.pts.map(([x, y]) => [x * scale, y * scale]));
}

/** Free-standing vault rib: stem, hollows and a roll. x: across, y: 0 at the web, negative below. */
export function ribProfile(w, d) {
  const r = 0.26 * w;
  const p = new ProfilePath();
  p.to(-0.5 * w, 0).to(-0.5 * w, -0.32 * d).to(-0.38 * w, -0.4 * d).to(-0.27 * w, -0.5 * d).to(-0.22 * w, -0.6 * d)
    .arc(0, -d + r, r, 150, 390, 8)
    .to(0.22 * w, -0.6 * d).to(0.27 * w, -0.5 * d).to(0.38 * w, -0.4 * d).to(0.5 * w, -0.32 * d).to(0.5 * w, 0);
  return prepProfile(p.pts);
}

/** Wall rib (formeret): half a rib against the wall. x: projection into the room, y: 0 at the web. */
export function wallRibProfile(w, d) {
  const p = new ProfilePath();
  const r = 0.36 * w;
  p.to(0, -d).to(0.3 * w, -d).to(0.42 * w, -d + 0.1 * w)
    .arc(0.62 * w, -d + 0.42 * w, r, -110, 75, 6)
    .to(0.6 * w, -0.3 * d).to(0.5 * w, -0.18 * d).to(0.5 * w, 0);
  return prepProfile(p.pts);
}

/** Round roll for window and door arrises, centred just inside the corner. */
export function rollProfile(r = 0.05, cx = -0.025, cy = -0.02, segs = 8) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return prepProfile(pts, { closed: true, creaseDeg: 80 });
}

/**
 * Stone wall bench. x: projection from the wall, y: height above the floor. `closed` adds the
 * back and the underside so the section can be capped where the bench ends in the open.
 */
export function benchProfile(depth = 0.4, h = 0.46, { closed = false } = {}) {
  const p = new ProfilePath();
  p.to(depth - 0.04, 0).to(depth - 0.04, h - 0.11)
    .arc(depth - 0.04, h - 0.055, 0.055, -90, 90, 5)
    .to(0, h);
  if (closed) p.to(0, 0);
  return prepProfile(p.pts, { closed });
}

/**
 * Wall bench along the wall face (local X) from x0 to x1, standing on the floor at y0.
 * `capLo` / `capHi` close the ends at x0 / x1 where the bench stops in the open; elsewhere it
 * runs into the next bench, a respond or a wall and is left open.
 */
export function wallBench(x0, x1, { y0 = 0, depth = 0.42, h = 0.46, capLo = false, capHi = false } = {}) {
  const nodes = [{ p: new V3(x0, y0, 0), n: AY, b: AZ }, { p: new V3(x1, y0, 0), n: AY, b: AZ }];
  return sweep(nodes, benchProfile(depth, h, { closed: capLo || capHi }), { capStart: capLo, capEnd: capHi });
}

/** Chamfered plinth course at the foot of a wall. x: projection, y: height. */
export function plinthCourseProfile(proj = 0.1, h = 0.4) {
  return prepProfile([[proj, 0], [proj, h - 0.1], [0.02, h], [0, h]]);
}

/** Straight string course along local X at height y on the wall face z = zFace. */
export function stringCourse(x0, x1, y, zFace = 0, scale = 1) {
  return sweepLine(new V3(x0, y, zFace), new V3(x1, y, zFace), AY, AZ, stringProfile(scale));
}

// ---------------------------------------------------------------------------
// Lathe profiles for bases, capitals, plinths
// ---------------------------------------------------------------------------

function atticBase(r, y0, h, proj) {
  const a = h * 0.22;
  const b = h * 0.13;
  const s = h - 2 * a - 2 * b;
  const p = new ProfilePath();
  p.to(r + proj - a, y0)
    .arc(r + proj - a, y0 + a, a, -90, 90, 5)
    .to(r + proj * 0.62, y0 + 2 * a)
    .to(r + proj * 0.4, y0 + 2 * a + s * 0.25)
    .to(r + proj * 0.34, y0 + 2 * a + s * 0.6)
    .to(r + proj * 0.42, y0 + 2 * a + s)
    .arc(r + proj * 0.5 - b, y0 + h - b, b, -90, 90, 4)
    .to(r, y0 + h);
  return p;
}

function bellProfile(r, y0, h, flare) {
  const ak = Math.min(0.04, r * 0.28);
  const p = new ProfilePath();
  p.to(r, y0).arc(r, y0 + ak, ak, -90, 90, 4);
  const n = 6;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    p.to(r + flare * Math.pow(t, 2.2), y0 + 2 * ak + (h - 2 * ak) * t);
  }
  p.to(r + flare * 0.6, y0 + h);
  return p;
}

function plinthProfile(R, y0, s) {
  const p = new ProfilePath();
  p.to(R, y0).to(R, y0 + 0.34 * s).to(R * 0.95, y0 + 0.4 * s).to(R * 0.95, y0 + 0.56 * s)
    .to(R * 0.9, y0 + 0.62 * s).to(0, y0 + 0.62 * s);
  return p;
}

function abacusProfile(R, y0, h) {
  const c = Math.min(0.09, R * 0.2);
  const p = new ProfilePath();
  p.to(0, y0).to(R - c, y0).to(R - c, y0 + h * 0.18)
    .to(R - c * 0.8, y0 + h * 0.35).to(R - c * 0.35, y0 + h * 0.5).to(R, y0 + h * 0.58)
    .to(R, y0 + h).to(0, y0 + h);
  return p;
}

const shaftGeo = (r, ya, yb, segs) => lathe([[r, ya], [r, yb]], segs);

// ---------------------------------------------------------------------------
// Compound pier
// ---------------------------------------------------------------------------

/**
 * Compound pier stage: a round core with engaged shafts on a polygonal plinth, moulded
 * bases, bell capitals and a polygonal abacus whose top is at `yTop`.
 * Returns `{ parts, crockets }`; crockets are `{ angle, r, y, s }` placements about the axis.
 */
export function compoundPier({ y0 = 0, yTop, s = 1, plinth = true, coreR = 0.48, shaftR = 0.16, shaftOff = 0.52, diag = false }) {
  const P = new Parts();
  const crockets = [];
  const R = coreR * s;
  const off = shaftOff * s;
  const shafts = [];
  for (let k = 0; k < 4; k++) shafts.push({ ang: (k * Math.PI) / 2, off, r: shaftR * s });
  if (diag) {
    for (let k = 0; k < 4; k++) shafts.push({ ang: Math.PI / 4 + (k * Math.PI) / 2, off: off * 0.97, r: shaftR * s * 0.7 });
  }
  const abR = off + shaftR * s + 0.2 * s;
  let y = y0;
  if (plinth) {
    P.add('trim', lathe(plinthProfile(abR, y0, s), 8, { faceted: true, phi0: -Math.PI / 8 }), null, 'keep');
    y += 0.62 * s;
  }
  const hB = 0.26 * s;
  const abH = 0.2 * s;
  const bellH = Math.min(0.56 * s, Math.max(0.2, (yTop - abH - y - hB) * 0.5));
  const yc0 = yTop - abH - bellH;
  const at = (sh) => translate(Math.sin(sh.ang) * sh.off, 0, Math.cos(sh.ang) * sh.off);

  P.add('trim', lathe(atticBase(R, y, hB, 0.2 * s), 24), null, 'keep');
  P.add('wall', shaftGeo(R, y + hB, yc0, 28), null, 'keep');
  P.add('trim', lathe(bellProfile(R, yc0, bellH, 0.27 * s), 24), null, 'keep');
  for (const sh of shafts) {
    const m = at(sh);
    P.add('trim', lathe(atticBase(sh.r, y, hB, 0.085 * s), 12), m, 'keep');
    P.add('wall', shaftGeo(sh.r, y + hB, yc0, 12), m, 'keep');
    P.add('trim', lathe(bellProfile(sh.r, yc0, bellH, 0.13 * s), 12), m, 'keep');
  }
  P.add('trim', lathe(abacusProfile(abR, yTop - abH, abH), 8, { faceted: true, phi0: -Math.PI / 8 }), null, 'keep');

  // Crockets: a lower ring on the core between the shafts, an upper one under the abacus.
  for (let k = 0; k < 8; k++) {
    crockets.push({ angle: Math.PI / 8 + (k * Math.PI) / 4, r: R + 0.02 * s, y: yc0 + bellH * 0.16, s: s * 0.95 });
  }
  for (let k = 0; k < 4; k++) {
    crockets.push({ angle: Math.PI / 4 + (k * Math.PI) / 2, r: R + 0.1 * s, y: yc0 + bellH * 0.5, s: s * 1.1 });
  }
  for (const sh of shafts) {
    crockets.push({ angle: sh.ang, r: sh.off + sh.r + 0.015 * s, y: yc0 + bellH * 0.42, s: s * 0.9 });
  }
  return { parts: P, crockets, abacusR: abR };
}

/** Instance matrix for a crocket placement about a vertical axis at (x, z). */
export function crocketMatrix(c, x = 0, z = 0) {
  const m = new THREE.Matrix4().makeRotationY(c.angle);
  m.scale(new V3(c.s, c.s, c.s));
  m.setPosition(x + Math.sin(c.angle) * c.r, c.y, z + Math.cos(c.angle) * c.r);
  return m;
}

// ---------------------------------------------------------------------------
// Wall shaft bundles (vaulting shafts and responds)
// ---------------------------------------------------------------------------

/**
 * Three engaged shafts against a wall face (local +Z into the room), from y0 up to a
 * capital whose abacus top is at y1. `rings` are heights of shaft rings (annulets).
 */
export function shaftBundle({ y0, y1, rings = [], main = 0.13, side = 0.085, spread = 0.2, base = true, plinth = false, single = false }) {
  const P = new Parts();
  const crockets = [];
  const shafts = [{ x: 0, z: main + 0.03, r: main }];
  if (!single) {
    shafts.push({ x: -spread, z: side * 0.75, r: side });
    shafts.push({ x: spread, z: side * 0.75, r: side });
  }
  let y = y0;
  if (plinth) {
    // Half-octagonal plinth block under a respond that starts at the floor.
    const pr = (single ? main + 0.16 : spread + side + 0.14);
    P.add('trim', lathe(plinthProfile(pr, y0, 0.75), 8, { faceted: true, phi0: -Math.PI / 8 }), translate(0, 0, 0.06), 'keep');
    y += 0.62 * 0.75;
  }
  const hB = base ? 0.16 : 0;
  const abH = 0.13;
  const bellH = clamp((y1 - y) * 0.2, 0.16, 0.34);
  const yc0 = y1 - abH - bellH;
  for (const sh of shafts) {
    const m = translate(sh.x, 0, sh.z);
    if (base) P.add('trim', lathe(atticBase(sh.r, y, hB, sh.r * 0.55), 10), m, 'keep');
    P.add('wall', shaftGeo(sh.r, y + hB, yc0, sh.r > 0.11 ? 12 : 8), m, 'keep');
    P.add('trim', lathe(bellProfile(sh.r, yc0, bellH, sh.r * 0.8), 10), m, 'keep');
    for (const ry of rings) {
      if (ry < y + hB + 0.2 || ry > yc0 - 0.2) continue;
      const rp = new ProfilePath();
      rp.to(sh.r, ry - 0.07).to(sh.r + 0.03, ry - 0.05).arc(sh.r + 0.03, ry, 0.035, -90, 90, 4).to(sh.r + 0.03, ry + 0.05).to(sh.r, ry + 0.07);
      P.add('trim', lathe(rp, 10), m, 'keep');
    }
    crockets.push({ angle: sh.x === 0 ? 0 : sh.x < 0 ? -0.9 : 0.9, r: sh.r + 0.01, y: yc0 + bellH * 0.35, s: sh.r > 0.11 ? 0.6 : 0.45, x: sh.x, z: sh.z });
  }
  const abR = single ? main + 0.2 : spread + side + 0.12;
  P.add('trim', lathe(abacusProfile(abR, y1 - abH, abH), 8, { faceted: true, phi0: -Math.PI / 8 }), translate(0, 0, single ? main : 0.07), 'keep');
  return { parts: P, crockets };
}

// ---------------------------------------------------------------------------
// Colonnettes and arcaded screens (triforium, blind dado arcades)
// ---------------------------------------------------------------------------

/** Small column with base, bell capital and square abacus; origin at the foot. */
export function colonnetteGeo(height, r = 0.06, segs = 8) {
  const capH = Math.min(0.2, height * 0.22);
  const baseH = Math.min(0.14, height * 0.16);
  const p = new ProfilePath();
  p.to(0, 0).to(r * 2.1, 0).to(r * 2.1, baseH * 0.3)
    .arc(r * 1.7, baseH * 0.52, baseH * 0.22, -70, 90, 3)
    .to(r * 1.25, baseH * 0.78).to(r * 1.35, baseH * 0.9).to(r, baseH)
    .to(r, height - capH)
    .to(r * 1.3, height - capH + 0.012).to(r * 1.3, height - capH + 0.03).to(r * 1.05, height - capH + 0.045)
    .to(r * 1.2, height - capH * 0.55).to(r * 1.95, height - capH * 0.25)
    .to(r * 2.25, height - capH * 0.22).to(r * 2.25, height).to(0, height);
  return lathe(p, segs);
}

/**
 * Arcaded screen: a plate with a row of cusped pointed arches cut out of it, the arches
 * resting on colonnettes (returned as placements). The plate occupies z in [-t, 0].
 */
export function arcadeScreen({ len, y0, y1, n, margin = 0.5, t = 0.24, impost = 0.14, ratio = 1.45, cusps = 1, top = 0.14, bevel = 0.035 }) {
  const usable = Math.max(0.6, len - 2 * margin);
  const count = Math.max(1, n);
  const pitch = usable / count;
  const hw = Math.max(0.08, (pitch - impost) * 0.5);
  const avail = y1 - y0 - top;
  let rise = hw * ratio;
  if (avail - rise < avail * 0.45) rise = avail * 0.55;
  const ySp = y1 - top - rise;
  const xL = -usable * 0.5 + impost * 0.5;
  const hole = [[xL, y0], [-xL, y0]];
  for (let k = count - 1; k >= 0; k--) {
    const cx = -usable * 0.5 + (k + 0.5) * pitch;
    const pts = lightContour(cx, hw, 0, ySp, { ratio: rise / hw, cusps, cuspDepth: 0.22, steps: 8 }).slice(2);
    for (const p of pts) hole.push(p);
  }
  const shape = new THREE.Shape(rectPts(-len * 0.5, y0, len * 0.5, y1).map((p) => new THREE.Vector2(p[0], p[1])));
  shape.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(p[0], p[1]))));
  const plate = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, t - 2 * bevel),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: 4,
  });
  plate.translate(0, 0, -t + bevel);
  const cols = [];
  for (let k = 0; k <= count; k++) cols.push(-usable * 0.5 + k * pitch);
  return { plate, cols, colH: ySp - y0, ySp };
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------

/**
 * Window set into a wall: splayed inner reveal with a sloped sill, a stone frame and glass
 * set back in the wall, a plain outer reveal and a roll on the inner arris. The opening is a
 * real hole through the wall (nothing behind the glass), so sunlight can pass.
 *   levels 0: one opening shaped to the painted glass (give `apexY`)
 *   levels 1: two sub-windows and an oculus under a main arch (give `arch` and `springY`)
 * Returns the parts plus the inner and glass-plane outlines for cutting the wall faces.
 */
export function windowParts({
  halfW, sillY, glassSillY, apexY = null, springY = null, arch = null, splay = 0.22,
  glassDepth = 0.5, wallT = 1.0, levels = 0, steps = 12, roll = true,
}) {
  const P = new Parts();
  const hwG = halfW - splay;
  let archIn;
  let archG;
  let spring;
  let lv = levels;
  if (lv === 0 || !arch) {
    lv = 0;
    archG = makeArch(hwG, hwG * GLASS_ARCH_RATIO, 1.0);
    archIn = archG.offset(splay);
    spring = Math.max(glassSillY + 0.3, apexY - archIn.rise);
  } else {
    archIn = arch;
    archG = arch.offset(-splay);
    spring = springY;
  }
  const ring = (hw, sy, a) => {
    const r = [[-hw, sy], [hw, sy]];
    for (const p of a.outline(steps, 0, spring)) r.push(p);
    return r;
  };
  const ringIn = ring(halfW, sillY, archIn);
  const ringG = ring(hwG, glassSillY, archG);
  const apexIdx = 2 + steps;
  const creases = [0, 1, apexIdx];
  P.add('wall', loftRings(ringIn, 0, ringG, -(glassDepth - 0.07), { creases }));
  P.add('wall', loftRings(ringG, -(glassDepth + 0.07), ringG, -wallT, { creases }));
  const tr = buildTracery(hwG, spring - glassSillY, archG, { levels: lv, arcSteps: steps, frame: lv === 0 ? 0.07 : 0.1 });
  const m = translate(0, glassSillY, -glassDepth);
  P.add('trim', tr.stone, m);
  P.add('glass', tr.glass, m, 'keep');
  if (roll) {
    const nodes = archNodes(archIn, new V3(0, spring, 0), AX, { steps, jamb: Math.max(0.01, spring - sillY) });
    P.add('trim', sweep(nodes, rollProfile()));
  }
  return { parts: P, ringIn, ringG, topY: spring + archIn.rise };
}

// ---------------------------------------------------------------------------
// Bay storeys
// ---------------------------------------------------------------------------

/** Horizontal face closing the top of a wall of thickness T (walls are built as two skins). */
export function wallTop(x0, x1, y, T) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, 0, x1, y, 0, x1, y, -T, x0, y, -T], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(8), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** Outline of the wall above an arch (clipped to the bay) up to yTop. */
function spandrelOutline(hb, ySpring, yTop, holeArch, steps = 18) {
  const pts = [];
  const edge = holeArch.outline(steps, 0, ySpring); // right springing -> apex -> left springing
  const inside = edge.filter((p) => Math.abs(p[0]) < hb - 1e-3);
  if (holeArch.s >= hb) {
    const yc = ySpring + holeArch.yAt(hb);
    pts.push([-hb, yc], [-hb, yTop], [hb, yTop], [hb, yc]);
    for (const p of inside) pts.push(p);
  } else {
    pts.push([-hb, ySpring], [-hb, yTop], [hb, yTop], [hb, ySpring]);
    for (const p of edge) pts.push(p);
  }
  return pts;
}

/**
 * Arcade storey: a moulded pointed arch through a wall of thickness T, from the capitals
 * at arcadeSpringY up to yTop. `stilt` raises the arch springing above the capitals on
 * moulded jambs (used for narrow openings).
 */
export function arcadeStorey(L, bayLen, {
  T = L.naveWallT, yTop = L.triforiumFloorY, maxRatio = 2.2, apexY = L.arcadeApexY,
  springY = L.arcadeSpringY, inset = L.arcadeInset, cap = true, jambToFloor = false,
} = {}) {
  const P = new Parts();
  const hb = bayLen * 0.5;
  const hs = Math.max(0.3, hb - inset);
  const stilt = Math.max(0, apexY - springY - hs * maxRatio);
  const ySp = springY + stilt;
  const open = makeArch(hs, apexY - ySp);
  const hole = open.offset(ARCHIVOLT_DEPTH);
  const outline = spandrelOutline(hb, ySp, yTop, hole);
  P.add('wall', faceGeo(outline));
  P.add('wall', faceGeo(outline), backFace(T));
  if (stilt > 0.01 && hole.s < hb) {
    // Plain jamb strips between the stilted arch and the bay edge.
    for (const sx of [-1, 1]) {
      const strip = rectPts(sx > 0 ? hole.s : -hb, springY, sx > 0 ? hb : -hole.s, ySp);
      P.add('wall', faceGeo(strip));
      P.add('wall', faceGeo(strip), backFace(T));
    }
  }
  // `jambToFloor` carries the mouldings down to the floor where no pier stands in the opening.
  const jamb = jambToFloor ? ySp : stilt > 0.01 ? stilt : 0;
  if (jambToFloor && hole.s < hb) {
    for (const sx of [-1, 1]) {
      const strip = rectPts(sx > 0 ? hole.s : -hb, 0, sx > 0 ? hb : -hole.s, springY);
      P.add('wall', faceGeo(strip));
      P.add('wall', faceGeo(strip), backFace(T));
    }
  }
  const nodes = archNodes(open, new V3(0, ySp, 0), AX, { steps: 16, jamb });
  P.add('trim', sweep(nodes, archivoltProfile(T)));
  if (cap) P.add('wall', wallTop(-hb, hb, yTop, T));
  return { parts: P, open, ySp };
}

/**
 * Ground storey for an outer wall: stone bench, blind dado arcade, sill string course and a
 * traceried window, in a wall of thickness T from the floor to yTop.
 *   floorY:    floor level the bench and dado arcade stand on (the raised sanctuary floor)
 *   benchEnds: [lo, hi] for the bench ends at local x = -hb / +hb. null runs the bench to the
 *              bay edge; a number stops it that far short of the edge with a closed end.
 */
export function groundWallStorey(L, bayLen, {
  T = L.aisleWallT, yTop, apexY, window = true, margin = 0.45, maxHalfW = 1.7, sillY = null,
  outerExt = 0, floorY = 0, benchEnds = [null, null],
} = {}) {
  const P = new Parts();
  const cols = [];
  const hb = bayLen * 0.5;
  const ySill = sillY !== null ? sillY : clamp(L.arcadeSpringY * 0.52, 1.6, 3.0);
  const yStr = ySill - 0.14;
  const benchH = 0.46;
  const plateT = 0.16;

  const [endLo, endHi] = benchEnds;
  P.add('trim', wallBench(-hb + (endLo ?? 0), hb - (endHi ?? 0), {
    y0: floorY, h: benchH, capLo: endLo !== null, capHi: endHi !== null,
  }));

  // Blind arcade standing on the bench in front of the wall face.
  const yArc = floorY + benchH;
  const nArc = clamp(Math.round((bayLen - 2 * margin) / 0.95), 1, 9);
  const scr = arcadeScreen({ len: bayLen, y0: yArc, y1: yStr - 0.08, n: nArc, margin, t: plateT, top: 0.12, ratio: 1.3 });
  P.add('trim', scr.plate, translate(0, 0, plateT));
  for (const x of scr.cols) cols.push({ kind: 'dado', x, y: yArc, z: plateT * 0.5, h: scr.colH });
  P.add('trim', boxGeo(-hb, yStr - 0.1, 0, hb, yStr - 0.02, plateT + 0.02));
  P.add('trim', stringCourse(-hb, hb, yStr, plateT * 0.6, 1.25));

  const holesIn = [];
  const holesOut = [];
  if (window) {
    const halfW = Math.max(0.35, Math.min(hb - 0.75, maxHalfW));
    const win = windowParts({
      halfW, sillY: ySill, glassSillY: ySill + 0.3, apexY,
      splay: Math.min(0.2, halfW * 0.3), glassDepth: T * 0.55, wallT: T, levels: 0,
    });
    P.addParts(win.parts);
    holesIn.push(win.ringIn);
    holesOut.push(win.ringG);
  }
  // `outerExt` widens the outer skin so it meets the next wall at an outside corner.
  P.add('wall', faceGeo(rectPts(-hb, 0, hb, yTop), holesIn));
  P.add('wall', faceGeo(rectPts(-hb - outerExt, 0, hb + outerExt, yTop), holesOut), backFace(T));
  P.add('wall', wallTop(-hb - outerExt, hb + outerExt, yTop, T));
  return { parts: P, cols };
}

/**
 * Triforium and clerestory storeys of a main wall bay: string courses, an arcaded wall
 * passage with a shadowed back wall, and a traceried clerestory window that rises under
 * the vault's wall rib.
 */
export function upperStoreys(L, bayLen, { T = L.naveWallT, blankClerestory = false } = {}) {
  const P = new Parts();
  const cols = [];
  const hb = bayLen * 0.5;
  const yTf0 = L.triforiumFloorY;
  const yTf1 = L.triforiumTopY;
  const yTopWall = L.H + 0.5;
  const screenT = 0.24;
  const backZ = -Math.min(T - 0.12, 0.86);

  P.add('trim', stringCourse(-hb, hb, yTf0 - 0.105, 0));
  P.add('trim', stringCourse(-hb, hb, L.yTriforium + 0.05, 0));

  // Triforium: arcaded screen in front of a passage.
  const nArc = clamp(Math.round((bayLen - 1.1) / 1.05), 1, 9);
  const scr = arcadeScreen({ len: bayLen, y0: yTf0, y1: yTf1 + 0.02, n: nArc, margin: 0.55, t: screenT, top: 0.13 });
  P.add('trim', scr.plate);
  for (const x of scr.cols) cols.push({ kind: 'trif', x, y: yTf0, z: -screenT * 0.5, h: scr.colH });
  P.add('wall', boxGeo(-hb, yTf0 - 0.06, -T + 0.005, hb, yTf0, -0.005));
  P.add('shadow', boxGeo(-hb, yTf0, -T, hb, yTf1, backZ));
  P.add('wall', boxGeo(-hb, yTf1, -T + 0.005, hb, yTf1 + 0.08, -0.005));

  // Clerestory under the wall rib.
  const yWRs = wallRibSpringY(L, bayLen);
  const yWRa = L.wallRibApexY;
  const winHalf = hb - 0.66;
  const holesIn = [];
  const holesOut = [];
  if (!blankClerestory && winHalf > 0.3) {
    const ySill = yTf1 + 0.32;
    const spring = Math.max(ySill + 0.5, yWRs);
    const wide = winHalf > 1.9;
    const win = windowParts({
      halfW: winHalf, sillY: ySill, glassSillY: ySill + 0.45, apexY: yWRa - 0.5,
      springY: spring, arch: wide ? makeArch(winHalf, Math.max(0.3, yWRa - 0.5 - spring)) : null,
      splay: Math.min(0.24, winHalf * 0.3), glassDepth: T * 0.52, wallT: T, levels: wide ? 1 : 0,
    });
    P.addParts(win.parts);
    holesIn.push(win.ringIn);
    holesOut.push(win.ringG);
  }
  P.add('wall', faceGeo(rectPts(-hb, yTf1, hb, yTopWall), holesIn));
  P.add('wall', faceGeo(rectPts(-hb, yTf1, hb, yTopWall), holesOut), backFace(T));
  P.add('wall', wallTop(-hb, hb, yTopWall, T));
  return { parts: P, cols };
}

// ---------------------------------------------------------------------------
// Rib vault
// ---------------------------------------------------------------------------

/**
 * Quadripartite rib vault over the rectangle [x0, x1] x [z0, z1] (world coordinates).
 *   archX: { spring, apex } for the boundary arches that span X (at z0 and z1)
 *   archZ: { spring, apex } for the boundary arches that span Z (at x0 and x1)
 *   ribs:  { diag, z0, z1, x0, x1 } each null or { w, d, wall?: true } to build that rib
 *   only:  'low' builds only the x < centre half (webs, half ribs); the caller mirrors it
 * Diagonal ribs rise from ySpring at the corners to yApex at the centre.
 */
export function ribVault({ x0, x1, z0, z1, ySpring, yApex, archX, archZ, ribs = {}, only = null, nS = 9, nV = 5, boss = 0.42 }) {
  const P = new Parts();
  const xc = 0.5 * (x0 + x1);
  const zc = 0.5 * (z0 + z1);
  const hx = 0.5 * (x1 - x0);
  const hz = 0.5 * (z1 - z0);
  const aX = makeArch(hx, Math.max(0.2, archX.apex - archX.spring));
  const aZ = makeArch(hz, Math.max(0.2, archZ.apex - archZ.spring));
  const hd = Math.hypot(hx, hz);
  const aD = makeArch(hd, Math.max(0.2, yApex - ySpring), 1.0);
  const inside = new V3(xc, ySpring - 3, zc);

  const edgeX = (z) => (s) => new V3(x0 + (x1 - x0) * s, archX.spring + aX.yAt((s - 0.5) * 2 * hx), z);
  const edgeZ = (x) => (s) => new V3(x, archZ.spring + aZ.yAt((s - 0.5) * 2 * hz), z0 + (z1 - z0) * s);
  const rib = (cx, cz) => (f) => new V3(cx + (xc - cx) * f, ySpring + aD.yAt(hd * (1 - f)), cz + (zc - cz) * f);

  const opts = { nS, nV };
  if (only === 'low') {
    P.add('web', webCell(edgeX(z0), rib(x0, z0), rib(x1, z0), inside, { ...opts, part: 1 }), null, 'keep');
    P.add('web', webCell(edgeX(z1), rib(x0, z1), rib(x1, z1), inside, { ...opts, part: 1 }), null, 'keep');
    P.add('web', webCell(edgeZ(x0), rib(x0, z0), rib(x0, z1), inside, opts), null, 'keep');
  } else {
    P.add('web', webCell(edgeX(z0), rib(x0, z0), rib(x1, z0), inside, opts), null, 'keep');
    P.add('web', webCell(edgeX(z1), rib(x0, z1), rib(x1, z1), inside, opts), null, 'keep');
    P.add('web', webCell(edgeZ(x0), rib(x0, z0), rib(x0, z1), inside, opts), null, 'keep');
    P.add('web', webCell(edgeZ(x1), rib(x1, z0), rib(x1, z1), inside, opts), null, 'keep');
  }

  const steps = 14;
  if (ribs.diag) {
    const prof = ribProfile(ribs.diag.w, ribs.diag.d);
    const centre = new V3(xc, ySpring, zc);
    const corners = only === 'low' ? [[x0, z0], [x0, z1]] : [[x0, z0], [x0, z1], [x1, z0], [x1, z1]];
    for (const [cx, cz] of corners) {
      const u = new V3(xc - cx, 0, zc - cz).normalize();
      P.add('rib', sweep(halfArchNodes(aD, centre, u, { steps, side: -1 }), prof));
    }
  }
  const xRib = (z, spec) => {
    if (!spec) return;
    const origin = new V3(xc, archX.spring, z);
    const jamb = Math.max(0, archX.spring - ySpring);
    if (only === 'low') {
      const nodes = halfArchNodes(aX, origin, AX, { steps, side: -1, mitreApex: true });
      if (jamb > 0.02) nodes.unshift({ p: new V3(x0, ySpring, z), n: nodes[0].n, b: nodes[0].b });
      P.add('rib', sweep(nodes, ribProfile(spec.w, spec.d)));
    } else {
      P.add('rib', sweep(archNodes(aX, origin, AX, { steps, jamb }), ribProfile(spec.w, spec.d)));
    }
  };
  xRib(z0, ribs.z0);
  xRib(z1, ribs.z1);
  const zRib = (x, spec, into) => {
    if (!spec) return;
    const origin = new V3(x, archZ.spring, zc);
    const jamb = Math.max(0, archZ.spring - ySpring);
    const b = new V3(into, 0, 0);
    const prof = spec.wall ? wallRibProfile(spec.w, spec.d) : ribProfile(spec.w, spec.d);
    P.add('rib', sweep(archNodes(aZ, origin, AZ, { steps, jamb, b }), prof));
  };
  zRib(x0, ribs.x0, 1);
  if (only !== 'low') zRib(x1, ribs.x1, -1);

  if (boss > 0 && only !== 'low') {
    P.addParts(vaultBoss(boss, ribs.diag ? ribs.diag.d : 0.2), translate(xc, yApex, zc));
  }
  return { parts: P, aX, aZ, aD };
}

/** Keystone boss: a moulded stone collar around a carved, gilded rosette. Origin at the web apex. */
export function vaultBoss(radius = 0.42, ribDepth = 0.3) {
  const P = new Parts();
  const y = -ribDepth * 0.55;
  // Collar traced from its inner underside outward, then up the outside face.
  const collar = new ProfilePath();
  collar.to(radius * 0.62, y - 0.12).to(radius * 0.74, y - 0.17)
    .arc(radius * 0.96, y - 0.11, 0.06, -90, 0, 4)
    .to(radius * 0.96 + 0.06, y - 0.04).to(radius * 0.96 + 0.06, 0.05);
  P.add('rib', lathe(collar, 20), null, 'keep');
  P.add('boss', rosette(radius * 0.7, 0.2, 8), translate(0, y - 0.08, 0), 'keep');
  return P;
}
