/**
 * Console3D: the organist's console on the west gallery.
 *
 * A detached two-manual console in the 19th-century French manner: oak frame-and-panel
 * carcase, stop knobs on stepped terraces either side of the manuals, a music desk
 * recessed between the terraces, a brass rack lamp, a concave radiating pedalboard,
 * a balanced swell shoe, iron combination pedals, a bench, and the parapet of the
 * small tribune the console stands on.
 *
 * Local frame: the group origin is on the gallery deck at (0, loftY, 4.95). +Z points
 * toward the organist and the nave, -Z toward the organ case. Units are meters.
 *
 * Rendering structure:
 *  - all static joinery is merged into one mesh per material;
 *  - manual keys and pedals are InstancedMesh (one per key shape), animated by
 *    rewriting instance matrices, with feedback through the instance colour;
 *  - each drawknob is a small group (turned body + porcelain face) so it can slide.
 *
 * Public API (used by main.js): setKeyState, setAllKeysUp, setStopState, setStops,
 * setSheetMusic, setSheetTime, setSwell, pickInteractive, setHoverTarget, update, dispose.
 */

import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { STOP_CATALOG } from '../pipe-layout.js';
import { createOakWoodTextures } from './textures.js';
import { createSheetMusic } from './sheet-music.js';

// ---------------------------------------------------------------------------
// Tuning constants (the numbers an integrator is most likely to retune)
// ---------------------------------------------------------------------------

/**
 * Default bench camera. main.js offsets this by (0, +0.14, +0.26) for the eye and
 * (0, +0.14, -0.18) for the target, which puts the eye about 1.47 m above the deck,
 * just behind a seated organist's head, looking at the foot of the music desk.
 */
export const CONSOLE_BENCH_CAMERA = {
  pos: [0, 8.73, 5.91],
  lookAt: [0, 8.33, 5.18],
};

// Rack lamp: one shadow-casting spot inside the shade, aimed down at the keys.
// Intensity is in candela (three.js physical units): 1 cd at 0.6 m gives ~2.8 lux-equivalent.
const LAMP_COLOR = 0xffd4a3;          // warm incandescent
const LAMP_INTENSITY = 0.7;           // spot intensity (cd)
const LAMP_DISTANCE = 4.5;            // cutoff distance (m)
const LAMP_DECAY = 2;                 // physical inverse-square falloff
const LAMP_ANGLE = 1.28;              // half-angle of the cone (rad); wide so the stop terraces catch spill
const LAMP_PENUMBRA = 1.0;            // fully soft cone edge; also evens out the light on the music
const LAMP_SHADOW_MAP_SIZE = 2048;
const LAMP_SHADE_GLOW = 1.8;          // emissive strength of the inside of the shade (blooms slightly)
const LAMP_BULB_GLOW = 4.0;           // emissive strength of the tubular bulb
// Stand-in for light bounced off the lit page and keys onto the terraces (no shadows).

// Albedo of the pale surfaces (sRGB hex; linear values in comments)
const IVORY_COLOR = 0xe3dbc5;         // ~0.75 linear, slightly warm
const PORCELAIN_COLOR = '#e4ddcb';    // ~0.72 linear

// Interaction feedback, expressed as albedo multipliers (no emissive)
const KEY_HOVER_GAIN = 1.1;           // hovered natural
const SHARP_HOVER_GAIN = 2.6;         // hovered sharp (ebony is so dark it needs a larger factor)
const KEY_DOWN_GAIN = 0.86;           // a held key sits in the shadow of its neighbours
const KNOB_FACE_REST = 0.5;           // porcelain multiplier for a stop that is pushed in: clearly duller than a drawn one
const KNOB_FACE_DRAWN = 1.0;          // porcelain multiplier for a drawn stop (it stands out into the light)
const KNOB_FACE_DRAWN_LIFT = 0.16;    // and a little of its own light, so in or out reads at a glance from the bench
const KNOB_HOVER_EMISSIVE = 0.05;     // faint lift on the hovered knob body

// Oak UVs are meters / WOOD_TILE_METERS (1 m, grain along V). Furniture reads better with a
// finer figure than building timber, so console joinery scales the shared texture up.
const WOOD_UV_SCALE = 2.0;

// ---------------------------------------------------------------------------
// Console dimensions (local meters)
// ---------------------------------------------------------------------------

const DEG = Math.PI / 180;

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);
// Sharp centre offsets relative to the gap between the two neighbouring naturals
const BLACK_OFFSET_FRAC = { 1: -0.09, 3: 0.09, 6: -0.10, 8: 0.0, 10: 0.10 };

const KEY_PITCH = 0.0232;       // natural key spacing
const KEY_WIDTH = 0.0218;
const KEY_LEN = 0.245;          // pivot to nose
const KEY_THICK = 0.016;
const KEY_DIP = 0.010;          // travel at the nose
const SHARP_Z0 = 0.110;         // sharp body, measured from the pivot
const SHARP_Z1 = 0.195;
const SHARP_H = 0.0125;
const SHARP_W = 0.0118;
const MANUAL_HALF = 18 * KEY_PITCH; // 0.4176

const GREAT = { topY: 0.810, pivotZ: 0.085 };   // nose at z = 0.330
const SWELL = { topY: 0.878, pivotZ: -0.023 };  // nose at z = 0.222

const KEYBED_TOP = 0.750;
const SIDE_X = 0.864;           // inner face of the carcase sides
const SIDE_T = 0.036;
const CARCASE_BACK = -0.60;
const SIDE_FRONT = 0.44;

// Stop terraces
const JAMB_X0 = 0.475;          // inner end (beside the key cheeks)
const JAMB_ANGLE = 30 * DEG;    // terraces turn inward toward the player
const NAME_Z = 0.085;           // nameboard plane; the lowest terrace riser starts here
const TIER_RISE = 0.100;
const TIER_TREAD = 0.075;
const TIER_Y0 = 0.905;          // foot of the lowest riser
const TREAD_T = 0.012;
const TOP_Y = TIER_Y0 + 3 * TIER_RISE - TREAD_T; // underside of the top board (1.193)
const KNOB_PITCH = 0.086;
const KNOB_U0 = 0.132;
const KNOB_TRAVEL = 0.055;         // longer than a real drawknob's, so a drawn stop visibly stands proud
const KNOB_SCALE = 1.13;        // head diameter 62 mm: large, as on French consoles, and readable from the bench

// Pedalboard (32 notes, concave and radiating)
const PED = {
  heelZ: 0.80, refZ: 0.27, len: 0.79, pitch: 0.0615,
  radiateR: 2.6, concaveR: 2.59, topY: 0.082, barW: 0.022, barH: 0.042, dip: -0.036,
};

// Stop layout: side, terrace tier (0 = lowest) and slot along the tier (0 = nearest the keys).
const DEFAULT_STOPS = [
  { id: 'great_montre16', division: 'great', name: "Montre 16'", shortName: 'Montre', foot: '16', reed: false, side: 'left', tier: 0, slot: 0 },
  { id: 'great_principal8', division: 'great', name: "Principal 8'", shortName: 'Principal', foot: '8', reed: false, side: 'left', tier: 0, slot: 1 },
  { id: 'great_trompette8', division: 'great', name: "Trompette 8'", shortName: 'Trompette', foot: '8', reed: true, side: 'left', tier: 0, slot: 2 },
  { id: 'pedal_soubasse32', division: 'pedal', name: "Soubasse 32'", shortName: 'Soubasse', foot: '32', reed: false, side: 'left', tier: 1, slot: 0 },
  { id: 'pedal_contrebasse16', division: 'pedal', name: "Contrebasse 16'", shortName: 'Contrebasse', foot: '16', reed: false, side: 'left', tier: 1, slot: 1 },
  { id: 'pedal_soubasse16', division: 'pedal', name: "Soubasse 16'", shortName: 'Soubasse', foot: '16', reed: false, side: 'left', tier: 1, slot: 2 },
  { id: 'pedal_principal8', division: 'pedal', name: "Principal 8'", shortName: 'Principal', foot: '8', reed: false, side: 'left', tier: 2, slot: 0 },
  { id: 'pedal_bombarde16', division: 'pedal', name: "Bombarde 16'", shortName: 'Bombarde', foot: '16', reed: true, side: 'left', tier: 2, slot: 1 },

  { id: 'great_flute8', division: 'great', name: "Flûte Harm. 8'", shortName: 'Flûte Harm.', foot: '8', reed: false, side: 'right', tier: 0, slot: 0 },
  { id: 'great_prestant4', division: 'great', name: "Prestant 4'", shortName: 'Prestant', foot: '4', reed: false, side: 'right', tier: 0, slot: 1 },
  { id: 'great_doublette2', division: 'great', name: "Doublette 2'", shortName: 'Doublette', foot: '2', reed: false, side: 'right', tier: 0, slot: 2 },
  { id: 'great_pleinjeu', division: 'great', name: 'Plein-Jeu IV', shortName: 'Plein-Jeu', foot: 'IV', reed: false, side: 'right', tier: 0, slot: 3 },
  { id: 'swell_bourdon8', division: 'swell', name: "Bourdon 8'", shortName: 'Bourdon', foot: '8', reed: false, side: 'right', tier: 1, slot: 0 },
  { id: 'swell_gambe8', division: 'swell', name: "Viole Gambe 8'", shortName: 'Viole Gambe', foot: '8', reed: false, side: 'right', tier: 1, slot: 1 },
  { id: 'swell_celeste8', division: 'swell', name: "Voix Céleste 8'", shortName: 'Voix Céleste', foot: '8', reed: false, side: 'right', tier: 1, slot: 2 },
  { id: 'swell_flute4', division: 'swell', name: "Flûte Oct. 4'", shortName: 'Flûte Oct.', foot: '4', reed: false, side: 'right', tier: 2, slot: 0 },
  { id: 'swell_hautbois8', division: 'swell', name: "Hautbois 8'", shortName: 'Hautbois', foot: '8', reed: true, side: 'right', tier: 2, slot: 1 },
];

// Division shown on the label plate at the inner end of each terrace tier
const TIER_DIVISIONS = {
  left: ['great', 'pedal', 'pedal'],
  right: ['great', 'swell', 'swell'],
};

const COMBINATION_PEDALS = [
  'Tir. G.O.', 'Tir. Récit', 'Anches Péd.', 'Octaves gr.',
  'Anches G.O.', 'Anches Réc.', 'Copula', 'Trémolo',
];

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function normalizeManual(manual) {
  const m = String(manual || 'great').toLowerCase();
  if (m.startsWith('sw') || m.startsWith('rec')) return 'swell';
  if (m.startsWith('ped')) return 'pedal';
  return 'great';
}

/** Rotates (X, then Y, then Z) and translates a geometry in place; returns it. */
function tx(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  return geo;
}

const AXIS_INDEX = { x: 0, y: 1, z: 2 };

/**
 * Box-projects UVs in meters: each vertex is projected along the dominant axis of its
 * normal, with V running along the grain axis. 'auto' takes the longest bounding-box axis,
 * which is how a joiner would cut the board.
 */
