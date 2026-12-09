/**
 * Architecture shell: assembles the stone building (piers, three-storey elevation, rib
 * vaults, crossing, transepts, west end, apse) from the elements in
 * `architecture-elements.js` into a per-material geometry batch.
 *
 * The plan is symmetric about X = 0, so most of it is built once for the North (-X) side and
 * placed a second time through an X mirror. On the South flank of the nave the mirrored copy
 * goes to the cutaway materials.
 */

import * as THREE from 'three';
import {
  makeArch, archNodes, halfArchNodes, ProfilePath, prepProfile, sweep, sweepLine, polylineNodes,
  lathe, faceGeo, rectPts, boxGeo, GeoBatch, Parts, webCell, foilContour, loftRings, placeY,
  translate, crocketGeo, sealStrip,
} from './architecture-kit.js';
import {
  backFace, ARCHIVOLT_DEPTH, stringProfile, ribProfile, wallRibProfile, rollProfile, benchProfile,
  plinthCourseProfile, stringCourse, compoundPier, crocketMatrix, shaftBundle, colonnetteGeo,
  arcadeScreen, windowParts, arcadeStorey, groundWallStorey, upperStoreys, ribVault, vaultBoss,
  wallTop,
} from './architecture-elements.js';
import { wallRibSpringY } from './cathedral-layout.js';

const V3 = THREE.Vector3;
const AX = new V3(1, 0, 0);
const AY = new V3(0, 1, 0);
const AZ = new V3(0, 0, 1);
const IDENT = new THREE.Matrix4();
const MX = new THREE.Matrix4().makeScale(-1, 1, 1);
const mul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);
const mirrorConj = (m) => mul(mul(MX, m), MX);
const HALF_PI = Math.PI * 0.5;

// Organ envelope in the west bay (agreed with the organ builder): between the loft deck and
// this far below the vault springing, no masonry may stand inside |x| < 7.1 m.
const ORGAN_CLEAR_BELOW_SPRING = 0.2;
// How far the west bay's arch module runs into the west wall, so its west jamb is buried.
const WEST_ARCH_EMBED = 0.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Maps a part role to a batch key `material@zone`. */
function keyFn(zone, { cut = false, glass = 0, ribsCut = false, rose = 0 } = {}) {
  const c = cut ? 'Cut' : '';
  return (role) => {
    switch (role) {
      case 'wall': return `stone${c}@${zone}`;
      case 'trim': return `trim${c}@${zone}`;
      case 'rib': return `trim${cut && ribsCut ? 'Cut' : ''}@${zone}`;
      case 'web': return `web${c}@${zone}`;
      case 'shadow': return `shadow${c}@${zone}`;
      case 'glass': return `glass${c}${glass}@${zone}`;
      case 'boss': return `gold@${zone}`;
      case 'rose': return `rose${rose}@${zone}`;
      default: return `${role}@${zone}`;
    }
  };
}

function partsToGeos(parts) {
  const b = new GeoBatch();
  parts.place(b, IDENT, (role) => role);
  return { wall: b.geometry('wall'), trim: b.geometry('trim') };
}

/** Deep moulded circular surround for a rose window of glass radius R (axis along +Z, face at z = 0). */
function roseSurround(R, wallT, depth = 0.56) {
  const P = new Parts();
  const Ro = R + 0.62;
  const p = new ProfilePath();
  p.to(Ro + 0.2, 0).to(Ro + 0.2, 0.05).to(Ro + 0.15, 0.1).to(Ro + 0.06, 0.1).to(Ro + 0.02, 0.05).to(Ro, 0)
    .to(Ro - 0.04, -0.03).to(Ro - 0.1, -0.1);
  // Splayed reveal carrying two rolls.
  const ax = Ro - 0.1;
  const ay = -0.1;
  const bx = R + 0.22;
  const by = -(depth - 0.16);
  for (const t of [0.3, 0.7]) {
    const cx = ax + (bx - ax) * t;
    const cy = ay + (by - ay) * t;
    const ang = (Math.atan2(ay - by, ax - bx) * 180) / Math.PI;
    p.arc(cx, cy, 0.055, ang, ang + 180, 6);
  }
  p.to(bx, by).to(bx, by - 0.06).to(R + 0.1, by - 0.06)
    .arc(R + 0.06, by - 0.1, 0.04, 90, 180, 3)
    .to(R, -depth + 0.02).to(R, -depth - 0.08);
  const ring = lathe(p, 72);
  ring.rotateX(HALF_PI);
  P.add('trim', ring);
  const outer = lathe([[R, -depth - 0.06], [R, -wallT]], 48);
  outer.rotateX(HALF_PI);
  P.add('wall', outer);
  const glass = new THREE.CircleGeometry(R + 0.02, 72);
  glass.translate(0, 0, -depth);
  P.add('rose', glass, null, 'keep');
  const circle = (r, n = 64) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    return pts;
  };
  return { parts: P, holeIn: circle(Ro), holeOut: circle(R) };
}

const shiftPts = (pts, dx, dy) => pts.map(([x, y]) => [x + dx, y + dy]);

/**
 * Builds the stone shell into `ctx.batch` (merged per material and zone) and `ctx.inst`
 * (instanced piers, colonnettes, crockets).
 */
