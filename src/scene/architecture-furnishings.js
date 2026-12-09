/**
 * Architecture furnishings: floors and everything that stands in the shell (gallery deck and
 * balustrade, portal doors, sanctuary steps, high altar, pews, chandeliers).
 *
 * Static pieces go into the shared geometry batch; pews are instanced; candle flames are
 * separate meshes registered in `ctx.flames` so the scene manager can animate them.
 */

import * as THREE from 'three';
import {
  ProfilePath, prepProfile, sweep, sweepLine, polylineNodes, lathe, boxGeo, woodBox, setWoodUV,
  mergeGeos, translate,
} from './architecture-kit.js';
import { arcadeScreen, colonnetteGeo } from './architecture-elements.js';

const V3 = THREE.Vector3;
const AY = new V3(0, 1, 0);
const AZ = new V3(0, 0, 1);

// UV tile for marble furniture (steps, altar): close to the floor's paving module.
const MARBLE_TILE_METERS = 2.6;
// The sanctuary marble material maps world space onto slabs this size, joints on a grid at
// multiples of it (sanctuaryMarble in textures.js: a 2.4 m tile of 3 x 3 slabs).
const MARBLE_SLAB_METERS = 0.8;

// Pew layout
const PEW_ROW_SPACING = 1.08;
const PEW_AISLE_HALF = 1.85;

// Chandeliers
const CHANDELIER_RADIUS = 0.68;
const CHANDELIER_CANDLES = 8;

// ---------------------------------------------------------------------------
// Floors
// ---------------------------------------------------------------------------

/** Marble floors. UVs stay 0..1 per slab; the materials set the paving repeat. */
export function buildFloors(ctx) {
  const { layout: L, mats, group } = ctx;
  const { W, halfW, halfTranseptW, zTranseptStart, zTranseptEnd, zApseStart, loftDepth } = L;

  const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(W, zApseStart), mats.marbleFloorMat);
  mainFloor.rotation.x = -Math.PI * 0.5;
  mainFloor.position.set(0, 0, zApseStart * 0.5);
  mainFloor.receiveShadow = true;
  mainFloor.name = 'arch:floor:main';
  group.add(mainFloor);

  // Dark stone border inlays flanking the central processional aisle
  const stripLen = Math.max(1, zTranseptStart - loftDepth - 2);
  const stripGeo = new THREE.PlaneGeometry(0.18, stripLen);
  for (const sx of [-1.72, 1.72]) {
    const strip = new THREE.Mesh(stripGeo, mats.floorInlayMat);
    strip.rotation.x = -Math.PI * 0.5;
    strip.position.set(sx, 0.004, (loftDepth + 1 + zTranseptStart - 1) * 0.5);
    strip.receiveShadow = true;
    group.add(strip);
  }

  const armW = halfTranseptW - halfW;
  const armD = zTranseptEnd - zTranseptStart;
  const armFloorGeo = new THREE.PlaneGeometry(armW, armD);
  for (const sign of [-1, 1]) {
    const armFloor = new THREE.Mesh(armFloorGeo, mats.marbleTranseptMat);
    armFloor.rotation.x = -Math.PI * 0.5;
    armFloor.position.set(sign * (halfW + armW * 0.5), 0, (zTranseptStart + zTranseptEnd) * 0.5);
    armFloor.receiveShadow = true;
    armFloor.name = 'arch:floor:transept';
    group.add(armFloor);
  }

  // Apse floor, extended slightly under the apse walls
  const shape = new THREE.Shape();
  const pts = L.apsePts.map(([x, z]) => [x * 1.06, z + (z > zApseStart ? 0.35 : 0)]);
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], -pts[i][1]);
  shape.closePath();
  const apseFloorGeo = new THREE.ShapeGeometry(shape);
  apseFloorGeo.rotateX(-Math.PI * 0.5);
  const apseFloor = new THREE.Mesh(apseFloorGeo, mats.sanctuaryMarbleMat);
  apseFloor.position.y = 0.002;
  apseFloor.receiveShadow = true;
  apseFloor.name = 'arch:floor:apse';
  group.add(apseFloor);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Candle flame: FLAME_HEIGHT tall and centred on its local origin, which is what the flame
