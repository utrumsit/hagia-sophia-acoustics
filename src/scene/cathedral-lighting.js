/**
 * Cathedral lighting rig: everything that decides how the scene is lit and imaged.
 *
 *   - WebGL renderer configuration (tone mapping, exposure, shadow maps)
 *   - Scene background, haze and image-based environment lighting (captured probe)
 *   - The light rig: one shadowed sun that enters through the glazing, a dim sky fill and a
 *     handful of warm practicals
 *   - Static bakes done once per rebuild: sun shadow map, stained-glass "cookie" for the sun,
 *     top-down sky-visibility map, reflection probe
 *   - Atmosphere: ray-marched sun shafts and dust motes that are only visible inside them
 *   - Post-processing (HDR multisampled scene target, ambient occlusion, haze, bloom,
 *     tone mapping and grade) and the final render call
 *
 * `cathedral-scene.js` builds the architecture and calls into this rig; nothing here
 * creates architectural geometry.
 *
 * How light gets into the building: the sun is a far-away SpotLight (decay 0, so effectively
 * parallel) with a shadow map and a light cookie. The cookie is rendered from the sun's point
 * of view: glazing (any material with an `emissiveMap`) is drawn in its own colours and every
 * other shadow caster is drawn black. Sunlight therefore only exists where it has passed
 * through glass, takes the colour of that glass, and is blocked by anything in front of or
 * behind the window. The same shadow map and cookie drive the volumetric shafts and the dust.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOShader, generateMagicSquareNoise } from 'three/addons/shaders/GTAOShader.js';

// ---------------------------------------------------------------------------
// Tuning constants. Light intensities are in three.js physical units, radiance is scene-linear:
// a white diffuse surface under irradiance E has radiance E / PI, and with ACES the product
// radiance * EXPOSURE ~1.6 sits just below display white.
// ---------------------------------------------------------------------------

// --- Imaging -----------------------------------------------------------------
const MAX_PIXEL_RATIO = 1.5;
// Adaptive resolution: when the average frame time over a window stays above the slow mark,
// the render resolution steps down (never below MIN_PIXEL_RATIO). It does not step back up,
// and it stops adapting if a step brings no gain (frame rate capped by something else).
const MIN_PIXEL_RATIO = 1.0;                 // not below one device pixel per CSS pixel, except in a large window (below)
// The cost of a frame is its pixels (measured on an Apple M4: about 5 ms plus 5 ms per million),
// so a large window is held to a number of pixels, not to a ratio. It starts at no more than
// MAX_RENDER_MEGAPIXELS and may step down to MIN_RENDER_MEGAPIXELS, which in a 2560 x 1440
// window is two thirds of a pixel per CSS pixel: softer, and twice the frame rate. Windows of
// up to about 1.6 million CSS pixels (a laptop screen, a phone) are not affected.
const MAX_RENDER_MEGAPIXELS = 3.2;
const MIN_RENDER_MEGAPIXELS = 1.6;
const LOWEST_PIXEL_RATIO = 0.6;              // whatever the window
const ADAPTIVE_WINDOW_FRAMES = 90;
const ADAPTIVE_SLOW_MS = 19.5;               // ~51 fps
const ADAPTIVE_STEP = 0.85;                  // resolution multiplier per step
const ADAPTIVE_MIN_GAIN = 0.06;              // a step must cut frame time by at least this fraction
const MSAA_SAMPLES = 4;                      // multisampling of the HDR scene target
const TONE_MAPPING = THREE.ACESFilmicToneMapping;
const EXPOSURE = 0.8;                        // a 1.5 cd lamp 0.5 m from white keys lands at ~0.75 of display white
const BACKGROUND_COLOR = 0x040405;           // only seen through gaps in the architecture
const HDR_CLAMP = 48.0;                      // radiance ceiling before bloom (tames fireflies)

// --- Sun (enters only through glazing) ---------------------------------------
const SUN_COLOR = 0xfff0dc;
const SUN_INTENSITY = 32.0;                  // irradiance of unfiltered sunlight
const SUN_ELEVATION_DEG = 36;                // above the horizon
const SUN_AZIMUTH_DEG = 22;                  // rotation from due South (+X) towards West (-Z)
const SUN_DISTANCE = 900;                    // metres; large so the rays are near-parallel
const SUN_SHADOW_MAP_SIZE = 4096;
const SUN_SHADOW_BIAS = -0.0003;
const SUN_SHADOW_NORMAL_BIAS = 0.03;
const SUN_COOKIE_SIZE = 4096;                // about 2 cm per texel; the penumbra blur is applied when the cookie is sampled
// The sun is a disc, not a point: light through an opening spreads by its angular diameter,
// so shadows and the projected glass blur in proportion to the distance from whatever shaped
// the beam (about 9 mm per metre). See installSunPenumbraShaders().
const SUN_ANGULAR_DIAMETER = 0.0093;         // radians (0.53 degrees)
const SUN_PENUMBRA_MAX_TEXELS = 14;          // cap on the shadow-map search and filter radius
const SUN_PENUMBRA_TAPS = 16;                // samples per blocker search and per penumbra filter
const SUN_COOKIE_TAPS = 12;                  // samples of the cookie across the sun's disc
const SUN_COOKIE_DILATE_TEXELS = 12;         // glass colour is extended this far into the surrounding stone
const SUN_COOKIE_ANISOTROPY = 8;             // keeps the projection sharp on surfaces the sun grazes
const SUN_GLASS_TRANSMISSION = 0.55;         // fraction of sunlight a clear pane lets through
const SUN_GLASS_SATURATION = 1.6;            // exponent on glass colour (>1 deepens the tint)
const SUN_COOKIE_SOFT_SIZE = 256;            // blurred copy of the cookie that tints shafts and dust

// --- Diffuse daylight from the window walls ----------------------------------
// A sideways hemisphere light: surfaces facing South receive the warm value, surfaces facing
// North the cool one, with a cosine blend between. It models the piers and gives the two sides
// of the nave different colour temperatures at the cost of one dot product per fragment.
// Values are irradiance on a surface that faces the wall squarely.
const WINDOW_FILL_SOUTH_COLOR = 0xfff0de;    // sunlit side
const WINDOW_FILL_SOUTH_INTENSITY = 0.6;
const WINDOW_FILL_NORTH_COLOR = 0xcfdcff;    // sky side
const WINDOW_FILL_NORTH_INTENSITY = 0.32;
const WINDOW_FILL_ELEVATION_DEG = 18;        // the light arrives from slightly above horizontal

// --- Sky / ambient -----------------------------------------------------------
const SKY_COLOR = 0x9fb4d8;                  // hemisphere: cool light from the upper windows
const GROUND_BOUNCE_COLOR = 0x6e5a48;        // hemisphere: warm bounce off floor and woodwork
const HEMISPHERE_INTENSITY = 0.12;
const ENV_INTENSITY = 0.75;                   // captured probe (diffuse and specular IBL)
const ENV_FALLBACK_INTENSITY = 0.3;          // painted environment map, used until a probe exists
const PROBE_RESOLUTION = 256;                // cube face size of the captured probe
const PROBE_CAPTURE_FRAMES = [3, 14, 40];    // frames after a rebuild; each capture adds a bounce

// --- Practical lights --------------------------------------------------------
const LOFT_LIGHT_COLOR = 0xffd3a0;           // warm key on the organ facade
const LOFT_LIGHT_INTENSITY = 340;            // candela (spot, ~15 m from the facade)
const ALTAR_LIGHT_COLOR = 0xffb872;
const ALTAR_LIGHT_INTENSITY = 11;
const NAVE_CANDLE_COLOR = 0xffb066;
const NAVE_CANDLE_INTENSITY = 11;            // each of two pooled chandelier lights

// --- Ambient occlusion -------------------------------------------------------
const AO_RESOLUTION_SCALE = 0.5;             // AO and shafts are computed at half resolution
const AO_RADIUS = 1.1;                       // metres
const AO_SAMPLES = 16;
const AO_DISTANCE_EXPONENT = 1.6;
const AO_THICKNESS = 1.4;
const AO_POWER = 1.9;
const AO_INTENSITY = 0.92;
const AO_LUMA_FADE = [0.7, 2.2];             // AO fades out between these radiances (direct light, emitters)

// --- Sky visibility ("zenith") occlusion -------------------------------------
// Ambient light is reduced where the space above is roofed in below the main vault
// (side aisles, under the organ loft, inside the organ case).
const ZENITH_MAP_TEXELS_PER_METER = 12;
const ZENITH_BLUR_METERS = 0.9;
const ZENITH_OCCLUDED_LEVEL = 0.4;          // ambient multiplier in fully roofed-in areas
const ZENITH_NORMAL_OFFSET = 0.9;            // metres; sample away from the surface
const AMBIENT_FLOOR_LEVEL = 0.62;            // ambient multiplier at floor level, rising to 1 at the vault springing

// --- Haze --------------------------------------------------------------------
const HAZE_COLOR = 0x2b2f38;                // radiance the haze converges to with distance
const HAZE_DENSITY = 0.0022;                 // extinction per metre at floor level
const HAZE_DENSITY_PER_METER_HEIGHT = 0.00022; // extra extinction per metre of height
const HAZE_CUTAWAY_SCALE = 0.45;

// --- Sun shafts --------------------------------------------------------------
const SHAFT_STEPS = 28;
const SHAFT_DENSITY = 0.009;                // in-scatter per metre (phase normalisation folded in)
const SHAFT_ANISOTROPY = 0.55;               // Henyey-Greenstein g: brighter looking towards the sun
const SHAFT_SATURATION = 0.5;                // 0 = white shafts, 1 = full glass colour
const SHAFT_MAX_DISTANCE = 80;
const SHAFT_CUTAWAY_SCALE = 0.2;

// --- Dust motes --------------------------------------------------------------
const DUST_COUNT = 9000;
const DUST_SIZE_METERS = 0.012;
const DUST_BRIGHTNESS = 0.07;                // fraction of the local sun colour
const DUST_CUTAWAY_SCALE = 0.3;

// --- Bloom -------------------------------------------------------------------
const BLOOM_STRENGTH = 0.42;
const BLOOM_RADIUS = 0.55;
const BLOOM_THRESHOLD = 1.35;               // scene-linear radiance
const BLOOM_KNEE = 1.6;                      // width of the soft threshold
// UnrealBloomPass ships blur kernels whose sigma equals their radius, which is close to a box
// filter: a point-like HDR source (a distant candle flame) then blooms into a visible square.
// The kernels are replaced by Gaussians with sigma = radius / this divisor.
const BLOOM_KERNEL_SIGMA_DIVISOR = 3.0;
const BLOOM_THRESHOLD_CUTAWAY = 0.7;         // lets the explainer's wavefronts glow

// --- Grade -------------------------------------------------------------------
const VIGNETTE_STRENGTH = 0.22;
const GRAIN_STRENGTH = 0.014;
const GRADE_SHADOW_TINT = [0.965, 0.985, 1.045];   // slightly cool shadows
const GRADE_HIGHLIGHT_TINT = [1.03, 1.0, 0.95];    // slightly warm highlights
const GRADE_SATURATION = 1.04;

// Edge smoothing (after bloom, before the grade)
const EDGE_DEPTH_BREAK = 0.002;              // a pixel is on an edge when depth bends by this fraction of its distance
const EDGE_CONTRAST_MIN = 0.02;              // ...and the brightness around it differs by at least this much (0 to 1, roughly as displayed)
const EDGE_CONTRAST_RELATIVE = 0.08;         // ...and by this fraction of the brightest neighbour
const EDGE_SUBPIXEL = 0.35;                  // softening of lone pixels and hairlines (0 off, 1 full)
const EDGE_SEARCH_STEPS = 12;                // how far a step is followed: 4 single pixels, then strides of 2 and 4

// --- Acoustic Explainer cutaway ---------------------------------------------
const CUTAWAY_LIGHT_SCALE = 0.58;

// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------

const FULLSCREEN_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Vertex stage shared by the bake materials (supports InstancedMesh).
const BAKE_VERTEX_SHADER = /* glsl */ `
  uniform mat3 uUvTransform;
  varying vec2 vUv;
  varying float vWorldY;
  void main() {
    vUv = (uUvTransform * vec3(uv, 1.0)).xy;
    vec4 localPos = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      localPos = instanceMatrix * localPos;
    #endif
    vec4 worldPos = modelMatrix * localPos;
    vWorldY = worldPos.y;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

// Sun cookie: glazing drawn in its transmitted colour.
const COOKIE_GLASS_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uColorMap;
  uniform sampler2D uAlphaMap;
  uniform float uAlphaTest;
  uniform vec3 uTint;
  uniform float uSaturation;
  uniform float uGain;
  varying vec2 vUv;
  void main() {
    if (texture2D(uAlphaMap, vUv).a < uAlphaTest) discard;
    // Glass textures are painted dark and shown through emissiveIntensity; apply the same gain
    // here so a pane that looks bright from inside also transmits sunlight.
    vec3 glass = pow(clamp(texture2D(uColorMap, vUv).rgb * uGain, 0.0, 1.0), vec3(uSaturation));
    // Alpha carries the depth of the glass from the sun, which the lighting shader needs to
    // work out how far the light has travelled since the window (always > 0 for glass).
    gl_FragColor = vec4(glass * uTint, max(gl_FragCoord.z, 1.0 / 255.0));
  }
`;

