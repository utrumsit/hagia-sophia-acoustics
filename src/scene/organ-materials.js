/**
 * Shader extensions for the organ's materials.
 *
 * Each patch adds a small piece of GLSL to a built-in three.js material. Several patches
 * can be stacked on one material; they share one onBeforeCompile hook and one program
 * cache key.
 *
 *  - patchInstancedUv:    constant texture density on instanced pipe parts of any size, and
 *                         a per-pipe random value for roughness and texture offset.
 *  - patchBoxReflection:  parallax-corrects the environment reflection against the walls
 *                         of the nave, so each pipe mirrors the windows from where it stands
 *                         instead of every pipe showing the same streaks.
 *  - patchSoftLights:     gives the point lights an apparent size on polished metal.
 *  - patchOakPatina:      world-space tone and polish variation, and dust on upward faces.
 *  - patchShellRelief:    cuts stacked alpha-tested shells at rising height thresholds, which
 *                         turns a height map into pierced carving with real depth.
 */

import * as THREE from 'three';

const patchLists = new WeakMap();

/** Registers `patch(shader)` on a material; `key` must identify its GLSL variant. */
export function addShaderPatch(material, key, patch) {
  let list = patchLists.get(material);
  if (!list) {
    list = [];
    patchLists.set(material, list);
    material.onBeforeCompile = (shader) => {
      for (const entry of list) entry.patch(shader);
    };
    material.customProgramCacheKey = () => list.map((entry) => entry.key).join('|');
  }
  if (!list.some((entry) => entry.key === key)) list.push({ key, patch });
  return material;
}

/** Replaces `marker` and warns when a three.js update has renamed it. */
function inject(source, marker, replacement, label) {
  if (!source.includes(marker)) {
    console.warn(`organ-materials: shader marker not found for ${label}`);
    return source;
  }
  return source.split(marker).join(replacement);
}

const WORLD_VARYINGS = 'varying vec3 vOrganWp;\nvarying vec3 vOrganWn;';

