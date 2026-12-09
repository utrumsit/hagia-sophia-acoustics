/**
 * Physical Pipe Organ Spatial Layout & Shared Stop Catalog
 *
 * Single source of truth for:
 *   - 5 Physical Acoustic Zones in the West Gallery Buffet d'Orgue
 *   - All 17 Cathedral Organ Stops (Great, Swell, Pedal)
 *   - 190+ 3D Organ Pipes with physically proportional lengths, radii, materials,
 *     exact 3D toeboard & pipe-mouth coordinates, and O(1) note-to-pipe lookup
 *     so DSP zone routing, 3D raycasting, and 3D mouth shimmer match 1:1.
 *
 * Coordinate System (Meters, Right-Handed Y-Up):
 *   X: Width  (-W/2 Left/North = -9 m .. +W/2 Right/South = +9 m)
 *   Y: Height (0 = Nave Floor, 7.4 m = West Organ Gallery Deck, 24 m = Vault Apex)
 *   Z: Length (0 = West Wall, 5.4 m = Organ Gallery Parapet, 62 m = East Apse)
 */

export const ZONE_IDS = [
  'pedal_left',
  'great_left',
  'swell_center',
  'great_right',
  'pedal_right',
];

export const DEFAULT_LAYOUT_PARAMS = {
  length: 62,
  width: 18,
  vaultHeight: 24,
  loftY: 7.4,
  loftDepth: 5.4,
};

export const STOP_CATALOG = [
  // === GREAT (Grand-Orgue) ===
  {
    id: 'great_montre16',
    division: 'great',
    name: "Montre 16'",
    foot: 16,
    ratio: 0.5,
    type: 'flue_open',
    meta: 'Open Principal',
    reed: false,
    material: 'tin',
  },
  {
    id: 'great_principal8',
    division: 'great',
    name: "Principal 8'",
    foot: 8,
    ratio: 1.0,
    type: 'flue_open',
    meta: 'Open Diapason',
    reed: false,
    material: 'tin',
  },
  {
    id: 'great_flute8',
    division: 'great',
    name: "Flûte Harmonique 8'",
    foot: 8,
    ratio: 1.0,
    type: 'flue_open',
    meta: 'Wide Open Flue',
    reed: false,
    material: 'copper',
  },
  {
    id: 'great_prestant4',
    division: 'great',
    name: "Prestant 4'",
    foot: 4,
    ratio: 2.0,
    type: 'flue_open',
    meta: 'Octave Flue',
    reed: false,
    material: 'tin',
  },
  {
    id: 'great_doublette2',
    division: 'great',
    name: "Doublette 2'",
    foot: 2,
    ratio: 4.0,
    type: 'flue_open',
    meta: 'Super-Octave',
    reed: false,
    material: 'tin',
  },
  {
    id: 'great_pleinjeu',
    division: 'great',
    name: 'Plein-Jeu IV',
    foot: 2,
    ratio: 4.0,
    type: 'mixture',
    meta: '4-Rank Mixture',
    reed: false,
    material: 'tin',
  },
  {
    id: 'great_trompette8',
    division: 'great',
    name: "Trompette 8'",
    foot: 8,
    ratio: 1.0,
    type: 'reed',
    meta: 'En Chamade Reed',
    reed: true,
    material: 'brass',
  },

  // === SWELL (Récit Expressif) ===
  {
    id: 'swell_bourdon8',
    division: 'swell',
    name: "Bourdon 8'",
    foot: 8,
    ratio: 1.0,
    type: 'flue_stopped',
    meta: 'Stopped Wood',
    reed: false,
    material: 'wood',
  },
  {
    id: 'swell_gambe8',
    division: 'swell',
    name: "Viole de Gambe 8'",
    foot: 8,
    ratio: 1.0,
    type: 'flue_open',
    meta: 'Narrow String',
    reed: false,
    material: 'tin',
  },
  {
    id: 'swell_celeste8',
    division: 'swell',
    name: "Voix Céleste 8'",
    foot: 8,
    ratio: 1.0,
    type: 'flue_open',
    meta: '+5.2¢ Beating',
    reed: false,
    material: 'tin',
  },
  {
    id: 'swell_flute4',
    division: 'swell',
    name: "Flûte Octaviante 4'",
    foot: 4,
    ratio: 2.0,
    type: 'flue_open',
    meta: 'Harmonic Flue',
    reed: false,
    material: 'copper',
  },
  {
    id: 'swell_hautbois8',
    division: 'swell',
    name: "Hautbois 8'",
    foot: 8,
    ratio: 1.0,
    type: 'reed',
    meta: 'Conical Reed',
    reed: true,
    material: 'brass',
  },

  // === PEDAL (Pédale) ===
  {
    id: 'pedal_soubasse32',
    division: 'pedal',
    name: "Soubasse 32'",
    foot: 32,
    ratio: 0.25,
    type: 'flue_stopped',
    meta: 'Stopped Sub-Bass',
    reed: false,
    material: 'wood',
  },
  {
    id: 'pedal_contrebasse16',
    division: 'pedal',
    name: "Contrebasse 16'",
    foot: 16,
    ratio: 0.5,
    type: 'flue_open',
    meta: 'Open Pedal Tower',
    reed: false,
    material: 'copper',
  },
  {
    id: 'pedal_soubasse16',
    division: 'pedal',
    name: "Soubasse 16'",
    foot: 16,
    ratio: 0.5,
    type: 'flue_stopped',
    meta: 'Stopped Wood',
    reed: false,
    material: 'wood',
  },
  {
    id: 'pedal_principal8',
    division: 'pedal',
    name: "Principal 8'",
    foot: 8,
    ratio: 1.0,
    type: 'flue_open',
    meta: 'Open Metal',
    reed: false,
    material: 'tin',
  },
  {
    id: 'pedal_bombarde16',
    division: 'pedal',
    name: "Bombarde 16'",
    foot: 16,
    ratio: 0.5,
    type: 'reed',
    meta: 'Pedal Brass Reed',
    reed: true,
    material: 'brass',
  },
];