// material's vertical colour gradient expects.
const FLAME_HEIGHT = 0.1;
const flameProfile = [[0, 0], [0.012, 0.006], [0.019, 0.026], [0.015, 0.056], [0.007, 0.086], [0, 0.108]];

function flameGeo(widen = 1) {
  const k = FLAME_HEIGHT / 0.108;
  const g = lathe(flameProfile.map(([r, y]) => [Math.max(1e-4, r) * widen, y * k]), 8);
  g.translate(0, -FLAME_HEIGHT * 0.5, 0);
  return g;
}

/** Turned brass candlestick: a rolled rim, a trumpet foot, knops on the stem and a drip pan. */
function candlestickProfile(h) {
  const p = new ProfilePath();
  p.to(0.001, 0).to(0.096, 0).arc(0.096, 0.012, 0.012, -90, 90, 5).to(0.09, 0.026);
  for (let i = 1; i <= 5; i++) {
    const t = i / 5;
    p.to(0.03 + 0.06 * (1 - t) * (1 - t), 0.026 + 0.056 * t);
  }
  p.to(0.036, 0.086).to(0.036, 0.096).to(0.026, 0.1)
    .to(0.022, 0.12).arc(0.022, 0.15, 0.03, -90, 90, 5)
    .to(0.018, 0.19).to(0.016, h * 0.55).arc(0.016, h * 0.6, 0.024, -90, 90, 5)
    .to(0.016, h * 0.66).to(0.02, h - 0.07).to(0.07, h - 0.035).to(0.075, h - 0.02).to(0.03, h - 0.015)
    .to(0.026, h).to(0.001, h);
  return p;
}

/** Wooden board from a closed (z, y) profile swept along X; grain along the board. */
function woodRail(x0, x1, pts, y = 0, z = 0) {
  const g = sweepLine(new V3(x0, y, z), new V3(x1, y, z), AY, AZ, prepProfile(pts, { closed: true, creaseDeg: 40 }));
  return setWoodUV(g, 'x');
}

// ---------------------------------------------------------------------------
// Gallery deck & balustrade
// ---------------------------------------------------------------------------

function buildGallery(ctx) {
  const { layout: L, batch, inst } = ctx;
  const { loftY, loftDepth, aisleFaceX } = L;
  const xl = aisleFaceX - 0.02;

  // Oak deck boards (top flush just above the stone slab)
  batch.add('oak@west', setWoodUV(boxGeo(-xl, loftY - 0.03, 0.02, xl, loftY + 0.005, loftDepth - 0.16), 'x'), null, 'keep');

  // Stone balustrade: pierced trefoil arcade between a plinth and a moulded coping,
  // open for |x| < 1.70 where the console tribune projects.
  const openHalf = 1.7;
  const railH = 1.06;
  const railZ = loftDepth - 0.08;
  const t = 0.13;
  const y0 = loftY + 0.14;
  const y1 = loftY + railH - 0.1;
  for (const sign of [-1, 1]) {
    const xInner = sign * (openHalf + 0.13);
    const xOuter = sign * xl;
    const segW = Math.abs(xOuter - xInner);
    const xc = 0.5 * (xInner + xOuter);
    const n = Math.max(3, Math.round(segW / 0.44));
    const scr = arcadeScreen({ len: segW, y0, y1, n, margin: 0.1, t, impost: 0.09, ratio: 1.15, top: 0.08, bevel: 0.022 });
    batch.add('trim@west', scr.plate, translate(xc, 0, railZ + t * 0.5));
    const colKey = `col-bal-${scr.colH.toFixed(2)}`;
    if (!inst.has(colKey)) inst.define(colKey, colonnetteGeo(scr.colH, 0.036, 8));
    for (const cx of scr.cols) inst.add(colKey, 'trim', translate(xc + cx, y0, railZ));

    // Plinth and coping
    batch.add('trim@west', boxGeo(xc - segW * 0.5, loftY, railZ - 0.11, xc + segW * 0.5, y0, railZ + 0.11));
    const coping = new ProfilePath();
    coping.to(-0.13, 0).to(0.13, 0).to(0.14, 0.02).to(0.13, 0.05).arc(0.085, 0.06, 0.045, 0, 90, 3)
      .to(-0.085, 0.105).arc(-0.085, 0.06, 0.045, 90, 180, 3).to(-0.14, 0.02);
    batch.add('trim@west', sweepLine(
      new V3(xc - segW * 0.5, y1, railZ), new V3(xc + segW * 0.5, y1, railZ), AY, AZ,
      prepProfile(coping.pts, { closed: true })
    ));

    // Newel post with a moulded cap at the tribune opening
    const post = new ProfilePath();
    post.to(0, 0).to(0.14, 0).to(0.14, 0.1).to(0.115, 0.14).to(0.115, railH - 0.02).to(0.15, railH + 0.02)
      .to(0.15, railH + 0.07).to(0.1, railH + 0.11).to(0.06, railH + 0.2).to(0, railH + 0.24);
    batch.add('trim@west', lathe(post, 8, { faceted: true, phi0: -Math.PI / 8 }), translate(sign * (openHalf + 0.02), loftY, railZ), 'keep');
  }
}

