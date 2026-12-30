import { BackSide, Color, DataTexture, DoubleSide, LinearFilter, MeshBasicMaterial, MeshLambertMaterial, RedFormat, RepeatWrapping, SRGBColorSpace, Vector2, Vector3, Vector4, type IUniform, type MeshStandardMaterial, type Texture, type Wrapping } from 'three';
import type { InkLook } from '../config/cel.ts';
import { GLSL_CEL, GLSL_CEL_SUN, swell } from './cel.ts';
import { GLSL_DAWN, dawn } from './lampGlow.ts';
import { GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';
import { WORN, worn } from './worn.ts';

/** Chance, once for each point of a square that goes on for ever: read, and not worked out again at every point of the picture. */
const chances = (): DataTexture => {
  const n = 256, d = new Uint8Array(n * n);
  let s = 90210;
  for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s >>> 24; }
  const t = new DataTexture(d, n, n, RedFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
  return t;
};
const chance = { value: chances() };
/** `GLSL_NOISE`, but for that. */
const NOISE = GLSL_NOISE.replace(/float vnoise[\s\S]*$/, /* glsl */ `uniform sampler2D uChance;
  float vnoise(vec2 p) { vec2 i = floor(p), f = p - i; return textureLod(uChance, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r; }`);
/** Every row ends in the same bright air as is behind it, long before the trees do. */
const AIR = /* glsl */ `${GLSL_DAWN}
  uniform vec3 uHaze, uAir; uniform float uGloom; uniform float uSeen, uVeil; uniform vec4 uEmber, uLantern; uniform vec2 uAsh;
  vec3 warm(vec3 c, vec3 at) { vec3 r = at - uEmber.xyz, l = at - uLantern.xyz; return c * (vec3(1.0, 0.52, 0.13) * uEmber.w / (0.35 + dot(r, r)) + vec3(1.0, 0.6, 0.24) * uLantern.w / (0.25 + dot(l, l))); }
  /** 1 where it is all charcoal. */
  float charred(vec3 at) { return 1.0 - smoothstep(13.0, 34.0, distance(at.xz, uAsh) + 7.0 * (vnoise(at.xz * 0.23) - 0.5)); }
  vec3 woodAir(vec3 c, float d) { vec3 way = (vWorld - cameraPosition) / d; vec4 lit = dawn(way); return mix(c, mix(mix(uHaze * 1.12, vec3(0.69, 0.71, 0.735) * uAir, smoothstep(0.0, 0.6, way.y)), lit.rgb, lit.a), uVeil * pow(smoothstep(uSeen * 0.28, uSeen, d), 1.25)); }`;
/** Bark and stone keep a little of it. */
const FADED = 'c = mix(vec3(l), c, 0.35) * 0.95;';
/** What still burns, for everything round it: where, and how brightly. And the middle of what has burnt already. */
export const ember: { value: Vector4 } = { value: new Vector4(0, -999, 0, 0) };
/** The candle nearest to them, the same way. */
export const lantern: { value: Vector4 } = { value: new Vector4(0, -999, 0, 0) };
export const ash: { value: Vector2 } = { value: new Vector2(1e4, 1e4) };
/** How far the trees go, for all of it. */
export const seen: { value: number } = { value: 110 };
/** How much is left of the light in what lights itself: 1, but at night. */
export const gloom: { value: number } = { value: 1 };
/** How little is left of what is that far away: 1 for nothing at all. */
export const veil: { value: number } = { value: 1 };

type Edit = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, IUniform> }) => void;
/** `grey`: what is left of its colour `c`, of brightness `l`. */
const wood = (key: string, m: MeshLambertMaterial, own: Record<string, IUniform>, edit: Edit, grey = ''): MeshLambertMaterial => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uSeen: seen, uVeil: veil, uEmber: ember, uLantern: lantern, uDawn: dawn, uAsh: ash, uChance: chance, uGloom: gloom, uWorn: worn }, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 standing = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          standing = instanceMatrix * standing;
        #endif
        vWorld = (modelMatrix * standing).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${NOISE} ${AIR}`)
      .replace('#include <opaque_fragment>', 'outgoingLight += warm(diffuseColor.rgb, vWorld);\noutgoingLight = woodAir(outgoingLight, distance(vWorld, cameraPosition));\n#include <opaque_fragment>');
    edit(s);
    if (grey) s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_fragment>', `{ vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.6, 0.1)); ${grey} diffuseColor.rgb = c; }\n#include <lights_lambert_fragment>`);
  };
  m.customProgramCacheKey = () => `wood-${key}`;
  return m;
};
/** Set it up, once: every time costs handing it to the card again. */
const settle = (t: Texture, wrap: Wrapping, times = 8): Texture => { if (t.colorSpace !== SRGBColorSpace || t.wrapS !== wrap || t.anisotropy !== times) { t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = wrap; t.anisotropy = times; t.needsUpdate = true; } return t; };
const tiled = (t: Texture, times = 8): Texture => settle(t, RepeatWrapping, times);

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
    lie = mix(lie, green * vec3(1.0, 0.88, 1.0) * (0.45 + 5.0 * dot(lie, vec3(0.3, 0.6, 0.1))), moss * 0.6);
    // Under water, and as far up the bank as it has been.
    float mud = smoothstep(0.25, 0.75, vKind.w + (vnoise(p * 1.6) - 0.5) * 0.35);
    diffuseColor.rgb = mix(lie, vec3(0.05, 0.04, 0.026) * (0.7 + 0.6 * vnoise(p * 9.0)), mud * 0.92);
    // Ash over charcoal, and what is left of the needles further out.
    float burnt_ = charred(vWorld), flakes = vnoise(p * 7.0) * 0.5 + vnoise(p * 31.0) * 0.5;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.034, 0.031, 0.029), vec3(0.17, 0.155, 0.15), smoothstep(0.5, 0.85, flakes * 0.6 + 0.5 * vnoise(p * 0.8))) * (0.6 + 2.2 * dot(needles, vec3(0.33))), smoothstep(0.1, 0.75, burnt_ + (flakes - 0.5) * 0.4));`);
}, 'float n = vnoise(vWorld.xz * 0.35) * 0.6 + vnoise(vWorld.xz * 2.7) * 0.4; c = mix(vec3(0.34, 0.25, 0.18), vec3(0.2, 0.15, 0.115), n) * (0.35 + l * 3.6); float gone = charred(vWorld); c = mix(c, vec3(0.05, 0.046, 0.044) * (0.4 + l * 13.0), smoothstep(0.1, 0.7, gone + (n - 0.5) * 0.35));');

export type Bark = 'pine' | 'oak' | 'birch' | 'dead';
const SKIN: Record<Bark, string> = {
  // Redder and smoother the higher it is, green at the foot.
  pine: 'bark.rgb * mix(vec3(0.86, 0.94, 1.0), vec3(1.3, 0.98, 0.74), smoothstep(3.0, 9.0, vUp))',
  oak: 'bark.rgb * vec3(0.92, 0.9, 0.84)',
  // White from as high as nothing has rubbed against it.
  birch: 'mix(bark.rgb * vec3(0.42, 0.38, 0.34), bark.rgb * 0.92, smoothstep(0.1, 1.5, vUp + 0.9 * vnoise(vOn * vec2(5.0, 4.0))))',
  dead: 'mix(vec3(dot(bark.rgb, vec3(0.33))), bark.rgb, 0.25) * vec3(1.5, 1.45, 1.36)',
};
/** From how far to how far away, from whoever walks there, each one is drawn like this; and by where what is thin has thinned out, `Until` by `Until`. */
export type Band = { value: Vector4 };
const ALWAYS = (): Band => ({ value: new Vector4(-1, 1e9, 1e9, 1e9) });
/** Where one of many stands, and how far off that is. */
const STANDS = /* glsl */ `
  #ifdef USE_INSTANCING
    mat4 stands = modelMatrix * instanceMatrix;
  #else
    mat4 stands = modelMatrix;
  #endif
  float off_ = distance(stands[3].xz, uPlayer.xz);`;
/** What is low gets smaller from so far away on, each from somewhere else, until it is nothing: nobody sees it begin. Needs `STANDS`. */
const dwindles = (far: Far, each = 'fract(stands[3].x * 7.31 + stands[3].z * 3.17)'): string => `float last_ = uFar * (${far.late ? '0.85 + 0.15' : '0.55 + 0.45'} * ${each}); transformed *= 1.0 - smoothstep(last_ * 0.68, last_, off_);`;
/** How far there is any of it. `late`: it is large enough to be there nearly as far as that, all of it. */
export interface Far { value: number; readonly late?: boolean }
const farKey = (far: Far | null): string => (far ? (far.late ? 'late' : 'far') : '');
/** `vUv.y` in three metres up the trunk. From a `tone` of 2, something hot has held on to it. */
export const createBark = (map: Texture, kind: Bark = 'pine', band: Band = ALWAYS(), far: Far | null = null): MeshLambertMaterial => wood(`bark-${kind}-${farKey(far)}`, new MeshLambertMaterial(), { uMap: { value: tiled(map) }, uBand: band, ...(far && { uFar: far }) }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tone, shade; attribute vec2 rib; uniform vec4 uBand; uniform vec3 uPlayer; uniform float uFar; varying float vTone, vShade, vBurnt; varying vec2 vOn; varying float vUp; varying vec3 vAt, vWay;')
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      ${STANDS}
      vec3 aside_ = vec3(0.0);
      if (rib.x != 0.0) {
        // A ribbon, turned to whoever looks: from there it is as round as the rest.
        mat3 m = mat3(stands); vec3 eye = ((cameraPosition - (stands * vec4(position, 1.0)).xyz) * m) / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
        vec3 side = normalize(cross(normal, eye)), to = normalize(cross(side, normal));
        float gone = rib.y > 1.5 ? uBand.w : rib.y > 0.5 ? uBand.z : 1e9;
        aside_ = side * rib.x * (1.0 - smoothstep(gone * 0.5, gone, off_));
        objectNormal = normalize(to + side * sign(rib.x) * 0.9);
      }`)
    .replace('#include <project_vertex>', '#include <project_vertex>\nif (off_ < uBand.x || off_ >= uBand.y) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed += aside_;
      ${far ? dwindles(far) : ''}
      vBurnt = step(2.0, tone); vTone = tone - 2.0 * vBurnt; vShade = shade; vOn = uv + vec2(vTone * 7.3, vTone * 3.1); vUp = position.y; vAt = position; vWay = objectNormal;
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
      { float c = charred(vWorld); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.019, 0.018) * (0.5 + 1.6 * bark.a), min(1.0, c * 1.3)); }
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
          float hx = texture2D(uMap, vOn + dFdx(vOn)).a - bark.a, hy = texture2D(uMap, vOn + dFdy(vOn)).a - bark.a;
          normal = normalize(max(abs(det), 1e-9) * normal - sign(det) * ${{ pine: '0.035', oak: '0.05', birch: '0.008', dead: '0.025' }[kind]} * near * (hx * r1 + hy * r2));
        }
      }`);
}, FADED);

export type Leaf = 'bramble' | 'needles' | 'fern' | 'plant' | 'straw';
/** Boughs, ferns and flowers: cut out of a picture, moved by the air, and lit through. */
export const createLeaves = (map: Texture, kind: Leaf, band: Band = { value: new Vector4(-2, -1, 1e9, 2e9) }, far: Far | null = null): MeshLambertMaterial => {
  settle(map, map.wrapS);
  const low = kind === 'fern' || kind === 'plant' || kind === 'straw';
  return wood(`leaves-${kind}-${farKey(far)}`, new MeshLambertMaterial({ map, alphaTest: 0.36, alphaToCoverage: true, side: DoubleSide }), { uBand: band, ...(far && { uFar: far }) }, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tone, shade; varying float vTone, vShade, vThere; uniform float uTime, uWindStrength, uFar; uniform vec3 uPlayer; uniform vec4 uBand; varying float vUp;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vTone = tone; vUp = position.y; vShade = shade;
        ${STANDS}
        // One way of drawing it is all there before the other goes.
        vThere = smoothstep(uBand.x, uBand.y, off_) * (1.0 - smoothstep(uBand.z, uBand.w, off_));
        ${far ? /* Straw is the same when whoever walks there is put back. */ dwindles(far, kind === 'straw' ? 'tone' : undefined) : ''}
        { vec3 at = vec3(0.0);
          #ifdef USE_INSTANCING
            at = instanceMatrix[3].xyz;
          #endif
          float t = uTime * ${low ? '1.7' : '0.8'} + at.x * 0.31 + at.z * 0.23, k = uWindStrength * ${low ? '0.05 * position.y' : '0.0035 * position.y'};
          transformed.x += k * sin(t); transformed.z += k * 0.6 * sin(t * 1.3 + 1.0);
          ${low ? `vec2 off = (modelMatrix * vec4(at, 1.0)).xz - uPlayer.xz; float near = 1.0 - smoothstep(0.2, 0.9, length(off)); transformed.y *= 1.0 - 0.6 * near;`
                : `transformed += normal * ${kind === 'bramble' ? '0.03' : '0.012'} * uWindStrength * sin(uTime * 2.3 + position.x * 3.0 + position.y * 5.0 + at.x);`} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTone; varying float vUp, vShade, vThere;')
      // Far away a thin thing must not wear away to nothing.
      .replace('#include <alphatest_fragment>', `diffuseColor.a *= vThere * (1.0 + 0.35 * max(0.0, log2(max(fwidth(vMapUv.x), fwidth(vMapUv.y)) * 1024.0)));\n#include <alphatest_fragment>`)
      .replace('#include <color_fragment>', `diffuseColor.rgb *= ${{
        fern: '(0.75 + 0.5 * vTone) * (0.45 + 0.75 * smoothstep(0.0, 0.5, vUp)) * vec3(0.85, 0.72, 0.62)',
        plant: '(0.72 + 0.35 * vTone) * vShade * vec3(0.7, 0.7, 0.64)',
        straw: '(0.72 + 0.35 * vTone) * vShade',
        needles: '(0.75 + 0.5 * vTone) * vShade * vec3(1.0, 0.9, 0.95)',
        bramble: 'vShade * mix(vec3(0.72, 0.84, 0.74), vec3(1.0), smoothstep(0.0, 0.55, vTone))',
      }[kind]};`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        { vec3 toEye = normalize(cameraPosition - vWorld); vec3 sun = directionalLights[0].direction; vec3 eyeWay = normalize((viewMatrix * vec4(-toEye, 0.0)).xyz);
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * ${kind === 'bramble' ? '0.24' : '0.16'} * (0.4 + pow(max(0.0, dot(eyeWay, sun)), 3.0)); }`);
  }, kind === 'straw' ? 'c = l * mix(vec3(1.75, 1.3, 0.78), vec3(1.5, 1.25, 0.95), vTone);' : 'c = mix(vec3(l), c, 0.22) * vec3(0.95, 0.88, 0.74);');
};

/** Stone, sawn wood, mushrooms: a colour of their own, and moss on whatever looks up. */
export const createSolid = (far: Far | null = null): MeshLambertMaterial => wood(`solid-${farKey(far)}`, new MeshLambertMaterial(), { ...(far && { uFar: far }) }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shade; attribute vec4 tint; uniform vec3 uPlayer; uniform float uFar; varying float vShade; varying vec4 vTint; varying vec3 vAt, vN;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vShade = shade; vTint = tint; vAt = position; vN = normal;
      ${far ? STANDS + dwindles(far) : ''}
      #ifdef USE_INSTANCING
        vAt += fract(instanceMatrix[3].xyz * 0.37) * 9.0; vN = normalize(mat3(instanceMatrix) * normal);
      #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade; varying vec4 vTint; varying vec3 vAt, vN;').replace('#include <color_fragment>', /* glsl */ `
    vec3 q = vAt * 2.3; float grain = vnoise(q.xz * 3.0 + q.y * 2.0) * 0.5 + vnoise(q.xy * 8.0 + q.z * 3.0) * 0.3 + vnoise(q.zy * 23.0) * 0.12 + (vnoise(q.xy * 61.0 + q.z * 47.0) * 0.6 + vnoise(q.zx * 140.0 + q.y * 90.0) * 0.4) * 0.35 * (1.0 - smoothstep(3.0, 14.0, vViewPosition.z)), rough_ = min(1.0, vTint.a * 2.0);
    diffuseColor.rgb = vTint.rgb * mix(1.0, 0.6 + 0.75 * grain, rough_) * vShade;
    float lichen = smoothstep(0.62, 0.7, vnoise(q.xz * 1.7 + q.y) * 0.7 + 0.3 * grain) * vTint.a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.33), lichen * 0.45);
    float moss = smoothstep(0.3, 0.62, vN.y * 0.75 + (vnoise(q.xz * 1.1 + 3.0) - 0.4) * 0.8) * vTint.a;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.08, 0.018), vec3(0.13, 0.19, 0.035), vnoise(vAt.xz * 19.0)), moss * 0.9);`)
    .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
      if (rough_ > 0.5 && vViewPosition.z < 16.0) {
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx), ax = dFdx(vAt), ay = dFdy(vAt); float det = dot(dx, r1);
        #define PITS(p) (vnoise(p.xz * 9.0 + p.y * 7.0) * 0.6 + vnoise(p.zy * 27.0 + p.x * 21.0) * 0.3 + vnoise(p.xy * 71.0 + p.z * 60.0) * 0.1)
        float h0 = PITS(vAt), hx = PITS((vAt + ax)) - h0, hy = PITS((vAt + ay)) - h0;
        normal = normalize(max(abs(det), 1e-9) * normal - sign(det) * 0.045 * (1.0 - smoothstep(7.0, 16.0, vViewPosition.z)) * (hx * r1 + hy * r2));
      }`);
}, FADED);

