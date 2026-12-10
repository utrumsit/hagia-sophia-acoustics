/**
 * Acoustic shell of Hagia Sophia.
 *
 * Coordinates are the ray tracer's: X north, Y up, Z east.
 * Liturgical (east, north, up) is converted at the boundary.
 *
 * The enclosed volume is volumeLedger() in dimensions.js, the sum of the
 * same parts this mesh bounds. It is not fitted to a published volume.
 *
 * Flanking exedrae (the singers' conches) are not separate rooms yet.
 * Their air is inside the east semidome, the east nave, and the aisles.
 * Named positions for them still exist; the curved niches are not meshed.
 * Window counts other than the dome (40) and the side tympana (8 each)
 * are estimates. Portal leaves are open holes: the tracer does not pass
 * sound through a solid door, and a sealed door would cut the narthex off.
 */

import { HAGIA_MATERIALS } from './materials.js';
import {
  derivedDimensions,
  volumeLedger,
  liturgicalToEngine,
} from './dimensions.js';

export const WINDOW_SCHEDULE = [
  { id: 'dome_base', count: 40, label: 'reconstructed', source: '[PaulSilentiary-Mango1972] l. 506. Count only. Width 1.4 m and height 2.4 m are estimated from even spacing on a ~100 m ring.' },
  { id: 'tympanum_north', count: 8, label: 'reconstructed', source: '[PaulSilentiary-Mango1972] l. 532. Count per side in the 6th century (12 now). Size 1.6 × 2.8 m is estimated.' },
  { id: 'tympanum_south', count: 8, label: 'reconstructed', source: '[PaulSilentiary-Mango1972] l. 532. Same as the north tympanum.' },
  { id: 'aisle_outer', count: 48, label: 'estimated', source: 'Not in Paul. 12 ground-floor and 12 gallery windows on each outer wall, 1.2 × 2.2 m, so the aisles are not windowless. Count is a guess.' },
  { id: 'semidome', count: 12, label: 'estimated', source: 'Not in the sources. 6 small windows on each semidome, 1.4 × 2.0 m.' },
  { id: 'apse', count: 3, label: 'estimated', source: 'Not in the sources. Three windows on the apse curve, 1.2 × 2.4 m.' },
];

function addTri(triangles, v0, v1, v2, matKey, group) {
  const e1 = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
  const e2 = [v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]];
  const nx = e1[1] * e2[2] - e1[2] * e2[1];
  const ny = e1[2] * e2[0] - e1[0] * e2[2];
  const nz = e1[0] * e2[1] - e1[1] * e2[0];
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-8) return;
  triangles.push({
    v0, v1, v2, e1, e2,
    normal: [nx / len, ny / len, nz / len],
    area: 0.5 * len,
    matKey,
    group,
  });
}

function addQuad(triangles, a, b, c, d, matKey, group) {
  addTri(triangles, a, b, c, matKey, group);
  addTri(triangles, a, c, d, matKey, group);
}

function uniqSorted(values) {
  const out = [];
  for (const v of [...values].sort((a, b) => a - b)) {
    if (out.length === 0 || Math.abs(out[out.length - 1] - v) > 1e-8) out.push(v);
  }
  return out;
}

function cellInHole(u, v, holes) {
  for (const h of holes) {
    if (u > h.u0 + 1e-8 && u < h.u1 - 1e-8 && v > h.v0 + 1e-8 && v < h.v1 - 1e-8) return true;
  }
  return false;
}

