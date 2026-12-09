/**
 * 3D Gothic Cathedral Architectural Geometry & Multi-Band Acoustic Materials
 *
 * Shared right-handed Y-up coordinate system (meters):
 *   X: width  (left / north = -W/2 = -9 m, right / south = +W/2 = +9 m, center = 0)
 *   Y: height (marble nave floor = 0, West Organ Gallery deck = 7.4 m, vault apex = 24 m)
 *   Z: length (west wall behind organ = 0, gallery parapet = 5.4 m, east apse = 62 m)
 *
 * Octave center frequencies (Hz): [125, 250, 500, 1000, 2000, 4000]
 */

import { getZonePositions } from './pipe-layout.js';

export const OCTAVE_BANDS = [125, 250, 500, 1000, 2000, 4000];
export const NUM_BANDS = OCTAVE_BANDS.length;

// Physically inspired architectural absorption coefficients per octave band.
// Calibrated for a richly furnished Gothic cathedral (carved stone, side chapels, pews, hangings):
// yields ~3.5–4.0s mid-band RT60 at default 62m size, scaling cleanly from ~1.5s to ~9s via damping.
export const MATERIALS = {
  limestone: {
    name: 'Gothic Limestone',
    absorption: [0.090, 0.102, 0.122, 0.148, 0.185, 0.240],
    scattering: 0.28,
    color: 'rgba(182, 168, 148, 0.14)',
    stroke: 'rgba(205, 188, 162, 0.34)',
  },
  vault: {
    name: 'Ribbed Stone Vault',
    absorption: [0.095, 0.110, 0.132, 0.160, 0.200, 0.255],
    scattering: 0.40,
    color: 'rgba(164, 149, 132, 0.12)',
    stroke: 'rgba(218, 196, 160, 0.40)',
  },
  marble: {
    name: 'Marble Floor',
    absorption: [0.050, 0.060, 0.075, 0.092, 0.115, 0.145],
    scattering: 0.10,
    color: 'rgba(120, 114, 108, 0.16)',
    stroke: 'rgba(160, 152, 144, 0.26)',
  },
  oak_pews: {
    name: 'Carved Oak Pews',
    absorption: [0.210, 0.270, 0.340, 0.410, 0.460, 0.510],
    scattering: 0.65,
    color: 'rgba(138, 88, 48, 0.22)',
    stroke: 'rgba(186, 128, 72, 0.45)',
  },
  stained_glass: {
    name: 'Stained Glass',
    absorption: [0.250, 0.180, 0.135, 0.112, 0.100, 0.095],
    scattering: 0.12,
    color: 'rgba(92, 138, 214, 0.20)',
    stroke: 'rgba(128, 178, 255, 0.52)',
  },
  stone_pier: {
    name: 'Clustered Stone Pier',
    absorption: [0.085, 0.098, 0.118, 0.145, 0.180, 0.235],
    scattering: 0.46,
    color: 'rgba(196, 178, 152, 0.18)',
    stroke: 'rgba(222, 202, 172, 0.46)',
  },
  wood_organ: {
    name: 'Oak Organ Case & Loft',
    absorption: [0.200, 0.175, 0.155, 0.145, 0.145, 0.160],
    scattering: 0.40,
    color: 'rgba(168, 108, 52, 0.28)',
    stroke: 'rgba(228, 168, 92, 0.65)',
  },
  // What can be brought into the building (see FURNISHINGS below). Published absorption
  // coefficients of the usual kind: heavy carpet on underlay; wool hangings a hand's width
  // off the wall; a seated congregation per square metre of floor it occupies; the porous
  // "acoustic stone" tile set into many vaults in the 1920s.
  carpet: {
    name: 'Carpet',
    absorption: [0.08, 0.24, 0.57, 0.69, 0.71, 0.73],
    scattering: 0.30,
    color: 'rgba(122, 28, 36, 0.22)',
    stroke: 'rgba(176, 58, 66, 0.45)',
  },
  tapestry: {
    name: 'Wool Tapestry',
    absorption: [0.10, 0.28, 0.50, 0.70, 0.72, 0.68],
    scattering: 0.35,
    color: 'rgba(92, 70, 110, 0.24)',
    stroke: 'rgba(150, 118, 170, 0.50)',
  },
  congregation: {
    name: 'Congregation',
    absorption: [0.39, 0.57, 0.80, 0.94, 0.92, 0.87],
    scattering: 0.75,
    color: 'rgba(110, 96, 86, 0.26)',
    stroke: 'rgba(170, 150, 136, 0.50)',
  },
  vault_tile: {
    name: 'Sound-absorbing Vault Tile',
    absorption: [0.12, 0.25, 0.42, 0.55, 0.58, 0.55],
    scattering: 0.40,
    color: 'rgba(170, 158, 140, 0.12)',
    stroke: 'rgba(218, 200, 170, 0.40)',
  },
};

