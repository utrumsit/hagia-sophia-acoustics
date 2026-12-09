/**
 * Unit geometries for instanced organ pipes.
 *
 * A pipe is assembled from a few instanced parts so that one geometry serves every size:
 * parts whose proportions follow the pipe diameter (mouth, top rim, bell) are scaled
 * uniformly by the radius; the parts between them (foot cone, body tube, resonator) are
 * stretched to the remaining length.
 *
 * All parts stand on the +Y axis with the mouth facing +Z. Metal parts carry UVs with
 * U = 0..1 once around the pipe (seam at the back) and V in unit heights; wood parts
 * carry UVs in unit widths. The pipe materials rescale V (and U for wood) per instance,
 * so the texture density stays constant from the smallest pipe to the largest.
 *
 * Vertex colours darken the inside of mouths, bores and bells: with a metalness of 1
 * the colour is the reflectance, so near-black reads as a shadowed interior.
 */

import * as THREE from 'three';
import { GeoBuilder } from './organ-geo-builder.js';

// Proportions of the uniformly scaled flue parts, in pipe radii.
export const FLUE_MOUTH_BELOW = 1.5;    // mouth section extends this far below the lower lip
export const FLUE_MOUTH_ABOVE = 2.7;    // ... and this far above it
export const FLUE_TOP_SECTION = 1.2;    // length of the rim section at the top
export const FLUE_NECK_RADIUS = 0.85;   // foot radius where it meets the mouth section (keeps the foot taper going)
const EAR_THICKNESS = 0.022;            // sheet thickness of the ears, in pipe radii
export const FLUE_TOE_RADIUS = 0.25;    // foot radius at the toe

export const MOUTH_HALF_ANGLE = 0.72;   // half the mouth width, as an angle on the body
export const MOUTH_CUT_UP = 0.4;        // mouth height (cut-up)

export const TRUMPET_BELL_LENGTH = 3.4; // bell section length, in bell radii
export const TRUMPET_NECK_RADIUS = 0.5;  // resonator radius where the flare begins
export const TRUMPET_ROOT_RADIUS = 0.16;

export const WOOD_CAP_HEIGHT = 0.6;     // cap board below a wooden mouth, in pipe widths

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Angles from -PI (back) through 0 (front) to +PI, with samples exactly at +-phi. */
function mouthAngles(nFront, nBack, phi) {
  const half = Math.max(2, Math.round(nBack / 2));
  const list = [];
  for (let k = 0; k < half; k++) list.push(-Math.PI + ((Math.PI - phi) * k) / half);
  for (let k = 0; k < nFront; k++) list.push(-phi + (2 * phi * k) / nFront);
  for (let k = 0; k < half; k++) list.push(phi + ((Math.PI - phi) * k) / half);
  return { list, iLeft: half, iRight: half + nFront };
}

const metalUv = (angles, ys) => (i, j) => {
  const n = angles.length;
  const u = i >= n ? 1 : (angles[i] + Math.PI) / (Math.PI * 2);
  return [u, ys[j]];
};

/** Conical foot: toe at y = 0, neck (radius FLUE_NECK_RADIUS) at y = 1. */
export function createFlueFootGeometry(segments = 24) {
  const b = new GeoBuilder();
  const profile = [[FLUE_TOE_RADIUS * 0.7, 0], [FLUE_TOE_RADIUS, 0.012], [FLUE_NECK_RADIUS, 1]];
  b.revolve(profile, 0, 0, 0, {
    segments,
    thetaStart: -Math.PI,
    uv: (i, j) => [i / segments, profile[j][1]],
  });
  return b.build({ tangents: true });
}

/** Body tube: radius 1, y = 0..1, with a slightly proud solder seam down the back. */
export function createFlueBodyGeometry(segments = 32, withSeam = true) {
  const b = new GeoBuilder();
  const profile = [[1, 0], [1, 1]];
  b.revolve(profile, 0, 0, 0, {
    segments,
    thetaStart: -Math.PI,
    uv: (i, j) => [i / segments, profile[j][1]],
  });
  if (withSeam) {
    const z = -1.012;
    b.quad(V3(0.035, 0, z), V3(-0.035, 0, z), V3(-0.035, 1, z), V3(0.035, 1, z), {
      color: 0.72,
      uvs: [[0, 0], [0.01, 0], [0.01, 1], [0, 1]],
    });
  }
  return b.build({ tangents: true });
}