// Sun cookie: an opaque surface in front of the glass. Alpha 0 marks "not glass".
const COOKIE_BLOCKER_FRAGMENT_SHADER = /* glsl */ `
  void main() {
    gl_FragColor = vec4(0.0);
  }
`;

// Sun cookie: extends glass colour and depth a few texels into the stone around each opening
// (one axis per pass). The outline of the opening is drawn by the shadow map; without this the
// blurred cookie would darken the same edge a second time.
const COOKIE_DILATE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uDirection;
  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    vec4 center = texelFetch(tInput, p, 0);
    if (center.a > 0.0) {
      gl_FragColor = center;
      return;
    }
    ivec2 maxCoord = textureSize(tInput, 0) - 1;
    ivec2 dir = ivec2(uDirection);
    vec4 sum = vec4(0.0);
    float weight = 0.0;
    for (int i = 1; i <= DILATE_RADIUS; i++) {
      float w = 1.0 - float(i - 1) / float(DILATE_RADIUS);
      w *= w;
      vec4 a = texelFetch(tInput, clamp(p + dir * i, ivec2(0), maxCoord), 0);
      vec4 b = texelFetch(tInput, clamp(p - dir * i, ivec2(0), maxCoord), 0);
      if (a.a > 0.0) { sum += a * w; weight += w; }
      if (b.a > 0.0) { sum += b * w; weight += w; }
    }
    gl_FragColor = weight > 0.0 ? sum / weight : vec4(0.0);
  }
`;

// Zenith map: normalised depth below the clip plane and its square (variance shadow map moments).
const ZENITH_FRAGMENT_SHADER = /* glsl */ `
  uniform float uPlaneY;
  varying float vWorldY;
  void main() {
    float d = clamp((uPlaneY - vWorldY) / uPlaneY, 0.0, 1.0);
    gl_FragColor = vec4(d, d * d, 0.0, 1.0);
  }
`;

const GAUSSIAN_BLUR_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec4 sum = texture2D(tInput, vUv) * 0.2270270270;
    sum += (texture2D(tInput, vUv + uStep * 1.3846153846) + texture2D(tInput, vUv - uStep * 1.3846153846)) * 0.3162162162;
    sum += (texture2D(tInput, vUv + uStep * 3.2307692308) + texture2D(tInput, vUv - uStep * 3.2307692308)) * 0.0702702703;
    gl_FragColor = sum;
  }
`;

// Depth-aware separable blur for the half-resolution AO and shaft buffers. The view depth of
// each texel is stored in the channel named by DEPTH_CHANNEL and is passed through unblurred.
const BILATERAL_BLUR_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tInput;
  uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec4 center = texture2D(tInput, vUv);
    float z = center.DEPTH_CHANNEL;
    float tolerance = 0.04 * z + 0.03;
    vec4 sum = center * 0.30;
    float weightSum = 0.30;
    vec4 plainSum = vec4(0.0);
    for (int i = 1; i <= 3; i++) {
      float g = i == 1 ? 0.22 : (i == 2 ? 0.10 : 0.03);
      for (int s = -1; s <= 1; s += 2) {
        vec4 tap = texture2D(tInput, vUv + uStep * float(i * s));
        float w = g * max(0.0, 1.0 - abs(tap.DEPTH_CHANNEL - z) / tolerance);
        sum += tap * w;
        weightSum += w;
        plainSum += tap * g;
      }
    }
    // A texel whose depth matches none of its neighbours is a silhouette or a sliver of surface
    // seen edge-on. Nothing can be worked out from the depth around it, so its own value is
    // unreliable (ambient occlusion comes out black there, which showed as a dotted line along
    // every arch). Such a texel takes the plain average of its neighbours instead.
    float support = (weightSum - 0.30) / 0.70;
    vec4 result = mix(plainSum / 0.70, sum / weightSum, smoothstep(0.0, 0.25, support));
    result.DEPTH_CHANNEL = z;
    gl_FragColor = result;
  }
`;

// Ray-marched single scattering of sunlight: marches from the camera to the visible surface and
// accumulates sun that reaches each step (sun shadow map) tinted by the glass it passed (cookie).
const SHAFT_FRAGMENT_SHADER = /* glsl */ `
  #include <packing>
  uniform highp sampler2D tDepth;
  uniform sampler2D uSunShadowMap;
  uniform sampler2D uSunCookie;
  uniform mat4 uSunMatrix;
  uniform vec3 uSunTravel;
  uniform vec3 uSunColor;
  uniform mat4 uProjInv;
  uniform mat4 uCamWorld;
  uniform float uDensity;
  uniform float uMaxDistance;
  uniform float uAnisotropy;
  uniform float uSaturation;
  uniform float uTime;
  varying vec2 vUv;

  float interleavedGradientNoise(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    float depth = texture2D(tDepth, vUv).x;
    vec4 viewPos = uProjInv * vec4(vec3(vUv, depth) * 2.0 - 1.0, 1.0);
    viewPos /= viewPos.w;
    vec3 rayOrigin = uCamWorld[3].xyz;
    vec3 rayDir = (uCamWorld * vec4(viewPos.xyz, 1.0)).xyz - rayOrigin;
    float rayLength = length(rayDir);
    rayDir /= max(rayLength, 1e-4);

    float stepLength = min(rayLength, uMaxDistance) / float(SHAFT_STEPS);
    float t = stepLength * interleavedGradientNoise(gl_FragCoord.xy);
    vec3 lit = vec3(0.0);
    for (int i = 0; i < SHAFT_STEPS; i++) {
      vec3 p = rayOrigin + rayDir * t;
      vec4 sunClip = uSunMatrix * vec4(p, 1.0);
      vec3 sunCoord = sunClip.xyz / sunClip.w;
      if (sunClip.w > 0.0 && all(greaterThan(sunCoord, vec3(0.0))) && all(lessThan(sunCoord, vec3(1.0)))) {
        float occluder = unpackRGBAToDepth(textureLod(uSunShadowMap, sunCoord.xy, 0.0));
        if (sunCoord.z <= occluder) {
          // Slow, large-scale unevenness of the airborne dust
          float air = 0.8 + 0.2 * sin(p.x * 0.9 + uTime * 0.05) * sin(p.y * 0.7 - uTime * 0.04 + p.z * 0.6);
          lit += textureLod(uSunCookie, sunCoord.xy, 0.0).rgb * air;
        }
      }
      t += stepLength;
    }

    // Henyey-Greenstein lobe (normalised so isotropic scattering = 1) blended with isotropic
    float cosTheta = dot(uSunTravel, -rayDir);
    float g = uAnisotropy;
    float lobe = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosTheta, 1.5);
    float phase = mix(1.0, lobe, 0.65);

    lit = mix(vec3(dot(lit, vec3(0.2126, 0.7152, 0.0722))), lit, uSaturation);
    gl_FragColor = vec4(lit * stepLength * uDensity * phase * uSunColor, -viewPos.z);
  }
`;

// Combines the HDR scene with ambient occlusion, sky-visibility occlusion, haze and sun shafts.
const COMPOSITE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tScene;
  uniform highp sampler2D tDepth;
  uniform sampler2D tAO;       // r: visibility, g: view depth (m), ba: view-space normal xy
  uniform sampler2D tShafts;   // rgb: in-scattered sunlight, a: view depth (m)
  uniform sampler2D tZenith;   // rg: blurred depth moments of the top-down sky-visibility map
  uniform vec2 uHalfSize;
  uniform mat4 uProjInv;
  uniform mat4 uCamWorld;
  uniform mat4 uZenithMatrix;
  uniform float uZenithPlaneY;
  uniform float uZenithOccludedLevel;
  uniform float uAmbientFloorLevel;
  uniform float uZenithNormalOffset;
  uniform float uAoIntensity;
  uniform vec2 uAoLumaFade;
  uniform vec3 uHazeColor;
  uniform vec2 uHazeDensity;
  uniform float uShaftGain;
  uniform float uHdrClamp;
  uniform int uDebugView;      // 0 off; 1 AO, 2 sky visibility, 3 shafts, 4 world normal (set from the console)
  varying vec2 vUv;

  // Distance in front of the camera (metres) of the surface at a pixel of the depth buffer
  float viewDepthAt(ivec2 pixel) {
    vec4 v = uProjInv * vec4(0.0, 0.0, texelFetch(tDepth, pixel, 0).x * 2.0 - 1.0, 1.0);
    return -v.z / v.w;
  }

  void main() {
    vec3 color = min(texture2D(tScene, vUv).rgb, vec3(uHdrClamp));
    float depth = texture2D(tDepth, vUv).x;
    vec4 viewPos = uProjInv * vec4(vec3(vUv, depth) * 2.0 - 1.0, 1.0);
    viewPos /= viewPos.w;
    float viewZ = -viewPos.z;

    // Joint bilateral upsample of the half-resolution buffers. Each half-resolution texel is
    // judged against the depth this pixel's own surface would have at that texel: the surface
    // is taken to be flat, with the slope measured from the neighbouring pixels (on each axis,
    // the neighbour closer in depth, so that a silhouette next door is not mistaken for slope).
    // Comparing plain depths instead goes wrong on surfaces seen at a slant, where the nearest
    // texel wins outright and its blocks show as a sawtooth along every column.
    ivec2 fullSize = textureSize(tDepth, 0);
    ivec2 q = min(ivec2(vUv * vec2(fullSize)), fullSize - 1);
    float zLeft = viewDepthAt(max(q - ivec2(1, 0), ivec2(0)));
    float zRight = viewDepthAt(min(q + ivec2(1, 0), fullSize - 1));
    float zBelow = viewDepthAt(max(q - ivec2(0, 1), ivec2(0)));
    float zAbove = viewDepthAt(min(q + ivec2(0, 1), fullSize - 1));
    vec2 before = vec2(viewZ - zLeft, viewZ - zBelow);
    vec2 after = vec2(zRight - viewZ, zAbove - viewZ);
    vec2 slope = mix(before, after, vec2(lessThan(abs(after), abs(before))));
    float tolerance = 0.75 * (abs(slope.x) + abs(slope.y)) + 0.004 * viewZ;
    // Where the two neighbours on an axis disagree by more than a curve would explain, the
    // surface ends on the side of the larger step (+1 or -1; 0 when it carries on). Texels out
    // beyond that end belong to something else, even when their depth happens to fit: past the
    // rim of a column the slope points straight at the wall behind it.
    vec2 larger = max(abs(before), abs(after));
    vec2 smaller = min(abs(before), abs(after));
    vec2 endSide = vec2(greaterThan(larger, 2.0 * smaller + 0.002 * viewZ)) * mix(vec2(-1.0), vec2(1.0), vec2(greaterThan(abs(after), abs(before))));
    vec2 pixelsPerTexel = vec2(fullSize) / uHalfSize;

    vec2 p = vUv * uHalfSize - 0.5;
    ivec2 base = ivec2(floor(p));
    vec2 f = fract(p);
    ivec2 maxCoord = ivec2(uHalfSize) - 1;
    vec3 aoNormal = vec3(0.0);
    vec3 shafts = vec3(0.0);
    float aoWeight = 0.0;
    float shaftWeight = 0.0;
    for (int j = 0; j < 2; j++) {
      for (int i = 0; i < 2; i++) {
        ivec2 c = clamp(base + ivec2(i, j), ivec2(0), maxCoord);
        float wb = (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y) + 1e-4;
        vec4 a = texelFetch(tAO, c, 0);
        vec4 s = texelFetch(tShafts, c, 0);
        vec2 offset = (vec2(c) - p) * pixelsPerTexel;
        if (max(endSide.x * offset.x, endSide.y * offset.y) > 1.0) wb *= 0.02;
        float expected = viewZ + dot(slope, offset);
        float ea = (a.g - expected) / tolerance;
        float es = (s.a - expected) / tolerance;
        float wa = wb / (0.02 + ea * ea);
        float ws = wb / (0.02 + es * es);
        aoNormal += vec3(a.r, a.b, a.a) * wa;
        shafts += s.rgb * ws;
        aoWeight += wa;
        shaftWeight += ws;
      }
    }
    aoNormal /= aoWeight;
    shafts /= shaftWeight;

    vec3 worldPos = (uCamWorld * vec4(viewPos.xyz, 1.0)).xyz;
    vec3 cameraPos = uCamWorld[3].xyz;

    // Sky visibility from the baked top-down variance map
    vec2 nxy = aoNormal.yz;
    vec3 viewNormal = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
    vec3 worldNormal = normalize(mat3(uCamWorld) * viewNormal);
    vec3 zenithPos = worldPos + worldNormal * uZenithNormalOffset;
    vec4 zenithClip = uZenithMatrix * vec4(zenithPos, 1.0);
    vec2 zenithUv = zenithClip.xy * 0.5 + 0.5;
    float skyVisibility = 1.0;
    float receiver = (uZenithPlaneY - zenithPos.y) / uZenithPlaneY;
    if (receiver > 0.0 && all(greaterThan(zenithUv, vec2(0.0))) && all(lessThan(zenithUv, vec2(1.0)))) {
      vec2 moments = texture2D(tZenith, zenithUv).rg;
      float d = receiver - moments.x - 0.012;
      if (d > 0.0) {
        float variance = max(moments.y - moments.x * moments.x, 2e-5);
        skyVisibility = smoothstep(0.12, 1.0, variance / (variance + d * d));
      }
    }

    // Occlusion only applies to dim, ambient-lit pixels: direct light and emitters keep their level
    // Daylight enters at clerestory level, so ambient light thins out towards the floor. The
    // two large-scale terms do not compound: a roofed-in area is already at its darkest.
    float heightLevel = mix(uAmbientFloorLevel, 1.0, smoothstep(0.0, uZenithPlaneY, worldPos.y));
    float ambientOcclusion = aoNormal.x * min(heightLevel, mix(uZenithOccludedLevel, 1.0, skyVisibility));
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    float occlusionAmount = uAoIntensity * (1.0 - smoothstep(uAoLumaFade.x, uAoLumaFade.y, luma));
    if (depth >= 1.0) occlusionAmount = 0.0;
    color *= mix(1.0, ambientOcclusion, occlusionAmount);

    // Haze: extinction grows linearly with height, integrated analytically along the view ray
    float dist = length(viewPos.xyz);
    float meanHeight = max(0.0, 0.5 * (cameraPos.y + worldPos.y));
    float opticalDepth = dist * (uHazeDensity.x + uHazeDensity.y * meanHeight);
    color = mix(uHazeColor, color, exp(-opticalDepth));

    color += shafts * uShaftGain;

    if (uDebugView == 1) color = vec3(aoNormal.x);
    else if (uDebugView == 2) color = vec3(mix(uZenithOccludedLevel, 1.0, skyVisibility));
    else if (uDebugView == 3) color = shafts * uShaftGain;
    else if (uDebugView == 4) color = worldNormal * 0.5 + 0.5;
    gl_FragColor = vec4(color, 1.0);
  }
`;