/** Wall at constant X. u runs along Z, v runs along Y. Holes use {u0,u1,v0,v1}. */
function addWallX(triangles, x, z0, z1, y0, y1, holes, matKey, group) {
  const us = [z0, z1];
  const vs = [y0, y1];
  for (const h of holes) {
    us.push(Math.min(z1, Math.max(z0, h.u0)), Math.min(z1, Math.max(z0, h.u1)));
    vs.push(Math.min(y1, Math.max(y0, h.v0)), Math.min(y1, Math.max(y0, h.v1)));
  }
  const zs = uniqSorted(us.filter((z) => z >= z0 - 1e-8 && z <= z1 + 1e-8));
  const ys = uniqSorted(vs.filter((y) => y >= y0 - 1e-8 && y <= y1 + 1e-8));
  for (let i = 0; i < zs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const za = zs[i];
      const zb = zs[i + 1];
      const ya = ys[j];
      const yb = ys[j + 1];
      if (cellInHole(0.5 * (za + zb), 0.5 * (ya + yb), holes)) continue;
      addQuad(
        triangles,
        [x, ya, za],
        [x, ya, zb],
        [x, yb, zb],
        [x, yb, za],
        matKey,
        group,
      );
    }
  }
}

/** Wall at constant Z. u runs along X, v runs along Y. */
function addWallZ(triangles, z, x0, x1, y0, y1, holes, matKey, group) {
  const us = [x0, x1];
  const vs = [y0, y1];
  for (const h of holes) {
    us.push(Math.min(x1, Math.max(x0, h.u0)), Math.min(x1, Math.max(x0, h.u1)));
    vs.push(Math.min(y1, Math.max(y0, h.v0)), Math.min(y1, Math.max(y0, h.v1)));
  }
  const xs = uniqSorted(us.filter((x) => x >= x0 - 1e-8 && x <= x1 + 1e-8));
  const ys = uniqSorted(vs.filter((y) => y >= y0 - 1e-8 && y <= y1 + 1e-8));
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const xa = xs[i];
      const xb = xs[i + 1];
      const ya = ys[j];
      const yb = ys[j + 1];
      if (cellInHole(0.5 * (xa + xb), 0.5 * (ya + yb), holes)) continue;
      addQuad(
        triangles,
        [xa, ya, z],
        [xb, ya, z],
        [xb, yb, z],
        [xa, yb, z],
        matKey,
        group,
      );
    }
  }
}

function addFloorWithHoles(triangles, x0, x1, z0, z1, y, holes, matKey, group) {
  const xsIn = [x0, x1];
  const zsIn = [z0, z1];
  const localHoles = [];
  for (const h of holes) {
    const hx0 = Math.max(x0, h.x0);
    const hx1 = Math.min(x1, h.x1);
    const hz0 = Math.max(z0, h.z0);
    const hz1 = Math.min(z1, h.z1);
    if (hx1 - hx0 < 1e-6 || hz1 - hz0 < 1e-6) continue;
    xsIn.push(hx0, hx1);
    zsIn.push(hz0, hz1);
    localHoles.push({ u0: hx0, u1: hx1, v0: hz0, v1: hz1 });
  }
  const xs = uniqSorted(xsIn);
  const zs = uniqSorted(zsIn);
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < zs.length - 1; j++) {
      const xa = xs[i];
      const xb = xs[i + 1];
      const za = zs[j];
      const zb = zs[j + 1];
      if (cellInHole(0.5 * (xa + xb), 0.5 * (za + zb), localHoles)) continue;
      addQuad(
        triangles,
        [xa, y, za],
        [xb, y, za],
        [xb, y, zb],
        [xa, y, zb],
        matKey,
        group,
      );
    }
  }
}

function colonnadeHoles(z0, z1, nGaps, nCols) {
  const length = z1 - z0;
  const colW = 0.7;
  const gap = (length - nCols * colW) / nGaps;
  const holes = [];
  let z = z0;
  for (let i = 0; i < nGaps; i++) {
    const gz1 = z + gap;
    holes.push({ u0: z, u1: gz1, v0: 0.5, v1: 12.6 });
    holes.push({ u0: z, u1: gz1, v0: 14.6, v1: 21.2 });
    z = gz1;
    if (i < nCols) z += colW;
  }
  return holes;
}

function domePoint(d, theta, phi) {
  const st = Math.sin(theta);
  const ct = Math.cos(theta);
  return [
    d.domeRX * st * Math.cos(phi),
    d.domeSpring + d.domeRY * ct,
    d.domeRZ * st * Math.sin(phi),
  ];
}