function applyBoxUV(geo, { grain = 'auto', scale = 1, offset = null } = {}) {
  const pos = geo.attributes.position;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nor = geo.attributes.normal;
  let g = AXIS_INDEX[grain];
  if (g === undefined) {
    geo.computeBoundingBox();
    const s = geo.boundingBox.getSize(new THREE.Vector3());
    g = s.x >= s.y && s.x >= s.z ? 0 : (s.y >= s.z ? 1 : 2);
  }
  const ou = offset ? offset[0] : 0;
  const ov = offset ? offset[1] : 0;
  const uv = new Float32Array(pos.count * 2);
  const p = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    const ax = nx >= ny && nx >= nz ? 0 : (ny >= nz ? 1 : 2);
    let u;
    let v;
    if (ax === g) {
      u = p[(g + 1) % 3];
      v = p[(g + 2) % 3];
    } else {
      v = p[g];
      u = p[3 - g - ax];
    }
    uv[i * 2] = u * scale + ou;
    uv[i * 2 + 1] = v * scale + ov;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/**
 * Box with every edge chamfered by `c` (44 flat-shaded triangles). The chamfers catch
 * the light, which is what makes a board read as a separate piece of timber.
 */
function chamferBox(w, h, d, c = 0.002) {
  const hx = w * 0.5;
  const hy = h * 0.5;
  const hz = d * 0.5;
  c = Math.max(0, Math.min(c, hx * 0.49, hy * 0.49, hz * 0.49));
  const out = [];
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const N = new THREE.Vector3();
  const M = new THREE.Vector3();
  const tri = (a, b, cc) => {
    A.fromArray(a); B.fromArray(b); C.fromArray(cc);
    N.subVectors(B, A).cross(M.subVectors(C, A));
    M.copy(A).add(B).add(C);
    if (N.dot(M) < 0) out.push(...a, ...cc, ...b);
    else out.push(...a, ...b, ...cc);
  };
  const quad = (a, b, cc, dd) => { tri(a, b, cc); tri(a, cc, dd); };
  const px = (sx, sy, sz) => [sx * hx, sy * (hy - c), sz * (hz - c)];
  const py = (sx, sy, sz) => [sx * (hx - c), sy * hy, sz * (hz - c)];
  const pz = (sx, sy, sz) => [sx * (hx - c), sy * (hy - c), sz * hz];
  for (const s of [-1, 1]) {
    quad(px(s, -1, -1), px(s, 1, -1), px(s, 1, 1), px(s, -1, 1));
    quad(py(-1, s, -1), py(1, s, -1), py(1, s, 1), py(-1, s, 1));
    quad(pz(-1, -1, s), pz(1, -1, s), pz(1, 1, s), pz(-1, 1, s));
  }
  if (c > 0) {
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        quad(py(-1, a, b), py(1, a, b), pz(1, a, b), pz(-1, a, b)); // edges along X
        quad(px(a, -1, b), px(a, 1, b), pz(a, 1, b), pz(a, -1, b)); // edges along Y
        quad(px(a, b, -1), px(a, b, 1), py(a, b, 1), py(a, b, -1)); // edges along Z
        for (const cz of [-1, 1]) tri(px(a, b, cz), py(a, b, cz), pz(a, b, cz));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a 2D shape to a total thickness `depth` (centred on Z) with rounded edges of
 * radius `bevel` that stay inside the nominal outline. Normals are smoothed across the
 * bevel but kept crisp at real corners.
 */
function bevelExtrude(shape, depth, bevel = 0, { segments = 2, curveSegments = 8, crease } = {}) {
  const core = Math.max(1e-5, depth - 2 * bevel);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: core,
    steps: 1,
    curveSegments,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: segments,
  });
  geo.translate(0, 0, -core * 0.5);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  // A single-segment bevel is a 45 degree chamfer and should stay faceted
  return toCreasedNormals(geo, crease ?? (segments <= 1 ? 30 * DEG : 50 * DEG));
}

/** Shape drawn in (z, y) and extruded along X (for side profiles). */
function profileZY(shape, width, bevel, opts) {
  const geo = bevelExtrude(shape, width, bevel, opts);
  geo.rotateY(-Math.PI * 0.5); // shape x -> +z, extrusion -> x
  return geo;
}

/** Vertical prism over a plan polygon given as [x, z] points, from y0 to y1. */
function prismXZ(points, y0, y1, bevel = 0, opts) {
  const shape = new THREE.Shape();
  points.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  shape.closePath();
  const geo = bevelExtrude(shape, y1 - y0, bevel, opts);
  geo.rotateX(-Math.PI * 0.5); // shape y -> -z, extrusion -> +y
  geo.translate(0, (y0 + y1) * 0.5, 0);
  return geo;
}

function polygonShape(points) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  shape.closePath();
  return shape;
}

function roundedRectShape(w, h, r) {
  const x = -w * 0.5;
  const y = -h * 0.5;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * Sweeps a moulding profile along a plan path with mitred corners.
 * path: [x, z] points; the moulding projects to the right of the direction of travel
 * (seen from above with +Z toward the viewer). profile: [out, up] points listed so the
 * timber is on the left of the profile's direction of travel.
 * UVs: U along the profile, V along the run (the grain direction).
 */
function sweepMoulding(path, profile, { closed = false, uvScale = 1, uvOffset = 0 } = {}) {
  const n = path.length;
  const segCount = closed ? n : n - 1;
  const rights = [];
  const lens = [];
  for (let k = 0; k < segCount; k++) {
    const a = path[k];
    const b = path[(k + 1) % n];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    rights.push([-dz / len, dx / len]);
    lens.push(len);
  }
  const mitre = [];
  for (let k = 0; k < n; k++) {
    const prev = closed ? rights[(k - 1 + segCount) % segCount] : (k > 0 ? rights[k - 1] : rights[0]);
    const next = closed ? rights[k % segCount] : (k < segCount ? rights[k] : rights[segCount - 1]);
    let mx = prev[0] + next[0];
    let mz = prev[1] + next[1];
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml; mz /= ml;
    const cosHalf = Math.max(0.25, mx * prev[0] + mz * prev[1]);
    mitre.push([mx / cosHalf, mz / cosHalf]);
  }
  const arc = [0];
  for (let j = 1; j < profile.length; j++) {
    arc.push(arc[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  }
  const pos = [];
  const uvs = [];
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const N = new THREE.Vector3();
  const T = new THREE.Vector3();
  const vert = (k, j) => {
    const kk = k % n;
    return [
      path[kk][0] + mitre[kk][0] * profile[j][0],
      profile[j][1],
      path[kk][1] + mitre[kk][1] * profile[j][0],
    ];
  };
  let run = 0;
  for (let k = 0; k < segCount; k++) {
    const r = rights[k];
    for (let j = 0; j < profile.length - 1; j++) {
      const du = profile[j + 1][1] - profile[j][1];
      const dout = profile[j + 1][0] - profile[j][0];
      N.set(r[0] * du, -dout, r[1] * du);
      const a = vert(k, j);
      const b = vert(k + 1, j);
      const c = vert(k + 1, j + 1);
      const d = vert(k, j + 1);
      const ua = [arc[j] * uvScale + uvOffset, run * uvScale];
      const ub = [arc[j] * uvScale + uvOffset, (run + lens[k]) * uvScale];
      const uc = [arc[j + 1] * uvScale + uvOffset, (run + lens[k]) * uvScale];
      const ud = [arc[j + 1] * uvScale + uvOffset, run * uvScale];
      A.fromArray(a); B.fromArray(b); C.fromArray(c);
      T.subVectors(B, A).cross(C.clone().sub(A));
      if (T.dot(N) >= 0) {
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
        uvs.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud);
      } else {
        pos.push(...a, ...c, ...b, ...a, ...d, ...c);
        uvs.push(...ua, ...uc, ...ub, ...ua, ...ud, ...uc);
      }
    }
    run += lens[k];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  return toCreasedNormals(geo, 40 * DEG);
}

/** Adds a quatrefoil opening (four overlapping lobes) to a shape. */
function addQuatrefoilHole(shape, cx, cy, d) {
  const r = d * 0.8;
  const half = 1.868; // each lobe is drawn between its intersections with its neighbours
  const hole = new THREE.Path();
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5;
    const ox = cx + d * Math.cos(a);
    const oy = cy + d * Math.sin(a);
    if (k === 0) hole.moveTo(ox + r * Math.cos(a - half), oy + r * Math.sin(a - half));
    hole.absarc(ox, oy, r, a - half, a + half, false);
  }
  hole.closePath();
  shape.holes.push(hole);
}

/**
 * Pierced Gothic arcade: a w x h board cut with a row of lancets and a quatrefoil over
 * each mullion. Used for the tribune parapet and, smaller, for the music desk.
 */
function traceryShape(w, h, { cell = 0.19, mullion = 0.055, foot = 0.06, spring = 0.56, foil = 0.03 } = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(w, 0);
  shape.lineTo(w, h);
  shape.lineTo(0, h);
  shape.closePath();
  const n = Math.max(2, Math.round(w / cell));
  const cw = w / n;
  const open = cw - mullion;
  const ys = h * spring;
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * cw;
    const x0 = cx - open * 0.5;
    const x1 = cx + open * 0.5;
    const ya = ys + open * 0.95;
    const hole = new THREE.Path();
    hole.moveTo(x0, foot);
    hole.lineTo(x1, foot);
    hole.lineTo(x1, ys);
    hole.quadraticCurveTo(x1, ys + open * 0.62, cx, ya);
    hole.quadraticCurveTo(x0, ys + open * 0.62, x0, ys);
    hole.closePath();
    shape.holes.push(hole);
  }
  const fy = Math.min(h - foil * 2.2, ys + open * 0.95 + foil * 1.4);
  for (let i = 1; i < n; i++) addQuatrefoilHole(shape, i * cw, fy, foil);
  return shape;
}

/** Thin plate whose front (+Z) face shows one rectangle of a texture atlas. */
function atlasPlate(w, h, t, rect, plain) {
  const geo = new THREE.BoxGeometry(w, h, t);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    if (i >= 16 && i < 20) {
      uv.setXY(i, rect.u0 + uv.getX(i) * (rect.u1 - rect.u0), rect.v0 + uv.getY(i) * (rect.v1 - rect.v0));
    } else {
      uv.setXY(i, plain.u, plain.v);
    }
  }
  return geo;
}

/** Slightly domed disc facing +Z, planar-mapped to one atlas cell. */
function domedDisc(radius, dome, rect, fill = 0.92, segments = 28) {
  const rings = [0.5, 1];
  const pos = [0, 0, dome];
  const uv = [(rect.u0 + rect.u1) * 0.5, (rect.v0 + rect.v1) * 0.5];
  const idx = [];
  for (const rr of rings) {
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      pos.push(x * radius, y * radius, dome * (1 - rr * rr));
      uv.push(
        rect.u0 + (0.5 + 0.5 * x * fill) * (rect.u1 - rect.u0),
        rect.v0 + (0.5 + 0.5 * y * fill) * (rect.v1 - rect.v0)
      );
    }
  }
  for (let s = 0; s < segments; s++) {
    const s1 = (s + 1) % segments;
    idx.push(0, 1 + s, 1 + s1);
    idx.push(1 + s, 1 + segments + s, 1 + segments + s1);
    idx.push(1 + s, 1 + segments + s1, 1 + s1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// Procedural textures owned by the console
// ---------------------------------------------------------------------------

function finishTexture(canvas, { color = true, repeat = false, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = anisotropy;
  return tex;
}

/** Plain dark oak used only when the shared texture library is unavailable. */
function createFallbackOakTexture() {
  const canvas = createCanvas(512, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(11);
  ctx.fillStyle = '#5a4230';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 520; i++) {
    const x = rng() * 512;
    ctx.strokeStyle = rng() < 0.5 ? 'rgba(30,18,10,0.16)' : 'rgba(150,112,70,0.10)';
    ctx.lineWidth = 0.6 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) ctx.lineTo(x + Math.sin(y * 0.02 + i) * 2.5, y);
    ctx.stroke();
  }
  return finishTexture(canvas, { repeat: true });
}

/**
 * Ivory grain: a near-white multiplier texture with the fine parallel lines of cut ivory
 * (running along V) and a little cloudy yellowing.
 */
function createIvoryTexture() {
  const canvas = createCanvas(256, 256);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(7);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const r = 30 + rng() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(214,196,150,0.10)');
    g.addColorStop(1, 'rgba(214,196,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  for (let i = 0; i < 170; i++) {
    const x = rng() * 256;
    ctx.strokeStyle = `rgba(150,128,92,${0.02 + rng() * 0.045})`;
    ctx.lineWidth = 0.5 + rng() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rng() - 0.5) * 6, 256);
    ctx.stroke();
  }
  return finishTexture(canvas, { repeat: true });
}

/** Pale maple-like wood for the pedal naturals, with wear polished into it. */
function createPedalWoodTexture() {
  const canvas = createCanvas(256, 512);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(23);
  ctx.fillStyle = '#b3936a';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 260; i++) {
    const x = rng() * 256;
    ctx.strokeStyle = rng() < 0.6
      ? `rgba(92,62,34,${0.05 + rng() * 0.12})`
      : `rgba(222,196,150,${0.05 + rng() * 0.10})`;
    ctx.lineWidth = 0.5 + rng() * 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 64) ctx.lineTo(x + Math.sin(y * 0.013 + i) * 3, y);
    ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const x = rng() * 256;
    const y = rng() * 512;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 50 + rng() * 60);
    g.addColorStop(0, 'rgba(70,48,28,0.14)');
    g.addColorStop(1, 'rgba(70,48,28,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 512);
  }
  return finishTexture(canvas, { repeat: true });
}

