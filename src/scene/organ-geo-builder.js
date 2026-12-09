/**
 * Geometry builder for the organ casework and pipe parts.
 *
 * Accumulates many primitives (boxes, swept mouldings, lathe-turned shapes, fans) into one
 * BufferGeometry per material, so the whole case draws in a handful of calls.
 *
 * Conventions:
 *  - UVs are in meters (one texture tile per meter, wood grain along V) unless a primitive
 *    is given an explicit `uv` function.
 *  - Every vertex carries a colour multiplier, used to tint parts of one shared material
 *    (darker interior boards, gilded beads next to iron stays, and so on).
 *  - Curved primitives go through `grid()`, which splits normals wherever neighbouring
 *    faces meet at more than the crease angle: fillets stay crisp, ovolos stay round.
 */

import * as THREE from 'three';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();

function toRGB(color) {
  if (Array.isArray(color)) return color;
  const v = color ?? 1;
  return [v, v, v];
}

export class GeoBuilder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.uv = [];
    this.col = [];
    this.tan = [];
    this.idx = [];
    this.count = 0;
  }

  get triangleCount() {
    return this.idx.length / 3;
  }

  /** `t` is the surface direction of increasing U (used for anisotropic shading). */
  vertex(p, n, u, v, rgb, t = null) {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.col.push(rgb[0], rgb[1], rgb[2]);
    if (t) this.tan.push(t.x, t.y, t.z, 1); else this.tan.push(1, 0, 0, 1);
    return this.count++;
  }

  /**
   * Flat quad. Corners counter-clockwise as seen from the visible side.
   * `uvs` is [[u,v] x4] in the same order; defaults to meters along the quad edges.
   */
  quad(p0, p1, p2, p3, { color = 1, uvs = null } = {}) {
    const n = new THREE.Vector3().subVectors(p1, p0).cross(_a.subVectors(p3, p0));
    if (n.lengthSq() < 1e-14) n.subVectors(p2, p1).cross(_a.subVectors(p0, p1));
    n.normalize();
    const rgb = toRGB(color);
    let t = uvs;
    if (!t) {
      const w = p0.distanceTo(p1);
      const h = p0.distanceTo(p3);
      t = [[0, 0], [w, 0], [w, h], [0, h]];
    }
    const tg = new THREE.Vector3().subVectors(p1, p0).normalize();
    const i0 = this.vertex(p0, n, t[0][0], t[0][1], rgb, tg);
    const i1 = this.vertex(p1, n, t[1][0], t[1][1], rgb, tg);
    const i2 = this.vertex(p2, n, t[2][0], t[2][1], rgb, tg);
    const i3 = this.vertex(p3, n, t[3][0], t[3][1], rgb, tg);
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }

  /**
   * Axis-aligned box. `grain` is the axis the wood grain (texture V) runs along.
   * `faces` lists the faces to emit: lower case = min side, upper case = max side.
   */
  box(x0, x1, y0, y1, z0, z1, { grain = 'y', color = 1, faces = 'xXyYzZ' } = {}) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const uvOf = (p, nAxis) => {
      // Pick the two in-plane axes; V follows the grain axis when it lies in the face.
      const axes = ['x', 'y', 'z'].filter((a) => a !== nAxis);
      let vAxis = axes.includes(grain) ? grain : axes[1];
      if (!axes.includes(grain) && nAxis !== 'y') vAxis = 'y';
      const uAxis = axes.find((a) => a !== vAxis);
      return [p[uAxis], p[vAxis]];
    };
    const emit = (a, b, c, d, nAxis) => {
      this.quad(a, b, c, d, { color, uvs: [uvOf(a, nAxis), uvOf(b, nAxis), uvOf(c, nAxis), uvOf(d, nAxis)] });
    };
    if (faces.includes('Z')) emit(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), 'z');
    if (faces.includes('z')) emit(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), 'z');
    if (faces.includes('X')) emit(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), 'x');
    if (faces.includes('x')) emit(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), 'x');
    if (faces.includes('Y')) emit(V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0), 'y');
    if (faces.includes('y')) emit(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), 'y');
  }

  /**
   * Quad grid over a 2D array of points P[i][j]. Faces look toward dI x dJ (or the
   * opposite with `flip`). Normals are averaged over neighbouring faces that lie within
   * `crease` degrees of each other.
   *
   * Options:
   *  - closeI / closeJ: the grid wraps in that direction (first row is not repeated in P)
   *  - color: number, [r,g,b] or (i, j) => number | [r,g,b]
   *  - uv: (i, j) => [u, v]; default is meters, V along `grain` ('i' or 'j')
   *  - normal: (i, j) => Vector3, replaces the computed normals (analytic surfaces)
   */
  grid(P, {
    closeI = false,
    closeJ = false,
    crease = 38,
    color = 1,
    uv = null,
    grain = 'i',
    flip = false,
    uvOffset = [0, 0],
    normal = null,
  } = {}) {
    const ni = P.length;
    const nj = P[0].length;
    const fi = closeI ? ni : ni - 1;
    const fj = closeJ ? nj : nj - 1;
    if (fi < 1 || fj < 1) return;
    const at = (i, j) => P[((i % ni) + ni) % ni][((j % nj) + nj) % nj];

    // Area-weighted face normals from the quad diagonals.
    const fn = new Array(fi * fj);
    const fu = new Array(fi * fj);
    for (let i = 0; i < fi; i++) {
      for (let j = 0; j < fj; j++) {
        const p00 = at(i, j);
        const p10 = at(i + 1, j);
        const p11 = at(i + 1, j + 1);
        const p01 = at(i, j + 1);
        const n = new THREE.Vector3().subVectors(p11, p00).cross(_a.subVectors(p01, p10));
        if (flip) n.negate();
        fn[i * fj + j] = n;
        fu[i * fj + j] = n.lengthSq() > 1e-16 ? n.clone().normalize() : null;
      }
    }

    // Default UVs: cumulative lengths along a representative row / column.
    let uvFn = uv;
    if (!uvFn) {
      const jRef = Math.min(nj - 1, Math.floor(nj / 2));
      const li = [0];
      for (let i = 1; i <= fi; i++) li.push(li[i - 1] + at(i, jRef).distanceTo(at(i - 1, jRef)));
      let iRef = 0;
      let best = -1;
      for (let i = 0; i < ni; i += Math.max(1, Math.floor(ni / 6))) {
        let len = 0;
        for (let j = 1; j <= fj; j++) len += at(i, j).distanceTo(at(i, j - 1));
        if (len > best) { best = len; iRef = i; }
      }
      const lj = [0];
      for (let j = 1; j <= fj; j++) lj.push(lj[j - 1] + at(iRef, j).distanceTo(at(iRef, j - 1)));
      uvFn = grain === 'i'
        ? (i, j) => [lj[j] + uvOffset[0], li[i] + uvOffset[1]]
        : (i, j) => [li[i] + uvOffset[0], lj[j] + uvOffset[1]];
    }
    const colFn = typeof color === 'function' ? (i, j) => toRGB(color(i, j)) : (() => { const c = toRGB(color); return () => c; })();

    const cosCrease = Math.cos((crease * Math.PI) / 180);
    const faceAt = (i, j) => {
      let ii = i;
      let jj = j;
      if (closeI) ii = ((ii % fi) + fi) % fi; else if (ii < 0 || ii >= fi) return -1;
      if (closeJ) jj = ((jj % fj) + fj) % fj; else if (jj < 0 || jj >= fj) return -1;
      return ii * fj + jj;
    };
    const cornerNormal = (i, j, gi, gj, out) => {
      const self = fu[i * fj + j];
      out.set(0, 0, 0);
      for (let di = -1; di <= 0; di++) {
        for (let dj = -1; dj <= 0; dj++) {
          const f = faceAt(gi + di, gj + dj);
          if (f < 0 || !fu[f]) continue;
          if (fu[f].dot(self) >= cosCrease) out.add(fn[f]);
        }
      }
      if (out.lengthSq() < 1e-16) out.copy(self);
      return out.normalize();
    };

    // Tangent: direction of increasing i (the U direction of swept and turned surfaces).
    const tangentAt = (gi, gj, out) => {
      const prev = closeI || gi > 0 ? at(gi - 1, gj) : at(gi, gj);
      const next = closeI || gi < ni - 1 ? at(gi + 1, gj) : at(gi, gj);
      out.subVectors(next, prev);
      if (out.lengthSq() < 1e-16) out.set(1, 0, 0);
      return out.normalize();
    };

    const n = new THREE.Vector3();
    const tg = new THREE.Vector3();
    for (let i = 0; i < fi; i++) {
      for (let j = 0; j < fj; j++) {
        if (!fu[i * fj + j]) continue;
        const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        const ids = [];
        for (const [gi, gj] of corners) {
          if (normal) n.copy(normal(gi, gj)); else cornerNormal(i, j, gi, gj, n);
          const t = uvFn(gi, gj);
          ids.push(this.vertex(at(gi, gj), n, t[0], t[1], colFn(gi, gj), tangentAt(gi, gj, tg)));
        }
        if (flip) this.idx.push(ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]);
        else this.idx.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
      }
    }
  }

  /**
   * Sweeps a 2D profile [[offset, height], ...] along a 3D path. `offset` is measured
   * along tangent x binormal (mitred at corners), `height` along the binormal.
   * Returns the point grid so callers can cap or extend it.
   */
  sweep(path, profile, { binormal = Y_UP, closed = false, shade = null, ...gridOpts } = {}) {
    if (shade) gridOpts.color = shadedColor(profile, shade, gridOpts.color);
    const frames = pathFrames(path, binormal, closed);
    const P = [];
    for (let k = 0; k < path.length; k++) {
      const row = [];
      const f = frames[k];
      for (const [o, h] of profile) {
        row.push(new THREE.Vector3().copy(path[k]).addScaledVector(f, o).addScaledVector(binormal, h));
      }
      P.push(row);
    }
    this.grid(P, { closeI: closed, ...gridOpts });
    return P;
  }

  /**
   * Lathe-turned surface around a vertical axis. `profile` is [[radius, y], ...] going
   * upward for outward-facing normals. `ex` / `ez` stretch the radius into an ellipse.
   * The angle is measured from +Z toward +X.
   */
  revolve(profile, cx, cy, cz, {
    segments = 24,
    thetaStart = 0,
    thetaLength = Math.PI * 2,
    ex = 1,
    ez = 1,
    shade = null,
    ...gridOpts
  } = {}) {
    if (shade) gridOpts.color = shadedColor(profile, shade, gridOpts.color);
    const full = Math.abs(thetaLength - Math.PI * 2) < 1e-6;
    const rows = full ? segments : segments + 1;
    const P = [];
    for (let i = 0; i < rows; i++) {
      const th = thetaStart + (thetaLength * i) / segments;
      const s = Math.sin(th);
      const c = Math.cos(th);
      P.push(profile.map(([r, y]) => new THREE.Vector3(cx + r * ex * s, cy + y, cz + r * ez * c)));
    }
    this.grid(P, { closeI: full, ...gridOpts });
    return P;
  }

  /** Triangle fan from `center` over an outline, facing `facing` (a direction vector). */
  fan(outline, center, facing, { color = 1 } = {}) {
    const rgb = toRGB(color);
    const n = facing.clone().normalize();
    for (let k = 0; k < outline.length - 1; k++) {
      const p = outline[k];
      const q = outline[k + 1];
      _c.subVectors(p, center).cross(_b.subVectors(q, center));
      const ccw = _c.dot(n) >= 0;
      const i0 = this.vertex(center, n, center.x, center.z, rgb);
      const i1 = this.vertex(p, n, p.x, p.z, rgb);
      const i2 = this.vertex(q, n, q.x, q.z, rgb);
      if (ccw) this.idx.push(i0, i1, i2); else this.idx.push(i0, i2, i1);
    }
  }

  /** Appends an existing BufferGeometry (position, normal, uv), transformed by `matrix`. */
  addGeometry(geo, matrix = null, { color = 1, uvScale = 1 } = {}) {
    const rgb = toRGB(color);
    const p = geo.attributes.position;
    const nA = geo.attributes.normal;
    const t = geo.attributes.uv;
    const nm = matrix ? new THREE.Matrix3().getNormalMatrix(matrix) : null;
    const base = this.count;
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      n.fromBufferAttribute(nA, i);
      if (matrix) { v.applyMatrix4(matrix); n.applyMatrix3(nm).normalize(); }
      this.vertex(v, n, t ? t.getX(i) * uvScale : 0, t ? t.getY(i) * uvScale : 0, rgb);
    }
    if (geo.index) {
      for (let i = 0; i < geo.index.count; i++) this.idx.push(base + geo.index.getX(i));
    } else {
      for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    }
  }

  /** `tangents` adds the tangent attribute (needed only by anisotropic materials). */
  build({ tangents = false } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (tangents) g.setAttribute('tangent', new THREE.Float32BufferAttribute(this.tan, 4));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

export const Y_UP = new THREE.Vector3(0, 1, 0);

/**
 * Tone per profile point of a moulding: darker in the internal corners, where wax and
 * dirt collect, and lighter on the arrises, which hands and dusters keep rubbed. The
 * profile is [offset outward, height] running upward (or [radius, height] for a lathe).
 * `shade` is [hollow, edge], the tones of a square internal corner and a square arris.
 */
export function profileTones(profile, [hollow, edge]) {
  const tones = new Array(profile.length).fill(1);
  for (let k = 1; k < profile.length - 1; k++) {
    const ax = profile[k][0] - profile[k - 1][0];
    const ay = profile[k][1] - profile[k - 1][1];
    const bx = profile[k + 1][0] - profile[k][0];
    const by = profile[k + 1][1] - profile[k][1];
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    if (la < 1e-9 || lb < 1e-9) continue;
    const turn = (ax * by - ay * bx) / (la * lb); // +1 square arris, -1 square internal corner
    tones[k] = turn > 0 ? 1 + (edge - 1) * turn : 1 + (hollow - 1) * -turn;
  }
  return tones;
}

/** Colour function for a swept or turned profile: profileTones times a base colour. */
function shadedColor(profile, shade, base) {
  const tones = profileTones(profile, shade);
  if (typeof base === 'function') {
    return (i, j) => {
      const c = base(i, j);
      return Array.isArray(c) ? c.map((v) => v * tones[j]) : c * tones[j];
    };
  }
  if (Array.isArray(base)) return (i, j) => base.map((v) => v * tones[j]);
  const k = base ?? 1;
  return (i, j) => k * tones[j];
}

/**
 * Per-point offset directions for a path: tangent x binormal, mitred at corners so a
 * profile offset stays parallel to both adjoining segments.
 */
export function pathFrames(path, binormal = Y_UP, closed = false) {
  const n = path.length;
  const segN = [];
  const segCount = closed ? n : n - 1;
  for (let k = 0; k < segCount; k++) {
    const t = new THREE.Vector3().subVectors(path[(k + 1) % n], path[k]);
    segN.push(t.cross(binormal).normalize());
  }
  const frames = [];
  for (let k = 0; k < n; k++) {
    let a;
    let b;
    if (closed) {
      a = segN[(k - 1 + n) % n];
      b = segN[k];
    } else {
      a = segN[Math.max(0, k - 1)];
      b = segN[Math.min(segCount - 1, k)];
    }
    const m = new THREE.Vector3().addVectors(a, b);
    if (m.lengthSq() < 1e-10) m.copy(a);
    m.normalize();
    const cos = Math.max(0.35, m.dot(a));
    frames.push(m.multiplyScalar(1 / cos));
  }
  return frames;
}

/** The path moved sideways by `offset` (mitred) and along the binormal by `height`. */
export function offsetPath(path, offset, height = 0, binormal = Y_UP, closed = false) {
  const frames = pathFrames(path, binormal, closed);
  return path.map((p, k) => p.clone().addScaledVector(frames[k], offset).addScaledVector(binormal, height));
}

/**
 * Moulding profile pen. Coordinates are [offset, height]; curves are sampled.
 *  - ovolo:   convex quarter round (leaves horizontally, arrives vertically)
 *  - cavetto: concave quarter round (leaves vertically, arrives horizontally)
 *  - cyma:    cavetto below an ovolo (cyma recta)
 *  - ogee:    ovolo below a cavetto (cyma reversa)
 *  - bead:    half-round astragal of radius r bulging toward +offset
 */
export function profilePen(o0, h0) {
  const pts = [[o0, h0]];
  const cur = () => pts[pts.length - 1];
  const pen = {
    pts,
    to(o, h) { pts.push([o, h]); return pen; },
    by(dO, dH) { const [o, h] = cur(); pts.push([o + dO, h + dH]); return pen; },
    ovolo(dO, dH, n = 5) {
      const [o, h] = cur();
      for (let k = 1; k <= n; k++) {
        const t = (k / n) * Math.PI * 0.5;
        pts.push([o + dO * Math.sin(t), h + dH * (1 - Math.cos(t))]);
      }
      return pen;
    },
    cavetto(dO, dH, n = 5) {
      const [o, h] = cur();
      for (let k = 1; k <= n; k++) {
        const t = (k / n) * Math.PI * 0.5;
        pts.push([o + dO * (1 - Math.cos(t)), h + dH * Math.sin(t)]);
      }
      return pen;
    },
    cyma(dO, dH, n = 4) { return pen.cavetto(dO * 0.5, dH * 0.5, n).ovolo(dO * 0.5, dH * 0.5, n); },
    ogee(dO, dH, n = 4) { return pen.ovolo(dO * 0.5, dH * 0.5, n).cavetto(dO * 0.5, dH * 0.5, n); },
    bead(r, n = 6) {
      const [o, h] = cur();
      for (let k = 1; k <= n; k++) {
        const t = (k / n) * Math.PI;
        pts.push([o + r * Math.sin(t), h + r * (1 - Math.cos(t))]);
      }
      return pen;
    },
  };
  return pen;
}

/** Points of an elliptical arc in plan (angle from +Z toward +X), at height y. */
export function ellipseArc(cx, cz, rx, rz, a0, a1, y, segments) {
  const pts = [];
  for (let k = 0; k <= segments; k++) {
    const a = a0 + ((a1 - a0) * k) / segments;
    pts.push(new THREE.Vector3(cx + Math.sin(a) * rx, y, cz + Math.cos(a) * rz));
  }
  return pts;
}
