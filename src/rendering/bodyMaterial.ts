import { DoubleSide, MeshLambertMaterial, Vector3, type Color, type MeshStandardMaterial } from 'three';
import { BODY } from '../config/body.ts';
import { HAND_INK, type HandInk } from './handInk.ts';
import { GLSL_AIR, GLSL_TORCH, shared } from './shared.ts';

export interface BodyLighting {
  /** The light of wherever they are when it is not the sun's. */
  around: { value: Color };
  /** 0 under the open sky, 1 under a roof. */
  indoors: { value: number };
  /** From where that light comes, mostly, for whoever is lit otherwise than everybody. */
  lamp?: { value: Vector3 };
}
const LAMP = { value: new Vector3(-0.35, 0.85, 0.4) };

/** What the player's brows do: up, their inner ends more, and together. The rest of their face is in the shapes of the model. */
export interface Face { brows: { value: Vector3 }; /** How many of its own units go into a metre. */ units: { value: number } }

/** The skin goes along with the brows. Metres, from between the feet. */
const BROWS = /* glsl */ `
  uniform vec3 uBrows;
  vec2 moved(vec2 p) {
    float side = abs(p.x), inner = 1.0 - smoothstep(0.018, 0.062, side), brow = exp(-pow((p.y - ${BODY.brow}) / 0.0115, 2.0)) * (1.0 - smoothstep(0.07, 0.085, side));
    return vec2(-brow * smoothstep(0.004, 0.02, side) * 0.004 * uBrows.z * inner * sign(p.x), brow * (0.006 * uBrows.x + 0.008 * uBrows.y * (inner - 0.25) - 0.005 * uBrows.z * inner));
  }`;

/**
 * The player's own clothes, skin and hair. One material for both worlds: walking through a door
 * only moves `indoors`, and nothing is compiled again.
 */
export const createBodyMaterial = (source: MeshStandardMaterial, light: BodyLighting, face: Face | null = null, ink: HandInk | null = null): MeshLambertMaterial => {
  const m = new MeshLambertMaterial({ map: source.map, color: source.color, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { uAround: light.around, uIndoors: light.indoors, uLamp: light.lamp ?? LAMP }, face && { uBrows: face.brows, uUnits: face.units });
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
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld; uniform vec3 uAround, uLamp; uniform float uIndoors;\n${GLSL_AIR} ${GLSL_TORCH}`)
      .replace('#include <opaque_fragment>', `
        vec3 nWorld = inverseTransformDirection(normal, viewMatrix);
        vec3 roomLight = uAround * (0.6 + 0.2 * nWorld.y + 0.55 * max(0.0, dot(nWorld, normalize(uLamp))));
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * roomLight, uIndoors) + diffuseColor.rgb * torchLight(vWorld, nWorld);
        outgoingLight = applyAir(outgoingLight, distance(vWorld, cameraPosition));
        #include <opaque_fragment>`);
  };
  if (face) {
    const dress = m.onBeforeCompile;
    m.onBeforeCompile = (s, gl) => {
      dress(s, gl);
      s.vertexShader = s.vertexShader.replace('#include <common>', `attribute vec3 front; uniform float uUnits;\n${BROWS}\n#include <common>`).replace('#include <begin_vertex>', `#include <begin_vertex>
        if (front.z > 0.03) transformed.xy += moved(front.xy) * uUnits;`);
    };
  }
  if (ink) {
    const dress = m.onBeforeCompile;
    m.onBeforeCompile = (s, gl) => {
      dress(s, gl);
      Object.assign(s.uniforms, { uMark: ink.mark, uTattoo: ink.tattoo, uPower: ink.power });
      s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec3 hand; varying vec3 vHand;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHand = hand;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vHand;\n${HAND_INK}`).replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004, 0.003, 0.006), inkOn(vHand));');
    };
  }
  m.customProgramCacheKey = () => (face ? 'body-face' : ink ? 'body-ink' : 'body');
  return m;
};
