/**
 * Cathedral material library: every material used by the architecture builder
 * (`cathedral-scene.js`) is created here from the procedural texture library
 * (`textures.js`), so surface look can be tuned without touching geometry code.
 *
 * `createCathedralMaterials(textures, layout)` returns:
 *   - `mats`     named materials (see the bottom of the function for the full list)
 *   - `cutaway`  [{ mat, baseOpacity, cutawayOpacity }] for the South-flank materials that
 *                fade out in the Acoustic Explainer's cutaway mode
 *   - `dispose()` releases the materials and the per-rebuild cloned textures
 *
 * Three groups of materials carry a small `onBeforeCompile` extension:
 *   - stone (walls, dressed stone, vault webs): world-space weathering on top of the tiling
 *     texture (large-scale tone drift, soot toward the vault, run-off streaks, a darker
 *     handled band at the base, dust on ledges), which also hides texture repetition;
 *   - paving and marble: UVs are replaced by world-space coordinates, so slab size is
 *     metric whatever UVs the mesh has, plus wear along the central aisle;
 *   - candle flames: a blue base / white-yellow core / orange tip gradient at HDR intensity.
 * `Material.clone()` does not copy `onBeforeCompile`, so the cutaway clones are extended
 * again after cloning (see `cloneExtended`).
 */

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Tuning constants (the integrator may need to retune these against the final lighting)
// ---------------------------------------------------------------------------

// Stained glass is emissive only. The glass textures are dark and saturated (mean linear
// value about 0.05-0.1, brightest pieces about 0.8), so at this intensity white and yellow
// pieces reach a radiance of 4-5 and bloom, while the blue and ruby grounds stay below 1.
export const GLASS_EMISSIVE_INTENSITY = 7.0;
// South-flank nave windows (the cutaway set) are the sunlit side.
export const GLASS_SOUTH_BOOST = 1.35;
export const ROSE_EMISSIVE_INTENSITY = 7.5;
// Candle flame radiance (multiplies a colour gradient that peaks near 1).
export const CANDLE_FLAME_RADIANCE = 14.0;
// Faint translucency of wax near the flame, applied to the whole taper.
export const CANDLE_WAX_GLOW = 0.05;

// Normal maps are generated from heights in meters, so 1.0 is the physical relief.
export const STONE_NORMAL_SCALE = 1.0;
export const PLASTER_NORMAL_SCALE = 1.0;
export const FLOOR_NORMAL_SCALE = 1.0;
export const OAK_NORMAL_SCALE = 1.0;

// Paving pattern: rotation of the slab grid about Y (radians) and wear of the central aisle.
export const FLOOR_PATTERN_ROTATION = Math.PI / 4;
export const FLOOR_AISLE_HALF_WIDTH = 1.7;  // meters either side of the nave axis
export const FLOOR_AISLE_POLISH = 0.3;      // fraction of roughness removed along the aisle
export const FLOOR_MACRO_VARIATION = 0.13;  // +- albedo drift over several meters
export const FLOOR_DUST_ROUGHNESS = 0.14;   // extra roughness away from the walked paths

// Stone weathering strengths: [macro tone drift, soot toward the vault, run-off streaks,
// dark band at the base, dust on upward faces, darkening of undersides, block-to-block
// tone spread (each block instance gets its own tone, so the tile never visibly repeats)].
export const STONE_WEATHERING = {
  wall: [0.18, 1.0, 0.3, 0.14, 0.35, 0.12, 0.055],
  dressed: [0.1, 0.9, 0.12, 0.2, 0.45, 0.12, 0.03],
  vault: [0.14, 0.7, 0.1, 0.0, 0.0, 0.0, 0.0],
};

// ---------------------------------------------------------------------------
// Shader extensions
// ---------------------------------------------------------------------------

const NOISE_GLSL = /* glsl */ `
  varying vec3 vCmWorldPos;
  float cmHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float cmNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(cmHash(i), cmHash(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(cmHash(i + vec3(0.0, 1.0, 0.0)), cmHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(cmHash(i + vec3(0.0, 0.0, 1.0)), cmHash(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(cmHash(i + vec3(0.0, 1.0, 1.0)), cmHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z);
  }
`;