function semiPoint(d, theta, phi, side) {
  const st = Math.sin(theta);
  const ct = Math.cos(theta);
  const archZ = side * d.halfDomeEW;
  return [
    d.semiRX * st * Math.cos(phi),
    d.archSpring + d.semiRY * ct,
    archZ + side * d.semiRZ * st * Math.sin(phi),
  ];
}

function addDome(triangles, d) {
  const nPhi = 28;
  const nTheta = 12;
  const mat = 'mosaic_plaster_proxy';
  for (let t = 0; t < nTheta; t++) {
    for (let p = 0; p < nPhi; p++) {
      const t0 = (t / nTheta) * (Math.PI / 2);
      const t1 = ((t + 1) / nTheta) * (Math.PI / 2);
      const p0 = (p / nPhi) * Math.PI * 2;
      const p1 = ((p + 1) / nPhi) * Math.PI * 2;
      addQuad(
        triangles,
        domePoint(d, t0, p0),
        domePoint(d, t0, p1),
        domePoint(d, t1, p1),
        domePoint(d, t1, p0),
        mat,
        'dome',
      );
    }
  }
  // Flat ring at the springing: rectangle minus the elliptical opening.
  // Each fan runs from a corner to the arc between the two side midpoints.
  const y = d.domeSpring;
  const sectors = [
    { phi0: 0, phi1: Math.PI / 2, corner: [d.domeRX, y, d.domeRZ] },
    { phi0: Math.PI / 2, phi1: Math.PI, corner: [-d.domeRX, y, d.domeRZ] },
    { phi0: Math.PI, phi1: (3 * Math.PI) / 2, corner: [-d.domeRX, y, -d.domeRZ] },
    { phi0: (3 * Math.PI) / 2, phi1: Math.PI * 2, corner: [d.domeRX, y, -d.domeRZ] },
  ];
  const steps = nPhi / 4;
  for (const sector of sectors) {
    for (let i = 0; i < steps; i++) {
      const p0 = sector.phi0 + ((sector.phi1 - sector.phi0) * i) / steps;
      const p1 = sector.phi0 + ((sector.phi1 - sector.phi0) * (i + 1)) / steps;
      addTri(
        triangles,
        sector.corner,
        domePoint(d, Math.PI / 2, p0),
        domePoint(d, Math.PI / 2, p1),
        mat,
        'dome-flange',
      );
    }
  }
}