/**
 * Things that can be brought into the building, as flags of `params.furnish`. Each one changes
 * the triangles or their materials below (dry air changes the tracer's air absorption instead,
 * see raycaster.js). The app draws what can be drawn in src/scene/room-furnishings.js, from
 * the same dimensions (`furnishingPlan`).
 */
export const FURNISHINGS = ['carpet', 'tapestries', 'congregation', 'noPews', 'vaultTile', 'dryAir'];

/**
 * Where the carpet and the tapestries are, for a building of these dimensions: shared by the
 * acoustic model here and the visible scene, so what is heard is what is seen. Tapestries are
 * [x0, z0, x1, z1] runs along a wall, hung between `tapestryY0` and `tapestryY1`.
 */
export function furnishingPlan(dims) {
  const { length: L, width: W, loftDepth } = dims;
  const halfW = W * 0.5;
  const zTranseptStart = L * 0.58;
  const zTranseptEnd = L * 0.78;
  const halfTranseptW = Math.min(halfW * 1.85, halfW + 11);
  const carpetZ0 = loftDepth + 0.6;
  // One hanging to each aisle bay, on both aisle walls
  const bays = Math.max(3, Math.round((zTranseptStart - carpetZ0) / 7.4));
  const bayLen = (zTranseptStart - carpetZ0) / bays;
  const off = 0.3; // in front of the wall face and its blind arcade
  const runs = [];
  for (const sign of [-1, 1]) {
    const x = sign * (halfW - 0.3 - off);
    for (let i = 0; i < bays; i++) {
      const za = carpetZ0 + i * bayLen;
      runs.push([x, za + 0.75, x, za + bayLen - 0.75]);
    }
    // The transept arm: its end wall and the outer half of each side wall
    const xe = sign * (halfTranseptW - 0.2 - off);
    const zw = zTranseptStart + 0.5 + off;
    const ze = zTranseptEnd - 0.5 - off;
    const xr = sign * (halfW + 0.15 + 0.7);
    runs.push([xe, zw + 0.5, xe, ze - 0.5]);
    runs.push([xr, zw, xe - sign * 0.6, zw]);
    runs.push([xr, ze, xe - sign * 0.6, ze]);
  }
  return {
    carpet: { x0: -(halfW - 0.75), x1: halfW - 0.75, z0: carpetZ0, z1: zTranseptStart - 0.4 },
    tapestryY0: 0.62,
    tapestryY1: 2.72,
    tapestries: runs,
  };
}