const ATLAS_W = 2048;
const ATLAS_H = 1024;
const SERIF = 'Georgia, "Times New Roman", serif';

function atlasRect(x, y, w, h) {
  return { u0: x / ATLAS_W, u1: (x + w) / ATLAS_W, v0: 1 - (y + h) / ATLAS_H, v1: 1 - y / ATLAS_H };
}

function fitFont(ctx, text, style, size, maxWidth) {
  ctx.font = `${style} ${size}px ${SERIF}`;
  const w = ctx.measureText(text).width;
  if (w > maxWidth) {
    size = Math.floor(size * (maxWidth / w));
    ctx.font = `${style} ${size}px ${SERIF}`;
  }
  return size;
}

/**
 * One atlas for everything engraved on porcelain: the 17 drawknob faces (256 px cells),
 * the division plates, the builder's plate and the combination-pedal labels.
 */
function createLabelAtlas(stops) {
  const canvas = createCanvas(ATLAS_W, ATLAS_H);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PORCELAIN_COLOR;
  ctx.fillRect(0, 0, ATLAS_W, ATLAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const INK = '#17130f';
  const RED = '#8e1b14';
  const knobs = new Map();

  stops.forEach((stop, i) => {
    const cx = (i % 8) * 256 + 128;
    const cy = Math.floor(i / 8) * 256 + 128;
    // Glaze: very slightly darker toward the rim
    const g = ctx.createRadialGradient(cx - 14, cy - 18, 10, cx, cy, 128);
    g.addColorStop(0, '#e9e3d2');
    g.addColorStop(0.8, '#e2dac7');
    g.addColorStop(1, '#d3c9b2');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 128, cy - 128, 256, 256);

    const ink = stop.reed ? RED : INK;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 111, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 104, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = ink;
    const words = stop.shortName.split(' ');
    if (words.length > 1) {
      fitFont(ctx, words[0], 'bold', 40, 150);
      ctx.fillText(words[0], cx, cy - 58);
      const rest = words.slice(1).join(' ');
      fitFont(ctx, rest, 'bold', 40, 176);
      ctx.fillText(rest, cx, cy - 20);
    } else {
      fitFont(ctx, stop.shortName, 'bold', 44, 184);
      ctx.fillText(stop.shortName, cx, cy - 34);
    }
    // Pitch: the largest mark on the face, readable from the bench
    ctx.font = `bold ${stop.foot.length > 1 ? 74 : 82}px ${SERIF}`;
    ctx.fillText(stop.foot, cx, cy + 46);
    knobs.set(stop.id, atlasRect(cx - 128, cy - 128, 256, 256));
  });

  const plate = (x, y, w, h, lines, sizes) => {
    ctx.fillStyle = '#e3dbc8';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);
    ctx.fillStyle = INK;
    const total = lines.length;
    lines.forEach((line, k) => {
      fitFont(ctx, line, 'bold', sizes[k], w - 44);
      ctx.fillText(line, x + w * 0.5, y + h * ((k + 0.5) / total) + (total > 1 ? (k === 0 ? 6 : -6) : 2));
    });
    return atlasRect(x, y, w, h);
  };

  const divisions = {
    pedal: plate(0, 768, 320, 128, ['PÉDALE'], [62]),
    great: plate(320, 768, 320, 128, ['G. ORGUE'], [62]),
    swell: plate(640, 768, 320, 128, ['RÉCIT'], [66]),
  };
  const builder = plate(960, 768, 832, 128, ['MANUFACTURE DE GRANDES ORGUES', 'PARIS · MDCCCLXVIII'], [40, 32]);
  const combos = COMBINATION_PEDALS.map((label, i) => plate(i * 224, 900, 224, 72, [label], [34]));

  return {
    texture: finishTexture(canvas, { anisotropy: 16 }),
    knobs,
    divisions,
    builder,
    combos,
    plain: { u: 1980 / ATLAS_W, v: 1 - 990 / ATLAS_H },
  };
}

// ---------------------------------------------------------------------------
// Console3D
// ---------------------------------------------------------------------------

const _m1 = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _color = new THREE.Color();

export class Console3D {
  /**
   * @param {THREE.Object3D|object} [sceneOrOptions] - parent scene/group, or the options object
   * @param {object} [maybeOptions] - { textures, loftY, z, stopCatalog }
   */
  constructor(sceneOrOptions, maybeOptions = {}) {
    let parent = null;
    let options = maybeOptions;
    if (sceneOrOptions && sceneOrOptions.isObject3D) {
      parent = sceneOrOptions;
    } else if (sceneOrOptions && typeof sceneOrOptions === 'object') {
      options = sceneOrOptions;
    }

    this.textures = options.textures || null;
    this.loftY = options.loftY ?? options.cathedralParams?.loftY ?? 7.4;
    this.consoleZ = options.z ?? 4.95;
    this.stopCatalog = options.stopCatalog || STOP_CATALOG;

    this.group = new THREE.Group();
    this.group.name = 'CathedralOrganConsole';
    this.group.position.set(0, this.loftY, this.consoleZ);
    this.root = this.group;

    this._keys = new Map();          // `${manual}:${midi}` -> key entry
    this._animatingKeys = new Set();
    this._stops = new Map();         // stopId -> drawknob entry
    this._animatingStops = new Set();
    this._pickables = [];
    this._hoverEntry = null;

    this._swellTarget = 0.72;
    this._swellCurrent = 0.72;
    this._swellPivot = null;
    this._lampLight = null;

    this._geometries = [];
    this._materials = [];
    this._ownedTextures = [];
    this._instanced = [];
    this._batches = new Map();       // material key -> geometries to merge
    this._rng = mulberry32(1868);

    this._initMaterials();
    this._buildTribune();
    this._buildCarcase();
    this._buildKeyDesk();
    this._buildTerraces();
    this._buildManual('great', 36, 96, GREAT);
    this._buildManual('swell', 36, 96, SWELL);
    this._buildPedalboard(24, 55);
    this._buildKneeBoard();
    this._buildMusicDesk();
    this._buildLamp();
    this._buildBench();
    this._flushBatches();

    if (parent) parent.add(this.group);
  }

  // -------------------------------------------------------------------------
  // Resource bookkeeping and builders' helpers
  // -------------------------------------------------------------------------

  _trackGeo(geo) {
    this._geometries.push(geo);
    return geo;
  }

  _trackMat(mat) {
    this._materials.push(mat);
    return mat;
  }

  _trackTex(tex) {
    if (tex) this._ownedTextures.push(tex);
    return tex;
  }