// ---------------------------------------------------------------------------
// West portal doors
// ---------------------------------------------------------------------------

function buildPortalDoors(ctx) {
  const { batch } = ctx;
  const pw = 1.55;
  const h = 3.16;
  const z = -0.64;
  // Stone threshold: the nave floor stops at the wall face, the portal recess is deeper.
  batch.add('trim@west', boxGeo(-pw - 0.6, -0.05, -0.74, pw + 0.6, 0.012, 0.03));
  const wood = [];
  const iron = [];
  for (const sign of [-1, 1]) {
    const x0 = sign > 0 ? 0.012 : -pw + 0.01;
    const x1 = x0 + pw - 0.022;
    const leaf = (g, dx, dy, dz) => {
      g.translate(dx, dy, dz);
      wood.push(g);
    };
    // Boarded back, then a framed front with two columns of three raised panels.
    leaf(woodBox(x1 - x0, h, 0.05, 'y'), 0.5 * (x0 + x1), h * 0.5, z);
    const stileW = 0.13;
    const xs = [x0 + stileW * 0.5, 0.5 * (x0 + x1), x1 - stileW * 0.5];
    for (const sx of xs) leaf(woodBox(stileW, h, 0.035, 'y'), sx, h * 0.5, z + 0.042);
    const railYs = [0.11, h * 0.36, h * 0.68, h - 0.09];
    for (const ry of railYs) leaf(woodBox(x1 - x0, ry < 0.2 ? 0.22 : 0.16, 0.035, 'x'), 0.5 * (x0 + x1), ry, z + 0.043);
    for (let c = 0; c < 2; c++) {
      const pxc = 0.5 * (xs[c] + xs[c + 1]);
      const pwid = xs[c + 1] - xs[c] - stileW - 0.08;
      for (let r = 0; r < 3; r++) {
        const ya = railYs[r] + 0.13;
        const yb = railYs[r + 1] - 0.13;
        if (yb - ya < 0.1) continue;
        leaf(woodBox(pwid, yb - ya, 0.03, 'y'), pxc, 0.5 * (ya + yb), z + 0.03);
      }
    }
    // Wrought-iron strap hinges and a ring handle
    const hingeX = sign > 0 ? x1 : x0;
    for (const hy of [0.42, h * 0.5, h - 0.42]) {
      iron.push(boxGeo(hingeX - sign * 0.95, hy - 0.03, z + 0.06, hingeX, hy + 0.03, z + 0.072));
      const disc = new THREE.CylinderGeometry(0.06, 0.06, 0.014, 12);
      disc.rotateX(Math.PI * 0.5);
      disc.translate(hingeX - sign * 0.97, hy, z + 0.066);
      iron.push(disc);
    }
    const ring = new THREE.TorusGeometry(0.075, 0.012, 6, 16);
    ring.translate(sign * 0.2, 1.15, z + 0.085);
    iron.push(ring);
    const boss = new THREE.CylinderGeometry(0.035, 0.045, 0.03, 10);
    boss.rotateX(Math.PI * 0.5);
    boss.translate(sign * 0.2, 1.225, z + 0.075);
    iron.push(boss);
  }
  // Meeting stile covering the joint between the leaves
  const astragal = woodBox(0.07, h, 0.03, 'y');
  astragal.translate(0, h * 0.5, z + 0.05);
  wood.push(astragal);
  batch.add('darkOak@west', mergeGeos(wood), null, 'keep');
  batch.add('iron@west', mergeGeos(iron), null, 'box');
}

