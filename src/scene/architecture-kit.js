/**
 * Architecture geometry kit: the low-level builders the cathedral shell is assembled from.
 *
 *   - Two-centred pointed arches (`makeArch`) and frames along them (`archNodes`)
 *   - Moulding profiles (`ProfilePath`, `prepProfile`) swept along paths (`sweep`) or
 *     revolved (`lathe`), with hard creases kept where the profile turns sharply
 *   - Rib-vault web cells (`webCell`)
 *   - Bar tracery (`buildTracery`) and band-mapped lancet glass
 *   - World-meter UV box projection (`boxProject`) and a per-material merger (`GeoBatch`)
 *
 * Conventions:
 *   - Profiles are 2D polylines. Their outward normal is the right-hand side of the direction
 *     of travel, (dy, -dx); trace a solid with the stone on the left.
 *   - `sweep` places profile x along the node's `b` vector and profile y along its `n` vector.
 *   - `lathe` profiles are (radius, height), traced bottom to top for an outward-facing surface.
 */

import * as THREE from 'three';
import { STONE_TILE_METERS, WOOD_TILE_METERS } from './cathedral-layout.js';

const V3 = THREE.Vector3;
const UP = new V3(0, 1, 0);

// Pointed arches flatter than this rise / half-span ratio are drawn as a true two-centred arch
// of this ratio scaled vertically, so every arch stays pointed at the slider extremes.
export const ARCH_MIN_RATIO = 1.12;

// ---------------------------------------------------------------------------
// Two-centred pointed arch
// ---------------------------------------------------------------------------

class Arch {
  constructor(s, cx, R, k) {
    this.s = s;       // half span
    this.cx = cx;     // the left arc's centre sits at x = +cx on the springing line
    this.R = R;       // arc radius
    this.k = k;       // vertical scale (1 for a true circular arch)
    this.phiMax = Math.acos(Math.min(1, Math.max(-1, cx / R)));
    this.rise = k * Math.sqrt(Math.max(0, R * R - cx * cx));
  }

  /** Point on the left half at f in [0, 1] (0 = springing, 1 = apex) with tangent and outward normal. */
  left(f) {
    const phi = f * this.phiMax;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const k = this.k;
    const tl = Math.hypot(s, k * c) || 1;
    return {
      x: this.cx - this.R * c,
      y: k * this.R * s,
      tx: s / tl,
      ty: (k * c) / tl,
      nx: (-k * c) / tl,
      ny: s / tl,
    };
  }

  /** Height above the springing line at horizontal offset x from the centre. */
  yAt(x) {
    const ax = Math.min(Math.abs(x), this.s);
    const d = ax + this.cx;
    return this.k * Math.sqrt(Math.max(0, this.R * this.R - d * d));
  }

  /** Concentric arch offset outward by d (negative = inward). */
  offset(d) {
    return new Arch(this.s + d, this.cx, this.R + d, this.k);
  }

  /** 2D outline points from the right springing over the apex to the left springing. */
  outline(steps = 12, x0 = 0, y0 = 0) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const p = this.left(i / steps);
      pts.push([x0 - p.x, y0 + p.y]);
    }
    for (let i = steps - 1; i >= 0; i--) {
      const p = this.left(i / steps);
      pts.push([x0 + p.x, y0 + p.y]);
    }
    return pts;
  }
}

/**
 * Two-centred pointed arch with the given half span and rise. Both arc centres lie on the
 * springing line, so the arch leaves its supports vertically.
 */
export function makeArch(halfSpan, rise, minRatio = ARCH_MIN_RATIO) {
  const s = Math.max(0.02, halfSpan);
  const h = Math.max(0.02, rise);
  let hTrue = h;
  let k = 1;
  if (h < s * minRatio) {
    hTrue = s * minRatio;
    k = h / hTrue;
  }
  const cx = (hTrue * hTrue - s * s) / (2 * s);
  return new Arch(s, cx, cx + s, k);
}

/**
 * Sweep nodes along an arch standing in the vertical plane through `origin` (the centre of the
 * springing line) along horizontal unit vector `u`. Runs left jamb -> apex -> right jamb.
 * Node normals point away from the opening; the apex is a mitred hard corner.
 */
export function archNodes(arch, origin, u, { steps = 14, jamb = 0, b = null } = {}) {
  const bv = b || new V3().crossVectors(u, UP).normalize();
  const nodes = [];
  const mk = (x, y, nx, ny, my) => {
    const n = new V3().addScaledVector(u, nx).addScaledVector(UP, ny);
    const node = {
      p: new V3().copy(origin).addScaledVector(u, x).addScaledVector(UP, y),
      n,
      b: bv,
    };
    if (my !== undefined) node.m = new V3(0, my, 0);
    return node;
  };
  if (jamb > 0) nodes.push(mk(-arch.s, -jamb, -1, 0));
  for (let i = 0; i <= steps; i++) {
    const q = arch.left(i / steps);
    nodes.push(mk(q.x, q.y, q.nx, q.ny, i === steps ? 1 / Math.max(0.2, q.ny) : undefined));
  }
  for (let i = steps; i >= 0; i--) {
    const q = arch.left(i / steps);
    nodes.push(mk(-q.x, q.y, -q.nx, q.ny, i === steps ? 1 / Math.max(0.2, q.ny) : undefined));
  }
  if (jamb > 0) nodes.push(mk(arch.s, -jamb, 1, 0));
  return nodes;
}

/** Sweep nodes for one half of an arch only (springing -> apex), used by ribs that meet at a boss. */
export function halfArchNodes(arch, origin, u, { steps = 14, b = null, side = -1, mitreApex = false } = {}) {
  const bv = b || new V3().crossVectors(u, UP).normalize();
  const nodes = [];
  for (let i = 0; i <= steps; i++) {
    const q = arch.left(i / steps);
    const node = {
      p: new V3().copy(origin).addScaledVector(u, -side * q.x).addScaledVector(UP, q.y),
      n: new V3().addScaledVector(u, -side * q.nx).addScaledVector(UP, q.ny),
      b: bv,
    };
    // Mitre the last ring into the vertical plane through the apex so two halves meet cleanly.
    if (mitreApex && i === steps) node.m = new V3(0, 1 / Math.max(0.2, q.ny), 0);
    nodes.push(node);
  }
  return nodes;
}

/**
 * Sweep nodes along a polyline with mitred corners. `normals[i]` is the outward normal of
 * segment i (from points[i] to points[i + 1]). Corners sharper than `crease` get split normals.
 */