export const STOP_BY_ID = Object.fromEntries(STOP_CATALOG.map((s) => [s.id, s]));

/**
 * Exact acoustic zone index (0..4) for any (division, midi) pair.
 * Matches C-side (even MIDI -> left) / C#-side (odd MIDI -> right) cathedral windchests.
 */
export function getZoneIndexForNote(division, midi) {
  if (division === 'swell') return 2;
  const isLeft = (midi & 1) === 0;
  if (division === 'pedal') return isLeft ? 0 : 4;
  return isLeft ? 1 : 3;
}

function normalizeParams(cathedralParams) {
  const p = cathedralParams || {};
  return {
    width: typeof p.width === 'number' ? p.width : DEFAULT_LAYOUT_PARAMS.width,
    loftY: typeof p.loftY === 'number' ? p.loftY : DEFAULT_LAYOUT_PARAMS.loftY,
    loftDepth: typeof p.loftDepth === 'number' ? p.loftDepth : DEFAULT_LAYOUT_PARAMS.loftDepth,
    vaultHeight: typeof p.vaultHeight === 'number' ? p.vaultHeight : DEFAULT_LAYOUT_PARAMS.vaultHeight,
  };
}

function paramsKey(norm) {
  return `${norm.width.toFixed(2)}|${norm.loftY.toFixed(2)}|${norm.loftDepth.toFixed(2)}|${norm.vaultHeight.toFixed(2)}`;
}

/**
 * Returns the 5 exact 3D acoustic zone positions in the West Gallery organ case.
 * At default cathedral dimensions (width=18, loftY=7.4, loftDepth=5.4), returns
 * the exact coordinates specified in ARCHITECTURE.md.
 */
export function getZonePositions(cathedralParams) {
  const norm = normalizeParams(cathedralParams);
  const xScale = norm.width / 18.0;
  const dy = norm.loftY - 7.4;
  const dz = norm.loftDepth - 5.4;

  return [
    {
      id: ZONE_IDS[0],
      index: 0,
      pos: [Number((-5.2 * xScale).toFixed(3)), Number((10.2 + dy).toFixed(3)), Number((4.4 + dz).toFixed(3))],
      label: 'Pedal Left Tower (C-side)',
    },
    {
      id: ZONE_IDS[1],
      index: 1,
      pos: [Number((-2.6 * xScale).toFixed(3)), Number((10.6 + dy).toFixed(3)), Number((4.5 + dz).toFixed(3))],
      label: 'Great Left Chest (C-side)',
    },
    {
      id: ZONE_IDS[2],
      index: 2,
      pos: [0.0, Number((11.4 + dy).toFixed(3)), Number((3.3 + dz).toFixed(3))],
      label: 'Swell Expressive Box',
    },
    {
      id: ZONE_IDS[3],
      index: 3,
      pos: [Number((2.6 * xScale).toFixed(3)), Number((10.6 + dy).toFixed(3)), Number((4.5 + dz).toFixed(3))],
      label: 'Great Right Chest (C#-side)',
    },
    {
      id: ZONE_IDS[4],
      index: 4,
      pos: [Number((5.2 * xScale).toFixed(3)), Number((10.2 + dy).toFixed(3)), Number((4.4 + dz).toFixed(3))],
      label: 'Pedal Right Tower (C#-side)',
    },
  ];
}

