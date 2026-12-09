/**
 * Cathedral layout: the single source of truth for every architectural dimension
 * shared by the architecture builder, the material library, and the lighting rig.
 *
 * Shared right-handed Y-up coordinate system (meters):
 *   X: width  (-W/2 North/Left .. +W/2 South/Right, default ±9 m)
 *   Y: height (0 Marble Floor, 7.4 m Organ Loft Deck, 24 m Vault Apex)
 *   Z: length (0 West Wall, 5.4 m Loft Parapet, ~36–48 m Crossing, 62 m East Apse)
 *
 * These numbers also match the acoustic model in `src/cathedral-geometry.js`, so the
 * derived proportions here must not drift from it.
 */

/**
 * UV conventions shared by the architecture builder and the material library:
 * architectural surfaces carry UVs in world meters divided by the tile size below, so one
 * texture tile always covers the same physical area whatever the mesh.
 */
export const STONE_TILE_METERS = 3.2; // limestone family: one texture tile = 3.2 m x 3.2 m
export const WOOD_TILE_METERS = 1.0;  // oak family: one texture tile = 1 m x 1 m, grain along V

export const DEFAULT_CATHEDRAL_PARAMS = {
  length: 62,
  width: 18,
  vaultHeight: 24,
  loftY: 7.4,
  loftDepth: 5.4,
};

