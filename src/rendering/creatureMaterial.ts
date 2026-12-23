import { MeshLambertMaterial, type MeshStandardMaterial } from 'three';
import { GLSL_AIR, GLSL_NOISE, shared } from './shared.ts';

/** Rubbed out in crumbs, from `amount` 1 down to 0. `vRest` is the body before it moved. */
const CRUMBLE = 'if (uAmount < 0.999 && vnoise(vRest.xy * 34.0 + vRest.z * 27.0) > uAmount * 1.05) discard;';

/** A statue under the open sky: its own painted surface, in the light and air of the hills. */
export const createCreatureMaterial = (source: MeshStandardMaterial, amount = { value: 1 }): MeshLambertMaterial => {
  const m = new MeshLambertMaterial({ map: source.map, normalMap: source.normalMap, normalScale: source.normalScale });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uAmount: amount });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld; varying vec3 vRest;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vRest = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld; varying vec3 vRest; uniform float uAmount;\n${GLSL_NOISE} ${GLSL_AIR}`)
      .replace('#include <map_fragment>', `${CRUMBLE}\n#include <map_fragment>`)
      .replace('#include <opaque_fragment>', 'outgoingLight = applyAir(outgoingLight, distance(vWorld, cameraPosition));\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'creature';
  return m;
};
