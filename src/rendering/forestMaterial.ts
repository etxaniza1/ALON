import { Color, DoubleSide, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, Vector2, Vector4, type IUniform, type MeshStandardMaterial, type Texture } from 'three';
import { GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

/** Every row ends in the same bright air, long before the trees do. */
const AIR = /* glsl */ `
  uniform vec3 uHaze; uniform float uSeen;
  vec3 woodAir(vec3 c, float d) { return mix(c, uHaze * 1.12, 0.94 * pow(smoothstep(uSeen * 0.28, uSeen, d), 1.25)); }`;
/** Who is about, and what it does to a wood: where (x, z), how far round, and how much of it. */
export const scorch: { value: Vector4 } = { value: new Vector4(0, 0, 12, 0) };
const HEAT = /* glsl */ `
  uniform vec4 uScorch;
  // 1 where all of it has gone to charcoal. y: the edge, still going.
  vec2 scorched(vec3 at) {
    if (uScorch.w <= 0.01) return vec2(0.0);
    float d = distance(at.xz, uScorch.xy) + (vnoise(at.xz * 0.9 + at.y * 0.7) - 0.5) * 5.0 + (vnoise(at.xz * 5.0 + at.y * 4.0) - 0.5) * 1.6, r = uScorch.z * uScorch.w;
    float k = 1.0 - smoothstep(r * 0.55, r, d);
    return vec2(k, smoothstep(0.3, 0.5, k) * smoothstep(0.75, 0.55, k));
  }`;
/** How far the trees go, for all of it. */
export const seen: { value: number } = { value: 110 };

type Edit = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, IUniform> }) => void;
/** `dry`: what has become of its colour `c`, of brightness `l`. */
const wood = (key: string, m: MeshLambertMaterial, own: Record<string, IUniform>, edit: Edit, dry = ''): MeshLambertMaterial => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uSeen: seen, uScorch: scorch }, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 standing = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          standing = instanceMatrix * standing;
        #endif
        vWorld = (modelMatrix * standing).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${GLSL_NOISE} ${AIR} ${HEAT}`)
      .replace('#include <opaque_fragment>', 'outgoingLight = woodAir(outgoingLight, distance(vWorld, cameraPosition));\n#include <opaque_fragment>');
    edit(s);
    if (dry) s.fragmentShader = s.fragmentShader
      .replace('#include <lights_lambert_fragment>', `vec2 heat = scorched(vWorld);
        { vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.6, 0.1)), n = vnoise(vWorld.xz * 0.35) * 0.6 + vnoise(vWorld.xz * 2.7 + vWorld.y * 2.0) * 0.4; ${dry}
          diffuseColor.rgb = mix(c, vec3(0.028, 0.024, 0.021) * (0.5 + 1.1 * vnoise(vWorld.xz * 13.0 + vWorld.y * 11.0)), heat.x * 0.94); }
        #include <lights_lambert_fragment>`)
      .replace('outgoingLight = woodAir(', 'outgoingLight += vec3(1.3, 0.3, 0.04) * heat.y * smoothstep(0.62, 0.9, vnoise(vWorld.xz * 23.0 + vWorld.y * 19.0)) * smoothstep(0.35, 0.7, vnoise(vWorld.xz * 2.1 + vWorld.y * 1.7)) * (0.7 + 0.3 * sin(uTime * 3.0 + vWorld.x * 4.0));\noutgoingLight = woodAir(')
      .replace('#include <common>', '#include <common>\nuniform float uTime;');
  };
  m.customProgramCacheKey = () => `wood-${key}`;
  return m;
};
const tiled = (t: Texture, times = 8): Texture => { t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = times; t.needsUpdate = true; return t; };

/** How far they have been put back, all in all: what is worked out from where a thing is must not notice. */
export const put: { value: Vector2 } = { value: new Vector2() };