/** What somebody has drawn, on whatever is there: chalk on bark or on a plank, or a sheet of paper. In the same light as that. */
export const createDrawn = (map: Texture, paper = false): MeshLambertMaterial => wood('drawn', new MeshLambertMaterial({ map, side: DoubleSide, transparent: !paper, depthWrite: paper, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), {}, () => {});

/** What was painted in Blender, all of it: `map` and how rough it is. */
export const createMade = (map: Texture, normalMap: Texture): MeshLambertMaterial => { for (const t of [map, normalMap]) { t.anisotropy = 8; t.needsUpdate = true; } return wood('made', new MeshLambertMaterial({ map, normalMap, side: DoubleSide }), {}, () => {}); };

/** What has its light painted on it, `fade` of it already gone into the mist. `lit`: how much of the day there is where it is. Without a picture it is nearly black. */
export const createLit = (map: Texture | null, lit: { value: number } = { value: 1 }): MeshBasicMaterial => {
  if (map) { map.anisotropy = 8; map.needsUpdate = true; }
  return wood(`lit-${map !== null}`, new MeshBasicMaterial(map ? { map, side: DoubleSide } : { color: 0x050506 }) as unknown as MeshLambertMaterial, { uLit: lit }, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fade; varying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; uniform float uLit;').replace('outgoingLight = woodAir(', 'outgoingLight = mix(outgoingLight * uLit, uHaze * uGloom * (0.35 + 0.65 * uLit), vFade);\n      outgoingLight = woodAir(');
  }) as unknown as MeshBasicMaterial;
};

/** Still, dark, and full of whatever stands round it. `low`: how far it has gone down. */
export const createWater = (low = { value: 0 }): MeshLambertMaterial => wood('water', new MeshLambertMaterial({ transparent: true, depthWrite: false }), { uLow: low }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOver; varying float vDeep; uniform float uLow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOver = position.xz; vDeep = uv.x - uLow;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vOver; varying float vDeep; uniform float uTime, uWindStrength; uniform vec3 uPlayer;')
    .replace('outgoingLight = woodAir(', /* glsl */ `
      { vec2 p = vOver; float t = uTime * 0.35, k = 0.012 + 0.02 * uWindStrength; vec2 w = vec2(vnoise(p * 1.9 + t) - 0.5, vnoise(p * 2.1 - t + 9.0) - 0.5);
        // Round whoever stands in it.
        vec2 away = vWorld.xz - uPlayer.xz; float l = length(away), ring = sin(l * 9.0 - uTime * 5.0) * exp(-l * 0.9) * 0.06; w = w * k * 2.0 + away / max(l, 0.1) * ring;
        vec3 eye = normalize(vWorld - cameraPosition), n = normalize(vec3(w.x, 1.0, w.y)), r = reflect(eye, n);
        // The trunks on the other side, the crowns over them, and what is left of the sky.
        float a = atan(r.z, r.x), h = r.y / max(0.05, length(r.xz)), trunks = smoothstep(0.52, 0.7, vnoise(vec2(a * 26.0, 0.5)) * 0.75 + vnoise(vec2(a * 71.0, 4.5)) * 0.35), leaf = vnoise(vec2(a * 17.0, h * 7.0)) * 0.6 + vnoise(vec2(a * 43.0, h * 19.0)) * 0.4;
        vec3 sky = mix(uHaze, uHaze * vec3(0.85, 0.88, 0.92), smoothstep(0.2, 1.4, h)), seenIn = mix(sky, vec3(0.05, 0.04, 0.03), trunks * smoothstep(0.75, 0.35, h));
        seenIn = mix(seenIn, vec3(0.05, 0.055, 0.045), 0.6 * smoothstep(0.42, 0.56, leaf + 0.12 - 0.24 * smoothstep(0.7, 2.6, h)) * smoothstep(0.22, 0.5, h));
        float f = 0.05 + 0.95 * pow(1.0 - max(0.0, dot(-eye, n)), 4.0), light = dot(directionalLights[0].color, vec3(0.33)) * 0.3;
        outgoingLight = mix(vec3(0.016, 0.02, 0.011), seenIn * min(1.0, 0.35 + light), f); diffuseColor.a = mix(0.72, 1.0, f) * smoothstep(0.0, 0.16, vDeep + 0.05 * (vnoise(p * 3.0) - 0.5)); }
      outgoingLight = woodAir(`).replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = diffuseColor.a;');
});

/** Poured concrete, and how much of the sky each point of it gets. */
export const createStairs = (): MeshLambertMaterial => poured('stairs', { value: new Vector3() });
/** The same, drier, and with more of the day in it. `from`: where its middle is, so that it is the same in both of its worlds. */
export const createPass = (from: { value: Vector3 }): MeshLambertMaterial => poured('pass', from);
const poured = (key: 'stairs' | 'pass', from: { value: Vector3 }): MeshLambertMaterial => wood(key, new MeshLambertMaterial(), { uFrom: from }, (s) => {
  if (key === 'pass') s.fragmentShader = s.fragmentShader.replace('void main() {', `${WORN}\nvoid main() {`);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _misc; attribute vec4 _tint; varying float vSky; varying vec3 vTint, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSky = _misc.x; vTint = _tint.rgb * _tint.rgb; vN = normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vSky; varying vec3 vTint, vN; uniform vec3 uFrom;\n${GLSL_TORCH}`)
    .replace('#include <color_fragment>', /* glsl */ `
      vec3 o = vWorld - uFrom; vec2 q = abs(vN.y) > 0.6 ? o.xz : vec2(abs(vN.x) > abs(vN.z) ? o.z : o.x, o.y);
      float board = abs(fract(q.y * 1.6) - 0.5), run = vnoise(vec2(q.x * 5.0, q.y * 0.6));
      diffuseColor.rgb = vTint * (0.8 + 0.26 * vnoise(q * 1.7) + 0.14 * (vnoise(q * 23.0) - 0.5)) * mix(0.82, 1.0, smoothstep(0.5, 0.485, board)) * mix(vec3(1.0), vec3(0.6, 0.55, 0.45), smoothstep(0.55, 0.9, run) * 0.7);
      // What grows and what falls gets in as far as the light does.
      float in_ = smoothstep(0.45, 0.85, vSky), bits = vnoise(q * 34.0) * 0.5 + vnoise(q * 9.0) * 0.5;
      ${key === 'pass' ? `diffuseColor.rgb = vTint * vec3(0.95, 0.92, 0.86) * (0.72 + 0.5 * cloudy(q * 1.1)) * mix(0.82, 1.0, smoothstep(0.5, 0.485, board)) * mix(vec3(1.0), vec3(0.55, 0.48, 0.38), smoothstep(0.5, 0.75, run) * 0.55);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.115, 0.08), smoothstep(0.52, 0.68, cloudy(q * 0.8 + 5.0)) * 0.55); diffuseColor.rgb *= 1.0 - 0.6 * cracks(q * 0.7, 0.5);`
    : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.08, 0.055), in_ * smoothstep(0.52, 0.72, vnoise(q * 2.3) * 0.7 + 0.3 * vnoise(q * 13.0)) * 0.8);'}
      if (vN.y > 0.6) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.1, 0.065) * (0.5 + bits), smoothstep(0.06, 0.8, vSky) * smoothstep(0.2, 0.5, bits + 0.2 * vSky) * 0.9);`)
    .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
      reflectedLight.directDiffuse *= smoothstep(0.32, 0.4, vSky);
      reflectedLight.indirectDiffuse = diffuseColor.rgb * vec3(0.5, 0.55, 0.6) * (0.8 + 0.2 * vN.y) * ${key === 'pass' ? '1.15 * vSky' : 'vSky * vSky * (3.0 - 2.0 * vSky)'};
      reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.035, 0.03, 0.022);
      reflectedLight.indirectDiffuse *= uGloom;
      reflectedLight.indirectDiffuse += diffuseColor.rgb * torchLight(vWorld, vN);`);
});