// Final image: lens vignette, tone mapping, split-tone grade, output transfer, film grain.
const GRADE_FRAGMENT_SHADER = /* glsl */ `
  #include <tonemapping_pars_fragment>
  uniform sampler2D tDiffuse;
  uniform float uAspect;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uGrainSeed;
  uniform vec3 uShadowTint;
  uniform vec3 uHighlightTint;
  uniform float uSaturation;
  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec3 color = texture2D(tDiffuse, vUv).rgb;

    // Natural lens falloff, applied to scene light before the film response
    vec2 q = (vUv - 0.5) * vec2(mix(1.0, uAspect, 0.5), 1.0);
    float falloff = 1.0 / (1.0 + dot(q, q) * 1.6);
    color *= mix(1.0, falloff * falloff, uVignette);

    color = TONE_MAP_FUNCTION(color);

    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color *= mix(uShadowTint, uHighlightTint, smoothstep(0.0, 0.65, luma));
    color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, uSaturation);

    color = linearToOutputTexel(vec4(clamp(color, 0.0, 1.0), 1.0)).rgb;

    // Fine grain in display space (also dithers the dark gradients); weaker in the highlights
    float n = hash12(gl_FragCoord.xy + uGrainSeed) + hash12(gl_FragCoord.xy * 1.37 + uGrainSeed + 17.0) - 1.0;
    color += n * uGrain * (1.0 - 0.6 * luma);

    gl_FragColor = vec4(color, 1.0);
  }
`;

// Edge smoothing, run on the lit picture just before the grade. Multisampling smooths the
// outline of every object in the scene pass, but ambient occlusion is added afterwards from one depth value per
// pixel, so where a dark, occluded surface shows behind a lit one (between organ pipes, beside a
// column) the shadow ends in a staircase. This is the FXAA method (Lottes, 2011): find which way
// the edge runs, walk along it to both ends of the step, and shift the pixel towards the far
// side by its distance along the step. Only pixels that sit on a break in depth are touched, so
// glass and stone texture keep their detail. Brightness is judged roughly as the eye will see it
// after the grade (exposed, compressed, gamma 2), since the picture here is still scene light.
const EDGE_SMOOTH_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform highp sampler2D tDepth;
  uniform mat4 uProjInv;
  uniform vec2 uTexel;
  uniform float uExposure;
  varying vec2 vUv;

  float viewDepthAt(ivec2 pixel) {
    vec4 v = uProjInv * vec4(0.0, 0.0, texelFetch(tDepth, pixel, 0).x * 2.0 - 1.0, 1.0);
    return -v.z / v.w;
  }
  float lumaOf(vec3 c) {
    float light = max(0.0, dot(c, vec3(0.2126, 0.7152, 0.0722))) * uExposure;
    return sqrt(light / (1.0 + light));
  }
  float lumaAt(vec2 uv) { return lumaOf(textureLod(tDiffuse, uv, 0.0).rgb); }

  void main() {
    vec4 centre = textureLod(tDiffuse, vUv, 0.0);
    gl_FragColor = vec4(centre.rgb, 1.0);

    // A break in depth: the surface does not carry on in a straight line through this pixel
    ivec2 size = textureSize(tDepth, 0);
    ivec2 q = min(ivec2(vUv * vec2(size)), size - 1);
    float z = viewDepthAt(q);
    float zLeft = viewDepthAt(max(q - ivec2(1, 0), ivec2(0)));
    float zRight = viewDepthAt(min(q + ivec2(1, 0), size - 1));
    float zBelow = viewDepthAt(max(q - ivec2(0, 1), ivec2(0)));
    float zAbove = viewDepthAt(min(q + ivec2(0, 1), size - 1));
    float bend = max(abs(zLeft + zRight - 2.0 * z), abs(zBelow + zAbove - 2.0 * z));
    if (bend < EDGE_DEPTH_BREAK * z) return;

    float lM = lumaOf(centre.rgb);
    float lD = lumaAt(vUv - vec2(0.0, uTexel.y));
    float lU = lumaAt(vUv + vec2(0.0, uTexel.y));
    float lL = lumaAt(vUv - vec2(uTexel.x, 0.0));
    float lR = lumaAt(vUv + vec2(uTexel.x, 0.0));
    float lMin = min(lM, min(min(lD, lU), min(lL, lR)));
    float lMax = max(lM, max(max(lD, lU), max(lL, lR)));
    float range = lMax - lMin;
    if (range < max(EDGE_CONTRAST_MIN, lMax * EDGE_CONTRAST_RELATIVE)) return;

    float lDL = lumaAt(vUv - uTexel);
    float lUR = lumaAt(vUv + uTexel);
    float lUL = lumaAt(vUv + vec2(-uTexel.x, uTexel.y));
    float lDR = lumaAt(vUv + vec2(uTexel.x, -uTexel.y));
    float lDU = lD + lU;
    float lLR = lL + lR;
    float leftCorners = lDL + lUL;
    float rightCorners = lDR + lUR;
    float edgeHorizontal = abs(leftCorners - 2.0 * lL) + 2.0 * abs(lDU - 2.0 * lM) + abs(rightCorners - 2.0 * lR);
    float edgeVertical = abs(lUL + lUR - 2.0 * lU) + 2.0 * abs(lLR - 2.0 * lM) + abs(lDL + lDR - 2.0 * lD);
    bool isHorizontal = edgeHorizontal >= edgeVertical;

    // Which side of the pixel the edge is on
    float luma1 = isHorizontal ? lD : lL;
    float luma2 = isHorizontal ? lU : lR;
    float gradient1 = luma1 - lM;
    float gradient2 = luma2 - lM;
    bool firstIsSteeper = abs(gradient1) >= abs(gradient2);
    float gradientScaled = 0.25 * max(abs(gradient1), abs(gradient2));
    float stepLength = isHorizontal ? uTexel.y : uTexel.x;
    float edgeLuma = 0.5 * ((firstIsSteeper ? luma1 : luma2) + lM);
    if (firstIsSteeper) stepLength = -stepLength;

    // Walk along the edge in both directions until the step ends
    vec2 onEdge = vUv + (isHorizontal ? vec2(0.0, stepLength * 0.5) : vec2(stepLength * 0.5, 0.0));
    vec2 along = isHorizontal ? vec2(uTexel.x, 0.0) : vec2(0.0, uTexel.y);
    vec2 uv1 = onEdge - along;
    vec2 uv2 = onEdge + along;
    float end1 = lumaAt(uv1) - edgeLuma;
    float end2 = lumaAt(uv2) - edgeLuma;
    bool reached1 = abs(end1) >= gradientScaled;
    bool reached2 = abs(end2) >= gradientScaled;
    for (int i = 1; i < EDGE_SEARCH_STEPS; i++) {
      if (reached1 && reached2) break;
      float stride = i < 5 ? 1.0 : (i < 9 ? 2.0 : 4.0);
      if (!reached1) {
        uv1 -= along * stride;
        end1 = lumaAt(uv1) - edgeLuma;
        reached1 = abs(end1) >= gradientScaled;
      }
      if (!reached2) {
        uv2 += along * stride;
        end2 = lumaAt(uv2) - edgeLuma;
        reached2 = abs(end2) >= gradientScaled;
      }
    }
    float distance1 = isHorizontal ? vUv.x - uv1.x : vUv.y - uv1.y;
    float distance2 = isHorizontal ? uv2.x - vUv.x : uv2.y - vUv.y;
    float nearestEnd = distance1 < distance2 ? end1 : end2;
    float shift = 0.5 - min(distance1, distance2) / (distance1 + distance2);
    // Only when the step's nearer end turns the way that makes this pixel the odd one out
    if ((nearestEnd < 0.0) == (lM < edgeLuma)) shift = 0.0;

    // A lone pixel or a line one pixel wide has no step to walk along: soften it a little
    float neighbourhood = (2.0 * (lDU + lLR) + leftCorners + rightCorners) / 12.0;
    float lone = clamp(abs(neighbourhood - lM) / range, 0.0, 1.0);
    lone = (3.0 - 2.0 * lone) * lone * lone;
    shift = max(shift, lone * lone * EDGE_SUBPIXEL);

    vec2 uv = vUv + (isHorizontal ? vec2(0.0, shift * stepLength) : vec2(shift * stepLength, 0.0));
    gl_FragColor = vec4(textureLod(tDiffuse, uv, 0.0).rgb, 1.0);
  }