/** Years of needles, or of leaves, with moss where it is damp and mud by the water. */
export const createLitter = (needles: Texture, leaves: Texture): MeshLambertMaterial => wood('litter', new MeshLambertMaterial(), { uMap: { value: tiled(needles) }, uFall: { value: tiled(leaves) }, uPut: put }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 kind; varying vec4 vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMap, uFall; uniform vec2 uPut; varying vec4 vKind;').replace('#include <color_fragment>', /* glsl */ `
    vec2 p = vWorld.xz - uPut; float d = distance(vWorld, cameraPosition), far = smoothstep(6.0, 30.0, d);
    mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
    float patches = vnoise(p / 3.3 + 40.0) * 0.6 + vnoise(p / 0.9) * 0.4, broad = smoothstep(0.35, 0.65, vKind.x + vKind.y * 0.7 + (patches - 0.5) * 0.9);
    vec3 needles = mix(texture2D(uMap, p * 0.62).rgb, texture2D(uMap, turn * p * 0.21).rgb, 0.35 + 0.4 * far);
    vec3 fallen = mix(texture2D(uFall, p * 0.44).rgb, texture2D(uFall, turn * p * 0.17).rgb, 0.3 + 0.4 * far);
    needles = mix(vec3(dot(needles, vec3(0.3, 0.6, 0.1))), needles, 0.68) * 1.35;
    fallen = mix(fallen * vec3(0.92, 0.9, 0.86), fallen * vec3(1.15, 1.08, 0.72), vKind.y);
    vec3 lie = mix(needles, fallen, broad) * (0.72 + 0.5 * vnoise(p / 6.7));
    float damp_ = vnoise(p / 5.1) * 0.6 + vnoise(p / 1.7 + 8.0) * 0.28 + vnoise(p * 2.9) * 0.12, moss = smoothstep(0.55, 0.68, damp_ + (vKind.z - 0.45) * 0.28);
    vec3 green = mix(vec3(0.05, 0.085, 0.018), vec3(0.14, 0.2, 0.035), vnoise(p * 21.0) * 0.6 + 0.4 * vnoise(p * 57.0)) * mix(vec3(1.0), vec3(1.35, 1.2, 0.8), vnoise(p / 11.0));
    lie = mix(lie, green * vec3(1.0, 0.88, 1.0), moss * 0.8);
    // Under water, and as far up the bank as it has been.
    float mud = smoothstep(0.25, 0.75, vKind.w + (vnoise(p * 1.6) - 0.5) * 0.35);
    diffuseColor.rgb = mix(lie, vec3(0.05, 0.04, 0.026) * (0.7 + 0.6 * vnoise(p * 9.0)), mud * 0.92);
    // Nothing has fallen on it for a long time: bare earth, open in plates, and worst of all round what is left of the pond.
    float bare = max(moss, mud) * (1.0 - smoothstep(9.0, 24.0, d)), open_ = 0.0;
    if (bare > 0.01) {
      vec2 q = p * 3.4 + 0.9 * vec2(vnoise(p * 2.3), vnoise(p * 2.7 + 9.0)) + 0.25 * vnoise(p * 11.0), c0 = floor(q); float a = 9.0, b = 9.0;
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 o = c0 + vec2(float(i), float(j)); float e = distance(q, o + 0.15 + 0.7 * vec2(hash12(o), hash12(o + 31.7))); if (e < a) { b = a; a = e; } else b = min(b, e); }
      open_ = smoothstep(0.075 * (0.3 + 1.1 * vnoise(p * 1.9 + 5.0)), 0.0, b - a) * smoothstep(0.35, 0.8, bare);
    }`);
}, `c = mix(vec3(0.66, 0.53, 0.35), vec3(0.42, 0.30, 0.185), n) * (0.2 + l * 3.3);
  c = mix(c, mix(vec3(0.44, 0.37, 0.28), vec3(0.33, 0.265, 0.195), vnoise(p * 3.0)) * (0.85 + 0.3 * vnoise(p * 31.0)), max(moss * 0.8, mud)); c *= 1.0 - 0.8 * open_;`);

export type Bark = 'pine' | 'oak' | 'birch' | 'dead';
const SKIN: Record<Bark, string> = {
  // Redder and smoother the higher it is, green at the foot.
  pine: 'bark.rgb * mix(vec3(0.86, 0.94, 1.0), vec3(1.3, 0.98, 0.74), smoothstep(3.0, 9.0, vUp))',
  oak: 'bark.rgb * vec3(0.92, 0.9, 0.84)',
  // White from as high as nothing has rubbed against it.
  birch: 'mix(bark.rgb * vec3(0.42, 0.38, 0.34), bark.rgb * 0.92, smoothstep(0.1, 1.5, vUp + 0.9 * vnoise(vOn * vec2(5.0, 4.0))))',
  dead: 'mix(vec3(dot(bark.rgb, vec3(0.33))), bark.rgb, 0.25) * vec3(1.5, 1.45, 1.36)',
};
/** `vUv.y` in three metres up the trunk. From a `tone` of 2, something hot has held on to it. */
export const createBark = (map: Texture, kind: Bark = 'pine'): MeshLambertMaterial => wood(`bark-${kind}`, new MeshLambertMaterial(), { uMap: { value: tiled(map) } }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tone, shade; varying float vTone, vShade, vBurnt; varying vec2 vOn; varying float vUp; varying vec3 vAt, vWay;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vBurnt = step(2.0, tone); vTone = tone - 2.0 * vBurnt; vShade = shade; vOn = uv + vec2(vTone * 7.3, vTone * 3.1); vUp = position.y; vAt = position; vWay = normal;
      #ifdef USE_INSTANCING
        vAt = vec3(position.xz * length(instanceMatrix[0].xyz), position.y * length(instanceMatrix[1].xyz)).xzy;
      #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMap; varying float vTone, vShade, vBurnt; varying vec2 vOn; varying float vUp; varying vec3 vAt, vWay;')
    .replace('#include <color_fragment>', /* glsl */ `
      vec4 bark = texture2D(uMap, vOn);
      diffuseColor.rgb = ${SKIN[kind]} * (0.8 + 0.45 * vTone);
      float low = smoothstep(${kind === 'oak' ? '1.9' : '0.75'}, 0.0, vUp + 0.7 * vnoise(vOn * vec2(9.0, 6.0))), top = smoothstep(0.35, 0.8, vWay.y + 0.3 * vnoise(vAt.xz * 3.0));
      // In cushions, with bark between them.
      float grown = smoothstep(0.3, 0.62, vnoise(vAt.xz * 2.3 + vAt.y * 1.7) * 0.6 + bark.a * 0.55); low *= mix(grown, 1.0, smoothstep(0.5, 0.0, vUp)); top *= 0.25 + 0.75 * grown;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.075, 0.02), vec3(0.13, 0.15, 0.04), vnoise(vOn * 60.0) * 0.6 + bark.a * 0.4), max(low * 0.75, top * ${kind === 'oak' ? '0.8' : '0.35'}));
      diffuseColor.rgb *= (0.45 + 0.55 * smoothstep(-0.05, 0.4, vUp)) * vShade;
      if (vBurnt > 0.5) {
        // Five long fingers and the heel of a hand, from one side round to the other.
        vec2 q = vec2(atan(vAt.z, vAt.x) * 0.26, vAt.y - 2.3) * 0.72; float hot = smoothstep(0.17, 0.08, length((q - vec2(0.0, -0.05)) * vec2(1.0, 0.8)));
        for (int f = 0; f < 5; f++) { float a = float(f) * 0.42 - 0.62 + (f == 0 ? -0.5 : 0.0); vec2 w = vec2(sin(a), cos(a)); float l = clamp(dot(q, w), 0.05, f == 0 ? 0.36 : 0.58); hot = max(hot, smoothstep(0.062, 0.018, length(q - w * l) - 0.012 * vnoise(q * 40.0))); }
        hot *= 0.75 + 0.25 * bark.a;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.055, 0.025), smoothstep(0.02, 0.4, hot));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01, 0.008, 0.007), smoothstep(0.35, 0.7, hot));
      }`)
    .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      {
        // The gaps between the plates are deep enough to have a side of their own.
        float near = 1.0 - smoothstep(6.0, 22.0, vViewPosition.z);
        if (near > 0.0) {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
          float hx = dFdx(bark.a), hy = dFdy(bark.a);
          normal = normalize(abs(det) * normal - sign(det) * ${{ pine: '0.035', oak: '0.05', birch: '0.008', dead: '0.025' }[kind]} * near * (hx * r1 + hy * r2));
        }
      }`);
}, `vec3 pale = vec3(${{ pine: '0.60, 0.50, 0.40', oak: '0.52, 0.45, 0.37', birch: '0.56, 0.53, 0.47', dead: '0.60, 0.55, 0.47' }[kind]}); c = mix(vec3(l), pale * l * 2.1, 0.75);
  // Fire has been up one side of some of them, once.
  float once = smoothstep(0.55, 0.8, vnoise(vWorld.xz * 0.13 + 7.0)) * smoothstep(2.8, 0.2, vUp + 1.6 * vnoise(vOn * vec2(7.0, 3.0))); c = mix(c, vec3(0.03, 0.026, 0.023) * (0.6 + bark.a), once * 0.85); if (vBurnt > 0.5) c = mix(c, diffuseColor.rgb, smoothstep(0.06, 0.03, l));`);