// Each tile-high band of courses (one unit of V) is slid along U by its own amount, so the
// 3.2 m texture never stacks into a visible grid. Courses stay continuous because the
// shift is constant within a band; explicit gradients avoid a mip seam at band edges.
const BAND_SHIFT_GLSL = /* glsl */ `
  vec3 cmBlockKey = vec3(0.0);
  vec2 cmBandUv(vec2 uv) {
    float band = floor(uv.y);
    return vec2(uv.x + fract(sin(band * 91.7 + 3.1) * 4375.85), uv.y);
  }
`;

// Roughness lookup of the masonry sets. Besides roughness (G) the map carries block
// identity (B, 32 levels) and a flag for blocks that wrap in from the previous tile (R).
// Identity + band + tile column form a key that is unique per block instance.
const BANDED_ROUGHNESS_FRAGMENT = /* glsl */ `
  float roughnessFactor = roughness;
  #ifdef USE_ROUGHNESSMAP
    vec2 cmRUv = cmBandUv( vRoughnessMapUv );
    vec4 texelRoughness = textureGrad( roughnessMap, cmRUv, dFdx( vRoughnessMapUv ), dFdy( vRoughnessMapUv ) );
    roughnessFactor *= texelRoughness.g;
    cmBlockKey = vec3(
      floor( texelRoughness.b * 31.0 + 0.5 ),
      floor( cmRUv.y ),
      ( floor( cmRUv.x ) - step( 0.5, texelRoughness.r ) ) * cmBlockCells );
  #endif
`;

const WORLD_POS_VERTEX = /* glsl */ `
  vec4 cmWp = vec4(transformed, 1.0);
  vec3 cmWn = objectNormal;
  #ifdef USE_INSTANCING
    cmWp = instanceMatrix * cmWp;
    cmWn = mat3(instanceMatrix) * cmWn;
  #endif
  cmWp = modelMatrix * cmWp;
  cmWn = normalize(mat3(modelMatrix) * cmWn);
  vCmWorldPos = cmWp.xyz;
`;

const STONE_FRAGMENT = /* glsl */ `
  {
    vec3 cmN = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
    vec3 cmP = vCmWorldPos;
    float cmMacro = cmNoise(cmP * 0.085) * 0.6 + cmNoise(cmP * 0.21 + 13.7) * 0.4;
    float cmMid = cmNoise(cmP * 0.63 + 5.1);
    float cmWall = 1.0 - abs(cmN.y);
    float cmTone = 1.0 + cmWeatherA.x * ((cmMacro - 0.5) * 1.6 + (cmMid - 0.5) * 0.7);
    float cmBlk = cmHash(cmBlockKey * vec3(1.0, 7.0, 13.0) + 0.5);
    cmTone *= 1.0 + cmWeatherB.z * ((cmBlk - 0.5) * 2.0 + 1.3 * step(0.93, cmBlk) - 1.5 * step(cmBlk, 0.08));
    float cmHigh = smoothstep(0.3, 1.0, cmP.y / cmVaultHeight + (cmMacro - 0.5) * 0.35);
    float cmSt = cmNoise(vec3((cmP.x + cmP.z) * 1.9, cmP.y * 0.16, (cmP.x - cmP.z) * 0.4));
    float cmStreak = cmWall * smoothstep(0.58, 0.92, cmSt) * (0.35 + 0.65 * cmMid);
    float cmBase = (1.0 - smoothstep(0.1, 1.4, cmP.y + (cmMid - 0.5) * 0.7)) * cmWall;
    float cmUp = max(cmN.y, 0.0);
    float cmDown = max(-cmN.y, 0.0);
    vec3 cmC = diffuseColor.rgb * cmTone;
    cmC *= mix(vec3(1.0), vec3(0.74, 0.7, 0.66), cmHigh * cmWeatherA.y);
    cmC *= 1.0 - cmStreak * cmWeatherA.z;
    cmC *= 1.0 - cmBase * cmWeatherA.w;
    cmC = mix(cmC, vec3(0.42, 0.4, 0.36), cmUp * cmUp * cmWeatherB.x);
    cmC *= 1.0 - cmDown * cmWeatherB.y;
    cmC.b *= 1.0 - cmWeatherB.z * (fract(cmBlk * 17.3) - 0.5);
    diffuseColor.rgb = cmC;
    roughnessFactor = clamp(roughnessFactor - cmBase * 0.1, 0.04, 1.0);
  }
`;