`;

// Dust motes: world-space specks that drift slowly and are lit only where the sun reaches them.
const DUST_VERTEX_SHADER = /* glsl */ `
  #include <packing>
  attribute vec4 aSeed;
  uniform sampler2D uSunShadowMap;
  uniform sampler2D uSunCookie;
  uniform mat4 uSunMatrix;
  uniform vec3 uSunColor;
  uniform vec3 uBoundsMin;
  uniform vec3 uBoundsSize;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelsPerMeter;
  uniform float uBrightness;
  varying vec3 vColor;

  void main() {
    vec3 drift = vec3(
      sin(uTime * 0.13 + aSeed.x * 6.2832) * 0.35 + uTime * 0.02 * (aSeed.y - 0.5),
      uTime * (0.008 + 0.02 * aSeed.z),
      cos(uTime * 0.11 + aSeed.w * 6.2832) * 0.35 + uTime * 0.02 * (aSeed.x - 0.5)
    );
    vec3 p = uBoundsMin + mod(position + drift - uBoundsMin, uBoundsSize);

    vec3 tint = vec3(0.0);
    vec4 sunClip = uSunMatrix * vec4(p, 1.0);
    vec3 sunCoord = sunClip.xyz / sunClip.w;
    if (sunClip.w > 0.0 && all(greaterThan(sunCoord, vec3(0.0))) && all(lessThan(sunCoord, vec3(1.0)))) {
      float occluder = unpackRGBAToDepth(textureLod(uSunShadowMap, sunCoord.xy, 0.0));
      if (sunCoord.z <= occluder) tint = textureLod(uSunCookie, sunCoord.xy, 0.0).rgb;
    }

    vec4 mvPosition = viewMatrix * vec4(p, 1.0);
    float dist = max(0.05, -mvPosition.z);
    float px = uSize * (0.6 + 0.8 * aSeed.y) * uPixelsPerMeter / dist;
    // Sub-pixel motes fade instead of flickering; motes at the lens fade instead of ballooning
    float fade = clamp(px * px, 0.0, 1.0) * smoothstep(0.3, 1.0, dist);
    float twinkle = 0.55 + 0.45 * sin(uTime * (1.2 + 2.0 * aSeed.x) + aSeed.w * 40.0);
    vColor = uSunColor * tint * (fade * twinkle * uBrightness);

    gl_PointSize = clamp(px, 1.5, 4.0);
    gl_Position = projectionMatrix * mvPosition;
    if (dot(vColor, vec3(1.0)) < 1e-4) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const DUST_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(vColor * smoothstep(0.5, 0.12, r), 1.0);
  }
`;

const TONE_MAP_FUNCTIONS = {
  [THREE.LinearToneMapping]: 'LinearToneMapping',
  [THREE.ReinhardToneMapping]: 'ReinhardToneMapping',
  [THREE.CineonToneMapping]: 'CineonToneMapping',
  [THREE.ACESFilmicToneMapping]: 'ACESFilmicToneMapping',
  [THREE.AgXToneMapping]: 'AgXToneMapping',
  [THREE.NeutralToneMapping]: 'NeutralToneMapping',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function disposeObjectTree(group) {
  const seen = new Set();
  group.traverse((obj) => {
    if (obj.geometry && !seen.has(obj.geometry)) {
      obj.geometry.dispose();
      seen.add(obj.geometry);
    }
    if (obj.material) {
      for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        if (m && !seen.has(m)) {
          m.dispose();
          seen.add(m);
        }
      }
    }
    // Lights own their shadow map render targets
    if (obj.isLight && typeof obj.dispose === 'function') obj.dispose();
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

function firstMaterial(obj) {
  return Array.isArray(obj.material) ? obj.material[0] : obj.material;
}

/**
 * Patches three's spot-light shader chunks so that a spot light with a cookie (`light.map`)
 * behaves like the sun's disc instead of a point source. Only the sun has a cookie here.
 *
 *  - Cookie: its alpha holds the depth of the glass. The receiver's distance behind the glass
 *    times the sun's angular diameter gives the penumbra width, and the cookie is read from the
 *    matching mip level, so the projected glass is sharp on a sill and soft on the far floor.
 *  - Shadow: percentage-closer soft shadows. A search around the receiver finds the average
 *    depth of what blocks the sun, which gives the penumbra width for that blocker; contact
 *    shadows stay sharp (three's own filter) and window outlines soften with distance.
 *
 * Both rely on the sun's frustum being as deep as it is wide (see addWindowLight), so a depth
 * difference times SUN_ANGULAR_DIAMETER is directly a width in texture coordinates.
 */
function installSunPenumbraShaders() {
  const chunks = THREE.ShaderChunk;
  if (chunks.lights_fragment_begin.includes('cmPenumbraUv')) return;

  const replaceOnce = (chunkName, from, to) => {
    const source = chunks[chunkName];
    if (source.split(from).length !== 2) {
      console.warn(`[CathedralLightingRig] Sun penumbra patch: "${from.slice(0, 40)}..." not found in ${chunkName}`);
      return false;
    }
    chunks[chunkName] = source.replace(from, to);
    return true;
  };

  const original = { fragment: chunks.lights_fragment_begin, shadow: chunks.shadowmap_pars_fragment };
  const sunAngle = SUN_ANGULAR_DIAMETER.toFixed(6);
  const maxTexels = SUN_PENUMBRA_MAX_TEXELS.toFixed(1);
  const taps = SUN_PENUMBRA_TAPS;
  // Evenly spread points on the unit disc (golden-angle spiral)
  const discPoints = (count) => {
    const points = [];
    for (let k = 0; k < count; k++) {
      const r = Math.sqrt((k + 0.5) / count);
      const a = k * 2.39996323;
      points.push(`vec2( ${(r * Math.cos(a)).toFixed(5)}, ${(r * Math.sin(a)).toFixed(5)} )`);
    }
    return points;
  };
  const disc = discPoints(taps);
  const cookieTaps = SUN_COOKIE_TAPS;
  const cookieDisc = discPoints(cookieTaps);
  // One tap stands for 1/count of the disc: a patch about diameter * sqrt(pi / (4 * count))
  // across. Half a level coarser than that, so neighbouring taps overlap and leave no pattern.
  const cookieLodBias = (-Math.log2(Math.sqrt(Math.PI / (4 * cookieTaps))) - 0.5).toFixed(3);

  let ok = replaceOnce('lights_fragment_begin', 'bool inSpotLightMap;', 'bool inSpotLightMap;\n\tfloat cmPenumbraUv = - 1.0;');
  ok = ok && replaceOnce('lights_fragment_begin', 'spotLight = spotLights[ i ];', 'spotLight = spotLights[ i ];\n\t\tcmPenumbraUv = - 1.0;');
  ok = ok && replaceOnce(
    'lights_fragment_begin',
    'spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );',
    `cmPenumbraUv = max( spotLightCoord.z - textureLod( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy, 0.0 ).a, 0.0 ) * ${sunAngle};
			{
				// Average over the sun's disc: evenly spread taps, each read from the mip level whose
				// texels are about as large as the share of the disc that one tap stands for
				const vec2 cmCookieDisc[ ${cookieTaps} ] = vec2[ ${cookieTaps} ]( ${cookieDisc.join(', ')} );
				float cmTexels = cmPenumbraUv * float( textureSize( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], 0 ).x );
				float cmLod = max( log2( max( cmTexels, 1.0 ) ) - ${cookieLodBias}, 0.0 );
				spotColor = vec4( 0.0 );
				for ( int k = 0; k < ${cookieTaps}; k ++ ) {
					spotColor += textureLod( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy + cmCookieDisc[ k ] * ( 0.5 * cmPenumbraUv ), cmLod );
				}
				spotColor *= 1.0 / ${cookieTaps}.0;
			}`
  );
  ok = ok && replaceOnce(
    'lights_fragment_begin',
    'getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] )',
    '( cmPenumbraUv >= 0.0 ? cmSunShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ], cmPenumbraUv ) : getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) )'
  );

  const sunShadow = `
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	const vec2 cmSunDisc[ ${taps} ] = vec2[ ${taps} ]( ${disc.join(', ')} );
	// Soft shadow of a disc-shaped sun. penumbraUv is the widest penumbra this receiver can have
	// (blocker at the window), which bounds the blocker search.
	float cmSunShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float penumbraUv ) {
		vec3 coord = shadowCoord.xyz / shadowCoord.w;
		coord.z += shadowBias;
		bool inFrustum = coord.x >= 0.0 && coord.x <= 1.0 && coord.y >= 0.0 && coord.y <= 1.0;
		if ( ! inFrustum || coord.z > 1.0 ) return 1.0;
		vec2 texel = 1.0 / shadowMapSize;
		float searchRadius = clamp( 0.5 * penumbraUv * shadowMapSize.x, 1.5, ${maxTexels} );
		float angle = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
		float sa = sin( angle );
		float ca = cos( angle );
		mat2 rotation = mat2( ca, sa, - sa, ca );
		float blockerDepth = 0.0;
		float blockers = 0.0;
		for ( int k = 0; k < ${taps}; k ++ ) {
			float depth = unpackRGBAToDepth( texture2D( shadowMap, coord.xy + rotation * cmSunDisc[ k ] * searchRadius * texel ) );
			if ( depth < coord.z ) {
				blockerDepth += depth;
				blockers += 1.0;
			}
		}
		if ( blockers < 0.5 ) return 1.0;
		if ( blockers > ${taps}.0 - 0.5 ) return 1.0 - shadowIntensity;
		float radius = min( 0.5 * ( coord.z - blockerDepth / blockers ) * ${sunAngle} * shadowMapSize.x, searchRadius );
		// Close blockers: three's own filter gives a clean, sharp contact shadow
		if ( radius <= 1.5 ) return getShadow( shadowMap, shadowMapSize, shadowIntensity, shadowBias, shadowRadius, shadowCoord );
		float lit = 0.0;
		for ( int k = 0; k < ${taps}; k ++ ) {
			lit += step( coord.z, unpackRGBAToDepth( texture2D( shadowMap, coord.xy + rotation * cmSunDisc[ k ].yx * radius * texel ) ) );
		}
		float soft = mix( 1.0, lit / ${taps}.0, shadowIntensity );
		if ( radius < 3.0 ) {
			float sharp = getShadow( shadowMap, shadowMapSize, shadowIntensity, shadowBias, shadowRadius, shadowCoord );
			return mix( sharp, soft, smoothstep( 1.5, 3.0, radius ) );
		}
		return soft;
	}
	#endif
#endif`;
  const shadowSource = chunks.shadowmap_pars_fragment;
  const lastEndif = shadowSource.lastIndexOf('#endif');
  if (ok && lastEndif >= 0) {
    chunks.shadowmap_pars_fragment = shadowSource.slice(0, lastEndif) + sunShadow + shadowSource.slice(lastEndif + '#endif'.length);
  } else {
    // Leave three untouched rather than half patched: the sun then falls back to a hard cookie
    chunks.lights_fragment_begin = original.fragment;
    chunks.shadowmap_pars_fragment = original.shadow;
  }
}
installSunPenumbraShaders();

function createQuadMaterial(fragmentShader, uniforms, defines = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: FULLSCREEN_VERTEX_SHADER,
    fragmentShader,
    uniforms,
    defines,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

/**
 * Creates the WebGL renderer with the cathedral's imaging settings. Anti-aliasing happens in
 * the multisampled HDR scene target (see CathedralScenePass), so the canvas itself has none.
 */
export function createCathedralRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1));
  renderer.toneMapping = TONE_MAPPING;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Static cathedral shadows: baked by the lighting rig after each rebuild, not every frame
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = false;
  return renderer;
}

// ---------------------------------------------------------------------------
// Post-processing passes
// ---------------------------------------------------------------------------

/**
 * First pass of the composer: renders the scene into a multisampled half-float target with a
 * depth texture, computes half-resolution ambient occlusion and sun shafts from that depth, and
 * writes the composited HDR image into the composer's read buffer.
 */
class CathedralScenePass extends Pass {
  constructor(scene, camera, sunUniforms, maxSamples) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.needsSwap = false;