export function polylineNodes(points, normals, b, { closed = false, creaseDeg = 25 } = {}) {
  const nodes = [];
  const n = points.length;
  const cosCrease = Math.cos((creaseDeg * Math.PI) / 180);
  const segCount = closed ? n : n - 1;
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? normals[i - 1] : closed ? normals[segCount - 1] : null;
    const next = i < segCount ? normals[i] : closed ? normals[0] : null;
    if (prev && next) {
      const d = prev.dot(next);
      const m = new V3().addVectors(prev, next).multiplyScalar(1 / Math.max(0.15, 1 + d));
      if (d < cosCrease) {
        nodes.push({ p: points[i], n: prev, m, b });
        nodes.push({ p: points[i], n: next, m, b });
      } else {
        nodes.push({ p: points[i], n: m.clone().normalize(), m, b });
      }
    } else {
      const nn = prev || next;
      nodes.push({ p: points[i], n: nn, b });
    }
  }
  if (closed) {
    nodes.push({ ...nodes[0] });
  }
  return nodes;
}

// ---------------------------------------------------------------------------
// Profiles
// ---------------------------------------------------------------------------

/** Small polyline builder for moulding profiles (angles in degrees, counter-clockwise from +x). */
export class ProfilePath {
  constructor() {
    this.pts = [];
  }

  to(x, y) {
    const last = this.pts[this.pts.length - 1];
    if (!last || Math.hypot(last[0] - x, last[1] - y) > 1e-6) this.pts.push([x, y]);
    return this;
  }