  /** Queues a geometry (already in console-local coordinates) for the static mesh of a material. */
  _add(matKey, geo) {
    let g = geo;
    if (g.index) {
      g = geo.toNonIndexed();
      geo.dispose();
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    g.clearGroups();
    if (!this._batches.has(matKey)) this._batches.set(matKey, []);
    this._batches.get(matKey).push(g);
    return g;
  }

  _mergeInto(parent, batches, shadows = true) {
    for (const [key, list] of batches) {
      if (list.length === 0) continue;
      const merged = this._trackGeo(mergeGeometries(list, false));
      for (const g of list) g.dispose();
      const mesh = new THREE.Mesh(merged, this.mats[key]);
      mesh.name = `Console_${key}`;
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
    batches.clear();
  }

  _flushBatches() {
    this._mergeInto(this.group, this._batches);
  }

  /** Wood UVs: grain along the board's longest axis, with a random offset per board. */
  _wuv(geo, grain = 'auto') {
    return applyBoxUV(geo, {
      grain,
      scale: WOOD_UV_SCALE,
      offset: [this._rng() * 8, this._rng() * 8],
    });
  }

  /** A chamfered board with wood UVs. */
  _board(w, h, d, chamfer = 0.002, grain = 'auto') {
    return this._wuv(chamferBox(w, h, d, chamfer), grain);
  }

  // -------------------------------------------------------------------------
  // Materials
  // -------------------------------------------------------------------------

  _resolveOakTextureSet() {
    const t = this.textures;
    if (t) {
      if (t.oak && (t.oak.map || t.oak.albedo)) return t.oak;
      if (t.oakWood && (t.oakWood.map || t.oakWood.albedo)) return t.oakWood;
      if (t.map || t.albedo) return t;
    }
    if (typeof document !== 'undefined') {
      try {
        const generated = createOakWoodTextures();
        if (generated) {
          for (const k of ['map', 'bumpMap', 'normalMap', 'roughnessMap']) this._trackTex(generated[k]);
          return generated;
        }
      } catch {
        // fall through to the local fallback texture
      }
    }
    return null;
  }

  _initMaterials() {
    const oak = this._resolveOakTextureSet();
    const oakMap = oak?.map || oak?.albedo || this._trackTex(createFallbackOakTexture());
    // Prefer the tangent-space normal map; fall back to the height map.
    const relief = oak?.normalMap
      ? { normalMap: oak.normalMap, normalScale: new THREE.Vector2(0.55, 0.55) }
      : (oak?.bumpMap ? { bumpMap: oak.bumpMap, bumpScale: 0.6 } : {});
    const oakRough = oak?.roughnessMap || null;

    const ivoryTex = this._trackTex(createIvoryTexture());
    const pedalTex = this._trackTex(createPedalWoodTexture());
    this._atlas = createLabelAtlas(DEFAULT_STOPS);
    this._trackTex(this._atlas?.texture);
    // The page on the music desk: the notes of whatever is playing (see sheet-music.js).
    this._sheet = createSheetMusic();
    const scoreTex = this._trackTex(this._sheet?.texture || null);

    const std = (params) => this._trackMat(new THREE.MeshStandardMaterial(params));
    const phys = (params) => this._trackMat(new THREE.MeshPhysicalMaterial(params));

    const porcelain = (gain) => phys({
      map: this._atlas?.texture || null,
      color: new THREE.Color(gain, gain, gain),
      roughness: 0.22,
      metalness: 0,
      clearcoat: 0.6,
      clearcoatRoughness: 0.12,
    });

    this.mats = {
      // Waxed case oak. The shared texture carries the colour; no tint.
      oak: phys({
        map: oakMap, ...relief, roughnessMap: oakRough,
        color: 0xffffff, roughness: 0.62, metalness: 0,
        clearcoat: 0.15, clearcoatRoughness: 0.4,
      }),
      // The same oak stained dark and polished, for risers, cheeks and nameboard.
      oakDark: phys({
        map: oakMap, ...relief, roughnessMap: oakRough,
        color: 0x6e625a, roughness: 0.5, metalness: 0,
        clearcoat: 0.25, clearcoatRoughness: 0.32,
      }),
      // Trodden floor boards: matt and a little grey with dust.
      floor: std({
        map: oakMap, ...relief, roughnessMap: oakRough,
        color: 0xc9c2b8, roughness: 0.82, metalness: 0,
      }),
      ebony: phys({
        color: 0x1d1a19, roughness: 0.42, metalness: 0,
        clearcoat: 0.3, clearcoatRoughness: 0.28,
      }),
      rosewood: phys({
        color: 0x3a2018, roughness: 0.36, metalness: 0,
        clearcoat: 0.5, clearcoatRoughness: 0.18,
      }),
      ivory: phys({
        map: ivoryTex, color: IVORY_COLOR, roughness: 0.36, metalness: 0,
        clearcoat: 0.3, clearcoatRoughness: 0.3,
      }),
      pedalWood: std({ map: pedalTex, color: 0xffffff, roughness: 0.58, metalness: 0 }),
      porcelain: porcelain(1),
      knobFace: porcelain(KNOB_FACE_REST),
      knobFaceDrawn: porcelain(KNOB_FACE_DRAWN),
      brass: std({ color: 0xd9b56c, roughness: 0.3, metalness: 1 }),
      brassAged: std({ color: 0xa8894e, roughness: 0.46, metalness: 1 }),
      iron: std({ color: 0x4b4a49, roughness: 0.5, metalness: 1 }),
      rubber: std({ color: 0x181818, roughness: 0.92, metalness: 0 }),
      felt: std({ color: 0x74161a, roughness: 1, metalness: 0 }),
      // Unlit-looking voids: key beds, slots, the recess the pedals run into.
      shadow: std({ color: 0x0b0a09, roughness: 1, metalness: 0 }),
      paper: std({ map: scoreTex, color: 0xffffff, roughness: 0.92, metalness: 0 }),
      bookCloth: std({ color: 0x3c211d, roughness: 0.88, metalness: 0 }),
      lampInner: std({
        color: 0xfff1d6, roughness: 0.6, metalness: 0,
        emissive: new THREE.Color(LAMP_COLOR), emissiveIntensity: LAMP_SHADE_GLOW,
        side: THREE.BackSide,
      }),
      lampBulb: std({
        color: 0xffffff, roughness: 0.4, metalness: 0,
        emissive: new THREE.Color(LAMP_COLOR), emissiveIntensity: LAMP_BULB_GLOW,
      }),
    };
    this.mats.knobHover = this._trackMat(this.mats.rosewood.clone());
    this.mats.knobHover.emissive = new THREE.Color(0xffd9a0);
    this.mats.knobHover.emissiveIntensity = KNOB_HOVER_EMISSIVE;
    this.mats.knobFaceDrawn.emissive = new THREE.Color(1, 0.93, 0.8);
    this.mats.knobFaceDrawn.emissiveMap = this._atlas?.texture || null;
    this.mats.knobFaceDrawn.emissiveIntensity = KNOB_FACE_DRAWN_LIFT;
  }

  // -------------------------------------------------------------------------
  // Tribune: floor boards and the pierced oak parapet behind the bench
  // -------------------------------------------------------------------------

  _buildTribune() {
    // Boards over the stone slab (top at -0.02), finishing 1 mm above the gallery deck plane
    const z0 = 0.45;
    const z1 = 1.55;
    const n = 8;
    const bw = (z1 - z0) / n;
    for (let i = 0; i < n; i++) {
      const board = this._board(3.40, 0.026, bw - 0.003, 0.0015, 'x');
      this._add('floor', tx(board, 0, -0.007, z0 + (i + 0.5) * bw));
    }

    // Post caps overhang the post centre by 77 mm; these keep them inside the stone slab
    // (|x| <= 1.70, local z <= 1.55).
    const RAIL_Z = 1.47;
    const RAIL_X = 1.62;
    const POST = 0.12;
    const posts = [
      [-RAIL_X, 0.58], [-RAIL_X, RAIL_Z], [-0.547, RAIL_Z], [0.547, RAIL_Z], [RAIL_X, RAIL_Z], [RAIL_X, 0.58],
    ];
    for (const [x, z] of posts) {
      this._add('oak', tx(this._board(POST, 1.14, POST, 0.008, 'y'), x, 0.57, z));
      // Moulded cap: abacus, necking and a low pyramid
      this._add('oak', tx(this._board(POST + 0.034, 0.022, POST + 0.034, 0.006, 'x'), x, 1.151, z));
      this._add('oak', tx(this._board(POST + 0.008, 0.016, POST + 0.008, 0.004, 'x'), x, 1.170, z));
      const finial = new THREE.ConeGeometry(0.079, 0.05, 4, 1);
      finial.rotateY(Math.PI * 0.25);
      this._add('oak', tx(this._wuv(finial.toNonIndexed(), 'y'), x, 1.203, z));
      // Plinth block
      this._add('oak', tx(this._board(POST + 0.024, 0.16, POST + 0.024, 0.006, 'y'), x, 0.08, z));
    }

    for (let i = 0; i < posts.length - 1; i++) {
      const [xa, za] = posts[i];
      const [xb, zb] = posts[i + 1];
      const dist = Math.hypot(xb - xa, zb - za);
      const len = dist - POST;
      const mx = (xa + xb) * 0.5;
      const mz = (za + zb) * 0.5;
      const yaw = Math.atan2(-(zb - za), xb - xa);
      this._add('oak', tx(this._board(len, 0.12, 0.07, 0.005, 'x'), mx, 0.08, mz, 0, yaw));
      this._add('oak', tx(this._board(len, 0.08, 0.07, 0.005, 'x'), mx, 0.96, mz, 0, yaw));
      this._add('oak', tx(this._board(len, 0.055, 0.11, 0.014, 'x'), mx, 1.0275, mz, 0, yaw));
      const panel = bevelExtrude(traceryShape(len, 0.78), 0.03, 0.004, { segments: 1, curveSegments: 6 });
      this._wuv(panel, 'y');
      panel.translate(-len * 0.5, 0.14, 0);
      this._add('oak', tx(panel, mx, 0, mz, 0, yaw));
    }
  }

  // -------------------------------------------------------------------------
  // Carcase: panelled sides and back, plinth, top board with bed moulding
  // -------------------------------------------------------------------------

  /**
   * Frame-and-panel wall built in the XY plane, facing +Z, origin at its bottom-left.
   * Stiles run full height, rails butt between them, and each opening gets its own
   * panel board, a raised field and a small moulding round the frame.
   */
  _panelWall({ w, h, cols, rows, stile = 0.07, rail = 0.07, proud = 0.01, mat = 'oak', place }) {
    const out = [];
    const colW = (w - stile * (cols + 1)) / cols;
    const rowH = (h - rail * (rows + 1)) / rows;
    for (let c = 0; c <= cols; c++) {
      const x = c * (colW + stile) + stile * 0.5;
      out.push(tx(this._board(stile, h, proud + 0.012, 0.002, 'y'), x, h * 0.5, (proud - 0.012) * 0.5));
    }
    for (let c = 0; c < cols; c++) {
      const x0 = stile + c * (colW + stile);
      for (let r = 0; r <= rows; r++) {
        const y = r * (rowH + rail) + rail * 0.5;
        out.push(tx(this._board(colW, rail, proud + 0.012, 0.002, 'x'), x0 + colW * 0.5, y, (proud - 0.012) * 0.5));
      }
      for (let r = 0; r < rows; r++) {
        const y0 = rail + r * (rowH + rail);
        out.push(tx(this._board(colW, rowH, 0.008, 0, 'y'), x0 + colW * 0.5, y0 + rowH * 0.5, -0.004));
        const inset = Math.min(0.045, colW * 0.18, rowH * 0.18);
        const field = bevelExtrude(
          roundedRectShape(colW - inset * 2, rowH - inset * 2, 0.002),
          0.012, 0.006, { segments: 1, curveSegments: 1 }
        );
        out.push(tx(this._wuv(field, 'y'), x0 + colW * 0.5, y0 + rowH * 0.5, 0));
        // Moulding round the inside of the frame (built flat, then stood up)
        const m = sweepMoulding(
          [[x0, -(y0 + rowH)], [x0 + colW, -(y0 + rowH)], [x0 + colW, -y0], [x0, -y0]],
          [[0.012, 0], [0.012, 0.003], [0.009, 0.007], [0.004, proud - 0.001], [0, proud]],
          { closed: true, uvScale: WOOD_UV_SCALE, uvOffset: this._rng() * 5 }
        );
        m.rotateX(Math.PI * 0.5);
        out.push(m);
      }
    }
    for (const g of out) {
      if (place) g.applyMatrix4(place);
      this._add(mat, g);
    }
  }

  _buildCarcase() {
    // Side panels: one board cut to a raked profile that runs just outside the terrace corners
    const run = TIER_TREAD / Math.cos(JAMB_ANGLE) / TIER_RISE;
    const rakeZ = (y) => this._tierZ(2, SIDE_X) + 0.023 + (TIER_Y0 + 3 * TIER_RISE - y) * run;
    const rakeTopZ = rakeZ(TOP_Y);
    const rakeFootY = TIER_Y0 + 3 * TIER_RISE - (SIDE_FRONT - rakeZ(TIER_Y0 + 3 * TIER_RISE)) / run;
    for (const s of [-1, 1]) {
      const sp = new THREE.Shape();
      sp.moveTo(CARCASE_BACK, 0);
      sp.lineTo(SIDE_FRONT, 0);
      sp.lineTo(SIDE_FRONT, rakeFootY - 0.07);
      sp.quadraticCurveTo(SIDE_FRONT, rakeFootY, rakeZ(rakeFootY + 0.045), rakeFootY + 0.045);
      sp.lineTo(rakeTopZ, TOP_Y);
      sp.lineTo(CARCASE_BACK, TOP_Y);
      sp.closePath();
      const side = profileZY(sp, SIDE_T, 0.004, { segments: 2, curveSegments: 6 });
      this._add('oak', tx(this._wuv(side, 'y'), s * (SIDE_X + SIDE_T * 0.5), 0, 0));

      // Applied framing on the outer face
      const xo = s * (SIDE_X + SIDE_T + 0.005);
      const stiles = [[-0.565, 0.07], [-0.08, 0.07], [0.405, 0.07]];
      for (const [zc, zw] of stiles) {
        this._add('oak', tx(this._board(0.012, 0.72, zw, 0.002, 'y'), xo, 0.36, zc));
      }
      const bays = [[-0.53, -0.115], [-0.045, 0.37]];
      for (const [za, zb] of bays) {
        const len = zb - za;
        const zc = (za + zb) * 0.5;
        this._add('oak', tx(this._board(0.012, 0.17, len, 0.002, 'z'), xo, 0.085, zc));
        this._add('oak', tx(this._board(0.012, 0.07, len, 0.002, 'z'), xo, 0.685, zc));
        const field = profileZY(roundedRectShape(len - 0.07, 0.48 - 0.07, 0.002), 0.014, 0.006, { segments: 1, curveSegments: 1 });
        this._add('oak', tx(this._wuv(field, 'y'), s * (SIDE_X + SIDE_T), 0.41, zc));
      }
      // Belt rail at key-table height
      this._add('oak', tx(this._board(0.018, 0.07, 1.05, 0.004, 'z'), s * (SIDE_X + SIDE_T + 0.007), 0.755, -0.08));
      // Upper field, cut to the rake
      const upper = profileZY(
        polygonShape([
          [-0.53, 0.86], [Math.min(0.36, rakeZ(0.86) - 0.10), 0.86],
          [rakeZ(TOP_Y - 0.075) - 0.10, TOP_Y - 0.075], [-0.53, TOP_Y - 0.075],
        ]),
        0.014, 0.006, { segments: 1, curveSegments: 1 }
      );
      this._add('oak', tx(this._wuv(upper, 'z'), s * (SIDE_X + SIDE_T), 0, 0));
    }

    // Back (faces the organ case)
    const back = new THREE.Matrix4().makeRotationY(Math.PI);
    back.setPosition(SIDE_X, 0, CARCASE_BACK + 0.012);
    this._panelWall({ w: SIDE_X * 2, h: TOP_Y, cols: 3, rows: 2, stile: 0.08, rail: 0.09, place: back });

    // Plinth moulding round the sides and back, returned across the front edges of the sides
    const xo = SIDE_X + SIDE_T;
    const plinth = sweepMoulding(
      [[SIDE_X, SIDE_FRONT], [xo, SIDE_FRONT], [xo, CARCASE_BACK], [-xo, CARCASE_BACK], [-xo, SIDE_FRONT], [-SIDE_X, SIDE_FRONT]],
      [[0.02, 0], [0.02, 0.072], [0.016, 0.08], [0.009, 0.086], [0.006, 0.094], [0, 0.097]],
      { uvScale: WOOD_UV_SCALE }
    );
    this._add('oak', plinth);

    // Bed moulding under the top board
    const bed = sweepMoulding(
      [[xo, rakeTopZ - 0.01], [xo, CARCASE_BACK], [-xo, CARCASE_BACK], [-xo, rakeTopZ - 0.01]],
      [[0, TOP_Y - 0.046], [0.004, TOP_Y - 0.043], [0.007, TOP_Y - 0.032], [0.013, TOP_Y - 0.016], [0.016, TOP_Y - 0.004], [0.016, TOP_Y]],
      { uvScale: WOOD_UV_SCALE, uvOffset: 3.1 }
    );
    this._add('oak', bed);

    // Top board: one piece, its front edge cut back along the upper terraces and across the well
    const zt = (x) => this._tierZ(2, x) + 0.018;
    const xe = xo + 0.02;
    const top = prismXZ(
      [[-xe, CARCASE_BACK - 0.02], [xe, CARCASE_BACK - 0.02], [xe, zt(xe)], [JAMB_X0, zt(JAMB_X0)], [-JAMB_X0, zt(JAMB_X0)], [-xe, zt(xe)]],
      TOP_Y, TOP_Y + 0.026, 0.005, { segments: 2, curveSegments: 1 }
    );
    this._add('oak', this._wuv(top, 'x'));

    // Two bound scores left lying on the top
    const book = (w, d, t, x, y, z, yaw) => {
      const c = Math.cos(yaw);
      const sn = Math.sin(yaw);
      // Boards and spine in cloth, with the page block set back between them
      this._add('bookCloth', tx(chamferBox(w, 0.0025, d, 0.0008), x, y + 0.00125, z, 0, yaw));
      this._add('bookCloth', tx(chamferBox(w, 0.0025, d, 0.0008), x, y + t - 0.00125, z, 0, yaw));
      this._add('bookCloth', tx(chamferBox(0.004, t, d, 0.0015), x - c * (w * 0.5 - 0.002), y + t * 0.5, z + sn * (w * 0.5 - 0.002), 0, yaw));
      const block = new THREE.BoxGeometry(w - 0.012, t - 0.005, d - 0.008);
      const uv = block.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.012, 0.5);
      this._add('paper', tx(block, x - c * 0.002, y + t * 0.5, z + sn * 0.002, 0, yaw));
    };
    book(0.27, 0.35, 0.022, 0.60, TOP_Y + 0.026, -0.30, 0.16);
    book(0.21, 0.29, 0.014, 0.585, TOP_Y + 0.048, -0.31, -0.08);

    // Key table spanning between the sides
    this._add('oak', tx(this._board(SIDE_X * 2, 0.038, 0.405, 0.007, 'x'), 0, KEYBED_TOP - 0.019, 0.1825));
  }

  /** Plan position (z) of terrace riser `tier` at lateral position |x|. */
  _tierZ(tier, x) {
    const zIn = NAME_Z - tier * (TIER_TREAD / Math.cos(JAMB_ANGLE));
    return zIn + (Math.abs(x) - JAMB_X0) * Math.tan(JAMB_ANGLE);
  }

  // -------------------------------------------------------------------------
  // Key desk: beds, slips, cheeks, nameboard, thumb pistons
  // -------------------------------------------------------------------------

  _buildKeyDesk() {
    const half = MANUAL_HALF + 0.001;

    // Dark beds the keys float over, and the slot they disappear into
    this._add('shadow', tx(chamferBox(half * 2, 0.022, 0.22, 0), 0, KEYBED_TOP + 0.011, 0.21));
    this._add('shadow', tx(chamferBox(half * 2, 0.024, 0.115, 0), 0, 0.838, 0.1425));
    this._add('shadow', tx(chamferBox(JAMB_X0 * 2, 0.143, 0.02, 0), 0, 0.8215, -0.03));

    // Key slips, each carrying a row of thumb pistons
    this._add('oakDark', tx(this._board(half * 2, 0.034, 0.012, 0.0015, 'x'), 0, KEYBED_TOP + 0.017, 0.322));
    this._add('oakDark', tx(this._board(half * 2, 0.026, 0.014, 0.0015, 'x'), 0, 0.839, 0.207));
    const pistonRows = [
      { y: KEYBED_TOP + 0.017, z: 0.328, xs: [-0.25, -0.15, -0.05, 0.05, 0.15, 0.25] },
      { y: 0.839, z: 0.214, xs: [-0.315, -0.225, -0.135, -0.045, 0.045, 0.135, 0.225, 0.315] },
    ];
    for (const row of pistonRows) {
      for (const x of row.xs) {
        // Ivory button with a rounded front, in a brass collar
        const button = new THREE.LatheGeometry([
          new THREE.Vector2(0.0052, 0), new THREE.Vector2(0.0052, 0.005),
          new THREE.Vector2(0.0044, 0.0064), new THREE.Vector2(0.0024, 0.0071), new THREE.Vector2(0, 0.0073),
        ], 14);
        this._add('ivory', tx(button, x, row.y, row.z, Math.PI * 0.5));
        const collar = new THREE.LatheGeometry([
          new THREE.Vector2(0.0054, 0), new THREE.Vector2(0.0076, 0), new THREE.Vector2(0.0074, 0.0016), new THREE.Vector2(0.0054, 0.0022),
        ], 14);
        this._add('brass', tx(collar, x, row.y, row.z, Math.PI * 0.5));
      }
    }

    // Key cheeks: rounded blocks at each end of each manual
    const cheekW = JAMB_X0 - (MANUAL_HALF + 0.001);
    const cheekX = MANUAL_HALF + 0.001 + cheekW * 0.5;
    const greatCheek = () => {
      const s = new THREE.Shape();
      s.moveTo(0.10, KEYBED_TOP);
      s.lineTo(0.340, KEYBED_TOP);
      s.lineTo(0.340, 0.802);
      s.quadraticCurveTo(0.340, 0.826, 0.312, 0.826);
      s.lineTo(0.10, 0.826);
      s.closePath();
      return this._wuv(profileZY(s, cheekW, 0.003, { segments: 2, curveSegments: 6 }), 'z');
    };
    const swellCheek = () => {
      const s = new THREE.Shape();
      s.moveTo(0.07, 0.826);
      s.lineTo(0.233, 0.826);
      s.lineTo(0.233, 0.874);
      s.quadraticCurveTo(0.233, 0.896, 0.208, 0.896);
      s.lineTo(0.07, 0.896);
      s.closePath();
      return this._wuv(profileZY(s, cheekW, 0.003, { segments: 2, curveSegments: 6 }), 'z');
    };
    for (const s of [-1, 1]) {
      this._add('oakDark', tx(greatCheek(), s * cheekX, 0, 0));
      this._add('oakDark', tx(swellCheek(), s * cheekX, 0, 0));
    }

    // Red felt between the swell sharps, under the nameboard
    this._add('felt', tx(chamferBox(MANUAL_HALF * 2, 0.013, 0.009, 0), 0, 0.8865, 0.0815));

    // Nameboard block (front face is the nameboard), the floor of the music well and its back
    const y0 = TIER_Y0 - TREAD_T;
    const wellFloorTop = TIER_Y0 + TIER_RISE;
    const wellBackZ = this._tierZ(2, JAMB_X0);
    this._add('oakDark', tx(this._board(JAMB_X0 * 2, wellFloorTop - TREAD_T - y0, NAME_Z - wellBackZ + 0.02, 0.0015, 'x'),
      0, (y0 + wellFloorTop - TREAD_T) * 0.5, (NAME_Z + wellBackZ - 0.02) * 0.5));
    this._add('oak', tx(this._board(JAMB_X0 * 2, TREAD_T, NAME_Z + 0.008 - wellBackZ + 0.02, 0.003, 'x'),
      0, wellFloorTop - TREAD_T * 0.5, (NAME_Z + 0.008 + wellBackZ - 0.02) * 0.5));
    this._add('oak', tx(this._board(JAMB_X0 * 2, TOP_Y - wellFloorTop, 0.02, 0.001, 'x'),
      0, (TOP_Y + wellFloorTop) * 0.5, wellBackZ - 0.01));

    if (this._atlas) {
      const plate = atlasPlate(0.20, 0.031, 0.002, this._atlas.builder, this._atlas.plain);
      this._add('porcelain', tx(plate, 0, 0.941, NAME_Z + 0.0012));
      for (const sx of [-1, 1]) {
        const screw = new THREE.CylinderGeometry(0.0016, 0.0016, 0.001, 8);
        this._add('brass', tx(screw, sx * 0.094, 0.941, NAME_Z + 0.0026, Math.PI * 0.5));
      }
    }
  }

  // -------------------------------------------------------------------------
  // Stop terraces and drawknobs
  // -------------------------------------------------------------------------

  _buildTerraces() {
    const tan = Math.tan(JAMB_ANGLE);
    const cos = Math.cos(JAMB_ANGLE);
    const sin = Math.sin(JAMB_ANGLE);
    const NOSE = 0.008;
    const apronIn = NAME_Z + 0.06 / cos;
    const apronZ = (x) => apronIn + (Math.abs(x) - JAMB_X0) * tan;
    const backZ = this._tierZ(2, JAMB_X0) - 0.02;

    // A prism whose wood grain follows the terrace rather than the console axes
    const aligned = (points, y0, y1, bevel, phi) => {
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const local = points.map(([x, z]) => [x * c - z * s, x * s + z * c]);
      const geo = this._wuv(prismXZ(local, y0, y1, bevel, { segments: 1, curveSegments: 1 }), 'x');
      geo.rotateY(phi);
      return geo;
    };

    for (const s of [-1, 1]) {
      const phi = -s * JAMB_ANGLE;
      const X0 = s * JAMB_X0;
      const X1 = s * SIDE_X;

      // Apron under the terraces, from the key table up to the shelf in front of the lowest row
      this._add('oakDark', aligned(
        [[X0, backZ], [X0, apronZ(X0)], [X1, apronZ(X1)], [X1, backZ]],
        KEYBED_TOP, TIER_Y0 - TREAD_T, 0.0015, phi
      ));
      this._add('oak', aligned(
        [[X0, this._tierZ(0, X0)], [X0, apronZ(X0) + NOSE], [X1, apronZ(X1) + NOSE], [X1, this._tierZ(0, X1)]],
        TIER_Y0 - TREAD_T, TIER_Y0, 0.003, phi
      ));

      for (let tier = 0; tier < 3; tier++) {
        const yb = TIER_Y0 + tier * TIER_RISE - TREAD_T;
        const yt = yb + TIER_RISE;
        const zr = (x) => this._tierZ(tier, x);
        // Riser block
        this._add('oakDark', aligned(
          [[X0, backZ], [X0, zr(X0)], [X1, zr(X1)], [X1, backZ]], yb, yt, 0.0012, phi
        ));
        // Tread with a small nosing (the top board serves as the tread of the last tier)
        if (tier < 2) {
          const zn = (x) => this._tierZ(tier + 1, x);
          this._add('oak', aligned(
            [[X0, zn(X0)], [X0, zr(X0) + NOSE], [X1, zr(X1) + NOSE], [X1, zn(X1)]],
            yt, yt + TREAD_T, 0.003, phi
          ));
        }
        // Division plate at the inner end of the riser
        if (this._atlas) {
          const rect = this._atlas.divisions[TIER_DIVISIONS[s < 0 ? 'left' : 'right'][tier]];
          const plate = atlasPlate(0.066, 0.0264, 0.002, rect, this._atlas.plain);
          const u = 0.048;
          this._add('porcelain', tx(plate,
            s * (JAMB_X0 + u * cos) - s * sin * 0.0012,
            yb + TREAD_T + (TIER_RISE - TREAD_T) * 0.5,
            zr(X0) + u * sin + cos * 0.0012,
            0, phi));
        }
      }
    }

    this._buildDrawknobs();
  }

  _buildDrawknobs() {
    const cos = Math.cos(JAMB_ANGLE);
    const sin = Math.sin(JAMB_ANGLE);

    // Turned knob: shank, flared head, bead round the porcelain. Axis along +Z after rotation.
    const profile = [
      [0.0065, -0.045], [0.0065, 0.012], [0.0078, 0.0145], [0.0115, 0.0185], [0.0185, 0.0240],
      [0.0240, 0.0285], [0.0265, 0.0315], [0.0276, 0.0345], [0.0271, 0.0372], [0.0256, 0.0388],
      [0.0236, 0.0392], [0.0232, 0.0380], [0, 0.0380],
    ].map(([r, z]) => new THREE.Vector2(r <= 0.0065 ? r : r * KNOB_SCALE, z));
    const bodyGeo = this._trackGeo(new THREE.LatheGeometry(profile, 28));
    bodyGeo.rotateX(Math.PI * 0.5);

    const catalogById = new Map();
    if (Array.isArray(this.stopCatalog)) {
      for (const item of this.stopCatalog) catalogById.set(item.id, item);
    }

    const knobRoot = new THREE.Group();
    knobRoot.name = 'Drawknobs';

    for (const spec of DEFAULT_STOPS) {
      const cat = catalogById.get(spec.id);
      const stop = cat ? { ...spec, name: cat.name || spec.name, reed: cat.reed ?? spec.reed } : spec;
      const s = stop.side === 'left' ? -1 : 1;
      const u = KNOB_U0 + stop.slot * KNOB_PITCH;
      const x = s * (JAMB_X0 + u * cos);
      const y = TIER_Y0 + stop.tier * TIER_RISE + (TIER_RISE - TREAD_T) * 0.5;
      const z = this._tierZ(stop.tier, s * JAMB_X0) + u * sin;
      const yaw = -s * JAMB_ANGLE;

      // Turned bushing on the riser where the shank passes through
      const bush = new THREE.TorusGeometry(0.0098, 0.0032, 6, 18);
      this._add('rosewood', tx(bush, x, y, z, 0, yaw));

      const socket = new THREE.Group();
      socket.position.set(x, y, z);
      socket.rotation.y = yaw;
      const slider = new THREE.Group();
      socket.add(slider);

      const body = new THREE.Mesh(bodyGeo, this.mats.rosewood);
      body.castShadow = true;
      body.receiveShadow = true;
      body.userData.interactive = { type: 'stop', stopId: stop.id };
      slider.add(body);

      const rect = this._atlas?.knobs.get(stop.id) || { u0: 0, u1: 1, v0: 0, v1: 1 };
      const face = new THREE.Mesh(
        this._trackGeo(domedDisc(0.0232 * KNOB_SCALE, 0.0012, rect)),
        this.mats.knobFace
      );
      face.position.z = 0.0388;
      face.receiveShadow = true;
      face.userData.interactive = { type: 'stop', stopId: stop.id };
      slider.add(face);

      knobRoot.add(socket);
      this._pickables.push(body, face);
      this._stops.set(stop.id, {
        stopId: stop.id,
        reed: stop.reed,
        slider,
        body,
        face,
        engaged: false,
        currentPull: 0,
        targetPull: 0,
        maxPull: KNOB_TRAVEL,
      });
    }
    this.group.add(knobRoot);
  }

  // -------------------------------------------------------------------------
  // Manuals
  // -------------------------------------------------------------------------

  _naturalKeyGeometry() {
    if (this._naturalGeo) return this._naturalGeo;
    const L = KEY_LEN;
    const h = KEY_THICK;
    const s = new THREE.Shape();
    s.moveTo(0, -h);
    s.lineTo(0, 0);
    s.lineTo(L - 0.0018, 0);
    s.quadraticCurveTo(L, 0, L, -0.0018);       // rounded nose
    s.lineTo(L, -0.0034);
    s.quadraticCurveTo(L, -0.0042, L - 0.0008, -0.0042);
    s.lineTo(L - 0.003, -0.0048);                // underside of the overhanging lip
    s.lineTo(L - 0.003, -h);                     // key front
    s.closePath();
    const geo = profileZY(s, KEY_WIDTH, 0.0006, { segments: 2, curveSegments: 4 });
    applyBoxUV(geo, { grain: 'z', scale: 14 });
    this._naturalGeo = this._trackGeo(geo);
    return geo;
  }

  _sharpKeyGeometry() {
    if (this._sharpGeo) return this._sharpGeo;
    const z0 = SHARP_Z0;
    const z1 = SHARP_Z1;
    const h = SHARP_H;
    const s = new THREE.Shape();
    s.moveTo(z0, -0.004);
    s.lineTo(z0, h - 0.001);
    s.quadraticCurveTo(z0, h, z0 + 0.001, h);
    s.lineTo(z1 - 0.013, h);
    s.quadraticCurveTo(z1 - 0.008, h, z1 - 0.0062, h - 0.003); // rounded shoulder
    s.lineTo(z1, 0.0012);                                      // sloped front
    s.lineTo(z1, -0.004);
    s.closePath();
    const geo = profileZY(s, SHARP_W, 0.0013, { segments: 2, curveSegments: 5 });
    // Taper: narrower at the top than at the base
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = Math.max(0, Math.min(1, pos.getY(i) / h));
      pos.setX(i, pos.getX(i) * (1 - 0.2 * t));
    }
    geo.deleteAttribute('normal');
    const smooth = toCreasedNormals(geo, 50 * DEG);
    applyBoxUV(smooth, { grain: 'z', scale: 1 });
    this._sharpGeo = this._trackGeo(smooth);
    return smooth;
  }