    const depthTexture = new THREE.DepthTexture(1, 1);
    depthTexture.type = THREE.UnsignedIntType;
    this.sceneTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: Math.min(MSAA_SAMPLES, maxSamples),
      depthTexture,
    });
    this.sceneTarget.texture.name = 'CathedralScene.hdr';

    const halfOptions = { type: THREE.HalfFloatType, depthBuffer: false };
    this.aoTarget = new THREE.WebGLRenderTarget(1, 1, halfOptions);
    this.shaftTarget = new THREE.WebGLRenderTarget(1, 1, halfOptions);
    this.blurTarget = new THREE.WebGLRenderTarget(1, 1, halfOptions);
    this.halfSize = new THREE.Vector2(1, 1);

    this.noiseTexture = generateMagicSquareNoise();

    // Ground-truth AO from three's GTAO shader, fed with the scene depth (normals are
    // reconstructed from depth). Output: visibility, view depth, view normal xy.
    this.aoMaterial = new THREE.ShaderMaterial({
      defines: {
        ...GTAOShader.defines,
        NORMAL_VECTOR_TYPE: 0,
        SAMPLES: AO_SAMPLES,
        FRAGMENT_OUTPUT: 'vec4(ao, -viewPos.z, viewNormal.xy)',
      },
      uniforms: THREE.UniformsUtils.clone(GTAOShader.uniforms),
      vertexShader: GTAOShader.vertexShader,
      fragmentShader: GTAOShader.fragmentShader,
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const ao = this.aoMaterial.uniforms;
    ao.tDepth.value = depthTexture;
    ao.tNoise.value = this.noiseTexture;
    ao.radius.value = AO_RADIUS;
    ao.distanceExponent.value = AO_DISTANCE_EXPONENT;
    ao.thickness.value = AO_THICKNESS;
    ao.distanceFallOff.value = 1.0;
    ao.scale.value = AO_POWER;

    this.aoBlurMaterial = createQuadMaterial(
      BILATERAL_BLUR_FRAGMENT_SHADER,
      { tInput: { value: null }, uStep: { value: new THREE.Vector2() } },
      { DEPTH_CHANNEL: 'g' }
    );
    this.shaftBlurMaterial = createQuadMaterial(
      BILATERAL_BLUR_FRAGMENT_SHADER,
      { tInput: { value: null }, uStep: { value: new THREE.Vector2() } },
      { DEPTH_CHANNEL: 'a' }
    );

    this.shaftMaterial = createQuadMaterial(
      SHAFT_FRAGMENT_SHADER,
      {
        tDepth: { value: depthTexture },
        uSunShadowMap: sunUniforms.uSunShadowMap,
        uSunCookie: sunUniforms.uSunCookie,
        uSunMatrix: sunUniforms.uSunMatrix,
        uSunTravel: sunUniforms.uSunTravel,
        uSunColor: sunUniforms.uSunColor,
        uProjInv: { value: new THREE.Matrix4() },
        uCamWorld: { value: new THREE.Matrix4() },
        uDensity: { value: SHAFT_DENSITY },
        uMaxDistance: { value: SHAFT_MAX_DISTANCE },
        uAnisotropy: { value: SHAFT_ANISOTROPY },
        uSaturation: { value: SHAFT_SATURATION },
        uTime: { value: 0 },
      },
      { SHAFT_STEPS }
    );

    this.compositeMaterial = createQuadMaterial(COMPOSITE_FRAGMENT_SHADER, {
      tScene: { value: this.sceneTarget.texture },
      tDepth: { value: depthTexture },
      tAO: { value: this.aoTarget.texture },
      tShafts: { value: this.shaftTarget.texture },
      tZenith: { value: null },
      uHalfSize: { value: this.halfSize },
      uProjInv: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uZenithMatrix: { value: new THREE.Matrix4() },
      uZenithPlaneY: { value: 1 },
      uZenithOccludedLevel: { value: 1 },
      uAmbientFloorLevel: { value: AMBIENT_FLOOR_LEVEL },
      uZenithNormalOffset: { value: ZENITH_NORMAL_OFFSET },
      uAoIntensity: { value: AO_INTENSITY },
      uAoLumaFade: { value: new THREE.Vector2(AO_LUMA_FADE[0], AO_LUMA_FADE[1]) },
      uHazeColor: { value: new THREE.Color(HAZE_COLOR) },
      uHazeDensity: { value: new THREE.Vector2(HAZE_DENSITY, HAZE_DENSITY_PER_METER_HEIGHT) },
      uShaftGain: { value: 1 },
      uHdrClamp: { value: HDR_CLAMP },
      uDebugView: { value: 0 },
    });

    this.fsQuad = new FullScreenQuad(null);
    this._clearColor = new THREE.Color();
  }

  setSize(width, height) {
    this.sceneTarget.setSize(width, height);
    const hw = Math.max(1, Math.ceil(width * AO_RESOLUTION_SCALE));
    const hh = Math.max(1, Math.ceil(height * AO_RESOLUTION_SCALE));
    this.halfSize.set(hw, hh);
    this.aoTarget.setSize(hw, hh);
    this.shaftTarget.setSize(hw, hh);
    this.blurTarget.setSize(hw, hh);
    this.aoMaterial.uniforms.resolution.value.set(hw, hh);
  }

  _draw(renderer, material, target) {
    this.fsQuad.material = material;
    renderer.setRenderTarget(target);
    this.fsQuad.render(renderer);
  }

  _blur(renderer, material, target) {
    material.uniforms.tInput.value = target.texture;
    material.uniforms.uStep.value.set(1 / this.halfSize.x, 0);
    this._draw(renderer, material, this.blurTarget);
    material.uniforms.tInput.value = this.blurTarget.texture;
    material.uniforms.uStep.value.set(0, 1 / this.halfSize.y);
    this._draw(renderer, material, target);
  }

  render(renderer, writeBuffer, readBuffer) {
    const camera = this.camera;

    // 1. Scene, HDR and multisampled
    renderer.setRenderTarget(this.sceneTarget);
    renderer.render(this.scene, camera);

    // The full-screen passes below all overwrite their targets; clear to white so pixels the
    // AO shader discards (background) read as unoccluded.
    renderer.getClearColor(this._clearColor);
    const clearAlpha = renderer.getClearAlpha();
    renderer.setClearColor(0xffffff, 1);

    // 2. Ambient occlusion (half resolution) + depth-aware blur
    const ao = this.aoMaterial.uniforms;
    ao.cameraNear.value = camera.near;
    ao.cameraFar.value = camera.far;
    ao.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
    ao.cameraProjectionMatrixInverse.value.copy(camera.projectionMatrixInverse);
    ao.cameraWorldMatrix.value.copy(camera.matrixWorld);
    this._draw(renderer, this.aoMaterial, this.aoTarget);
    this._blur(renderer, this.aoBlurMaterial, this.aoTarget);

    // 3. Sun shafts (half resolution) + depth-aware blur
    const shaft = this.shaftMaterial.uniforms;
    shaft.uProjInv.value.copy(camera.projectionMatrixInverse);
    shaft.uCamWorld.value.copy(camera.matrixWorld);
    this._draw(renderer, this.shaftMaterial, this.shaftTarget);
    this._blur(renderer, this.shaftBlurMaterial, this.shaftTarget);

    renderer.setClearColor(this._clearColor, clearAlpha);

    // 4. Composite into the composer chain
    const comp = this.compositeMaterial.uniforms;
    comp.uProjInv.value.copy(camera.projectionMatrixInverse);
    comp.uCamWorld.value.copy(camera.matrixWorld);
    this._draw(renderer, this.compositeMaterial, this.renderToScreen ? null : readBuffer);
  }

  dispose() {
    this.sceneTarget.dispose();
    this.aoTarget.dispose();
    this.shaftTarget.dispose();
    this.blurTarget.dispose();
    this.noiseTexture.dispose();
    this.aoMaterial.dispose();
    this.aoBlurMaterial.dispose();
    this.shaftBlurMaterial.dispose();
    this.shaftMaterial.dispose();
    this.compositeMaterial.dispose();
    this.fsQuad.dispose();
  }
}

/**
 * Last pass of the composer: vignette, tone mapping, grade, output transfer and grain.
 */
class CathedralGradePass extends Pass {
  constructor(renderer) {
    super();
    this.material = createQuadMaterial(
      GRADE_FRAGMENT_SHADER,
      {
        tDiffuse: { value: null },
        toneMappingExposure: { value: renderer.toneMappingExposure },
        uAspect: { value: 1 },
        uVignette: { value: VIGNETTE_STRENGTH },
        uGrain: { value: GRAIN_STRENGTH },
        uGrainSeed: { value: 0 },
        uShadowTint: { value: new THREE.Vector3(...GRADE_SHADOW_TINT) },
        uHighlightTint: { value: new THREE.Vector3(...GRADE_HIGHLIGHT_TINT) },
        uSaturation: { value: GRADE_SATURATION },
      },
      { TONE_MAP_FUNCTION: TONE_MAP_FUNCTIONS[renderer.toneMapping] || 'ACESFilmicToneMapping' }
    );
    this.fsQuad = new FullScreenQuad(this.material);
  }

  setSize(width, height) {
    this.material.uniforms.uAspect.value = width / Math.max(1, height);
  }

  render(renderer, writeBuffer, readBuffer) {
    const u = this.material.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.toneMappingExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.fsQuad.dispose();
  }
}

/**
 * Between bloom and grade: smooths the staircases that ambient occlusion leaves along breaks in depth
 * (see EDGE_SMOOTH_FRAGMENT_SHADER).
 */
class CathedralEdgeSmoothPass extends Pass {
  constructor(camera, depthTexture) {
    super();
    this.camera = camera;
    this.material = createQuadMaterial(
      EDGE_SMOOTH_FRAGMENT_SHADER,
      {
        tDiffuse: { value: null },
        tDepth: { value: depthTexture },
        uProjInv: { value: new THREE.Matrix4() },
        uTexel: { value: new THREE.Vector2(1, 1) },
        uExposure: { value: 1 },
      },
      {
        EDGE_DEPTH_BREAK: EDGE_DEPTH_BREAK.toFixed(5),
        EDGE_CONTRAST_MIN: EDGE_CONTRAST_MIN.toFixed(4),
        EDGE_CONTRAST_RELATIVE: EDGE_CONTRAST_RELATIVE.toFixed(4),
        EDGE_SUBPIXEL: EDGE_SUBPIXEL.toFixed(3),
        EDGE_SEARCH_STEPS,
      }
    );
    this.fsQuad = new FullScreenQuad(this.material);
  }

  setSize(width, height) {
    this.material.uniforms.uTexel.value.set(1 / Math.max(1, width), 1 / Math.max(1, height));
  }

  render(renderer, writeBuffer, readBuffer) {
    const u = this.material.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.uProjInv.value.copy(this.camera.projectionMatrixInverse);
    u.uExposure.value = renderer.toneMappingExposure;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.fsQuad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.fsQuad.dispose();
  }
}

// ---------------------------------------------------------------------------
// CathedralLightingRig
// ---------------------------------------------------------------------------

export class CathedralLightingRig {
  /**
   * @param {object} ctx
   * @param {THREE.WebGLRenderer} ctx.renderer
   * @param {THREE.Scene} ctx.scene
   * @param {THREE.PerspectiveCamera} ctx.camera
   * @param {object} ctx.textures - procedural texture library (uses `envMap` as the fallback
   *   environment until a probe has been captured)
   */
  constructor({ renderer, scene, camera, textures }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.textures = textures;

    // Background and image-based lighting. Haze is applied in post (see COMPOSITE shader),
    // so the scene has no fog of its own.
    scene.background = new THREE.Color(BACKGROUND_COLOR);
    scene.fog = null;
    scene.environment = textures.envMap || null;
    scene.environmentIntensity = ENV_FALLBACK_INTENSITY;

    // Adaptive resolution state (see _adaptResolution)
    this._resolutionScale = 1;
    this._viewWidth = 1;
    this._viewHeight = 1;
    this._lastFrameStamp = performance.now();
    this._adaptSum = 0;
    this._adaptCount = 0;
    this._adaptAwaitingGain = false;
    this._adaptPreviousAverage = 0;
    this._adaptPreviousScale = 1;
    this._adaptLocked = false;

    this.lightingGroup = new THREE.Group();
    this.lightingGroup.name = 'CathedralLighting';
    this.atmosphereGroup = new THREE.Group();
    this.atmosphereGroup.name = 'CathedralAtmosphere';
    scene.add(this.lightingGroup);
    scene.add(this.atmosphereGroup);

    this._time = 0;
    this._layout = null;
    this._cutawayEnabled = false;
    this._flickerLights = [];
    this._loftLights = [];
    this._ambientLights = [];
    this._sun = null;
    this._windowLights = [];
    this._dustMaterial = null;

    // Static bake state
    this._framesSinceRebuild = 0;
    this._bakeFrames = [];
    this._probeFrames = [];
    this._sceneSignature = -1;
    this._envIntensity = ENV_FALLBACK_INTENSITY;

    // Sun cookie target and the uniforms shared by the shaft shader and the dust motes
    // 8-bit sRGB storage: transmission is at most 1, the GPU converts to and from linear, and
    // the target takes a quarter of the memory of half floats. Mipmaps stop the fine glass
    // pattern from shimmering where the projection is minified.
    const cookieSize = Math.min(SUN_COOKIE_SIZE, renderer.capabilities.maxTextureSize);
    this._cookieTarget = new THREE.WebGLRenderTarget(cookieSize, cookieSize, {
      type: THREE.UnsignedByteType,
      colorSpace: THREE.SRGBColorSpace,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
      anisotropy: Math.min(SUN_COOKIE_ANISOTROPY, renderer.capabilities.getMaxAnisotropy()),
    });
    this._cookieTarget.texture.name = 'CathedralSun.cookie';
    const softOptions = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false };
    this._cookieSoftTarget = new THREE.WebGLRenderTarget(SUN_COOKIE_SOFT_SIZE, SUN_COOKIE_SOFT_SIZE, softOptions);
    this._cookieSoftTemp = new THREE.WebGLRenderTarget(SUN_COOKIE_SOFT_SIZE, SUN_COOKIE_SOFT_SIZE, softOptions);
    this._sunUniforms = {
      uSunShadowMap: { value: null },
      uSunCookie: { value: this._cookieSoftTarget.texture },
      uSunMatrix: { value: new THREE.Matrix4() },
      uSunTravel: { value: new THREE.Vector3(0, -1, 0) },
      uSunColor: { value: new THREE.Color(0, 0, 0) },
    };