// ---------------------------------------------------------------------------
// Sanctuary: steps, altar, cross, candlesticks
// ---------------------------------------------------------------------------

function buildSanctuary(ctx) {
  const { layout: L, batch, flames, group, mats } = ctx;
  const { pierX, naveHalf, zApseStart: zA, apsePts, sanctuaryY, altarZ } = L;
  const stepH = sanctuaryY / 3;
  const front0 = zA - 2.6;
  const sw0 = Math.min(pierX * 0.825, naveHalf - 1.0);
  const marble = (geo, m = null) => batch.add('marble@east', geo, m, 'box', MARBLE_TILE_METERS);

  const nosing = prepProfile([[0, 0], [-0.012, 0.026], [-0.036, 0.036], [-0.06, 0.026], [-0.072, 0]]);
  for (let s = 0; s < 3; s++) {
    const zf = front0 + s * 0.5;
    const sw = sw0 - s * 0.32;
    // In the choir bay the steps have side flights; in the apse they run out under the walls
    // on the apse floor's plan, so the raised floor meets the walls all round. The apse's wall
    // bench and dado arcade stand on it (see the apse in `buildShell`).
    const outline = [[-sw, zf], [sw, zf], [sw, zA]];
    for (let i = apsePts.length - 1; i >= 0; i--) {
      const [x, z] = apsePts[i];
      outline.push([x * 1.06, z + (z > zA ? 0.35 : 0)]);
    }
    outline.push([-sw, zA]);
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: stepH, bevelEnabled: false });
    g.rotateX(-Math.PI * 0.5);
    marble(g, translate(0, s * stepH, 0));
    // Rounded nosing along the front and side edges. The top step's nosing also runs along the
    // edge where the side flights meet the raised apse floor, on into the entrance piers.
    const yTop = (s + 1) * stepH;
    const edge = [new V3(-sw, yTop, zA), new V3(-sw, yTop, zf), new V3(sw, yTop, zf), new V3(sw, yTop, zA)];
    const edgeN = [new V3(-1, 0, 0), new V3(0, 0, -1), new V3(1, 0, 0)];
    if (s === 2) {
      const xp = pierX - 0.5;
      edge.unshift(new V3(-xp, yTop, zA));
      edge.push(new V3(xp, yTop, zA));
      edgeN.unshift(new V3(0, 0, -1));
      edgeN.push(new V3(0, 0, -1));
    }
    marble(sweep(polylineNodes(edge, edgeN, AY, {}), nosing));
  }

  // Carpet runner up the steps and across the footpace
  const runner = [];
  for (let s = 0; s < 3; s++) {
    const zf = front0 + s * 0.5;
    runner.push(boxGeo(-1.2, s * stepH, zf - 0.012, 1.2, (s + 1) * stepH + 0.012, zf));
    runner.push(boxGeo(-1.2, (s + 1) * stepH, zf - 0.012, 1.2, (s + 1) * stepH + 0.012, s < 2 ? zf + 0.5 : altarZ - 1.25));
  }
  batch.add('velvet@east', mergeGeos(runner));

  // Footpace and altar
  const y0 = sanctuaryY;
  const fpH = 0.14;
  marble(boxGeo(-2.5, y0, altarZ - 1.2, 2.5, y0 + fpH, altarZ + 1.0));
  const ya = y0 + fpH;
  const bodyH = 0.86;
  const hw = 1.62;
  const hd = 0.52;
  // Moulded plinth, body, and a mensa with a cyma edge
  marble(boxGeo(-hw - 0.08, ya, altarZ - hd - 0.08, hw + 0.08, ya + 0.1, altarZ + hd + 0.08));
  marble(boxGeo(-hw, ya + 0.1, altarZ - hd, hw, ya + 0.1 + bodyH, altarZ + hd));
  const yMensa = ya + 0.1 + bodyH;
  const mw = hw + 0.16;
  const md = hd + 0.14;
  marble(boxGeo(-mw + 0.06, yMensa, altarZ - md + 0.06, mw - 0.06, yMensa + 0.13, altarZ + md - 0.06));
  const mEdge = [new V3(-mw, yMensa, altarZ - md), new V3(mw, yMensa, altarZ - md), new V3(mw, yMensa, altarZ + md), new V3(-mw, yMensa, altarZ + md)];
  const mEdgeN = [new V3(0, 0, -1), new V3(1, 0, 0), new V3(0, 0, 1), new V3(-1, 0, 0)];
  const mensaEdge = prepProfile([[0.13, -0.06], [0.13, 0], [0.09, 0], [0.06, -0.02], [0.03, -0.055], [0, -0.06]]);
  marble(sweep(polylineNodes(mEdge, mEdgeN, AY, { closed: true }), mensaEdge));

  // Arcaded front: a blind arcade over a crimson frontal with gilded trim
  const frontZ = altarZ - hd;
  const scr = arcadeScreen({ len: hw * 2, y0: ya + 0.14, y1: yMensa - 0.03, n: 5, margin: 0.1, t: 0.07, impost: 0.07, ratio: 1.2, top: 0.07, bevel: 0.015 });
  const face = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, frontZ - 0.07);
  marble(scr.plate, face);
  batch.add('velvet@east', boxGeo(-hw + 0.08, ya + 0.14, frontZ - 0.012, hw - 0.08, yMensa - 0.03, frontZ));
  batch.add('gold@east', boxGeo(-hw + 0.05, yMensa - 0.06, frontZ - 0.078, hw - 0.05, yMensa - 0.035, frontZ - 0.07));
  const colG = colonnetteGeo(scr.colH, 0.026, 8);
  for (const cx of scr.cols) batch.add('gold@east', colG, translate(-cx, ya + 0.14, frontZ - 0.035), 'keep');

  // Gradine (shelf) carrying the cross and candlesticks, deep enough for their feet. The marble
  // is laid in slabs on a world grid, so the shelf is kept inside one slab course, as far back
  // on the mensa as that allows: a joint along it reads as a split down its end faces.
  const yg = yMensa + 0.13;
  const gDepth = 0.4;
  const gBackMax = altarZ + md - 0.08;
  const joint = Math.floor(gBackMax / MARBLE_SLAB_METERS) * MARBLE_SLAB_METERS;
  const gBack = gBackMax - joint >= gDepth ? gBackMax : joint - 0.01;
  const gz = gBack - gDepth * 0.5;
  marble(boxGeo(-hw + 0.1, yg, gBack - gDepth, hw - 0.1, yg + 0.16, gBack));
  const yShelf = yg + 0.16;

  // Altar cross: turned stepped foot (inside the shelf), knop, and a cross with trefoil terminals
  const gold = [];
  const foot = new ProfilePath();
  foot.to(0.001, 0).to(0.158, 0).to(0.16, 0.004).to(0.16, 0.024).to(0.12, 0.05).to(0.09, 0.06).to(0.06, 0.12)
    .to(0.035, 0.2).arc(0.035, 0.25, 0.045, -90, 90, 6).to(0.03, 0.31).to(0.026, 0.46).to(0.001, 0.46);
  gold.push(lathe(foot, 32));
  const crossH = 1.5;
  const cy = 0.46 + crossH * 0.62;
  const bar = 0.075;
  // Bars of lozenge-like section: flat faces would mirror the altar lights as one glaring strip.
  const barGeo = (len) => {
    const g = new THREE.CylinderGeometry(bar * 0.5, bar * 0.5, len, 8);
    g.scale(1, 1, 0.55);
    return g;
  };
  const stem = barGeo(crossH + 0.02);
  stem.translate(0, 0.45 + crossH * 0.5, 0);
  const arm = barGeo(1.0);
  arm.rotateZ(Math.PI * 0.5);
  arm.translate(0, cy, 0);
  gold.push(stem, arm);
  const lobe = (x, y) => {
    const d = new THREE.CylinderGeometry(0.058, 0.058, 0.044, 14);
    d.rotateX(Math.PI * 0.5);
    d.translate(x, y, 0);
    gold.push(d);
  };
  for (const [tx, ty, dx, dy] of [[0, 0.46 + crossH, 0, 1], [-0.5, cy, -1, 0], [0.5, cy, 1, 0]]) {
    lobe(tx + dx * 0.05, ty + dy * 0.05);
    lobe(tx + dx * 0.0 - dy * 0.07, ty + dy * 0.0 - dx * 0.07);
    lobe(tx + dx * 0.0 + dy * 0.07, ty + dy * 0.0 + dx * 0.07);
  }
  const nimbus = new THREE.TorusGeometry(0.2, 0.018, 8, 28);
  nimbus.translate(0, cy, 0);
  gold.push(nimbus);
  batch.add('gold@east', mergeGeos(gold), translate(0, yShelf, gz), 'keep');

  // Six candlesticks with wax candles; each flame is its own mesh so it can flicker
  const stickH = 0.62;
  const stick = lathe(candlestickProfile(stickH), 24);
  const candleH = 0.52;
  const candle = new THREE.CylinderGeometry(0.02, 0.023, candleH, 10);
  candle.translate(0, stickH + candleH * 0.5 - 0.02, 0);
  const fGeo = flameGeo(1.2);
  for (const cx of [-1.36, -0.98, -0.6, 0.6, 0.98, 1.36]) {
    const m = translate(cx, yShelf, gz);
    batch.add('gold@east', stick, m, 'keep');
    batch.add('wax@east', candle, m, 'keep');
    const flame = new THREE.Mesh(fGeo, mats.candleFlameMat);
    flame.position.set(cx, yShelf + stickH + candleH - 0.015 + FLAME_HEIGHT * 0.5, gz);
    flame.userData.phase = cx * 3.7;
    flame.userData.baseY = flame.position.y;
    flame.name = 'arch:flame:altar';
    flames.push(flame);
    group.add(flame);
  }
}