const FLOOR_VERTEX = /* glsl */ `
  vec3 cmAn = abs(cmWn);
  vec2 cmUv;
  if (cmAn.y > 0.5) {
    cmUv = vec2(cmWp.x * cmFloorMap.x - cmWp.z * cmFloorMap.y, cmWp.x * cmFloorMap.y + cmWp.z * cmFloorMap.x);
  } else {
    cmUv = cmAn.x > cmAn.z ? cmWp.zy : cmWp.xy;
  }
  cmUv *= cmFloorMap.z;
  #ifdef USE_MAP
    vMapUv = cmUv;
  #endif
  #ifdef USE_NORMALMAP
    vNormalMapUv = cmUv;
  #endif
  #ifdef USE_ROUGHNESSMAP
    vRoughnessMapUv = cmUv;
  #endif
  #ifdef USE_BUMPMAP
    vBumpMapUv = cmUv;
  #endif
`;

const FLOOR_FRAGMENT = /* glsl */ `
  {
    vec3 cmN = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
    float cmUp = max(cmN.y, 0.0);
    vec3 cmP = vCmWorldPos;
    float cmMacro = cmNoise(vec3(cmP.xz * 0.13, 1.7)) * 0.6 + cmNoise(vec3(cmP.xz * 0.47, 9.2)) * 0.4;
    float cmAisle = (1.0 - smoothstep(cmFloorWear.x * 0.55, cmFloorWear.x * 1.5 + 0.001, abs(cmP.x) + (cmMacro - 0.5) * 1.2)) * cmUp;
    diffuseColor.rgb *= 1.0 + cmFloorWear.z * (cmMacro - 0.5) * 2.0;
    roughnessFactor = clamp(
      roughnessFactor * (1.0 - cmFloorWear.y * cmAisle) + cmFloorWear.w * (cmMacro - 0.35) * (1.0 - cmAisle),
      0.05, 1.0);
  }
`;

function injectWorldPosition(shader, extraVertex = '') {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vCmWorldPos;\nuniform vec4 cmFloorMap;`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${WORLD_POS_VERTEX}\n${extraVertex}`);
}

/**
 * World-space weathering for limestone and plaster. `w` is a STONE_WEATHERING entry.
 * `bandShift` enables the per-band U offset; it must stay off for non-tiling maps
 * (window tracery), where it would slide the whole image.
 */
function extendStone(mat, w, vaultHeight, bandShift = true, blockCells = true) {
  const uniforms = {
    cmVaultHeight: { value: vaultHeight },
    cmWeatherA: { value: new THREE.Vector4(w[0], w[1], w[2], w[3]) },
    cmWeatherB: { value: new THREE.Vector3(w[4], w[5], bandShift ? w[6] : 0) },
    cmBlockCells: { value: blockCells ? 1 : 0 },
    cmFloorMap: { value: new THREE.Vector4(1, 0, 1, 0) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    injectWorldPosition(shader);
    let frag = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE_GLSL}\n${BAND_SHIFT_GLSL}\nuniform float cmVaultHeight;\nuniform float cmBlockCells;\nuniform vec4 cmWeatherA;\nuniform vec3 cmWeatherB;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${STONE_FRAGMENT}`);
    if (bandShift) frag = frag
      .replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace(
        'texture2D( map, vMapUv )',
        'textureGrad( map, cmBandUv( vMapUv ), dFdx( vMapUv ), dFdy( vMapUv ) )'))
      .replace('#include <roughnessmap_fragment>', BANDED_ROUGHNESS_FRAGMENT)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(
        'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz',
        'vec3 mapN = textureGrad( normalMap, cmBandUv( vNormalMapUv ), dFdx( vNormalMapUv ), dFdy( vNormalMapUv ) ).xyz'));
    shader.fragmentShader = frag;
  };
  mat.customProgramCacheKey = () => (bandShift ? 'cm-stone-banded' : 'cm-stone');
  mat.userData.cmExtend = (clone) => extendStone(clone, w, vaultHeight, bandShift, blockCells);
  return mat;
}

/**
 * World-space mapping for paving and marble: horizontal faces use world XZ (rotated by
 * `rotation`), vertical faces the matching side projection, both divided by `tileMeters`.
 */
function extendFloor(mat, { tileMeters, rotation = 0, aisleHalfWidth = 0, aislePolish = 0, macro = 0, dust = 0 }) {
  const uniforms = {
    cmFloorMap: { value: new THREE.Vector4(Math.cos(rotation), Math.sin(rotation), 1 / tileMeters, 0) },
    cmFloorWear: { value: new THREE.Vector4(aisleHalfWidth, aislePolish, macro, dust) },
  };
  const opts = { tileMeters, rotation, aisleHalfWidth, aislePolish, macro, dust };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    injectWorldPosition(shader, FLOOR_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE_GLSL}\nuniform vec4 cmFloorWear;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${FLOOR_FRAGMENT}`);
  };
  mat.customProgramCacheKey = () => 'cm-floor';
  mat.userData.cmExtend = (clone) => extendFloor(clone, opts);
  return mat;
}