// Memoized layout & O(1) note-lookup cache
const _layoutCache = new Map();

function buildPipeLayout(norm) {
  const xScale = norm.width / 18.0;
  const dy = norm.loftY - 7.4;
  const dz = norm.loftDepth - 5.4;
  // Cap tallest pipes safely below the pointed vault apex
  const maxPipeTop = Math.max(norm.loftY + 6.0, norm.vaultHeight - 3.2);

  const pipes = [];
  let seq = 0;

  const addVerticalPipe = ({
    stopId,
    division,
    midi,
    zoneIndex,
    x,
    baseY,
    z,
    length,
    radius,
    material,
    isFacade = false,
  }) => {
    const sx = x * xScale;
    const sy = baseY + dy;
    const sz = z + dz;
    const clampedLen = Math.max(0.28, Math.min(length, maxPipeTop - sy));
    const footRatio = material === 'wood' ? 0.12 : 0.16;
    const footHeight = Math.max(0.14, Math.min(0.68, clampedLen * footRatio));
    pipes.push({
      id: `pipe_${seq++}_${stopId}_m${midi}`,
      stopId,
      division,
      midi,
      zoneIndex,
      pos: [Number(sx.toFixed(3)), Number(sy.toFixed(3)), Number(sz.toFixed(3))],
      mouthPos: [Number(sx.toFixed(3)), Number((sy + footHeight).toFixed(3)), Number((sz + radius * 0.9).toFixed(3))],
      length: Number(clampedLen.toFixed(3)),
      radius: Number(radius.toFixed(4)),
      material,
      isHorizontal: false,
      isFacade,
    });
  };

  const addHorizontalPipe = ({
    stopId,
    division,
    midi,
    zoneIndex,
    x,
    y,
    z,
    length,
    radius,
    material,
  }) => {
    const sx = x * xScale;
    const sy = y + dy;
    const sz = z + dz;
    pipes.push({
      id: `pipe_${seq++}_${stopId}_m${midi}`,
      stopId,
      division,
      midi,
      zoneIndex,
      pos: [Number(sx.toFixed(3)), Number(sy.toFixed(3)), Number(sz.toFixed(3))],
      // Mouth / radiating brass bell lip projects forward toward the nave (+Z)
      mouthPos: [Number(sx.toFixed(3)), Number(sy.toFixed(3)), Number((sz + length * 0.85).toFixed(3))],
      length: Number(length.toFixed(3)),
      radius: Number(radius.toFixed(4)),
      material,
      isHorizontal: true,
      isFacade: true,
    });
  };

  // =========================================================================
  // 1. FLANKING PEDAL 16'/8' FACADE TOWERS (Zones 0 & 4, x ≈ ±5.2 m)
  //    Classic French Gothic semicircular towers: tallest copper/tin pipes at center
  // =========================================================================
  for (const side of [-1, 1]) {
    const isLeft = side < 0;
    const zoneIndex = isLeft ? 0 : 4;
    const towerCenterX = side * 5.2;
    const count = 9;
    for (let i = 0; i < count; i++) {
      // u in [-1, 1] across semicircular tower arc
      const u = (i / (count - 1)) * 2.0 - 1.0;
      const distFromCenter = Math.abs(u);
      const angle = u * 1.05;
      const x = towerCenterX + Math.sin(angle) * 1.15;
      const z = 4.02 + Math.cos(angle) * 0.56;

      // Center 5 pipes = Contrebasse 16' (copper), outer 4 pipes = Principal 8' (tin)
      const isCenter = distFromCenter <= 0.52;
      const rankPos = Math.round(distFromCenter * 8); // 0 (center/bass) .. 8 (outer/treble)
      const midiBase = isCenter ? 24 + rankPos * 2 : 34 + (rankPos - 4) * 2;
      const midi = isLeft ? (midiBase & ~1) : (midiBase | 1);
      const length = isCenter
        ? 5.35 - distFromCenter * 1.95
        : 3.45 - (distFromCenter - 0.5) * 1.45;
      const radius = isCenter
        ? 0.132 - distFromCenter * 0.036
        : 0.088 - (distFromCenter - 0.5) * 0.025;

      addVerticalPipe({
        stopId: isCenter ? 'pedal_contrebasse16' : 'pedal_principal8',
        division: 'pedal',
        midi,
        zoneIndex,
        x,
        baseY: 8.85,
        z,
        length,
        radius,
        material: isCenter ? 'copper' : 'tin',
        isFacade: true,
      });
    }

    // Interior Pedal 32' & 16' Stopped Wood Soubasse pipes behind each pedal tower
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const x = side * (4.4 + t * 2.1);
      const is32 = i < 4;
      const midiRaw = 24 + i * 4;
      const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
      addVerticalPipe({
        stopId: is32 ? 'pedal_soubasse32' : 'pedal_soubasse16',
        division: 'pedal',
        midi,
        zoneIndex,
        x,
        baseY: 8.4,
        z: is32 ? 2.15 : 2.72,
        length: is32 ? 5.9 - t * 1.1 : 4.2 - t * 1.3,
        radius: is32 ? 0.165 - t * 0.02 : 0.125 - t * 0.025,
        material: 'wood',
        isFacade: false,
      });
    }

    // Interior Pedal Bombarde 16' flared brass reeds behind pedal facade
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const x = side * (4.25 + t * 1.95);
      const midiRaw = 24 + i * 4;
      const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
      addVerticalPipe({
        stopId: 'pedal_bombarde16',
        division: 'pedal',
        midi,
        zoneIndex,
        x,
        baseY: 9.0,
        z: 3.35,
        length: 4.55 - t * 1.95,
        radius: 0.095 - t * 0.032,
        material: 'brass',
        isFacade: false,
      });
    }
  }

  // =========================================================================
  // 2. GREAT (GRAND-ORGUE) TWIN FACADE TOWERS & FLATS (Zones 1 & 3, x ≈ ±2.6 m)
  // =========================================================================
  for (const side of [-1, 1]) {
    const isLeft = side < 0;
    const zoneIndex = isLeft ? 1 : 3;

    // 2a. Grand-Orgue Principal/Montre Facade Tower centered at x = ±2.6 m (7 pipes each)
    const towerCenterX = side * 2.6;
    const towerCount = 7;
    for (let i = 0; i < towerCount; i++) {
      const u = (i / (towerCount - 1)) * 2.0 - 1.0;
      const dist = Math.abs(u);
      const angle = u * 0.95;
      const x = towerCenterX + Math.sin(angle) * 0.72;
      const z = 4.18 + Math.cos(angle) * 0.44;
      const isMontre16 = dist <= 0.45;
      const midiRaw = isMontre16 ? 36 + Math.round(dist * 12) : 44 + Math.round(dist * 14);
      const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
      const length = isMontre16 ? 4.45 - dist * 1.25 : 3.55 - dist * 1.15;
      const radius = isMontre16 ? 0.098 - dist * 0.022 : 0.078 - dist * 0.018;

      addVerticalPipe({
        stopId: isMontre16 ? 'great_montre16' : 'great_principal8',
        division: 'great',
        midi,
        zoneIndex,
        x,
        baseY: 9.0,
        z,
        length,
        radius,
        material: 'tin',
        isFacade: true,
      });
    }

    // 2b. Outer Curtain Flat between Great Tower (±2.6) and Pedal Tower (±5.2) (7 pipes each)
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      // Slope gracefully downward from outer to inner in Gothic arch curve
      const x = side * (3.42 + t * 0.74);
      const arch = 1.0 - Math.abs(t - 0.5) * 0.55;
      const midiRaw = 48 + i * 4;
      const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
      addVerticalPipe({
        stopId: i % 2 === 0 ? 'great_principal8' : 'great_prestant4',
        division: 'great',
        midi,
        zoneIndex,
        x,
        baseY: 9.15,
        z: 4.30,
        length: 1.95 + arch * 1.15,
        radius: 0.044 + arch * 0.018,
        material: 'tin',
        isFacade: true,
      });
    }

    // 2c. Inner Curtain Flat flanking the central Swell shutters (7 pipes each)
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const x = side * (1.22 + t * 0.62);
      const midiRaw = 54 + i * 4;
      const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
      addVerticalPipe({
        stopId: i < 4 ? 'great_prestant4' : 'great_doublette2',
        division: 'great',
        midi,
        zoneIndex,
        x,
        baseY: 9.20,
        z: 4.32,
        length: 1.55 + t * 1.15,
        radius: 0.034 + t * 0.018,
        material: 'tin',
        isFacade: true,
      });
    }

    // 2d. Interior Great Ranks (Flûte Harmonique 8' warm copper + Doublette/Plein-Jeu tin)
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const x = side * (1.75 + t * 1.65);
      const midiRaw = 40 + i * 8;
      const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
      addVerticalPipe({
        stopId: 'great_flute8',
        division: 'great',
        midi,
        zoneIndex,
        x,
        baseY: 9.15,
        z: 3.72,
        length: 2.95 - t * 1.65,
        radius: 0.068 - t * 0.026,
        material: 'copper',
        isFacade: false,
      });
    }
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const x = side * (1.95 + t * 1.25);
      const midiRaw = 48 + i * 10;
      const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
      addVerticalPipe({
        stopId: 'great_montre16',
        division: 'great',
        midi,
        zoneIndex,
        x,
        baseY: 9.05,
        z: 3.42,
        length: 3.6 - t * 1.6,
        radius: 0.082 - t * 0.024,
        material: 'tin',
        isFacade: false,
      });
    }
  }

  // 2e. Central Lower Positif Flat (x ∈ [-0.95, +0.95], stays below y = 10.35 so Swell shutters are unobstructed!)
  const centralCount = 12;
  for (let i = 0; i < centralCount; i++) {
    const u = (i / (centralCount - 1)) * 2.0 - 1.0; // -1..+1
    const x = u * 0.94;
    const isLeft = u < 0;
    const zoneIndex = isLeft ? 1 : 3;
    const dist = Math.abs(u);
    const midiRaw = 64 + Math.round((1.0 - dist) * 24);
    const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
    const isPleinJeu = (i % 2 === 0);
    addVerticalPipe({
      stopId: isPleinJeu ? 'great_pleinjeu' : 'great_doublette2',
      division: 'great',
      midi,
      zoneIndex,
      x,
      baseY: 9.10,
      z: 4.38,
      length: 0.62 + dist * 0.58,
      radius: 0.022 + dist * 0.010,
      material: 'tin',
      isFacade: true,
    });
  }

  // =========================================================================
  // 3. HORIZONTAL FLARED BRASS TROMPETTE EN CHAMADE (y ≈ 9.2 m, projecting +Z)
  //    25 dramatic gleaming brass reeds arrayed across the facade impost
  // =========================================================================
  const chamadeCount = 25;
  for (let i = 0; i < chamadeCount; i++) {
    const u = (i / (chamadeCount - 1)) * 2.0 - 1.0; // -1..+1
    const x = u * 3.15;
    const dist = Math.abs(u);
    // Bass trumpets on outer wings, treble trumpets in center (classic V-fan)
    const isLeft = u < 0 || (u === 0 && (i & 1) === 0);
    const zoneIndex = isLeft ? 1 : 3;
    const midiRaw = Math.round(36 + (1.0 - dist) * 52);
    const midi = isLeft ? (midiRaw & ~1) : (midiRaw | 1);
    const length = 0.52 + dist * 1.12; // 0.52 m center .. 1.64 m outer bass
    const radius = 0.026 + dist * 0.036;

    addHorizontalPipe({
      stopId: 'great_trompette8',
      division: 'great',
      midi,
      zoneIndex,
      x,
      y: 9.20,
      z: 4.56,
      length,
      radius,
      material: 'brass',
    });
  }

  // =========================================================================
  // 4. INTERIOR SWELL EXPRESSIVE BOX PIPES (Zone 2: swell_center, x ∈ [-1.5, +1.5])
  //    Seated inside the louvered Swell chamber (z ≈ 2.25..3.08, y ≈ 9.8..13.2)
  // =========================================================================
  const addSwellRow = (stopId, count, zRow, baseY, minLen, maxLen, minRad, maxRad, material, midiStart, midiEnd) => {
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? (i / (count - 1)) * 2.0 - 1.0 : 0;
      const dist = Math.abs(u);
      const x = u * 1.42;
      // Classic A-frame or V-frame swell chest: taller bass pipes toward edges
      const tLen = dist;
      const midi = Math.round(midiStart + (1.0 - dist) * (midiEnd - midiStart));
      addVerticalPipe({
        stopId,
        division: 'swell',
        midi,
        zoneIndex: 2,
        x,
        baseY,
        z: zRow,
        length: minLen + tLen * (maxLen - minLen),
        radius: minRad + tLen * (maxRad - minRad),
        material,
        isFacade: false,
      });
    }
  };

  // Back-to-front inside Swell Box behind the shutters at z ≈ 3.35
  addSwellRow('swell_bourdon8', 10, 2.28, 9.75, 1.35, 2.75, 0.048, 0.092, 'wood', 36, 84);
  addSwellRow('swell_gambe8', 8, 2.52, 9.80, 1.15, 2.55, 0.022, 0.044, 'tin', 36, 84);
  addSwellRow('swell_celeste8', 8, 2.70, 9.80, 1.12, 2.50, 0.021, 0.042, 'tin', 40, 84);
  addSwellRow('swell_flute4', 10, 2.88, 9.85, 0.72, 1.75, 0.026, 0.056, 'copper', 36, 84);
  addSwellRow('swell_hautbois8', 10, 3.08, 9.85, 0.88, 2.15, 0.024, 0.052, 'brass', 36, 84);

  // Build fast O(1) lookup index: stopId -> { even: Pipe[], odd: Pipe[], all: Pipe[] }
  const byStop = new Map();
  for (const pipe of pipes) {
    let bucket = byStop.get(pipe.stopId);
    if (!bucket) {
      bucket = { even: [], odd: [], all: [] };
      byStop.set(pipe.stopId, bucket);
    }
    bucket.all.push(pipe);
    if ((pipe.midi & 1) === 0) bucket.even.push(pipe);
    else bucket.odd.push(pipe);
  }
  for (const bucket of byStop.values()) {
    bucket.even.sort((a, b) => a.midi - b.midi);
    bucket.odd.sort((a, b) => a.midi - b.midi);
    bucket.all.sort((a, b) => a.midi - b.midi);
  }

  // Precomputed fast lookup cache: `${stopId}:${midi}` -> Pipe
  const noteLookup = new Map();
  for (const stop of STOP_CATALOG) {
    const bucket = byStop.get(stop.id);
    if (!bucket) continue;
    for (let midi = 21; midi <= 108; midi++) {
      // Match C-side / C#-side parity for Great & Pedal so 3D glow matches DSP zone 1:1
      let list = bucket.all;
      if (stop.division !== 'swell') {
        const parityList = (midi & 1) === 0 ? bucket.even : bucket.odd;
        if (parityList.length > 0) list = parityList;
      }
      // Find nearest pipe in MIDI pitch
      let best = list[0];
      let bestDist = Math.abs(best.midi - midi);
      for (let i = 1; i < list.length; i++) {
        const d = Math.abs(list[i].midi - midi);
        if (d < bestDist) {
          bestDist = d;
          best = list[i];
        }
      }
      noteLookup.set(`${stop.id}:${midi}`, best);
    }
  }

  return { pipes, noteLookup };
}