// ---------------------------------------------------------------------------
// Pews
// ---------------------------------------------------------------------------

function pewGeometries(pewW) {
  const dark = [];
  const light = [];
  const hw = pewW * 0.5;

  // Shaped bench ends with a rounded shoulder
  const end = new THREE.Shape();
  end.moveTo(-0.31, 0);
  end.lineTo(0.27, 0);
  end.lineTo(0.27, 0.4);
  end.quadraticCurveTo(0.27, 0.6, 0.1, 0.63);
  end.lineTo(0.0, 0.64);
  end.quadraticCurveTo(-0.1, 0.66, -0.12, 0.82);
  end.lineTo(-0.125, 0.9);
  end.absarc(-0.21, 0.94, 0.095, -0.4, Math.PI + 0.4, false);
  end.lineTo(-0.31, 0.86);
  end.lineTo(-0.31, 0);
  for (const sx of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(end, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 6 });
    g.rotateY(-Math.PI * 0.5); // shape x -> world z, thickness -> world -x
    g.translate(sx * hw + (sx > 0 ? 0.03 : -0.03) + 0.022, 0, 0);
    dark.push(setWoodUV(g, 'y'));
  }

  // Seat with a rounded front edge
  const seat = new ProfilePath();
  seat.to(-0.16, 0.42).to(0.2, 0.42).arc(0.2, 0.4425, 0.0225, -90, 90, 4).to(-0.16, 0.465);
  light.push(woodRail(-hw, hw, seat.pts));
  // Seat support rail and a centre leg
  dark.push(setWoodUV(boxGeo(-hw, 0.33, 0.12, hw, 0.42, 0.15), 'x'));
  dark.push(setWoodUV(boxGeo(-0.02, 0, -0.2, 0.02, 0.42, 0.18), 'y'));

  // Reclined back panel with a moulded capping rail
  const back = woodBox(pewW, 0.5, 0.03, 'x');
  back.rotateX(-0.14);
  back.translate(0, 0.7, -0.2);
  light.push(setWoodUV(back, 'x'));
  const cap = new ProfilePath();
  cap.to(-0.275, 0.925).to(-0.2, 0.925).to(-0.195, 0.95).arc(-0.2325, 0.955, 0.04, 0, 180, 6).to(-0.275, 0.95);
  dark.push(woodRail(-hw, hw, cap.pts));
  dark.push(setWoodUV(boxGeo(-hw, 0.44, -0.185, hw, 0.5, -0.15), 'x'));

  // Book ledge and kneeler for the row behind
  const ledge = woodBox(pewW, 0.02, 0.13, 'x');
  ledge.rotateX(0.22);
  ledge.translate(0, 0.74, -0.31);
  dark.push(setWoodUV(ledge, 'x'));
  dark.push(setWoodUV(boxGeo(-hw, 0.13, -0.5, hw, 0.165, -0.34), 'x'));
  for (const bx of [-hw + 0.04, 0, hw - 0.04]) dark.push(setWoodUV(boxGeo(bx - 0.02, 0, -0.42, bx + 0.02, 0.13, -0.38), 'y'));

  return { dark: mergeGeos(dark), light: mergeGeos(light) };
}