/** Candle flame gradient along the local Y axis of the flame mesh, dimmer toward the rim. */
function extendFlame(mat, flameHeight) {
  const uniforms = { cmFlameHeight: { value: flameHeight } };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying float vCmFlameY;\nvarying float vCmFacing;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vCmFlameY = position.y;
        vCmFacing = abs(dot(normalize(normalMatrix * normal), normalize(-mvPosition.xyz)));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vCmFlameY;\nvarying float vCmFacing;\nuniform float cmFlameHeight;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          float cmT = clamp(vCmFlameY / cmFlameHeight + 0.5, 0.0, 1.0);
          vec3 cmF = mix(vec3(0.05, 0.1, 0.45), vec3(1.0, 0.8, 0.42), smoothstep(0.02, 0.3, cmT));
          cmF = mix(cmF, vec3(1.0, 0.42, 0.08), smoothstep(0.5, 1.0, cmT));
          diffuseColor.rgb *= cmF * mix(0.3, 1.0, smoothstep(0.1, 0.75, vCmFacing));
        }`);
  };
  mat.customProgramCacheKey = () => 'cm-flame';
  return mat;
}

/** Clone that keeps the shader extension of the source material. */
function cloneExtended(mat) {
  const clone = mat.clone();
  const extend = mat.userData.cmExtend;
  clone.userData = {};
  if (extend) extend(clone);
  return clone;
}

// ---------------------------------------------------------------------------
// Material library
// ---------------------------------------------------------------------------

export function createCathedralMaterials(textures, layout) {
  const { H } = layout;
  const ownedTextures = [];
  const cutaway = [];

  const registerCutaway = (mat, cutawayOpacity) => {
    cutaway.push({ mat, baseOpacity: 1.0, cutawayOpacity });
    return mat;
  };

  /** Map slots of a texture set, preferring the normal map over the bump fallback. */
  const pbrMaps = (set, normalScale = 1) => {
    if (!set) return {};
    const out = { map: set.map || null, roughnessMap: set.roughnessMap || null };
    if (set.normalMap) {
      out.normalMap = set.normalMap;
      out.normalScale = new THREE.Vector2(normalScale, normalScale);
    } else if (set.bumpMap) {
      out.bumpMap = set.bumpMap;
      out.bumpScale = 0.03;
    }
    return out;
  };

  /** Per-rebuild copy of a set with its own UV repeat (for meshes with 0..1 UVs). */
  const repeatedSet = (set, repeatX, repeatY) => {
    if (!set) return null;
    const out = {};
    for (const key of ['map', 'roughnessMap', 'normalMap', 'bumpMap']) {
      if (!set[key]) continue;
      const c = set[key].clone();
      c.repeat.set(repeatX, repeatY);
      c.needsUpdate = true;
      ownedTextures.push(c);
      out[key] = c;
    }
    return out;
  };

  const wallSet = textures.limestone;
  const dressedSet = textures.limestoneDressed || textures.limestone;
  const plasterSet = textures.plaster || textures.limestone;
  const pavingSet = textures.marble;
  const sanctuarySet = textures.sanctuaryMarble || textures.marble;

  // --- Limestone masonry ---------------------------------------------------
  // Albedo comes from the textures (mean about 0.4 linear); colour stays white.
  const limestoneMat = extendStone(new THREE.MeshStandardMaterial({
    ...pbrMaps(wallSet, STONE_NORMAL_SCALE),
    roughness: 1.0,
    metalness: 0.0,
  }), STONE_WEATHERING.wall, H);
  // Cutaway-capable limestone for the South (+X) nave outer flank
  const limestoneCutawayMat = registerCutaway(cloneExtended(limestoneMat), 0.14);

  // Dressed stone for piers, shafts, ribs, capitals and mouldings (no coursing joints)
  const limestoneTrimMat = extendStone(new THREE.MeshStandardMaterial({
    ...pbrMaps(dressedSet, STONE_NORMAL_SCALE),
    roughness: 1.0,
    metalness: 0.0,
  }), STONE_WEATHERING.dressed, H, true, false);
  const limestoneTrimCutawayMat = registerCutaway(cloneExtended(limestoneTrimMat), 0.16);

  // Limewashed vault webs
  const vaultWebMat = extendStone(new THREE.MeshStandardMaterial({
    ...pbrMaps(plasterSet, PLASTER_NORMAL_SCALE),
    roughness: 1.0,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }), STONE_WEATHERING.vault, H, true, false);
  const vaultWebCutawayMat = registerCutaway(cloneExtended(vaultWebMat), 0.14);

  const triforiumShadowMat = new THREE.MeshStandardMaterial({
    color: 0x19151b,
    roughness: 1.0,
    metalness: 0.0,
  });
  const triforiumShadowCutawayMat = registerCutaway(triforiumShadowMat.clone(), 0.10);

  // --- Paving and marble (world-space mapped) ------------------------------
  const pavingTile = pavingSet.tileMeters || 4.4;
  const marbleFloorMat = extendFloor(new THREE.MeshStandardMaterial({
    ...pbrMaps(pavingSet, FLOOR_NORMAL_SCALE),
    roughness: 1.0,
    metalness: 0.0,
  }), {
    tileMeters: pavingTile,
    rotation: FLOOR_PATTERN_ROTATION,
    aisleHalfWidth: FLOOR_AISLE_HALF_WIDTH,
    aislePolish: FLOOR_AISLE_POLISH,
    macro: FLOOR_MACRO_VARIATION,
    dust: FLOOR_DUST_ROUGHNESS,
  });

  const marbleTranseptMat = extendFloor(new THREE.MeshStandardMaterial({
    ...pbrMaps(pavingSet, FLOOR_NORMAL_SCALE),
    roughness: 1.0,
    metalness: 0.0,
  }), {
    tileMeters: pavingTile,
    rotation: FLOOR_PATTERN_ROTATION,
    macro: FLOOR_MACRO_VARIATION,
    dust: FLOOR_DUST_ROUGHNESS,
  });

  const sanctuaryMarbleMat = extendFloor(new THREE.MeshStandardMaterial({
    ...pbrMaps(sanctuarySet, FLOOR_NORMAL_SCALE),
    roughness: 1.0,
    metalness: 0.0,
  }), {
    tileMeters: sanctuarySet.tileMeters || 2.4,
    macro: 0.04,
    dust: 0.06,
  });

  // Dark stone border inlays flanking the central processional aisle
  const floorInlayMat = extendFloor(new THREE.MeshStandardMaterial({
    color: 0x3a3a3d,
    roughnessMap: pavingSet.roughnessMap || null,
    normalMap: pavingSet.normalMap || null,
    roughness: 0.9,
    metalness: 0.0,
  }), { tileMeters: pavingTile, rotation: 0, dust: 0.1 });

  // --- Woodwork ------------------------------------------------------------
  // The oak texture is already an aged mid-brown (mean albedo about 0.14, 0.08, 0.04).
  const oakMat = new THREE.MeshStandardMaterial({
    ...pbrMaps(textures.oak, OAK_NORMAL_SCALE),
    roughness: 1.0,
    metalness: 0.0,
    color: 0xffffff,
  });

  const darkOakMat = new THREE.MeshStandardMaterial({
    ...pbrMaps(textures.oak, OAK_NORMAL_SCALE),
    roughness: 0.9,
    metalness: 0.0,
    color: 0xc4b8ac,
  });

  // --- Metals, cloth, candles ----------------------------------------------
  const gildingSet = repeatedSet(textures.gilding, 2, 2);
  const gildedGoldMat = new THREE.MeshStandardMaterial({
    ...(gildingSet ? pbrMaps(gildingSet, 1.0) : { color: 0xffe29b, roughness: 0.3 }),
    metalness: 1.0,
    ...(gildingSet ? { roughness: 1.0 } : {}),
  });

  // Forged iron under black oxide: a dark dielectric skin, not bare metal
  const ironSet = repeatedSet(textures.iron, 2, 2);
  const wroughtIronMat = new THREE.MeshStandardMaterial({
    ...(ironSet ? pbrMaps(ironSet, 1.0) : { color: 0x1e1c22, roughness: 0.55 }),
    metalness: 0.0,
    ...(ironSet ? { roughness: 1.0 } : {}),
  });

  const velvetSet = repeatedSet(textures.velvet, 3, 3);
  const crimsonVelvetMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c0d18,
    map: velvetSet ? velvetSet.map : null,
    normalMap: velvetSet ? velvetSet.normalMap : null,
    roughness: 1.0,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color(0xd8414a),
  });

  const candleWaxMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc3,
    roughness: 0.48,
    metalness: 0.0,
    emissive: 0xffb469,
    emissiveIntensity: CANDLE_WAX_GLOW,
  });

  const candleFlameMat = extendFlame(new THREE.MeshBasicMaterial({
    color: new THREE.Color().setRGB(CANDLE_FLAME_RADIANCE, CANDLE_FLAME_RADIANCE, CANDLE_FLAME_RADIANCE),
  }), 0.1);

  // --- Stained glass (4 lancet variants + cutaway clones for the South flank) ---
  // Diffuse: stone tracery only (glass areas are black in the tracery map).
  // Emissive: the glass. Nothing in the glazing responds to interior light.
  const tracery = textures.lancetTracery || null;
  // The stone weathering also applies (it only touches the diffuse term, i.e. the tracery).
  const makeGlassMat = (tex, intensity) => extendStone(new THREE.MeshStandardMaterial({
    color: tracery ? 0xffffff : 0x000000,
    map: tracery ? tracery.map : null,
    normalMap: tracery ? tracery.normalMap : null,
    emissiveMap: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: intensity,
    roughness: 0.7,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }), STONE_WEATHERING.dressed, H, false);
  const stainedGlassMats = textures.stainedGlass.map((tex) => makeGlassMat(tex, GLASS_EMISSIVE_INTENSITY));
  const stainedGlassCutawayMats = textures.stainedGlass.map((tex) =>
    registerCutaway(makeGlassMat(tex, GLASS_EMISSIVE_INTENSITY * GLASS_SOUTH_BOOST), 0.18));

  // Rose windows: [0] West, [1] North transept (cool), [2] South transept (warm)
  const roseWindowMats = textures.roseWindows.map((tex, i) => {
    const rt = textures.roseTracery ? textures.roseTracery[i] : null;
    return extendStone(new THREE.MeshStandardMaterial({
      color: rt ? 0xffffff : 0x000000,
      map: rt ? rt.map : tex,
      normalMap: rt ? rt.normalMap : null,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: ROSE_EMISSIVE_INTENSITY * (i === 2 ? GLASS_SOUTH_BOOST : 1.0),
      alphaTest: 0.5,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }), STONE_WEATHERING.dressed, H, false);
  });

  const mats = {
    limestoneMat,
    limestoneCutawayMat,
    limestoneTrimMat,
    limestoneTrimCutawayMat,
    vaultWebMat,
    vaultWebCutawayMat,
    triforiumShadowMat,
    triforiumShadowCutawayMat,
    marbleFloorMat,
    marbleTranseptMat,
    sanctuaryMarbleMat,
    floorInlayMat,
    oakMat,
    darkOakMat,
    gildedGoldMat,
    wroughtIronMat,
    crimsonVelvetMat,
    candleWaxMat,
    candleFlameMat,
    stainedGlassMats,
    stainedGlassCutawayMats,
    roseWindowMats,
  };

  const dispose = () => {
    for (const value of Object.values(mats)) {
      for (const m of Array.isArray(value) ? value : [value]) m.dispose();
    }
    for (const t of ownedTextures) t.dispose();
    ownedTextures.length = 0;
  };

  return { mats, cutaway, dispose };
}
