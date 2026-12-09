/**
 * West-gallery organ (Organ3D): oak case, pipes and swell box.
 *
 * The instrument stands on the west loft (deck at y = 7.4 m, z = 0.2 .. 5.3 m). The toe
 * position, mouth height and radius of every speaking pipe come 1:1 from
 * getPipePhysicalLayout() in ../pipe-layout.js, which the audio engine and the acoustic
 * raycaster also use. The case adds what a facade has beyond its speaking pipes:
 * over-length on the tower pipes and non-speaking pipes in the flats (organ-casework.js).
 *
 * What is built:
 *  - Case (buffet): see organ-casework.js. All static joinery is merged into one mesh per
 *    material.
 *  - Pipes: instanced. Metal flues have a conical foot, a flattened mouth with upper and
 *    lower lips, ears on the larger ones, a body tube with a back seam and an open rim;
 *    reeds have a boot and a conical resonator; the horizontal trumpets are long cones
 *    with a flared bell, fanned out over the impost; wooden pipes are square with a cap,
 *    a slot mouth and a stopper.
 *  - Swell box behind the central flat with twelve horizontal louvre blades (setSwell),
 *    seen between the pipes of the flat and through the opening above them.
 *
 * The organ has no lights and no emissive surfaces of its own: it is lit by the cathedral's
 * lighting rig and mirrors the scene's reflection probe, parallax-corrected to the nave.
 *
 * Supporting modules: organ-casework.js (measurements and joinery), organ-geo-builder.js
 * (merged geometry and mouldings), organ-pipe-geometry.js (unit pipe parts),
 * organ-carving-textures.js (carving, patina), organ-materials.js (shader extensions).
 */

import * as THREE from 'three';
import { getPipePhysicalLayout } from '../pipe-layout.js';
import {
  createOakWoodTextures,
  createPipeMetalTextures,
} from './textures.js';
import { GeoBuilder } from './organ-geo-builder.js';
import * as PipeGeo from './organ-pipe-geometry.js';
import { createCarvingTextures } from './organ-carving-textures.js';
import {
  patchInstancedUv,
  patchBoxReflection,
  patchSoftLights,
  patchOakPatina,
  patchShellRelief,
} from './organ-materials.js';
import {
  measureFacade,
  buildCasework,
  OAK_INTERIOR_SHADE,
  SHADE_SHELL_TONE_MIN,
  IRON_COLOR,
} from './organ-casework.js';

// ---------------------------------------------------------------------------
// Tuning constants (the numbers an integrator is most likely to adjust)
// ---------------------------------------------------------------------------

// Oak. The tint multiplies the shared oak albedo; it stays close to neutral so the shared
// texture decides the colour of the wood.
const OAK_TINT = 0xd6ccc0;
const OAK_ROUGHNESS = 0.9;           // multiplied by the shared roughness map (mean about 0.5)
const OAK_BUMP_SCALE = 0.0012;       // meters of relief when only a bump map is available
const OAK_NORMAL_SCALE = 0.8;
const OAK_TONE_VARIATION = 0.22;     // world-space tone variation (waxing, handling, light damage)
const OAK_POLISH_VARIATION = 0.32;   // world-space roughness variation
const OAK_DUST = 0.55;               // dust cover on upward-facing surfaces, 0..1
const OAK_DUST_COLOR = [0.17, 0.155, 0.14]; // linear albedo of the dust
const OAK_PATINA_METERS = 2.4;       // size of one tile of the patina noise
const CARVING_BUMP_SCALE = 0.012;    // meters of relief of the carved friezes
// Pipes standing behind the facade are darkened by hand (see OAK_INTERIOR_SHADE).
const INTERIOR_PIPE_SHADE = 0.22;    // tint of the pipes furthest behind the facade
const INTERIOR_SHADE_DEPTH = 2.0;    // meters behind the facade at which that is reached

// Gilding of the pipe shades and beads (old leaf, toned; its colour is in the texture).
const GILT_TINT = 0xffffff;
const GILT_ROUGHNESS = 0.36;
const SHADE_BUMP_SCALE = 0.03;       // meters of relief shading on the pierced carving
const SHADE_SLAB = 0.3;              // rear fraction of the shell stack that keeps the full outline
const TRIM_ROUGHNESS = 0.42;         // beads, iron stays