function addSemidome(triangles, d, side) {
  const nPhi = 16;
  const nTheta = 10;
  const mat = 'mosaic_plaster_proxy';
  for (let t = 0; t < nTheta; t++) {
    for (let p = 0; p < nPhi; p++) {
      const t0 = (t / nTheta) * (Math.PI / 2);
      const t1 = ((t + 1) / nTheta) * (Math.PI / 2);
      const p0 = (p / nPhi) * Math.PI;
      const p1 = ((p + 1) / nPhi) * Math.PI;
      addQuad(
        triangles,
        semiPoint(d, t0, p0, side),
        semiPoint(d, t0, p1, side),
        semiPoint(d, t1, p1, side),
        semiPoint(d, t1, p0, side),
        mat,
        'semidome',
      );
    }
  }

  const archZ = side * d.halfDomeEW;
  const crownY = d.archSpring + d.semiRY;
  // Spandrels: the wall above the arch, in the plane of the great arch,
  // so the rectangular bay does not open to the sky beside the curve.
  for (const phi of [0, Math.PI]) {
    const xSign = phi === 0 ? 1 : -1;
    const corner = [xSign * d.semiRX, crownY, archZ];
    for (let i = 0; i < nTheta; i++) {
      const t0 = (i / nTheta) * (Math.PI / 2);
      const t1 = ((i + 1) / nTheta) * (Math.PI / 2);
      addTri(
        triangles,
        corner,
        semiPoint(d, t0, phi, side),
        semiPoint(d, t1, phi, side),
        'ornamented_stone',
        'spandrel',
      );
    }
  }

  // Ceiling at arch-spring height for the corners of the rectangle the
  // quarter-ellipse does not cover, plus the shoulder out to the naos end.
  const farZ = archZ + side * d.semiRZ;
  for (const phi0 of [0, Math.PI / 2]) {
    const xSign = phi0 === 0 ? 1 : -1;
    const corner = [xSign * d.semiRX, d.archSpring, farZ];
    const steps = nPhi / 2;
    for (let i = 0; i < steps; i++) {
      const a0 = phi0 + (Math.PI / 2) * (i / steps);
      const a1 = phi0 + (Math.PI / 2) * ((i + 1) / steps);
      addTri(
        triangles,
        corner,
        semiPoint(d, Math.PI / 2, a0, side),
        semiPoint(d, Math.PI / 2, a1, side),
        mat,
        'semidome-flange',
      );
    }
  }
  const endZ = side > 0 ? d.halfNaosLength : -d.halfNaosLength;
  // Shoulder from the semidome's far tip to the east or west wall.
  const z0 = Math.min(farZ, endZ);
  const z1 = Math.max(farZ, endZ);
  if (z1 - z0 > 0.05) {
    addQuad(
      triangles,
      [-d.halfNaveNS, d.archSpring, z0],
      [d.halfNaveNS, d.archSpring, z0],
      [d.halfNaveNS, d.archSpring, z1],
      [-d.halfNaveNS, d.archSpring, z1],
      mat,
      'shoulder',
    );
  }
}

function addPiers(triangles, d) {
  const mat = 'ornamented_stone';
  for (const xSign of [1, -1]) {
    for (const zSign of [1, -1]) {
      const xInner = xSign * d.halfNaveNS;
      const xOuter = xInner + xSign * d.pierNS;
      const x0 = Math.min(xInner, xOuter);
      const x1 = Math.max(xInner, xOuter);
      const zc = zSign * d.halfDomeEW;
      const z0 = zc - d.pierEW / 2;
      const z1 = zc + d.pierEW / 2;
      const y1 = d.archSpring;
      // Four sides. Top and bottom are omitted: the ceiling and the floor close them.
      addQuad(triangles, [x0, 0, z0], [x0, 0, z1], [x0, y1, z1], [x0, y1, z0], mat, 'pier');
      addQuad(triangles, [x1, 0, z0], [x1, y1, z0], [x1, y1, z1], [x1, 0, z1], mat, 'pier');
      addQuad(triangles, [x0, 0, z0], [x0, y1, z0], [x1, y1, z0], [x1, 0, z0], mat, 'pier');
      addQuad(triangles, [x0, 0, z1], [x1, 0, z1], [x1, y1, z1], [x0, y1, z1], mat, 'pier');
    }
  }
}

function pierHoles(d) {
  const holes = [];
  for (const xSign of [1, -1]) {
    for (const zSign of [1, -1]) {
      const xInner = xSign * d.halfNaveNS;
      const xOuter = xInner + xSign * d.pierNS;
      const zc = zSign * d.halfDomeEW;
      holes.push({
        x0: Math.min(xInner, xOuter),
        x1: Math.max(xInner, xOuter),
        z0: zc - d.pierEW / 2,
        z1: zc + d.pierEW / 2,
      });
    }
  }
  return holes;
}