    // Bake materials
    this._hiddenMaterial = new THREE.MeshBasicMaterial({ visible: false });
    this._blockerMaterial = new THREE.ShaderMaterial({
      vertexShader: BAKE_VERTEX_SHADER,
      fragmentShader: COOKIE_BLOCKER_FRAGMENT_SHADER,
      uniforms: { uUvTransform: { value: new THREE.Matrix3() } },
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this._cookieDilateMaterial = createQuadMaterial(
      COOKIE_DILATE_FRAGMENT_SHADER,
      { tInput: { value: null }, uDirection: { value: new THREE.Vector2(1, 0) } },
      { DILATE_RADIUS: SUN_COOKIE_DILATE_TEXELS }
    );
    this._cookieGlassMaterials = new Map();
    this._whiteTexture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this._whiteTexture.needsUpdate = true;
    this._zenithMaterial = new THREE.ShaderMaterial({
      vertexShader: BAKE_VERTEX_SHADER,
      fragmentShader: ZENITH_FRAGMENT_SHADER,
      uniforms: { uUvTransform: { value: new THREE.Matrix3() }, uPlaneY: { value: 1 } },
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this._gaussianBlurMaterial = createQuadMaterial(GAUSSIAN_BLUR_FRAGMENT_SHADER, {
      tInput: { value: null },
      uStep: { value: new THREE.Vector2() },
    });
    this._zenithCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._zenithTargets = null;
    this._bakeQuad = new FullScreenQuad(null);

    // Reflection / ambient probe
    this._probeCubeTarget = null;
    this._probeCamera = null;
    this._probeEnvTarget = null;
    this._pmrem = null;

    // Post-processing (with a direct-render fallback if the chain cannot be built)
    this.composer = null;
    this.bloomPass = null;
    this._scenePass = null;
    this._gradePass = null;
    this._edgePass = null;
    const size = renderer.getSize(new THREE.Vector2());
    this._initPostProcessing(Math.max(1, size.x), Math.max(1, size.y));
  }

  _initPostProcessing(width, height) {
    try {
      const renderer = this.renderer;
      if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 is required for the HDR chain');

      const composerTarget = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
      });
      const composer = new EffectComposer(renderer, composerTarget);

      const scenePass = new CathedralScenePass(this.scene, this.camera, this._sunUniforms, renderer.capabilities.maxSamples);
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), BLOOM_STRENGTH, BLOOM_RADIUS, BLOOM_THRESHOLD);
      bloomPass.highPassUniforms.smoothWidth.value = BLOOM_KNEE;
      for (const blurMaterial of bloomPass.separableBlurMaterials) {
        const kernelRadius = blurMaterial.defines.KERNEL_RADIUS;
        const sigma = kernelRadius / BLOOM_KERNEL_SIGMA_DIVISOR;
        // The blur shader normalises by the weight sum, so the weights need no scale factor
        blurMaterial.uniforms.gaussianCoefficients.value = Array.from(
          { length: kernelRadius },
          (_, i) => Math.exp((-0.5 * i * i) / (sigma * sigma))
        );
      }
      const gradePass = new CathedralGradePass(renderer);
      const edgePass = new CathedralEdgeSmoothPass(this.camera, scenePass.sceneTarget.depthTexture);

      composer.addPass(scenePass);
      composer.addPass(bloomPass);
      composer.addPass(edgePass);
      composer.addPass(gradePass);
      composer.setSize(width, height);

      this.composer = composer;
      this.bloomPass = bloomPass;
      this._scenePass = scenePass;
      this._gradePass = gradePass;
      this._edgePass = edgePass;
    } catch (err) {
      console.warn('[CathedralLightingRig] Post-processing fallback to direct WebGLRenderer:', err);
      this.composer = null;
      this.bloomPass = null;
      this._scenePass = null;
      this._gradePass = null;
      this._edgePass = null;
    }
  }

  /**
   * Rebuilds lights and atmosphere for a new layout. Call after the architecture has been
   * (re)built. The static bakes (shadow map, sun cookie, sky-visibility map, probe) run on the
   * next rendered frames, and again a little later so objects added after this call (organ,
   * console) are included.
   */
  rebuild(layout) {
    this._layout = layout;
    disposeObjectTree(this.lightingGroup);
    disposeObjectTree(this.atmosphereGroup);
    for (const m of this._cookieGlassMaterials.values()) m.dispose();
    this._cookieGlassMaterials.clear();
    this._flickerLights = [];
    this._loftLights = [];
    this._ambientLights = [];
    this._sun = null;
    this._windowLights = [];
    this._dustMaterial = null;
    this._sunUniforms.uSunShadowMap.value = null;

    this._buildLights(layout);
    this._buildAtmosphere(layout);
    this._scheduleBakes();

    this.setCutaway(this._cutawayEnabled);
  }

  _scheduleBakes() {
    this._framesSinceRebuild = 0;
    this._bakeFrames = [1, 12];
    this._probeFrames = PROBE_CAPTURE_FRAMES.slice();
  }

  _buildLights(layout) {
    const {
      L, H, loftY, loftDepth, halfTranseptW, zTranseptStart, zApseStart,
      yCrossingApex, zBayStart, crossZMid, crossLen, altarZ, sanctuaryY,
    } = layout;
    this._windowLights = [];
    const lg = this.lightingGroup;
    const register = (light, list) => {
      light.userData.baseIntensity = light.intensity;
      if (list) list.push(light);
      lg.add(light);
      if (light.target) lg.add(light.target);
      return light;
    };

    // Dim sky fill: cool from above, warm bounce from below
    register(new THREE.HemisphereLight(SKY_COLOR, GROUND_BOUNCE_COLOR, HEMISPHERE_INTENSITY), this._ambientLights);

    // A window light is a distant spot light (decay 0, near-parallel rays) whose cone just
    // encloses the building, with a static shadow map and a cookie of the glazing seen from the
    // light. Only the sun uses this today; the cookie bake loops over `_windowLights`.
    const center = new THREE.Vector3(0, yCrossingApex * 0.5, L * 0.5);
    const half = new THREE.Vector3(halfTranseptW + 1.5, yCrossingApex * 0.5 + 1.5, L * 0.5 + 1.5);
    const corner = new THREE.Vector3();
    const addWindowLight = (name, color, intensity, side, elevationDeg, azimuthDeg, mapSize, cookieTarget) => {
      const el = THREE.MathUtils.degToRad(elevationDeg);
      const az = THREE.MathUtils.degToRad(azimuthDeg);
      const toLight = new THREE.Vector3(side * Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az));

      let maxRadial = 0;
      let maxAlong = 0;
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z);
        const along = corner.dot(toLight);
        maxAlong = Math.max(maxAlong, Math.abs(along));
        maxRadial = Math.max(maxRadial, Math.sqrt(Math.max(0, corner.lengthSq() - along * along)));
      }

      // The frustum is made as deep as it is wide at the building, so that one unit of
      // normalised depth and one unit of cookie/shadow UV are the same length in metres.
      // The penumbra shaders depend on this (see installSunPenumbraShaders).
      const footprintRadius = Math.max((maxRadial * SUN_DISTANCE) / (SUN_DISTANCE - maxAlong), maxAlong + 2);
      const light = new THREE.SpotLight(color, intensity, 0, Math.atan(footprintRadius / SUN_DISTANCE), 0, 0);
      light.name = name;
      light.position.copy(center).addScaledVector(toLight, SUN_DISTANCE);
      light.target.position.copy(center);
      light.castShadow = true;
      light.shadow.mapSize.set(mapSize, mapSize);
      light.shadow.camera.near = SUN_DISTANCE - footprintRadius;
      light.shadow.camera.far = SUN_DISTANCE + footprintRadius;
      light.shadow.camera.updateProjectionMatrix();
      // Bias scales with the shadow texel size
      const texelScale = SUN_SHADOW_MAP_SIZE / mapSize;
      light.shadow.bias = SUN_SHADOW_BIAS * texelScale;
      light.shadow.normalBias = SUN_SHADOW_NORMAL_BIAS * texelScale;
      light.map = cookieTarget.texture;
      light.userData.cookieTarget = cookieTarget;
      light.userData.travel = toLight.clone().negate();
      register(light, this._ambientLights);
      this._windowLights.push(light);
      return light;
    };

    // Sun through the South glazing
    this._sun = addWindowLight(
      'CathedralSun', SUN_COLOR, SUN_INTENSITY, 1,
      SUN_ELEVATION_DEG, SUN_AZIMUTH_DEG, SUN_SHADOW_MAP_SIZE, this._cookieTarget
    );
    this._sunUniforms.uSunTravel.value.copy(this._sun.userData.travel);

    // Diffuse daylight from the two window walls: a hemisphere light whose axis points South
    // (three.js takes the axis from the light's position). The two intensities are folded
    // into the colours so that one light carries both sides.
    {
      const elevation = THREE.MathUtils.degToRad(WINDOW_FILL_ELEVATION_DEG);
      const fill = new THREE.HemisphereLight(WINDOW_FILL_SOUTH_COLOR, WINDOW_FILL_NORTH_COLOR, 1.0);
      fill.name = 'WindowFill';
      fill.color.multiplyScalar(WINDOW_FILL_SOUTH_INTENSITY);
      fill.groundColor.multiplyScalar(WINDOW_FILL_NORTH_INTENSITY);
      fill.position.set(Math.cos(elevation), Math.sin(elevation), 0);
      register(fill, this._ambientLights);
    }

    // Warm key on the organ facade, standing in for light bounced back from the nave. It sits
    // only a little above the impost so that it reaches the lower case under the tower overhangs.
    {
      const loft = new THREE.SpotLight(LOFT_LIGHT_COLOR, LOFT_LIGHT_INTENSITY, 0, 0.72, 0.85, 2);
      loft.name = 'OrganLoftKey';
      loft.position.set(0, Math.min(H - 2.5, loftY + 6.0), loftDepth + 13.0);
      loft.target.position.set(0, loftY + 3.2, loftDepth - 2.0);
      register(loft, this._loftLights);
    }

    // Candlelight at the high altar
    {
      const altar = new THREE.PointLight(ALTAR_LIGHT_COLOR, ALTAR_LIGHT_INTENSITY, 16, 2);
      altar.name = 'AltarCandles';
      altar.position.set(0, sanctuaryY + 2.6, altarZ - 1.4);
      altar.userData.phase = 4.2;
      register(altar, this._ambientLights);
      this._flickerLights.push(altar);
    }

    // Two pooled lights standing in for the nave chandeliers
    for (const [frac, phase] of [[0.3, 5.4], [0.74, 1.3]]) {
      const pool = new THREE.PointLight(NAVE_CANDLE_COLOR, NAVE_CANDLE_INTENSITY, 15, 2);
      pool.name = 'NaveCandles';
      pool.position.set(0, 4.9, zBayStart + (zTranseptStart - zBayStart) * frac);
      pool.userData.phase = phase;
      register(pool, this._ambientLights);
      this._flickerLights.push(pool);
    }

    // Probe position: in the nave in front of the organ, at facade height
    this._probePosition = new THREE.Vector3(0, loftY + 3.6, Math.min(loftDepth + 7.5, zApseStart - 2));
  }

  _buildAtmosphere(layout) {
    const { H, pierX, halfW, zEast } = layout;

    // Dust motes fill the nave volume; the shader shows only those the sun reaches
    const positions = new Float32Array(DUST_COUNT * 3);
    const seeds = new Float32Array(DUST_COUNT * 4);
    let seed = 7919;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const min = new THREE.Vector3(-Math.max(pierX, halfW - 0.6), 0.15, 1.0);
    const size = new THREE.Vector3(-2 * min.x, Math.min(H * 0.6, 14) - min.y, zEast - 2.0);
    for (let i = 0; i < DUST_COUNT; i++) {
      positions[i * 3] = min.x + rand() * size.x;
      positions[i * 3 + 1] = min.y + rand() * size.y;
      positions[i * 3 + 2] = min.z + rand() * size.z;
      for (let k = 0; k < 4; k++) seeds[i * 4 + k] = rand();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

    const mat = new THREE.ShaderMaterial({
      vertexShader: DUST_VERTEX_SHADER,
      fragmentShader: DUST_FRAGMENT_SHADER,
      uniforms: {
        uSunShadowMap: this._sunUniforms.uSunShadowMap,
        uSunCookie: this._sunUniforms.uSunCookie,
        uSunMatrix: this._sunUniforms.uSunMatrix,
        uSunColor: this._sunUniforms.uSunColor,
        uBoundsMin: { value: min },
        uBoundsSize: { value: size },
        uTime: { value: 0 },
        uSize: { value: DUST_SIZE_METERS },
        uPixelsPerMeter: { value: 800 },
        uBrightness: { value: DUST_BRIGHTNESS },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    const dust = new THREE.Points(geo, mat);
    dust.name = 'DustMotes';
    dust.frustumCulled = false; // positions are animated in the vertex shader
    dust.renderOrder = 5;
    this.atmosphereGroup.add(dust);
    this._dustMaterial = mat;
  }

  // -------------------------------------------------------------------------
  // Static bakes
  // -------------------------------------------------------------------------

  /**
   * Shadow role of an object:
   *   'solid'  opaque surface: casts and receives shadows, blocks the sun in the cookie
   *   'glass'  glazing (material with an emissiveMap): lets tinted sun through, no shadows
   *   'none'   everything else (flames, additive effects, lines, points, sprites)
   */
  _shadowRole(obj) {
    if (!obj.isMesh) return 'none';
    const mat = firstMaterial(obj);
    if (!mat || mat.visible === false) return 'none';
    if (mat.emissiveMap) return 'glass';
    if (mat.isMeshBasicMaterial || mat.isShaderMaterial || mat.blending !== THREE.NormalBlending) return 'none';
    if (mat.transparent && mat.opacity < 0.999) {
      // The South flank fades to transparent in the explainer's cutaway mode; it must keep
      // blocking the sun or a rebuild during cutaway would flood the nave with light.
      return this._cutawayEnabled && mat.isMeshStandardMaterial && mat.depthWrite === false ? 'solid' : 'none';
    }
    return 'solid';
  }

  /** Sets castShadow / receiveShadow on every mesh in the scene. Returns a change signature. */
  _applyShadowPolicy() {
    let signature = 0;
    this.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      const role = this._shadowRole(obj);
      obj.castShadow = role === 'solid';
      obj.receiveShadow = role === 'solid';
      if (role !== 'none') signature += 1 + (obj.count || 0);
    });
    return signature;
  }

  _computeSceneSignature() {
    let signature = 0;
    this.scene.traverse((obj) => {
      if (obj.isMesh && this._shadowRole(obj) !== 'none') signature += 1 + (obj.count || 0);
    });
    return signature;
  }

  /**
   * Renders the scene from `camera` into `target` with per-object material overrides.
   * `pick(obj)` returns the material to use, or undefined to keep the object's own.
   */
  _renderWithOverrides(camera, target, clearColor, pick, clearAlpha = 1) {
    const { renderer, scene } = this;
    const swapped = [];
    scene.traverse((obj) => {
      if (!(obj.isMesh || obj.isPoints || obj.isLine || obj.isSprite)) return;
      const replacement = pick(obj);
      if (replacement !== undefined) {
        swapped.push(obj, obj.material);
        obj.material = replacement;
      }
    });

    const prevBackground = scene.background;
    const prevTarget = renderer.getRenderTarget();
    const prevClearColor = renderer.getClearColor(new THREE.Color());
    const prevClearAlpha = renderer.getClearAlpha();
    const prevShadowUpdate = renderer.shadowMap.needsUpdate;
    scene.background = null;
    renderer.shadowMap.needsUpdate = false;
    renderer.setClearColor(clearColor, clearAlpha);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClearColor, prevClearAlpha);
    renderer.shadowMap.needsUpdate = prevShadowUpdate;
    scene.background = prevBackground;

    for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i + 1];
  }

  _cookieGlassMaterial(source) {
    let mat = this._cookieGlassMaterials.get(source);
    if (!mat) {
      const colorMap = source.emissiveMap || source.map;
      const alphaMap = source.alphaTest > 0 && source.map ? source.map : this._whiteTexture;
      colorMap.updateMatrix();
      // The emissive colour tints the glass; its magnitude is the glow strength, not transmission
      const tint = source.emissive ? source.emissive.clone() : new THREE.Color(1, 1, 1);
      const peak = Math.max(tint.r, tint.g, tint.b);
      if (peak > 0) tint.multiplyScalar(SUN_GLASS_TRANSMISSION / peak);
      else tint.setScalar(SUN_GLASS_TRANSMISSION);
      mat = new THREE.ShaderMaterial({
        vertexShader: BAKE_VERTEX_SHADER,
        fragmentShader: COOKIE_GLASS_FRAGMENT_SHADER,
        uniforms: {
          uUvTransform: { value: colorMap.matrix.clone() },
          uColorMap: { value: colorMap },
          uAlphaMap: { value: alphaMap },
          uAlphaTest: { value: source.alphaTest || 0 },
          uTint: { value: tint },
          uSaturation: { value: SUN_GLASS_SATURATION },
          uGain: { value: Math.max(1, source.emissiveIntensity ?? 1) },
        },
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      this._cookieGlassMaterials.set(source, mat);
    }
    return mat;
  }

  /**
   * Renders each window light's cookie. First the scene as the light sees it: glazing in its
   * transmitted colour with its depth in alpha, anything opaque in front of it as alpha 0.
   * Then two passes carry the glass colour a few texels into the surrounding stone, and the
   * result lands in the cookie target, whose mip chain the lighting shader uses as blur levels.
   */
  _renderWindowCookies() {
    const { renderer } = this;
    for (const light of this._windowLights) {
      light.updateMatrixWorld(true);
      light.target.updateMatrixWorld(true);
      light.shadow.updateMatrices(light);

      const cookie = light.userData.cookieTarget;
      // Full-size scratch targets, released straight after the bake
      const scratchOptions = {
        type: THREE.UnsignedByteType,
        colorSpace: THREE.SRGBColorSpace,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        generateMipmaps: false,
      };
      const firstHit = new THREE.WebGLRenderTarget(cookie.width, cookie.height, scratchOptions);
      const dilated = new THREE.WebGLRenderTarget(cookie.width, cookie.height, { ...scratchOptions, depthBuffer: false });

      this._renderWithOverrides(light.shadow.camera, firstHit, 0x000000, (obj) => {
        const role = this._shadowRole(obj);
        if (role === 'glass') return this._cookieGlassMaterial(firstMaterial(obj));
        if (role === 'solid') return this._blockerMaterial;
        return this._hiddenMaterial;
      }, 0);

      const prevTarget = renderer.getRenderTarget();
      const dilate = this._cookieDilateMaterial.uniforms;
      this._bakeQuad.material = this._cookieDilateMaterial;
      dilate.tInput.value = firstHit.texture;
      dilate.uDirection.value.set(1, 0);
      renderer.setRenderTarget(dilated);
      this._bakeQuad.render(renderer);
      dilate.tInput.value = dilated.texture;
      dilate.uDirection.value.set(0, 1);
      renderer.setRenderTarget(cookie);
      this._bakeQuad.render(renderer);
      renderer.setRenderTarget(prevTarget);
      dilate.tInput.value = null;
      firstHit.dispose();
      dilated.dispose();
    }
    if (!this._sun) return;
    this._sunUniforms.uSunMatrix.value.copy(this._sun.shadow.matrix);

    // Blurred low-resolution copy of the sun's cookie for the shafts and dust: light scattered
    // in the air mixes the colours of a whole pane
    const prevTarget = renderer.getRenderTarget();
    const blur = this._gaussianBlurMaterial.uniforms;
    this._bakeQuad.material = this._gaussianBlurMaterial;
    blur.tInput.value = this._cookieTarget.texture;
    blur.uStep.value.set(1.4 / SUN_COOKIE_SOFT_SIZE, 0);
    renderer.setRenderTarget(this._cookieSoftTemp);
    this._bakeQuad.render(renderer);
    blur.tInput.value = this._cookieSoftTemp.texture;
    blur.uStep.value.set(0, 1.4 / SUN_COOKIE_SOFT_SIZE);
    renderer.setRenderTarget(this._cookieSoftTarget);
    this._bakeQuad.render(renderer);
    renderer.setRenderTarget(prevTarget);
  }

  /**
   * Bakes the sky-visibility map: a top-down orthographic depth map of everything below the
   * vault springing (the vault itself is clipped away by the camera's near plane), stored as
   * variance-shadow-map moments and blurred so the lookup in the composite shader is soft.
   */
  _bakeZenithMap() {
    const layout = this._layout;
    if (!layout || !this._scenePass) return;
    const { renderer } = this;
    const { L, halfTranseptW, ySpring } = layout;
    const planeY = ySpring - 0.25;
    const halfX = halfTranseptW + 1;
    const halfZ = L * 0.5 + 1;

    const cam = this._zenithCamera;
    cam.left = -halfX;
    cam.right = halfX;
    cam.top = halfZ;
    cam.bottom = -halfZ;
    cam.near = 0;
    cam.far = planeY + 0.5;
    cam.position.set(0, planeY, L * 0.5);
    cam.up.set(0, 0, -1);
    cam.lookAt(0, 0, L * 0.5);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);

    const width = Math.min(1024, Math.ceil(2 * halfX * ZENITH_MAP_TEXELS_PER_METER));
    const height = Math.min(2048, Math.ceil(2 * halfZ * ZENITH_MAP_TEXELS_PER_METER));
    if (!this._zenithTargets) {
      const floatLinear = renderer.extensions.has('EXT_color_buffer_float') && renderer.extensions.has('OES_texture_float_linear');
      const make = (depthBuffer) => new THREE.WebGLRenderTarget(width, height, {
        type: floatLinear ? THREE.FloatType : THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
        depthBuffer,
      });
      this._zenithTargets = [make(true), make(false)];
    }
    const [mapTarget, tempTarget] = this._zenithTargets;
    mapTarget.setSize(width, height);
    tempTarget.setSize(width, height);

    this._zenithMaterial.uniforms.uPlaneY.value = planeY;
    this._renderWithOverrides(cam, mapTarget, 0xffffff, (obj) => (
      this._shadowRole(obj) === 'solid' ? this._zenithMaterial : this._hiddenMaterial
    ));

    // Separable Gaussian, two iterations
    const prevTarget = renderer.getRenderTarget();
    const blur = this._gaussianBlurMaterial.uniforms;
    const texelsPerSigma = (ZENITH_BLUR_METERS * ZENITH_MAP_TEXELS_PER_METER) / 3.2;
    this._bakeQuad.material = this._gaussianBlurMaterial;
    for (let i = 0; i < 2; i++) {
      blur.tInput.value = mapTarget.texture;
      blur.uStep.value.set(texelsPerSigma / width, 0);
      renderer.setRenderTarget(tempTarget);
      this._bakeQuad.render(renderer);
      blur.tInput.value = tempTarget.texture;
      blur.uStep.value.set(0, texelsPerSigma / height);
      renderer.setRenderTarget(mapTarget);
      this._bakeQuad.render(renderer);
    }
    renderer.setRenderTarget(prevTarget);

    const comp = this._scenePass.compositeMaterial.uniforms;
    comp.tZenith.value = mapTarget.texture;
    comp.uZenithPlaneY.value = planeY;
    comp.uZenithOccludedLevel.value = ZENITH_OCCLUDED_LEVEL;
    comp.uZenithMatrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }

  /**
   * Re-derives everything static from the current scene contents: shadow flags, the sun cookie
   * and the sky-visibility map. The shadow map itself is rendered by the next scene render.
   */
  _bakeStaticLighting() {
    this._sceneSignature = this._applyShadowPolicy();
    this._renderWindowCookies();
    this._bakeZenithMap();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /**
   * Captures the interior into a cube map from the probe position and installs its prefiltered
   * version as the scene environment, replacing the painted fallback. Captures see the previous
   * probe's lighting, so each one adds a bounce of indirect light.
   */
  _captureProbe() {
    const { renderer, scene } = this;
    try {
      if (!this._probeCubeTarget) {
        this._probeCubeTarget = new THREE.WebGLCubeRenderTarget(PROBE_RESOLUTION, {
          type: THREE.HalfFloatType,
          generateMipmaps: false,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
        });
        this._probeCamera = new THREE.CubeCamera(0.15, 300, this._probeCubeTarget);
        this._pmrem = new THREE.PMREMGenerator(renderer);
      }
      this._probeCamera.position.copy(this._probePosition);

      // Hide atmosphere and additive overlays (wavefronts, rays, dust) during the capture
      const swapped = [];
      scene.traverse((obj) => {
        if (!(obj.isMesh || obj.isPoints || obj.isLine || obj.isSprite)) return;
        const mat = firstMaterial(obj);
        const isOverlay = !obj.isMesh || !mat
          || mat.blending !== THREE.NormalBlending
          || (mat.transparent && mat.depthWrite === false && !mat.emissiveMap && this._shadowRole(obj) !== 'solid');
        if (isOverlay) {
          swapped.push(obj, obj.material);
          obj.material = this._hiddenMaterial;
        }
      });

      const hadProbe = this._probeEnvTarget !== null;
      const prevIntensity = scene.environmentIntensity;
      const prevShadowUpdate = renderer.shadowMap.needsUpdate;
      // Capture at physical strength so repeated captures converge whatever ENV_INTENSITY is;
      // the painted fallback must not leak into the first capture.
      scene.environmentIntensity = hadProbe ? 1.0 : 0.0;
      renderer.shadowMap.needsUpdate = false;
      this._probeCamera.update(renderer, scene);
      renderer.shadowMap.needsUpdate = prevShadowUpdate;
      scene.environmentIntensity = prevIntensity;
      for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i + 1];

      const envTarget = this._pmrem.fromCubemap(this._probeCubeTarget.texture);
      if (this._probeEnvTarget) this._probeEnvTarget.dispose();
      this._probeEnvTarget = envTarget;
      scene.environment = envTarget.texture;
      this._envIntensity = ENV_INTENSITY;
      scene.environmentIntensity = ENV_INTENSITY * (this._cutawayEnabled ? CUTAWAY_LIGHT_SCALE : 1.0);
      return true;
    } catch (err) {
      console.warn('[CathedralLightingRig] Probe capture failed; keeping the painted environment:', err);
      this._probeFrames = [];
      return false;
    }
  }

  /**
   * Something that casts shadows or colours the light was shown, hidden or moved without the
   * scene's contents changing (which the check below would notice): bake the shadows again on
   * the next frame and take a new probe after it.
   */
  refreshStaticLighting() {
    const frame = this._framesSinceRebuild;
    this._bakeFrames.push(frame + 1);
    this._probeFrames.push(frame + 3);
  }

  /** Runs the scheduled bakes and probe captures; called at the start of every rendered frame. */
  _maintainStaticLighting() {
    const frame = ++this._framesSinceRebuild;

    // Objects added or removed since the last bake (organ rebuilt, console attached, ...)
    if (frame > 60 && frame % 120 === 0 && this._computeSceneSignature() !== this._sceneSignature) {
      this._bakeFrames.push(frame);
      this._probeFrames.push(frame + 2);
    }

    if (this._bakeFrames.length > 0 && frame >= this._bakeFrames[0]) {
      this._bakeFrames.shift();
      this._bakeStaticLighting();
    }

    // Probe captures wait for the shadow bake of the previous frame and for cutaway mode to end
    if (this._probeFrames.length > 0 && frame >= this._probeFrames[0] && !this._cutawayEnabled
      && !this.renderer.shadowMap.needsUpdate) {
      this._probeFrames.shift();
      this._captureProbe();
    }
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * Acoustic Explainer cutaway mode: dims the lights, sun shafts, haze and dust so the
   * glowing acoustic wavefronts read clearly.
   */
  setCutaway(enabled) {
    this._cutawayEnabled = Boolean(enabled);
    const on = this._cutawayEnabled;
    const lightScale = on ? CUTAWAY_LIGHT_SCALE : 1.0;

    for (const light of this._ambientLights) {
      light.intensity = light.userData.baseIntensity * lightScale;
    }
    this.scene.environmentIntensity = this._envIntensity * lightScale;

    if (this._sun) {
      // Shafts and dust follow the (dimmed) sun
      this._sunUniforms.uSunColor.value.copy(this._sun.color).multiplyScalar(SUN_INTENSITY * lightScale);
    }
    if (this._scenePass) {
      const comp = this._scenePass.compositeMaterial.uniforms;
      comp.uShaftGain.value = on ? SHAFT_CUTAWAY_SCALE : 1.0;
      const hazeScale = on ? HAZE_CUTAWAY_SCALE : 1.0;
      comp.uHazeDensity.value.set(HAZE_DENSITY * hazeScale, HAZE_DENSITY_PER_METER_HEIGHT * hazeScale);
    }
    if (this._dustMaterial) {
      this._dustMaterial.uniforms.uBrightness.value = DUST_BRIGHTNESS * (on ? DUST_CUTAWAY_SCALE : 1.0);
    }
    if (this.bloomPass) {
      this.bloomPass.threshold = on ? BLOOM_THRESHOLD_CUTAWAY : BLOOM_THRESHOLD;
    }
  }

  update(dt = 0.016) {
    this._time += dt;
    const t = this._time;

    // 1. Candlelight flicker on the altar and nave pools
    const ambientScale = this._cutawayEnabled ? CUTAWAY_LIGHT_SCALE : 1.0;
    for (let i = 0; i < this._flickerLights.length; i++) {
      const l = this._flickerLights[i];
      const p = l.userData.phase || 0;
      const flick = 1.0 + Math.sin(t * 6.4 + p) * 0.045 + Math.sin(t * 11.7 + p * 1.9) * 0.025;
      l.intensity = l.userData.baseIntensity * ambientScale * flick;
    }

    // 2. Atmosphere and grain clocks
    if (this._dustMaterial) this._dustMaterial.uniforms.uTime.value = t;
    if (this._scenePass) this._scenePass.shaftMaterial.uniforms.uTime.value = t;
    if (this._gradePass) this._gradePass.material.uniforms.uGrainSeed.value = Math.floor(t * 24) * 7.13 % 289;
  }

  setSize(w, h) {
    this._viewWidth = w;
    this._viewHeight = h;
    const { top, floor } = this._pixelRatioRange();
    const pixelRatio = this._economy ? floor : Math.max(floor, top * this._resolutionScale);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(w, h, false);

    if (this.composer) {
      if (this.composer._pixelRatio !== pixelRatio) this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(w, h);
    }
  }

  /**
   * The pixel ratios the view may be drawn at, for its present size: `top` at full resolution
   * scale, `floor` the lowest the adaptive steps and economy go.
   */
  _pixelRatioRange() {
    const cssPixels = Math.max(1, (this._viewWidth || 1) * (this._viewHeight || 1));
    const top = Math.min(
      MAX_PIXEL_RATIO,
      window.devicePixelRatio || 1,
      Math.max(LOWEST_PIXEL_RATIO, Math.sqrt((MAX_RENDER_MEGAPIXELS * 1e6) / cssPixels))
    );
    const floor = Math.min(
      top,
      MIN_PIXEL_RATIO,
      Math.max(LOWEST_PIXEL_RATIO, Math.sqrt((MIN_RENDER_MEGAPIXELS * 1e6) / cssPixels))
    );
    return { top, floor };
  }

  /**
   * Economy: draw at the lowest resolution while `on`, whatever the adaptive scale says. The
   * app turns it on when the sound is breaking up, so the picture gives way to the audio.
   */
  setEconomy(on) {
    if (!!on === !!this._economy) return;
    this._economy = !!on;
    this.setSize(this._viewWidth, this._viewHeight);
  }

  /**
   * Master dimmer, 0 (black) to 1 (normal). It scales the exposure, so every light in the
   * building comes up together; the opening screen uses it to fade the scene in from black.
   */
  setLightLevel(level) {
    this._lightLevel = Math.max(0, Math.min(1, level));
    this.renderer.toneMappingExposure = EXPOSURE * this._lightLevel;
  }

  /** True once every scheduled shadow bake and probe bounce after a rebuild has been rendered. */
  get settled() {
    return this._bakeFrames.length === 0 && this._probeFrames.length === 0;
  }

  /**
   * One resolution step down if `averageFrameMs` is too slow. Returns true if it stepped.
   * Called while the screen is still black at start-up, so the change is never seen.
   */
  stepResolutionDownIfSlow(averageFrameMs) {
    const { top, floor } = this._pixelRatioRange();
    const minScale = Math.min(1, floor / top);
    if (averageFrameMs <= ADAPTIVE_SLOW_MS || this._resolutionScale <= minScale + 1e-3) return false;
    this._scaleBeforeStep = this._resolutionScale;
    this._resolutionScale = Math.max(minScale, this._resolutionScale * ADAPTIVE_STEP);
    this.setSize(this._viewWidth, this._viewHeight);
    return true;
  }

  /** Take back the last stepResolutionDownIfSlow (it did not make frames faster). */
  undoResolutionStep() {
    if (this._scaleBeforeStep === undefined) return;
    this._resolutionScale = this._scaleBeforeStep;
    this._scaleBeforeStep = undefined;
    this.setSize(this._viewWidth, this._viewHeight);
  }

  /** Steps the render resolution down when the measured frame time stays too long. */
  _adaptResolution() {
    const now = performance.now();
    const dt = now - this._lastFrameStamp;
    this._lastFrameStamp = now;

    // Ignore the bake and probe frames after a rebuild, gaps from a hidden tab, and frames the
    // app held back on purpose (`paced`: a still view is drawn at half rate)
    if (this._adaptLocked || this.paced || this._economy || this._framesSinceRebuild < 120 || dt <= 0 || dt > 100) {
      this._adaptSum = 0;
      this._adaptCount = 0;
      return;
    }
    this._adaptSum += dt;
    if (++this._adaptCount < ADAPTIVE_WINDOW_FRAMES) return;

    const average = this._adaptSum / this._adaptCount;
    this._adaptSum = 0;
    this._adaptCount = 0;

    if (this._adaptAwaitingGain) {
      // First window after a step: if it did not help, undo it and stop adapting
      this._adaptAwaitingGain = false;
      if (average > this._adaptPreviousAverage * (1 - ADAPTIVE_MIN_GAIN)) {
        this._resolutionScale = this._adaptPreviousScale;
        this._adaptLocked = true;
        this.setSize(this._viewWidth, this._viewHeight);
        return;
      }
    }

    const { top, floor } = this._pixelRatioRange();
    const minScale = Math.min(1, floor / top);
    if (average > ADAPTIVE_SLOW_MS && this._resolutionScale > minScale + 1e-3) {
      this._adaptPreviousAverage = average;
      this._adaptPreviousScale = this._resolutionScale;
      this._adaptAwaitingGain = true;
      this._resolutionScale = Math.max(minScale, this._resolutionScale * ADAPTIVE_STEP);
      this.setSize(this._viewWidth, this._viewHeight);
    }
  }

  render() {
    this._maintainStaticLighting();
    this._adaptResolution();

    // The sun's shadow map texture only exists once it has been baked
    const sun = this._sun;
    if (sun && sun.shadow.map) {
      this._sunUniforms.uSunShadowMap.value = sun.shadow.map.texture;
      this._sunUniforms.uSunMatrix.value.copy(sun.shadow.matrix);
    }
    if (this._dustMaterial) {
      const fovScale = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) * 0.5);
      this._dustMaterial.uniforms.uPixelsPerMeter.value = this.renderer.domElement.height / fovScale;
    }

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    disposeObjectTree(this.lightingGroup);
    disposeObjectTree(this.atmosphereGroup);
    this.scene.remove(this.lightingGroup);
    this.scene.remove(this.atmosphereGroup);

    for (const m of this._cookieGlassMaterials.values()) m.dispose();
    this._cookieGlassMaterials.clear();
    this._cookieTarget.dispose();
    this._cookieSoftTarget.dispose();
    this._cookieSoftTemp.dispose();
    this._whiteTexture.dispose();
    this._hiddenMaterial.dispose();
    this._blockerMaterial.dispose();
    this._cookieDilateMaterial.dispose();
    this._zenithMaterial.dispose();
    this._gaussianBlurMaterial.dispose();
    this._bakeQuad.dispose();
    if (this._zenithTargets) for (const t of this._zenithTargets) t.dispose();

    if (this.scene.environment && this._probeEnvTarget && this.scene.environment === this._probeEnvTarget.texture) {
      this.scene.environment = this.textures.envMap || null;
    }
    if (this._probeEnvTarget) this._probeEnvTarget.dispose();
    if (this._probeCubeTarget) this._probeCubeTarget.dispose();
    if (this._pmrem) this._pmrem.dispose();

    if (this._scenePass) this._scenePass.dispose();
    if (this._gradePass) this._gradePass.dispose();
    if (this._edgePass) this._edgePass.dispose();
    if (this.bloomPass) this.bloomPass.dispose();
    if (this.composer) this.composer.dispose();
  }
}