export type Leaf = 'crown' | 'needles' | 'fern' | 'plant';
/** Each has its own way of drying: to leather, to rust, to straw. A few have not finished. */
const DRY: Record<Leaf, string> = {
  crown: 'c = mix(mix(vec3(0.50, 0.40, 0.26), vec3(0.34, 0.225, 0.135), n), vec3(0.58, 0.50, 0.32), smoothstep(0.7, 1.0, vTone) * 0.7) * (0.14 + l * 2.8); c = mix(c, vec3(0.30, 0.29, 0.17) * (0.2 + l * 2.6), smoothstep(0.22, 0.05, vTone) * 0.7);',
  needles: 'c = mix(vec3(0.40, 0.27, 0.165), vec3(0.32, 0.275, 0.19), smoothstep(0.3, 0.7, vTone)) * (0.16 + l * 3.4);',
  fern: 'c = mix(vec3(0.40, 0.26, 0.145), vec3(0.52, 0.39, 0.23), vTone) * (0.12 + l * 3.0);',
  plant: 'c = mix(vec3(0.68, 0.56, 0.36), vec3(0.50, 0.38, 0.22), vTone) * (0.16 + l * 2.4);',
};
/** Boughs, ferns and flowers: cut out of a picture, moved by the air, and lit through. */
export const createLeaves = (map: Texture, kind: Leaf): MeshLambertMaterial => {
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true;
  const low = kind === 'fern' || kind === 'plant';
  return wood(`leaves-${kind}`, new MeshLambertMaterial({ map, alphaTest: 0.42, side: DoubleSide }), {}, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tone, shade; varying float vTone, vShade; uniform float uTime, uWindStrength; uniform vec3 uPlayer; varying float vUp;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vTone = tone; vUp = position.y; vShade = shade;
        { vec3 at = vec3(0.0);
          #ifdef USE_INSTANCING
            at = instanceMatrix[3].xyz;
          #endif
          float t = uTime * ${low ? '1.7' : '0.8'} + at.x * 0.31 + at.z * 0.23, k = uWindStrength * ${low ? '0.05 * position.y' : '0.0035 * position.y'};
          transformed.x += k * sin(t); transformed.z += k * 0.6 * sin(t * 1.3 + 1.0);
          ${low ? `vec2 off = (modelMatrix * vec4(at, 1.0)).xz - uPlayer.xz; float near = 1.0 - smoothstep(0.2, 0.9, length(off)); transformed.y *= 1.0 - 0.6 * near;`
                : `transformed += normal * ${kind === 'crown' ? '0.03' : '0.012'} * uWindStrength * sin(uTime * 2.3 + position.x * 3.0 + position.y * 5.0 + at.x);`} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTone; varying float vUp, vShade;')
      // Far away a thin thing must not wear away to nothing.
      .replace('#include <alphatest_fragment>', `diffuseColor.a *= 1.0 + 0.35 * max(0.0, log2(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * ${kind === 'crown' || kind === 'plant' ? '1024.0' : '512.0'}));\n#include <alphatest_fragment>`)
      .replace('#include <color_fragment>', `diffuseColor.rgb *= ${{
        fern: '(0.75 + 0.5 * vTone) * (0.45 + 0.75 * smoothstep(0.0, 0.5, vUp)) * vec3(0.85, 0.72, 0.62)',
        plant: '(0.72 + 0.35 * vTone) * vShade * vec3(0.7, 0.7, 0.64)',
        needles: '(0.75 + 0.5 * vTone) * vShade * vec3(1.0, 0.9, 0.95)',
        // No two of them turn at the same time.
        crown: 'vShade * mix(vec3(0.72, 0.84, 0.74), mix(vec3(1.0), vec3(1.42, 1.02, 0.6), smoothstep(0.6, 1.0, vTone)), smoothstep(0.0, 0.55, vTone))',
      }[kind]};`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        { vec3 toEye = normalize(cameraPosition - vWorld); vec3 sun = directionalLights[0].direction; vec3 eyeWay = normalize((viewMatrix * vec4(-toEye, 0.0)).xyz);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * ${kind === 'crown' ? '0.24' : '0.16'} * (0.4 + pow(max(0.0, dot(eyeWay, sun)), 3.0)); }`);
    // Half of them are down already.
    if (kind === 'crown') s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'if (vnoise(vLeaf.xz * 1.3 + vLeaf.y * 1.1) * 0.65 + vnoise(vLeaf.zy * 3.1 + vLeaf.x) * 0.35 > 0.56) discard;\n#include <alphatest_fragment>').replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;');
    if (kind === 'crown') s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLeaf = position + tone * 17.0;');
  }, DRY[kind]);
};

/** Stone, sawn wood, mushrooms: a colour of their own, and moss on whatever looks up. */
export const createSolid = (): MeshLambertMaterial => wood('solid', new MeshLambertMaterial(), {}, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shade; attribute vec4 tint; varying float vShade; varying vec4 vTint; varying vec3 vAt, vN;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vShade = shade; vTint = tint; vAt = position; vN = normal;
      #ifdef USE_INSTANCING
        vAt += fract(instanceMatrix[3].xyz * 0.37) * 9.0; vN = normalize(mat3(instanceMatrix) * normal);
      #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade; varying vec4 vTint; varying vec3 vAt, vN;').replace('#include <color_fragment>', /* glsl */ `
    vec3 q = vAt * 2.3; float grain = vnoise(q.xz * 3.0 + q.y * 2.0) * 0.5 + vnoise(q.xy * 8.0 + q.z * 3.0) * 0.3 + vnoise(q.zy * 23.0) * 0.2, rough_ = min(1.0, vTint.a * 2.0);
    diffuseColor.rgb = vTint.rgb * mix(1.0, 0.6 + 0.75 * grain, rough_) * vShade;
    float lichen = smoothstep(0.62, 0.7, vnoise(q.xz * 1.7 + q.y) * 0.7 + 0.3 * grain) * vTint.a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.33), lichen * 0.45);
    float moss = smoothstep(0.3, 0.62, vN.y * 0.75 + (vnoise(q.xz * 1.1 + 3.0) - 0.4) * 0.8) * vTint.a;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.08, 0.018), vec3(0.13, 0.19, 0.035), vnoise(vAt.xz * 19.0)), moss * 0.9);`);
}, 'c = mix(c, vec3(0.58, 0.50, 0.39) * l * 2.2, 0.8);');

/** Still, dark, and full of whatever stands round it. */
export const createWater = (): MeshLambertMaterial => wood('water', new MeshLambertMaterial({ transparent: true, depthWrite: false }), {}, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOver; varying float vDeep;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOver = position.xz; vDeep = uv.x;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vOver; varying float vDeep; uniform float uTime, uWindStrength; uniform vec3 uPlayer;')
    .replace('outgoingLight = woodAir(', /* glsl */ `
      { vec2 p = vOver; float t = uTime * 0.35, k = 0.012 + 0.02 * uWindStrength; vec2 w = vec2(vnoise(p * 1.9 + t) - 0.5, vnoise(p * 2.1 - t + 9.0) - 0.5);
        // Round whoever stands in it.
        vec2 away = vWorld.xz - uPlayer.xz; float l = length(away), ring = sin(l * 9.0 - uTime * 5.0) * exp(-l * 0.9) * 0.06; w = w * k * 2.0 + away / max(l, 0.1) * ring;
        vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vec3(w.x, 1.0, w.y)), r = reflect(eye, n);
        // The trunks on the other side, the crowns over them, and what is left of the sky.
        float a = atan(r.z, r.x), h = r.y / max(0.05, length(r.xz)), trunks = smoothstep(0.52, 0.7, vnoise(vec2(a * 26.0, 0.5)) * 0.75 + vnoise(vec2(a * 71.0, 4.5)) * 0.35), leaf = vnoise(vec2(a * 17.0, h * 7.0)) * 0.6 + vnoise(vec2(a * 43.0, h * 19.0)) * 0.4;
        vec3 sky = mix(uHaze, uHaze * vec3(0.62, 0.8, 1.05), smoothstep(0.2, 1.4, h)), seenIn = mix(sky, vec3(0.05, 0.04, 0.03), trunks * smoothstep(0.75, 0.35, h));
        seenIn = mix(seenIn, vec3(0.12, 0.085, 0.045), smoothstep(0.42, 0.56, leaf + 0.22 - 0.24 * smoothstep(0.7, 2.6, h)) * smoothstep(0.22, 0.5, h));
        float f = 0.05 + 0.95 * pow(1.0 - max(0.0, dot(-eye, n)), 4.0), light = dot(directionalLights[0].color, vec3(0.33)) * 0.3;
        outgoingLight = mix(vec3(0.035, 0.027, 0.016), seenIn * min(1.0, 0.35 + light), f); diffuseColor.a = mix(0.72, 1.0, f) * smoothstep(0.0, 0.16, vDeep + 0.05 * (vnoise(p * 3.0) - 0.5)); }
      outgoingLight = woodAir(`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = diffuseColor.a;');
});

/** Poured concrete, and how much of the sky each point of it gets. */
export const createStairs = (): MeshLambertMaterial => wood('stairs', new MeshLambertMaterial(), {}, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _misc; attribute vec4 _tint; varying float vSky; varying vec3 vTint, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSky = _misc.x; vTint = _tint.rgb * _tint.rgb; vN = normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vSky; varying vec3 vTint, vN;\n${GLSL_TORCH}`)
    .replace('#include <color_fragment>', /* glsl */ `
      vec2 q = abs(vN.y) > 0.6 ? vWorld.xz : vec2(abs(vN.x) > abs(vN.z) ? vWorld.z : vWorld.x, vWorld.y);
      float board = abs(fract(q.y * 1.6) - 0.5), run = vnoise(vec2(q.x * 5.0, q.y * 0.6));
      diffuseColor.rgb = vTint * (0.8 + 0.26 * vnoise(q * 1.7) + 0.14 * (vnoise(q * 23.0) - 0.5)) * mix(0.82, 1.0, smoothstep(0.5, 0.485, board)) * mix(vec3(1.0), vec3(0.6, 0.55, 0.45), smoothstep(0.55, 0.9, run) * 0.7);
      // What grows and what falls gets in as far as the light does.
      float in_ = smoothstep(0.45, 0.85, vSky), bits = vnoise(q * 34.0) * 0.5 + vnoise(q * 9.0) * 0.5;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.1, 0.055), in_ * smoothstep(0.52, 0.72, vnoise(q * 2.3) * 0.7 + 0.3 * vnoise(q * 13.0)) * 0.8);
      if (vN.y > 0.6) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.105, 0.045) * (0.5 + bits), smoothstep(0.06, 0.8, vSky) * smoothstep(0.2, 0.5, bits + 0.2 * vSky) * 0.9);`)
    .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
      reflectedLight.directDiffuse *= smoothstep(0.32, 0.4, vSky);
      reflectedLight.indirectDiffuse = diffuseColor.rgb * vec3(0.5, 0.55, 0.6) * (0.8 + 0.2 * vN.y) * vSky * vSky * (3.0 - 2.0 * vSky);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * (vec3(0.035, 0.03, 0.022) + torchLight(vWorld, vN));`);
});

/** Its own skin, and what little of its own light it has left: in its face, and in what has cracked. */
export const createSunSkin = (source: MeshStandardMaterial, glow: { value: number }, face: boolean): MeshLambertMaterial => {
  const map = source.map!; map.anisotropy = 4;
  return wood(`sun-${face}`, new MeshLambertMaterial({ map, ...(source.normalMap && { normalMap: source.normalMap, normalScale: source.normalScale }), side: face ? DoubleSide : source.side }), { uGlow: glow, uGold: { value: new Color(1, 0.62, 0.2) } }, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow; uniform vec3 uGold;').replace('outgoingLight = woodAir(', /* glsl */ `
      { float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), gold = smoothstep(0.02, 0.2, diffuseColor.r - diffuseColor.b * 1.6);
        // What it gives it gives forwards: the light behind it is only how it reaches everything else.
        vec3 n = inverseTransformDirection(normal, viewMatrix), toEye = normalize(cameraPosition - vWorld);
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.94, 0.84) * uGlow * (0.25 + 1.05 * max(0.0, dot(n, normalize(toEye + vec3(-0.35, 0.55, 0.1)))));
        outgoingLight += diffuseColor.rgb * uGold * uGlow * ${face ? '0.5 * gold' : '1.6 * gold * smoothstep(0.0, 0.12, lum)'}; }
      outgoingLight = woodAir(`);
  });
};