/**
 * Mouth section, y = -FLUE_MOUTH_BELOW .. +FLUE_MOUTH_ABOVE around the lower lip at y = 0.
 *
 * The front of the tube is pressed flat toward the mouth: below it the flat narrows
 * downward into the foot (lower lip), above it it narrows upward into a bay-leaf shaped
 * upper lip. The mouth itself is an open slot between the two, backed by a dark chamber
 * with the languid visible just inside the lower lip.
 */
export function createFlueMouthGeometry({ front = 10, back = 22, detail = 1 } = {}) {
  const b = new GeoBuilder();
  const phi = MOUTH_HALF_ANGLE;
  const zm = Math.cos(phi);
  const w = Math.sin(phi);
  const c = MOUTH_CUT_UP;
  const A = FLUE_MOUTH_BELOW;
  const B = FLUE_MOUTH_ABOVE;
  const lowerLeaf = 1.15;
  const upperLeaf = 1.95;
  const { list: angles, iLeft, iRight } = mouthAngles(front, back, phi);

  const radiusAt = (y) => (y < 0 ? 1 + (1 - FLUE_NECK_RADIUS) * (y / A) : 1);
  const flatAt = (y) => {
    if (y <= 0) {
      const t = Math.min(1, -y / lowerLeaf);
      return radiusAt(y) - (1 - zm) * Math.pow(1 - t, 1.6);
    }
    const t = Math.min(1, Math.max(0, (y - c) / upperLeaf));
    return 1 - (1 - zm) * Math.pow(1 - t, 1.6);
  };
  // The flat is blended into the round wall over a short distance; a hard intersection
  // would cross the quads diagonally and shade as a staircase.
  // The blend shrinks with the depth of the flat, so the section is exactly round where
  // it meets the foot and the body.
  const point = (th, y) => {
    const r = radiusAt(y);
    const round = r * Math.cos(th);
    const flat = flatAt(y);
    const blend = Math.min(0.04, (r - flat) * 1.5);
    if (blend < 1e-4) return V3(r * Math.sin(th), y, Math.min(round, flat));
    const h = Math.max(blend - Math.abs(round - flat), 0) / blend;
    return V3(r * Math.sin(th), y, Math.min(round, flat) - h * h * blend * 0.25);
  };
  const rings = (ys) => angles.map((th) => ys.map((y) => point(th, y)));

  const lowerYs = detail >= 1
    ? [-A, -lowerLeaf, -0.85, -0.55, -0.3, -0.12, 0]
    : [-A, -lowerLeaf, -0.6, -0.2, 0];
  const upperYs = detail >= 1
    ? [c, c + 0.08, c + 0.3, c + 0.6, c + 0.9, c + 1.2, c + 1.5, c + 1.75, c + upperLeaf, B]
    : [c, c + 0.3, c + 0.8, c + 1.4, c + upperLeaf, B];

  b.grid(rings(lowerYs), { closeI: true, crease: 32, uv: metalUv(angles, lowerYs) });
  b.grid(rings(upperYs), { closeI: true, crease: 32, uv: metalUv(angles, upperYs) });

  // Band beside and behind the mouth opening (two arcs, back seam to each mouth corner).
  const bandYs = [0, c];
  const radial = (list) => (i) => V3(Math.sin(list[i]), 0, Math.cos(list[i]));
  const leftAngles = angles.slice(0, iLeft + 1);
  const rightAngles = [...angles.slice(iRight), Math.PI];
  for (const list of [leftAngles, rightAngles]) {
    b.grid(list.map((th) => bandYs.map((y) => V3(Math.sin(th), y, Math.cos(th)))), {
      normal: radial(list),
      uv: (i, j) => [(list[i] + Math.PI) / (Math.PI * 2), bandYs[j]],
    });
  }

  // Inside the mouth: lip edges (sheet thickness), languid, and a dark chamber.
  const zLip = zm - 0.07;
  const zBack = zm - 0.75;
  const dark = 0.02;
  b.quad(V3(-w, c, zLip), V3(w, c, zLip), V3(w, c, zm), V3(-w, c, zm), { color: 0.85 });       // upper lip edge
  b.quad(V3(-w, 0, zm), V3(w, 0, zm), V3(w, 0, zm - 0.045), V3(-w, 0, zm - 0.045), { color: 0.9 }); // lower lip edge
  b.quad(V3(-w, -0.02, zLip), V3(w, -0.02, zLip), V3(w, -0.02, zBack), V3(-w, -0.02, zBack), { color: 0.22 }); // languid
  b.quad(V3(-w, -0.16, zm), V3(w, -0.16, zm), V3(w, -0.16, zLip), V3(-w, -0.16, zLip), { color: dark }); // windway
  b.quad(V3(-w, -0.02, zBack), V3(w, -0.02, zBack), V3(w, c, zBack), V3(-w, c, zBack), { color: dark }); // back
  b.quad(V3(-w, -0.16, zm), V3(-w, -0.16, zBack), V3(-w, c, zBack), V3(-w, c, zm), { color: dark });   // left
  b.quad(V3(w, -0.16, zBack), V3(w, -0.16, zm), V3(w, c, zm), V3(w, c, zBack), { color: dark });       // right
  b.quad(V3(-w, c, zBack), V3(w, c, zBack), V3(w, c, zLip), V3(-w, c, zLip), { color: dark });         // roof

  return b.build({ tangents: true });
}

