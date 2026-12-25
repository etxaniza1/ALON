import { DoubleSide, MeshLambertMaterial, type Color, type MeshStandardMaterial } from 'three';
import { GLSL_AIR, GLSL_TORCH, shared } from './shared.ts';

export interface BodyLighting {
  /** The light of wherever they are when it is not the sun's. */
  around: { value: Color };
  /** 0 under the open sky, 1 under a roof. */
  indoors: { value: number };
}

/** Below 0 inside a spade, one unit from its middle to its tip. */
const SPADE = /* glsl */ `
  float spade(vec2 p) {
    p.x = abs(p.x);
    // A heart upside down, on a foot.
    float lobe = length(p - vec2(0.36, -0.2)) - 0.38;
    float a = clamp((p.y + 0.02) / 1.02, 0.0, 1.0);
    float leaf = p.y < -0.02 ? 1.0 : p.x - 0.7 * pow(1.0 - a, 1.25);
    leaf = max(leaf, p.y - 1.0);
    float foot = max(p.x - 0.07 - 0.3 * pow(clamp((-0.45 - p.y) / 0.45, 0.0, 1.0), 2.0), max(p.y + 0.1, -0.9 - p.y));
    return min(min(lobe, leaf), foot);
  }`;

/**
 * The player's own clothes, skin and hair. One material for both worlds: walking through a door
 * only moves `indoors`, and nothing is compiled again.
 */
export const createBodyMaterial = (source: MeshStandardMaterial, light: BodyLighting, mark: { value: number } | null = null): MeshLambertMaterial => {
  const m = new MeshLambertMaterial({ map: source.map, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uAround: light.around, uIndoors: light.indoors }, mark && { uMark: mark });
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
  if (mark) {
    const dress = m.onBeforeCompile;
    m.onBeforeCompile = (s, gl) => {
      dress(s, gl);
      s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec3 mark; varying vec3 vMark;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark = mark;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `varying vec3 vMark; uniform float uMark;\n${SPADE}\n#include <common>`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          { float d = spade(vMark.xy), w = clamp(fwidth(vMark.y) * 1.5, 0.02, 0.4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.003, 0.006), uMark * step(0.0, vMark.z) * step(max(abs(vMark.x), abs(vMark.y)), 1.3) * (1.0 - smoothstep(-w, w, d))); }`);
    };
  }
  m.customProgramCacheKey = () => (mark ? 'body-mark' : 'body');
  return m;
};