function addApse(triangles, d) {
  const r = d.apseRadius;
  const zc = d.halfNaosLength;
  const matWall = 'marble_revetment';
  const matVault = 'mosaic_plaster_proxy';
  const nPhi = 16;
  const nTheta = 8;
  // Same samples for the cylinder rim and the cap's equator, so the seam
  // is a shared set of vertices rather than two curves that almost meet.
  const cap = (theta, phi) => {
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    return [
      r * st * Math.cos(phi),
      d.archSpring + r * ct,
      zc + r * st * Math.sin(phi),
    ];
  };
  for (let p = 0; p < nPhi; p++) {
    const p0 = cap(Math.PI / 2, (p / nPhi) * Math.PI);
    const p1 = cap(Math.PI / 2, ((p + 1) / nPhi) * Math.PI);
    addQuad(
      triangles,
      [p0[0], 0, p0[2]],
      [p1[0], 0, p1[2]],
      p1,
      p0,
      matWall,
      'apse',
    );
    addTri(triangles, [0, 0, zc], [p0[0], 0, p0[2]], [p1[0], 0, p1[2]], matWall, 'apse-floor');
  }
  for (let t = 0; t < nTheta; t++) {
    for (let p = 0; p < nPhi; p++) {
      const t0 = (t / nTheta) * (Math.PI / 2);
      const t1 = ((t + 1) / nTheta) * (Math.PI / 2);
      const p0 = (p / nPhi) * Math.PI;
      const p1 = ((p + 1) / nPhi) * Math.PI;
      addQuad(triangles, cap(t0, p0), cap(t0, p1), cap(t1, p1), cap(t1, p0), matVault, 'apse-cap');
    }
  }
  // Lunette: the half-disk of the cap, in the east wall's plane, so the
  // vault does not open into the air above the nave ceiling.
  const center = [0, d.archSpring, zc];
  for (let i = 0; i < nTheta; i++) {
    const t0 = (i / nTheta) * (Math.PI / 2);
    const t1 = ((i + 1) / nTheta) * (Math.PI / 2);
    addTri(triangles, center, cap(t0, 0), cap(t1, 0), matWall, 'apse-lunette');
    addTri(triangles, center, cap(t1, Math.PI), cap(t0, Math.PI), matWall, 'apse-lunette');
  }
}

function addChancel(triangles, d) {
  // Plan from Majeska: west face about 15.70 m at liturgical east 22.8,
  // sides 8.40 m. Height 3.5 m is estimated. Holy-doors gap 3 m is estimated.
  const zW = 22.8;
  const halfW = 7.85;
  const side = 8.4;
  const h = 3.5;
  const door = 1.5;
  const mat = 'silver_proxy';
  addQuad(triangles, [-halfW, 0, zW], [-door, 0, zW], [-door, h, zW], [-halfW, h, zW], mat, 'chancel');
  addQuad(triangles, [door, 0, zW], [halfW, 0, zW], [halfW, h, zW], [door, h, zW], mat, 'chancel');
  addQuad(triangles, [-halfW, 0, zW], [-halfW, 0, zW + side], [-halfW, h, zW + side], [-halfW, h, zW], mat, 'chancel');
  addQuad(triangles, [halfW, 0, zW], [halfW, h, zW], [halfW, h, zW + side], [halfW, 0, zW + side], mat, 'chancel');
  void d;
}