  _makeInstanced(geo, mat, count, name) {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.pick = new Array(count);
    this._instanced.push(mesh);
    this._pickables.push(mesh);
    return mesh;
  }

  _buildManual(manualName, midiStart, midiEnd, { topY, pivotZ }) {
    const whites = [];
    const blacks = [];
    for (let m = midiStart; m <= midiEnd; m++) (BLACK_PCS.has(m % 12) ? blacks : whites).push(m);
    const startX = -whites.length * KEY_PITCH * 0.5 + KEY_PITCH * 0.5;
    const whiteIndex = new Map(whites.map((m, i) => [m, i]));

    const naturals = this._makeInstanced(this._naturalKeyGeometry(), this.mats.ivory, whites.length, `Naturals_${manualName}`);
    const sharps = this._makeInstanced(this._sharpKeyGeometry(), this.mats.ebony, blacks.length, `Sharps_${manualName}`);
    const angle = KEY_DIP / KEY_LEN;

    let wi = 0;
    let bi = 0;
    for (let midi = midiStart; midi <= midiEnd; midi++) {
      const pc = midi % 12;
      const isBlack = BLACK_PCS.has(pc);
      let x;
      if (!isBlack) {
        x = startX + whiteIndex.get(midi) * KEY_PITCH;
      } else {
        x = startX + (whiteIndex.get(midi - 1) + 0.5 + (BLACK_OFFSET_FRAC[pc] || 0)) * KEY_PITCH;
      }
      const mesh = isBlack ? sharps : naturals;
      const index = isBlack ? bi++ : wi++;
      const base = new THREE.Matrix4().makeTranslation(x, topY, pivotZ);
      // Old ivory is never uniform: each natural gets a slightly different tone
      const tint = new THREE.Color(1, 1, 1);
      if (!isBlack) {
        const v = 0.94 + this._rng() * 0.06;
        const warm = this._rng() * 0.06;
        tint.setRGB(v, v * (1 - warm * 0.35), v * (1 - warm));
      }
      mesh.setMatrixAt(index, base);
      mesh.setColorAt(index, tint);
      mesh.userData.pick[index] = { type: 'key', manual: manualName, midi };
      this._keys.set(`${manualName}:${midi}`, {
        manual: manualName,
        midi,
        isBlack,
        parts: [{ mesh, index }],
        base,
        tint,
        targetAngle: 0,
        currentAngle: 0,
        maxAngle: isBlack ? angle * 0.88 : angle,
        isDown: false,
        hover: false,
      });
    }
    for (const mesh of [naturals, sharps]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }
  }