export function computeCathedralLayout(params = {}) {
  const L = Math.max(24, Math.min(110, params.length ?? DEFAULT_CATHEDRAL_PARAMS.length));
  const W = Math.max(10, Math.min(34, params.width ?? DEFAULT_CATHEDRAL_PARAMS.width));
  const H = Math.max(10, Math.min(44, params.vaultHeight ?? DEFAULT_CATHEDRAL_PARAMS.vaultHeight));
  const loftY = params.loftY ?? DEFAULT_CATHEDRAL_PARAMS.loftY;
  const loftDepth = params.loftDepth ?? DEFAULT_CATHEDRAL_PARAMS.loftDepth;

  // Plan
  const halfW = W * 0.5;
  const pierX = halfW * 0.67; // 6.03 m at W=18 -> 12.06 m central nave + ~3 m side aisles
  const aisleW = halfW - pierX;

  const zWest = 0;
  const zTranseptStart = L * 0.58;
  const zTranseptEnd = L * 0.78;
  const zApseStart = L * 0.88;
  const zEast = L;
  const halfTranseptW = Math.min(halfW * 1.85, halfW + 11);

  // Classic High Gothic 3-story elevation
  const yArcade = H * 0.43;       // ~10.32 m nave arcade apex
  const yTriforium = H * 0.54;    // ~12.96 m triforium cornice
  const ySpring = H * 0.70;       // ~16.80 m vault rib springing / clerestory top
  const yCrossingApex = H * 1.12; // ~26.88 m crossing lantern apex

  // Nave bays (West Organ Loft edge -> Transept Crossing)
  const zBayStart = loftDepth + 0.6; // 6.0 m: frames the West Organ Loft cleanly
  const numNaveBays = Math.max(3, Math.round((zTranseptStart - zBayStart) / 7.4));
  const naveBayZ = [];
  for (let i = 0; i <= numNaveBays; i++) {
    naveBayZ.push(zBayStart + (zTranseptStart - zBayStart) * (i / numNaveBays));
  }

  // Choir bays (Transept Crossing -> East Apse), one intermediate pier if long enough
  const choirBayZ = [zTranseptEnd];
  if (zApseStart - zTranseptEnd > 7.5) {
    choirBayZ.push(0.5 * (zTranseptEnd + zApseStart));
  }
  choirBayZ.push(zApseStart);

  // Crossing & transept arms
  const crossZMid = 0.5 * (zTranseptStart + zTranseptEnd);
  const crossLen = zTranseptEnd - zTranseptStart;
  const armLen = halfTranseptW - pierX;
  const armHalfSpan = crossLen * 0.5;
  const transeptRoseR = Math.min(armHalfSpan * 0.72, (ySpring - yArcade * 0.85) * 0.52);
  const transeptRoseY = yTriforium + (ySpring - yTriforium) * 0.55 + 0.6;

  // West wall rose window (above the organ case)
  const westRoseR = Math.min(pierX * 0.68, (H - loftY) * 0.255); // ~4.1 m at default dims
  const westRoseY = Math.min(H - westRoseR - 1.35, Math.max(loftY + 8.6, H * 0.745));

  // 5-sided East apse (chevet), plan polygon as [x, z] pairs North -> South
  const apseDepth = zEast - zApseStart;
  const apsePts = [
    [-pierX, zApseStart],
    [-pierX * 0.76, zApseStart + apseDepth * 0.62],
    [-pierX * 0.30, zEast],
    [pierX * 0.30, zEast],
    [pierX * 0.76, zApseStart + apseDepth * 0.62],
    [pierX, zApseStart],
  ];
  const apseApex = [0, H * 0.97, zApseStart + apseDepth * 0.28];
  const apseDadoH = 4.6;
  const sanctuaryY = 0.72; // top of the 3 sanctuary steps
  const altarZ = zApseStart + apseDepth * 0.36;

  // --- Wall construction (used by the architecture builder) ---------------------------
  // Nave arcade / clerestory walls are centred on +-pierX; aisle walls on roughly +-halfW.
  const naveWallT = 1.0;
  const naveHalf = pierX - naveWallT * 0.5;   // inner face of the nave walls = vault half span
  const aisleWallT = 0.9;
  const aisleFaceX = halfW - 0.3;             // inner face of the aisle outer walls
  const endWallT = 1.2;                       // west wall and transept end walls
  const transeptFaceX = halfTranseptW - 0.2;  // inner face of the transept end walls

  // Arcade arches: soffit springs `arcadeInset` from the pier axis, apex just under yArcade.
  const naveBayLen = (zTranseptStart - zBayStart) / numNaveBays;
  const arcadeInset = 0.46;
  const arcadeApexY = yArcade - 0.3;
  const arcadeSpringY = Math.max(
    2.6,
    arcadeApexY - Math.min((naveBayLen * 0.5 - arcadeInset) * 1.32, arcadeApexY * 0.55)
  );

  // Triforium passage and vault wall ribs
  const triforiumFloorY = yArcade + 0.42;
  const triforiumTopY = yTriforium - 0.06;
  const wallRibApexY = H - 0.07 * (H - ySpring);

  // Chandelier hanging points (ring centre), two per nave bay
  const chandelierY = 5.4;
  const chandelierX = pierX - 1.15;

  return {
    naveWallT, naveHalf, aisleWallT, aisleFaceX, endWallT, transeptFaceX,
    naveBayLen, arcadeInset, arcadeApexY, arcadeSpringY,
    triforiumFloorY, triforiumTopY, wallRibApexY, chandelierY, chandelierX,
    L, W, H, loftY, loftDepth,
    halfW, pierX, aisleW,
    zWest, zTranseptStart, zTranseptEnd, zApseStart, zEast, halfTranseptW,
    yArcade, yTriforium, ySpring, yCrossingApex,
    zBayStart, numNaveBays, naveBayZ, choirBayZ,
    crossZMid, crossLen, armLen, armHalfSpan, transeptRoseR, transeptRoseY,
    westRoseR, westRoseY,
    apseDepth, apsePts, apseApex, apseDadoH, sanctuaryY, altarZ,
  };
}

/**
 * Springing height of a vault wall rib (formeret) over a bay of the given length. Wall ribs
 * are stilted above ySpring so their apex reaches `wallRibApexY` and the clerestory window
 * under them can rise into the vault.
 */
export function wallRibSpringY(layout, bayLen) {
  const { ySpring, wallRibApexY } = layout;
  return Math.max(ySpring + 0.2, Math.min(wallRibApexY - 0.8, wallRibApexY - bayLen * 0.5 * 1.45));
}
