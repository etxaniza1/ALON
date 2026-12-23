import { MeshLambertMaterial, ShaderMaterial, type MeshStandardMaterial } from 'three';
import { DENS_Y, DEN_IDS, ROOMS } from '../world/burrows/layout.ts';
import { DIMS, type DenLighting } from './denMaterial.ts';
import { GLSL_AIR, GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

const f = (n: number): string => n.toFixed(2);

/** Rubbed out in crumbs, from `amount` 1 down to 0. `vRest` is the body before it moved. */
/** Dry clay: most of its colour gone, and what is left lighter. */
const GLSL_WASH = 'vec3 washed(vec3 c, float k) { return mix(c, vec3(1.36, 1.24, 1.08) * dot(c, vec3(0.3, 0.55, 0.15)), k); }';

const CRUMBLE = 'if (uAmount < 0.999 && vnoise(vRest.xy * 34.0 + vRest.z * 27.0) > uAmount * 1.05) discard;';

/** A living thing under the open sky: its own painted surface, in the light and air of the hills. */
export const createCreatureMaterial = (source: MeshStandardMaterial, amount = { value: 1 }, wash = 0): MeshLambertMaterial => {
  const m = new MeshLambertMaterial({ map: source.map, normalMap: source.normalMap, normalScale: source.normalScale });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uAmount: amount, uWash: { value: wash } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying vec3 vRest;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vRest = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld; varying vec3 vRest; uniform float uAmount, uWash;\n${GLSL_NOISE} ${GLSL_AIR} ${GLSL_WASH}`)
      .replace('#include <map_fragment>', `${CRUMBLE}\n#include <map_fragment>\ndiffuseColor.rgb = washed(diffuseColor.rgb, uWash);`)
      .replace('#include <opaque_fragment>', 'outgoingLight = applyAir(outgoingLight, distance(vWorld, cameraPosition));\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'creature';
  return m;
};

/** The same under the ground, where light comes from the middle of the ceiling of whichever room it is in. */
export const createDenCreatureMaterial = (source: MeshStandardMaterial, light: DenLighting, amount = { value: 1 }, wash = 0): ShaderMaterial =>
  new ShaderMaterial({
    name: 'den-creature',
    uniforms: { ...shared, uMap: { value: source.map }, uNormals: { value: source.normalMap }, uLamps: { value: light.lamps }, uScreens: { value: light.screens }, uStage: { value: light.stage }, uDims: light.dims, uAmount: amount, uWash: { value: wash } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec2 vUv2; varying vec3 vWorld; varying vec3 vN; varying vec3 vRest;
      void main() {
        vUv2 = uv; vRest = position;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w = modelMatrix * vec4(transformed, 1.0);
        vWorld = w.xyz; vN = mat3(modelMatrix) * objectNormal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv2; varying vec3 vWorld; varying vec3 vN; varying vec3 vRest;
      uniform sampler2D uMap, uNormals; uniform vec3 uLamps, uScreens, uStage; uniform vec4 uDims[${DIMS}]; uniform float uAmount, uWash;
      ${GLSL_NOISE} ${GLSL_TORCH} ${GLSL_WASH}
      const vec4 ROOMS[${DEN_IDS.length}] = vec4[${DEN_IDS.length}](${DEN_IDS.map((id) => `vec4(${f(ROOMS[id].x)}, ${f(ROOMS[id].z)}, ${f(ROOMS[id].r)}, ${f(ROOMS[id].h)})`).join(', ')});
      vec3 bumped(vec3 n) {
        vec3 a = dFdx(vWorld), b = dFdy(vWorld); vec2 s = dFdx(vUv2), t = dFdy(vUv2);
        vec3 p = cross(b, n), q = cross(n, a), T = p * s.x + q * t.x, B = p * s.y + q * t.y;
        float k = max(dot(T, T), dot(B, B));
        if (k <= 0.0) return n;
        vec3 m = texture2D(uNormals, vUv2).xyz * 2.0 - 1.0; k = inversesqrt(k);
        return normalize(T * k * m.x + B * k * m.y + n * m.z);
      }
      void main() {
        ${CRUMBLE}
        vec3 n = bumped(normalize(vN)), albedo = washed(texture2D(uMap, vUv2).rgb, uWash), p = vWorld - vec3(0.0, ${f(DENS_Y)}, 0.0);
        vec4 room = vec4(p.xz, 1.0, 2.2); float best = 1e3;
        for (int i = 0; i < ${DEN_IDS.length}; i++) { float d = length(p.xz - ROOMS[i].xy) - ROOMS[i].z; if (d < best) { best = d; if (d < 0.6) room = ROOMS[i]; } }
        float dim = 1.0;
        for (int i = 0; i < ${DIMS}; i++) dim *= mix(1.0, uDims[i].w, 1.0 - smoothstep(uDims[i].z, uDims[i].z + 1.2, length(p.xz - uDims[i].xy)));
        float lit = room.x > 13.7 && room.y < -31.0 ? 0.03 : room.y > 50.0 ? 0.3 : room.x < -19.0 ? 0.45 : 1.0;
        vec3 to = vec3(room.x, room.w * 0.92, room.y) - p; float d2 = dot(to, to);
        float key = max(0.0, dot(n, to * inversesqrt(d2)) * 0.8 + 0.2) * (0.55 + 1.1 / (0.6 + d2 * 0.22));
        float ground = smoothstep(-0.05, 0.5, p.y) * 0.45 + 0.55;
        vec3 light = uLamps * lit * dim * (0.3 * (0.75 + 0.25 * n.y) * ground + key * 0.62) + vec3(0.006, 0.007, 0.011);
        if (room.x < -19.0) light += uStage * (0.22 + max(0.0, dot(n, normalize(vec3(0.75, 0.6, 0.0)))));
        gl_FragColor = vec4(albedo * (light + torchLight(vWorld, n)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
