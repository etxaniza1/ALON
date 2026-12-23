import { DoubleSide, MeshLambertMaterial, type Color, type MeshStandardMaterial } from 'three';
import { GLSL_AIR, GLSL_TORCH, shared } from './shared.ts';

export interface BodyLighting {
  /** The light of wherever they are when it is not the sun's. */
  around: { value: Color };
  /** 0 under the open sky, 1 under a roof. */
  indoors: { value: number };
}

/**
 * The player's own clothes, skin and hair. One material for both worlds: walking through a door
 * only moves `indoors`, and nothing is compiled again.
 */
export const createBodyMaterial = (source: MeshStandardMaterial, light: BodyLighting): MeshLambertMaterial => {
  const m = new MeshLambertMaterial({ map: source.map, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uAround: light.around, uIndoors: light.indoors });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld; uniform vec3 uSunDirection;')
      // Seen from this near, the shadow map is far too coarse for a sleeve on a chest. What is asked
      // instead is whether something else, a roof or a wall, stands between the body and the sun.
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #ifdef USE_SHADOWMAP
          worldPosition.xyz += uSunDirection * 1.4;
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld; uniform vec3 uAround; uniform float uIndoors;\n${GLSL_AIR} ${GLSL_TORCH}`)
      .replace('#include <opaque_fragment>', `
        vec3 nWorld = inverseTransformDirection(normal, viewMatrix);
        vec3 roomLight = uAround * (0.6 + 0.2 * nWorld.y + 0.55 * max(0.0, dot(nWorld, normalize(vec3(-0.35, 0.85, 0.4)))));
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * roomLight, uIndoors) + diffuseColor.rgb * torchLight(vWorld, nWorld);
        outgoingLight = applyAir(outgoingLight, distance(vWorld, cameraPosition));
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'body';
  return m;
};