export const DEFAULT_CATHEDRAL_PARAMS = {
  length: 62,         // Nave + transept + apse total length (m)
  width: 18,          // Nave width (m)
  vaultHeight: 24,    // Pointed vault apex height (m)
  loftY: 7.4,         // West Organ Gallery deck elevation (m)
  loftDepth: 5.4,     // West Organ Gallery parapet depth from west wall (m)
  damping: 1.0,       // Acoustic absorption multiplier (0.4 = cavernous, 2.2 = damped)
  scattering: 1.0,    // Surface roughness / diffuse scattering multiplier
  listenerX: 0.0,     // Lateral listener offset (m)
  listenerY: 1.75,    // Ear height above floor (m)
  listenerZ: 28.0,    // Distance from west wall down the nave (m)
  listenerYaw: 180,   // Degrees: 180 = facing organ (west), 0 = facing altar (east)
};

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize3(v) {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len < 1e-12) return [0, 1, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Generates a watertight 3D Gothic cathedral triangle mesh + architectural metadata,
 * aligned 1:1 with the visual Three.js cathedral and the 5 physical organ pipe zones.
 */
export function buildCathedralGeometry(userParams = {}) {
  const p = { ...DEFAULT_CATHEDRAL_PARAMS, ...userParams };
  const furnish = p.furnish || {};
  const L = Math.max(24, Math.min(110, p.length));
  const W = Math.max(10, Math.min(34, p.width));
  const H = Math.max(10, Math.min(44, p.vaultHeight));
  const halfW = W * 0.5;

  // West Gallery Loft aligned 1:1 with ARCHITECTURE.md (default loftY = 7.4, loftDepth = 5.4)
  const loftY = Math.min(H * 0.44, Math.max(4.5, typeof p.loftY === 'number' ? p.loftY : 7.4));
  const loftDepth = Math.min(L * 0.14, Math.max(3.6, typeof p.loftDepth === 'number' ? p.loftDepth : 5.4));

  // Longitudinal zoning (matching visual Three.js nave, transept crossing, choir & apse)
  const zWest = 0;
  const zTranseptStart = L * 0.58; // ~36 m at L=62
  const zTranseptEnd = L * 0.78;   // ~48 m at L=62
  const zApseStart = L * 0.88;     // ~54.6 m at L=62
  const zEast = L;

  const halfTranseptW = Math.min(halfW * 1.85, halfW + 11);

  // Vertical Gothic vault profile points (left wall -> vault apex -> right wall)
  const hWall = H * 0.52;
  const hSpring = H * 0.70;
  const hMidVault = H * 0.89;
  const hCrossingApex = H * 1.08;

  const triangles = [];
  const edges = [];

  function addTri(v0, v1, v2, matKey, group = 'shell') {
    const e1 = sub3(v1, v0);
    const e2 = sub3(v2, v0);
    const n = cross3(e1, e2);
    const area = 0.5 * Math.hypot(n[0], n[1], n[2]);
    if (area < 1e-6) return;
    const normal = normalize3(n);
    triangles.push({
      v0,
      v1,
      v2,
      e1,
      e2,
      normal,
      area,
      matKey,
      group,
    });
  }

  function addQuad(a, b, c, d, matKey, group = 'shell', drawEdges = true) {
    addTri(a, b, c, matKey, group);
    addTri(a, c, d, matKey, group);
    if (drawEdges) {
      edges.push([a, b, matKey, group]);
      edges.push([b, c, matKey, group]);
      edges.push([c, d, matKey, group]);
      edges.push([d, a, matKey, group]);
    }
  }

  // Helper: profile vertices across X at a given Z
  function naveProfile(z, hw = halfW, apex = H) {
    const hwMid = hw * 0.52;
    return [
      [-hw, 0, z],            // 0: floor left
      [-hw, hWall, z],        // 1: lower wall top left
      [-hw, hSpring, z],      // 2: clerestory top left
      [-hwMid, hMidVault, z], // 3: left vault rib
      [0, apex, z],           // 4: vault apex
      [hwMid, hMidVault, z],  // 5: right vault rib
      [hw, hSpring, z],       // 6: clerestory top right
      [hw, hWall, z],         // 7: lower wall top right
      [hw, 0, z],             // 8: floor right
    ];
  }

  const vaultMat = furnish.vaultTile ? 'vault_tile' : 'vault';

  function extrudeSection(z0, z1, hw = halfW, apex = H, includeSideWalls = true, floorMat = 'marble') {
    const p0 = naveProfile(z0, hw, apex);
    const p1 = naveProfile(z1, hw, apex);

    // Floor
    if (floorMat) addQuad(p0[0], p0[8], p1[8], p1[0], floorMat, 'floor', true);

    if (includeSideWalls) {
      // Left lower limestone wall
      addQuad(p0[0], p1[0], p1[1], p0[1], 'limestone', 'wall', true);
      // Left stained glass clerestory
      addQuad(p0[1], p1[1], p1[2], p0[2], 'stained_glass', 'glass', true);
      // Right lower limestone wall
      addQuad(p0[8], p0[7], p1[7], p1[8], 'limestone', 'wall', true);
      // Right stained glass clerestory
      addQuad(p0[7], p0[6], p1[6], p1[7], 'stained_glass', 'glass', true);
    }

    // Pointed ribbed Gothic vault (4 facets)
    addQuad(p0[2], p1[2], p1[3], p0[3], vaultMat, 'vault', true);
    addQuad(p0[3], p1[3], p1[4], p0[4], vaultMat, 'vault', true);
    addQuad(p0[4], p1[4], p1[5], p0[5], vaultMat, 'vault', true);
    addQuad(p0[5], p1[5], p1[6], p0[6], vaultMat, 'vault', true);
  }

  // 1. Nave (West wall to Transept crossing)
  const numNaveBays = Math.max(4, Math.round(zTranseptStart / 7.5));
  for (let i = 0; i < numNaveBays; i++) {
    const za = zWest + (zTranseptStart - zWest) * (i / numNaveBays);
    const zb = zWest + (zTranseptStart - zWest) * ((i + 1) / numNaveBays);
    extrudeSection(za, zb, halfW, H, true, furnish.carpet ? null : 'marble');
  }
  // With carpet the nave floor is laid here instead: carpet from the front of the loft to the
  // crossing (under the pews it is out of reach of the sound either way), marble round it
  {
    const plan = furnishingPlan({ length: L, width: W, loftDepth });
    const strip = (za, zb, x0, x1, mat) => {
      if (zb - za > 1e-4 && x1 - x0 > 1e-4) addQuad([x0, 0, za], [x1, 0, za], [x1, 0, zb], [x0, 0, zb], mat, 'floor', true);
    };
    if (furnish.carpet) {
      const c = plan.carpet;
      strip(zWest, c.z0, -halfW, halfW, 'marble');
      strip(c.z0, c.z1, -halfW, c.x0, 'marble');
      strip(c.z0, c.z1, c.x0, c.x1, 'carpet');
      strip(c.z0, c.z1, c.x1, halfW, 'marble');
      strip(c.z1, zTranseptStart, -halfW, halfW, 'marble');
    }
    // Tapestries: one face each, a little off the wall behind
    if (furnish.tapestries) {
      for (const [x0, z0, x1, z1] of plan.tapestries) {
        addQuad([x0, plan.tapestryY0, z0], [x1, plan.tapestryY0, z1], [x1, plan.tapestryY1, z1], [x0, plan.tapestryY1, z0], 'tapestry', 'furnishing', true);
      }
    }
  }

  // 2. West End Wall (z = 0) with stained glass Rose Window panel
  {
    const pw = naveProfile(zWest, halfW, H);
    addQuad(pw[0], pw[1], pw[7], pw[8], 'limestone', 'wall', true);
    addQuad(pw[1], pw[2], pw[6], pw[7], 'stained_glass', 'glass', true);
    addQuad(pw[2], pw[3], pw[5], pw[6], 'limestone', 'wall', true);
    addTri(pw[3], pw[4], pw[5], 'limestone', 'wall');
  }

  // 3. Transept Crossing & North/South Arms (zTranseptStart .. zTranseptEnd)
  {
    const c0 = naveProfile(zTranseptStart, halfW, hCrossingApex);
    const c1 = naveProfile(zTranseptEnd, halfW, hCrossingApex);
    const n0 = naveProfile(zTranseptStart, halfW, H);
    const n1 = naveProfile(zTranseptEnd, halfW, H);

    // Crossing floor
    addQuad(c0[0], c0[8], c1[8], c1[0], 'marble', 'floor', true);

    // Lantern vault ceiling above crossing
    addQuad(c0[2], c1[2], c1[3], c0[3], vaultMat, 'vault', true);
    addQuad(c0[3], c1[3], c1[4], c0[4], vaultMat, 'vault', true);
    addQuad(c0[4], c1[4], c1[5], c0[5], vaultMat, 'vault', true);
    addQuad(c0[5], c1[5], c1[6], c0[6], vaultMat, 'vault', true);

    // Step closure between nave vault apex and higher crossing lantern
    addTri(n0[3], n0[4], c0[4], 'limestone', 'vault');
    addTri(n0[3], c0[4], c0[3], 'limestone', 'vault');
    addTri(n0[4], n0[5], c0[5], 'limestone', 'vault');
    addTri(n0[4], c0[5], c0[4], 'limestone', 'vault');

    addTri(n1[4], n1[3], c1[3], 'limestone', 'vault');
    addTri(n1[4], c1[3], c1[4], 'limestone', 'vault');
    addTri(n1[5], n1[4], c1[4], 'limestone', 'vault');
    addTri(n1[5], c1[4], c1[5], 'limestone', 'vault');

    // Left (-X) and Right (+X) Transept Arms
    const buildTranseptArm = (sign) => {
      const xIn = sign * halfW;
      const xOut = sign * halfTranseptW;
      const zMid = 0.5 * (zTranseptStart + zTranseptEnd);
      const zQ1 = zTranseptStart + 0.25 * (zTranseptEnd - zTranseptStart);
      const zQ3 = zTranseptStart + 0.75 * (zTranseptEnd - zTranseptStart);

      const armProfile = (x) => [
        [x, 0, zTranseptStart],
        [x, hWall, zTranseptStart],
        [x, hSpring, zTranseptStart],
        [x, hMidVault, zQ1],
        [x, H * 0.98, zMid],
        [x, hMidVault, zQ3],
        [x, hSpring, zTranseptEnd],
        [x, hWall, zTranseptEnd],
        [x, 0, zTranseptEnd],
      ];

      const aIn = armProfile(xIn);
      const aOut = armProfile(xOut);

      // Floor
      addQuad(aIn[0], aIn[8], aOut[8], aOut[0], 'marble', 'floor', true);
      // West & East arm walls
      addQuad(aIn[0], aOut[0], aOut[1], aIn[1], 'limestone', 'wall', true);
      addQuad(aIn[1], aOut[1], aOut[2], aIn[2], 'stained_glass', 'glass', true);
      addQuad(aIn[8], aIn[7], aOut[7], aOut[8], 'limestone', 'wall', true);
      addQuad(aIn[7], aIn[6], aOut[6], aOut[7], 'stained_glass', 'glass', true);
      // Arm pointed vault
      addQuad(aIn[2], aOut[2], aOut[3], aIn[3], vaultMat, 'vault', true);
      addQuad(aIn[3], aOut[3], aOut[4], aIn[4], vaultMat, 'vault', true);
      addQuad(aIn[4], aOut[4], aOut[5], aIn[5], vaultMat, 'vault', true);
      addQuad(aIn[5], aOut[5], aOut[6], aIn[6], vaultMat, 'vault', true);

      // End wall with grand transept Rose Window
      addQuad(aOut[0], aOut[1], aOut[7], aOut[8], 'limestone', 'wall', true);
      addQuad(aOut[1], aOut[2], aOut[6], aOut[7], 'stained_glass', 'glass', true);
      addQuad(aOut[2], aOut[3], aOut[5], aOut[6], 'limestone', 'wall', true);
      addTri(aOut[3], aOut[4], aOut[5], 'limestone', 'wall');

      // Spandrel closure between arm roof and lantern clerestory
      addTri(aIn[2], aIn[3], [xIn, hSpring, zTranseptStart], 'limestone', 'wall');
      addTri(aIn[3], aIn[4], aIn[5], 'limestone', 'wall');
    };

    buildTranseptArm(-1);
    buildTranseptArm(1);
  }

  // 4. Choir (zTranseptEnd .. zApseStart)
  extrudeSection(zTranseptEnd, zApseStart, halfW, H, true);

  // 5. Polygonal East Apse (5-sided Gothic chevet, zApseStart .. zEast)
  {
    const apseDepth = zEast - zApseStart;
    const apsePts = [
      [-halfW, zApseStart],
      [-halfW * 0.72, zApseStart + apseDepth * 0.62],
      [-halfW * 0.28, zEast],
      [halfW * 0.28, zEast],
      [halfW * 0.72, zApseStart + apseDepth * 0.62],
      [halfW, zApseStart],
    ];
    const apseCenterFloor = [0, 0, zApseStart + apseDepth * 0.35];
    const apseApex = [0, H * 0.96, zApseStart + apseDepth * 0.30];

    for (let i = 0; i < apsePts.length - 1; i++) {
      const [x0, z0] = apsePts[i];
      const [x1, z1] = apsePts[i + 1];

      addTri(apseCenterFloor, [x0, 0, z0], [x1, 0, z1], 'marble', 'floor');
      addQuad([x0, 0, z0], [x1, 0, z1], [x1, hWall * 0.78, z1], [x0, hWall * 0.78, z0], 'limestone', 'wall', true);
      addQuad([x0, hWall * 0.78, z0], [x1, hWall * 0.78, z1], [x1, hSpring, z1], [x0, hSpring, z0], 'stained_glass', 'glass', true);

      const m0 = [x0 * 0.55, hMidVault, z0 * 0.55 + apseApex[2] * 0.45];
      const m1 = [x1 * 0.55, hMidVault, z1 * 0.55 + apseApex[2] * 0.45];
      addQuad([x0, hSpring, z0], [x1, hSpring, z1], m1, m0, vaultMat, 'vault', true);
      addTri(m0, m1, apseApex, vaultMat, 'vault');
      edges.push([m0, apseApex, vaultMat, 'vault']);
    }
    const pChoir = naveProfile(zApseStart, halfW, H);
    addTri(pChoir[3], pChoir[4], apseApex, vaultMat, 'vault');
    addTri(pChoir[4], pChoir[5], apseApex, vaultMat, 'vault');
    addTri(pChoir[2], pChoir[3], [apsePts[0][0] * 0.55, hMidVault, apsePts[0][1] * 0.55 + apseApex[2] * 0.45], vaultMat, 'vault');
    addTri(pChoir[5], pChoir[6], [apsePts[5][0] * 0.55, hMidVault, apsePts[5][1] * 0.55 + apseApex[2] * 0.45], vaultMat, 'vault');
  }

  // 6. West Organ Loft / Gallery & Monumental Buffet d'Orgue Case
  // Aligned 1:1 with visual cathedral gallery (loftY = 7.4, loftDepth = 5.4) and 5 pipe zones.
  const xScale = W / 18.0;
  const organCaseW = Math.min(W * 0.72, 12.6 * xScale);
  const organCaseH = Math.min(H * 0.38, 8.8);
  const organFaceZ = Math.min(loftDepth - 0.6, 4.65 + (loftDepth - 5.4));

  {
    // Timber gallery deck floor (z = 0.05 .. loftDepth)
    addQuad(
      [-halfW * 0.96, loftY, 0.05],
      [halfW * 0.96, loftY, 0.05],
      [halfW * 0.96, loftY, loftDepth],
      [-halfW * 0.96, loftY, loftDepth],
      'wood_organ',
      'organ',
      true
    );
    // Gallery front balustrade flanking the central cantilevered console tribune (|x| >= 1.55)
    const tribuneHalfW = Math.min(1.55, halfW * 0.25);
    addQuad(
      [-halfW * 0.96, loftY, loftDepth],
      [-tribuneHalfW, loftY, loftDepth],
      [-tribuneHalfW, loftY + 1.15, loftDepth],
      [-halfW * 0.96, loftY + 1.15, loftDepth],
      'wood_organ',
      'organ',
      true
    );
    addQuad(
      [tribuneHalfW, loftY, loftDepth],
      [halfW * 0.96, loftY, loftDepth],
      [halfW * 0.96, loftY + 1.15, loftDepth],
      [tribuneHalfW, loftY + 1.15, loftDepth],
      'wood_organ',
      'organ',
      true
    );
    // Cantilevered console tribune deck (extends gently to loftDepth + 1.05 for Console3D)
    addQuad(
      [-tribuneHalfW, loftY, loftDepth],
      [tribuneHalfW, loftY, loftDepth],
      [tribuneHalfW, loftY, loftDepth + 1.05],
      [-tribuneHalfW, loftY, loftDepth + 1.05],
      'wood_organ',
      'organ',
      true
    );

    // Organ case back reflector, side flanks & acoustic canopy (projects all 5 pipe zones forward!)
    const cw = organCaseW * 0.5;
    const caseTop = loftY + organCaseH;
    const caseBackZ = 0.45;
    // Left flank of organ case (cleanly outside pedal_left at -5.2*xScale)
    addQuad([-cw, loftY, caseBackZ], [-cw, loftY, organFaceZ], [-cw, caseTop, organFaceZ], [-cw, caseTop, caseBackZ], 'wood_organ', 'organ', true);
    // Right flank of organ case (cleanly outside pedal_right at +5.2*xScale)
    addQuad([cw, loftY, organFaceZ], [cw, loftY, caseBackZ], [cw, caseTop, caseBackZ], [cw, caseTop, organFaceZ], 'wood_organ', 'organ', true);
    // Sloped wooden acoustic canopy roof projecting sound down the nave
    addQuad([-cw, caseTop, caseBackZ], [cw, caseTop, caseBackZ], [cw, caseTop + 0.65, organFaceZ], [-cw, caseTop + 0.65, organFaceZ], 'wood_organ', 'organ', true);

    // Decorative facade pipe tower wireframe hints (non-blocking)
    const numFacadePipes = 15;
    for (let i = 0; i < numFacadePipes; i++) {
      const frac = i / (numFacadePipes - 1);
      const px = -cw * 0.92 + frac * organCaseW * 0.92;
      const tower = Math.abs(Math.cos(frac * Math.PI * 2));
      const pipeH = organCaseH * (0.48 + 0.44 * tower);
      edges.push([[px, loftY + 1.3, organFaceZ], [px, loftY + 1.3 + pipeH, organFaceZ], 'wood_organ', 'organ_pipes']);
    }
  }

  // 7. Clustered Stone Arcade Piers
  const pierR = Math.max(0.45, W * 0.036);
  const pierX = halfW * 0.62;
  const numPierPairs = Math.max(3, Math.min(6, Math.floor((zTranseptStart - loftDepth - 4) / 7.2)));
  const addBox = (cx, y0, cz, rx, hy, rz, matKey, group) => {
    const y1 = y0 + hy;
    const x0 = cx - rx, x1 = cx + rx;
    const z0 = cz - rz, z1 = cz + rz;
    addQuad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], matKey, group, true);
    addQuad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], matKey, group, true);
    addQuad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1], matKey, group, true);
    addQuad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1], matKey, group, true);
    if (hy < hSpring * 0.9) {
      addQuad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], matKey, group, true);
    }
  };

  for (let i = 0; i < numPierPairs; i++) {
    const pz = loftDepth + 4.5 + ((zTranseptStart - loftDepth - 7.5) * i) / Math.max(1, numPierPairs - 1);
    addBox(-pierX, 0, pz, pierR, hSpring * 0.96, pierR, 'stone_pier', 'pier');
    addBox(pierX, 0, pz, pierR, hSpring * 0.96, pierR, 'stone_pier', 'pier');
  }

  // 8. Carved Oak Pew Banks flanking central marble aisle
  const pewZ0 = loftDepth + 3.5;
  const pewZ1 = zTranseptStart - 2.5;
  if (pewZ1 > pewZ0 + 4) {
    const aisleHalfW = Math.max(1.5, halfW * 0.16);
    const pewOuterX = pierX - pierR - 0.6;
    if (pewOuterX > aisleHalfW + 1.0) {
      const pewCenterX = 0.5 * (aisleHalfW + pewOuterX);
      const pewHalfW = 0.5 * (pewOuterX - aisleHalfW);
      const pewCenterZ = 0.5 * (pewZ0 + pewZ1);
      const pewHalfL = 0.5 * (pewZ1 - pewZ0);
      // A congregation fills the same two blocks, seated in the pews or standing where they were
      const blockMat = furnish.congregation ? 'congregation' : 'oak_pews';
      const blockH = furnish.congregation ? (furnish.noPews ? 1.6 : 1.25) : 0.95;
      if (furnish.congregation || !furnish.noPews) {
        addBox(-pewCenterX, 0, pewCenterZ, pewHalfW, blockH, pewHalfL, blockMat, 'pews');
        addBox(pewCenterX, 0, pewCenterZ, pewHalfW, blockH, pewHalfL, blockMat, 'pews');
      }
    }
  }

  // Acoustic volume & total surface area
  let totalArea = 0;
  for (const t of triangles) totalArea += t.area;
  const crossSectionArea = W * hWall + W * (hSpring - hWall) + W * (H - hSpring) * 0.58;
  const transeptExtraVol = (halfTranseptW - halfW) * 2 * (zTranseptEnd - zTranseptStart) * (H * 0.72);
  const volume = crossSectionArea * (L * 0.94) + transeptExtraVol;

  // Exact 5 Physical Organ Pipe Spatial Zones from shared src/pipe-layout.js
  const zones = getZonePositions({
    width: W,
    loftY,
    loftDepth,
    vaultHeight: H,
  });

  // Console mechanical action position (exact 3D organ console position in West Gallery)
  const consolePos = [0, Number((loftY + 1.2).toFixed(3)), Number((loftDepth - 0.5).toFixed(3))];

  // Smart interior clamping for listener (preserves Organist Bench, Pipes, Nave & High Altar POVs!)
  let clampedY = Math.max(0.85, Math.min(H * 0.82, p.listenerY));
  const minZ = clampedY >= loftY - 0.4 ? Math.max(4.6, loftDepth - 0.8) : 1.5;
  const clampedZ = Math.max(minZ, Math.min(zEast - 2.2, p.listenerZ));
  // The nave's width, or a transept arm's where the listener stands level with one
  const inArm = clampedZ >= zTranseptStart + 0.85 && clampedZ <= zTranseptEnd - 0.85;
  const reachX = (inArm ? halfTranseptW : halfW) - 0.85;
  const clampedX = Math.max(-reachX, Math.min(reachX, p.listenerX));
  // Avoid placing listener embedded directly inside the timber gallery floor slab
  if (clampedZ <= loftDepth + 1.1 && Math.abs(clampedY - loftY) < 0.35) {
    clampedY = loftY + 0.55;
  }
  const listenerPos = [clampedX, clampedY, clampedZ];

  return {
    params: { ...p, length: L, width: W, vaultHeight: H, loftY, loftDepth },
    loftY,
    loftDepth,
    triangles,
    edges,
    bounds: {
      minX: -halfTranseptW,
      maxX: halfTranseptW,
      minY: 0,
      maxY: hCrossingApex,
      minZ: 0,
      maxZ: L,
    },
    volume,
    totalArea,
    meanFreePath: (4 * volume) / Math.max(1, totalArea),
    zones,
    consolePos,
    // Backward-compatible summary sources
    sources: {
      left: zones[1].pos,
      center: zones[2].pos,
      right: zones[3].pos,
    },
    listener: {
      pos: listenerPos,
      yawDeg: p.listenerYaw,
    },
  };
}
