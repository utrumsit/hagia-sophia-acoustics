/**
 * Case (buffet) of the west-gallery organ: facade measurement and joinery.
 *
 * measureFacade() derives every dimension of the case from the pipe layout, and adds what
 * the layout does not hold: the over-length of the tower pipes, the non-speaking pipes
 * that complete the flats, and the pose of the horizontal trumpets.
 *
 * buildCasework() fills one GeoBuilder per material with the static joinery:
 *  - lower case of frame-and-panel work between fluted pilasters, on a moulded plinth;
 *  - impost, bowed out around the great towers, which the horizontal trumpets pass through;
 *  - four pipe towers on gadrooned brackets, with full entablatures, domed caps and urns;
 *  - flats with their own cornices; the central bay in two storeys, with a transom
 *    between the short speaking pipes below and the taller flat above;
 *  - pierced gilded pipe shades cut to the pipe tops, as stacks of alpha-tested shells;
 *  - iron stays and saddles under the horizontal trumpets.
 */

import * as THREE from 'three';
import { computeCathedralLayout } from './cathedral-layout.js';
import { GeoBuilder, Y_UP, offsetPath, profilePen, ellipseArc } from './organ-geo-builder.js';
import { RINCEAU_TILE, SHADE_TILE } from './organ-carving-textures.js';

// ---------------------------------------------------------------------------
// Tuning constants
// ---------------------------------------------------------------------------

// Nothing here casts shadows from the fill lights, so boards inside the case are darkened
// by hand; without it the interior is as bright as the facade.
export const OAK_INTERIOR_SHADE = 0.14;
const OAK_BOARD_TONE_SPREAD = 0.14;    // tone difference between neighbouring boards (+-)
const MOULDING_SHADE = [0.6, 1.16];    // tone of a moulding's internal corners and of its arrises

// Pierced pipe shades.
export const SHADE_SHELLS = 9;         // sheets in the stack
export const SHADE_THICKNESS = 0.036;  // meters from the back board to the crowns
export const SHADE_SHELL_TONE_MIN = 0.42; // tone of the rearmost sheet (see patchShellRelief)
export const GILT_BEAD_COLOR = [0.83, 0.62, 0.28];
export const IRON_COLOR = [0.07, 0.07, 0.075];

// Facade pipes. Tower pipes are shown longer than they speak (the surplus is cut away at
// the back in a real pipe), so that their tops follow a shallow arc under the shade.
const TOWER_TOP_DROP = 0.3;            // drop of the outermost pipe top, as a fraction of the tallest pipe
const FACADE_MAX_SLENDERNESS = 27;     // longest pipe shown, in diameters
const FLAT_SLENDERNESS = 14.5;         // length / diameter of the non-speaking flat pipes
const FLAT_PIPE_GAP = 0.05;            // gap between flat pipes, in diameters
const LOWER_FLAT_V = 0.2;              // meters the pipe tops of the lower central flat dip in the middle
const UPPER_FLAT_V = 0.3;              // the same for the upper central flat
const UPPER_FLAT_OPENING = 0.62;       // height of the opening above the upper flat that shows the swell shutters

// Horizontal trumpets: fanned out from the centre line and raised a little toward the nave.
const CHAMADE_FAN_DEG = 9;             // yaw of the outermost trumpet
const CHAMADE_TILT_DEG = 5;            // upward pitch of every trumpet

