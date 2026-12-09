/**
 * Cathedral scene manager: owns the renderer, scene, camera and the architecture group, and
 * delegates lighting and post-processing to `cathedral-lighting.js`.
 *
 * The building itself is assembled by four modules:
 *   architecture-kit.js          geometry tools (arches, sweeps, lathes, batching, UVs)
 *   architecture-elements.js     piers, storeys, windows and rib vaults
 *   architecture-shell.js        the stone shell: nave, aisles, crossing, transepts, west
 *                                end with the organ loft, apse
 *   architecture-furnishings.js  floors, gallery balustrade, doors, sanctuary, pews,
 *                                chandeliers
 *
 * Contracts other modules rely on:
 *   - the organ loft deck is at Y = loftY for Z in [0, loftDepth]; its balustrade is open for
 *     |x| < 1.70 m, where the console tribune projects on a slab whose top is loftY - 0.02
 *   - everything on the South (+X) flank of the nave uses the `*CutawayMat` materials, which
 *     `setExplainerCutaway(enabled)` fades
 *   - candle flames are separate meshes listed in `_candleFlames` (animated in `update`)
 *
 * Shared right-handed Y-up coordinate system (meters):
 *   X: width  (-W/2 North/Left .. +W/2 South/Right, default ±9 m)
 *   Y: height (0 Marble Floor, 7.4 m Organ Loft Deck, 24 m Vault Apex)
 *   Z: length (0 West Wall, 5.4 m Loft Parapet, ~36–48 m Crossing, 62 m East Apse)
 */

import * as THREE from 'three';
import { createCathedralTextureLibrary } from './textures.js';
import { DEFAULT_CATHEDRAL_PARAMS, computeCathedralLayout } from './cathedral-layout.js';
import { createCathedralMaterials } from './cathedral-materials.js';
import { CathedralLightingRig, createCathedralRenderer } from './cathedral-lighting.js';
import { buildRoomFurnishings } from './room-furnishings.js';
import { GeoBatch, Instancer } from './architecture-kit.js';
import { buildShell } from './architecture-shell.js';
import { buildFloors, buildFurnishings } from './architecture-furnishings.js';

// ---------------------------------------------------------------------------
// CathedralSceneManager
// ---------------------------------------------------------------------------

export class CathedralSceneManager {
  constructor(canvas, initialParams = {}) {
    this.canvas = canvas;
    this.params = { ...DEFAULT_CATHEDRAL_PARAMS, ...initialParams };

    // 1. Renderer, scene & camera (default Nave hero view; main.js drives camera presets)
    this.renderer = createCathedralRenderer(canvas);
    this.scene = new THREE.Scene();

    const width = Math.max(1, canvas.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, canvas.clientHeight || window.innerHeight || 720);
    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.12, 240);
    this.camera.position.set(0, 1.75, 28);
    this.camera.lookAt(0, 10.2, 4);

    // 2. Procedural PBR texture library (shared with Organ3D & Console3D)
    this.textures = createCathedralTextureLibrary(this.renderer);

    // 3. Persistent scene groups
    this.architectureGroup = new THREE.Group();
    this.architectureGroup.name = 'CathedralArchitecture';
    this.organAnchorGroup = new THREE.Group();
    this.organAnchorGroup.name = 'OrganAnchorGroup';
    this.rayOverlayGroup = new THREE.Group();
    this.rayOverlayGroup.name = 'AcousticRayOverlay';
    this.rayOverlayGroup.visible = false;

    this.scene.add(this.architectureGroup);
    this.scene.add(this.organAnchorGroup);
    this.scene.add(this.rayOverlayGroup);

    // 4. Lighting rig: environment, lights, atmosphere & post-processing
    this.lighting = new CathedralLightingRig({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      textures: this.textures,
    });

    // Animation & Explainer Cutaway state
    this._time = 0;
    this._cutawayEnabled = false;
    this._cutawayMaterials = [];
    this._materials = null;
    this._candleFlames = [];
    this._rayLines = null;
    this.layout = null;
    // What the Acoustics panel has brought in (see room-furnishings.js)
    this._furnish = { ...(initialParams.furnish || {}) };
    this._roomFurnishings = null;