function addWindows(triangles, d) {
  const glass = 'glass';
  // Dome base: 40 windows, just inside the shell so the ray hits glass first.
  const nDome = 40;
  for (let i = 0; i < nDome; i++) {
    const phi = (i / nDome) * Math.PI * 2;
    const theta = Math.acos(2.0 / d.domeRY);
    const dPhi = 0.7 / (d.domeRX * Math.sin(theta));
    const dTheta = 1.2 / d.domeRY;
    const at = (dt, dp) => {
      const p = domePoint(d, theta + dt, phi + dp);
      return [
        p[0] * 0.985,
        d.domeSpring + (p[1] - d.domeSpring) * 0.985,
        p[2] * 0.985,
      ];
    };
    addQuad(triangles, at(-dTheta, -dPhi), at(-dTheta, dPhi), at(dTheta, dPhi), at(dTheta, -dPhi), glass, 'window-dome');
  }

  // Eight windows in each side tympanum. Two rows of four.
  for (const xSign of [1, -1]) {
    const x = xSign * (d.halfNaveNS - 0.2);
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row < 2; row++) {
        const zc = -9 + col * 6;
        const yc = row === 0 ? 26.2 : 32.4;
        const hw = 0.8;
        const hh = 1.4;
        addQuad(
          triangles,
          [x, yc - hh, zc - hw],
          [x, yc - hh, zc + hw],
          [x, yc + hh, zc + hw],
          [x, yc + hh, zc - hw],
          glass,
          'window-tympanum',
        );
      }
    }
  }

  // Aisle outer walls: 12 per storey per side. Estimated count.
  for (const xSign of [1, -1]) {
    const x = xSign * (d.halfNaosWidth - 0.15);
    for (let i = 0; i < 12; i++) {
      const zc = -33 + i * 6;
      for (const yc of [2.6, 16.6]) {
        addQuad(
          triangles,
          [x, yc - 1.1, zc - 0.6],
          [x, yc - 1.1, zc + 0.6],
          [x, yc + 1.1, zc + 0.6],
          [x, yc + 1.1, zc - 0.6],
          glass,
          'window-aisle',
        );
      }
    }
  }

  // Six windows on each semidome, just inside the shell. Estimated.
  for (const side of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      const phi = Math.PI * (0.15 + 0.7 * (i / 5));
      const theta = 0.55;
      const at = (dt, dp) => {
        const p = semiPoint(d, theta + dt, phi + dp, side);
        const archZ = side * d.halfDomeEW;
        return [
          p[0] * 0.97,
          d.archSpring + (p[1] - d.archSpring) * 0.97,
          archZ + (p[2] - archZ) * 0.97,
        ];
      };
      addQuad(
        triangles,
        at(-0.06, -0.08),
        at(-0.06, 0.08),
        at(0.06, 0.08),
        at(0.06, -0.08),
        glass,
        'window-semidome',
      );
    }
  }

  // Three apse windows. Estimated.
  const r = d.apseRadius * 0.96;
  const zc = d.halfNaosLength;
  for (const ang of [-0.5, 0, 0.5]) {
    const c = [r * Math.sin(ang), 8, zc + r * Math.cos(ang)];
    const t = [Math.cos(ang), 0, -Math.sin(ang)];
    const hw = 0.6;
    const hh = 1.2;
    addQuad(
      triangles,
      [c[0] - t[0] * hw, c[1] - hh, c[2] - t[2] * hw],
      [c[0] + t[0] * hw, c[1] - hh, c[2] + t[2] * hw],
      [c[0] + t[0] * hw, c[1] + hh, c[2] + t[2] * hw],
      [c[0] - t[0] * hw, c[1] + hh, c[2] - t[2] * hw],
      glass,
      'window-apse',
    );
  }
}

function addOccupiedRect(triangles, x0, x1, z0, z1, y, frac, baseMat, group) {
  const f = Math.max(0, Math.min(1, frac));
  if (f <= 0.001) {
    addQuad(triangles, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], baseMat, group);
    return;
  }
  const scale = Math.sqrt(f);
  const cx = 0.5 * (x0 + x1);
  const cz = 0.5 * (z0 + z1);
  const hx = 0.5 * (x1 - x0) * scale;
  const hz = 0.5 * (z1 - z0) * scale;
  const ix0 = cx - hx;
  const ix1 = cx + hx;
  const iz0 = cz - hz;
  const iz1 = cz + hz;
  addQuad(triangles, [ix0, y, iz0], [ix1, y, iz0], [ix1, y, iz1], [ix0, y, iz1], 'congregation', group);
  addQuad(triangles, [x0, y, z0], [x1, y, z0], [x1, y, iz0], [x0, y, iz0], baseMat, group);
  addQuad(triangles, [x0, y, iz1], [x1, y, iz1], [x1, y, z1], [x0, y, z1], baseMat, group);
  addQuad(triangles, [x0, y, iz0], [ix0, y, iz0], [ix0, y, iz1], [x0, y, iz1], baseMat, group);
  addQuad(triangles, [ix1, y, iz0], [x1, y, iz0], [x1, y, iz1], [ix1, y, iz1], baseMat, group);
}