  arc(cx, cy, r, a0, a1, n = 5) {
    for (let i = 0; i <= n; i++) {
      const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
      this.to(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    return this;
  }
}

/**
 * Turns a polyline into sweepable vertices with 2D normals. Points where the profile turns by
 * more than `creaseDeg` are duplicated so the arris stays sharp.
 */
export function prepProfile(points, { closed = false, creaseDeg = 32 } = {}) {
  const pts = [];
  for (const p of points) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(last[0] - p[0], last[1] - p[1]) > 1e-6) pts.push(p);
  }
  if (closed && pts.length > 2) {
    const a = pts[0];
    const z = pts[pts.length - 1];
    if (Math.hypot(a[0] - z[0], a[1] - z[1]) < 1e-6) pts.pop();
  }
  const n = pts.length;
  const segCount = closed ? n : n - 1;
  const segN = [];
  for (let k = 0; k < segCount; k++) {
    const a = pts[k];
    const b = pts[(k + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    segN.push([dy / l, -dx / l]);
  }
  const cosCrease = Math.cos((creaseDeg * Math.PI) / 180);
  const x = [];
  const y = [];
  const nx = [];
  const ny = [];
  const d = [];
  const vIn = new Array(n);
  const vOut = new Array(n);
  let dist = 0;
  for (let k = 0; k < n; k++) {
    if (k > 0) dist += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    const prev = k > 0 ? segN[k - 1] : closed ? segN[segCount - 1] : null;
    const next = k < segCount ? segN[k] : closed ? segN[0] : null;
    const push = (nn) => {
      x.push(pts[k][0]);
      y.push(pts[k][1]);
      nx.push(nn[0]);
      ny.push(nn[1]);
      d.push(dist);
      return x.length - 1;
    };
    if (prev && next) {
      const dot = prev[0] * next[0] + prev[1] * next[1];
      if (dot < cosCrease) {
        vIn[k] = push(prev);
        vOut[k] = push(next);
      } else {
        const ax = prev[0] + next[0];
        const ay = prev[1] + next[1];
        const l = Math.hypot(ax, ay) || 1;
        vIn[k] = vOut[k] = push([ax / l, ay / l]);
      }
    } else {
      vIn[k] = vOut[k] = push(prev || next);
    }
  }
  const segs = [];
  for (let k = 0; k < segCount; k++) segs.push([vOut[k], vIn[(k + 1) % n]]);
  return { x, y, nx, ny, d, segs, pts, closed };
}

const asProfile = (p) => (Array.isArray(p) ? prepProfile(p) : p instanceof ProfilePath ? prepProfile(p.pts) : p);

// ---------------------------------------------------------------------------
// Sweep & lathe
// ---------------------------------------------------------------------------

/**
 * Sweeps a profile along nodes `{ p, n, b, m? }`. Vertex = p + b * px + (m || n) * py, so `m`
 * can carry a mitre vector at corners. Two consecutive nodes at the same point form a crease.
 */
export function sweep(nodes, profileIn, { capStart = false, capEnd = false } = {}) {
  const prof = asProfile(profileIn);
  const nv = prof.x.length;
  const nn = nodes.length;
  const pos = new Float32Array(nn * nv * 3);
  const nor = new Float32Array(nn * nv * 3);
  const uv = new Float32Array(nn * nv * 2);
  let pathLen = 0;
  for (let i = 0; i < nn; i++) {
    const node = nodes[i];
    if (i > 0) pathLen += node.p.distanceTo(nodes[i - 1].p);
    const m = node.m || node.n;
    const { p, n, b } = node;
    for (let j = 0; j < nv; j++) {
      const o = (i * nv + j) * 3;
      const px = prof.x[j];
      const py = prof.y[j];
      pos[o] = p.x + b.x * px + m.x * py;
      pos[o + 1] = p.y + b.y * px + m.y * py;
      pos[o + 2] = p.z + b.z * px + m.z * py;
      const ax = b.x * prof.nx[j] + n.x * prof.ny[j];
      const ay = b.y * prof.nx[j] + n.y * prof.ny[j];
      const az = b.z * prof.nx[j] + n.z * prof.ny[j];
      const l = Math.hypot(ax, ay, az) || 1;
      nor[o] = ax / l;
      nor[o + 1] = ay / l;
      nor[o + 2] = az / l;
      const q = (i * nv + j) * 2;
      uv[q] = prof.d[j] / STONE_TILE_METERS;
      uv[q + 1] = pathLen / STONE_TILE_METERS;
    }
  }

  // Handedness of the (b, n, travel) frame decides the triangle winding.
  let flip = false;
  for (let i = 0; i < nn - 1; i++) {
    const t = new V3().subVectors(nodes[i + 1].p, nodes[i].p);
    if (t.lengthSq() > 1e-10) {
      flip = new V3().crossVectors(nodes[i].b, nodes[i].n).dot(t) < 0;
      break;
    }
  }

  const idx = [];
  for (let i = 0; i < nn - 1; i++) {
    if (nodes[i].p.distanceToSquared(nodes[i + 1].p) < 1e-12) continue;
    const r0 = i * nv;
    const r1 = (i + 1) * nv;
    for (const [a, b] of prof.segs) {
      if (flip) {
        idx.push(r0 + a, r1 + a, r0 + b, r0 + b, r1 + a, r1 + b);
      } else {
        idx.push(r0 + a, r0 + b, r1 + a, r0 + b, r1 + b, r1 + a);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.userData.keepUV = true;

  if ((capStart || capEnd) && prof.closed) {
    const parts = [geo];
    const contour = prof.pts.map((p) => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    const cap = (node, towardStart) => {
      const m = node.m || node.n;
      const cp = [];
      for (const p of prof.pts) {
        cp.push(
          node.p.x + node.b.x * p[0] + m.x * p[1],
          node.p.y + node.b.y * p[0] + m.y * p[1],
          node.p.z + node.b.z * p[0] + m.z * p[1]
        );
      }
      const t = new V3().crossVectors(node.b, node.n);
      if (flip) t.negate();
      if (towardStart) t.negate();
      const cn = [];
      for (let i = 0; i < prof.pts.length; i++) cn.push(t.x, t.y, t.z);
      const ci = [];
      // Profile is counter-clockwise in (b, n); its natural face normal is b x n.
      const natural = new V3().crossVectors(node.b, node.n).dot(t) > 0;
      for (const tri of tris) {
        if (natural) ci.push(tri[0], tri[1], tri[2]);
        else ci.push(tri[0], tri[2], tri[1]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(prof.pts.length * 2), 2));
      g.setIndex(ci);
      return g;
    };
    if (capStart) parts.push(cap(nodes[0], true));
    if (capEnd) parts.push(cap(nodes[nn - 1], false));
    const merged = mergeGeos(parts);
    merged.userData.keepUV = true;
    return merged;
  }
  return geo;
}

/** Straight sweep of a profile from p0 to p1 with profile x along b and y along n. */
export function sweepLine(p0, p1, n, b, profile, caps = false) {
  return sweep(
    [{ p: p0, n, b }, { p: p1, n, b }],
    profile,
    { capStart: caps, capEnd: caps }
  );
}

/**
 * Revolves a (radius, height) profile about the Y axis. `faceted` builds a polygonal prism
 * with flat sides (radius is then the apothem when `apothem` is set).
 */
export function lathe(profileIn, segs = 16, { faceted = false, apothem = true, phi0 = 0, phiLen = Math.PI * 2 } = {}) {
  const prof = asProfile(profileIn);
  const nv = prof.x.length;
  const rings = [];
  if (faceted) {
    const scale = apothem ? 1 / Math.cos(phiLen / segs / 2) : 1;
    for (let k = 0; k < segs; k++) {
      const a0 = phi0 + (phiLen * k) / segs;
      const a1 = phi0 + (phiLen * (k + 1)) / segs;
      const am = 0.5 * (a0 + a1);
      rings.push({ a: a0, an: am, scale, link: true });
      rings.push({ a: a1, an: am, scale, link: false });
    }
  } else {
    for (let k = 0; k <= segs; k++) {
      const a = phi0 + (phiLen * k) / segs;
      rings.push({ a, an: a, scale: 1, link: k < segs });
    }
  }
  let rRef = 0;
  for (let j = 0; j < nv; j++) rRef = Math.max(rRef, prof.x[j]);
  const nr = rings.length;
  const pos = new Float32Array(nr * nv * 3);
  const nor = new Float32Array(nr * nv * 3);
  const uv = new Float32Array(nr * nv * 2);
  const idx = [];
  for (let i = 0; i < nr; i++) {
    const { a, an, scale } = rings[i];
    const c = Math.cos(a);
    const s = Math.sin(a);
    const cn = Math.cos(an);
    const sn = Math.sin(an);
    for (let j = 0; j < nv; j++) {
      const o = (i * nv + j) * 3;
      const r = prof.x[j] * scale;
      pos[o] = r * c;
      pos[o + 1] = prof.y[j];
      pos[o + 2] = r * s;
      nor[o] = prof.nx[j] * cn;
      nor[o + 1] = prof.ny[j];
      nor[o + 2] = prof.nx[j] * sn;
      const q = (i * nv + j) * 2;
      uv[q] = (a * rRef) / STONE_TILE_METERS;
      uv[q + 1] = prof.d[j] / STONE_TILE_METERS;
    }
    if (rings[i].link) {
      const r0 = i * nv;
      const r1 = (i + 1) * nv;
      for (const [p, q] of prof.segs) {
        if (prof.x[p] < 1e-6 && prof.x[q] < 1e-6) continue;
        idx.push(r0 + p, r0 + q, r1 + p, r0 + q, r1 + q, r1 + p);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.userData.keepUV = true;
  return geo;
}

// ---------------------------------------------------------------------------
// Flat faces, boxes
// ---------------------------------------------------------------------------

/** Flat polygon in the XY plane facing +Z, with optional holes. Points are [x, y] pairs. */
export function faceGeo(outer, holes = []) {
  const shape = new THREE.Shape(outer.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
  return new THREE.ShapeGeometry(shape);
}

export function rectPts(x0, y0, x1, y1) {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

/** Axis-aligned box given by its min and max corners. */
export function boxGeo(x0, y0, z0, x1, y1, z1) {
  const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  g.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  return g;
}

/**
 * Timber board: a box whose UVs are in meters / WOOD_TILE_METERS with V running along the
 * grain axis ('x', 'y' or 'z').
 */
export function woodBox(w, h, d, grain = 'x') {
  const g = new THREE.BoxGeometry(w, h, d);
  setWoodUV(g, grain);
  return g;
}

/** Rewrites UVs of any geometry as a wood box projection with the grain along `grain`. */
export function setWoodUV(geo, grain = 'x', offset = 0) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  const uv = geo.attributes.uv;
  const t = WOOD_TILE_METERS;
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const an = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const g = grain === 'x' ? 0 : grain === 'y' ? 1 : 2;
    // Across-grain axis: the remaining axis that is not the face normal.
    let across = (g + 1) % 3;
    const other = (g + 2) % 3;
    if (an[across] > an[other]) across = other;
    uv.setXY(i, p[across] / t + offset, p[g] / t + offset * 0.37);
  }
  uv.needsUpdate = true;
  return geo;
}

// ---------------------------------------------------------------------------
// UV box projection & merging
// ---------------------------------------------------------------------------

/**
 * Box-projects UVs in meters / tile from positions, choosing the projection axis per triangle
 * (from its geometric normal) and splitting vertices shared by differently projected triangles.
 * Vertical faces get V = height, so masonry courses stay horizontal.
 */
export function boxProject(pos, nor, idx, tile = STONE_TILE_METERS) {
  const nV = pos.length / 3;
  const map = new Int32Array(nV * 3).fill(-1);
  let oPos = new Float32Array(nV * 3 * 2);
  let oNor = new Float32Array(nV * 3 * 2);
  let oUv = new Float32Array(nV * 2 * 2);
  const oIdx = new Uint32Array(idx.length);
  let count = 0;
  const inv = 1 / tile;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3;
    const b = idx[t + 1] * 3;
    const c = idx[t + 2] * 3;
    const e1x = pos[b] - pos[a];
    const e1y = pos[b + 1] - pos[a + 1];
    const e1z = pos[b + 2] - pos[a + 2];
    const e2x = pos[c] - pos[a];
    const e2y = pos[c + 1] - pos[a + 1];
    const e2z = pos[c + 2] - pos[a + 2];
    const nx = Math.abs(e1y * e2z - e1z * e2y);
    const ny = Math.abs(e1z * e2x - e1x * e2z);
    const nz = Math.abs(e1x * e2y - e1y * e2x);
    const axis = ny > nx * 1.0001 && ny > nz * 1.0001 ? 1 : nx > nz ? 0 : 2;
    for (let k = 0; k < 3; k++) {
      const v = idx[t + k];
      const key = v * 3 + axis;
      let o = map[key];
      if (o < 0) {
        o = count++;
        map[key] = o;
        if (o * 3 + 3 > oPos.length) {
          const grow = (arr) => {
            const n = new Float32Array(arr.length * 2);
            n.set(arr);
            return n;
          };
          oPos = grow(oPos);
          oNor = grow(oNor);
          oUv = grow(oUv);
        }
        const s = v * 3;
        const x = pos[s];
        const y = pos[s + 1];
        const z = pos[s + 2];
        oPos[o * 3] = x;
        oPos[o * 3 + 1] = y;
        oPos[o * 3 + 2] = z;
        oNor[o * 3] = nor[s];
        oNor[o * 3 + 1] = nor[s + 1];
        oNor[o * 3 + 2] = nor[s + 2];
        if (axis === 0) {
          oUv[o * 2] = z * inv;
          oUv[o * 2 + 1] = y * inv;
        } else if (axis === 1) {
          oUv[o * 2] = x * inv;
          oUv[o * 2 + 1] = z * inv;
        } else {
          oUv[o * 2] = x * inv;
          oUv[o * 2 + 1] = y * inv;
        }
      }
      oIdx[t + k] = o;
    }
  }
  return {
    pos: oPos.subarray(0, count * 3),
    nor: oNor.subarray(0, count * 3),
    uv: oUv.subarray(0, count * 2),
    idx: oIdx,
  };
}

function extractArrays(geo, matrix) {
  const pa = geo.attributes.position;
  const count = pa.count;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const na = geo.attributes.normal;
  let pos = new Float32Array(count * 3);
  let nor = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = pa.getX(i);
    pos[i * 3 + 1] = pa.getY(i);
    pos[i * 3 + 2] = pa.getZ(i);
    nor[i * 3] = na.getX(i);
    nor[i * 3 + 1] = na.getY(i);
    nor[i * 3 + 2] = na.getZ(i);
  }
  let idx;
  if (geo.index) {
    idx = Uint32Array.from(geo.index.array);
  } else {
    idx = new Uint32Array(count);
    for (let i = 0; i < count; i++) idx[i] = i;
  }
  let uv = null;
  if (geo.attributes.uv) {
    const ua = geo.attributes.uv;
    uv = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      uv[i * 2] = ua.getX(i);
      uv[i * 2 + 1] = ua.getY(i);
    }
  }
  if (matrix) {
    const e = matrix.elements;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix).elements;
    for (let i = 0; i < count; i++) {
      const o = i * 3;
      const x = pos[o];
      const y = pos[o + 1];
      const z = pos[o + 2];
      pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const a = nor[o];
      const b = nor[o + 1];
      const c = nor[o + 2];
      const nx = nm[0] * a + nm[3] * b + nm[6] * c;
      const ny = nm[1] * a + nm[4] * b + nm[7] * c;
      const nz = nm[2] * a + nm[5] * b + nm[8] * c;
      const l = Math.hypot(nx, ny, nz) || 1;
      nor[o] = nx / l;
      nor[o + 1] = ny / l;
      nor[o + 2] = nz / l;
    }
    if (matrix.determinant() < 0) {
      for (let t = 0; t < idx.length; t += 3) {
        const tmp = idx[t + 1];
        idx[t + 1] = idx[t + 2];
        idx[t + 2] = tmp;
      }
    }
  }
  return { pos, nor, uv, idx };
}

function chunksToGeometry(chunks) {
  let nV = 0;
  let nI = 0;
  for (const c of chunks) {
    nV += c.pos.length / 3;
    nI += c.idx.length;
  }
  const pos = new Float32Array(nV * 3);
  const nor = new Float32Array(nV * 3);
  const uv = new Float32Array(nV * 2);
  const idx = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
  let vo = 0;
  let io = 0;
  for (const c of chunks) {
    pos.set(c.pos, vo * 3);
    nor.set(c.nor, vo * 3);
    if (c.uv) uv.set(c.uv, vo * 2);
    for (let i = 0; i < c.idx.length; i++) idx[io + i] = c.idx[i] + vo;
    vo += c.pos.length / 3;
    io += c.idx.length;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** Merges geometries (position / normal / uv) into one, keeping existing UVs. */
export function mergeGeos(geos) {
  return chunksToGeometry(geos.map((g) => extractArrays(g, null)));
}

/** Returns a copy of `geo` with world-meter box-projected UVs (in the geometry's own space). */
export function withBoxUV(geo, matrix = null, tile = STONE_TILE_METERS) {
  const a = extractArrays(geo, matrix);
  return chunksToGeometry([boxProject(a.pos, a.nor, a.idx, tile)]);
}

/**
 * Collects geometry per key and merges each key into a single mesh geometry.
 * `uv`: 'box' box-projects in the final space; 'keep' uses the geometry's own UVs. By default
 * swept / lathed members keep their UVs (member axis on V) and everything else is box-projected.
 */
export class GeoBatch {
  constructor() {
    this.buckets = new Map();
  }

  add(key, geo, matrix = null, uv = null, tile = STONE_TILE_METERS) {
    if (!geo || !geo.attributes.position || geo.attributes.position.count === 0) return;
    // Swept and lathed members carry metric UVs with their axis on V (`userData.keepUV`).
    const mode = uv || (geo.userData.keepUV && geo.attributes.uv ? 'keep' : 'box');
    let chunk = extractArrays(geo, matrix);
    if (mode === 'box') chunk = boxProject(chunk.pos, chunk.nor, chunk.idx, tile);
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = [];
      this.buckets.set(key, bucket);
    }
    bucket.push(chunk);
  }

  keys() {
    return [...this.buckets.keys()];
  }

  geometry(key) {
    const bucket = this.buckets.get(key);
    return bucket ? chunksToGeometry(bucket) : null;
  }

  triangleCount() {
    let n = 0;
    for (const b of this.buckets.values()) for (const c of b) n += c.idx.length / 3;
    return n;
  }
}

/** A list of `{ role, geo, m, uv }` parts in a local frame, placed into a batch later. */
export class Parts {
  constructor() {
    this.list = [];
  }

  add(role, geo, m = null, uv = null) {
    if (geo) this.list.push({ role, geo, m, uv });
    return this;
  }

  /** Adds every part of `other`, pre-multiplied by `m`. */
  addParts(other, m = null) {
    for (const p of other.list) {
      const pm = m ? (p.m ? new THREE.Matrix4().multiplyMatrices(m, p.m) : m) : p.m;
      this.list.push({ role: p.role, geo: p.geo, m: pm, uv: p.uv });
    }
    return this;
  }

  /** Places all parts into `batch` under keys given by `keyOf(role)` (return null to skip). */
  place(batch, matrix, keyOf) {
    const tmp = new THREE.Matrix4();
    for (const p of this.list) {
      const key = keyOf(p.role);
      if (!key) continue;
      const m = p.m ? tmp.multiplyMatrices(matrix, p.m).clone() : matrix;
      batch.add(key, p.geo, m, p.uv);
    }
  }
}

// ---------------------------------------------------------------------------
// Rib-vault web cell
// ---------------------------------------------------------------------------

/**
 * One cell of a rib vault: a ruled surface between a boundary arch and the two ribs that run
 * from its ends to the keystone.
 *   edge(s):  point on the boundary arch above plan fraction s in [0, 1]
 *   ribA(f):  point on the rib from the s = 0 corner (f = 0) to the keystone (f = 1)
 *   ribB(f):  same for the s = 1 corner
 * Courses (constant V) run along the ruled lines, parallel to the cell's ridge.
 */
export function webCell(edge, ribA, ribB, inside, { nS = 9, nV = 5, tile = STONE_TILE_METERS, part = 0 } = {}) {
  const rows = 2 * nS + 1;
  const cols = nV + 1;
  const pos = new Float32Array(rows * cols * 3);
  const uv = new Float32Array(rows * cols * 2);
  let edgeLen = 0;
  let prevE = null;
  const e = new V3();
  const r = new V3();
  for (let i = 0; i < rows; i++) {
    // Denser sampling near the springings, where the arches are steepest.
    const half = i <= nS ? i / nS : (rows - 1 - i) / nS;
    const sHalf = 0.5 * (1 - Math.cos((half * Math.PI) / 2));
    const s = i <= nS ? sHalf : 1 - sHalf;
    e.copy(edge(s));
    r.copy(i <= nS ? ribA(Math.min(1, 2 * sHalf)) : ribB(Math.min(1, 2 * sHalf)));
    if (prevE) edgeLen += e.distanceTo(prevE);
    prevE = prevE ? prevE.copy(e) : e.clone();
    const span = e.distanceTo(r);
    for (let j = 0; j < cols; j++) {
      const t = j / nV;
      const o = (i * cols + j) * 3;
      pos[o] = e.x + (r.x - e.x) * t;
      pos[o + 1] = e.y + (r.y - e.y) * t;
      pos[o + 2] = e.z + (r.z - e.z) * t;
      const q = (i * cols + j) * 2;
      uv[q] = (span * t) / tile;
      uv[q + 1] = edgeLen / tile;
    }
  }
  const idx = [];
  // part: 0 = whole cell, 1 = the half next to ribA, 2 = the half next to ribB.
  for (let i = 0; i < rows - 1; i++) {
    if ((part === 1 && i >= nS) || (part === 2 && i < nS)) continue;
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  // Orient the surface toward the room.
  const mid = (nS * cols + Math.floor(cols / 2)) * 3;
  const nrm = geo.attributes.normal;
  const mi = nS * cols + Math.floor(cols / 2);
  const toInside = new V3(inside.x - pos[mid], inside.y - pos[mid + 1], inside.z - pos[mid + 2]);
  if (toInside.x * nrm.getX(mi) + toInside.y * nrm.getY(mi) + toInside.z * nrm.getZ(mi) < 0) {
    const ia = geo.index.array;
    for (let t = 0; t < ia.length; t += 3) {
      const tmp = ia[t + 1];
      ia[t + 1] = ia[t + 2];
      ia[t + 2] = tmp;
    }
    for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i));
  }
  return geo;
}

/**
 * Vertical strip standing on the plan segment p0 -> p1 between the heights lowFn(t) and
 * highFn(t), t in [0, 1]. It closes the slot between a vault web and the wall face above an
 * arch moulding. The strip lies above the web, so it is never seen from the room; it only
 * keeps daylight from entering behind the vault. Both windings are emitted.
 */
export function sealStrip(p0, p1, lowFn, highFn, n = 24) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = p0.x + (p1.x - p0.x) * t;
    const z = p0.z + (p1.z - p0.z) * t;
    const yl = lowFn(t);
    const yh = Math.max(yl, highFn(t));
    pos.push(x, yl - 0.03, z, x, yh + 0.03, z);
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.setIndex(idx);
  // One shared normal (the two windings would cancel in computeVertexNormals).
  const d = new V3(p1.z - p0.z, 0, p0.x - p1.x).normalize();
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < nor.length; i += 3) {
    nor[i] = d.x;
    nor[i + 2] = d.z;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return geo;
}

// ---------------------------------------------------------------------------
// Tracery
// ---------------------------------------------------------------------------

/**
 * Cusped pointed-arch light contour: jambs from yBase to ySpring, then an arch of the given
 * rise ratio whose line is pulled inward into `cusps` cusps per side. Counter-clockwise.
 */
export function lightContour(cx, halfW, yBase, ySpring, { ratio = 1.732, cusps = 1, cuspDepth = 0.2, steps = 10 } = {}) {
  const arch = makeArch(halfW, halfW * ratio, 1.0);
  const pts = [[cx - halfW, yBase], [cx + halfW, yBase]];
  const depth = cuspDepth * halfW;
  // Cusps sit where neighbouring foils meet: evenly spaced along each half arc, with the
  // arch line untouched at the springing and the apex.
  const delta = 1 / (cusps + 1);
  const inset = (f) => {
    let d = 0;
    for (let j = 1; j <= cusps; j++) {
      d += Math.pow(Math.max(0, 1 - Math.abs(f - j * delta) / delta), 1.8);
    }
    return depth * d;
  };
  const half = [];
  const count = Math.max(2, Math.round(steps / (cusps + 1))) * (cusps + 1);
  for (let i = 0; i <= count; i++) {
    const f = i / count;
    const q = arch.left(f);
    const d = inset(f);
    half.push([q.x - q.nx * d, q.y - q.ny * d]);
  }
  // Right side: springing -> apex, then the left side back down.
  for (let i = 0; i < half.length; i++) pts.push([cx - half[i][0], ySpring + half[i][1]]);
  for (let i = half.length - 2; i >= 0; i--) pts.push([cx + half[i][0], ySpring + half[i][1]]);
  return pts;
}

/** Foiled circle contour (quatrefoil, sexfoil...) about (cx, cy). Counter-clockwise. */
export function foilContour(cx, cy, r, foils = 4, { cuspDepth = 0.3, steps = 7, rot = Math.PI / 2 } = {}) {
  const pts = [];
  const n = foils * steps * 2;
  for (let i = 0; i < n; i++) {
    const u = i / (steps * 2);
    const frac = u - Math.floor(u);
    const lobe = Math.sin(Math.PI * frac);
    const rr = r * (1 - cuspDepth * Math.pow(1 - lobe, 1.4));
    // Cusps at frac = 0; rotate so a foil (frac = 0.5) points up.
    const a = rot + ((u - 0.5) / foils) * Math.PI * 2;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return pts;
}

// The lancet glass textures are painted as a complete 1:2 portrait window (a master arch
// with two lights and an oculus, stone tracery included). These constants describe that
// painting so glass can be mapped without stretching it:
export const GLASS_ARCH_RATIO = 1.05;   // rise / half span of the painted master arch
const GLASS_BODY_V0 = 0.04;             // V range of the lights' straight bodies, which can
const GLASS_BODY_V1 = 0.58;             //   repeat (mirrored) down a tall window
const GLASS_PATCH = [0.339, 0.7415, 0.322, 0.161]; // [u0, v0, du, dv]: the painted oculus, inside its stone ring

/**
 * Lays out the stone frame of a window inside a pointed opening.
 * Returns `{ lights: [{ cx, halfW, yBase, ySpring, ratio }], oculi: [{ cx, cy, r, foils }] }`
 * in the opening's own coordinates (x centred, y from the sill).
 *   levels = 0: one opening; 1: two sub-windows under an oculus.
 * Each light is glazed with a whole painted window, so sub-arches use GLASS_ARCH_RATIO.
 */
export function layoutTracery(halfW, jambH, arch, { levels = 1, bar = 0.2, frame = 0.1 } = {}) {
  const lights = [];
  const oculi = [];
  const unit = (cx, hw, enclosing, level, edge) => {
    // `enclosing` is the arch line this unit's glass must stay inside (already inset).
    if (level === 0) {
      lights.push({ cx, halfW: hw, yBase: 0, ySpring: jambH, ratio: enclosing.rise / enclosing.s });
      return;
    }
    const subHw = (hw - bar * 0.5) * 0.5;
    const off = subHw + bar * 0.5;
    const subRatio = Math.min(GLASS_ARCH_RATIO, Math.max(0.6, (enclosing.rise / enclosing.s) * 1.3));
    const subArch = makeArch(subHw, subHw * subRatio, 1.0);
    unit(cx - off, subHw, subArch, level - 1, bar * 0.8);
    unit(cx + off, subHw, subArch, level - 1, bar * 0.8);
    // Oculus tangent to the enclosing arch and to both sub-arches (bisection on its height).
    const distEnclosing = (y) => enclosing.R - Math.hypot(enclosing.cx, y / enclosing.k);
    const distSub = (y) => Math.hypot(off + subArch.cx, y / subArch.k) - subArch.R;
    let lo = 0.2 * subHw;
    let hi = enclosing.rise;
    for (let it = 0; it < 30; it++) {
      const mid = 0.5 * (lo + hi);
      if (distEnclosing(mid) - edge > distSub(mid) - bar) lo = mid;
      else hi = mid;
    }
    const y = 0.5 * (lo + hi);
    const r = Math.max(0.05, Math.min(distEnclosing(y) - edge, distSub(y) - bar));
    oculi.push({ cx, cy: jambH + y, r, foils: r > 0.75 ? 6 : 4 });
  };
  const inner = arch.offset(-frame);
  unit(0, halfW - frame, inner, levels, frame);
  return { lights, oculi };
}

/**
 * Glass for one pointed opening, mapped with a whole painted window: the top band (two
 * widths tall) shows the full texture at its true 1:2 proportion; below it the texture's
 * straight-light region repeats in mirrored bands, so tall windows are not stretched.
 */
export function lancetGlass(cx, halfW, yBase, ySpring, ratio = GLASS_ARCH_RATIO, { steps = 8 } = {}) {
  const w = halfW * 2;
  const arch = makeArch(halfW, halfW * ratio, 1.0);
  const yTop = ySpring + arch.rise;
  const texH = w * 2;
  const vOf = (y) => 1 - (yTop - y) / texH;
  const yBand = yTop - texH * (1 - GLASS_BODY_V0);
  const pos = [];
  const uv = [];
  const idx = [];
  const vert = (x, y, u, v) => {
    pos.push(x, y, 0);
    uv.push(u, v);
    return pos.length / 3 - 1;
  };
  const uOf = (x) => 0.5 + (x - cx) / w;

  // Head fan above the springing line.
  const c = vert(cx, ySpring, 0.5, vOf(ySpring));
  const ring = [];
  for (let i = 0; i <= steps; i++) {
    const q = arch.left(i / steps);
    ring.push([cx - q.x, ySpring + q.y]);
  }
  for (let i = steps - 1; i >= 0; i--) {
    const q = arch.left(i / steps);
    ring.push([cx + q.x, ySpring + q.y]);
  }
  const ringIdx = ring.map(([x, y]) => vert(x, y, uOf(x), vOf(y)));
  for (let i = 0; i < ringIdx.length - 1; i++) idx.push(c, ringIdx[i], ringIdx[i + 1]);

  // Body strips below the springing line.
  const strip = (y0, y1, v0, v1) => {
    if (y1 - y0 < 1e-4) return;
    const a = vert(cx - halfW, y0, 0, v0);
    const b = vert(cx + halfW, y0, 1, v0);
    const d = vert(cx + halfW, y1, 1, v1);
    const e = vert(cx - halfW, y1, 0, v1);
    idx.push(a, b, d, a, d, e);
  };
  const yA = Math.max(yBase, Math.min(ySpring, yBand));
  strip(yA, ySpring, vOf(yA), vOf(ySpring));
  if (yBand > yBase + 1e-4) {
    const span = GLASS_BODY_V1 - GLASS_BODY_V0;
    const bandH = texH * span;
    let yHi = Math.min(ySpring, yBand);
    let v = vOf(yHi);
    let rising = true; // V increases while going down (mirrored), then decreases, and so on
    while (yHi > yBase + 1e-4) {
      const room = rising ? (GLASS_BODY_V1 - v) : (v - GLASS_BODY_V0);
      const h = Math.min(yHi - yBase, Math.max(0.02, (room / span) * bandH));
      const vLo = rising ? v + (h / bandH) * span : v - (h / bandH) * span;
      strip(yHi - h, yHi, vLo, v);
      yHi -= h;
      v = vLo;
      if ((rising && v >= GLASS_BODY_V1 - 1e-4) || (!rising && v <= GLASS_BODY_V0 + 1e-4)) rising = !rising;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Round glass for an oculus, showing the painted window's own oculus. */
export function oculusGlass(cx, cy, r, segs = 20) {
  const g = new THREE.CircleGeometry(r, segs);
  const uv = g.attributes.uv;
  const [u0, v0, du, dv] = GLASS_PATCH;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * du, v0 + uv.getY(i) * dv);
  }
  g.translate(cx, cy, 0);
  return g;
}

/**
 * Builds a window's stone frame and glass in the plane z = 0 (facing +Z), for an opening of
 * half width `halfW` with jambs `jambH` tall under `arch`. The stone is only the frame,
 * the main mullion and the oculus ring; the glass textures supply the fine tracery.
 * Returns `{ stone, glass }` geometries (glass keeps its own UVs).
 */
export function buildTracery(halfW, jambH, arch, opts = {}) {
  const { levels = 1, bar = 0.2, frame = 0.1, depth = 0.16, bevel = 0.04, arcSteps = 10 } = opts;
  const { lights, oculi } = layoutTracery(halfW, jambH, arch, { levels, bar, frame });

  // Stone plate: the opening outline (slightly oversized so it beds into the jamb) minus the lights.
  const grow = 0.05;
  const outer = [[-halfW - grow, -grow], [halfW + grow, -grow]];
  for (const p of arch.offset(grow).outline(arcSteps, 0, jambH)) outer.push(p);
  const holes = [];
  for (const l of lights) {
    holes.push(lightContour(l.cx, l.halfW, l.yBase + frame * 0.5, l.ySpring, {
      ratio: l.ratio, cusps: 0, steps: Math.max(6, Math.round(arcSteps * 0.8)),
    }));
  }
  for (const o of oculi) {
    holes.push(foilContour(o.cx, o.cy, o.r, o.foils, { steps: o.r > 0.75 ? 6 : 5 }));
  }
  const shape = new THREE.Shape(outer.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
  const stone = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.9,
    bevelOffset: -bevel * 0.9,
    bevelSegments: 1,
    curveSegments: 4,
  });
  stone.translate(0, 0, -depth * 0.5 + bevel);

  const glassParts = [];
  for (const l of lights) {
    glassParts.push(lancetGlass(l.cx, l.halfW + 0.03, l.yBase, l.ySpring, l.ratio, { steps: 8 }));
  }
  for (const o of oculi) glassParts.push(oculusGlass(o.cx, o.cy, o.r + 0.03, o.r > 0.75 ? 24 : 16));
  return {
    stone,
    glass: glassParts.length ? mergeGeos(glassParts) : null,
    lights,
    oculi,
  };
}

// ---------------------------------------------------------------------------
// Small shared forms
// ---------------------------------------------------------------------------

/** Carved rosette for a vault boss: a lathe whose radius is scalloped into petals. */
export function rosette(radius, depth, petals = 8, rings = 5, segs = 48) {
  const pos = [];
  const idx = [];
  const cols = segs + 1;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const scallop = 1 - 0.16 * Math.pow(Math.abs(Math.cos((a * petals) / 2)), 1.5) * t;
      const r = radius * Math.sin((t * Math.PI) / 2) * scallop;
      const dome = depth * (Math.cos((t * Math.PI) / 2) * 0.55 + 0.45 * (1 - t) + 0.22 * t * Math.pow(Math.abs(Math.sin((a * petals) / 2)), 2));
      pos.push(r * Math.cos(a), -dome, r * Math.sin(a));
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // The carving hangs under the vault: make sure it faces down.
  const nrm = g.attributes.normal;
  if (nrm.getY(Math.floor(cols * 1.5)) > 0) {
    const ia = g.index.array;
    for (let t = 0; t < ia.length; t += 3) {
      const tmp = ia[t + 1];
      ia[t + 1] = ia[t + 2];
      ia[t + 2] = tmp;
    }
    g.computeVertexNormals();
  }
  return g;
}

/**
 * Crocket: a leaf stalk that rises against a capital bell and curls outward into a bud.
 * Local frame: origin at the foot on the bell, +Y up, +Z outward.
 */
export function crocketGeo(height = 0.3, reach = 0.16, width = 0.09) {
  const rings = 11;
  const sides = 6;
  const pos = [];
  const idx = [];
  // Centreline: integrate a heading that leans out along the bell, then winds into a volute.
  let cy = 0;
  let cz = 0;
  const stalkLen = height * 0.92;
  const curlR = reach * 0.42;
  const stalkRings = 5;
  for (let i = 0; i <= rings; i++) {
    let heading; // angle from +Y toward +Z
    let hw;
    let ht;
    if (i <= stalkRings) {
      const t = i / stalkRings;
      heading = 0.12 + 0.75 * t * t;
      hw = width * (0.3 + 0.2 * t);
      ht = width * (0.16 + 0.06 * t);
      if (i > 0) {
        const step = stalkLen / stalkRings;
        cy += Math.cos(heading) * step;
        cz += Math.sin(heading) * step;
      }
    } else {
      const t = (i - stalkRings) / (rings - stalkRings);
      heading = 0.87 + t * 4.4;
      const r = curlR * (1 - 0.55 * t);
      const step = r * (4.4 / (rings - stalkRings));
      cy += Math.cos(heading) * step;
      cz += Math.sin(heading) * step;
      const swell = Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5);
      hw = width * (0.5 + 0.22 * swell) * (1 - 0.75 * t * t);
      ht = width * (0.22 + 0.2 * swell) * (1 - 0.75 * t * t);
    }
    const ny = -Math.sin(heading);
    const nz = Math.cos(heading);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const lx = Math.cos(a) * hw;
      const lt = Math.sin(a) * ht;
      pos.push(lx, cy + ny * lt, cz + nz * lt);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      const c = a + sides;
      const d = b + sides;
      idx.push(a, c, b, b, c, d);
    }
  }
  // Close the tip.
  const tip = pos.length / 3;
  pos.push(0, cy, cz);
  for (let j = 0; j < sides; j++) idx.push(rings * sides + j, tip, rings * sides + ((j + 1) % sides));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Make sure the surface faces outward (centroid test).
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const c = new V3();
  for (let i = 0; i < p.count; i++) c.add(new V3(p.getX(i), p.getY(i), p.getZ(i)));
  c.multiplyScalar(1 / p.count);
  let outward = 0;
  for (let i = 0; i < p.count; i++) {
    outward += (p.getX(i) - c.x) * n.getX(i) + (p.getY(i) - c.y) * n.getY(i) + (p.getZ(i) - c.z) * n.getZ(i);
  }
  if (outward < 0) {
    const ia = g.index.array;
    for (let t = 0; t < ia.length; t += 3) {
      const tmp = ia[t + 1];
      ia[t + 1] = ia[t + 2];
      ia[t + 2] = tmp;
    }
    g.computeVertexNormals();
  }
  // Metric UVs so the stone texture is not smeared to a single texel.
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / STONE_TILE_METERS;
    uv[i * 2 + 1] = p.getY(i) / STONE_TILE_METERS;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Rotation about Y followed by a translation. */
export function placeY(angle, x, y, z) {
  return new THREE.Matrix4().makeRotationY(angle).setPosition(x, y, z);
}

export function translate(x, y, z) {
  return new THREE.Matrix4().makeTranslation(x, y, z);
}

/**
 * Ruled surface between two closed-order rings of [x, y] points at depths zA and zB (same
 * point count). Ring indices listed in `creases` get hard edges; the surface faces the
 * ring's interior. `open` leaves the last-to-first segment out.
 */
export function loftRings(ringA, zA, ringB, zB, { creases = [], open = false, outward = false } = {}) {
  const n = ringA.length;
  const segCount = open ? n - 1 : n;
  let cx = 0;
  let cy = 0;
  for (const p of ringA) {
    cx += p[0];
    cy += p[1];
  }
  cx /= n;
  cy /= n;
  const segN = [];
  const tmpA = new V3();
  const tmpB = new V3();
  for (let i = 0; i < segCount; i++) {
    const j = (i + 1) % n;
    tmpA.set(ringB[i][0] - ringA[i][0], ringB[i][1] - ringA[i][1], zB - zA);
    tmpB.set(ringA[j][0] - ringA[i][0], ringA[j][1] - ringA[i][1], 0);
    const nn = new V3().crossVectors(tmpA, tmpB).normalize();
    const mx = 0.5 * (ringA[i][0] + ringA[j][0]) - cx;
    const my = 0.5 * (ringA[i][1] + ringA[j][1]) - cy;
    const facesOut = nn.x * mx + nn.y * my > 0;
    if (facesOut !== outward) nn.negate();
    segN.push(nn);
  }
  const creaseSet = new Set(creases.map((c) => ((c % n) + n) % n));
  const pos = [];
  const nor = [];
  const idx = [];
  const tmp = new V3();
  for (let i = 0; i < segCount; i++) {
    const j = (i + 1) % n;
    const prev = i > 0 ? segN[i - 1] : open ? null : segN[segCount - 1];
    const next = i < segCount - 1 ? segN[i + 1] : open ? null : segN[0];
    const nI = creaseSet.has(i) || !prev ? segN[i] : tmp.addVectors(segN[i], prev).normalize().clone();
    const nJ = creaseSet.has(j) || !next ? segN[i] : tmp.addVectors(segN[i], next).normalize().clone();
    const base = pos.length / 3;
    pos.push(ringA[i][0], ringA[i][1], zA, ringB[i][0], ringB[i][1], zB, ringA[j][0], ringA[j][1], zA, ringB[j][0], ringB[j][1], zB);
    nor.push(nI.x, nI.y, nI.z, nI.x, nI.y, nI.z, nJ.x, nJ.y, nJ.z, nJ.x, nJ.y, nJ.z);
    // Winding chosen to agree with the segment normal.
    tmpA.set(ringB[i][0] - ringA[i][0], ringB[i][1] - ringA[i][1], zB - zA);
    tmpB.set(ringA[j][0] - ringA[i][0], ringA[j][1] - ringA[i][1], 0);
    const natural = new V3().crossVectors(tmpA, tmpB).dot(segN[i]) > 0;
    if (natural) idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    else idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

/** Collects instance matrices per (geometry, material key) and builds InstancedMeshes. */
export class Instancer {
  constructor() {
    this.geos = new Map();
    this.lists = new Map();
  }

  define(name, geometry) {
    this.geos.set(name, geometry);
  }

  has(name) {
    return this.geos.has(name);
  }

  add(name, matKey, matrix) {
    const key = `${name}|${matKey}`;
    let list = this.lists.get(key);
    if (!list) {
      list = [];
      this.lists.set(key, list);
    }
    list.push(matrix.clone());
  }

  build(materialOf) {
    const meshes = [];
    for (const [key, list] of this.lists) {
      const [name, matKey] = key.split('|');
      const geo = this.geos.get(name);
      const mat = materialOf(matKey);
      if (!geo || !mat || list.length === 0) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      for (let i = 0; i < list.length; i++) mesh.setMatrixAt(i, list[i]);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.name = `arch-inst:${name}:${matKey}`;
      meshes.push(mesh);
    }
    return meshes;
  }

  triangleCount() {
    let n = 0;
    for (const [key, list] of this.lists) {
      const geo = this.geos.get(key.split('|')[0]);
      if (geo) n += ((geo.index ? geo.index.count : geo.attributes.position.count) / 3) * list.length;
    }
    return n;
  }
}