// Gadroons of the brackets under the towers.
const BRACKET_GADROON_WIDTH = 0.13;    // lobe width at the full outline, meters
const BRACKET_GADROON_DEPTH = 0.12;    // how far the creases cut in, as a fraction of the radius

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Deterministic pseudo-random number in 0..1 from up to three coordinates. */
function hash(a, b = 0, c = 0) {
  const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

/** Piecewise-linear interpolation through [x, y] points sorted by x (clamped at the ends). */
export function interpolate(points, x) {
  if (points.length === 0) return 0;
  if (x <= points[0][0]) return points[0][1];
  for (let k = 1; k < points.length; k++) {
    if (x <= points[k][0]) {
      const [x0, y0] = points[k - 1];
      const [x1, y1] = points[k];
      const t = (x - x0) / Math.max(1e-6, x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return points[points.length - 1][1];
}

/** Classical entablature profile. Offsets are relative to the frieze face, heights 0..H. */
function entablatureProfile(H, P, soffitDepth = 0.28) {
  return profilePen(-soffitDepth, 0)
    .to(0.012, 0)
    .to(0.012, 0.085 * H)
    .to(0.022, 0.09 * H)
    .to(0.022, 0.165 * H)
    .ovolo(0.014, 0.025 * H, 3)
    .by(0, 0.012 * H)
    .to(0, 0.207 * H)
    .to(0, 0.46 * H)                 // frieze
    .ogee(0.2 * P, 0.07 * H, 3)
    .by(0, 0.012 * H)
    .to(0.2 * P, 0.655 * H)          // dentil band
    .ovolo(0.26 * P, 0.055 * H, 4)
    .to(0.8 * P, 0.715 * H)          // corona soffit
    .to(0.8 * P, 0.82 * H)           // corona
    .by(0.012, 0)
    .cyma(0.2 * P - 0.012, 0.14 * H, 4)
    .to(P, H)
    .to(-0.1, H)
    .pts;
}

/** Turned urn, as [radius, height] fractions of its total height. */
const URN_PROFILE = [
  [0.0, 0.0], [0.4, 0.0], [0.4, 0.035], [0.3, 0.06], [0.15, 0.11], [0.13, 0.16],
  [0.19, 0.18], [0.19, 0.195], [0.13, 0.215], [0.2, 0.25],
  // gadrooned body
  [0.34, 0.3], [0.47, 0.38], [0.55, 0.47], [0.57, 0.54], [0.52, 0.61],
  // shoulder, neck, lid
  [0.36, 0.66], [0.27, 0.69], [0.27, 0.71], [0.38, 0.73], [0.39, 0.75], [0.3, 0.78],
  [0.16, 0.83], [0.07, 0.86], [0.07, 0.875], [0.13, 0.9], [0.14, 0.93], [0.09, 0.97], [0.0, 1.0],
];
const URN_BODY_RANGE = [9, 14]; // profile indices of the gadrooned body

/** Small turned finial (ball and spike), same convention as the urn. */
const FINIAL_PROFILE = [
  [0.0, 0.0], [0.3, 0.0], [0.3, 0.06], [0.16, 0.12], [0.12, 0.2], [0.22, 0.26],
  [0.36, 0.38], [0.4, 0.5], [0.34, 0.62], [0.18, 0.72], [0.1, 0.78], [0.14, 0.82],
  [0.08, 0.9], [0.0, 1.0],
];

/** Ogee cap over a tower, as [radius fraction, height fraction]. */
const TOWER_CAP_PROFILE = [
  [1.0, 0.0], [1.0, 0.07], [0.985, 0.1], [0.965, 0.1], [0.965, 0.135], [0.93, 0.2], [0.85, 0.31],
  [0.72, 0.44], [0.56, 0.56], [0.42, 0.66], [0.32, 0.76], [0.26, 0.86], [0.25, 0.93],
  [0.29, 0.95], [0.29, 1.0], [0.0, 1.0],
];

// ---------------------------------------------------------------------------
// Facade measurements
// ---------------------------------------------------------------------------

/**
 * Derives the case dimensions from the pipe layout: where each tower and flat sits, how
 * tall its pipes are (cornices and shades follow the pipe tops), and the reference
 * planes shared by the joinery. X positions scale with the cathedral width exactly as
 * the pipe layout does; heights and depths shift with the loft.
 *
 * Also returns `visualLength` (Map pipe -> shown length, for over-length tower pipes),
 * `dummyPipes` (non-speaking facade pipes, same shape as layout pipes) and
 * `chamadeAxis(pipe)` (unit direction of a horizontal trumpet).
 */
export function measureFacade(pipes, params) {
  const S = (params.width ?? 18) / 18;
  const dy = (params.loftY ?? 7.4) - 7.4;
  const dz = (params.loftDepth ?? 5.4) - 5.4;
  const X = (x) => x * S;
  const Y = (y) => y + dy;
  const Z = (z) => z + dz;
  const layout = computeCathedralLayout(params);

  const visualLength = new Map();
  const lengthOf = (q) => visualLength.get(q) ?? q.length;
  const top = (q) => q.pos[1] + lengthOf(q);

  const facadePipes = pipes.filter((q) => q.isFacade && !q.isHorizontal);
  const groupOf = (q) => {
    const ax = Math.abs(q.pos[0]) / S;
    if (q.division === 'pedal') return 'pedal';
    if (ax < 1.05) return 'centre';
    if (ax < 1.9) return 'inner';
    if (ax < 3.3) return 'great';
    return 'outer';
  };
  const groups = { pedal: { '-1': [], 1: [] }, great: { '-1': [], 1: [] }, outer: { '-1': [], 1: [] }, inner: { '-1': [], 1: [] }, centre: [] };
  for (const q of facadePipes) {
    const g = groupOf(q);
    if (g === 'centre') groups.centre.push(q);
    else groups[g][q.pos[0] < 0 ? -1 : 1].push(q);
  }
  const maxTop = (list, fallback) => (list.length ? Math.max(...list.map(top)) : fallback);
  const tops = (list) => list.map((q) => [q.pos[0], top(q)]).sort((a, b) => a[0] - b[0]);

  const f = {
    S, dy, dz, X, Y, Z, layout, groups, tops, visualLength, lengthOf,
    // Depth planes
    zBack: Z(1.5),          // outer face of the back wall
    zWall: Z(4.2),          // lower-case panel plane
    zPilaster: Z(4.27),     // face of the lower-case pilasters
    zPostBack: Z(4.18),
    zPost: Z(4.46),         // front face of the upper posts
    zFascia: Z(4.57),       // face of the impost the chamade passes through
    zShade: Z(4.435),
    // Heights
    yDeck: Y(7.4),
    yPlinth: Y(7.56),
    yImpostBase: Y(8.84),
    yImpost: Y(9.235),      // top of the impost rim
    yCentreDeck: Y(9.1),    // toeboard of the central flat, behind the rim
    yPedalBase: Y(8.5),
    yPedalDeck: Y(8.88),
    yRail: Y(10.44),        // transom between the two storeys of the central flat
    // Plan
    xOuter: X(6.7),         // outer face of the case sides
    xPedalInner: X(4.19) - 0.1,
    xCentrePost: X(1.08),
    xCheek: X(1.58) + 0.02,
    posts: {
      centre: { x: X(1.08), w: 0.14 },
      greatInner: { x: X(1.91), w: 0.13 },
      greatOuter: { x: X(3.29), w: 0.13 },
      pedalInner: { x: X(4.19), w: 0.2 },
      pedalOuter: { x: X(6.21), w: 0.2 },
    },
    // Tower pipe ellipses (centre z, radii), matching pipe-layout.js
    pedalTower: { cx: X(5.2), cz: Z(4.02), rx: 1.15 * S, rz: 0.56 },
    greatTower: { cx: X(2.6), cz: Z(4.18), rx: 0.72 * S, rz: 0.44 },
  };
  f.yUpperToe = f.yRail + 0.105;

  // Entablature levels follow the tallest pipe of each section.
  const pedalTop = Math.max(maxTop(groups.pedal[-1], Y(14.2)), maxTop(groups.pedal[1], Y(14.2)));
  const greatTop = Math.max(maxTop(groups.great[-1], Y(13.45)), maxTop(groups.great[1], Y(13.45)));
  const outerTop = Math.max(maxTop(groups.outer[-1], Y(12.25)), maxTop(groups.outer[1], Y(12.25)));
  f.pedalEnt = { under: pedalTop + 0.1, H: 0.62, P: 0.3 };
  f.greatEnt = { under: greatTop + 0.1, H: 0.5, P: 0.25 };
  f.outerEnt = { under: outerTop + 0.3, H: 0.34, P: 0.15 };
  // The central bay stays below the rose window.
  const centreUnder = Math.min(Y(13.22), f.greatEnt.under - 0.33);
  f.centreEnt = { under: centreUnder, H: 0.33, P: 0.15 };
  f.roseBottom = layout.westRoseY - layout.westRoseR;
  // Finials stop short of the vault haunches (pedal towers) and the vault (great towers).
  f.pedalFinialLimit = Math.max(f.pedalEnt.under + f.pedalEnt.H, layout.H * 0.7 + 0.6);
  f.greatFinialLimit = Math.max(f.greatEnt.under + f.greatEnt.H, layout.H - 3.5);

  // Over-length of the tower pipes: tops on a shallow arc instead of the steep steps of
  // the speaking lengths, limited so that no pipe becomes implausibly thin.
  for (const [key, tower] of [['pedal', f.pedalTower], ['great', f.greatTower]]) {
    for (const s of [-1, 1]) {
      const list = groups[key][s];
      if (list.length === 0) continue;
      const highest = Math.max(...list.map((q) => q.pos[1] + q.length));
      for (const q of list) {
        const u = Math.min(1, Math.abs(q.pos[0] - s * tower.cx) / tower.rx);
        const target = highest - TOWER_TOP_DROP * (highest - q.pos[1]) * u * u;
        const shown = Math.min(target - q.pos[1], q.radius * 2 * FACADE_MAX_SLENDERNESS);
        if (shown > q.length) visualLength.set(q, shown);
      }
    }
  }

  // Swell box. Its pipes stand at the back (pipe-layout.js); the shutter front stands
  // just behind the central flat, so the blades are seen between and above its pipes.
  f.swell = {
    halfW: X(1.58),
    yFloor: Y(9.65),
    yRoof: Y(13.42),
    zBack: Z(1.9),
    zFront: Z(4.1),
    shutterSpan: 3.16 * S - 0.2,
    shutterY: Y(11.78),
    shutterZ: Z(4.02),
    shutterH: 2.94,
  };

  // Where the impost face stands at a given x (it bows out around the great towers).
  const bulge = { rx: f.greatTower.rx + 0.16, rz: 0.62 };
  bulge.clip = Math.acos(Math.min(0.999, (f.zFascia - f.greatTower.cz) / bulge.rz));
  f.impostBulge = bulge;
  f.fasciaZ = (x) => {
    const d = (Math.abs(x) - f.greatTower.cx) / bulge.rx;
    if (Math.abs(d) < Math.sin(bulge.clip)) return Math.max(f.zFascia, f.greatTower.cz + bulge.rz * Math.sqrt(1 - d * d));
    return f.zFascia;
  };

  // Wings: the inner flats rise from the centre posts to the great towers under a raking
  // rail. Above the rail stands a second, non-speaking flat.
  f.xCentreFlat = f.posts.centre.x - f.posts.centre.w * 0.5 - 0.012;
  f.wing = {};
  for (const s of [-1, 1]) {
    const a = s * (f.posts.centre.x + f.posts.centre.w * 0.5);
    const b = s * (f.posts.greatInner.x - f.posts.greatInner.w * 0.5);
    const x0 = Math.min(a, b);
    const x1 = Math.max(a, b);
    const innerTops = tops(groups.inner[s]);
    const lowEnd = s > 0 ? x0 : x1;
    const highEnd = s > 0 ? x1 : x0;
    const yLow = Math.max(Y(11.02), interpolate(innerTops, lowEnd) + 0.2);
    const yHigh = Math.min(centreUnder - 0.7, Math.max(yLow + 0.6, interpolate(innerTops, highEnd) + 0.45));
    f.wing[s] = {
      x0, x1, innerTops,
      top: (x) => yLow + (yHigh - yLow) * Math.pow(Math.min(1, Math.abs(x - lowEnd) / (x1 - x0)), 1.7),
    };
  }

  // ---- Non-speaking facade pipes ----------------------------------------------

  const dummies = [];
  const addDummy = (x, toeY, z, length, radius, group) => {
    const foot = Math.min(0.5, Math.max(0.12, length * 0.16 + 0.06));
    dummies.push({
      id: `dummy_${dummies.length}`,
      stopId: null,
      division: 'great',
      midi: 200 + dummies.length,
      pos: [x, toeY, z],
      mouthPos: [x, toeY + foot, z + radius * 0.9],
      length,
      radius,
      material: 'tin',
      isHorizontal: false,
      isFacade: true,
      isDummy: true,
      group,
    });
  };
  /**
   * Fills x0..x1 with pipes standing side by side. Diameters follow the lengths, as in a
   * rank of one scale, and are normalised so the row exactly fills the width.
   */
  const packFlat = ({ x0, x1, z, toe, topAt, group }) => {
    const width = x1 - x0;
    const len = (x) => Math.max(0.25, topAt(x) - toe(x));
    let mean = 0;
    for (let k = 0; k < 9; k++) mean += len(x0 + (width * (k + 0.5)) / 9) / 9;
    const n = Math.max(3, Math.round(width / ((mean / FLAT_SLENDERNESS) * (1 + FLAT_PIPE_GAP))));
    let xs = Array.from({ length: n }, (unused, k) => x0 + (width * (k + 0.5)) / n);
    let ds = [];
    for (let iter = 0; iter < 4; iter++) {
      const lens = xs.map(len);
      const k = width / lens.reduce((sum, v) => sum + v * (1 + FLAT_PIPE_GAP), 0);
      ds = lens.map((v) => v * k);
      let x = x0;
      xs = ds.map((d) => {
        const c = x + d * (1 + FLAT_PIPE_GAP) * 0.5;
        x += d * (1 + FLAT_PIPE_GAP);
        return c;
      });
    }
    xs.forEach((x, k) => addDummy(x, toe(x), z, len(x), ds[k] * 0.5, group));
  };

  // Upper storey of the central flat: tops in a V under an arched shade, which leaves an
  // opening at the top where the swell shutters show.
  const xc = f.xCentreFlat;
  f.upperTop = (x) => centreUnder - UPPER_FLAT_OPENING - 0.2 + UPPER_FLAT_V * Math.pow(Math.min(1, Math.abs(x) / xc), 1.5);
  f.upperShadeBottom = (x) => {
    const t = Math.min(0.985, Math.abs(x) / xc);
    return centreUnder - 0.2 - 0.5 * (1 - Math.sqrt(1 - t * t));
  };
  packFlat({ x0: -xc + 0.01, x1: xc - 0.01, z: Z(4.32), toe: () => f.yUpperToe, topAt: f.upperTop, group: 'upperCentre' });
  // Raked flats above the wings; their feet are hidden behind the wing rails.
  for (const s of [-1, 1]) {
    const w = f.wing[s];
    packFlat({ x0: w.x0 + 0.012, x1: w.x1 - 0.012, z: Z(4.25), toe: (x) => w.top(x) + 0.05, topAt: () => centreUnder - 0.14, group: 'upperWing' });
  }
  // Lower central flat. Its speaking pipes are very short in the middle; over-length
  // brings their tops to a shallow V. They also stand far apart, so a non-speaking pipe
  // goes into every gap.
  const centre = [...groups.centre].sort((a, b) => a.pos[0] - b.pos[0]);
  if (centre.length > 0) {
    const highest = Math.max(...centre.map((q) => q.pos[1] + q.length));
    const reach = Math.max(...centre.map((q) => Math.abs(q.pos[0])), 0.1);
    for (const q of centre) {
      const target = highest - LOWER_FLAT_V * Math.pow(1 - Math.abs(q.pos[0]) / reach, 1.3);
      const shown = Math.min(target - q.pos[1], q.radius * 2 * FACADE_MAX_SLENDERNESS);
      if (shown > q.length) visualLength.set(q, shown);
    }
  }
  for (let k = 0; k < centre.length - 1; k++) {
    const a = centre[k];
    const b = centre[k + 1];
    const gap = b.pos[0] - a.pos[0] - a.radius - b.radius;
    const radius = Math.min((a.radius + b.radius) * 0.5, gap * 0.5 - 0.006);
    if (radius < 0.012) continue;
    addDummy((a.pos[0] + b.pos[0]) * 0.5, a.pos[1], a.pos[2], (lengthOf(a) + lengthOf(b)) * 0.5, radius, 'lowerCentre');
  }
  f.dummyPipes = dummies;
  f.lowerCentreTops = tops([...groups.centre, ...dummies.filter((q) => q.group === 'lowerCentre')]);

  // ---- Horizontal trumpets --------------------------------------------------------

  const chamade = pipes.filter((q) => q.isHorizontal);
  const span = Math.max(0.5, ...chamade.map((q) => Math.abs(q.pos[0])));
  const pitch = (CHAMADE_TILT_DEG * Math.PI) / 180;
  f.chamade = chamade;
  f.chamadeAxis = (q) => {
    const yaw = ((q.pos[0] / span) * CHAMADE_FAN_DEG * Math.PI) / 180;
    return V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  };

  return f;
}

// ---------------------------------------------------------------------------
// Casework
// ---------------------------------------------------------------------------

/**
 * Builds the static joinery. Returns the builders, one per material, so the caller can
 * add to them (the swell box front) before turning them into meshes:
 * { oak, inner, carved, leaf, shade, trim }.
 */
export function buildCasework(f) {
  const oak = new GeoBuilder();     // joinery
  const inner = new GeoBuilder();   // boards inside the case
  const carved = new GeoBuilder();  // carved friezes
  const leaf = new GeoBuilder();    // leaf-carved urn bodies
  const shade = new GeoBuilder();   // pierced gilded pipe shades
  const trim = new GeoBuilder();    // gilded beads, iron stays

  const { Y, Z } = f;
  const INT = OAK_INTERIOR_SHADE;

  // ---- Small helpers -----------------------------------------------------

  /** Tone of one board: no two pieces of oak in a case have the same colour. */
  const boardTone = (a, b, c = 0) => 1 + (hash(a, b, c) - 0.5) * 2 * OAK_BOARD_TONE_SPREAD;

  /** Quad given in any winding; it is flipped if needed to face `facing`. */
  const facingQuad = (b, p0, p1, p2, p3, facing, opts) => {
    const n = new THREE.Vector3().subVectors(p1, p0).cross(new THREE.Vector3().subVectors(p3, p0));
    if (n.dot(facing) >= 0) b.quad(p0, p1, p2, p3, opts);
    else {
      const u = opts?.uvs;
      b.quad(p1, p0, p3, p2, u ? { ...opts, uvs: [u[1], u[0], u[3], u[2]] } : opts);
    }
  };

  /**
   * Frame-and-panel wall on a vertical plane. `map(a, b, d)` turns plane coordinates
   * (a along the wall, b up, d out of the wall) into world space; `facing` is the
   * outward direction. Draws stiles, rails, muntins and raised, fielded panels. Every
   * member has its own tone and its own place in the oak texture.
   */
  const panelWall = (a0, a1, b0, b1, map, facing, { cols = 1, rows = [1], frame = 0.075, tone = 1 } = {}) => {
    const proud = 0.0;
    const ground = -0.024;
    const origin = map(0, 0, 0);
    const seed = origin.x * 3.1 + origin.z * 7.7;
    const rect = (ax0, ax1, bx0, bx1, d, color, grainAlongA) => {
      const du = hash(ax0, bx0, seed) * 3;
      const dv = hash(bx0, ax0, seed + 1.7) * 3;
      const uv = (a, b) => (grainAlongA ? [b + du, a + dv] : [a + du, b + dv]);
      facingQuad(oak, map(ax0, bx0, d), map(ax1, bx0, d), map(ax1, bx1, d), map(ax0, bx1, d), facing, {
        color: color * boardTone(ax0, bx0, seed + d),
        uvs: [uv(ax0, bx0), uv(ax1, bx0), uv(ax1, bx1), uv(ax0, bx1)],
      });
    };
    const colW = (a1 - a0 - frame * (cols + 1)) / cols;
    const totalH = b1 - b0 - frame * (rows.length + 1);
    if (colW < 0.06 || totalH < 0.06 * rows.length) {
      // Too small to panel: a plain board.
      rect(a0, a1, b0, b1, proud, tone, false);
      return;
    }
    const dirA = map(1, 0, 0).sub(origin);
    const dirB = map(0, 1, 0).sub(origin);
    const negA = dirA.clone().negate();
    const negB = dirB.clone().negate();
    // Edge of a frame member, running from the frame face down to the panel ground.
    const sliver = (pa, pb, pc, pd, toward, color) => facingQuad(oak, pa, pb, pc, pd, toward, { color });
    const rowSum = rows.reduce((s, v) => s + v, 0);

    // Rails run the full width; stiles and muntins fit between them.
    let b = b0;
    const railBs = [];
    for (let r = 0; r <= rows.length; r++) {
      rect(a0, a1, b, b + frame, proud, tone, true);
      railBs.push(b);
      if (r < rows.length) b += frame + (totalH * rows[r]) / rowSum;
    }
    for (let r = 0; r < rows.length; r++) {
      const by0 = railBs[r] + frame;
      const by1 = railBs[r + 1];
      for (let c = 0; c <= cols; c++) {
        const ax = a0 + c * (colW + frame);
        rect(ax, ax + frame, by0, by1, proud, tone * 0.97, false);
      }
      for (let c = 0; c < cols; c++) {
        const ax0 = a0 + frame + c * (colW + frame);
        const ax1 = ax0 + colW;
        const bev = Math.min(0.055, colW * 0.22, (by1 - by0) * 0.22);
        // Frame edges down to the panel ground.
        sliver(map(ax0, by0, proud), map(ax1, by0, proud), map(ax1, by0, ground), map(ax0, by0, ground), dirB, tone * 0.8);
        sliver(map(ax0, by1, ground), map(ax1, by1, ground), map(ax1, by1, proud), map(ax0, by1, proud), negB, tone * 0.5);
        sliver(map(ax0, by0, proud), map(ax0, by0, ground), map(ax0, by1, ground), map(ax0, by1, proud), dirA, tone * 0.62);
        sliver(map(ax1, by0, ground), map(ax1, by0, proud), map(ax1, by1, proud), map(ax1, by1, ground), negA, tone * 0.62);
        // Raised panel: bevelled margins around a flat field.
        const fx0 = ax0 + bev;
        const fx1 = ax1 - bev;
        const fy0 = by0 + bev;
        const fy1 = by1 - bev;
        const fieldD = -0.006;
        const field = tone * 0.92 * boardTone(ax0, by0, seed + 4.4);
        rect(fx0, fx1, fy0, fy1, fieldD, field, false);
        const bevel = (p, q, r2, s2, color) => facingQuad(oak, p, q, r2, s2, facing, { color });
        bevel(map(ax0, by0, ground), map(ax1, by0, ground), map(fx1, fy0, fieldD), map(fx0, fy0, fieldD), field * 1.08);
        bevel(map(fx0, fy1, fieldD), map(fx1, fy1, fieldD), map(ax1, by1, ground), map(ax0, by1, ground), field * 0.7);
        bevel(map(ax0, by0, ground), map(fx0, fy0, fieldD), map(fx0, fy1, fieldD), map(ax0, by1, ground), field * 0.86);
        bevel(map(fx1, fy0, fieldD), map(ax1, by0, ground), map(ax1, by1, ground), map(fx1, fy1, fieldD), field * 0.86);
      }
    }
  };
  /**
   * Top of a toeboard or deck, darkening from its front edge toward the back of the
   * case, where in reality the pipes and casework would shade it.
   */
  const deck = (x0, x1, y, zb, zf, color) => {
    const zs = [zf, Math.max(zb, zf - 0.35), Math.max(zb, zf - 0.9), zb];
    const tones = [color, color * 0.8, Math.max(INT, color * 0.3), INT];
    oak.grid([x0, x1].map((x) => zs.map((z) => V3(x, y, z))), {
      color: (i, j) => tones[j],
      uv: (i, j) => [zs[j], i ? x1 : x0],
    });
  };
  const frontMap = (z) => (a, b, d) => V3(a, b, z + d);
  const sideMap = (x, sign) => (a, b, d) => V3(x + sign * d, b, a);
  const FRONT = V3(0, 0, 1);

  /**
   * Upright post or pilaster: a sunk, fluted face between two raised edges, a base block
   * and a small moulded capital.
   */
  const post = (xc, w, y0, y1, zb, zf, { capital = true } = {}) => {
    const x0 = xc - w * 0.5;
    const x1 = xc + w * 0.5;
    const lip = Math.min(0.026, w * 0.2);
    const zs = zf - 0.012;
    const tone = boardTone(xc, y0, zf);
    oak.box(x0, x1, y0, y1, zb, zs, { faces: 'xX', color: tone });
    oak.box(x0, x0 + lip, y0, y1, zs, zf, { faces: 'XZ', color: tone });
    oak.box(x1 - lip, x1, y0, y1, zs, zf, { faces: 'xZ', color: tone });

    // Sunk face, with stopped flutes where the post is wide and tall enough.
    const fx0 = x0 + lip;
    const fx1 = x1 - lip;
    const yf0 = y0 + 0.32;
    const yf1 = y1 - (capital ? 0.27 : 0.1);
    const face = (xa, xb, ya, yb) => oak.quad(V3(xa, ya, zs), V3(xb, ya, zs), V3(xb, yb, zs), V3(xa, yb, zs), {
      color: tone * 0.95,
      uvs: [[xa, ya], [xb, ya], [xb, yb], [xa, yb]],
    });
    const count = fx1 - fx0 > 0.07 && yf1 - yf0 > 0.6 ? (fx1 - fx0 > 0.12 ? 3 : 2) : 0;
    if (count === 0) {
      face(fx0, fx1, y0, y1);
    } else {
      face(fx0, fx1, y0, yf0);
      face(fx0, fx1, yf1, y1);
      const pitch = (fx1 - fx0) / count;
      const gw = pitch * 0.58;
      const gd = gw * 0.45;
      let land = fx0;
      for (let k = 0; k < count; k++) {
        const xa = fx0 + k * pitch + (pitch - gw) * 0.5;
        const xb = xa + gw;
        const xm = (xa + xb) * 0.5;
        face(land, xa, yf0, yf1);
        oak.quad(V3(xa, yf0, zs), V3(xm, yf0, zs - gd), V3(xm, yf1, zs - gd), V3(xa, yf1, zs), { color: tone * 0.56 });
        oak.quad(V3(xm, yf0, zs - gd), V3(xb, yf0, zs), V3(xb, yf1, zs), V3(xm, yf1, zs - gd), { color: tone * 0.8 });
        facingQuad(oak, V3(xa, yf0, zs), V3(xm, yf0, zs - gd), V3(xb, yf0, zs), V3(xb, yf0, zs), Y_UP, { color: tone * 0.7 });
        facingQuad(oak, V3(xa, yf1, zs), V3(xm, yf1, zs - gd), V3(xb, yf1, zs), V3(xb, yf1, zs), V3(0, -1, 0), { color: tone * 0.45 });
        land = xb;
      }
      face(land, fx1, yf0, yf1);
    }

    oak.box(x0 - 0.012, x1 + 0.012, y0, y0 + 0.11, zb, zf + 0.012, { faces: 'xXYZ', grain: 'x', color: tone * 0.96 });
    oak.box(x0 - 0.006, x1 + 0.006, y0 + 0.11, y0 + 0.135, zb, zf + 0.006, { faces: 'xXYZ', grain: 'x', color: tone * 1.06 });
    if (capital) {
      oak.box(x0 - 0.008, x1 + 0.008, y1 - 0.17, y1 - 0.14, zb, zf + 0.008, { faces: 'xXyYZ', grain: 'x', color: tone * 1.06 });
      oak.box(x0 - 0.014, x1 + 0.014, y1 - 0.075, y1 - 0.045, zb, zf + 0.014, { faces: 'xXyYZ', grain: 'x', color: tone * 1.04 });
      oak.box(x0 - 0.024, x1 + 0.024, y1 - 0.045, y1, zb, zf + 0.024, { faces: 'xXyYZ', grain: 'x', color: tone * 0.98 });
    }
  };

  /** Row of dentils along a path, standing `depth` proud of the path offset `inner`. */
  const dentils = (path, innerOffset, depth, y0, y1, width, pitch) => {
    const line = offsetPath(path, innerOffset);
    let carry = pitch * 0.5;
    for (let k = 0; k < line.length - 1; k++) {
      const a = line[k];
      const b = line[k + 1];
      const seg = new THREE.Vector3().subVectors(b, a);
      const len = seg.length();
      if (len < 1e-5) continue;
      const t = seg.clone().multiplyScalar(1 / len);
      const n = new THREE.Vector3().crossVectors(t, Y_UP);
      let s = carry;
      for (; s < len; s += pitch) {
        const c = a.clone().addScaledVector(t, s);
        const l = c.clone().addScaledVector(t, -width * 0.5);
        const r = c.clone().addScaledVector(t, width * 0.5);
        const lf = l.clone().addScaledVector(n, depth);
        const rf = r.clone().addScaledVector(n, depth);
        const at = (p, y) => V3(p.x, y, p.z);
        oak.quad(at(lf, y0), at(rf, y0), at(rf, y1), at(lf, y1), { color: 1.04 });
        oak.quad(at(l, y0), at(lf, y0), at(lf, y1), at(l, y1), { color: 0.7 });
        oak.quad(at(rf, y0), at(r, y0), at(r, y1), at(rf, y1), { color: 0.7 });
        oak.quad(at(l, y0), at(r, y0), at(rf, y0), at(lf, y0), { color: 0.5 });
      }
      carry = s - len;
    }
  };

  /**
   * Entablature swept along a path (frieze face on the path), with dentils and a carved
   * frieze. Returns the swept grid and the top height.
   */
  const entablature = (path, ent, { soffit = 0.28, carve = true } = {}) => {
    const { under, H, P } = ent;
    const prof = entablatureProfile(H, P, soffit).map(([o, h]) => [o, under + h]);
    const grid = oak.sweep(path, prof, { crease: 30, shade: MOULDING_SHADE, color: boardTone(path[0].x, under) });
    const dentW = 0.05 * (H / 0.5);
    dentils(path, 0.2 * P, 0.2 * P, under + 0.548 * H, under + 0.648 * H, dentW, dentW * 1.75);
    if (carve) {
      const lens = [0];
      for (let k = 1; k < path.length; k++) lens.push(lens[k - 1] + path[k].distanceTo(path[k - 1]));
      const strip = [[0.004, under + 0.222 * H], [0.004, under + 0.448 * H]];
      const rowMeters = RINCEAU_TILE.height * 0.5;
      const stripH = 0.226 * H;
      const uPerMeter = rowMeters / stripH / RINCEAU_TILE.width;
      carved.sweep(path, strip, { uv: (i, j) => [lens[i] * uPerMeter, 0.02 + 0.46 * j] });
    }
    return { grid, top: under + H };
  };

  /**
   * Pierced pipe shade: a strip between a top and a bottom curve over a list of plan
   * points, as a stack of sheets from the back board (rearmost, darkest vertex colour)
   * to the crowns of the carving (front). The texture is laid from the lower edge
   * upward, so the border moulding of the carving follows the pipe tops, and mirrored
   * about the middle of the strip.
   */
  const shadeStrip = (cols, { bead = true } = {}) => {
    // cols: [{ p: Vector3 (plan position, y ignored), n: outward normal, yb, yt }]
    const lens = [0];
    for (let k = 1; k < cols.length; k++) lens.push(lens[k - 1] + Math.hypot(cols[k].p.x - cols[k - 1].p.x, cols[k].p.z - cols[k - 1].p.z));
    const mid = lens[lens.length - 1] * 0.5;
    for (let layer = 0; layer < SHADE_SHELLS; layer++) {
      const t = layer / (SHADE_SHELLS - 1);
      const off = -SHADE_THICKNESS * (1 - t);
      const P = cols.map((c) => [
        V3(c.p.x + c.n.x * off, c.yb, c.p.z + c.n.z * off),
        V3(c.p.x + c.n.x * off, c.yt, c.p.z + c.n.z * off),
      ]);
      shade.grid(P, {
        color: SHADE_SHELL_TONE_MIN + (1 - SHADE_SHELL_TONE_MIN) * t,
        uv: (i, j) => [(lens[i] - mid) / SHADE_TILE.width, j ? (cols[i].yt - cols[i].yb) / SHADE_TILE.height : 0],
      });
    }
    if (bead) {
      // Gilded bead under the lower edge.
      const path = cols.map((c) => V3(c.p.x - c.n.x * SHADE_THICKNESS * 0.4, c.yb - 0.006, c.p.z - c.n.z * SHADE_THICKNESS * 0.4));
      const r = 0.013;
      const circle = [];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        circle.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      trim.sweep(path, circle, { closeJ: true, color: GILT_BEAD_COLOR, crease: 80 });
    }
  };

  /** Lathe-turned ornament from a normalised [radius, height] profile. */
  const turned = (profile, cx, y0, cz, height, { radius = height, segments = 16, bodyRange = null, tone = 0.95 } = {}) => {
    const pts = profile.map(([r, h]) => [r * radius, h * height]);
    const opts = { segments, color: tone, crease: 40, grain: 'j', shade: MOULDING_SHADE };
    if (!bodyRange) {
      oak.revolve(pts, cx, y0, cz, opts);
      return;
    }
    const [b0, b1] = bodyRange;
    oak.revolve(pts.slice(0, b0 + 1), cx, y0, cz, opts);
    oak.revolve(pts.slice(b1), cx, y0, cz, opts);
    const body = pts.slice(b0, b1 + 1);
    const hSpan = body[body.length - 1][1] - body[0][1];
    leaf.revolve(body, cx, y0, cz, {
      segments,
      color: tone,
      uv: (i, j) => [(i / segments) * 3, 0.04 + 0.9 * ((body[j][1] - body[0][1]) / hSpan)],
    });
  };

  /**
   * Carved bracket (cul-de-lampe) under a tower: the outline of the tower base drawn
   * in toward a point on the wall below, with a pendant, a gadrooned bulb and
   * mouldings at the top.
   */
  const bracket = (arcOutline, anchorX, anchorZ, yTop, height) => {
    // Carry both ends of the outline back to the wall so the bracket has closed sides.
    const first = arcOutline[0];
    const last = arcOutline[arcOutline.length - 1];
    const outline = [
      V3(first.x - (first.z - anchorZ) * 0.35, 0, anchorZ - 0.02),
      ...arcOutline,
      V3(last.x + (last.z - anchorZ) * 0.35, 0, anchorZ - 0.02),
    ];
    // [scale toward the anchor, height fraction] from the pendant tip upward: a turned
    // pendant, a gadrooned bulb, a collar, a cove and the mouldings under the tower base.
    const pendant = [[0.0, 0.0], [0.045, 0.008], [0.085, 0.035], [0.095, 0.065], [0.07, 0.095], [0.05, 0.11], [0.05, 0.118], [0.1, 0.125], [0.125, 0.14], [0.1, 0.155], [0.09, 0.16]];
    const bulb = [[0.09, 0.16], [0.17, 0.185], [0.29, 0.24], [0.4, 0.31], [0.49, 0.39], [0.545, 0.465], [0.56, 0.52]];
    const bulbRelief = [0, 0.6, 1, 1, 1, 0.7, 0];
    const upper = [
      [0.56, 0.52], [0.6, 0.52], [0.6, 0.535], [0.635, 0.545], [0.65, 0.56], [0.635, 0.575], [0.61, 0.582],
      [0.615, 0.63], [0.65, 0.69], [0.72, 0.745], [0.82, 0.785], [0.9, 0.8],
      [0.9, 0.825], [0.93, 0.84], [0.965, 0.87], [0.985, 0.905], [0.99, 0.93], [1.0, 0.93], [1.0, 1.0],
    ];
    const at = (q, s, h) => V3(anchorX + (q.x - anchorX) * s, yTop - height + h * height, anchorZ + (q.z - anchorZ) * s);
    const rows = (prof) => outline.map((q) => prof.map(([s, h]) => at(q, s, h)));
    oak.grid(rows(pendant), { crease: 40, color: 0.92, grain: 'j' });
    oak.grid(rows(upper), { crease: 32, grain: 'i' });

    // Gadroons: the outline is resampled evenly so every lobe gets the same width.
    const lens = [0];
    for (let k = 1; k < outline.length; k++) lens.push(lens[k - 1] + outline[k].distanceTo(outline[k - 1]));
    const arc = lens[lens.length - 1];
    const lobes = Math.max(6, Math.round(arc / BRACKET_GADROON_WIDTH));
    const perLobe = 8;
    const fine = [];
    let seg = 1;
    for (let k = 0; k <= lobes * perLobe; k++) {
      const d = (arc * k) / (lobes * perLobe);
      while (seg < lens.length - 1 && lens[seg] < d) seg++;
      const t = (d - lens[seg - 1]) / Math.max(1e-6, lens[seg] - lens[seg - 1]);
      fine.push(new THREE.Vector3().lerpVectors(outline[seg - 1], outline[seg], Math.min(1, t)));
    }
    const swellOf = (k) => Math.sqrt(Math.abs(Math.sin((Math.PI * k) / perLobe)));
    const lobed = fine.map((q, k) => bulb.map(([s, h], j) => at(q, s * (1 - BRACKET_GADROON_DEPTH * bulbRelief[j] * (1 - swellOf(k))), h)));
    // The creases between the lobes hold the dark; the crowns are rubbed.
    oak.grid(lobed, { crease: 50, grain: 'j', color: (i, j) => 0.62 + 0.42 * (1 - bulbRelief[j] * (1 - swellOf(i))) });
  };

  // ---- Lower case (soubassement) ------------------------------------------

  const xo = f.xOuter;

  // Plinth and base moulding around the three free sides.
  const around = (z, grow) => [V3(-xo - grow, 0, f.zBack), V3(-xo - grow, 0, z), V3(xo + grow, 0, z), V3(xo + grow, 0, f.zBack)];
  const plinth = profilePen(0.09, f.yDeck)
    .to(0.09, f.yDeck + 0.15)
    .cavetto(-0.03, 0.03, 4)
    .by(-0.01, 0)
    .by(0, 0.014)
    .ovolo(-0.04, 0.04, 4)
    .by(-0.006, 0)
    .to(0, f.yDeck + 0.245)
    .pts;
  oak.sweep(around(f.zWall, 0), plinth, { crease: 30, color: 0.92 });

  // Panelled front, bay by bay between the pilasters that carry the posts above.
  const pilasterXs = [];
  for (const key of ['centre', 'greatInner', 'greatOuter', 'pedalInner', 'pedalOuter']) {
    pilasterXs.push([f.posts[key].x, f.posts[key].w], [-f.posts[key].x, f.posts[key].w]);
  }
  pilasterXs.sort((a, b) => a[0] - b[0]);
  const yPanel0 = f.yDeck + 0.245;
  const yPanel1 = f.yImpostBase + 0.02;
  for (const [px, pw] of pilasterXs) post(px, pw + 0.02, yPanel0, yPanel1, f.zWall, f.zPilaster, { capital: false });
  const edges = [-xo, ...pilasterXs.flatMap(([px, pw]) => [px - pw * 0.5 - 0.01, px + pw * 0.5 + 0.01]), xo];
  for (let k = 0; k < edges.length; k += 2) {
    const a0 = edges[k];
    const a1 = edges[k + 1];
    const w = a1 - a0;
    if (w < 0.16) continue;
    const cols = w < 0.95 ? 1 : w < 1.5 ? 2 : 3;
    panelWall(a0, a1, yPanel0, yPanel1, frontMap(f.zWall), FRONT, { cols, rows: [1.75, 1] });
  }

  // Case sides and back.
  const pedalTopY = f.pedalEnt.under;
  for (const s of [-1, 1]) {
    const map = sideMap(s * xo, s);
    const facing = V3(s, 0, 0);
    panelWall(f.zBack, f.zWall, yPanel0, yPanel1, map, facing, { cols: 2, rows: [1.75, 1], tone: 0.92 });
    const upperH = pedalTopY - f.yPedalDeck;
    panelWall(f.zBack, Z(4.3), f.yPedalDeck, pedalTopY, map, facing, { cols: 2, rows: upperH > 3 ? [1, 1, 1] : [1], frame: 0.1, tone: 0.92 });
    // Inner faces of the side walls.
    const xi = s * (xo - 0.07);
    inner.box(Math.min(xi, s * xo), Math.max(xi, s * xo), f.yDeck, pedalTopY, f.zBack, Z(4.3), { faces: s > 0 ? 'x' : 'X', color: INT });
  }
  // Back wall. Below the roofs of the flats its inner face is only seen through gaps, so
  // it takes the unlit interior shade; above them it stands in the open and is seen from
  // high viewpoints, so it is ordinary boarded oak.
  const yBackOpen = Math.min(f.outerEnt.under, pedalTopY);
  inner.box(-xo, xo, f.yDeck, yBackOpen, f.zBack - 0.07, f.zBack, { faces: 'Z', color: INT, grain: 'y' });
  inner.box(-xo, xo, f.yDeck, pedalTopY, f.zBack - 0.07, f.zBack, { faces: 'z', color: INT, grain: 'y' });
  if (pedalTopY > yBackOpen + 0.05) {
    oak.box(-xo, xo, yBackOpen, pedalTopY, f.zBack - 0.07, f.zBack, { faces: 'Z', color: 0.62, grain: 'y' });
  }

  // ---- Impost with the chamade openings ------------------------------------

  const bulge = f.impostBulge;
  const bulgeArc = (side) => ellipseArc(side * f.greatTower.cx, f.greatTower.cz, bulge.rx, bulge.rz, -bulge.clip, bulge.clip, 0, 20);
  const xImpostEnd = f.xPedalInner - 0.05;
  const xGutter = f.xCentrePost - 0.07;
  const impostLower = (pen) => pen
    .by(0.03, 0)
    .by(0, 0.03)
    .cavetto(0.14, 0.12, 5)
    .by(0.02, 0)
    .by(0, 0.022)
    .ovolo(0.1, 0.07, 4)
    .by(0.04, 0)
    .by(0, 0.006);
  const yb = f.yImpostBase;
  const impostFlush = impostLower(profilePen(-0.33, yb)).to(0, f.yImpost - 0.02).to(-0.012, f.yImpost).to(-0.42, f.yImpost).pts;
  const impostGutter = impostLower(profilePen(-0.33, yb)).to(0, f.yImpost - 0.02).to(-0.012, f.yImpost).to(-0.06, f.yImpost).to(-0.06, f.yCentreDeck).to(-0.38, f.yCentreDeck).pts;
  const leftImpost = [V3(-xImpostEnd, 0, f.zWall), V3(-xImpostEnd, 0, f.zFascia), ...bulgeArc(-1), V3(-xGutter, 0, f.zFascia)];
  const rightImpost = [V3(xGutter, 0, f.zFascia), ...bulgeArc(1), V3(xImpostEnd, 0, f.zFascia), V3(xImpostEnd, 0, f.zWall)];
  oak.sweep(leftImpost, impostFlush, { crease: 30, shade: MOULDING_SHADE });
  oak.sweep(rightImpost, impostFlush, { crease: 30, shade: MOULDING_SHADE });
  oak.sweep([V3(-xGutter, 0, f.zFascia), V3(xGutter, 0, f.zFascia)], impostGutter, { crease: 30, shade: MOULDING_SHADE });
  for (const s of [-1, 1]) {
    // Deck behind the rim, and the closed ends of the central gutter under the posts.
    const x0 = s > 0 ? xGutter : -f.xPedalInner;
    const x1 = s > 0 ? f.xPedalInner : -xGutter;
    deck(x0, x1, f.yImpost - 0.005, f.zBack, f.zFascia - 0.07, 0.7);
    oak.box(s > 0 ? xGutter : -xGutter - 0.14, s > 0 ? xGutter + 0.14 : -xGutter, f.yCentreDeck, f.yImpost, f.zPostBack, f.zFascia - 0.06, { faces: s > 0 ? 'xY' : 'XY' });
    // Solid deck inside the bow of the impost around each great tower.
    const arc = offsetPath(bulgeArc(s), -0.3, f.yImpost - 0.004);
    oak.fan(arc, V3(s * f.greatTower.cx, f.yImpost - 0.004, f.zFascia - 0.3), Y_UP, { color: 0.85 });
    // Bracket under the great tower.
    const outline = offsetPath(bulgeArc(s), -0.31, 0);
    bracket(outline, s * f.greatTower.cx, f.zWall + 0.03, yb + 0.03, 0.86);
  }
  // Central toeboard behind the gutter, running back to the swell front.
  oak.box(-xGutter, xGutter, f.yCentreDeck, f.yImpost, f.swell.zFront - 0.1, f.zWall + 0.04, { faces: 'Z', color: 0.8, grain: 'x' });
  deck(-xGutter, xGutter, f.yImpost, f.swell.zFront - 0.1, f.zWall + 0.04, 0.8);
  oak.box(-xGutter, xGutter, yb, f.yCentreDeck, f.zWall, f.zFascia - 0.06, { faces: 'Y', color: 0.75, grain: 'x' });

  // ---- Pedal tower bases ----------------------------------------------------

  const pedal = f.pedalTower;
  const pedalBase = { rx: pedal.rx + 0.1, rz: 0.76, zClip: Z(4.36) };
  pedalBase.clip = Math.acos(Math.min(0.999, (pedalBase.zClip - pedal.cz) / pedalBase.rz));
  const pedalHalf = pedal.cx - f.xPedalInner;
  pedalBase.clip = Math.min(pedalBase.clip, Math.asin(Math.min(0.999, (pedalHalf - 0.004) / pedalBase.rx)));
  const pedalArc = (side) => ellipseArc(side * pedal.cx, pedal.cz, pedalBase.rx, pedalBase.rz, -pedalBase.clip, pedalBase.clip, 0, 28);
  const ypb = f.yPedalBase;
  const pedalProfile = profilePen(-0.19, ypb)
    .by(0.02, 0)
    .by(0, 0.025)
    .cavetto(0.09, 0.1, 5)
    .by(0.015, 0)
    .by(0, 0.02)
    .ovolo(0.065, 0.055, 4)
    .to(0, f.yPedalDeck - 0.015)
    .to(-0.012, f.yPedalDeck)
    .to(-0.5, f.yPedalDeck)
    .pts;
  for (const s of [-1, 1]) {
    const arc = pedalArc(s);
    const run = s > 0
      ? [...arc, V3(xo + 0.06, 0, pedalBase.zClip), V3(xo + 0.06, 0, f.zBack)]
      : [V3(-xo - 0.06, 0, f.zBack), V3(-xo - 0.06, 0, pedalBase.zClip), ...arc];
    const baseGrid = oak.sweep(run, pedalProfile, { crease: 30, shade: MOULDING_SHADE });
    // Close the cut end of the moulding that faces the outer flat.
    const endRow = (s > 0 ? baseGrid[0] : baseGrid[baseGrid.length - 1]).map((q) => q.clone());
    endRow.push(endRow[0].clone());
    oak.fan(endRow, V3(endRow[0].x, (ypb + f.yPedalDeck) * 0.5 + 0.08, pedalBase.zClip - 0.2), V3(-s, 0, 0), { color: 0.9 });
    oak.fan(offsetPath(arc, -0.3, f.yPedalDeck - 0.004), V3(s * pedal.cx, f.yPedalDeck - 0.004, pedalBase.zClip - 0.3), Y_UP, { color: 0.85 });
    const x0 = s > 0 ? f.xPedalInner : -xo;
    const x1 = s > 0 ? xo : -f.xPedalInner;
    // Tower toeboard, bombarde chest and the low deck the wooden basses stand on.
    deck(x0, x1, f.yPedalDeck - 0.005, Z(3.55), pedalBase.zClip - 0.1, 0.7);
    inner.box(x0, x1, Y(8.4), Y(8.995), Z(3.15), Z(3.55), { faces: 'YZ', color: INT, grain: 'x' });
    inner.box(x0, x1, f.yDeck, Y(8.395), f.zBack, Z(3.15), { faces: 'Y', color: INT, grain: 'x' });
    bracket(offsetPath(arc, -0.18, 0), s * pedal.cx, f.zWall + 0.03, ypb + 0.03, 0.82);
  }

  // ---- Posts ----------------------------------------------------------------

  for (const s of [-1, 1]) {
    post(s * f.posts.centre.x, f.posts.centre.w, f.yCentreDeck, f.centreEnt.under, f.zPostBack + 0.08, f.zPost);
    post(s * f.posts.greatInner.x, f.posts.greatInner.w, f.yImpost, f.greatEnt.under, f.zPostBack, f.zPost);
    post(s * f.posts.greatOuter.x, f.posts.greatOuter.w, f.yImpost, f.greatEnt.under, f.zPostBack, f.zPost);
    post(s * f.posts.pedalInner.x, f.posts.pedalInner.w, f.yPedalDeck, f.pedalEnt.under, f.zPostBack, f.zPost);
    post(s * f.posts.pedalOuter.x, f.posts.pedalOuter.w, f.yPedalDeck, f.pedalEnt.under, f.zPostBack, f.zPost);
    // Outer wing pier between the pedal tower and the case side, with a sunk panel.
    const wx0 = s * (f.posts.pedalOuter.x + f.posts.pedalOuter.w * 0.5);
    const wx1 = s * xo;
    panelWall(Math.min(wx0, wx1), Math.max(wx0, wx1), f.yPedalDeck, f.pedalEnt.under, frontMap(Z(4.3)), FRONT, { cols: 1, rows: [1, 1.4], frame: 0.07 });
  }

  // ---- Towers -----------------------------------------------------------------

  /**
   * Upper part of a pipe tower: entablature bowed around the pipes, pipe shade,
   * blocking course, ogee cap, urn and corner finials.
   */
  const towerTop = ({ side, tower, xL, xR, ent, pipes, postInset, urnHeight, capHeight, finialLimit, exposedFrom }) => {
    const cx = side * tower.cx;
    const frieze = { rx: tower.rx + 0.15, rz: tower.rz + 0.15 };
    const half = Math.min(cx - xL, xR - cx);
    let clip = Math.acos(Math.min(0.999, (f.zPost - tower.cz) / frieze.rz));
    clip = Math.min(clip, Math.asin(Math.min(0.999, (half - 0.006) / frieze.rx)));
    const arc = ellipseArc(cx, tower.cz, frieze.rx, frieze.rz, -clip, clip, 0, 30);
    const path = [V3(xL, 0, f.zBack), V3(xL, 0, f.zPost), ...arc, V3(xR, 0, f.zPost), V3(xR, 0, f.zBack)];
    const { grid, top } = entablature(path, ent, { soffit: 0.34 });

    // Roof, blocking course and its cap.
    const outline = grid.map((row) => row[row.length - 1].clone());
    outline.push(outline[0].clone());
    const mid = V3(cx, top, (f.zBack + f.zPost) * 0.5);
    oak.fan(outline, mid, Y_UP, { color: 0.8 });
    const block = [[-0.05, top], [-0.05, top + 0.085], [-0.065, top + 0.1], [-0.4, top + 0.1]];
    oak.sweep(path, block, { crease: 30, shade: MOULDING_SHADE });
    const yRoof = top + 0.098;
    oak.fan(offsetPath(path, -0.3, yRoof).concat([V3(xL + 0.3, yRoof, f.zBack)]), V3(cx, yRoof, (f.zBack + f.zPost) * 0.5), Y_UP, { color: 0.8 });

    // Side walls where the tower rises above its neighbours.
    for (const [xw, fromY, dir] of exposedFrom) {
      if (ent.under - fromY > 0.05) {
        panelWall(f.zBack, f.zPostBack, fromY, ent.under, sideMap(xw, dir), V3(dir, 0, 0), { cols: 2, rows: [1], frame: 0.08, tone: 0.9 });
      }
    }

    // Pipe shade hanging from the entablature, following the pipe tops.
    const shadeR = { rx: tower.rx + 0.168, rz: tower.rz + 0.168 };
    const aMax = Math.asin(Math.min(0.999, (half - postInset) / shadeR.rx));
    const topsList = f.tops(pipes);
    const cols = [];
    const N = 40;
    for (let k = 0; k <= N; k++) {
      const a = -aMax + (2 * aMax * k) / N;
      const px = cx + Math.sin(a) * shadeR.rx;
      const pz = Math.max(f.zPost - 0.02, tower.cz + Math.cos(a) * shadeR.rz);
      const u = Math.abs(Math.sin(a) * shadeR.rx) / (half - postInset);
      const n = V3(Math.sin(a) / shadeR.rx, 0, Math.cos(a) / shadeR.rz).normalize();
      const follow = interpolate(topsList, px) - 0.08;
      const droop = ent.under - (0.26 + 0.44 * u * u);
      const ybot = Math.min(ent.under - 0.2, Math.max(follow, droop));
      cols.push({ p: V3(px, 0, pz), n, yb: ybot, yt: ent.under });
    }
    shadeStrip(cols);

    // Ogee cap over the bow, the urn on top of it, and a small finial over each post.
    const room = finialLimit - yRoof;
    const cap = room > capHeight + 0.75 ? capHeight : 0;
    if (cap > 0) {
      const ex = Math.min(half - 0.05, frieze.rx) * 0.95;
      const ez = frieze.rz * 0.95;
      const capProfile = TOWER_CAP_PROFILE.map(([r, h]) => [r, h * cap]);
      oak.revolve(capProfile, cx, yRoof, tower.cz, { segments: 36, ex, ez, crease: 40, grain: 'j', shade: MOULDING_SHADE, color: 0.94 });
    }
    const yUrn = yRoof + cap;
    const h = Math.min(urnHeight, room - cap - 0.3);
    const uz = cap > 0 ? tower.cz : tower.cz + tower.rz * 0.35;
    if (h > 0.4) {
      const pw = h * 0.2;
      oak.box(cx - pw, cx + pw, yUrn, yUrn + h * 0.2, uz - pw, uz + pw, { faces: 'xXzZY' });
      oak.box(cx - pw - 0.02, cx + pw + 0.02, yUrn + h * 0.2, yUrn + h * 0.235, uz - pw - 0.02, uz + pw + 0.02, { faces: 'xXzZyY', grain: 'x', color: 1.08 });
      turned(URN_PROFILE, cx, yUrn + h * 0.235, uz, h, { radius: h * 0.62, segments: 20, bodyRange: URN_BODY_RANGE });
    }
    if (room > 0.45) {
      for (const fx of [xL + 0.12, xR - 0.12]) {
        turned(FINIAL_PROFILE, fx, yRoof, f.zPost - 0.12, Math.min(0.42, room - 0.05), { radius: 0.2, segments: 12 });
      }
    }
    return top;
  };

  const outerRoofY = f.outerEnt.under + f.outerEnt.H;
  const centreRoofY = f.centreEnt.under + f.centreEnt.H;
  for (const s of [-1, 1]) {
    const gi = f.posts.greatInner.x - f.posts.greatInner.w * 0.5;
    const go = f.posts.greatOuter.x + f.posts.greatOuter.w * 0.5;
    towerTop({
      side: s,
      tower: f.greatTower,
      xL: s > 0 ? gi : -go,
      xR: s > 0 ? go : -gi,
      ent: f.greatEnt,
      pipes: f.groups.great[s],
      postInset: f.posts.greatInner.w,
      urnHeight: 0.72,
      capHeight: 0.4,
      finialLimit: f.greatFinialLimit,
      exposedFrom: [[s * go, outerRoofY, s], [s * gi, centreRoofY, -s]],
    });
    towerTop({
      side: s,
      tower: f.pedalTower,
      xL: s > 0 ? f.xPedalInner : -xo,
      xR: s > 0 ? xo : -f.xPedalInner,
      ent: f.pedalEnt,
      pipes: f.groups.pedal[s],
      postInset: f.posts.pedalInner.w,
      urnHeight: 0.95,
      capHeight: 0.52,
      finialLimit: f.pedalFinialLimit,
      exposedFrom: [[s * f.xPedalInner, outerRoofY, -s]],
    });
  }

  // ---- Flats ------------------------------------------------------------------

  /** Flat shade on the facade plane between x0 and x1 with given edge functions. */
  const flatShade = (x0, x1, zPlane, topFn, bottomFn, opts) => {
    const cols = [];
    const N = Math.max(8, Math.round((x1 - x0) / 0.035));
    for (let k = 0; k <= N; k++) {
      const x = x0 + ((x1 - x0) * k) / N;
      const yt = topFn(x);
      cols.push({ p: V3(x, 0, zPlane), n: FRONT, yb: Math.min(yt - 0.05, bottomFn(x)), yt });
    }
    shadeStrip(cols, opts);
  };

  /**
   * Cornice of a flat. It runs across the posts at either end and returns into the
   * towers behind them, so no cut end of the moulding shows.
   */
  const flatCornice = (xa, xb, ent) => entablature(
    [V3(xa, 0, f.zPostBack), V3(xa, 0, f.zPost), V3(xb, 0, f.zPost), V3(xb, 0, f.zPostBack)],
    ent,
    { soffit: 0.2 }
  );

  /** Moulded capping rail on a path in the facade plane: 4 cm high, `halfD` deep each way. */
  const facadeRail = (path, halfD) => {
    const rail = [[0, -halfD], [0.022, -halfD], [0.04, -halfD * 0.55], [0.04, halfD * 0.55], [0.022, halfD], [0, halfD]];
    oak.sweep(path, rail, { binormal: V3(0, 0, -1), crease: 40, grain: 'i', color: 1.05 });
  };

  for (const s of [-1, 1]) {
    // Outer flat, between the great and pedal towers.
    const a = s * (f.posts.greatOuter.x + f.posts.greatOuter.w * 0.5);
    const b = s * (f.posts.pedalInner.x - f.posts.pedalInner.w * 0.5);
    const x0 = Math.min(a, b);
    const x1 = Math.max(a, b);
    const ca = s * (f.posts.greatOuter.x - f.posts.greatOuter.w * 0.5);
    const cb = s * (f.posts.pedalInner.x + f.posts.pedalInner.w * 0.5);
    flatCornice(Math.min(ca, cb), Math.max(ca, cb), f.outerEnt);
    oak.box(x0, x1, outerRoofY - 0.02, outerRoofY - 0.004, f.zBack, f.zPost, { faces: 'Y', color: 0.8, grain: 'x' });
    const outerTops = f.tops(f.groups.outer[s]);
    flatShade(x0, x1, f.zShade, () => f.outerEnt.under + 0.015, (x) => Math.max(interpolate(outerTops, x) - 0.06, f.outerEnt.under - 0.7));
    // Board behind the flat, so the gaps between its pipes do not open into the case.
    inner.box(x0, x1, f.yImpost, f.outerEnt.under, f.zPostBack - 0.06, f.zPostBack - 0.04, { faces: 'Z', color: INT * 1.6 });

    // Inner flat: a pierced wing rising from the centre post to the great tower, under
    // a raking rail. The raked flat above it is non-speaking.
    const w = f.wing[s];
    flatShade(w.x0, w.x1, f.zShade, w.top, (x) => interpolate(w.innerTops, x) - 0.05);
    const railPath = [];
    for (let k = 0; k <= 16; k++) {
      const x = w.x0 + ((w.x1 - w.x0) * k) / 16;
      railPath.push(V3(x, w.top(x), f.zShade - 0.01));
    }
    facadeRail(railPath, 0.04);
    flatShade(w.x0, w.x1, f.zShade - 0.005, () => f.centreEnt.under + 0.015, () => f.centreEnt.under - 0.3);
  }

  // Central bay: one entablature over the central flat and the two wings.
  {
    const xg = f.posts.greatInner.x - f.posts.greatInner.w * 0.5;
    const xgOut = f.posts.greatInner.x + f.posts.greatInner.w * 0.5;
    flatCornice(-xgOut, xgOut, f.centreEnt);
    oak.box(-xg, xg, centreRoofY - 0.02, centreRoofY - 0.004, f.zBack, f.zPost, { faces: 'Y', color: 0.8, grain: 'x' });
    const under = f.centreEnt.under;
    const sw = f.swell;
    const xc = f.xCentreFlat;

    // Ceiling of the bay, and the cheeks that close it against the great towers.
    inner.box(-xg, xg, under - 0.02, under, sw.zFront - 0.05, f.zPost - 0.02, { faces: 'y', color: INT * 2, grain: 'x' });
    for (const s of [-1, 1]) {
      const c0 = s * f.xCheek;
      const c1 = s * xg;
      oak.box(Math.min(c0, c1), Math.max(c0, c1), f.yImpost, under, sw.zFront - 0.05, f.zPostBack, { faces: s > 0 ? 'xZ' : 'XZ', color: 0.6 });
    }
    // Panelled front under the swell shutters, behind the pipes of the lower flat.
    const xs = f.xCheek + 0.02;
    panelWall(-xs, xs, f.yImpost, sw.shutterY - sw.shutterH * 0.5 - 0.012, frontMap(sw.zFront + 0.002), FRONT, { cols: 4, rows: [1], frame: 0.09, tone: 0.5 });

    // Transom between the two storeys, and the toeboard of the upper flat behind it.
    const yRail = f.yRail;
    const transom = profilePen(-0.12, yRail)
      .to(0, yRail)
      .by(0, 0.022)
      .ogee(0.018, 0.03, 3)
      .by(0.008, 0)
      .by(0, 0.012)
      .bead(0.011, 5)
      .by(0, 0.008)
      .to(-0.12, yRail + 0.1)
      .pts;
    oak.sweep([V3(-xc, 0, f.zPost - 0.03), V3(xc, 0, f.zPost - 0.03)], transom, { crease: 30, shade: MOULDING_SHADE, color: 1.04 });
    oak.box(-xc, xc, yRail + 0.06, f.yUpperToe - 0.004, sw.zFront, f.zPost - 0.1, { faces: 'Y', color: 0.6, grain: 'x' });
    // Shade over the lower flat, hanging from the transom.
    flatShade(-xc, xc, f.zShade - 0.005, () => yRail + 0.01, (x) => Math.max(interpolate(f.lowerCentreTops, x) - 0.04, yRail - 0.42));
    // Arched shade over the upper flat. Between it and the V of the pipe tops the swell
    // shutters are in view.
    flatShade(-xc, xc, f.zShade - 0.005, () => under + 0.015, f.upperShadeBottom);
  }

  // ---- Chamade support ------------------------------------------------------

  if (f.chamade.length > 2) {
    const rect = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]];
    // Point under the resonator, a little past the middle of its length.
    const support = (q) => {
      const p = V3(q.pos[0], q.pos[1], q.pos[2]).addScaledVector(f.chamadeAxis(q), q.length * 0.56);
      p.y -= q.radius * 0.5 + 0.016;
      return p;
    };
    const sorted = [...f.chamade].sort((a, b) => a.pos[0] - b.pos[0]);
    const mid = sorted[Math.floor(sorted.length / 2)];
    for (const end of [sorted[0], sorted[sorted.length - 1]]) {
      const a = support(mid);
      const b = support(end);
      const dir = new THREE.Vector3().subVectors(b, a).normalize();
      b.addScaledVector(dir, 0.08);
      // Flat iron bar the resonators rest on, one each side of the centre.
      trim.sweep(a.x < b.x ? [a, b] : [b, a], rect(0.016, 0.006), { closeJ: true, color: IRON_COLOR, crease: 30 });
      // Stays back to the impost.
      for (const t of [0.14, 0.42, 0.7, 0.98]) {
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        const q = V3(p.x, p.y - 0.05, f.fasciaZ(p.x) - 0.01);
        trim.sweep([q, p], rect(0.006, 0.006), { closeJ: true, color: IRON_COLOR, crease: 30 });
      }
    }
    // Leather-lined saddle under each resonator.
    for (const q of f.chamade) {
      const p = support(q);
      trim.box(p.x - q.radius * 0.6, p.x + q.radius * 0.6, p.y + 0.004, p.y + 0.014, p.z - 0.012, p.z + 0.012, { color: [0.16, 0.11, 0.07] });
    }
  }

  return { oak, inner, carved, leaf, shade, trim };
}