  // -------------------------------------------------------------------------
  // Pedalboard
  // -------------------------------------------------------------------------

  _buildPedalboard(midiStart, midiEnd) {
    const naturals = [];
    for (let m = midiStart; m <= midiEnd; m++) if (!BLACK_PCS.has(m % 12)) naturals.push(m);
    const natIndex = new Map(naturals.map((m, i) => [m, i]));
    const mid = (naturals.length - 1) * 0.5;
    const total = midiEnd - midiStart + 1;
    const sharpCount = total - naturals.length;
    const concave = (x) => PED.concaveR - Math.sqrt(PED.concaveR * PED.concaveR - x * x);

    // Key bar: a long rail with a rounded top, pivoting at the heel (local z = 0, toe toward -z)
    const bar = roundedRectShape(PED.barW, PED.barH, 0.0045);
    const barGeo = bevelExtrude(bar, PED.len + 0.02, 0, { curveSegments: 3 });
    barGeo.translate(0, -PED.barH * 0.5, -(PED.len + 0.02) * 0.5 + 0.02);
    applyBoxUV(barGeo, { grain: 'z', scale: 2.2 });
    this._trackGeo(barGeo);

    // Raised cap of a sharp, rounded toward the player
    const cap = new THREE.Shape();
    cap.moveTo(-0.705, -0.002);
    cap.lineTo(-0.705, 0.027);
    cap.quadraticCurveTo(-0.705, 0.030, -0.700, 0.030);
    cap.lineTo(-0.575, 0.032);
    cap.quadraticCurveTo(-0.548, 0.032, -0.538, 0.014);
    cap.lineTo(-0.534, -0.002);
    cap.closePath();
    const capGeo = profileZY(cap, PED.barW + 0.002, 0.0035, { segments: 2, curveSegments: 6 });
    this._trackGeo(capGeo);

    const bars = this._makeInstanced(barGeo, this.mats.pedalWood, total, 'PedalBars');
    const caps = this._makeInstanced(capGeo, this.mats.ebony, sharpCount, 'PedalSharpCaps');

    const ry = new THREE.Matrix4();
    const rz = new THREE.Matrix4();
    let ci = 0;
    for (let midi = midiStart; midi <= midiEnd; midi++) {
      const isSharp = BLACK_PCS.has(midi % 12);
      const slot = isSharp ? natIndex.get(midi - 1) + 0.5 : natIndex.get(midi);
      const xRef = (slot - mid) * PED.pitch;
      const xHeel = xRef * (PED.radiateR - (PED.heelZ - PED.refZ)) / PED.radiateR;
      const base = new THREE.Matrix4().makeTranslation(xHeel, PED.topY + concave(xRef), PED.heelZ);
      base.multiply(ry.makeRotationY(-Math.atan(xRef / PED.radiateR)));
      base.multiply(rz.makeRotationZ(Math.asin(xRef / PED.concaveR)));

      const index = midi - midiStart;
      const v = 0.9 + this._rng() * 0.1;
      const tint = new THREE.Color(v, v, v);
      bars.setMatrixAt(index, base);
      bars.setColorAt(index, tint);
      bars.userData.pick[index] = { type: 'key', manual: 'pedal', midi };
      const parts = [{ mesh: bars, index }];
      if (isSharp) {
        caps.setMatrixAt(ci, base);
        caps.setColorAt(ci, _color.setRGB(1, 1, 1));
        caps.userData.pick[ci] = { type: 'key', manual: 'pedal', midi };
        parts.push({ mesh: caps, index: ci, plain: true });
        ci++;
      }
      this._keys.set(`pedal:${midi}`, {
        manual: 'pedal',
        midi,
        isBlack: isSharp,
        parts,
        base,
        tint,
        targetAngle: 0,
        currentAngle: 0,
        maxAngle: PED.dip, // negative: the pivot is at the heel, so the toe goes down
        isDown: false,
        hover: false,
      });
    }
    for (const mesh of [bars, caps]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }

    // Frame: shaped cheeks, heel board following the concave curve, rear rail, dark base
    const cheekX = 0.655;
    for (const s of [-1, 1]) {
      const c = new THREE.Shape();
      c.moveTo(0.0, 0);
      c.lineTo(0.885, 0);
      c.lineTo(0.885, 0.13);
      c.quadraticCurveTo(0.885, 0.172, 0.84, 0.174);
      c.lineTo(0.12, 0.196);
      c.quadraticCurveTo(0.03, 0.198, 0.0, 0.17);
      c.closePath();
      this._add('oak', tx(this._wuv(profileZY(c, 0.04, 0.005, { segments: 2, curveSegments: 6 }), 'z'), s * cheekX, 0, 0));
    }
    const inner = cheekX - 0.02;
    const heel = new THREE.Shape();
    const steps = 14;
    // At the heel the keys have converged to 80% of their reference spacing; beyond the
    // outermost key the board carries on level.
    const heelCurve = (x) => concave(Math.min(Math.abs(x) / 0.8, 0.58));
    for (let i = 0; i <= steps; i++) {
      const x = -inner + (2 * inner * i) / steps;
      const y = PED.topY + heelCurve(x) + 0.005;
      if (i === 0) heel.moveTo(x, y); else heel.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const x = -inner + (2 * inner * i) / steps;
      heel.lineTo(x, PED.topY + heelCurve(x) + 0.027);
    }
    heel.closePath();
    const heelGeo = bevelExtrude(heel, 0.10, 0.003, { segments: 1, curveSegments: 1 });
    this._add('oak', tx(this._wuv(heelGeo, 'x'), 0, 0, 0.825));
    this._add('oak', tx(this._board(inner * 2, 0.085, 0.03, 0.003, 'x'), 0, 0.0425, 0.868));
    this._add('shadow', tx(chamferBox(inner * 2, 0.006, 0.87, 0), 0, 0.009, 0.435));
  }