/** Old asphalt, cracked right through, with whatever has blown over it. */
const ASPHALT = /* glsl */ `${WORN}
  vec3 asphalt(vec2 q, float near) {
    float grit = soft(q * 41.0) * 0.6 + soft(q * 97.0) * 0.4, crack = cracks(q * 0.5, 0.36);
    if (near > 0.0) crack = max(crack, cracks(q * 2.3, 0.47) * near);
    vec3 c = vec3(0.128, 0.12, 0.112) * (0.72 + 0.45 * cloudy(q * 0.5) + 0.35 * (grit - 0.5) * near);
    c = mix(c, vec3(0.2, 0.17, 0.135), smoothstep(0.46, 0.68, cloudy(q * 0.4 + 9.0)) * 0.8);
    return mix(c, vec3(0.05, 0.043, 0.035), crack * 0.85);
  }`;
/** What is left of a road where the wood has come over it. Its sides have crumbled away. */
export const createAsphalt = (from: { value: Vector3 }): MeshLambertMaterial => wood('asphalt', new MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), { uFrom: from }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vIn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = uv;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 vIn; uniform vec3 uFrom;\n${ASPHALT}\nvoid main() {`).replace('#include <color_fragment>', /* glsl */ `
    vec2 q = vWorld.xz - uFrom.xz; float side = min(min(vIn.y, 1.0 - vIn.y) * 3.8, vIn.x * 5.0), worn = side - 0.75 * vnoise(q * 1.3 + 5.0) - 0.25 * vnoise(q * 5.0);
    if (worn < 0.0) discard;
    diffuseColor.rgb = mix(vec3(0.075, 0.06, 0.045), asphalt(q, 1.0), smoothstep(0.0, 0.12, worn));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.145, 0.1) * (0.4 + 0.9 * vnoise(q * 17.0)), smoothstep(0.5, 0.68, vnoise(q * 0.9 + 30.0) * 0.6 + 0.4 * vnoise(q * 3.3)) * 0.8);`);
});

const g = (n: number): string => n.toFixed(3);
export interface Ways { road: { z: number; half: number; x0: number; x1: number }; court: { x0: number; x1: number; z0: number; z1: number }; hub: { x: number; z: number }; span: number }
/** Dust, dead grass that lies flat, and earth that has not been wet for years. A road goes over it, as far as the door. */
export const createPlain = (leaves: Texture, { road, court, hub, span }: Ways): MeshLambertMaterial => wood('plain', new MeshLambertMaterial(), { uFall: { value: tiled(leaves) }, uPut: put }, (s) => {
  s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D uFall; uniform vec2 uPut;\n${ASPHALT}
    float rect(vec2 p, vec2 a, vec2 b) { vec2 d = min(p - a, b - p); return min(d.x, d.y); }
void main() {`).replace('#include <color_fragment>', /* glsl */ `
    vec2 p = vWorld.xz - uPut, w = mod(vWorld.xz - vec2(${g(hub.x)}, ${g(hub.z)}) + ${g(span / 2)}, ${g(span)}) - ${g(span / 2)} + vec2(${g(hub.x)}, ${g(hub.z)});
    float d = distance(vWorld, cameraPosition), near = 1.0 - smoothstep(5.0, 24.0, d), wide = cloudy(p / 15.0), fine = cloudy(p * 1.7);
    // Straw that lies whichever way the wind left it.
    float lie = soft(p / 4.0) * 3.0; vec2 along = mat2(cos(lie), sin(lie), -sin(lie), cos(lie)) * p; float straw = soft(along * vec2(5.0, 47.0)) * 0.55 + soft(along.yx * vec2(4.0, 39.0) + 7.0) * 0.45;
    vec3 grass = mix(vec3(0.15, 0.115, 0.08), vec3(0.3, 0.245, 0.165), mix(0.5, straw, near) * 0.75 + 0.25 * fine), dust = vec3(0.245, 0.2, 0.158) * (0.72 + 0.5 * fine);
    float bare = smoothstep(0.44, 0.6, wide + (fine - 0.5) * 0.35), shrunk = near * smoothstep(0.55, 0.66, wide);
    if (shrunk > 0.0) dust *= 1.0 - 0.6 * shrunk * (1.0 - smoothstep(0.02, 0.07 + fwidth(p.x) * 2.0, pieces(p * 3.1 + 0.16 * grain(p * 5.0))));
    vec3 c = mix(grass, dust, bare) * (0.84 + 0.3 * soft(p / 31.0));
    float in_ = max(rect(w, vec2(${g(road.x0 - 0.5)}, ${g(road.z - road.half)}), vec2(${g(road.x1 + 0.3)}, ${g(road.z + road.half)})), rect(w, vec2(${g(court.x0)}, ${g(court.z0)}), vec2(${g(court.x1)}, ${g(court.z1)})));
    float worn = in_ + 0.6 - 1.5 * cloudy(p * 0.9 + 5.0);
    if (worn > 0.0) {
    vec3 paved = asphalt(w, near);
    // Squares that somebody chalked, and nobody has hopped along since.
    { vec2 h = (w - vec2(-63.0, 35.2)) / 0.42; float line = 9.0; for (int k = 0; k < 8; k++) { float row = float(k) * 1.05; if (k == 3 || k == 6) { vec2 e = abs(h - vec2(row, 0.0)) - vec2(0.5, 1.0); line = min(line, min(abs(max(e.x, e.y)), max(abs(h.y), abs(h.x - row) - 0.5))); } else { vec2 e = abs(h - vec2(row, 0.0)) - 0.5; line = min(line, abs(max(e.x, e.y))); } }
      paved = mix(paved, vec3(0.5, 0.48, 0.44), (1.0 - smoothstep(0.03, 0.06, line)) * smoothstep(0.35, 0.6, soft(w * 7.0)) * 0.55); }
    c = mix(c, paved, smoothstep(0.0, 0.1, worn) * (1.0 - 0.85 * smoothstep(0.55, 0.68, cloudy(p * 0.4 + 40.0))));
    }
    // Leaves, from trees that are not there any more, where something stops them.
    float drift = smoothstep(0.58, 0.72, cloudy(p * 0.3 + 60.0));
    if (drift > 0.0) { vec3 l = texture2D(uFall, p * 0.44).rgb; c = mix(c, mix(vec3(dot(l, vec3(0.3, 0.6, 0.1))), l, 0.35) * vec3(1.05, 0.88, 0.7), drift * 0.7); }
    diffuseColor.rgb = c;`);
});