function buildPews(ctx) {
  const { layout: L, inst } = ctx;
  const { loftDepth, zTranseptStart, pierX } = L;
  const zStart = loftDepth + 4.8;
  const zEnd = zTranseptStart - 2.6;
  const outer = pierX - 1.05;
  const pewW = outer - PEW_AISLE_HALF;
  const rows = Math.max(0, Math.floor((zEnd - zStart) / PEW_ROW_SPACING));
  if (rows <= 0 || pewW < 1.2) return;
  const g = pewGeometries(pewW);
  inst.define('pew-dark', g.dark);
  inst.define('pew-oak', g.light);
  const cx = PEW_AISLE_HALF + pewW * 0.5;
  for (let r = 0; r < rows; r++) {
    for (const sign of [-1, 1]) {
      const m = translate(sign * cx, 0, zStart + r * PEW_ROW_SPACING);
      inst.add('pew-dark', 'darkOak', m);
      inst.add('pew-oak', 'oak', m);
    }
  }
}

// ---------------------------------------------------------------------------
// Chandeliers
// ---------------------------------------------------------------------------

function buildChandeliers(ctx) {
  const { layout: L, batch, flames, group, mats } = ctx;
  const { numNaveBays, naveBayZ, chandelierX, chandelierY, naveHalf, H, wallRibApexY } = L;
  const R = CHANDELIER_RADIUS;
  const n = CHANDELIER_CANDLES;

  const gold = [];
  const iron = [];
  const wax = [];
  // Corona: a band with rolled rims
  const band = new ProfilePath();
  band.to(R - 0.012, -0.05).arc(R, -0.05, 0.016, 180, 360, 4).to(R + 0.012, 0.05).arc(R, 0.05, 0.016, 0, 180, 4).to(R - 0.012, -0.05);
  gold.push(lathe(prepProfile(band.pts, { closed: true }), 40));
  const cup = new ProfilePath();
  cup.to(0.001, 0.02).to(0.02, 0.02).to(0.05, 0.05).to(0.055, 0.062).to(0.03, 0.065).to(0.028, 0.1).to(0.001, 0.1);
  const cupGeo = lathe(cup, 10);
  const candleH = 0.22;
  const hubY = 0.95;
  const flameParts = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const x = Math.cos(a) * R;
    const z = Math.sin(a) * R;
    const c = cupGeo.clone();
    c.translate(x, 0.02, z);
    gold.push(c);
    const candle = new THREE.CylinderGeometry(0.017, 0.019, candleH, 8);
    candle.translate(x, 0.12 + candleH * 0.5, z);
    wax.push(candle);
    const f = flameGeo(1.0);
    f.translate(x, 0, z);
    flameParts.push(f);
    // Fleur finial between candles
    const fin = new THREE.ConeGeometry(0.018, 0.09, 6);
    const a2 = a + Math.PI / n;
    fin.translate(Math.cos(a2) * R, 0.11, Math.sin(a2) * R);
    gold.push(fin);
  }
  // Four stays up to a hub
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const p0 = new V3(Math.cos(a) * R, 0.05, Math.sin(a) * R);
    const p1 = new V3(0, hubY, 0);
    const len = p0.distanceTo(p1);
    const rod = new THREE.CylinderGeometry(0.008, 0.008, len, 5);
    rod.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(AY, new V3().subVectors(p1, p0).normalize())
    ));
    rod.translate((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, (p0.z + p1.z) * 0.5);
    iron.push(rod);
  }
  const hub = new ProfilePath();
  hub.to(0.001, hubY - 0.1).to(0.02, hubY - 0.08).arc(0.0, hubY, 0.06, -60, 60, 6).to(0.02, hubY + 0.08).to(0.001, hubY + 0.1);
  gold.push(lathe(hub, 12));
  // Chain to the vault: the web's height above this point on the bay's centre line
  const vaultY = wallRibApexY + (H - wallRibApexY) * (1 - chandelierX / Math.max(1, naveHalf));
  const chainLen = Math.max(1, vaultY - chandelierY - hubY + 0.1);
  const chain = new THREE.CylinderGeometry(0.011, 0.011, chainLen, 6);
  chain.translate(0, hubY + chainLen * 0.5, 0);
  iron.push(chain);

  const goldGeo = mergeGeos(gold);
  const ironGeo = mergeGeos(iron);
  const waxGeo = mergeGeos(wax);
  const flameAll = mergeGeos(flameParts);
  for (let i = 0; i < numNaveBays; i++) {
    const zMid = 0.5 * (naveBayZ[i] + naveBayZ[i + 1]);
    for (const sign of [-1, 1]) {
      const m = translate(sign * chandelierX, chandelierY, zMid);
      batch.add('gold@nave', goldGeo, m, 'keep');
      batch.add('iron@nave', ironGeo, m, 'keep');
      batch.add('wax@nave', waxGeo, m, 'keep');
      // One flame mesh per chandelier, with its origin at the wick height
      const flame = new THREE.Mesh(flameAll, mats.candleFlameMat);
      flame.position.set(sign * chandelierX, chandelierY + 0.12 + candleH - 0.008 + FLAME_HEIGHT * 0.5, zMid);
      flame.userData.phase = zMid * 0.4 + sign;
      flame.userData.baseY = flame.position.y;
      flame.name = 'arch:flame:chandelier';
      flames.push(flame);
      group.add(flame);
    }
  }
}

export function buildFurnishings(ctx) {
  buildGallery(ctx);
  buildPortalDoors(ctx);
  buildSanctuary(ctx);
  buildPews(ctx);
  buildChandeliers(ctx);
}

// Exported so the lighting rig can size practical lights to the fittings if it wants to.
export { CHANDELIER_RADIUS, CHANDELIER_CANDLES };