// Pipe metal. Metalness is 1 throughout; the look comes from roughness and reflections.
const TIN_TINT = 0xf1f4f8;           // polished tin of the facade (faintly cool against the warm nave)
const TIN_ROUGHNESS = 0.15;          // times the roughness map (mean about 0.6) and the per-pipe factor
const TIN_ROUGHNESS_RANGE = [0.65, 1.7]; // per-pipe factor: freshly burnished to dulled
const METAL_LIGHT_SOFTENING = 0.42;  // roughness added for point and spot lights only (see patchSoftLights)
const PLAIN_METAL_TINT = 0xa4a8ae;   // lead-rich pipe metal inside the case
const PLAIN_METAL_ROUGHNESS = 0.85;
const BRASS_TINT = 0xf4d79c;         // polished brass of the reed resonators and horizontal trumpets
const BRASS_ROUGHNESS = 0.26;
const BRASS_ROUGHNESS_RANGE = [0.7, 1.5];
const PIPE_BUMP_SCALE = 0.00015;
const PIPE_NORMAL_SCALE = 0.3;
const PIPE_TEXTURE_METERS = 0.6;     // length of pipe covered by one texture tile
const PIPE_TINT_VARIATION = 0.1;     // per-pipe brightness spread

// Swell shutters.
const SHUTTER_COUNT = 12;
const SHUTTER_CLOSED_DEG = 9;        // closed blades overlap like louvres
const SHUTTER_OPEN_DEG = 78;
const SHUTTER_THICKNESS = 0.052;     // meters
// Swell blades are bare softwood, paler than the oak case. Multiplier on the oak albedo
// (about 0.17, 0.09, 0.04), giving seasoned pine near 0.33, 0.22, 0.12.
const SHUTTER_WOOD_TONE = [2.0, 2.3, 2.8];
const SHUTTER_RATE = 10;             // 1/s, how fast the blades follow the swell pedal

// Pipes at or above this radius get the high-detail mouth and ears.
const HI_DETAIL_RADIUS = 0.055;
const EARS_MIN_RADIUS = 0.05;

// Reflection probe of the lighting rig: it is captured this far above the loft and this
// far in front of the parapet (see _probePosition in cathedral-lighting.js).
const PROBE_ABOVE_LOFT = 3.6;
const PROBE_BEFORE_PARAPET = 7.5;

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);

export class Organ3D {
  /**
   * @param {THREE.Object3D|object} [sceneOrOptions] - Optional parent scene/group or options object
   * @param {object} [maybeOptions] - { cathedralParams, textures }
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
    this.cathedralParams = {
      length: 62,
      width: 18,
      vaultHeight: 24,
      loftY: 7.4,
      loftDepth: 5.4,
      ...(options.cathedralParams || {}),
    };

    this.group = new THREE.Group();
    this.group.name = 'CathedralGrandOrgue';
    this.root = this.group;

    // Emptied and refilled by rebuild().
    this._structureGroup = new THREE.Group();
    this._structureGroup.name = 'OrganBuffetAndPipes';
    this.group.add(this._structureGroup);

    // Owned resources
    this._sharedMaterials = [];
    this._ownedTextures = [];
    this._structureGeos = [];   // rebuilt with the structure
    this._instancedMeshes = []; // rebuilt with the structure
    this._unitGeos = [];        // unit pipe parts, kept for the lifetime of the organ

    // Room box and probe position for the parallax-corrected reflections; the vectors are
    // shared with the material uniforms and updated in place by rebuild().
    this._reflectionEnv = { min: V3(-9, 0, 0), max: V3(9, 24, 62), probe: V3(0, 11, 12.9) };

    // Swell box state
    this._swellTarget = 0.72;
    this._swellCurrent = 0.72;
    this._shutterMesh = null;
    this._shutterPivots = [];
    this._swellLinkageRod = null;
    this._swellRodBase = V3(0, 0, 0);

    this._pipes = [];

    this._initMaterials();
    this._initPipeGeometries();
    this.rebuild(this.cathedralParams);

    if (parent) {
      parent.add(this.group);
    }
  }

  _trackStructGeo(geo) {
    this._structureGeos.push(geo);
    return geo;
  }

  _trackMat(mat) {
    this._sharedMaterials.push(mat);
    return mat;
  }

  _trackTex(tex) {
    if (tex) this._ownedTextures.push(tex);
    return tex;
  }

  _resolveTextures() {
    const ext = this.textures || {};
    let oak = ext.oak || ext.oakWood || null;
    let metal = ext.pipeMetal || ext.metal || null;

    if (!oak && typeof document !== 'undefined') {
      oak = createOakWoodTextures();
      if (oak) for (const key of Object.keys(oak)) this._trackTex(oak[key]);
    }
    if (!metal && typeof document !== 'undefined') {
      metal = createPipeMetalTextures();
      if (metal) for (const key of Object.keys(metal)) this._trackTex(metal[key]);
    }
    return { oak, metal };
  }

  _initMaterials() {
    const { oak, metal } = this._resolveTextures();
    const carving = createCarvingTextures({ oakImage: oak?.map?.image || null });
    if (carving) for (const key of Object.keys(carving)) this._trackTex(carving[key]);
    const env = this._reflectionEnv;

    // Prefer a tangent-space normal map from the shared set; fall back to its bump map.
    const relief = (set, bumpScale, normalScale) => {
      if (set?.normalMap) return { normalMap: set.normalMap, normalScale: new THREE.Vector2(normalScale, normalScale) };
      if (set?.bumpMap) return { bumpMap: set.bumpMap, bumpScale };
      return {};
    };
    /** Oak finish shared by joinery, carving and wooden pipes: reflections, patina, dust. */
    const oakFinish = (material) => {
      patchBoxReflection(material, env);
      if (carving?.patina) {
        patchOakPatina(material, carving.patina, {
          tone: OAK_TONE_VARIATION,
          polish: OAK_POLISH_VARIATION,
          dust: OAK_DUST,
          dustColor: OAK_DUST_COLOR,
          metersPerTile: OAK_PATINA_METERS,
        });
      }
      return this._trackMat(material);
    };
    const metalFinish = (material, uv) => this._trackMat(patchSoftLights(patchBoxReflection(patchInstancedUv(material, uv), env), METAL_LIGHT_SOFTENING));