/** Ears: the two small plates soldered either side of the mouth of larger pipes. */
export function createFlueEarsGeometry() {
  const b = new GeoBuilder();
  const zm = Math.cos(MOUTH_HALF_ANGLE);
  const w = Math.sin(MOUTH_HALF_ANGLE);
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? w : -w - EAR_THICKNESS;
    b.box(x0, x0 + EAR_THICKNESS, -0.22, MOUTH_CUT_UP + 0.28, zm - 0.05, zm + 0.3, { color: 0.96 });
  }
  return b.build({ tangents: true });
}

/**
 * Top rim section, y = -FLUE_TOP_SECTION .. 0: outer wall, the cut edge of the metal, and
 * the bore fading to black a little way down.
 */
export function createFlueTopGeometry(segments = 32) {
  const b = new GeoBuilder();
  const profile = [[1, -FLUE_TOP_SECTION], [1, 0], [0.945, 0], [0.945, -0.5], [0.945, -1.7]];
  const shade = [1, 1, 0.9, 0.3, 0.03];
  b.revolve(profile, 0, 0, 0, {
    segments,
    thetaStart: -Math.PI,
    color: (i, j) => shade[j],
    uv: (i, j) => [i / segments, profile[j][1]],
  });
  const ring = [];
  for (let k = 0; k <= segments; k++) {
    const th = (k / segments) * Math.PI * 2;
    ring.push(V3(Math.sin(th) * 0.945, -1.7, Math.cos(th) * 0.945));
  }
  b.fan(ring, V3(0, -1.7, 0), V3(0, 1, 0), { color: 0.02 });
  return b.build({ tangents: true });
}

/** Reed boot: a plain cylinder with a shouldered top, y = 0..1, radius 1. */
export function createReedBootGeometry(segments = 16) {
  const b = new GeoBuilder();
  const profile = [[0.9, 0], [1, 0.02], [1, 0.84], [0.82, 0.94], [0.34, 1]];
  b.revolve(profile, 0, 0, 0, { segments, thetaStart: -Math.PI, uv: (i, j) => [i / segments, profile[j][1]] });
  return b.build({ tangents: true });
}

/** Upright conical reed resonator, y = 0..1, radius 1 at the open top. */
export function createReedResonatorGeometry(segments = 20) {
  const b = new GeoBuilder();
  const profile = [[0.15, 0], [1, 1], [0.95, 1], [0.6, 0.55]];
  const shade = [1, 1, 0.8, 0.03];
  b.revolve(profile, 0, 0, 0, {
    segments,
    thetaStart: -Math.PI,
    crease: 50,
    color: (i, j) => shade[j],
    uv: (i, j) => [i / segments, profile[j][1]],
  });
  const ring = [];
  for (let k = 0; k <= segments; k++) {
    const th = (k / segments) * Math.PI * 2;
    ring.push(V3(Math.sin(th) * 0.6, 0.55, Math.cos(th) * 0.6));
  }
  b.fan(ring, V3(0, 0.55, 0), V3(0, 1, 0), { color: 0.02 });
  return b.build({ tangents: true });
}

/** Trumpet resonator cone between the root (y = 0) and the bell section (y = 1). */
export function createTrumpetConeGeometry(segments = 24) {
  const b = new GeoBuilder();
  const profile = [[TRUMPET_ROOT_RADIUS, 0], [TRUMPET_NECK_RADIUS, 1]];
  b.revolve(profile, 0, 0, 0, { segments, thetaStart: -Math.PI, uv: (i, j) => [i / segments, profile[j][1]] });
  return b.build({ tangents: true });
}

/**
 * Trumpet bell, y = -TRUMPET_BELL_LENGTH .. 0 with the lip (radius 1) at y = 0: flared
 * outer wall, rolled rim, and the inside of the resonator running back into darkness.
 * The dark inside is vertex colour on a metal: it stands for the unlit bore.
 */
