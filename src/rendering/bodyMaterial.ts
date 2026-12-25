import { DoubleSide, MeshLambertMaterial, type Color, type Vector3, type MeshStandardMaterial } from 'three';
import { BODY } from '../config/body.ts';
import { GLSL_AIR, GLSL_TORCH, shared } from './shared.ts';

export interface BodyLighting {
  /** The light of wherever they are when it is not the sun's. */
  around: { value: Color };
  /** 0 under the open sky, 1 under a roof. */
  indoors: { value: number };
}

/** What the player's face shows: the mark under one eye, and what their brows do: up, their inner ends more, and together. The rest of it is in the shapes of the model. */
export interface Face { mark: { value: number }; brows: { value: Vector3 }; /** How many of its own units go into a metre. */ units: { value: number } }

/** The skin goes along with the brows. Metres, from between the feet. */
const BROWS = /* glsl */ `
  uniform vec3 uBrows;
  vec2 moved(vec2 p) {
    float side = abs(p.x), inner = 1.0 - smoothstep(0.018, 0.062, side), brow = exp(-pow((p.y - ${BODY.brow}) / 0.0115, 2.0)) * (1.0 - smoothstep(0.07, 0.085, side));
    return vec2(-brow * smoothstep(0.004, 0.02, side) * 0.004 * uBrows.z * inner * sign(p.x), brow * (0.006 * uBrows.x + 0.008 * uBrows.y * (inner - 0.25) - 0.005 * uBrows.z * inner));
  }`;

/** Below 0 inside a spade, one unit from its middle to its tip. */
export const SPADE = /* glsl */ `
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
export const createBodyMaterial = (source: MeshStandardMaterial, light: BodyLighting, face: Face | null = null): MeshLambertMaterial => {
  const m = new MeshLambertMaterial({ map: source.map, color: source.color, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uAround: light.around, uIndoors: light.indoors }, face && { uMark: face.mark, uBrows: face.brows, uUnits: face.units });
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
  if (face) {
    const dress = m.onBeforeCompile;
    m.onBeforeCompile = (s, gl) => {
      dress(s, gl);
      s.vertexShader = s.vertexShader.replace('#include <common>', `attribute vec3 mark; varying vec3 vMark; uniform float uUnits;\n${BROWS}\n#include <common>`).replace('#include <begin_vertex>', `#include <begin_vertex>
        vMark = mark;
        if (mark.z > 0.03) transformed.xy += moved(mark.xy * ${BODY.mark.tall} + vec2(${BODY.mark.at.join(', ')})) * uUnits;`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `varying vec3 vMark; uniform float uMark;\n${SPADE}\n#include <common>`)
        .replace('#include <map_fragment>', `
          #include <map_fragment>
          if (uMark > 0.0 && vMark.z > 0.0 && max(abs(vMark.x), abs(vMark.y)) < 5.0) {
            float d = spade(vMark.xy), w = clamp(fwidth(vMark.y) * 1.5, 0.02, 0.4);
            // While it comes: a drop, threads that run out of it under the skin, and all of it drawn back into the shape.
            float far = length(vMark.xy), turn = atan(vMark.y, vMark.x), rest = 1.0 - uMark, out_ = 4.6 * sin(3.1416 * sqrt(uMark));
            float bend = turn * 2.5 + 0.7 * sin(far * 2.1 + turn * 2.0) + 0.3 * sin(far * 5.3 - turn);
            float thread = abs(sin(bend)) * far - 0.17 * clamp(1.0 - far / max(out_, 0.01), 0.0, 1.0);
            thread = max(thread, far - out_) + step(uMark, 0.0) + step(1.0, uMark);
            float drop = far - 1.25 * smoothstep(0.0, 0.3, uMark) - 0.07 * sin(turn * 3.0 + uMark * 9.0) - 0.05 * sin(turn * 7.0 - uMark * 6.0) - 0.16 * max(0.0, -sin(turn)) * uMark;
            d = mix(min(drop, d + rest * 2.0), d, smoothstep(0.45, 0.95, uMark));
            float ink = max(1.0 - smoothstep(-w, w, d), 0.85 * (1.0 - smoothstep(-w * 0.6, w * 1.4, thread)) * smoothstep(0.0, 0.08, rest));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.003, 0.006), ink * smoothstep(0.0, 0.04, uMark));
          }`);
    };
  }
  m.customProgramCacheKey = () => (face ? 'body-face' : 'body');
  return m;
};