    const oakBase = {
      color: oak ? OAK_TINT : 0x3d2a1b,
      map: oak?.map || null,
      roughnessMap: oak?.roughnessMap || null,
      roughness: oak?.roughnessMap ? OAK_ROUGHNESS : 0.6,
      metalness: 0,
      vertexColors: true,
      ...relief(oak, OAK_BUMP_SCALE, OAK_NORMAL_SCALE),
    };
    const pipeBase = {
      map: metal?.map || null,
      roughnessMap: carving?.pipeRoughness || null,
      metalness: 1,
      vertexColors: true,
      ...relief(metal, PIPE_BUMP_SCALE, PIPE_NORMAL_SCALE),
    };
    const perMeterV = 1 / PIPE_TEXTURE_METERS;

    this.mats = {
      // Case joinery: tinted per part through vertex colours.
      oak: oakFinish(new THREE.MeshStandardMaterial(oakBase)),
      // Boards inside the case: diffuse only. The nave lights cast no shadows in here, and
      // a glossy board deep inside the case would otherwise catch their highlights.
      oakInterior: this._trackMat(new THREE.MeshLambertMaterial({
        color: oak ? OAK_TINT : 0x3d2a1b,
        map: oak?.map || null,
        vertexColors: true,
      })),
      // Carved friezes: the oak albedo shaded by the rinceau relief.
      carvedOak: oakFinish(new THREE.MeshStandardMaterial({
        color: oak ? OAK_TINT : 0x3d2a1b,
        map: carving?.reliefMap || null,
        bumpMap: carving?.reliefBump || null,
        bumpScale: CARVING_BUMP_SCALE,
        roughness: 0.52,
        metalness: 0,
        vertexColors: true,
      })),
      // Acanthus leaves on the urn bodies.
      leafOak: oakFinish(new THREE.MeshStandardMaterial({
        color: oak ? OAK_TINT : 0x3d2a1b,
        map: carving?.leafMap || null,
        bumpMap: carving?.leafBump || null,
        bumpScale: CARVING_BUMP_SCALE * 1.5,
        roughness: 0.52,
        metalness: 0,
        vertexColors: true,
      })),
      // Pierced gilded pipe shades: stacked shells cut by the height in the map's alpha.
      // alphaTest keeps the outline in the shadow pass, which does not run the patch.
      giltPierced: this._trackMat(patchShellRelief(patchSoftLights(patchBoxReflection(new THREE.MeshStandardMaterial({
        color: GILT_TINT,
        map: carving?.shadeMap || null,
        bumpMap: carving?.shadeBump || null,
        bumpScale: SHADE_BUMP_SCALE,
        alphaTest: 0.06,
        side: THREE.DoubleSide,
        roughness: GILT_ROUGHNESS,
        metalness: 1,
        vertexColors: true,
      }), env), METAL_LIGHT_SOFTENING * 0.5), { toneMin: SHADE_SHELL_TONE_MIN, slab: SHADE_SLAB, silhouette: 0.06 })),
      // Gilded beads, brass and wrought iron: one metal, coloured per vertex.
      trimMetal: this._trackMat(patchSoftLights(patchBoxReflection(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: TRIM_ROUGHNESS,
        metalness: 1,
        vertexColors: true,
      }), env), METAL_LIGHT_SOFTENING * 0.5)),
      pipeTin: metalFinish(new THREE.MeshStandardMaterial({
        ...pipeBase,
        color: TIN_TINT,
        roughness: TIN_ROUGHNESS,
      }), { perMeterV, roughRange: TIN_ROUGHNESS_RANGE }),
      pipePlain: metalFinish(new THREE.MeshStandardMaterial({
        ...pipeBase,
        color: PLAIN_METAL_TINT,
        roughness: PLAIN_METAL_ROUGHNESS,
      }), { perMeterV }),
      pipeBrass: metalFinish(new THREE.MeshStandardMaterial({
        ...pipeBase,
        color: BRASS_TINT,
        roughness: BRASS_ROUGHNESS,
      }), { perMeterV, roughRange: BRASS_ROUGHNESS_RANGE }),
      pipeWood: oakFinish(patchInstancedUv(new THREE.MeshStandardMaterial({
        ...oakBase,
      }), { scaleU: true })),
    };
  }

  /** Unit pipe parts shared by every rebuild (see organ-pipe-geometry.js). */
  _initPipeGeometries() {
    const keep = (geo) => {
      this._unitGeos.push(geo);
      return geo;
    };
    const flueTier = (segments, front, detail, seam) => ({
      foot: keep(PipeGeo.createFlueFootGeometry(segments)),
      mouth: keep(PipeGeo.createFlueMouthGeometry({ front, back: segments - front, detail })),
      body: keep(PipeGeo.createFlueBodyGeometry(segments, seam)),
      top: keep(PipeGeo.createFlueTopGeometry(segments)),
    });
    this._pipeGeos = {
      hi: flueTier(36, 14, 1, true),   // large facade pipes
      mid: flueTier(22, 8, 1, true),   // small facade pipes
      lo: flueTier(14, 4, 0, false),   // pipes inside the case
      ears: keep(PipeGeo.createFlueEarsGeometry()),
      reedBoot: keep(PipeGeo.createReedBootGeometry(16)),
      reedResonator: keep(PipeGeo.createReedResonatorGeometry(20)),
      trumpetCone: keep(PipeGeo.createTrumpetConeGeometry(24)),
      trumpetBell: keep(PipeGeo.createTrumpetBellGeometry(28)),
      trumpetSocket: keep(PipeGeo.createTrumpetSocketGeometry(16)),
      woodBody: keep(PipeGeo.createWoodBodyGeometry()),
      woodFoot: keep(PipeGeo.createWoodFootGeometry(12)),
      woodMouth: keep(PipeGeo.createWoodMouthGeometry()),
      woodStopper: keep(PipeGeo.createWoodStopperGeometry(10)),
    };
  }

  /**
   * Rebuilds the case, swell box and pipes for updated cathedralParams (width, vaultHeight,
   * loftY, loftDepth) and disposes what it replaces.
   */
  rebuild(cathedralParams) {
    if (cathedralParams) {
      this.cathedralParams = { ...this.cathedralParams, ...cathedralParams };
    }

    // Clear the previous structure
    while (this._structureGroup.children.length > 0) {
      this._structureGroup.remove(this._structureGroup.children[0]);
    }
    for (const im of this._instancedMeshes) im.dispose();
    this._instancedMeshes.length = 0;
    for (const g of this._structureGeos) g.dispose();
    this._structureGeos.length = 0;
    this._shutterMesh = null;
    this._shutterPivots.length = 0;
    this._swellLinkageRod = null;

    const p = this.cathedralParams;
    this._pipes = getPipePhysicalLayout(p);

    const facade = measureFacade(this._pipes, p);
    this._updateReflectionEnv(facade);

    const builders = buildCasework(facade);
    const swellGroup = this._buildSwellBox(facade, builders);

    const caseGroup = new THREE.Group();
    caseGroup.name = 'BuffetDOrgueCase';
    const add = (builder, material, name) => {
      if (builder.count === 0) return;
      const mesh = new THREE.Mesh(this._trackStructGeo(builder.build()), material);
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      caseGroup.add(mesh);
    };
    add(builders.oak, this.mats.oak, 'CaseJoinery');
    add(builders.inner, this.mats.oakInterior, 'CaseInterior');
    add(builders.carved, this.mats.carvedOak, 'CaseCarvedFriezes');
    add(builders.leaf, this.mats.leafOak, 'CaseCarvedLeaves');
    add(builders.shade, this.mats.giltPierced, 'CasePipeShades');
    add(builders.trim, this.mats.trimMetal, 'CaseMetalTrim');
    this._structureGroup.add(caseGroup, swellGroup);

    this._buildPipes([...this._pipes, ...facade.dummyPipes], facade);
    this._applySwellShutters(this._swellCurrent);
  }

  /** The nave as a box, and the lighting rig's probe position, for patchBoxReflection. */
  _updateReflectionEnv(f) {
    const { layout } = f;
    const env = this._reflectionEnv;
    env.min.set(-layout.halfW, 0, 0);
    env.max.set(layout.halfW, layout.H, layout.L);
    env.probe.set(0, layout.loftY + PROBE_ABOVE_LOFT, Math.min(layout.loftDepth + PROBE_BEFORE_PARAPET, layout.zApseStart - 2));
  }

  // ---------------------------------------------------------------------------
  // Swell box
  // ---------------------------------------------------------------------------

  /**
   * Swell box behind the central flat: a plain enclosure, a front frame, and twelve
   * horizontal louvre blades on pivots. Closed, the blades overlap at a slight angle;
   * setSwell turns them toward SHUTTER_OPEN_DEG. The fixed parts go into the casework
   * builders; the returned group holds the moving ones.
   */
  _buildSwellBox(f, builders) {
    const sw = f.swell;
    const { oak, inner } = builders;
    const INT = OAK_INTERIOR_SHADE;
    const wall = 0.07;

    // Enclosure (inside faces only where they can be seen through the shutters).
    inner.box(-sw.halfW, sw.halfW, sw.yFloor, sw.yRoof, sw.zBack - wall, sw.zBack, { faces: 'Z', color: INT });
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? sw.halfW - wall : -sw.halfW;
      inner.box(x0, x0 + wall, sw.yFloor, sw.yRoof, sw.zBack, sw.zFront - 0.16, { faces: 'xX', color: INT });
    }
    inner.box(-sw.halfW, sw.halfW, sw.yFloor, sw.yFloor + 0.09, sw.zBack, sw.zFront, { faces: 'yY', color: INT, grain: 'x' });
    inner.box(-sw.halfW, sw.halfW, sw.yRoof - 0.1, sw.yRoof, sw.zBack, sw.zFront, { faces: 'yYZ', color: INT, grain: 'x' });

    // Front frame around the shutters.
    const half = sw.shutterSpan * 0.5;
    const yB = sw.shutterY - sw.shutterH * 0.5;
    const yT = sw.shutterY + sw.shutterH * 0.5;
    const zf0 = sw.zFront - 0.16;
    const xFrame = f.xCheek + 0.02;
    for (const s of [-1, 1]) {
      const a = s * (half + 0.012);
      const b = s * xFrame;
      oak.box(Math.min(a, b), Math.max(a, b), sw.yFloor, sw.yRoof, zf0, sw.zFront, { faces: s > 0 ? 'xZ' : 'XZ', color: 0.85 });
    }
    oak.box(-half - 0.012, half + 0.012, yT + 0.012, sw.yRoof, zf0, sw.zFront, { faces: 'yZ', color: 0.85, grain: 'x' });
    // (The panelled front below the shutters belongs to the casework.)
    oak.box(-half - 0.012, half + 0.012, sw.yFloor, yB - 0.012, zf0, sw.zFront, { faces: 'Y', color: 0.5, grain: 'x' });
    // Stiles that carry the blade pivots.
    oak.box(-half, -half + 0.05, yB, yT, sw.shutterZ - 0.035, sw.shutterZ + 0.035, { faces: 'XZ', color: 0.7 });
    oak.box(half - 0.05, half, yB, yT, sw.shutterZ - 0.035, sw.shutterZ + 0.035, { faces: 'xZ', color: 0.7 });

    const swellGroup = new THREE.Group();
    swellGroup.name = 'SwellExpressionBox';

    // Shutter blade: a thick horizontal board with chamfered edges, 4 % taller than its
    // spacing so closed blades overlap. Section in (y, z); the blade runs along x.
    const step = sw.shutterH / SHUTTER_COUNT;
    const bh = step * 1.04;
    const t = SHUTTER_THICKNESS;
    const ch = 0.03;
    const section = [
      [-bh / 2 + ch, t / 2], [bh / 2 - ch, t / 2], [bh / 2, 0],
      [bh / 2 - ch, -t / 2], [-bh / 2 + ch, -t / 2], [-bh / 2, 0],
    ];
    const blade = new GeoBuilder();
    const xa = -half + 0.055;
    const xb = half - 0.055;
    blade.grid(section.map(([y, z]) => [V3(xb, y, z), V3(xa, y, z)]), { closeI: true, crease: 20, grain: 'j', color: SHUTTER_WOOD_TONE });
    for (const [x, dir] of [[xb, 1], [xa, -1]]) {
      const ring = section.map(([y, z]) => V3(x, y, z));
      ring.push(ring[0].clone());
      blade.fan(ring, V3(x, 0, 0), V3(dir, 0, 0), { color: SHUTTER_WOOD_TONE.map((c) => c * 0.92) });
    }
    const shutters = new THREE.InstancedMesh(this._trackStructGeo(blade.build()), this.mats.oak, SHUTTER_COUNT);
    shutters.name = 'SwellShutters';
    shutters.castShadow = true;
    shutters.receiveShadow = true;
    shutters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._instancedMeshes.push(shutters);
    this._shutterMesh = shutters;
    for (let i = 0; i < SHUTTER_COUNT; i++) {
      this._shutterPivots.push(V3(0, yB + (i + 0.5) * step, sw.shutterZ));
    }
    swellGroup.add(shutters);

    // Trace rod linking the blades; it rises and swings out as they turn.
    const rodGeo = this._trackStructGeo(new THREE.CylinderGeometry(0.009, 0.009, sw.shutterH * 0.98, 8));
    const rodColors = new Float32Array(rodGeo.attributes.position.count * 3);
    for (let i = 0; i < rodColors.length; i += 3) rodColors.set(IRON_COLOR, i);
    rodGeo.setAttribute('color', new THREE.BufferAttribute(rodColors, 3));
    const rod = new THREE.Mesh(rodGeo, this.mats.trimMetal);
    rod.name = 'SwellTraceRod';
    swellGroup.add(rod);
    this._swellLinkageRod = rod;
    this._swellRodBase.set(half - 0.22, sw.shutterY, sw.shutterZ);

    return swellGroup;
  }

  _applySwellShutters(val) {
    const closed = (SHUTTER_CLOSED_DEG * Math.PI) / 180;
    const open = (SHUTTER_OPEN_DEG * Math.PI) / 180;
    const angle = closed + (open - closed) * val;
    if (this._shutterMesh) {
      const m = new THREE.Matrix4();
      // Blades turn about their long axis, top edge back, so an open box is seen into
      // from the nave below.
      const q = new THREE.Quaternion().setFromAxisAngle(X_AXIS, -angle);
      const one = new THREE.Vector3(1, 1, 1);
      for (let i = 0; i < this._shutterPivots.length; i++) {
        m.compose(this._shutterPivots[i], q, one);
        this._shutterMesh.setMatrixAt(i, m);
      }
      this._shutterMesh.instanceMatrix.needsUpdate = true;
      this._shutterMesh.computeBoundingSphere();
    }
    if (this._swellLinkageRod) {
      // The rod is pinned to a crank on each blade, so it swings on a small arc.
      const base = this._swellRodBase;
      this._swellLinkageRod.position.set(base.x, base.y + Math.sin(angle) * 0.07, base.z + Math.cos(angle) * 0.07);
    }
  }

  // ---------------------------------------------------------------------------
  // Pipes
  // ---------------------------------------------------------------------------

  /**
   * Places every pipe as instances of the unit parts: the speaking pipes of the layout
   * and the facade's non-speaking ones. Each keeps the toe position, mouth height and
   * radius it was given; mouths face +Z. Tower pipes are drawn at their facade length
   * (f.lengthOf), horizontal trumpets along f.chamadeAxis.
   */
  _buildPipes(pipes, f) {
    const sets = { hi: [], mid: [], lo: [], wood: [], reed: [], chamade: [] };
    for (const pipe of pipes) {
      if (pipe.isHorizontal) sets.chamade.push(pipe);
      else if (pipe.material === 'wood') sets.wood.push(pipe);
      else if (pipe.material === 'brass') sets.reed.push(pipe);
      else if (!pipe.isFacade) sets.lo.push(pipe);
      else if (pipe.radius >= HI_DETAIL_RADIUS) sets.hi.push(pipe);
      else sets.mid.push(pipe);
    }

    const pipeGroup = new THREE.Group();
    pipeGroup.name = 'OrganPipes';
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    const instanced = (geo, mat, count, name) => {
      const im = new THREE.InstancedMesh(geo, mat, count);
      im.name = name;
      im.castShadow = true;
      im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.StaticDrawUsage);
      pipeGroup.add(im);
      this._instancedMeshes.push(im);
      return im;
    };
    const place = (im, i, x, y, z, sx, sy, sz) => {
      dummy.position.set(x, y, z);
      dummy.quaternion.identity();
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    };
    const placeAlong = (im, i, pos, quaternion, sx, sy, sz) => {
      dummy.position.copy(pos);
      dummy.quaternion.copy(quaternion);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    };
    // Pipes standing further behind the facade are darker (see OAK_INTERIOR_SHADE).
    const depthShade = (pipe) => {
      if (pipe.isFacade || pipe.isHorizontal) return 1;
      const t = Math.min(1, Math.max(0, (f.zPost - pipe.pos[2] - 0.25) / INTERIOR_SHADE_DEPTH));
      return 1 + (INTERIOR_PIPE_SHADE - 1) * t;
    };
    // Deterministic per-pipe tint: each pipe was cast, scraped and has tarnished on its
    // own. The pipe materials also hash this colour into a per-pipe roughness.
    const pipeTint = (pipe, spread = PIPE_TINT_VARIATION) => {
      const h = Math.sin(pipe.pos[0] * 127.1 + pipe.pos[2] * 311.7 + pipe.midi * 74.7) * 43758.5453;
      const r1 = h - Math.floor(h);
      const h2 = Math.sin(pipe.pos[0] * 269.5 + pipe.midi * 183.3) * 43758.5453;
      const r2 = h2 - Math.floor(h2);
      const v = (1 - spread * r1 * r1) * depthShade(pipe);
      // Tarnish pulls a pipe slightly toward yellow-grey.
      return tint.setRGB(v, v * (0.985 + 0.015 * r2), v * (0.94 + 0.07 * r2));
    };
    const finish = (...meshes) => {
      for (const im of meshes) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
    };

    // ---- Metal flue pipes ----
    const A = PipeGeo.FLUE_MOUTH_BELOW;
    const B = PipeGeo.FLUE_MOUTH_ABOVE;
    const T = PipeGeo.FLUE_TOP_SECTION;
    const buildFlues = (list, geos, mat, label) => {
      if (list.length === 0) return;
      const feet = instanced(geos.foot, mat, list.length, `${label}Feet`);
      const mouths = instanced(geos.mouth, mat, list.length, `${label}Mouths`);
      const bodies = instanced(geos.body, mat, list.length, `${label}Bodies`);
      const tops = instanced(geos.top, mat, list.length, `${label}Rims`);
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const [x, baseY, z] = p.pos;
        const r = p.radius;
        const mouthY = p.mouthPos[1];
        const topY = baseY + f.lengthOf(p);
        const neckY = mouthY - A * r;
        const footLen = Math.max(0.02, neckY - baseY);
        const bodyY = mouthY + B * r;
        const bodyLen = Math.max(0.01, topY - T * r - bodyY);

        place(feet, i, x, neckY - footLen, z, r, footLen, r);
        place(mouths, i, x, mouthY, z, r, r, r);
        place(bodies, i, x, bodyY, z, r, bodyLen, r);
        place(tops, i, x, topY, z, r, r, r);
        const c = pipeTint(p);
        feet.setColorAt(i, c);
        mouths.setColorAt(i, c);
        bodies.setColorAt(i, c);
        tops.setColorAt(i, c);
      }
      finish(feet, mouths, bodies, tops);
    };
    buildFlues(sets.hi, this._pipeGeos.hi, this.mats.pipeTin, 'FacadeLarge');
    buildFlues(sets.mid, this._pipeGeos.mid, this.mats.pipeTin, 'FacadeSmall');
    buildFlues(sets.lo, this._pipeGeos.lo, this.mats.pipePlain, 'Interior');

    const eared = [...sets.hi, ...sets.mid].filter((p) => p.radius >= EARS_MIN_RADIUS);
    if (eared.length > 0) {
      const ears = instanced(this._pipeGeos.ears, this.mats.pipeTin, eared.length, 'FacadeEars');
      for (let i = 0; i < eared.length; i++) {
        const p = eared[i];
        place(ears, i, p.pos[0], p.mouthPos[1], p.pos[2], p.radius, p.radius, p.radius);
        ears.setColorAt(i, pipeTint(p));
      }
      finish(ears);
    }

    // ---- Upright reeds (Bombarde, Hautbois) ----
    if (sets.reed.length > 0) {
      const list = sets.reed;
      const boots = instanced(this._pipeGeos.reedBoot, this.mats.pipePlain, list.length, 'ReedBoots');
      const horns = instanced(this._pipeGeos.reedResonator, this.mats.pipeBrass, list.length, 'ReedResonators');
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const [x, baseY, z] = p.pos;
        const bootH = Math.max(0.1, p.mouthPos[1] - baseY);
        const bootR = p.radius * 0.5 + 0.018;
        place(boots, i, x, baseY, z, bootR, bootH, bootR);
        place(horns, i, x, baseY + bootH - 0.01, z, p.radius, Math.max(0.1, p.length - bootH + 0.01), p.radius);
        boots.setColorAt(i, pipeTint(p));
        horns.setColorAt(i, pipeTint(p));
      }
      finish(boots, horns);
    }

    // ---- Horizontal trumpets (chamade) ----
    if (sets.chamade.length > 0) {
      const list = sets.chamade;
      const L = PipeGeo.TRUMPET_BELL_LENGTH;
      const cones = instanced(this._pipeGeos.trumpetCone, this.mats.pipeBrass, list.length, 'ChamadeResonators');
      const bells = instanced(this._pipeGeos.trumpetBell, this.mats.pipeBrass, list.length, 'ChamadeBells');
      const sockets = instanced(this._pipeGeos.trumpetSocket, this.mats.pipeBrass, list.length, 'ChamadeSockets');
      const basis = new THREE.Matrix4();
      const quat = new THREE.Quaternion();
      const root = new THREE.Vector3();
      const point = new THREE.Vector3();
      const side = new THREE.Vector3();
      const up = new THREE.Vector3();
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const r = p.radius;
        // Lay the unit +Y axis along the trumpet, with the seam (unit -Z) underneath.
        const axis = f.chamadeAxis(p);
        up.copy(Y_AXIS).addScaledVector(axis, -axis.y).normalize();
        side.crossVectors(axis, up);
        quat.setFromRotationMatrix(basis.makeBasis(side, axis, up));
        root.set(p.pos[0], p.pos[1], p.pos[2]);

        const coneLen = Math.max(0.05, p.length - L * r);
        placeAlong(cones, i, root, quat, r, coneLen, r);
        placeAlong(bells, i, point.copy(root).addScaledVector(axis, p.length), quat, r, r, r);
        // Ferrule where the resonator leaves the impost.
        const zOut = f.fasciaZ(p.pos[0]) - 0.012;
        const along = Math.max(0, (zOut - root.z) / axis.z);
        const frac = Math.min(1, (along + 0.05) / coneLen);
        const rOut = r * (PipeGeo.TRUMPET_ROOT_RADIUS + (PipeGeo.TRUMPET_NECK_RADIUS - PipeGeo.TRUMPET_ROOT_RADIUS) * frac);
        placeAlong(sockets, i, point.copy(root).addScaledVector(axis, along), quat, rOut, 0.05, rOut);
        const c = pipeTint(p, PIPE_TINT_VARIATION * 0.7);
        cones.setColorAt(i, c);
        bells.setColorAt(i, c);
        sockets.setColorAt(i, tint.setRGB(c.r * 0.7, c.g * 0.68, c.b * 0.62));
      }
      finish(cones, bells, sockets);
    }

    // ---- Stopped wooden pipes (Soubasse, Bourdon) ----
    if (sets.wood.length > 0) {
      const list = sets.wood;
      const feet = instanced(this._pipeGeos.woodFoot, this.mats.pipeWood, list.length, 'WoodFeet');
      const bodies = instanced(this._pipeGeos.woodBody, this.mats.pipeWood, list.length, 'WoodBodies');
      const mouths = instanced(this._pipeGeos.woodMouth, this.mats.pipeWood, list.length, 'WoodMouths');
      const stoppers = instanced(this._pipeGeos.woodStopper, this.mats.pipeWood, list.length, 'WoodStoppers');
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const [x, baseY, z] = p.pos;
        const w = p.radius * 1.84;
        const mouthY = p.mouthPos[1];
        const footH = Math.max(0.1, mouthY - baseY);
        const capH = Math.min(Math.max(PipeGeo.WOOD_CAP_HEIGHT * w * 1.05, w * 1.2), footH - 0.04);
        const bodyY = mouthY - capH;
        const topY = baseY + p.length;
        place(feet, i, x, baseY, z, w, Math.max(0.02, bodyY - baseY), w);
        place(bodies, i, x, bodyY, z, w, Math.max(0.05, topY - bodyY), w);
        place(mouths, i, x, mouthY, z, w, w, w);
        place(stoppers, i, x, topY, z, w, w, w);
        const c = pipeTint(p, 0.16);
        c.multiplyScalar(0.92);
        feet.setColorAt(i, c);
        bodies.setColorAt(i, c);
        mouths.setColorAt(i, c);
        stoppers.setColorAt(i, c);
      }
      finish(feet, bodies, mouths, stoppers);
    }

    this._structureGroup.add(pipeGroup);
  }

  // ---------------------------------------------------------------------------
  // Public control API
  // ---------------------------------------------------------------------------

  /**
   * Sets the target swell shutter opening (0 = closed, 1 = fully open).
   * @param {number} val
   */
  setSwell(val) {
    this._swellTarget = Math.max(0, Math.min(1, Number(val) || 0));
  }

  /**
   * Advances the swell shutters toward their target.
   * @param {number} dt - Delta time in seconds
   */
  update(dt = 0.016) {
    const diff = this._swellTarget - this._swellCurrent;
    if (Math.abs(diff) <= 0.0005) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this._swellCurrent += diff * (1 - Math.exp(-safeDt * SHUTTER_RATE));
    this._applySwellShutters(this._swellCurrent);
  }

  dispose() {
    for (const im of this._instancedMeshes) im.dispose();
    for (const g of this._structureGeos) g.dispose();
    for (const g of this._unitGeos) g.dispose();
    for (const m of this._sharedMaterials) m.dispose();
    for (const t of this._ownedTextures) t.dispose();
    this._instancedMeshes.length = 0;
    this._structureGeos.length = 0;
    this._unitGeos.length = 0;
    this._sharedMaterials.length = 0;
    this._ownedTextures.length = 0;
    this._shutterPivots.length = 0;
    this._shutterMesh = null;
    this._swellLinkageRod = null;
  }
}