function buildTriangles(d, options) {
  const triangles = [];
  const floorMat = options.carpet ? 'carpet_ottoman' : 'marble_revetment';
  const occ = options.occupancy ?? 0;
  const wall = 'marble_revetment';
  const stone = 'ornamented_stone';
  const L = d.halfNaosLength;
  const W = d.halfNaosWidth;
  const nave = d.halfNaveNS;

  addOccupiedRect(triangles, -nave, nave, -L, L, 0, occ, floorMat, 'floor');
  addOccupiedRect(triangles, nave, W, -L, L, 0, occ, floorMat, 'floor');
  addOccupiedRect(triangles, -W, -nave, -L, L, 0, occ, floorMat, 'floor');

  // Narthex floor and lid. Depth is estimated (8 m), west of the naos wall.
  const zN0 = -L - d.narthexDepth;
  const zN1 = -L;
  addQuad(triangles, [-W, 0, zN0], [W, 0, zN0], [W, 0, zN1], [-W, 0, zN1], floorMat, 'narthex-floor');
  addQuad(
    triangles,
    [-W, d.narthexHeight, zN0],
    [-W, d.narthexHeight, zN1],
    [W, d.narthexHeight, zN1],
    [W, d.narthexHeight, zN0],
    'mosaic_plaster_proxy',
    'narthex-ceiling',
  );
  addWallZ(triangles, zN0, -W, W, 0, d.narthexHeight, [], wall, 'narthex-wall');
  addWallX(triangles, W, zN0, zN1, 0, d.narthexHeight, [], wall, 'narthex-wall');
  addWallX(triangles, -W, zN0, zN1, 0, d.narthexHeight, [], wall, 'narthex-wall');

  // West wall of the naos, full height, with open portals into the narthex.
  // Three central doors and one door in each aisle. Sizes are estimated.
  // The openings stay open so the narthex is actually coupled.
  const westHoles = [
    { u0: -2, u1: 2, v0: 0, v1: 7.5 },
    { u0: -7.5, u1: -5, v0: 0, v1: 5.5 },
    { u0: 5, u1: 7.5, v0: 0, v1: 5.5 },
    { u0: 22, u1: 25.5, v0: 0, v1: 5.5 },
    { u0: -25.5, u1: -22, v0: 0, v1: 5.5 },
  ];
  addWallZ(triangles, -L, -W, W, 0, d.archSpring, westHoles, wall, 'west-wall');

  // East wall. The apse opening is the full half-cylinder diameter, up to
  // the arch spring. Above that, the lunette (added with the apse) closes the cap.
  const eastHoles = [{ u0: -d.apseRadius, u1: d.apseRadius, v0: 0, v1: d.archSpring }];
  addWallZ(triangles, L, -W, W, 0, d.archSpring, eastHoles, wall, 'east-wall');

  // Outer aisle walls and their ceilings.
  addWallX(triangles, W, -L, L, 0, d.archSpring, [], wall, 'aisle-outer');
  addWallX(triangles, -W, -L, L, 0, d.archSpring, [], wall, 'aisle-outer');
  // Aisle and narthex ceilings are vaults, not wall revetment. Paul describes
  // the ceilings as gold mosaic. The proxy for that is mosaic_plaster_proxy,
  // not marble. First pass had them as marble; that assignment was wrong.
  addQuad(triangles, [nave, d.archSpring, -L], [W, d.archSpring, -L], [W, d.archSpring, L], [nave, d.archSpring, L], 'mosaic_plaster_proxy', 'aisle-ceiling');
  addQuad(triangles, [-W, d.archSpring, -L], [-nave, d.archSpring, -L], [-nave, d.archSpring, L], [-W, d.archSpring, L], 'mosaic_plaster_proxy', 'aisle-ceiling');

  // Gallery floors. Holes where the piers come through.
  const holes = pierHoles(d);
  addFloorWithHoles(triangles, nave, W, -L, L, d.galleryFloor, holes, floorMat, 'gallery-floor');
  addFloorWithHoles(triangles, -W, -nave, -L, L, d.galleryFloor, holes, floorMat, 'gallery-floor');

  // Colonnades. Piers occupy the corner ranges, so those stretches of wall
  // are the pier faces instead of a second coplanar wall.
  const pierZ = d.pierEW / 2;
  const segments = [
    { z0: -L, z1: -d.halfDomeEW - pierZ, nGaps: 4, nCols: 3 },
    { z0: -d.halfDomeEW + pierZ, z1: d.halfDomeEW - pierZ, nGaps: 7, nCols: 6 },
    { z0: d.halfDomeEW + pierZ, z1: L, nGaps: 4, nCols: 3 },
  ];
  for (const x of [nave, -nave]) {
    for (const seg of segments) {
      addWallX(
        triangles,
        x,
        seg.z0,
        seg.z1,
        0,
        d.archSpring,
        colonnadeHoles(seg.z0, seg.z1, seg.nGaps, seg.nCols),
        stone,
        'colonnade',
      );
    }
  }

  // Tympana: the north and south walls of the upper bay, arch spring to dome spring.
  addQuad(
    triangles,
    [nave, d.archSpring, -d.halfDomeEW],
    [nave, d.archSpring, d.halfDomeEW],
    [nave, d.domeSpring, d.halfDomeEW],
    [nave, d.domeSpring, -d.halfDomeEW],
    stone,
    'tympanum',
  );
  addQuad(
    triangles,
    [-nave, d.archSpring, -d.halfDomeEW],
    [-nave, d.domeSpring, -d.halfDomeEW],
    [-nave, d.domeSpring, d.halfDomeEW],
    [-nave, d.archSpring, d.halfDomeEW],
    stone,
    'tympanum',
  );

  addPiers(triangles, d);
  addDome(triangles, d);
  addSemidome(triangles, d, 1);
  addSemidome(triangles, d, -1);
  addApse(triangles, d);
  addChancel(triangles, d);
  addWindows(triangles, d);
  return triangles;
}