export function createTrumpetBellGeometry(segments = 28) {
  const b = new GeoBuilder();
  const L = TRUMPET_BELL_LENGTH;
  const n = TRUMPET_NECK_RADIUS;
  // The flare tightens toward the lip, as a spun trumpet bell does.
  const profile = [
    [n, -L], [n + 0.03, -2.5], [n + 0.09, -1.7], [0.68, -1.05], [0.79, -0.55], [0.89, -0.24], [0.96, -0.07], [1, 0],
    [1.04, 0.03], [1.03, 0.07], [0.985, 0.06],
    [0.94, -0.06], [0.85, -0.3], [0.74, -0.7], [0.62, -1.3], [n, -2.3], [n - 0.05, -L], [0.02, -7.5],
  ];
  const shade = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.92, 0.78, 0.6, 0.4, 0.2, 0.08, 0.01];
  b.revolve(profile, 0, 0, 0, {
    segments,
    thetaStart: -Math.PI,
    crease: 50,
    color: (i, j) => shade[j],
    uv: (i, j) => [i / segments, profile[j][1]],
  });
  return b.build({ tangents: true });
}

/** Turned ferrule where a horizontal trumpet leaves the case, y = 0..1.2, bore radius 1. */
export function createTrumpetSocketGeometry(segments = 16) {
  const b = new GeoBuilder();
  const profile = [[1.9, 0], [1.9, 0.18], [1.55, 0.3], [1.55, 0.5], [1.75, 0.58], [1.75, 0.7], [1.25, 0.82], [1.25, 1.1], [1.02, 1.2]];
  b.revolve(profile, 0, 0, 0, { segments, thetaStart: -Math.PI, uv: (i, j) => [i / segments, profile[j][1]] });
  return b.build({ tangents: true });
}

/** Square wooden pipe body: 1 x 1 in section, y = 0..1, closed top and bottom. */
export function createWoodBodyGeometry() {
  const b = new GeoBuilder();
  b.box(-0.5, 0.5, 0, 1, -0.5, 0.5, { grain: 'y' });
  return b.build({ tangents: true });
}

/** Turned wooden foot, y = 0..1, widths relative to the pipe width. */
export function createWoodFootGeometry(segments = 12) {
  const b = new GeoBuilder();
  const profile = [[0.13, 0], [0.17, 0.04], [0.2, 0.86], [0.29, 0.93], [0.29, 1]];
  b.revolve(profile, 0, 0, 0, { segments, uv: (i, j) => [(i / segments) * 1.2, profile[j][1]] });
  return b.build({ tangents: true });
}

/**
 * Wooden pipe mouth, placed with y = 0 at the lower lip on the front face (z = 0.5):
 * cap board below, the dark slot, and the chamfered upper lip above it.
 */
export function createWoodMouthGeometry() {
  const b = new GeoBuilder();
  const zf = 0.5;
  b.box(-0.5, 0.5, -WOOD_CAP_HEIGHT, -0.02, zf, zf + 0.075, { grain: 'x', color: 0.92, faces: 'xXyYZ' });
  b.quad(V3(-0.41, 0, zf + 0.004), V3(0.41, 0, zf + 0.004), V3(0.41, 0.27, zf + 0.004), V3(-0.41, 0.27, zf + 0.004), { color: 0.02 });
  // Chamfer of the upper lip, lighter where the cut exposes fresh wood toward the edge.
  b.quad(V3(-0.41, 0.27, zf + 0.004), V3(0.41, 0.27, zf + 0.004), V3(0.41, 0.66, zf + 0.002), V3(-0.41, 0.66, zf + 0.002), { color: 1.18 });
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 0.41 : -0.5;
    b.box(x0, x0 + 0.09, -0.02, 0.7, zf, zf + 0.03, { grain: 'y', color: 0.95, faces: 'xXYZ' });
  }
  return b.build({ tangents: true });
}

/** Stopper handle standing out of the top of a stopped wooden pipe, y = 0 upward. */
export function createWoodStopperGeometry(segments = 10) {
  const b = new GeoBuilder();
  b.box(-0.4, 0.4, 0, 0.05, -0.4, 0.4, { grain: 'x', color: 0.8, faces: 'xXYzZ' });
  const profile = [[0.1, 0.05], [0.1, 0.32], [0.17, 0.4], [0.2, 0.5], [0.13, 0.6], [0.02, 0.63]];
  b.revolve(profile, 0, 0, 0, { segments, color: 0.85, uv: (i, j) => [(i / segments) * 0.6, profile[j][1]] });
  return b.build({ tangents: true });
}