  // -------------------------------------------------------------------------
  // Knee board: kick board with combination pedals, swell shoe in its pocket, knee panels
  // -------------------------------------------------------------------------

  _buildKneeBoard() {
    const w = SIDE_X * 2;
    // Void the pedal keys run into
    this._add('shadow', tx(chamferBox(w, 0.20, 0.01, 0), 0, 0.10, -0.03));
    this._add('shadow', tx(chamferBox(w, 0.01, 0.06, 0), 0, 0.205, -0.03));

    // Kick board in two lengths, leaving a pocket for the swell shoe
    const pocket = { x0: 0.02, x1: 0.20, y0: 0.20, y1: 0.50, depth: 0.085 };
    const spans = [[-SIDE_X, pocket.x0], [pocket.x1, SIDE_X]];
    for (const [xa, xb] of spans) {
      this._add('oak', tx(this._board(xb - xa, pocket.y1 - pocket.y0, 0.022, 0.003, 'x'), (xa + xb) * 0.5, (pocket.y0 + pocket.y1) * 0.5, -0.011));
    }
    const pcx = (pocket.x0 + pocket.x1) * 0.5;
    const pcy = (pocket.y0 + pocket.y1) * 0.5;
    this._add('shadow', tx(chamferBox(pocket.x1 - pocket.x0, pocket.y1 - pocket.y0, 0.006, 0), pcx, pcy, -pocket.depth));
    for (const px of [pocket.x0 + 0.005, pocket.x1 - 0.005]) {
      this._add('oakDark', tx(this._board(0.01, pocket.y1 - pocket.y0, pocket.depth, 0.001, 'y'), px, pcy, -pocket.depth * 0.5));
    }
    this._add('oakDark', tx(this._board(pocket.x1 - pocket.x0, 0.01, pocket.depth, 0.001, 'x'), pcx, pocket.y0 + 0.005, -pocket.depth * 0.5));

    // Knee panels above the kick board
    const place = new THREE.Matrix4().makeTranslation(-SIDE_X, 0.50, -0.012);
    this._panelWall({ w, h: KEYBED_TOP - 0.038 - 0.50, cols: 3, rows: 1, stile: 0.07, rail: 0.045, place });

    // Iron combination pedals with porcelain labels
    const xs = [-0.60, -0.47, -0.34, -0.21, 0.33, 0.46, 0.59, 0.72];
    xs.forEach((x, i) => {
      this._add('shadow', tx(chamferBox(0.03, 0.05, 0.004, 0), x, 0.268, 0.0005));
      this._add('iron', tx(chamferBox(0.016, 0.010, 0.12, 0.002), x, 0.2525, 0.0525, 0.32));
      this._add('iron', tx(chamferBox(0.056, 0.011, 0.038, 0.004), x, 0.2335, 0.112, 0.12));
      if (this._atlas) {
        const plate = atlasPlate(0.064, 0.0206, 0.002, this._atlas.combos[i], this._atlas.plain);
        this._add('porcelain', tx(plate, x, 0.345, 0.0012));
      }
    });

    // Balanced swell shoe: an iron plate faced with ribbed rubber, turning on an axle
    const pivot = new THREE.Group();
    pivot.name = 'SwellShoe';
    pivot.position.set(pcx, 0.33, 0.09);
    const local = new Map([['iron', []], ['rubber', []]]);
    const addLocal = (key, geo) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      local.get(key).push(g);
    };
    const flat = (shape, t, y) => {
      const g = bevelExtrude(shape, t, Math.min(0.002, t * 0.4), { segments: 1, curveSegments: 5 });
      g.rotateX(-Math.PI * 0.5);
      g.translate(0, y, 0);
      return g;
    };
    addLocal('iron', flat(roundedRectShape(0.108, 0.275, 0.022), 0.011, 0));
    addLocal('rubber', flat(roundedRectShape(0.09, 0.25, 0.016), 0.004, 0.0075));
    for (let r = -5; r <= 5; r++) {
      addLocal('rubber', tx(chamferBox(0.086, 0.0035, 0.007, 0.001), 0, 0.011, r * 0.021));
    }
    addLocal('iron', tx(chamferBox(0.108, 0.022, 0.008, 0.002), 0, 0.012, 0.134)); // heel stop
    addLocal('iron', tx(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 12), 0, -0.012, 0, 0, 0, Math.PI * 0.5));
    this._mergeInto(pivot, local);
    this.group.add(pivot);
    this._swellPivot = pivot;
    this._applySwellPose(this._swellCurrent);

    // Lugs carrying the axle
    for (const s of [-1, 1]) {
      this._add('iron', tx(chamferBox(0.008, 0.04, 0.10, 0.002), pcx + s * 0.075, 0.325, 0.045));
    }
  }

  _applySwellPose(val) {
    if (!this._swellPivot) return;
    // Closed: heel down and the plate steep (0.84 rad from horizontal). Open: toe pressed forward.
    this._swellPivot.rotation.x = 0.84 - val * 0.46;
  }

  // -------------------------------------------------------------------------
  // Music desk and open score
  // -------------------------------------------------------------------------

  _buildMusicDesk() {
    const lean = -0.24;
    const origin = new THREE.Matrix4().makeRotationX(lean);
    origin.setPosition(0, TIER_Y0 + TIER_RISE, 0.046);
    const put = (matKey, geo) => {
      geo.applyMatrix4(origin);
      this._add(matKey, geo);
    };

    const W = 0.74;
    const H = 0.36;
    // Shelf with a raised lip
    put('oak', tx(this._board(W + 0.02, 0.02, 0.058, 0.003, 'x'), 0, 0.010, 0.016));
    put('oak', tx(this._board(W + 0.02, 0.012, 0.007, 0.002, 'x'), 0, 0.026, 0.0415));
    // Frame
    for (const s of [-1, 1]) put('oak', tx(this._board(0.03, H - 0.02, 0.016, 0.003, 'y'), s * (W * 0.5 - 0.015), 0.02 + (H - 0.02) * 0.5, -0.004));
    put('oak', tx(this._board(W - 0.06, 0.03, 0.016, 0.003, 'x'), 0, 0.035, -0.004));
    put('oak', tx(this._board(W - 0.06, 0.034, 0.016, 0.003, 'x'), 0, H - 0.017, -0.004));
    put('oak', tx(this._board(W + 0.012, 0.012, 0.024, 0.004, 'x'), 0, H + 0.006, -0.004));
    // Pierced fret panel
    const fretW = W - 0.06;
    const fretH = H - 0.084;
    const fret = bevelExtrude(
      traceryShape(fretW, fretH, { cell: 0.068, mullion: 0.018, foot: 0.018, spring: 0.5, foil: 0.0105 }),
      0.008, 0.0012, { segments: 1, curveSegments: 5 }
    );
    this._wuv(fret, 'y');
    put('oak', tx(fret, -fretW * 0.5, 0.05, -0.004));

    // Brass page holders pivoting on the shelf
    for (const s of [-1, 1]) {
      put('brass', tx(chamferBox(0.008, 0.05, 0.003, 0.001), s * 0.19, 0.045, 0.0445, 0, 0, s * 0.25));
      put('brass', tx(new THREE.CylinderGeometry(0.004, 0.004, 0.006, 10), s * 0.184, 0.024, 0.045, Math.PI * 0.5));
    }

    // Open score: cloth boards, then two page blocks that curve down into the gutter
    const PWm = 0.25;
    const PHm = 0.33;
    const y0 = 0.021;
    put('bookCloth', tx(chamferBox(PWm * 2 + 0.012, PHm + 0.008, 0.004, 0.001), 0, y0 + PHm * 0.5, 0.008));

    const pos = [];
    const uvs = [];
    const quad = (a, b, c, d, ua, ub, uc, ud) => {
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      uvs.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud);
    };
    const nu = 14;
    const zCover = 0.010;
    const surf = (t) => zCover + 0.002 + 0.011 * (1 - Math.exp(-(t * PWm) / 0.028)) - 0.004 * t * t;
    const blank = [0.012, 0.5];
    for (const s of [-1, 1]) {
      const U = (t) => 0.5 + s * t * 0.5;
      for (let i = 0; i < nu; i++) {
        const t0 = i / nu;
        const t1 = (i + 1) / nu;
        const xA = s * t0 * PWm;
        const xB = s * t1 * PWm;
        const zA = surf(t0);
        const zB = surf(t1);
        const a = [xA, y0, zA];
        const b = [xB, y0, zB];
        const c = [xB, y0 + PHm, zB];
        const d = [xA, y0 + PHm, zA];
        if (s > 0) {
          quad(a, b, c, d, [U(t0), 0], [U(t1), 0], [U(t1), 1], [U(t0), 1]);
          quad([xA, y0, zCover], [xB, y0, zCover], b, a, blank, blank, blank, blank);                 // bottom edge
          quad(d, c, [xB, y0 + PHm, zCover], [xA, y0 + PHm, zCover], blank, blank, blank, blank);     // top edge
        } else {
          quad(b, a, d, c, [U(t1), 0], [U(t0), 0], [U(t0), 1], [U(t1), 1]);
          quad([xB, y0, zCover], [xA, y0, zCover], a, b, blank, blank, blank, blank);
          quad(c, d, [xA, y0 + PHm, zCover], [xB, y0 + PHm, zCover], blank, blank, blank, blank);
        }
      }
      // Fore-edge
      const xe = s * PWm;
      const ze = surf(1);
      const e0 = [xe, y0, zCover];
      const e1 = [xe, y0, ze];
      const e2 = [xe, y0 + PHm, ze];
      const e3 = [xe, y0 + PHm, zCover];
      if (s > 0) quad(e1, e0, e3, e2, blank, blank, blank, blank);
      else quad(e0, e1, e2, e3, blank, blank, blank, blank);
    }
    const pages = new THREE.BufferGeometry();
    pages.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    pages.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
    put('paper', toCreasedNormals(pages, 55 * DEG));
  }

  // -------------------------------------------------------------------------
  // Rack lamp
  // -------------------------------------------------------------------------

  _buildLamp() {
    const lamp = new THREE.Group();
    lamp.name = 'RackLamp';
    const topY = TOP_Y + 0.026;
    const axisY = 1.47;
    const axisZ = 0.15;
    const R = 0.029;
    const LEN = 0.50;

    // Two arms rising behind the desk and curving forward over the music
    for (const s of [-1, 1]) {
      const x = s * 0.2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, topY, -0.20),
        new THREE.Vector3(x, topY + 0.16, -0.20),
        new THREE.Vector3(x, axisY - 0.03, -0.165),
        new THREE.Vector3(x, axisY + 0.045, -0.07),
        new THREE.Vector3(x, axisY + 0.05, 0.06),
        new THREE.Vector3(x, axisY + R * 0.9, axisZ - 0.012),
      ], false, 'catmullrom', 0.5);
      this._add('brass', new THREE.TubeGeometry(curve, 32, 0.0058, 8, false));
      // Turned foot
      const foot = new THREE.LatheGeometry([
        new THREE.Vector2(0.027, 0), new THREE.Vector2(0.027, 0.004), new THREE.Vector2(0.021, 0.008),
        new THREE.Vector2(0.012, 0.013), new THREE.Vector2(0.0095, 0.022), new THREE.Vector2(0.012, 0.027),
        new THREE.Vector2(0.008, 0.032), new THREE.Vector2(0.0058, 0.04),
      ], 20);
      this._add('brass', tx(foot, x, topY, -0.20));
      // Knuckle where the arm meets the shade
      this._add('brass', tx(new THREE.SphereGeometry(0.0095, 12, 8), x, axisY + R * 0.92, axisZ - 0.012));
    }

    // Shade: a brass trough open toward the music and keys
    const openDir = Math.atan2(-0.85, -0.5);
    const thetaStart = openDir + 70 * DEG;
    const thetaLen = 220 * DEG;
    const shell = (radius, matKey) => {
      const g = new THREE.CylinderGeometry(radius, radius, LEN, 24, 1, true, thetaStart, thetaLen);
      g.rotateZ(Math.PI * 0.5);
      g.translate(0, axisY, axisZ);
      return matKey ? this._add(matKey, g) : g;
    };
    shell(R, 'brass');
    const inner = new THREE.Mesh(this._trackGeo(shell(R - 0.0008, null)), this.mats.lampInner);
    inner.name = 'LampShadeInner';
    lamp.add(inner);
    for (const s of [-1, 1]) {
      const cap = new THREE.LatheGeometry([
        new THREE.Vector2(0, 0), new THREE.Vector2(R + 0.001, 0), new THREE.Vector2(R + 0.001, 0.004),
        new THREE.Vector2(R * 0.6, 0.009), new THREE.Vector2(0.006, 0.012), new THREE.Vector2(0.008, 0.019),
        new THREE.Vector2(0.004, 0.025), new THREE.Vector2(0, 0.026),
      ], 20);
      this._add('brass', tx(cap, s * (LEN * 0.5), axisY, axisZ, 0, 0, -s * Math.PI * 0.5));
    }
    // Raised bands where the arms take hold of the shade
    for (const s of [-1, 1]) {
      const band = new THREE.CylinderGeometry(R + 0.0012, R + 0.0012, 0.012, 24, 1, true, thetaStart, thetaLen);
      band.rotateZ(Math.PI * 0.5);
      this._add('brass', tx(band, s * 0.2, axisY, axisZ));
    }
    const bulbGeo = new THREE.CapsuleGeometry(0.0085, 0.34, 4, 10);
    bulbGeo.rotateZ(Math.PI * 0.5);
    const bulb = new THREE.Mesh(this._trackGeo(bulbGeo), this.mats.lampBulb);
    bulb.name = 'LampBulb';
    bulb.position.set(0, axisY + 0.004, axisZ + 0.002);
    lamp.add(bulb);

    // The light itself: a soft-edged spot inside the shade, aimed straight down at the keys
    const light = new THREE.SpotLight(LAMP_COLOR, LAMP_INTENSITY, LAMP_DISTANCE, LAMP_ANGLE, LAMP_PENUMBRA, LAMP_DECAY);
    light.name = 'ConsoleLamp';
    light.position.set(0, axisY - 0.012, axisZ);
    light.target.position.set(0, 0.6, axisZ + 0.02);
    light.castShadow = true;
    light.shadow.mapSize.set(LAMP_SHADOW_MAP_SIZE, LAMP_SHADOW_MAP_SIZE);
    light.shadow.camera.near = 0.04;
    light.shadow.camera.far = 3;
    light.shadow.bias = -0.0012;
    light.shadow.normalBias = 0.004;
    light.shadow.radius = 3;
    lamp.add(light, light.target);
    this._lampLight = light;

    this.group.add(lamp);
    this._lampGroup = lamp;
  }

  // -------------------------------------------------------------------------
  // Bench
  // -------------------------------------------------------------------------

  _buildBench() {
    const zc = 0.90;
    const seat = bevelExtrude(roundedRectShape(1.52, 0.36, 0.02), 0.04, 0.007, { segments: 2, curveSegments: 4 });
    seat.rotateX(-Math.PI * 0.5);
    this._add('oak', tx(this._wuv(seat, 'x'), 0, 0.58, zc));
    for (const s of [-1, 1]) {
      this._add('oak', tx(this._board(1.38, 0.07, 0.022, 0.003, 'x'), 0, 0.525, zc + s * 0.14));
    }

    // Slab ends: waisted profile, arched foot, pierced quatrefoil
    const end = new THREE.Shape();
    end.moveTo(-0.19, 0);
    end.lineTo(-0.19, 0.04);
    end.quadraticCurveTo(-0.125, 0.06, -0.12, 0.16);
    end.lineTo(-0.13, 0.44);
    end.quadraticCurveTo(-0.135, 0.53, -0.165, 0.56);
    end.lineTo(0.165, 0.56);
    end.quadraticCurveTo(0.135, 0.53, 0.13, 0.44);
    end.lineTo(0.12, 0.16);
    end.quadraticCurveTo(0.125, 0.06, 0.19, 0.04);
    end.lineTo(0.19, 0);
    end.lineTo(0.10, 0);
    end.quadraticCurveTo(0, 0.13, -0.10, 0);
    end.closePath();
    addQuatrefoilHole(end, 0, 0.34, 0.03);
    for (const s of [-1, 1]) {
      const slab = profileZY(end, 0.04, 0.005, { segments: 2, curveSegments: 8 });
      this._add('oak', tx(this._wuv(slab, 'y'), s * 0.71, 0, zc));
      // Through-tenon of the stretcher, pegged outside the slab
      this._add('oak', tx(this._board(0.03, 0.06, 0.02, 0.003, 'x'), s * 0.74, 0.20, zc + 0.02));
      this._add('oakDark', tx(this._board(0.012, 0.012, 0.05, 0.002, 'z'), s * 0.748, 0.20, zc + 0.02));
    }
    this._add('oak', tx(this._board(1.40, 0.09, 0.026, 0.004, 'x'), 0, 0.20, zc + 0.02));
  }

  // -------------------------------------------------------------------------
  // Public interactive API
  // -------------------------------------------------------------------------

  _applyKeyPose(entry) {
    _m1.makeRotationX(entry.currentAngle);
    _m2.multiplyMatrices(entry.base, _m1);
    for (const part of entry.parts) {
      part.mesh.setMatrixAt(part.index, _m2);
      part.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  _applyKeyTint(entry) {
    for (const part of entry.parts) {
      const dark = entry.isBlack && (entry.manual !== 'pedal' || part.plain);
      let gain = 1;
      if (entry.isDown) gain *= KEY_DOWN_GAIN;
      if (entry.hover) gain *= dark ? SHARP_HOVER_GAIN : KEY_HOVER_GAIN;
      if (part.plain) _color.setRGB(gain, gain, gain);
      else _color.copy(entry.tint).multiplyScalar(gain);
      part.mesh.setColorAt(part.index, _color);
      part.mesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Presses or releases a key or pedal.
   * @param {'great'|'swell'|'pedal'} manual
   * @param {number} midi
   * @param {boolean} isDown
   */
  setKeyState(manual, midi, isDown) {
    const entry = this._keys.get(`${normalizeManual(manual)}:${midi}`);
    if (!entry) return;
    entry.isDown = Boolean(isDown);
    entry.targetAngle = entry.isDown ? entry.maxAngle : 0;
    this._animatingKeys.add(entry);
    this._applyKeyTint(entry);
  }

  /** Releases every held key and pedal. */
  setAllKeysUp() {
    for (const entry of this._keys.values()) {
      if (entry.isDown || Math.abs(entry.currentAngle) > 1e-4) {
        entry.isDown = false;
        entry.targetAngle = 0;
        this._animatingKeys.add(entry);
        this._applyKeyTint(entry);
      }
    }
  }

  /**
   * Draws or cancels a stop.
   * @param {string} stopId
   * @param {boolean} engaged
   */
  setStopState(stopId, engaged) {
    const entry = this._stops.get(stopId);
    if (!entry) return;
    entry.engaged = Boolean(engaged);
    entry.targetPull = entry.engaged ? entry.maxPull : 0;
    entry.face.material = entry.engaged ? this.mats.knobFaceDrawn : this.mats.knobFace;
    this._animatingStops.add(entry);
  }

  /**
   * Sets every drawknob from an array or Set of active stop ids.
   * @param {Iterable<string>} activeStops
   */
  setStops(activeStops) {
    const activeSet = activeStops instanceof Set ? activeStops : new Set(activeStops || []);
    for (const stopId of this._stops.keys()) {
      this.setStopState(stopId, activeSet.has(stopId));
    }
  }

  /**
   * Put a score on the music desk, open at its first page. `null` leaves an empty book.
   * @param {object|null} score a playable score (events, and `sheet.bars` when it has them)
   * @param {{title?: string, composer?: string}} [meta]
   */
  setSheetMusic(score, meta) {
    this._sheet?.setScore(score, meta);
  }

  /** Where the music has got to, in seconds: the page turns when the playing passes it. */
  setSheetTime(sec) {
    this._sheet?.setTime(sec);
  }

  /** Swell shoe position: 0 = closed, 1 = fully open. */
  setSwell(val) {
    this._swellTarget = Math.max(0, Math.min(1, Number(val) || 0));
  }

  /**
   * Nearest key, pedal or drawknob under the ray.
   * @param {THREE.Raycaster} raycaster
   * @returns {{ type: 'key', manual: string, midi: number } | { type: 'stop', stopId: string } | null}
   */
  pickInteractive(raycaster) {
    if (!raycaster || this._pickables.length === 0) return null;
    const hits = raycaster.intersectObjects(this._pickables, false);
    for (let i = 0; i < hits.length; i++) {
      const obj = hits[i].object;
      const info = obj.isInstancedMesh
        ? obj.userData.pick?.[hits[i].instanceId]
        : obj.userData.interactive;
      if (info) {
        return info.type === 'key'
          ? { type: 'key', manual: info.manual, midi: info.midi }
          : { type: 'stop', stopId: info.stopId };
      }
    }
    return null;
  }

  /** Marks the key or drawknob under the pointer (pass null to clear). */
  setHoverTarget(pickResult) {
    const prev = this._hoverEntry;
    let next = null;
    if (pickResult?.type === 'key') {
      next = this._keys.get(`${normalizeManual(pickResult.manual)}:${pickResult.midi}`) || null;
    } else if (pickResult?.type === 'stop') {
      next = this._stops.get(pickResult.stopId) || null;
    }
    if (prev === next) return;
    if (prev) {
      if (prev.stopId) {
        prev.body.material = this.mats.rosewood;
      } else {
        prev.hover = false;
        this._applyKeyTint(prev);
      }
    }
    if (next) {
      if (next.stopId) {
        next.body.material = this.mats.knobHover;
      } else {
        next.hover = true;
        this._applyKeyTint(next);
      }
    }
    this._hoverEntry = next;
  }

  /**
   * Advances key, drawknob and swell-shoe motion.
   * @param {number} dt - frame time in seconds
   */
  update(dt = 0.016) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    if (this._animatingKeys.size > 0) {
      const alpha = 1 - Math.exp(-safeDt * 34);
      for (const entry of this._animatingKeys) {
        const diff = entry.targetAngle - entry.currentAngle;
        if (Math.abs(diff) < 0.0003) {
          entry.currentAngle = entry.targetAngle;
          this._animatingKeys.delete(entry);
        } else {
          entry.currentAngle += diff * alpha;
        }
        this._applyKeyPose(entry);
      }
    }

    if (this._animatingStops.size > 0) {
      const alpha = 1 - Math.exp(-safeDt * 18);
      for (const entry of this._animatingStops) {
        const diff = entry.targetPull - entry.currentPull;
        if (Math.abs(diff) < 0.0002) {
          entry.currentPull = entry.targetPull;
          this._animatingStops.delete(entry);
        } else {
          entry.currentPull += diff * alpha;
        }
        entry.slider.position.z = entry.currentPull;
      }
    }

    const swellDiff = this._swellTarget - this._swellCurrent;
    if (Math.abs(swellDiff) > 0.0005) {
      this._swellCurrent += swellDiff * (1 - Math.exp(-safeDt * 14));
      this._applySwellPose(this._swellCurrent);
    }
  }

  dispose() {
    for (const mesh of this._instanced) mesh.dispose();
    for (const g of this._geometries) g.dispose();
    for (const m of this._materials) m.dispose();
    for (const t of this._ownedTextures) t.dispose();
    if (this._lampLight) this._lampLight.dispose();
    this._instanced.length = 0;
    this._geometries.length = 0;
    this._materials.length = 0;
    this._ownedTextures.length = 0;
    this._keys.clear();
    this._stops.clear();
    this._animatingKeys.clear();
    this._animatingStops.clear();
    this._pickables.length = 0;
    this._hoverEntry = null;
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