    // 5. Build the Gothic cathedral architecture, then light it
    this.rebuildArchitecture(this.params);
    this.resize();
  }

  _disposeGroup(group) {
    const disposedGeos = new Set();
    const disposedMats = new Set();

    group.traverse((obj) => {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
        disposedGeos.add(obj.geometry);
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        }
      }
    });

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  /**
   * Rebuilds the cathedral for the given parameters (same envelope as the acoustic model).
   * Static geometry is merged into one mesh per material and zone; repeated elements
   * (piers, colonnettes, crockets, pews) are instanced.
   */
  rebuildArchitecture(userParams = {}) {
    this.params = { ...this.params, ...userParams };
    const layout = computeCathedralLayout(this.params);
    this.layout = layout;

    this.organAnchorGroup.userData = {
      length: layout.L,
      width: layout.W,
      vaultHeight: layout.H,
      loftY: layout.loftY,
      loftDepth: layout.loftDepth,
    };

    // Dispose the previous architecture and its materials
    this._disposeGroup(this.architectureGroup);
    if (this._materials) this._materials.dispose();
    this._candleFlames = [];

    // Shared PBR materials (see cathedral-materials.js)
    this._materials = createCathedralMaterials(this.textures, layout);
    this._cutawayMaterials = this._materials.cutaway;
    const mats = this._materials.mats;

    // Batch key -> material. Keys are `<name>@<zone>`; the South nave flank uses the
    // `*Cut` names so the Acoustic Explainer can fade it out.
    const materialByName = {
      stone: mats.limestoneMat,
      stoneCut: mats.limestoneCutawayMat,
      trim: mats.limestoneTrimMat,
      trimCut: mats.limestoneTrimCutawayMat,
      web: mats.vaultWebMat,
      webCut: mats.vaultWebCutawayMat,
      shadow: mats.triforiumShadowMat,
      shadowCut: mats.triforiumShadowCutawayMat,
      marble: mats.sanctuaryMarbleMat,
      inlay: mats.floorInlayMat,
      oak: mats.oakMat,
      darkOak: mats.darkOakMat,
      gold: mats.gildedGoldMat,
      iron: mats.wroughtIronMat,
      velvet: mats.crimsonVelvetMat,
      wax: mats.candleWaxMat,
    };
    mats.stainedGlassMats.forEach((m, i) => { materialByName[`glass${i}`] = m; });
    mats.stainedGlassCutawayMats.forEach((m, i) => { materialByName[`glassCut${i}`] = m; });
    mats.roseWindowMats.forEach((m, i) => { materialByName[`rose${i}`] = m; });
    const materialOf = (name) => materialByName[name] || mats.limestoneMat;

    const archGroup = this.architectureGroup;
    const batch = new GeoBatch();
    const inst = new Instancer();
    const ctx = { layout, batch, inst, mats, group: archGroup, flames: this._candleFlames };

    buildFloors(ctx);
    buildShell(ctx);
    buildFurnishings(ctx);

    for (const key of batch.keys()) {
      const [name, zone] = key.split('@');
      const mesh = new THREE.Mesh(batch.geometry(key), materialOf(name));
      mesh.name = `arch:${name}:${zone}`;
      const lit = !name.startsWith('glass') && !name.startsWith('rose');
      mesh.castShadow = lit;
      mesh.receiveShadow = lit;
      archGroup.add(mesh);
    }
    for (const mesh of inst.build(materialOf)) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      archGroup.add(mesh);
    }

    // Carpet and tapestries belong to the old building's dimensions
    if (this._roomFurnishings) {
      this.scene.remove(this._roomFurnishings.group);
      this._roomFurnishings.dispose();
      this._roomFurnishings = null;
    }
    this._applyFurnishings();

    // Lighting, shadows & atmosphere (see cathedral-lighting.js)
    this.lighting.rebuild(layout);

    // Re-apply cutaway visual state if active during rebuild
    if (this._cutawayEnabled) {
      this._applyCutawayState(true);
    }
  }

  /**
   * Shows what the Acoustics panel has brought into the building: `furnish` is the same object
   * of flags the acoustic model is given. The shadows and the light probe are taken again,
   * since a red carpet or an empty nave changes both.
   */
  setFurnishings(furnish = {}) {
    this._furnish = { ...furnish };
    this._applyFurnishings();
    this.lighting.refreshStaticLighting();
  }

  _applyFurnishings() {
    const f = this._furnish;
    if ((f.carpet || f.tapestries) && !this._roomFurnishings && this.layout) {
      this._roomFurnishings = buildRoomFurnishings(this.layout);
      this.scene.add(this._roomFurnishings.group);
    }
    if (this._roomFurnishings) {
      this._roomFurnishings.carpet.visible = Boolean(f.carpet);
      this._roomFurnishings.tapestries.visible = Boolean(f.tapestries);
    }
    for (const obj of this.architectureGroup.children) {
      if (obj.name.startsWith('arch-inst:pew-')) obj.visible = !f.noPews;
    }
  }

  /**
   * Architectural Cutaway Mode for Interactive Acoustic Explainer:
   * Gently dims cathedral ambiance & god-rays and makes the South (+X) nave flank
   * semi-transparent architectural glass so 3D expanding acoustic wavefronts & Huygens
   * reflections bouncing throughout the 62 m cathedral pop with crystal clarity.
   */
  setExplainerCutaway(enabled) {
    this._cutawayEnabled = Boolean(enabled);
    this._applyCutawayState(this._cutawayEnabled);
  }

  _applyCutawayState(enabled) {
    for (const entry of this._cutawayMaterials) {
      const m = entry.mat;
      m.transparent = enabled;
      m.opacity = enabled ? entry.cutawayOpacity : entry.baseOpacity;
      m.depthWrite = !enabled;
      m.needsUpdate = true;
    }

    // Lights, sunbeams, fog & dust dim so the acoustic wavefronts take center stage
    this.lighting.setCutaway(enabled);
  }

  /**
   * Renders clean static 3D traced acoustic ray paths inside the cathedral when toggled on.
   * (Live expanding spherical wavefronts & causal explainer ripples are rendered by WavefrontVisualizer.)
   */
  setRaycastVisuals(visualRays, visible = true) {
    this._disposeGroup(this.rayOverlayGroup);
    this._rayLines = null;
    this.rayOverlayGroup.visible = Boolean(visible);

    if (!Array.isArray(visualRays) || visualRays.length === 0) return;

    const positions = [];
    const colors = [];

    const colDirect = new THREE.Color(0xffe184);
    const colOrder1 = new THREE.Color(0xf59d42);
    const colOrder2 = new THREE.Color(0x52c7f5);
    const colLate = new THREE.Color(0x8e72f0);
    const tmp = new THREE.Color();

    for (let r = 0; r < visualRays.length; r++) {
      const ray = visualRays[r];
      const pts = ray.points || (ray.hits ? ray.hits.map((h) => h.pos) : null);
      if (!pts || pts.length < 2) continue;

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (!a || !b) continue;

        positions.push(a[0], a[1], a[2], b[0], b[1], b[2]);

        if (ray.isDirect && i === 0) {
          tmp.copy(colDirect);
        } else if (i === 0) {
          tmp.copy(colOrder1);
        } else if (i === 1) {
          tmp.copy(colOrder2);
        } else {
          tmp.copy(colLate);
        }
        const fade = Math.max(0.22, 1.0 - i * 0.18) * (ray.hitListener ? 1.0 : 0.65);
        colors.push(tmp.r * fade, tmp.g * fade, tmp.b * fade);
        const fadeNext = Math.max(0.16, 1.0 - (i + 1) * 0.18) * (ray.hitListener ? 1.0 : 0.65);
        colors.push(tmp.r * fadeNext, tmp.g * fadeNext, tmp.b * fadeNext);
      }
    }

    if (positions.length === 0) return;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this._rayLines = new THREE.LineSegments(geo, mat);
    this._rayLines.renderOrder = 6;
    this.rayOverlayGroup.add(this._rayLines);
  }


  resize(width, height) {
    const w = Math.max(1, Math.floor(width || this.canvas.clientWidth || window.innerWidth || 1280));
    const h = Math.max(1, Math.floor(height || this.canvas.clientHeight || window.innerHeight || 720));

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.lighting.setSize(w, h);
  }

  update(dt = 0.016) {
    const clampedDt = Math.min(0.05, Math.max(0.0, dt));
    this._time += clampedDt;
    const t = this._time;

    // Organic candle flame dance on High Altar & Nave Chandeliers
    for (let i = 0; i < this._candleFlames.length; i++) {
      const f = this._candleFlames[i];
      const p = f.userData.phase || 0;
      const sway = Math.sin(t * 7.2 + p) * 0.08 + Math.sin(t * 13.5 + p * 1.7) * 0.05;
      const stretch = 1.0 + Math.sin(t * 9.8 + p * 2.3) * 0.14;
      f.scale.set(1.0 - sway * 0.3, stretch, 1.0 + sway * 0.3);
      f.position.y = f.userData.baseY + (stretch - 1.0) * 0.035;
    }

    // Lights, sunbeams, dust & organ-loft glow
    this.lighting.update(clampedDt);
  }

  render() {
    this.lighting.render();
  }

  dispose() {
    this._disposeGroup(this.architectureGroup);
    this._disposeGroup(this.rayOverlayGroup);
    if (this._materials) this._materials.dispose();
    this.lighting.dispose();

    const disposeTexSet = (set) => {
      if (!set) return;
      if (set.map) set.map.dispose();
      if (set.bumpMap) set.bumpMap.dispose();
      if (set.roughnessMap) set.roughnessMap.dispose();
    };
    if (this.textures && typeof this.textures.dispose === 'function') {
      // The texture library knows every set it created.
      this.textures.dispose();
    } else if (this.textures) {
      disposeTexSet(this.textures.limestone);
      disposeTexSet(this.textures.marble);
      disposeTexSet(this.textures.oak);
      disposeTexSet(this.textures.pipeMetal);
      for (const t of this.textures.stainedGlass || []) t.dispose();
      for (const t of this.textures.roseWindows || []) t.dispose();
      if (this.textures.envMap && this.textures.envMap.userData && this.textures.envMap.userData._renderTarget) {
        this.textures.envMap.userData._renderTarget.dispose();
      }
    }
    this.renderer.dispose();
  }
}