/** Which of them a face of the building is, in the third number of each point. */
export const WALL = { plaster: 0, glass: 1, frame: 2, roof: 3, boards: 4, bricks: 5 } as const;
/** The outside of the school: plaster coming off its bricks, and the water that has run down it. */
export const createFacade = (through = false): MeshLambertMaterial => wood('facade', new MeshLambertMaterial({ transparent: through }), {}, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _misc; attribute vec3 _tint; varying vec4 vIs; varying vec3 vTint, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIs = _misc; vTint = _tint * _tint; vN = normal;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec4 vIs; varying vec3 vTint, vN;${WORN}
    vec3 bricks(vec2 q) { q /= vec2(0.24, 0.078); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0); vec2 c = floor(q), e = abs(fract(q) - 0.5); float f_ = max(fwidth(q.x), fwidth(q.y)), j = max(smoothstep(0.47 - f_ * 0.3, 0.485, e.x), smoothstep(0.42 - f_, 0.46, e.y)); return mix(mix(vec3(0.23, 0.115, 0.075), vec3(0.34, 0.18, 0.12), hash12(c)), vec3(0.3, 0.275, 0.24), mix(j, 0.22, smoothstep(0.4, 1.4, f_))); }\nvoid main() {`)
    .replace('#include <color_fragment>', /* glsl */ `
    int is = int(vIs.z + 0.5); vec2 q = abs(vN.y) > 0.6 ? vWorld.xz : vec2(abs(vN.x) > abs(vN.z) ? vWorld.z : vWorld.x, vWorld.y + 200.0);
    float broad = cloudy(q * 0.55 + 11.0), shine = 0.0;
    diffuseColor.rgb = vTint;
    if (is == ${WALL.plaster}) {
      float run = soft(vec2(q.x * 3.1, q.y * 0.22 + 4.0)) * 0.6 + soft(vec2(q.x * 11.0, q.y * 0.5)) * 0.4, foot = smoothstep(1.5, -0.1, q.y - 0.9 * soft(vec2(q.x * 0.9, 2.0)));
      diffuseColor.rgb *= 0.82 + 0.3 * broad + 0.1 * (soft(q * 37.0) - 0.5);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.45, 0.38), smoothstep(0.52, 0.85, run) * 0.75) * mix(vec3(1.0), vec3(0.62, 0.55, 0.46), foot);
      float off = broad + 0.13 * foot, lip = smoothstep(0.625, 0.64, off), gone = smoothstep(0.64, 0.645, off);
      diffuseColor.rgb *= mix(1.0, 0.72, lip);
      if (gone < 1.0) diffuseColor.rgb *= 1.0 - 0.6 * cracks(q * 0.42, 0.47) * (1.0 - gone);
      if (gone > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, bricks(q) * (0.8 + 0.4 * broad), gone);
    } else if (is == ${WALL.bricks}) diffuseColor.rgb = bricks(q) * (0.75 + 0.45 * broad);
    else if (is == ${WALL.roof}) diffuseColor.rgb *= 0.7 + 0.5 * broad;
    else if (is == ${WALL.boards}) { float b = q.y * 5.5 + 0.12 * sin(q.x * 2.0 + vIs.w * 9.0), k = floor(b); diffuseColor.rgb *= (0.65 + 0.5 * hash12(vec2(k, vIs.w * 31.0))) * (0.8 + 0.4 * soft(vec2(q.x * 3.0, q.y * 60.0))) * mix(0.25, 1.0, smoothstep(0.0, 0.07, fract(b))); }
    else if (is == ${WALL.frame}) diffuseColor.rgb *= 0.6 + 0.7 * soft(q * vec2(9.0, 3.0));
    else {
      // Nothing behind it but dark. Some of it has been broken, and what is left holds the sky.
      vec2 c = floor(q / vec2(0.8, 1.0)), h = fract(q / vec2(0.8, 1.0)) - 0.5; float seed = hash12(c + vIs.w * 57.0), angle = atan(h.y, h.x), hole = step(seed, 0.3) * step(length(h), 0.2 + 0.22 * soft(vec2(angle * 2.7 + seed * 40.0, seed * 9.0)) + 0.1 * abs(fract(angle * 1.9) - 0.5));
      shine = 1.0 - hole; diffuseColor.rgb = vec3(0.012, 0.013, 0.014);
    }`)
    .replace('outgoingLight = woodAir(', /* glsl */ `if (shine > 0.0) { vec3 eye = normalize(vWorld - cameraPosition), r = reflect(eye, vN); float f_ = 0.08 + 0.9 * pow(1.0 - max(0.0, dot(-eye, vN)), 4.0); outgoingLight = mix(outgoingLight, uHaze * (0.75 + 0.5 * smoothstep(0.0, 0.5, r.y)), f_ * shine) + vec3(0.03, 0.028, 0.025) * smoothstep(0.35, 0.8, broad) * shine; }
      outgoingLight = woodAir(`);
});

/** Its own skin, and what little of its own light it has left: in its face, and in what has cracked. */
/** What has become of it: how far it has burnt out, how much burns under the skin meanwhile, and its face at the end; and to begin with, how much of that is still there, and its face then. */
export interface Worn { worn: { value: number }; burn: { value: number }; map: Texture | null; kind: { value: number }; /** How far its eyes have opened, and its nose come out. */ eyes: { value: number }; first: Texture | null }
const WHOLE: Worn = { worn: { value: 0 }, burn: { value: 0 }, map: null, kind: { value: 0 }, eyes: { value: 1 }, first: null };
export const createSunSkin = (source: MeshStandardMaterial | MeshLambertMaterial, glow: { value: number }, face: boolean, state = WHOLE): MeshLambertMaterial => {
  const map = source.map!, last = face ? state.map : null, first = face ? state.first : null; map.anisotropy = 4;
  if (last) { last.colorSpace = SRGBColorSpace; last.anisotropy = 4; }
  if (first) { first.colorSpace = SRGBColorSpace; first.anisotropy = 4; }
  return wood(`sun-${face}-${last !== null}-${first !== null}`, new MeshLambertMaterial({ map, ...(source.normalMap && { normalMap: source.normalMap, normalScale: source.normalScale }), side: face ? DoubleSide : source.side }), { uGlow: glow, uGold: { value: new Color(1, 0.62, 0.2) }, uWorn: state.worn, uBurn: state.burn, ...(last && { uLast: { value: last } }), ...(first && { uFirst: { value: first }, uKind: state.kind, uEyes: state.eyes }) }, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
      float burning = 0.0, looks = 0.0, plain = 0.0, lit_ = 0.0;
      { const vec3 L = vec3(0.3, 0.6, 0.1); float lum = dot(diffuseColor.rgb, L);
      ${last ? /* glsl */ `
        // Spot for spot the same painting: where the last one is dark and this is not, it has cracked, and that goes first.
        vec2 at = vec2(vMapUv.x, 1.0 - vMapUv.y); vec3 end = texture2D(uLast, at).rgb;
        ${first ? /* glsl */ `// To begin with there is nothing on it but a mouth. Then two holes, as wide as what has made them and no rounder, what runs down out of them, and a nose between them.
        vec3 none = texture2D(uFirst, at).rgb; vec2 e1 = vMapUv - vec2(0.359, 0.418), e2 = vMapUv - vec2(0.648, 0.389);
        float r1 = length(e1), r2 = length(e2), torn = 0.003 * (r1 < r2 ? sin(atan(e1.y, e1.x) * 5.0 + 1.0) + 0.6 * sin(atan(e1.y, e1.x) * 2.0) : sin(atan(e2.y, e2.x) * 4.0) + 0.7 * sin(atan(e2.y, e2.x) * 3.0 + 2.0)) * smoothstep(0.0, 0.2, uEyes);
        float there = smoothstep(0.36, 0.3, distance(vMapUv, vec2(0.5, 0.42))), blank = uEyes >= 1.0 ? 0.0 : (1.0 - smoothstep(0.75, 1.0, uEyes)) * (1.0 - smoothstep(-0.006, 0.0, uEyes * 0.125 - 0.002 + torn - min(r1, r2)) * step(1e-4, uEyes)) * there; plain = max(blank, uKind * there);
        diffuseColor.rgb = mix(diffuseColor.rgb, none, max(uKind, blank)); lum = dot(diffuseColor.rgb, L); end = mix(end, none * vec3(0.62, 0.58, 0.55), blank);
        // Round the edge of them, while it is new, it still burns; and it has run down its face ever since.
        float hole = uEyes * 0.125 + torn, fresh = step(1e-4, uEyes) * (1.0 - smoothstep(0.7, 1.0, uEyes)), rim = exp(-pow((min(r1, r2) - hole) / 0.006, 2.0)) * fresh, runs = 0.0;
        for (int i = 0; i < 5; i++) { float k = float(i); vec2 from = i < 3 ? e1 + vec2(0.021 - 0.02 * k, 0.0) : e2 + vec2(0.012 - 0.022 * (k - 3.0), 0.0); from.x += 0.004 * sin(from.y * 60.0 + k * 2.0);
          float far = (0.07 + 0.05 * fract(k * 0.62 + 0.3)) * smoothstep(0.12, 0.95, uEyes - 0.06 * fract(k * 0.37)); runs = max(runs, smoothstep(0.0052, 0.0024, abs(from.x) + 0.0018 * step(far * 0.9, from.y)) * step(0.0, from.y) * smoothstep(far, far - 0.006, from.y)); }
        runs *= (1.0 - uKind) * there * smoothstep(0.6, 1.0, min(r1, r2) / min(hole, 0.03));` : ''} float dark = dot(end, L);
        burning = smoothstep(0.075, 0.012, dark) * smoothstep(0.05, 0.2, lum) * smoothstep(0.1, 0.2, dot(texture2D(uLast, at, 4.0).rgb, L));
        diffuseColor.rgb = mix(diffuseColor.rgb, end, clamp(uWorn * (1.0 + 0.9 * burning), 0.0, 1.0));
        ${first ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.009, 0.005), runs * 0.92); lit_ = rim; diffuseColor.rgb *= mix(0.03, 1.0, step(1e-6, length(fwidth(vMapUv))));' : ''}
        // All of the inside of the mouth is one spot in the dark of an eye: it is dark before there is one, and it does not look.
        // However far off, they are never too small to be made out.
        float eye_ = max(0.0075, 1.3 * min(0.03, length(fwidth(vMapUv)))); looks = smoothstep(eye_, eye_ * 0.47, min(distance(vMapUv, vec2(0.359, 0.418)), distance(vMapUv, vec2(0.648, 0.389)))) * smoothstep(0.6, 1.0, uWorn) * step(1e-6, length(fwidth(vMapUv)));`
    : /* glsl */ `
        // The gold goes to char, and what is left between is what burns.
        float gold = smoothstep(0.02, 0.2, diffuseColor.r - diffuseColor.b * 1.6), deep = dot(texture2D(map, vMapUv, 5.0).rgb, L);
        burning = gold * smoothstep(0.0, -0.09, lum - deep) * 0.8;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012) + vec3(0.36, 0.33, 0.31) * lum * smoothstep(0.02, 0.5, lum), clamp(uWorn * 1.6, 0.0, 0.94));`} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${GLSL_CEL_SUN}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifdef USE_NORMALMAP
        normal = normalize(mix(nonPerturbedNormal, normal, 0.3));
      #endif`);
    // What is modelled of them is not to be seen either: there it is only round.
    if (first) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRound;').replace('#include <skinnormal_vertex>', /* glsl */ `#include <skinnormal_vertex>
        { vec3 dome = vec3((vMapUv.x - 0.5) * 1.3, (0.42 - vMapUv.y) * 1.3, 1.0);
        #ifdef USE_SKINNING
          dome = (skinMatrix * vec4(dome, 0.0)).xyz;
        #endif
        vRound = normalMatrix * dome; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, normalize(vRound), plain));');
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uGlow, uWorn, uBurn, uTime; uniform vec3 uGold; ${GLSL_CEL} ${last ? 'uniform sampler2D uLast;' : ''} ${first ? 'varying vec3 vRound; uniform sampler2D uFirst; uniform float uKind, uEyes;' : ''}`).replace('outgoingLight = woodAir(', /* glsl */ `
      { float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), gold = smoothstep(0.02, 0.2, diffuseColor.r - diffuseColor.b * 1.6);
        // What it gives it gives forwards: the light behind it is only how it reaches everything else.
        vec3 n = inverseTransformDirection(normal, viewMatrix), toEye = normalize(cameraPosition - vWorld);
        outgoingLight += diffuseColor.rgb * mix(vec3(1.0, 0.94, 0.84), vec3(0.95, 1.0, 1.04), uWorn) * uGlow * mix(0.45, 1.15, celStep(dot(n, normalize(toEye + vec3(-0.35, 0.55, 0.1))), 0.42));
        outgoingLight += diffuseColor.rgb * uGold * uGlow * (1.0 - uWorn) * ${face ? '0.5 * gold' : '1.6 * gold * smoothstep(0.0, 0.12, lum)'};
        outgoingLight += vec3(1.5, 0.34, 0.04) * (burning * uBurn + lit_ * 1.4) * (0.75 + 0.25 * sin(uTime * 2.1 + vWorld.y * 3.0)) + looks * 1.6; }
      outgoingLight = woodAir(`);
  });
};

/** The line round whoever is in the wood: it goes into the same air as they do. */
export const createWoodInk = (look: InkLook): MeshLambertMaterial => wood('ink', new MeshLambertMaterial({ color: new Color(...look.colour), side: BackSide }), {}, (s) => swell(s, look));