function getCachedBundle(cathedralParams) {
  const norm = normalizeParams(cathedralParams);
  const key = paramsKey(norm);
  let bundle = _layoutCache.get(key);
  if (!bundle) {
    bundle = buildPipeLayout(norm);
    if (_layoutCache.size > 16) _layoutCache.clear();
    _layoutCache.set(key, bundle);
  }
  return bundle;
}

/**
 * Returns the full physical layout of ~194 3D organ pipes distributed across
 * the West Gallery Buffet d'Orgue (Pedal towers, Great towers & flats,
 * horizontal brass Trompette en chamade, and interior Swell Box ranks).
 */
export function getPipePhysicalLayout(cathedralParams) {
  return getCachedBundle(cathedralParams).pipes;
}

/**
 * Fast O(1) lookup returning the exact (or nearest parity-matched) 3D pipe
 * descriptor for a given (stopId, midi) note so 3D mouth shimmer and DSP
 * acoustic zone assignment match 1:1.
 */
export function getPipeForNote(stopId, midi, cathedralParams) {
  const bundle = getCachedBundle(cathedralParams);
  const clampedMidi = Math.max(21, Math.min(108, Math.round(midi)));
  const direct = bundle.noteLookup.get(`${stopId}:${clampedMidi}`);
  if (direct) return direct;
  // Fallback if an unknown stopId is passed
  return bundle.pipes[0] || null;
}
