import {
  Color, DoubleSide, MeshLambertMaterial, ShaderMaterial, Vector3,
  type DataTexture, type IUniform, type Material, type Texture,
} from 'three';
import { HOUSE } from '../world/hills/houseSite.ts';
import { SITE } from '../world/hills/site.ts';
import { GLSL_AIR, GLSL_CLOUD_SHADE, GLSL_NOISE, GLSL_SURFACES, GLSL_TORCH, MAX_BLOBS, glslSoil, shared } from './shared.ts';

type Uniforms = Record<string, IUniform>;

/** Extend a Lambert material in place. Keeps three's lights and shadows; replaces the look. */
const extend = (
  material: MeshLambertMaterial, key: string, uniforms: Uniforms,
  edit: (s: { vertexShader: string; fragmentShader: string }) => void,
): MeshLambertMaterial => {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    edit(s);
  };
  material.customProgramCacheKey = () => key;
  return material;
};

const OUT = '#include <opaque_fragment>';
const DIFFUSE = '#include <color_fragment>';
const LIGHTS_END = '#include <lights_fragment_end>';

/** The lawn: every colour decision about grass seen from more than a few steps away is here. */
export const createTerrainMaterial = (grass: Texture, size: number, blobs: boolean): MeshLambertMaterial =>
  extend(new MeshLambertMaterial(), `terrain-${blobs}`, { ...shared, uGrass: { value: grass } }, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vWorld;
        uniform sampler2D uGrass;
        uniform vec3 uPlayer;
        uniform vec4 uBlobs[${MAX_BLOBS}];
        ${GLSL_NOISE} ${GLSL_AIR} ${GLSL_CLOUD_SHADE} ${glslSoil(size)}`)
      .replace(DIFFUSE, /* glsl */ `
        // No lawn indoors, and none over the stairs.
        if (abs(vWorld.x) < ${(HOUSE.x - 0.1).toFixed(2)} && vWorld.z > ${(HOUSE.back + 0.1).toFixed(2)} && vWorld.z < ${(HOUSE.front - 0.1).toFixed(2)}) discard;
        float eyeDist = distance(vWorld, cameraPosition);
        vec2 wp = vWorld.xz;
        float broad = vnoise(wp / 62.0) * 0.6 + vnoise(wp / 23.0 + 4.0) * 0.4;
        float fine = vnoise(wp / 5.3);
        vec3 detail = texture2D(uGrass, wp * 0.42).rgb;
        vec3 far = texture2D(uGrass, wp * 0.061 + 0.37).rgb;
        float lum = mix(detail.g, 0.5, smoothstep(12.0, 70.0, eyeDist));
        float lumFar = mix(far.g, 0.5, smoothstep(120.0, 600.0, eyeDist));
        vec3 deep = vec3(0.052, 0.19, 0.02), lime = vec3(0.2, 0.4, 0.04);
        vec3 lawn = mix(deep, lime, smoothstep(0.2, 0.85, broad * 0.72 + fine * 0.28));
        lawn *= 0.45 + lum * 0.72 + lumFar * 0.38;
        float grain = vnoise(wp * 3.1) * 0.6 + vnoise(wp * 9.7) * 0.4;
        float open_ = smoothstep(0.3, 0.7, soil(wp).y + (grain - 0.5) * 0.35);
        vec3 earth = mix(vec3(0.36, 0.24, 0.11), vec3(0.62, 0.47, 0.25), grain) * (0.82 + 0.3 * lum);
        diffuseColor.rgb = mix(lawn, earth, open_);`)
      .replace(LIGHTS_END, /* glsl */ `${LIGHTS_END}
        {
          float shade = cloudShade(vWorld.xz);
          ${blobs ? /* glsl */ `
          float away = smoothstep(34.0, 46.0, distance(vWorld.xz, uPlayer.xz));
          if (away > 0.0) for (int i = 0; i < ${MAX_BLOBS}; i++) {
            vec4 b = uBlobs[i];
            if (b.z <= 0.0) continue;
            vec2 d = (vWorld.xz - b.xy) / b.z;
            shade *= 1.0 - b.w * away * (1.0 - smoothstep(0.55, 1.1, length(d)));
          }` : ''}
          reflectedLight.directDiffuse *= shade;
          // Light coming through the blades when looking towards the sun.
          vec3 toEye = normalize(cameraPosition - vWorld);
          float through = pow(max(0.0, dot(-toEye, normalize(vec3(0.42, 0.18, 0.52)))), 3.0);
          reflectedLight.directDiffuse *= 1.0 + 0.55 * through;
        }`)
      .replace(OUT, `outgoingLight = applyAir(outgoingLight, eyeDist);\n${OUT}`);
  });

/** Grass blades and flowers. Placed entirely on the GPU from the height texture. */
export const createBladeMaterial = (heights: DataTexture, size: number, flower: boolean): MeshLambertMaterial =>
  extend(new MeshLambertMaterial({ side: DoubleSide }), `blade-${flower}`, {
    ...shared, uHeights: { value: heights }, uReach: { value: 40 }, uDense: { value: 10 },
  }, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
        attribute vec4 aSeed;
        uniform highp sampler2D uHeights;
        uniform float uTime, uWindStrength, uReach, uDense;
        uniform vec2 uWindTravel;
        uniform vec3 uPlayer;
        varying vec3 vWorld;
        varying vec3 vBlade;
        ${GLSL_NOISE} ${glslSoil(size)}
        float cell(ivec2 p) { return texelFetch(uHeights, p & ${size - 1}, 0).r; }
        vec4 ground(vec2 p) {
          vec2 f = fract(p); ivec2 i = ivec2(floor(p));
          float a = cell(i), b = cell(i + ivec2(1, 0)), c = cell(i + ivec2(0, 1)), d = cell(i + ivec2(1, 1));
          float h = f.x + f.y < 1.0 ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y);
          return vec4(normalize(vec3(a + c - b - d, 2.0, a + b - c - d)), h);
        }
        vec3 gLift; vec3 gNormal;`)
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        vec2 tile = modelMatrix[3].xz;
        vec2 wrapped = mod(tile, ${size.toFixed(1)});
        vec2 h2 = vec2(hash12(aSeed.xy * 91.7 + wrapped), hash12(aSeed.yx * 57.3 + wrapped + 19.0));
        vec2 at = tile + fract(aSeed.xy + h2 * 0.35) * 8.0;
        vec4 g = ground(at);
        float dist = distance(at, uPlayer.xz);
        // Rank against a density that thins with distance: tufts shrink away instead of popping.
        float want = mix(1.0, 0.14, smoothstep(uDense * 0.35, uDense * 1.9, dist)) * (1.0 - smoothstep(uReach * 0.72, uReach, dist));
        float keep = smoothstep(aSeed.z, aSeed.z + 0.06, want);
        float bare = smoothstep(0.35, 0.65, soil(at).x);
        keep *= 1.0 - bare;
        float patch_ = vnoise(at / 7.0) * 0.6 + vnoise(at / 2.1) * 0.4;
        float grow = keep * mix(0.7, 1.35, patch_) * (0.8 + 0.4 * aSeed.w) * ${flower ? 'step(0.56, vnoise(at / 17.0 + 3.0))' : 'mix(1.0, 1.35, smoothstep(6.0, 26.0, dist))'};
        gNormal = g.xyz;
        vec3 objectNormal = g.xyz;`)
      .replace('#include <begin_vertex>', /* glsl */ `
        float turn = aSeed.w * 6.2831 + h2.x * 6.2831;
        mat2 rot = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
        vec3 local = position * vec3(${flower ? '1.0, 1.0, 1.0' : 'mix(1.0, 1.9, smoothstep(8.0, 30.0, dist)), 1.0, 1.0'}) * grow;
        local.xz = rot * local.xz;
        float up = position.y / 0.3;
        vec2 air = at * 0.09 - uWindTravel * 0.09;
        float gust = vnoise(air) * 1.3 - 0.25;
        float flutter = sin(uTime * 5.0 * min(1.0, uWindStrength * 3.0) + aSeed.w * 40.0) * 0.12;
        vec2 lean = vec2(0.8, 0.35) * (gust + flutter) * uWindStrength * 0.17 * up * up * grow;
        // Blades give way around the player's feet.
        vec2 push_ = at - uPlayer.xz; float near = 1.0 - smoothstep(0.1, 0.55, length(push_));
        lean += normalize(push_ + 0.001) * near * 0.12 * up;
        local.xz += lean; local.y -= dot(lean, lean) * 1.6;
        vec3 transformed = vec3(at.x - tile.x, g.w - 0.015, at.y - tile.y) + local;
        vBlade = vec3(up, aSeed.w, dist);
        vWorld = vec3(tile.x, 0.0, tile.y) + transformed;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vWorld;
        varying vec3 vBlade;
        uniform float uReach;
        ${GLSL_NOISE} ${GLSL_AIR} ${GLSL_CLOUD_SHADE}`)
      .replace(DIFFUSE, flower ? /* glsl */ `
        diffuseColor.rgb = vBlade.x < 0.62 ? vec3(0.12, 0.33, 0.03) : (vColorHead(vBlade.y));` : /* glsl */ `
        vec2 wp = vWorld.xz;
        float broad = vnoise(wp / 62.0) * 0.6 + vnoise(wp / 23.0 + 4.0) * 0.4;
        float fine = vnoise(wp / 5.3);
        vec3 lawn = mix(vec3(0.052, 0.19, 0.02), vec3(0.2, 0.4, 0.04), smoothstep(0.2, 0.85, broad * 0.72 + fine * 0.28));
        // Root to tip; far blades settle to the lawn's own value so the edge of the field is invisible.
        float ramp = mix(mix(0.42, 1.55, clamp(vBlade.x, 0.0, 1.0)), 1.0, smoothstep(uReach * 0.25, uReach * 0.8, vBlade.z));
        diffuseColor.rgb = lawn * ramp * (0.84 + 0.32 * fract(vBlade.y * 7.0));`)
      // Both faces of a blade take the light of the ground they stand on.
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace(LIGHTS_END, /* glsl */ `${LIGHTS_END}
        reflectedLight.directDiffuse *= cloudShade(vWorld.xz);
        {
          vec3 toEye = normalize(cameraPosition - vWorld);
          reflectedLight.directDiffuse *= 1.0 + 0.8 * clamp(vBlade.x, 0.0, 1.0) * pow(max(0.0, dot(-toEye, normalize(vec3(0.42, 0.18, 0.52)))), 3.0);
        }`)
      .replace(OUT, `outgoingLight = applyAir(outgoingLight, distance(vWorld, cameraPosition));\n${OUT}`);
    if (flower)
      s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */ `
        vec3 vColorHead(float r) { return r < 0.72 ? vec3(0.92, 0.9, 0.84) : vec3(0.95, 0.66, 0.03); }
        void main() {`);
  });

const TINT_VERTEX = /* glsl */ `
  attribute vec4 _tint; attribute vec4 _misc;
  varying vec3 vTint; varying vec4 vMisc; varying vec3 vWorld; varying vec3 vLocal;`;

/** The inside of a small house standing outdoors: a box around `centre`, with a lamp in it. */
export interface RoomLight { centre: Vector3; half: Vector3; lamp: Vector3; on: { value: number } }

/** Painted objects standing outdoors, lit live. With a room, what is in it gets its own light; `pipe` darkens towards the middle. */
export const createPropMaterial = (room: RoomLight | null = null, pipe = false): MeshLambertMaterial =>
  extend(new MeshLambertMaterial(), `prop-${room !== null}-${pipe}`, {
    ...shared, ...(room && { uRoom: { value: room.centre }, uHalf: { value: room.half }, uLamp: { value: room.lamp }, uLampOn: room.on }),
  }, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${TINT_VERTEX}`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vTint = _tint.rgb * _tint.rgb; vMisc = _misc; vLocal = position;
        vec4 standing = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          standing = instanceMatrix * standing;
        #endif
        vWorld = (modelMatrix * standing).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vTint; varying vec4 vMisc; varying vec3 vWorld; varying vec3 vLocal;
        uniform float uNight;
        ${room ? 'uniform vec3 uRoom, uHalf, uLamp; uniform float uLampOn;' : ''}
        ${GLSL_NOISE} ${GLSL_AIR} ${GLSL_CLOUD_SHADE} ${GLSL_TORCH}`)
      .replace(DIFFUSE, /* glsl */ `
        diffuseColor.rgb = vTint;
        int kind = int(vMisc.z * 255.0 + 0.5);
        if (kind == 9) {
          // Foliage: clipped into dabs, lighter on top.
          float dab = vnoise(vLocal.xy * 7.0 + vLocal.z * 5.0) * 0.6 + vnoise(vLocal.zy * 15.0 + vLocal.x * 9.0) * 0.4;
          diffuseColor.rgb = mix(vec3(0.03, 0.17, 0.022), vec3(0.16, 0.44, 0.045), smoothstep(0.25, 0.75, dab));
        } else if (kind == 10) {
          // Turf laid over concrete: the same lawn as the land around it.
          float broad = vnoise(vWorld.xz / 62.0) * 0.6 + vnoise(vWorld.xz / 23.0 + 4.0) * 0.4;
          float fine = vnoise(vWorld.xz / 5.3);
          diffuseColor.rgb = mix(vec3(0.052, 0.19, 0.02), vec3(0.2, 0.4, 0.04), smoothstep(0.2, 0.85, broad * 0.72 + fine * 0.28)) * (0.8 + 0.4 * vnoise(vWorld.xz * 9.0));
        } else if (kind == 11) {
          // Poured concrete, with the marks of its boards and of the rain.
          float along = vLocal.z + vLocal.x * 0.21, seam = smoothstep(0.0, 0.012, abs(fract(along / 2.2) - 0.5) - 0.0);
          float stain = vnoise(vec2(along * 1.7, vLocal.y * 0.35)) * 0.6 + vnoise(vLocal.xy * 1.3 + vLocal.z) * 0.4;
          diffuseColor.rgb *= mix(0.62, 1.0, seam) * (0.62 + 0.5 * stain) * (0.94 + 0.12 * vnoise(vLocal.zy * 21.0 + vLocal.x * 17.0));
        } else if (kind == 12) {
          vec2 b = vec2(vLocal.x * 5.6, vLocal.z * 0.5 + hash12(vec2(floor(vLocal.x * 5.6), 1.0)) * 7.0);
          float seam = min(smoothstep(0.0, 0.05, fract(b.x)), smoothstep(0.0, 0.006, fract(b.y)));
          diffuseColor.rgb *= (0.78 + 0.34 * hash12(floor(b))) * mix(0.5, 1.0, seam);
        } else if (kind == 13 || kind == 14) {
          // Wood that has been out for years: grey, split along its grain, green where it is wet.
          // It stands (13) or lies along x (14).
          vec3 g = kind == 14 ? vLocal.yxz : vLocal;
          float split = vnoise(vec2((g.x + g.z) * 95.0, g.y * 2.2)) * 0.6 + vnoise(vec2((g.x - g.z) * 41.0 + 3.0, g.y * 1.1)) * 0.4;
          diffuseColor.rgb *= 0.68 + 0.46 * split;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.16, 0.06), 0.45 * smoothstep(0.55, 0.0, vLocal.y) * vnoise(vLocal.xy * 9.0 + vLocal.z * 13.0));
        } else {
          diffuseColor.rgb *= 0.93 + 0.1 * vnoise(vLocal.xy * 3.0 + vLocal.z * 4.0);
        }`)
      .replace(LIGHTS_END, /* glsl */ `${LIGHTS_END}
        {
          reflectedLight.directDiffuse *= cloudShade(vWorld.xz);
          vec3 toEye = normalize(cameraPosition - vWorld);
          vec3 n = inverseTransformDirection(normal, viewMatrix);
          float shine = pow(max(0.0, dot(n, normalize(toEye + vec3(0.42, 0.74, 0.52)))), 48.0) * vMisc.w * (1.0 - uNight);
          reflectedLight.directDiffuse += vec3(1.0, 0.96, 0.88) * shine * 0.5;
          // Green bounce from the lawn.
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.10, 0.2, 0.04) * max(0.0, -n.y * 0.5 + 0.5) * smoothstep(3.0, 0.0, vLocal.y);
          ${pipe ? /* glsl */ `
          if (kind == 11 && abs(vLocal.x) < 2.0 && vLocal.y < 3.0) {
            float depth = smoothstep(11.0, 2.0, abs(vLocal.z));
            reflectedLight.indirectDiffuse = diffuseColor.rgb * mix(vec3(0.62, 0.72, 0.66), vec3(0.1, 0.13, 0.13), depth);
          }` : ''}
          ${room ? /* glsl */ `
          vec3 inside = step(abs(vWorld - uRoom), uHalf);
          if (inside.x * inside.y * inside.z > 0.5) {
            // Daylight that has been round the walls a few times, thinner in the corners, and one warm lamp.
            vec3 c = abs(vWorld - uRoom) / uHalf;
            float corner = smoothstep(1.02, 0.7, c.x) + smoothstep(1.02, 0.7, c.y) + smoothstep(1.02, 0.7, c.z);
            vec3 toLamp = uLamp - vWorld; float d2 = dot(toLamp, toLamp);
            float lamp = uLampOn * (0.35 + 0.65 * max(0.0, dot(n, normalize(toLamp)))) / (0.35 + d2 * 0.55);
            reflectedLight.indirectDiffuse = diffuseColor.rgb * (vec3(0.6, 0.62, 0.6) * (0.55 + 0.15 * corner) * (0.86 + 0.14 * n.y) + vec3(1.5, 0.92, 0.45) * lamp);
          }` : ''}
          reflectedLight.indirectDiffuse += diffuseColor.rgb * torchLight(vWorld, n);
        }`)
      .replace(OUT, `outgoingLight = applyAir(outgoingLight, distance(vWorld, cameraPosition));\n${OUT}`);
  });

export interface BurrowLighting {
  daylight: Color;
  lamps: Color;
  television: Color;
  /** 0 when the front door is shut, 1 when it is wide open. */
  doorway: { value: number };
}

/** Colours that depend on where in a house one is: \`shellColor(p, n)\`, \`rug(p)\`, and what counts as outdoors. */
export interface HouseLook { key: string; outside: string; glsl: string }

const BURROW_LOOK: HouseLook = {
  key: 'burrow',
  outside: 'clamp(smoothstep(8.2, 8.7, p.z) + step(1.75, p.y), 0.0, 1.0)',
  glsl: /* glsl */ `
      const vec3 CREAM = vec3(0.86, 0.76, 0.55);

      // The walls are painted with the same hills as outside, by someone who had only been told about them.
      vec3 mural(vec3 p, vec3 wall, vec3 hillA, vec3 hillB, float around) {
        float y = p.y + 1.5;
        float back = 0.86 + 0.16 * sin(around * 3.0 + 0.6) + 0.07 * sin(around * 7.0);
        float front = 0.55 + 0.13 * sin(around * 4.0 + 2.2) + 0.05 * sin(around * 9.0 + 1.0);
        float brush = (vnoise(vec2(around * 26.0, y * 9.0)) - 0.5) * 0.025;
        vec3 c = wall;
        // Clouds: three thumbs of paint each.
        float cell = floor(around * 1.9), f = fract(around * 1.9) - 0.5;
        float cy = 1.62 + 0.24 * hash12(vec2(cell, 3.0));
        float puff = min(min(length(vec2(f * 1.7, y - cy)) - 0.12, length(vec2(f * 1.7 - 0.13, y - cy + 0.03)) - 0.085), length(vec2(f * 1.7 + 0.14, y - cy + 0.035)) - 0.08);
        c = mix(c, vec3(0.93, 0.9, 0.82), (1.0 - smoothstep(0.0, 0.012, puff + brush)) * step(0.35, hash12(vec2(cell, 9.0))));
        c = mix(c, hillB, 1.0 - smoothstep(back - 0.006, back + 0.006, y + brush));
        c = mix(c, hillA, 1.0 - smoothstep(front - 0.006, front + 0.006, y + brush));
        // Skirting board.
        c = mix(vec3(0.86, 0.82, 0.72), c, smoothstep(0.105, 0.112, y));
        return c;
      }

      vec3 shellColor(vec3 p, vec3 n) {
        vec2 q = p.xz;
        float kitchen = smoothstep(4.55, 4.75, p.x), bed = smoothstep(4.65, 4.8, -p.x);
        float hall = smoothstep(4.9, 5.05, -p.z) * (1.0 - bed) * (1.0 - kitchen);
        float bath = hall * smoothstep(1.0, 1.1, -p.x) * step(-9.4, p.z);
        float porch = smoothstep(3.4, 3.6, p.z);
        // Walls
        vec3 wall = mural(p, vec3(0.36, 0.62, 0.84), vec3(0.16, 0.42, 0.08), vec3(0.32, 0.57, 0.13), atan(q.y + 0.8, q.x) + 3.1416);
        vec3 plain = CREAM;
        vec3 mint = mix(vec3(0.42, 0.72, 0.55), CREAM, smoothstep(1.0, 1.012, p.y + 1.5));
        vec3 night = mural(p, vec3(0.42, 0.36, 0.66), vec3(0.2, 0.2, 0.45), vec3(0.3, 0.27, 0.56), atan(q.y + 2.4, q.x + 7.6) + 3.1416);
        vec2 tile = abs(fract(vec2(atan(q.y + 7.6, q.x + 2.9) * 1.6, p.y) * 6.0) - 0.5);
        vec3 tiles = mix(vec3(0.62, 0.8, 0.82), vec3(0.85, 0.84, 0.78), smoothstep(0.455, 0.475, max(tile.x, tile.y)));
        tiles = mix(tiles, CREAM, smoothstep(-0.06, -0.05, p.y));
        vec3 c = wall;
        c = mix(c, mint, kitchen); c = mix(c, night, bed); c = mix(c, plain, max(hall, porch)); c = mix(c, tiles, bath);
        // Ceilings fade back to plaster.
        c = mix(c, CREAM * 1.04, smoothstep(0.62, 0.66, p.y + 0.03 * sin(atan(q.y + 0.8, q.x) * 9.0)) * (1.0 - bed) * (1.0 - porch));
        // Floors
        float isFloor = smoothstep(0.62, 0.8, n.y);
        vec2 b = vec2(q.x * 5.2, q.y * 0.55 + hash12(vec2(floor(q.x * 5.2), 1.0)) * 7.0);
        float seam = min(smoothstep(0.0, 0.05, fract(b.x)), smoothstep(0.0, 0.006, fract(b.y)));
        vec3 boards = mix(vec3(0.42, 0.2, 0.075), vec3(0.58, 0.31, 0.13), hash12(floor(b)) * 0.7 + 0.3 * vnoise(vec2(q.x * 30.0, q.y * 2.0))) * mix(0.45, 1.0, seam);
        vec2 ch = floor(q * 2.6);
        vec3 lino = mix(vec3(0.84, 0.8, 0.7), vec3(0.72, 0.17, 0.12), mod(ch.x + ch.y, 2.0));
        vec3 carpet = vec3(0.35, 0.29, 0.55) * (0.82 + 0.3 * vnoise(q * 60.0));
        vec2 bt = abs(fract(q * 5.0) - 0.5);
        vec3 btile = mix(vec3(0.8, 0.83, 0.8), vec3(0.45, 0.55, 0.56), smoothstep(0.45, 0.48, max(bt.x, bt.y)));
        vec3 stone = vec3(0.62, 0.55, 0.42) * (0.86 + 0.24 * vnoise(q * 9.0));
        vec3 fl = boards;
        fl = mix(fl, lino, kitchen); fl = mix(fl, carpet, bed); fl = mix(fl, btile, bath); fl = mix(fl, stone, porch);
        return p.z > 9.0 && n.z > -0.2 || p.z > 8.6 ? CREAM : mix(c, fl, isFloor);
      }
      vec3 rug(vec3 p) {
        float r = length(p.xz - vec2(0.0, -0.8));
        vec3 c = mod(floor(r * 3.2), 2.0) < 0.5 ? vec3(0.9, 0.58, 0.07) : vec3(0.88, 0.8, 0.62);
        return mix(c, vec3(0.72, 0.13, 0.08), step(r, 0.31)) * (0.84 + 0.28 * vnoise(p.xz * 70.0));
      }`,
};

/** Everything belonging to a house. Its light was computed offline, in four separately dimmable parts. */
export const createBakedMaterial = (light: BurrowLighting, look: HouseLook = BURROW_LOOK): Material =>
  new ShaderMaterial({
    name: `baked-${look.key}`,
    uniforms: {
      ...shared,
      uDaylight: { value: light.daylight }, uLamps: { value: light.lamps }, uTelevision: { value: light.television },
      uDoorway: light.doorway, uSite: { value: new Vector3(0, SITE.base, 0) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 _tint; attribute vec4 _misc; attribute vec4 _light;
      varying vec3 vTint; varying vec4 vMisc; varying vec4 vLight; varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      void main() {
        vTint = _tint.rgb * _tint.rgb; vMisc = _misc; vLight = _light; vLocal = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vN = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint; varying vec4 vMisc; varying vec4 vLight; varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal;
      uniform vec3 uDaylight, uLamps, uTelevision, uSite, uSunDirection;
      uniform float uDoorway, uNight;
      ${GLSL_NOISE} ${GLSL_AIR} ${GLSL_CLOUD_SHADE} ${GLSL_TORCH}

      /** How much this point shines. What paints the walls may change it. */
      float shine = 0.0;
      ${GLSL_SURFACES}

      ${look.glsl.replaceAll('OUTSIDE', look.outside)}

      void main() {
        vec3 p = vWorld - uSite;
        vec3 n = normalize(vN);
        vec3 toEye = normalize(cameraPosition - vWorld);
        int kind = int(vMisc.z * 255.0 + 0.5);
        vec3 albedo = vTint;
        shine = vMisc.w;
        if (kind == 1) {
          albedo = shellColor(p, n);
          albedo *= 0.93 + 0.1 * vnoise(p.xy * 5.0 + p.z * 4.0) ;
        } else if (kind == 2) {
          albedo = rug(p);
        } else if (kind == 3) {
          // A window with nothing behind it but paint and a bulb.
          float y = p.y + 0.05, a = p.x * 2.0 + p.z * 2.4;
          albedo = mix(vec3(0.16, 0.42, 0.88), vec3(0.62, 0.82, 0.98), smoothstep(0.35, -0.2, y));
          albedo = mix(albedo, vec3(0.15, 0.5, 0.06), 1.0 - smoothstep(-0.105, -0.095, y - 0.05 * sin(a * 3.0)));
        } else if (kind == 4) {
          albedo = mix(albedo, vec3(0.8, 0.74, 0.86), step(0.5, fract(p.z * 3.0)) * 0.5);
          albedo *= 0.86 + 0.24 * vnoise(p.xz * 40.0);
        } else if (kind == 5) {
          albedo = mix(albedo, vec3(0.9, 0.86, 0.75), step(abs(p.y + 0.88), 0.045));
        } else if (kind == 6) {
          albedo *= 0.8 + 0.32 * vnoise(p.xz * 7.0) - 0.1 * vnoise(p.xz * 31.0);
        } else if (kind == 8) {
          float plank = abs(fract((abs(n.x) > 0.7 ? p.z : p.x) * 4.6 + 0.5) - 0.5);
          albedo *= mix(0.55, 1.0, smoothstep(0.0, 0.05, plank)) * (0.92 + 0.12 * vnoise(vec2(p.x * 40.0 + p.z * 40.0, p.y * 3.0)));
        }

        else if (kind == 13) {
          // Tiles, in rows that are not quite straight.
          float down = abs(p.x) * 1.22, row = floor(down / 0.3), w = fwidth(down / 0.3), near = 1.0 - smoothstep(0.2, 0.7, w);
          vec2 t = vec2(fract(p.z / 0.24 + mod(row, 2.0) * 0.5), fract(down / 0.3));
          float one = hash12(vec2(floor(p.z / 0.24 + mod(row, 2.0) * 0.5), row + step(0.0, p.x) * 40.0));
          albedo *= mix(1.0, (0.76 + 0.42 * one) * mix(0.45, 1.0, smoothstep(0.0, 0.09 + w, 1.0 - t.y)) * mix(0.6, 1.0, smoothstep(0.0, 0.05, t.x)), near) * (0.8 + 0.34 * vnoise(p.xz * 0.9 + p.y));
          if (n.y < 0.1) albedo = vec3(0.72, 0.68, 0.57);
        } else if (kind == 15) {
          float row = floor(p.y / 0.085), side = (abs(n.x) > 0.5 ? p.z : p.x) + mod(row, 2.0) * 0.11;
          vec2 b = vec2(fract(side / 0.22), fract(p.y / 0.085));
          albedo *= (0.75 + 0.4 * hash12(vec2(floor(side / 0.22), row))) * mix(0.6, 1.0, smoothstep(0.0, 0.05, b.x) * smoothstep(0.0, 0.14, b.y));
        } else if (kind == 16) {
          albedo *= woodGrain(p.x, p.yz);
        } else if (kind == 19) {
          albedo *= woodGrain(p.y, p.xz);
        } else if (kind == 20) {
          albedo *= woodGrain(p.z, p.xy);
        } else if (kind == 17) {
          // Woven: threads close by, and from further away only a surface that is not quite even.
          vec2 t = (abs(n.y) > 0.6 ? p.xz : abs(n.x) > 0.6 ? p.zy : p.xy) * 420.0;
          float close_ = 1.0 - smoothstep(0.25, 0.9, max(fwidth(t.x), fwidth(t.y)));
          albedo *= 1.0 + (0.16 * sin(t.x * 3.1416) * sin(t.y * 3.1416) + 0.1 * (vnoise(t * 0.7) - 0.5)) * close_;
          albedo *= 0.9 + 0.2 * vnoise((p.xz + p.y) * 9.0);
        } else if (kind == 21) {
          // A worktop with flecks in it.
          vec2 t = (abs(n.y) > 0.6 ? p.xz : p.xy + p.z) * 210.0;
          float speck = smoothstep(0.68, 0.76, vnoise(t)) * 0.2 - smoothstep(0.7, 0.78, vnoise(t * 0.8 + 31.0)) * 0.16;
          albedo *= 1.0 - speck * (1.0 - smoothstep(0.3, 1.1, max(fwidth(t.x), fwidth(t.y))));
        } else if (kind == 22) {
          // Enamel that has been damp for years.
          float rust = smoothstep(0.56, 0.72, vnoise(vec2(atan(p.x - 4.75, p.z - 0.55) * 5.0, p.y * 6.0)) * (1.1 - 0.35 * (p.y + 2.5)) + 0.18 * vnoise(p.xy * 60.0 + p.z * 50.0));
          albedo = mix(albedo * (0.86 + 0.16 * vnoise(p.xy * 9.0 + p.z * 7.0)), vec3(0.26, 0.11, 0.045), rust); shine *= 1.0 - rust;
        }

        vec4 L = vLight * vLight * 4.0;
        float outside = ${look.outside};
        float shade = mix(1.0, cloudShade(vWorld.xz), outside);
        vec3 light = uDaylight * L.r * shade + uLamps * L.g + uTelevision * L.b + uDaylight * L.a * uDoorway + vec3(0.012, 0.014, 0.02) + torchLight(vWorld, n);
        vec3 color = albedo * light;

        // Gloss: a soft reflection of whatever light reaches this point.
        float fres = pow(1.0 - max(0.0, dot(n, toEye)), 4.0);
        vec3 r = reflect(-toEye, n);
        float window_ = smoothstep(0.82, 0.97, r.y) * 0.5 + pow(max(0.0, dot(r, uSunDirection)), 60.0) * outside * 1.6;
        // Indoors it also holds a small picture of a window, with its cross.
        float picture = windowIn(r) * (1.0 - outside);
        if (kind == 18) {
          // Metal has no colour but that of what it reflects: the light above, the dark under it.
          color = light * mix(albedo, vec3(1.0), fres * 0.6) * metalSees(r, shine, picture) * (0.94 + 0.1 * vnoise(p.xz * 40.0 + p.y * 200.0) * (1.0 - shine));
        } else {
          color += light * shine * (fres * 0.34 + window_ * 0.3 + picture * 0.42 * shine);
        }
        if (kind == 7) color = mix(vec3(0.02, 0.028, 0.036), vec3(0.5, 0.72, 0.95) * 0.8 * (1.0 - 0.98 * uNight), clamp(0.12 + fres + max(0.0, r.y) * 0.35, 0.0, 1.0));

        color += vTint * vMisc.x * uLamps * 1.5;
        color += (kind == 3 ? albedo : vTint) * vMisc.y * uDaylight * 1.35;
        gl_FragColor = vec4(applyAir(color, distance(vWorld, cameraPosition)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

/** The far figure. Slightly less touched by the sun than anything around it should be. */
export const createFigureMaterial = (): MeshLambertMaterial =>
  extend(new MeshLambertMaterial(), 'figure', { ...shared }, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${TINT_VERTEX}`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vTint = _tint.rgb * _tint.rgb; vMisc = _misc; vLocal = position;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vTint; varying vec4 vMisc; varying vec3 vWorld; varying vec3 vLocal;
        ${GLSL_AIR}`)
      .replace(DIFFUSE, 'diffuseColor.rgb = vTint;')
      .replace(LIGHTS_END, `${LIGHTS_END}\nreflectedLight.directDiffuse *= 0.42;`)
      // It keeps its darkness at distances where everything else has begun to turn blue.
      .replace(OUT, `outgoingLight = applyAir(outgoingLight, distance(vWorld, cameraPosition) * 0.35);\n${OUT}`);
  });