export function buildShell(ctx) {
  const { layout: L, batch, inst } = ctx;
  const {
    H, halfW, pierX, loftY, loftDepth, zTranseptStart: cz0, zTranseptEnd: cz1, zApseStart: zA,
    yArcade, yTriforium, ySpring, yCrossingApex, zBayStart, numNaveBays, naveBayZ, choirBayZ,
    crossZMid, crossLen, naveWallT: T, naveHalf, aisleWallT, aisleFaceX, endWallT, transeptFaceX: xe,
    naveBayLen, arcadeSpringY: ySA, triforiumFloorY: yTf0, wallRibApexY,
  } = L;

  const put = (parts, m, zone, o = {}) => {
    parts.place(batch, m, keyFn(zone, { glass: o.glassN ?? 0, rose: o.roseN ?? 1 }));
    parts.place(batch, mul(MX, m), keyFn(zone, {
      cut: Boolean(o.cut), glass: o.glassS ?? 1, ribsCut: o.ribsCut, rose: o.roseS ?? 2,
    }));
  };
  const putOne = (parts, m, zone, o = {}) => parts.place(batch, m, keyFn(zone, o));
  const putInst = (name, m, { cut = false, mat = 'trim' } = {}) => {
    inst.add(name, mat, m);
    inst.add(name, cut ? `${mat}Cut` : mat, mirrorConj(m));
  };
  const colName = (c) => {
    const key = `col-${c.kind}-${c.h.toFixed(2)}`;
    if (!inst.has(key)) inst.define(key, colonnetteGeo(c.h, c.kind === 'trif' ? 0.06 : 0.052, 8));
    return key;
  };
  const putCols = (cols, m, o) => {
    for (const c of cols) putInst(colName(c), mul(m, translate(c.x, c.y, c.z)), o);
  };
  const putCrockets = (list, m, o) => {
    for (const c of list) putInst('crocket', mul(m, crocketMatrix(c, c.x || 0, c.z || 0)), o);
  };
  inst.define('crocket', crocketGeo(0.34, 0.22, 0.15));

  const stringYs = [yTf0 - 0.105, yTriforium + 0.05];
  const northWall = (z) => placeY(HALF_PI, -naveHalf, 0, z);
  const northAisleWall = (z) => placeY(HALF_PI, -aisleFaceX, 0, z);
  const aisleX0 = -aisleFaceX;
  const aisleX1 = -(pierX + T * 0.5);
  const aisleHx = 0.5 * (aisleX1 - aisleX0);
  const aisleApexX = yArcade - 0.15;
  const aisleArchX = { spring: Math.max(ySA, aisleApexX - aisleHx * 2.0), apex: aisleApexX };
  const aisleArchZ = { spring: ySA, apex: yArcade + 0.34 };
  const aisleTopY = yArcade + 0.9;

  // Arches that vaults abut. They are needed early so the slot between each vault web and
  // the wall face above the arch mouldings can be sealed (see `sealStrip`).
  const diaT = 0.7;
  const crossArchOpts = { T: 1.0, yTop: Math.max(H + 0.5, yCrossingApex + 0.2), apexY: H - 0.62, springY: ySpring, inset: T * 0.5 + 0.12, maxRatio: 50 };
  const crossNS = arcadeStorey(L, pierX * 2, crossArchOpts);
  const crossEW = arcadeStorey(L, crossLen, crossArchOpts);
  const xr = halfW + 0.15;                   // respond line where the aisle wall meets the transept arm
  const xA0 = pierX + T * 0.5;
  const lenA = xr - xA0;
  const xaMid = -(xA0 + lenA * 0.5);
  const bayAArc = arcadeStorey(L, lenA, { cap: false, jambToFloor: true });
  const diaArc = arcadeStorey(L, aisleX1 - aisleX0, { T: diaT, yTop: H + 0.5, apexY: aisleApexX, springY: ySA, inset: 0.14, maxRatio: 2.0 });
  const holeOf = (a) => a.open.offset(ARCHIVOLT_DEPTH);
  const holeNS = holeOf(crossNS);
  const holeEW = holeOf(crossEW);
  const holeA = holeOf(bayAArc);
  const holeDia = holeOf(diaArc);
  const aisleXc = 0.5 * (aisleX0 + aisleX1);
  /** Seals a vault edge (arch `low`) against the wall above arch `high` along the plan segment a -> b. */
  const seal = (parts, ax, az, bx, bz, low, high) => {
    const along = (t) => (Math.abs(bx - ax) > Math.abs(bz - az) ? ax + (bx - ax) * t : az + (bz - az) * t);
    parts.add('web', sealStrip(
      new V3(ax, 0, az), new V3(bx, 0, bz),
      (t) => low.spring + low.arch.yAt(along(t) - low.c),
      (t) => high.spring + high.arch.yAt(along(t) - high.c)
    ), null, 'keep');
  };

  // -------------------------------------------------------------------------
  // Piers
  // -------------------------------------------------------------------------
  {
    const pier = compoundPier({ yTop: ySA });
    const pg = partsToGeos(pier.parts);
    inst.define('pier-shafts', pg.wall);
    inst.define('pier-trim', pg.trim);
    const putPier = (x, z) => {
      for (const sx of [-1, 1]) {
        const m = translate(sx * x, 0, z);
        inst.add('pier-shafts', 'stone', m);
        inst.add('pier-trim', 'trim', m);
        for (const c of pier.crockets) inst.add('crocket', 'trim', crocketMatrix(c, sx * x, z));
      }
    };
    for (let i = 0; i < numNaveBays; i++) putPier(pierX, naveBayZ[i]);
    for (const z of choirBayZ.slice(1)) putPier(pierX, z);

    // Crossing piers: a heavier lower stage to the arcade capitals, then an upper stage
    // carrying the crossing arches at the vault springing.
    const lower = compoundPier({ yTop: ySA, s: 1.38, diag: true });
    const upper = compoundPier({ y0: ySA, yTop: ySpring, s: 1.2, plinth: false, coreR: 0.5, shaftR: 0.17, shaftOff: 0.56, diag: true });
    const cp = new Parts();
    cp.addParts(lower.parts);
    cp.addParts(upper.parts);
    const cg = partsToGeos(cp);
    inst.define('xpier-shafts', cg.wall);
    inst.define('xpier-trim', cg.trim);
    for (const z of [cz0, cz1]) {
      for (const sx of [-1, 1]) {
        const m = translate(sx * pierX, 0, z);
        inst.add('xpier-shafts', 'stone', m);
        inst.add('xpier-trim', 'trim', m);
        for (const c of [...lower.crockets, ...upper.crockets]) inst.add('crocket', 'trim', crocketMatrix(c, sx * pierX, z));
      }
    }
  }

  // -------------------------------------------------------------------------
  // Main bays (nave and choir): elevation, aisle wall, vaults, wall shafts
  // -------------------------------------------------------------------------
  const vaultShafts = shaftBundle({ y0: ySA, y1: ySpring, rings: stringYs });
  const aisleRespond = shaftBundle({ y0: 0, y1: ySA, plinth: true, main: 0.12, side: 0.08, spread: 0.18 });

  const buildBays = (bayZ, zone, cut, { firstAtCrossing = false, lastAtCrossing = false, aisleEndZ = null, firstAisleZ0 = null } = {}) => {
    const modules = new Map();
    const moduleFor = (len) => {
      const key = len.toFixed(3);
      if (!modules.has(key)) {
        const main = new Parts();
        const a = arcadeStorey(L, len, { cap: false });
        const u = upperStoreys(L, len);
        main.addParts(a.parts);
        main.addParts(u.parts);
        modules.set(key, { main, mainCols: u.cols, arc: a });
      }
      return modules.get(key);
    };
    const aisles = new Map();
    const aisleFor = (len, benchEnds) => {
      const key = `${len.toFixed(3)}:${benchEnds}`;
      if (!aisles.has(key)) {
        aisles.set(key, groundWallStorey(L, len, { T: aisleWallT, yTop: aisleTopY, apexY: yArcade - 0.26, benchEnds }));
      }
      return aisles.get(key);
    };
    const nBays = bayZ.length - 1;
    for (let i = 0; i < nBays; i++) {
      const za = bayZ[i];
      const zb = bayZ[i + 1];
      const len = zb - za;
      const zMid = 0.5 * (za + zb);
      const mod = moduleFor(len);
      const gv = (i + (zone === 'east' ? 2 : 0)) % 4;
      const first = i === 0;
      const last = i === nBays - 1;

      const Mn = northWall(zMid);
      put(mod.main, Mn, zone, { cut, glassN: gv, glassS: (gv + 1) % 4 });
      putCols(mod.mainCols, Mn, { cut });
      // Where the aisle opens into a transept arm the bench ends in the open and is closed off
      // (the aisle wall's local -X end is its east end).
      const aisle = aisleFor(len, [last && lastAtCrossing ? 0 : null, first && firstAtCrossing ? 0 : null]);
      const Ma = northAisleWall(zMid);
      put(aisle.parts, Ma, zone, { cut, glassN: (gv + 2) % 4, glassS: (gv + 3) % 4 });
      putCols(aisle.cols, Ma, { cut });

      const zv0 = first && firstAtCrossing ? za + 0.5 : za;
      const zv1 = last && lastAtCrossing ? zb - 0.5 : zb;

      // High vault: North half, mirrored for the South half.
      const nv = ribVault({
        x0: -naveHalf, x1: naveHalf, z0: zv0, z1: zv1, ySpring, yApex: H,
        archX: { spring: ySpring, apex: H },
        archZ: { spring: wallRibSpringY(L, len), apex: wallRibApexY },
        ribs: {
          diag: { w: 0.24, d: 0.3 },
          z0: first && firstAtCrossing ? null : { w: 0.3, d: 0.36 },
          z1: last && !lastAtCrossing ? { w: 0.3, d: 0.36 } : null,
          x0: { wall: true, w: 0.16, d: 0.22 },
        },
        only: 'low',
      });
      // Against the crossing arch the web meets the wall below the arch's outer moulding.
      const naveEdge = { arch: nv.aX, spring: ySpring, c: 0 };
      const crossHole = { arch: holeNS, spring: crossNS.ySp, c: 0 };
      if (last && lastAtCrossing) seal(nv.parts, -naveHalf, zv1, 0, zv1, naveEdge, crossHole);
      if (first && firstAtCrossing) seal(nv.parts, -naveHalf, zv0, 0, zv0, naveEdge, crossHole);
      put(nv.parts, IDENT, zone, { cut });
      putOne(vaultBoss(0.42, 0.3), translate(0, H, 0.5 * (zv0 + zv1)), zone);

      // Aisle vault.
      const az0 = first && firstAisleZ0 !== null ? firstAisleZ0 : zv0;
      const az1 = last && aisleEndZ !== null ? aisleEndZ : zv1;
      const av = ribVault({
        x0: aisleX0, x1: aisleX1, z0: az0, z1: az1, ySpring: ySA, yApex: yArcade + 0.5,
        archX: aisleArchX, archZ: aisleArchZ,
        ribs: {
          diag: { w: 0.16, d: 0.2 },
          z0: first && (firstAtCrossing || firstAisleZ0 !== null) ? null : { w: 0.2, d: 0.24 },
          x0: { wall: true, w: 0.12, d: 0.18 },
        },
        boss: 0.22, nS: 7, nV: 4,
      });
      // Seal the aisle vault against the arcade wall and against the walls at the aisle's ends.
      const aisleEdgeX = { arch: av.aX, spring: aisleArchX.spring, c: aisleXc };
      seal(av.parts, aisleX1, az0, aisleX1, az1,
        { arch: av.aZ, spring: aisleArchZ.spring, c: 0.5 * (az0 + az1) },
        { arch: holeOf(mod.arc), spring: mod.arc.ySp, c: zMid });
      const bayAHole = { arch: holeA, spring: bayAArc.ySp, c: xaMid };
      if (last && lastAtCrossing) seal(av.parts, aisleX0, az1, aisleX1, az1, aisleEdgeX, bayAHole);
      if (first && firstAtCrossing) seal(av.parts, aisleX0, az0, aisleX1, az0, aisleEdgeX, bayAHole);
      if (first && firstAisleZ0 !== null) {
        seal(av.parts, aisleX0, az0, aisleX1, az0, aisleEdgeX, { arch: holeDia, spring: diaArc.ySp, c: aisleXc });
      }
      put(av.parts, IDENT, zone, { cut, ribsCut: true });

      // Vaulting shafts above the pier and the aisle wall respond, at the bay's first pier line.
      if (!(first && firstAtCrossing)) {
        const Ms = northWall(za);
        put(vaultShafts.parts, Ms, zone, {});
        putCrockets(vaultShafts.crockets, Ms, {});
        const Mr = northAisleWall(za);
        put(aisleRespond.parts, Mr, zone, { cut });
        putCrockets(aisleRespond.crockets, Mr, { cut });
      }
      if (last && !lastAtCrossing) {
        const Ms = northWall(zb);
        put(vaultShafts.parts, Ms, zone, {});
        putCrockets(vaultShafts.crockets, Ms, {});
      }
    }
  };

  // The first nave aisle bay starts behind the diaphragm arch that closes the west tower bay.
  buildBays(naveBayZ, 'nave', true, { lastAtCrossing: true, firstAisleZ0: zBayStart + diaT * 0.5 });
  const aisleEndFaceZ = zA - 0.45;
  buildBays(choirBayZ, 'east', false, { firstAtCrossing: true, aisleEndZ: aisleEndFaceZ });

  // Choir aisle end walls and the masonry that ties them to the apse.
  {
    const len = aisleFaceX - (pierX + T * 0.5);
    // The bench's inner end (local -X) stops against the last choir pier's plinth: closed off.
    const end = groundWallStorey(L, len, {
      T: aisleWallT, yTop: aisleTopY, apexY: yArcade - 0.5, margin: 0.3, maxHalfW: 0.55, benchEnds: [0, null],
    });
    const m = placeY(Math.PI, -(pierX + T * 0.5 + len * 0.5), 0, aisleEndFaceZ);
    put(end.parts, m, 'east', { glassN: 0, glassS: 1 });
    putCols(end.cols, m, {});
    const tie = new Parts();
    tie.add('wall', boxGeo(-(pierX + T * 0.5) + 0.02, 0, zA - 0.44, -naveHalf - 0.02, H + 0.5, zA + 0.5));
    tie.add('wall', boxGeo(-(aisleFaceX + aisleWallT), 0, zA - 0.45, -(aisleFaceX + 0.02), aisleTopY, zA + 0.45));
    put(tie, IDENT, 'east', {});
  }

  // -------------------------------------------------------------------------
  // West bay: full-height arches open the nave to the tower bays beside the organ
  // -------------------------------------------------------------------------
  // The organ's pedal towers stand in these openings. Between the loft deck and
  // ORGAN_CLEAR_BELOW_SPRING under the vault springing nothing may project into |x| < 7.1
  // from the west wall to the loft front, so the arches spring at the vault springing, their
  // west jambs are buried in the west wall and the vault ribs there start from corbels.
  {
    const len = zBayStart;
    const zMid = len * 0.5;
    const modLen = len + WEST_ARCH_EMBED;
    const modMid = (len - WEST_ARCH_EMBED) * 0.5;
    const hs = Math.max(0.5, modLen * 0.5 - L.arcadeInset);
    const tallApex = Math.max(ySpring + 1.2, wallRibApexY - 1.9);
    const jambFoot = Math.min(loftY - 0.2, ySpring - 0.5);
    const tall = arcadeStorey(L, modLen, {
      yTop: H + 0.5, apexY: tallApex, springY: jambFoot, maxRatio: Math.max(0.2, (tallApex - ySpring) / hs),
    });
    put(tall.parts, northWall(modMid), 'west', { cut: true });
    const tallHole = { arch: holeOf(tall), spring: tall.ySp, c: modMid };

    // Upper pier mass between the first nave pier's capital and the tall arch jamb.
    const mass = new Parts();
    mass.add('wall', boxGeo(-(pierX + T * 0.5) + 0.01, ySA, zBayStart - L.arcadeInset - 0.1, -naveHalf - 0.01, jambFoot + 0.1, zBayStart));
    put(mass, IDENT, 'west', { cut: true });

    // High vault over the tribune.
    const nvSpringZ = wallRibSpringY(L, len);
    const nv = ribVault({
      x0: -naveHalf, x1: naveHalf, z0: 0, z1: zBayStart, ySpring, yApex: H,
      archX: { spring: ySpring, apex: H },
      archZ: { spring: nvSpringZ, apex: wallRibApexY },
      ribs: { diag: { w: 0.24, d: 0.3 }, z0: { w: 0.3, d: 0.3 }, x0: { wall: true, w: 0.16, d: 0.22 } },
      only: 'low',
    });
    seal(nv.parts, -naveHalf, 0, -naveHalf, zBayStart, { arch: nv.aZ, spring: nvSpringZ, c: zMid }, tallHole);
    put(nv.parts, IDENT, 'west', { cut: true });
    putOne(vaultBoss(0.42, 0.3), translate(0, H, zMid), 'west');

    // Corbels carrying the vault ribs in the west corners (no shafts: the organ case is below).
    const corbelH = ORGAN_CLEAR_BELOW_SPRING - 0.02;
    const corbel = new ProfilePath();
    corbel.to(0.03, ySpring - corbelH).to(0.07, ySpring - corbelH + 0.02).to(0.15, ySpring - 0.08)
      .to(0.2, ySpring - 0.07).to(0.2, ySpring).to(0, ySpring);
    const corbels = new Parts();
    corbels.add('trim', lathe(corbel, 8, { faceted: true, phi0: -Math.PI / 8 }), translate(-naveHalf + 0.03, 0, 0.03));
    put(corbels, IDENT, 'west', {});

    // Tower bays: outer wall with a tall window above the loft, and a high rib vault.
    const sideTop = H + 0.5;
    const side = new Parts();
    const hb = len * 0.5;
    const winHalf = Math.min(1.15, hb - 1.0);
    const winSill = loftY + 1.5;
    const winApex = Math.max(winSill + 2.5, ySpring - 0.3);
    const holesIn = [];
    const holesOut = [];
    if (winHalf > 0.4 && winApex < sideTop - 0.8) {
      const win = windowParts({
        halfW: winHalf, sillY: winSill, glassSillY: winSill + 0.3, apexY: winApex,
        splay: 0.2, glassDepth: aisleWallT * 0.55, wallT: aisleWallT, levels: 0,
      });
      side.addParts(win.parts);
      holesIn.push(win.ringIn);
      holesOut.push(win.ringG);
    }
    side.add('wall', faceGeo(rectPts(-hb, 0, hb, sideTop), holesIn));
    side.add('wall', faceGeo(rectPts(-hb, 0, hb, sideTop), holesOut), backFace(aisleWallT));
    side.add('wall', wallTop(-hb, hb, sideTop, aisleWallT));
    // Closes the wall's east end where it stands above the aisle wall.
    side.add('wall', boxGeo(hb - 0.02, aisleTopY - 0.2, -aisleWallT, hb, sideTop, 0));
    side.add('trim', sweepLine(new V3(-hb, 0, 0), new V3(hb, 0, 0), AY, AZ, benchProfile(0.42, 0.46)));
    put(side, northAisleWall(zMid), 'west', { cut: true, glassN: 3, glassS: 2 });

    const towerApex = wallRibApexY - 1.0;
    const svZ1 = zBayStart - diaT * 0.5;
    const svSpringZ = Math.max(ySpring, Math.min(towerApex - 0.8, towerApex - svZ1 * 0.5 * 1.5));
    const sv = ribVault({
      x0: aisleX0, x1: aisleX1, z0: 0, z1: svZ1, ySpring, yApex: towerApex + 0.25,
      archX: { spring: Math.max(ySpring, towerApex - 0.2 - aisleHx * 2.2), apex: towerApex - 0.2 },
      archZ: { spring: svSpringZ, apex: towerApex },
      ribs: { diag: { w: 0.16, d: 0.2 }, x0: { wall: true, w: 0.12, d: 0.18 } },
      boss: 0.22, nS: 7, nV: 4,
    });
    seal(sv.parts, aisleX1, 0, aisleX1, svZ1, { arch: sv.aZ, spring: svSpringZ, c: svZ1 * 0.5 }, tallHole);
    put(sv.parts, IDENT, 'west', { cut: true, ribsCut: true });

    // Diaphragm arch between the tower bay and the first aisle bay.
    put(diaArc.parts, placeY(Math.PI, aisleXc, 0, zBayStart - diaT * 0.5), 'west', { cut: true });
  }

  // -------------------------------------------------------------------------
  // West wall, rose window and portal surround
  // -------------------------------------------------------------------------
  {
    const P = new Parts();
    const xw = aisleFaceX + aisleWallT;
    const yTop = H + 0.8;
    const R = L.westRoseR;
    const rose = roseSurround(R, endWallT);
    P.addParts(rose.parts, translate(0, L.westRoseY, 0));

    // Portal: three stepped orders with nook rolls around a pointed doorway.
    const pw = 1.55;
    const jambH = 3.3;
    const depth = 0.7;
    const stepR = 0.55;
    const doorArch = makeArch(pw, pw * 1.5);
    const prof = new ProfilePath();
    prof.to(-depth, 0).to(-0.5, 0).to(-0.5, 0.115)
      .arc(-0.435, 0.115, 0.065, 180, 450, 8)
      .to(-0.3, 0.18).to(-0.3, 0.295)
      .arc(-0.235, 0.295, 0.065, 180, 450, 8)
      .to(-0.1, 0.36).to(-0.1, 0.5).to(0, stepR);
    P.add('trim', sweep(archNodes(doorArch, new V3(0, jambH, 0), AX, { steps: 14, jamb: jambH }), prepProfile(prof.pts)));
    const outerArch = doorArch.offset(stepR);
    // Hood mould over the portal.
    const hood = new ProfilePath();
    hood.to(0, 0).to(0.05, 0.01).arc(0.05, 0.06, 0.05, -90, 90, 5).to(0, 0.12);
    P.add('trim', sweep(archNodes(outerArch, new V3(0, jambH, 0), AX, { steps: 14, jamb: 0.6 }), prepProfile(hood.pts)));

    // Tympanum with a blind quatrefoil over a moulded lintel.
    const tymp = [[-pw, jambH], [pw, jambH]];
    for (const q of doorArch.outline(12, 0, jambH).slice(1, -1)) tymp.push(q);
    const foilR = pw * 0.36;
    const foilY = jambH + doorArch.rise * 0.36;
    const tShape = new THREE.Shape(tymp.map((q) => new THREE.Vector2(q[0], q[1])));
    tShape.holes.push(new THREE.Path(foilContour(0, foilY, foilR, 4).map((q) => new THREE.Vector2(q[0], q[1]))));
    const tPlate = new THREE.ExtrudeGeometry(tShape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 1 });
    P.add('trim', tPlate, translate(0, 0, -depth));
    P.add('wall', faceGeo(tymp), translate(0, 0, -depth - 0.02));
    P.add('trim', boxGeo(-pw, jambH - 0.14, -depth - 0.02, pw, jambH + 0.1, -depth + 0.2));

    // Wall faces: the inner face is notched for the portal and pierced for the rose.
    const inner = [[-xw, 0], [-(pw + stepR), 0], [-(pw + stepR), jambH]];
    for (const q of outerArch.outline(14, 0, jambH).reverse().slice(1)) inner.push(q);
    inner.push([pw + stepR, 0], [xw, 0], [xw, yTop], [-xw, yTop]);
    P.add('wall', faceGeo(inner, [shiftPts(rose.holeIn, 0, L.westRoseY)]));
    // The outer skin's doorway is narrower than the door leaves, with a plain reveal behind them.
    const dw = pw - 0.1;
    const dh = jambH - 0.12;
    const outerFace = [[-xw, 0], [-dw, 0], [-dw, dh], [dw, dh], [dw, 0], [xw, 0], [xw, yTop], [-xw, yTop]];
    for (const sx of [-1, 1]) P.add('wall', boxGeo(sx * dw, 0, -endWallT, sx * (pw + 0.05), jambH, -depth - 0.02));
    P.add('wall', boxGeo(-pw, dh, -endWallT, pw, jambH + 0.05, -depth - 0.02));
    P.add('wall', faceGeo(outerFace, [shiftPts(rose.holeOut, 0, L.westRoseY)]), backFace(endWallT));
    P.add('wall', wallTop(-xw, xw, yTop, endWallT));
    for (const sx of [-1, 1]) P.add('wall', boxGeo(sx * xw - 0.02 * sx, 0, -endWallT, sx * xw, yTop, 0));
    // Plinth course along the foot of the wall, either side of the portal.
    for (const sx of [-1, 1]) {
      const a = new V3(sx * (pw + stepR + 0.05), 0, 0);
      const b = new V3(sx * xw, 0, 0);
      P.add('trim', sweepLine(sx > 0 ? a : b, sx > 0 ? b : a, AY, AZ, plinthCourseProfile(0.1, 0.42)));
    }
    putOne(P, IDENT, 'west', { rose: 0 });
  }

  // -------------------------------------------------------------------------
  // Organ loft structure: slab, front arcade, tribune with corbels
  // -------------------------------------------------------------------------
  {
    const P = new Parts();
    const slabT = 0.44;
    const xl = aisleFaceX;
    // The slab is bedded into the west and side walls (no open seam for light to cross).
    P.add('trim', boxGeo(-xl - 0.3, loftY - slabT, -0.3, xl + 0.3, loftY, loftDepth));

    // Front cornice under the balustrade.
    P.add('trim', sweepLine(new V3(-xl, loftY - 0.2, loftDepth), new V3(xl, loftY - 0.2, loftDepth), AY, AZ, stringProfile(2.0)));

    // Arcade carrying the gallery front.
    const frontT = 0.52;
    const frontZ = loftDepth - 0.02;
    const yUnder = loftY - slabT;
    const apexY = Math.max(2.4, yUnder - 1.06);
    const xi = Math.min(3.15, pierX * 0.52);
    const spans = [[-xi, xi], [xi, pierX], [-pierX, -xi], [pierX + T * 0.5, aisleFaceX], [-aisleFaceX, -(pierX + T * 0.5)]];
    const hsC = xi - 0.4;
    const ySL = apexY - Math.min(hsC * 1.15, apexY * 0.5);
    for (const [xa, xb] of spans) {
      const a = arcadeStorey(L, xb - xa, { T: frontT, yTop: yUnder, apexY, springY: ySL, inset: xb - xa < 2.6 ? 0.2 : 0.4, maxRatio: 2.0 });
      P.addParts(a.parts, translate(0.5 * (xa + xb), 0, frontZ));
    }
    // Blind quatrefoil frieze under the cornice, either side of the tribune corbels.
    {
      const fy0 = yUnder - 0.42;
      const fy1 = yUnder + 0.1;
      const fx0 = 1.95;
      const fx1 = xl - 0.25;
      const n = Math.max(1, Math.round((fx1 - fx0) / 0.6));
      const pitch = (fx1 - fx0) / n;
      const shape = new THREE.Shape(rectPts(fx0, fy0, fx1, fy1).map((q) => new THREE.Vector2(q[0], q[1])));
      for (let k = 0; k < n; k++) {
        const hole = foilContour(fx0 + (k + 0.5) * pitch, 0.5 * (fy0 + fy1), Math.min(0.2, pitch * 0.36), 4, { steps: 5 });
        shape.holes.push(new THREE.Path(hole.map((q) => new THREE.Vector2(q[0], q[1]))));
      }
      const plate = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelOffset: -0.02, bevelSegments: 1, curveSegments: 4 });
      if (apexY + ARCHIVOLT_DEPTH < fy0 + 0.05) {
        P.add('trim', plate, translate(0, 0, loftDepth + 0.005));
        P.add('trim', plate, new THREE.Matrix4().makeScale(-1, 1, 1).setPosition(0, 0, loftDepth + 0.005));
      }
    }
    putOne(P, IDENT, 'west');

    // Piers of the central arch.
    const lp = compoundPier({ yTop: ySL, s: 0.6 });
    const lg = partsToGeos(lp.parts);
    inst.define('loftpier-shafts', lg.wall);
    inst.define('loftpier-trim', lg.trim);
    for (const sx of [-1, 1]) {
      const m = translate(sx * xi, 0, frontZ - frontT * 0.5);
      inst.add('loftpier-shafts', 'stone', m);
      inst.add('loftpier-trim', 'trim', m);
      for (const c of lp.crockets) inst.add('crocket', 'trim', crocketMatrix(c, sx * xi, frontZ - frontT * 0.5));
    }

    // Console tribune: a slab cantilevered on four moulded corbels (top at loftY - 0.02).
    const T2 = new Parts();
    const tw = 1.7;
    const ext = 1.1;
    const z0 = loftDepth;
    T2.add('trim', boxGeo(-tw, loftY - 0.2, z0, tw, loftY - 0.02, z0 + ext));
    const edge = [new V3(-tw, loftY - 0.2, z0), new V3(-tw, loftY - 0.2, z0 + ext), new V3(tw, loftY - 0.2, z0 + ext), new V3(tw, loftY - 0.2, z0)];
    const edgeN = [new V3(-1, 0, 0), new V3(0, 0, 1), new V3(1, 0, 0)];
    // Cyma moulding under the slab edge: x = height (b = up), y = projection (n = outward).
    const cyma = new ProfilePath();
    cyma.to(0, 0.0).to(-0.03, 0.0).to(-0.06, -0.02).to(-0.1, -0.07).to(-0.14, -0.1).to(-0.2, -0.1);
    const cymaNodes = polylineNodes(edge, edgeN, AY, {});
    T2.add('trim', sweep(cymaNodes, prepProfile(cyma.pts)));
    const drop = Math.min(0.62, yUnder - apexY - ARCHIVOLT_DEPTH + 0.5);
    const corbel = new ProfilePath();
    corbel.to(0, 0).to(0, -drop);
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      // Ogee underside: convex near the wall, concave toward the nose.
      const zz = (ext - 0.12) * t;
      const yy = -drop * (1 - t) + 0.06 * Math.sin(t * Math.PI * 2) * drop;
      corbel.to(zz, Math.min(-0.05, yy));
    }
    corbel.to(ext - 0.12, 0);
    const corbelProf = prepProfile(corbel.pts, { closed: true });
    for (const cx of [-1.42, -0.52, 0.52, 1.42]) {
      T2.add('trim', sweepLine(new V3(cx - 0.13, loftY - 0.2, z0), new V3(cx + 0.13, loftY - 0.2, z0), AY, AZ, corbelProf, true));
    }
    putOne(T2, IDENT, 'west');
  }

  // -------------------------------------------------------------------------
  // Crossing: four moulded arches and a domed rib vault
  // -------------------------------------------------------------------------
  {
    putOne(crossNS.parts, placeY(0, 0, 0, cz0 + 0.5), 'crossing');
    putOne(crossNS.parts, placeY(Math.PI, 0, 0, cz1 - 0.5), 'crossing');
    put(crossEW.parts, northWall(crossZMid), 'crossing', {});

    const cv = ribVault({
      x0: -naveHalf, x1: naveHalf, z0: cz0 + 0.5, z1: cz1 - 0.5, ySpring, yApex: yCrossingApex,
      archX: { spring: ySpring, apex: H - 0.05 }, archZ: { spring: ySpring, apex: H - 0.05 },
      ribs: { diag: { w: 0.34, d: 0.4 } }, boss: 0.7, nS: 12, nV: 7,
    });
    for (const z of [cz0 + 0.5, cz1 - 0.5]) {
      seal(cv.parts, -naveHalf, z, naveHalf, z, { arch: cv.aX, spring: ySpring, c: 0 }, { arch: holeNS, spring: crossNS.ySp, c: 0 });
    }
    for (const x of [-naveHalf, naveHalf]) {
      seal(cv.parts, x, cz0 + 0.5, x, cz1 - 0.5, { arch: cv.aZ, spring: ySpring, c: crossZMid }, { arch: holeEW, spring: crossEW.ySp, c: crossZMid });
    }
    putOne(cv.parts, IDENT, 'crossing');
  }

  // -------------------------------------------------------------------------
  // Transept arms (North built, South mirrored)
  // -------------------------------------------------------------------------
  {
    const lenB = xe - xr;
    const zw = cz0 + 0.5;
    const ze = cz1 - 0.5;
    const armLenZ = ze - zw;
    const glassOpt = { glassN: 0, glassS: 1, roseN: 1, roseS: 2 };

    // Side walls: bay A opens to the aisle, bay B is an outer wall with a window.
    const bayA = new Parts();
    const uA = upperStoreys(L, lenA);
    bayA.addParts(bayAArc.parts);
    bayA.addParts(uA.parts);
    const bayB = new Parts();
    const gB = groundWallStorey(L, lenB, { T, yTop: yTf0, apexY: yArcade - 0.45 });
    const uB = upperStoreys(L, lenB);
    bayB.addParts(gB.parts);
    bayB.addParts(uB.parts);
    const colsB = [...gB.cols, ...uB.cols];
    const xbMid = -(xr + lenB * 0.5);
    for (const [ang, z] of [[0, zw], [Math.PI, ze]]) {
      const Ma = placeY(ang, xaMid, 0, z);
      put(bayA, Ma, 'crossing', glassOpt);
      putCols(uA.cols, Ma, {});
      const Mb = placeY(ang, xbMid, 0, z);
      put(bayB, Mb, 'crossing', glassOpt);
      putCols(colsB, Mb, {});
      // Responds at the bay division and in the end-wall corner.
      const resp = shaftBundle({ y0: 0, y1: ySpring, plinth: true, rings: [ySA, ...stringYs] });
      const Mr = placeY(ang, -xr, 0, z);
      put(resp.parts, Mr, 'crossing', {});
      putCrockets(resp.crockets, Mr, {});
    }
    const corner = shaftBundle({ y0: 0, y1: ySpring, plinth: true, single: true, main: 0.14, rings: [ySA, ...stringYs] });
    for (const [ang, z] of [[Math.PI * 0.25, zw + 0.02], [Math.PI * 0.75, ze - 0.02]]) {
      const Mc = placeY(ang, -xe + 0.02, 0, z);
      put(corner.parts, Mc, 'crossing', {});
      putCrockets(corner.crockets, Mc, {});
    }

    // End wall: bench, dado arcade, a row of lancets and the rose.
    const end = new Parts();
    const endCols = [];
    {
      const len = Math.max(2.5, armLenZ);
      const hb = len * 0.5;
      const yTop = H + 0.5;
      const R = Math.max(0.8, Math.min(L.transeptRoseR, hb - 1.0));
      const yR = L.transeptRoseY;
      const holesIn = [];
      const holesOut = [];
      const benchH = 0.46;
      end.add('trim', sweepLine(new V3(-hb, 0, 0), new V3(hb, 0, 0), AY, AZ, benchProfile(0.42, benchH)));
      const ySill = clamp(ySA * 0.52, 1.6, 3.0);
      const yStr = ySill - 0.14;
      const nArc = clamp(Math.round((len - 1.0) / 0.95), 1, 14);
      const scr = arcadeScreen({ len, y0: benchH, y1: yStr - 0.08, n: nArc, margin: 0.5, t: 0.16, top: 0.12, ratio: 1.3 });
      end.add('trim', scr.plate, translate(0, 0, 0.16));
      for (const x of scr.cols) endCols.push({ kind: 'dado', x, y: benchH, z: 0.08, h: scr.colH });
      end.add('trim', boxGeo(-hb, yStr - 0.1, 0, hb, yStr - 0.02, 0.18));
      end.add('trim', stringCourse(-hb, hb, yStr, 0.1, 1.25));

      const yLancetTop = yR - R - 1.35;
      const lancetSill = ySill + 0.25;
      if (yLancetTop - lancetSill > 2.2) {
        const n = clamp(Math.round(len / 3.6), 1, 3);
        const pitch = (len - 1.2) / n;
        const hw = Math.min(1.15, pitch * 0.36);
        for (let k = 0; k < n; k++) {
          const cx = (k - (n - 1) * 0.5) * pitch;
          const win = windowParts({
            halfW: hw, sillY: lancetSill, glassSillY: lancetSill + 0.3, apexY: yLancetTop,
            splay: 0.2, glassDepth: endWallT * 0.5, wallT: endWallT, levels: 0, steps: 10,
          });
          end.addParts(win.parts, translate(cx, 0, 0));
          holesIn.push(shiftPts(win.ringIn, cx, 0));
          holesOut.push(shiftPts(win.ringG, cx, 0));
        }
        end.add('trim', stringCourse(-hb, hb, yR - R - 0.95, 0));
      }
      const rose = roseSurround(R, endWallT);
      end.addParts(rose.parts, translate(0, yR, 0));
      holesIn.push(shiftPts(rose.holeIn, 0, yR));
      holesOut.push(shiftPts(rose.holeOut, 0, yR));
      end.add('wall', faceGeo(rectPts(-hb - 0.5, 0, hb + 0.5, yTop), holesIn));
      end.add('wall', faceGeo(rectPts(-hb - T, 0, hb + T, yTop), holesOut), backFace(endWallT));
      end.add('wall', wallTop(-hb - T, hb + T, yTop, endWallT));
      for (const sx of [-1, 1]) end.add('wall', boxGeo(sx * (hb + T) - 0.02 * sx, 0, -endWallT, sx * (hb + T), yTop, 0));
    }
    const Me = placeY(HALF_PI, -xe, 0, crossZMid);
    put(end, Me, 'crossing', glassOpt);
    putCols(endCols, Me, {});

    // Vaults over the two arm bays.
    const archZ = { spring: ySpring, apex: H - 0.05 };
    const vA = ribVault({
      x0: -xr, x1: -xA0, z0: zw, z1: ze, ySpring, yApex: H,
      archX: { spring: wallRibSpringY(L, lenA), apex: wallRibApexY }, archZ,
      ribs: { diag: { w: 0.2, d: 0.26 }, z0: { w: 0.2, d: 0.2 }, z1: { w: 0.2, d: 0.2 } },
      boss: 0.3, nS: 8,
    });
    seal(vA.parts, -xA0, zw, -xA0, ze, { arch: vA.aZ, spring: ySpring, c: crossZMid }, { arch: holeEW, spring: crossEW.ySp, c: crossZMid });
    put(vA.parts, IDENT, 'crossing', {});
    const vB = ribVault({
      x0: -xe, x1: -xr, z0: zw, z1: ze, ySpring, yApex: H,
      archX: { spring: wallRibSpringY(L, lenB), apex: wallRibApexY }, archZ,
      ribs: {
        diag: { w: 0.24, d: 0.3 }, z0: { w: 0.2, d: 0.2 }, z1: { w: 0.2, d: 0.2 },
        x0: { wall: true, w: 0.16, d: 0.22 }, x1: { w: 0.3, d: 0.36 },
      },
      boss: 0.42, nS: 10, nV: 6,
    });
    put(vB.parts, IDENT, 'crossing', {});
  }

  // -------------------------------------------------------------------------
  // Apse (chevet): windowed bays, corner shafts and a radiating rib vault
  // -------------------------------------------------------------------------
  {
    const k = naveHalf / pierX;
    const pts = L.apsePts.map(([x, z]) => new V3(x * k, 0, z));
    const apex = new V3(L.apseApex[0], L.apseApex[1], L.apseApex[2]);
    const yWallApex = Math.min(wallRibApexY, apex.y - 0.7);
    const nSeg = pts.length - 1;
    const P = new Parts();

    // One rib per polygon vertex, rising from the springing to the keystone.
    const ribs = pts.map((p) => {
      const d = Math.hypot(apex.x - p.x, apex.z - p.z);
      const arch = makeArch(d, apex.y - ySpring, 1.0);
      const fn = (f) => new V3(p.x + (apex.x - p.x) * f, ySpring + arch.yAt(d * (1 - f)), p.z + (apex.z - p.z) * f);
      const u = new V3(apex.x - p.x, 0, apex.z - p.z).normalize();
      P.add('rib', sweep(halfArchNodes(arch, new V3(apex.x, ySpring, apex.z), u, { steps: 14, side: -1 }), ribProfile(0.22, 0.28)));
      return fn;
    });
    const inside = new V3(apex.x, ySpring - 3, apex.z);

    for (let i = 0; i < nSeg; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = a.distanceTo(b);
      const dir = new V3().subVectors(b, a).normalize();
      // Inward normal (toward the sanctuary) and the wall-local placement.
      const nIn = new V3(dir.z, 0, -dir.x);
      const mid = new V3().addVectors(a, b).multiplyScalar(0.5);
      const M = placeY(Math.atan2(nIn.x, nIn.z), mid.x, 0, mid.z);

      const spring = Math.max(ySpring + 0.2, Math.min(yWallApex - 0.8, yWallApex - len * 0.5 * 1.45));
      // The outer skin is widened to close the outside corners of the polygon.
      const turnAt = (j) => {
        if (j <= 0 || j >= nSeg) return 0;
        const d0 = new V3().subVectors(pts[j], pts[j - 1]).normalize();
        const d1 = new V3().subVectors(pts[j + 1], pts[j]).normalize();
        return Math.acos(clamp(d0.dot(d1), -1, 1));
      };
      const outerExt = aisleWallT * Math.tan(Math.max(turnAt(i), turnAt(i + 1)) * 0.5) + 0.02;
      // The raised sanctuary floor runs out under the apse walls (see `buildSanctuary`), so the
      // bench and dado arcade stand on it. Beside the entrance piers the bench stops where its
      // front clears the floor's west edge on the pier line (z = zA) and is closed off.
      const pierEnd = (0.44 * Math.abs(nIn.z)) / Math.max(0.2, Math.abs(dir.z));
      const bay = groundWallStorey(L, len, {
        T: aisleWallT, yTop: H + 0.3, apexY: yWallApex - 0.45, sillY: L.apseDadoH + 0.25, margin: 0.4,
        outerExt, floorY: L.sanctuaryY, benchEnds: [i === nSeg - 1 ? pierEnd : null, i === 0 ? pierEnd : null],
      });
      const wallArch = makeArch(len * 0.5, yWallApex - spring);
      bay.parts.add('rib', sweep(
        archNodes(wallArch, new V3(0, spring, 0), AX, { steps: 12, jamb: spring - ySpring, b: AZ }),
        wallRibProfile(0.14, 0.2)
      ));
      putOne(bay.parts, M, 'east', { glass: i % 2 === 0 ? 3 : 0 });
      for (const c of bay.cols) inst.add(colName(c), 'trim', mul(M, translate(c.x, c.y, c.z)));

      const edge = (s) => new V3(a.x + (b.x - a.x) * s, spring + wallArch.yAt((s - 0.5) * len), a.z + (b.z - a.z) * s);
      P.add('web', webCell(edge, ribs[i], ribs[i + 1], inside, { nS: 8, nV: 5 }), null, 'keep');

      // Corner shaft at the interior polygon vertices.
      if (i > 0) {
        const prevDir = new V3().subVectors(a, pts[i - 1]).normalize();
        const nPrev = new V3(prevDir.z, 0, -prevDir.x);
        const bis = new V3().addVectors(nPrev, nIn).normalize();
        const sb = shaftBundle({ y0: L.sanctuaryY, y1: ySpring, plinth: true, single: true, main: 0.15, rings: [L.apseDadoH + 0.1, ...stringYs] });
        const Ms = placeY(Math.atan2(bis.x, bis.z), a.x - bis.x * 0.06, 0, a.z - bis.z * 0.06);
        putOne(sb.parts, Ms, 'east');
        for (const c of sb.crockets) inst.add('crocket', 'trim', mul(Ms, crocketMatrix(c, c.x || 0, c.z || 0)));
      }
    }

    // Cell between the two entrance ribs, closing against the choir's last transverse rib.
    const hx = naveHalf;
    const tArch = makeArch(hx, H - ySpring);
    const chord = (s) => new V3(-hx + 2 * hx * s, ySpring + tArch.yAt((s - 0.5) * 2 * hx), zA);
    P.add('web', webCell(chord, ribs[0], ribs[nSeg], inside, { nS: 9, nV: 5 }), null, 'keep');
    P.addParts(vaultBoss(0.5, 0.28), translate(apex.x, apex.y, apex.z));
    putOne(P, IDENT, 'east');
  }
}