/**
 * Cathedral object the ray tracer already accepts, plus the volume ledger.
 * `listener` and each source are liturgical {east, north, up}.
 * occupancy is 0..1, the fraction of nave and aisle floor covered by a
 * standing congregation. 0 is the empty museum, which is the 2000 check.
 */
export function buildHagiaSophia(options = {}) {
  const dims = derivedDimensions();
  const ledger = volumeLedger(dims);
  const triangles = buildTriangles(dims, options);
  let totalArea = 0;
  for (const tri of triangles) totalArea += tri.area;

  const listenerLit = options.listener || { east: 0, north: 0, up: 1.2 };
  const sources = options.sources || [];
  const zones = sources.map((src, index) => ({
    id: src.id || `source_${index}`,
    index,
    label: src.label || src.id || `source_${index}`,
    pos: liturgicalToEngine(src.east, src.north, src.up ?? 1.5),
    spread: src.spread || [0.25, 0.3, 0.25],
  }));

  return {
    params: {
      damping: options.damping ?? 1,
      scattering: options.scattering ?? 1,
      furnish: { dryAir: Boolean(options.dryAir) },
      occupancy: options.occupancy ?? 0,
      carpet: Boolean(options.carpet),
    },
    materials: HAGIA_MATERIALS,
    triangles,
    edges: [],
    bounds: {
      minX: -dims.halfNaosWidth,
      maxX: dims.halfNaosWidth,
      minY: 0,
      maxY: dims.crown,
      minZ: -dims.halfNaosLength - dims.narthexDepth,
      maxZ: dims.halfNaosLength + dims.apseRadius,
    },
    volume: ledger.total,
    totalArea,
    meanFreePath: (4 * ledger.total) / Math.max(1, totalArea),
    zones,
    listener: {
      pos: liturgicalToEngine(listenerLit.east, listenerLit.north, listenerLit.up ?? 1.2),
    },
    ledger,
    dims,
    windowSchedule: WINDOW_SCHEDULE,
  };
}