/** World-space position and normal varyings (vOrganWp, vOrganWn), instancing included. */
function ensureWorldVaryings(material) {
  return addShaderPatch(material, 'world', (shader) => {
    shader.vertexShader = inject(shader.vertexShader, '#include <common>', `#include <common>\n${WORLD_VARYINGS}`, 'world varyings');
    shader.vertexShader = inject(shader.vertexShader, '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec3 organN = objectNormal;
      #ifdef USE_INSTANCING
        organN = mat3( instanceMatrix ) * organN;
      #endif
      vOrganWn = normalize( mat3( modelMatrix ) * organN );`, 'world normal');
    shader.vertexShader = inject(shader.vertexShader, '#include <project_vertex>', `#include <project_vertex>
      vec4 organP = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        organP = instanceMatrix * organP;
      #endif
      vOrganWp = ( modelMatrix * organP ).xyz;`, 'world position');
    shader.fragmentShader = inject(shader.fragmentShader, '#include <common>', `#include <common>\n${WORLD_VARYINGS}`, 'world varyings');
  });
}

/**
 * Rescales texture coordinates per instance from the instance matrix, so instanced pipe
 * parts of any size share one texture density. Geometry UVs are in unit sizes; V is
 * multiplied by the instance's Y scale and offset by the instance's position along its
 * own axis, and U is multiplied by its X scale when `scaleU` is set (wood, where U runs
 * across a face rather than once around the pipe).
 *
 * Every part of one pipe carries the same instance colour, so a hash of that colour is a
 * per-pipe random number. It shifts the texture along the pipe and, with `roughRange`
 * [min, max], scales the roughness, so no two pipes carry the same marks or polish.
 */
export function patchInstancedUv(material, { scaleU = false, perMeterU = 1, perMeterV = 1, roughRange = null } = {}) {
  const rough = roughRange ? `${roughRange[0].toFixed(3)}:${roughRange[1].toFixed(3)}` : 'none';
  return addShaderPatch(material, `instUv:${scaleU ? 1 : 0}:${perMeterU}:${perMeterV}:${rough}`, (shader) => {
    shader.uniforms.organUvK = { value: new THREE.Vector3(scaleU ? 1 : 0, perMeterU, perMeterV) };
    const chunk = THREE.ShaderChunk.uv_vertex.replace(/vec3\(\s*(\w+)\s*,\s*1\s*\)/g, 'vec3( $1 * organUvS + organUvO, 1 )');
    shader.vertexShader = inject(shader.vertexShader, '#include <common>', '#include <common>\nuniform vec3 organUvK;\nvarying float vOrganRand;', 'instanced uv');
    shader.vertexShader = inject(shader.vertexShader, '#include <uv_vertex>', `
      vOrganRand = 0.5;
      #ifdef USE_INSTANCING_COLOR
        vOrganRand = fract( sin( dot( instanceColor.rgb, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
      #endif
      #ifdef USE_INSTANCING
        float organLenY = length( instanceMatrix[ 1 ].xyz );
        vec2 organUvS = vec2(
          mix( 1.0, length( instanceMatrix[ 0 ].xyz ) * organUvK.y, organUvK.x ),
          organLenY * organUvK.z );
        // Offset V by the part's position along the pipe axis, so foot, mouth and body
        // of one pipe continue the same texture instead of each starting at zero.
        vec2 organUvO = vec2( 0.0, dot( instanceMatrix[ 3 ].xyz, instanceMatrix[ 1 ].xyz ) / organLenY * organUvK.z + vOrganRand * 7.31 );
      #else
        vec2 organUvS = vec2( 1.0 );
        vec2 organUvO = vec2( 0.0 );
      #endif
      ${chunk}`, 'instanced uv');
    shader.fragmentShader = inject(shader.fragmentShader, '#include <common>', '#include <common>\nvarying float vOrganRand;', 'instanced uv');
    if (roughRange) {
      shader.fragmentShader = inject(shader.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp( roughnessFactor * mix( ${roughRange[0].toFixed(3)}, ${roughRange[1].toFixed(3)}, vOrganRand ), 0.03, 1.0 );`, 'pipe roughness');
    }
  });
}

/**
 * Parallax-corrected environment reflections. `env` holds three Vector3 that are shared by
 * every patched material and updated in place: `min` / `max` (the room, as a box) and
 * `probe` (where the scene's reflection probe was captured).
 */
export function patchBoxReflection(material, env) {
  ensureWorldVaryings(material);
  return addShaderPatch(material, 'boxReflection', (shader) => {
    shader.uniforms.organEnvMin = { value: env.min };
    shader.uniforms.organEnvMax = { value: env.max };
    shader.uniforms.organEnvProbe = { value: env.probe };
    shader.fragmentShader = inject(shader.fragmentShader, '#include <common>', `#include <common>
      uniform vec3 organEnvMin;
      uniform vec3 organEnvMax;
      uniform vec3 organEnvProbe;
      // Where a reflected ray from 'pos' leaves the room, as a direction from the probe.
      vec3 organBoxProject( vec3 dir, vec3 pos ) {
        vec3 d = dir + ( 1.0 - step( 1e-4, abs( dir ) ) ) * 1e-4;
        vec3 tMax = ( organEnvMax - pos ) / d;
        vec3 tMin = ( organEnvMin - pos ) / d;
        vec3 tFar = max( tMax, tMin );
        float t = max( 0.0, min( min( tFar.x, tFar.y ), tFar.z ) );
        return normalize( pos + d * t - organEnvProbe );
      }`, 'box reflection');
    const marker = 'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );';
    const chunk = inject(THREE.ShaderChunk.envmap_physical_pars_fragment, marker, `${marker}\n\t\t\treflectVec = organBoxProject( reflectVec, vOrganWp );`, 'box reflection');
    shader.fragmentShader = inject(shader.fragmentShader, '#include <envmap_physical_pars_fragment>', chunk, 'box reflection');
  });
}

/**
 * Widens the highlights of the scene's point and spot lights by adding `softening` to the
 * roughness for direct lighting only (the environment reflection keeps the material's
 * own roughness). The fill lights stand in for light bounced off large surfaces; on
 * polished metal a point source would otherwise draw the same hard line on every pipe.
 */
export function patchSoftLights(material, softening) {
  return addShaderPatch(material, `softLights:${softening.toFixed(3)}`, (shader) => {
    shader.fragmentShader = inject(shader.fragmentShader, '#include <lights_fragment_begin>', `
      float organRoughness = material.roughness;
      material.roughness = min( 1.0, material.roughness + ${softening.toFixed(3)} );
      #include <lights_fragment_begin>
      material.roughness = organRoughness;`, 'soft lights');
  });
}

/**
 * Aged, waxed oak. A noise texture sampled in world space varies the tone and the polish
 * over hand- to arm-sized areas, and surfaces that face upward gather grey dust.
 *
 * @param {THREE.Texture} patina  RGB noise (see organ-carving-textures.js)
 * @param {object} k  { tone, polish, dust, dustColor: [r, g, b] linear, metersPerTile }
 */
export function patchOakPatina(material, patina, k) {
  ensureWorldVaryings(material);
  return addShaderPatch(material, 'oakPatina', (shader) => {
    shader.uniforms.organPatina = { value: patina };
    shader.uniforms.organOakK = { value: new THREE.Vector4(k.tone, k.polish, k.dust, 1 / k.metersPerTile) };
    shader.uniforms.organDustColor = { value: new THREE.Vector3(...k.dustColor) };
    shader.fragmentShader = inject(shader.fragmentShader, '#include <common>', `#include <common>
      uniform sampler2D organPatina;
      uniform vec4 organOakK;
      uniform vec3 organDustColor;`, 'oak patina');
    shader.fragmentShader = inject(shader.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
      vec3 organAxis = abs( vOrganWn );
      vec3 organQ = vOrganWp * organOakK.w;
      // Project along the dominant axis of the surface so the noise is not smeared.
      vec2 organPatUv = organAxis.z > max( organAxis.x, organAxis.y ) ? organQ.xy
        : ( organAxis.x > organAxis.y ? organQ.zy : organQ.xz );
      vec3 organPat = texture2D( organPatina, organPatUv ).rgb;
      vec3 organPatFine = texture2D( organPatina, organPatUv * 5.3 + 0.37 ).rgb;
      diffuseColor.rgb *= 1.0 + ( ( organPat.r - 0.5 ) * 1.4 + ( organPatFine.g - 0.5 ) * 0.6 ) * organOakK.x;
      float organDust = smoothstep( 0.45, 0.95, vOrganWn.y ) * organOakK.z * ( 0.55 + 0.9 * organPatFine.b );
      diffuseColor.rgb = mix( diffuseColor.rgb, organDustColor, clamp( organDust, 0.0, 1.0 ) );`, 'oak patina');
    shader.fragmentShader = inject(shader.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor *= 1.0 + ( ( organPat.g - 0.5 ) * 1.2 + ( organPatFine.r - 0.5 ) * 0.8 ) * organOakK.y;
      roughnessFactor = clamp( mix( roughnessFactor, 0.96, clamp( organDust, 0.0, 1.0 ) ), 0.08, 1.0 );`, 'oak patina');
  });
}

/**
 * Pierced relief from stacked shells. The geometry is a stack of identical sheets, each
 * with a vertex colour between `toneMin` (rearmost) and 1 (front). The map's alpha is the
 * carving height: the rear `slab` fraction of the stack keeps the full silhouette (the
 * flat back board of the carving) and the sheets in front of it are cut at rising
 * heights, so the relief narrows toward its crowns. The vertex colour also darkens the
 * rear sheets, which lie in the carving's own shadow.
 */
export function patchShellRelief(material, { toneMin = 0.4, slab = 0.3, silhouette = 0.06 } = {}) {
  return addShaderPatch(material, `shell:${toneMin}:${slab}:${silhouette}`, (shader) => {
    shader.fragmentShader = inject(shader.fragmentShader, '#include <alphatest_fragment>', `
      float organLayer = clamp( ( vColor.r - ${toneMin.toFixed(3)} ) / ${(1 - toneMin).toFixed(3)}, 0.0, 1.0 );
      float organCut = ${silhouette.toFixed(3)} + 0.88 * pow( max( 0.0, ( organLayer - ${slab.toFixed(3)} ) / ${(1 - slab).toFixed(3)} ), 1.2 );
      if ( diffuseColor.a < organCut ) discard;
      diffuseColor.a = 1.0;`, 'shell relief');
  });
}
