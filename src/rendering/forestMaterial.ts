import { Color, DoubleSide, MeshLambertMaterial, RepeatWrapping, SRGBColorSpace, type IUniform, type MeshStandardMaterial, type Texture } from 'three';
import { GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

/** Every row ends in the same bright air, long before the trees do. */
const AIR = /* glsl */ `
  uniform vec3 uHaze; uniform float uSeen;
  vec3 woodAir(vec3 c, float d) { return mix(c, uHaze * 1.12, 0.94 * pow(smoothstep(uSeen * 0.28, uSeen, d), 1.25)); }`;
/** How far the trees go, for all of it. */
export const seen: { value: number } = { value: 110 };

type Edit = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, IUniform> }) => void;
const wood = (key: string, m: MeshLambertMaterial, own: Record<string, IUniform>, edit: Edit): MeshLambertMaterial => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uSeen: seen }, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 standing = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          standing = instanceMatrix * standing;
        #endif
        vWorld = (modelMatrix * standing).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${GLSL_NOISE} ${AIR}`)
      .replace('#include <opaque_fragment>', 'outgoingLight = woodAir(outgoingLight, distance(vWorld, cameraPosition));\n#include <opaque_fragment>');
    edit(s);
  };
  m.customProgramCacheKey = () => `wood-${key}`;
  return m;
};
const tiled = (t: Texture, times = 8): Texture => { t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = times; t.needsUpdate = true; return t; };

/** Years of needles, with moss where it is damp. */
export const createLitter = (map: Texture): MeshLambertMaterial => wood('litter', new MeshLambertMaterial(), { uMap: { value: tiled(map) } }, (s) => {
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMap;').replace('#include <color_fragment>', /* glsl */ `
    vec2 p = vWorld.xz; float d = distance(vWorld, cameraPosition);
    vec3 a = texture2D(uMap, p * 0.62).rgb, b = texture2D(uMap, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.21).rgb;
    vec3 lie = mix(a, b, 0.35 + 0.4 * smoothstep(6.0, 30.0, d)) * (0.8 + 0.4 * vnoise(p / 6.7));
    float damp_ = vnoise(p / 5.1) * 0.6 + vnoise(p / 1.7 + 8.0) * 0.28 + vnoise(p * 2.9) * 0.12, moss = smoothstep(0.55, 0.68, damp_);
    vec3 green = mix(vec3(0.05, 0.085, 0.018), vec3(0.14, 0.2, 0.035), vnoise(p * 21.0) * 0.6 + 0.4 * vnoise(p * 57.0));
    lie = mix(vec3(dot(lie, vec3(0.3, 0.6, 0.1))), lie, 0.68);
    diffuseColor.rgb = mix(lie * 1.35, green * vec3(1.0, 0.88, 1.0), moss * 0.8);`);
});

/** `vUv.y` in metres up the trunk. */
export const createBark = (map: Texture): MeshLambertMaterial => wood('bark', new MeshLambertMaterial(), { uMap: { value: tiled(map) } }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tone; varying float vTone; varying vec2 vOn; varying float vUp;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTone = tone; vOn = uv + vec2(tone * 7.3, tone * 3.1); vUp = position.y;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMap; varying float vTone; varying vec2 vOn; varying float vUp;')
    .replace('#include <color_fragment>', /* glsl */ `
      vec4 bark = texture2D(uMap, vOn);
      // Redder and smoother the higher it is, green at the foot.
      diffuseColor.rgb = bark.rgb * mix(vec3(0.86, 0.94, 1.0), vec3(1.3, 0.98, 0.74), smoothstep(3.0, 9.0, vUp)) * (0.8 + 0.45 * vTone);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.1, 0.025), smoothstep(0.75, 0.0, vUp + 0.7 * vnoise(vOn * vec2(9.0, 6.0))) * 0.75);
      diffuseColor.rgb *= 0.45 + 0.55 * smoothstep(-0.05, 0.4, vUp);`)
    .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      {
        // The gaps between the plates are deep enough to have a side of their own.
        float near = 1.0 - smoothstep(6.0, 22.0, vViewPosition.z);
        if (near > 0.0) {
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
          float hx = dFdx(bark.a), hy = dFdy(bark.a);
          normal = normalize(abs(det) * normal - sign(det) * 0.035 * near * (hx * r1 + hy * r2));
        }
      }`);
});

/** Boughs, or ferns: cut out of a picture, moved by the air, and lit through. */
export const createLeaves = (map: Texture, fern: boolean): MeshLambertMaterial => {
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true;
  return wood(`leaves-${fern}`, new MeshLambertMaterial({ map, alphaTest: 0.42, side: DoubleSide }), {}, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tone; varying float vTone; varying float vOut; uniform float uTime, uWindStrength; uniform vec3 uPlayer; varying float vUp;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vTone = tone; vUp = position.y; vOut = uv.x;
        { vec3 at = instanceMatrix[3].xyz; float t = uTime * ${fern ? '1.7' : '0.8'} + at.x * 0.31 + at.z * 0.23, k = uWindStrength * ${fern ? '0.05 * position.y' : '0.0035 * position.y'};
          transformed.x += k * sin(t); transformed.z += k * 0.6 * sin(t * 1.3 + 1.0);
          ${fern ? `vec2 off = (modelMatrix * vec4(at, 1.0)).xz - uPlayer.xz; float near = 1.0 - smoothstep(0.2, 0.9, length(off)); transformed.y *= 1.0 - 0.6 * near;`
                 : 'transformed += normal * 0.012 * uWindStrength * sin(uTime * 2.3 + position.x * 3.0 + position.y * 5.0 + at.x);'} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTone; varying float vUp; varying float vOut;')
      // Far away a thin thing must not wear away to nothing.
      .replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1.0 + 0.35 * max(0.0, log2(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 512.0));\n#include <alphatest_fragment>')
      .replace('#include <color_fragment>', `diffuseColor.rgb *= (0.75 + 0.5 * vTone) * ${fern ? '(0.45 + 0.75 * smoothstep(0.0, 0.5, vUp)) * vec3(0.85, 0.72, 0.62)' : 'mix(0.2, 0.95, smoothstep(0.1, 1.0, vOut)) * mix(0.55, 1.0, smoothstep(7.0, 13.0, vUp)) * vec3(1.0, 0.9, 0.95)'};`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        { vec3 toEye = normalize(cameraPosition - vWorld); vec3 sun = directionalLights[0].direction; vec3 eyeWay = normalize((viewMatrix * vec4(-toEye, 0.0)).xyz);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * 0.16 * (0.4 + pow(max(0.0, dot(eyeWay, sun)), 3.0)); }`);
  });
};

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
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.11, 0.03), in_ * smoothstep(0.52, 0.72, vnoise(q * 2.3) * 0.7 + 0.3 * vnoise(q * 13.0)) * 0.8);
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
