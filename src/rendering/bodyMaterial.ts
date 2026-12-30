import { DoubleSide, MeshLambertMaterial, Vector3, type Color, type MeshStandardMaterial } from 'three';
import { BODY } from '../config/body.ts';
import { CEL, type CelLook } from '../config/cel.ts';
import { GLSL_CEL, GLSL_CEL_SUN, celUniforms } from './cel.ts';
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
 * The player's own clothes, skin and hair, in two flat tones. One material for both worlds: walking through a door
 * only moves `indoors`, and nothing is compiled again.
 */
export const createBodyMaterial = (source: MeshStandardMaterial, light: BodyLighting, face: Face | null = null, ink: HandInk | null = null, look: CelLook = CEL.skin): MeshLambertMaterial => {
  const m = new MeshLambertMaterial({ map: source.map, color: source.color, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, celUniforms(look), { uAround: light.around, uIndoors: light.indoors, uLamp: light.lamp ?? LAMP }, face && { uBrows: face.brows, uUnits: face.units });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld, vEdge; attribute vec4 edge; uniform vec3 uSunDirection;')
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        { vec3 way = edge.xyz;
        #ifdef USE_SKINNING
          way = (skinMatrix * vec4(way, 0.0)).xyz;
        #endif
        vEdge = normalMatrix * way; }`)
      // Seen from this near, the shadow map is far too coarse for a sleeve on a chest. What is asked
      // instead is whether something else, a roof or a wall, stands between the body and the sun.
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #ifdef USE_SHADOWMAP
          worldPosition.xyz += uSunDirection * 1.4;
        #endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld, vEdge; uniform vec3 uAround, uLamp, uLift, uShade, uRim, uRing; uniform vec2 uCel; uniform float uIndoors, uPale;\n${GLSL_AIR} ${GLSL_TORCH} ${GLSL_CEL}`)
      // Its painting, without the smallest of what is in it.
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n diffuseColor *= texture2D(map, vMapUv, uCel.x);\n#endif\ndiffuseColor.rgb *= uLift;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP
          normal = normalize(mix(nonPerturbedNormal, normal, 0.3));
        #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${GLSL_CEL_SUN}`)
      .replace('#include <opaque_fragment>', `
        vec3 nWorld = inverseTransformDirection(normal, viewMatrix);
        float lamped = celStep(dot(nWorld, normalize(uLamp)), 0.06), bright = mix(sunny, lamped, uIndoors);
        vec3 roomLight = uAround * mix(uShade, vec3(1.0), lamped);
        vec3 toTorch = normalize(uTorchAt - vWorld);
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * roomLight, uIndoors) + diffuseColor.rgb * torchLight(vWorld, toTorch) * mix(0.3, 0.85, celStep(dot(nWorld, toTorch), 0.1));
        // What there is of light here, whatever it falls on.
        vec3 here = mix(open_, uAround, uIndoors);
        vec3 eye_ = normalize(vViewPosition), side_ = dot(vEdge, vEdge) > 0.01 ? normalize(vEdge) : normal;
        if (dot(side_, eye_) < 0.0) side_ = -side_;
        float nv = max(0.0, dot(side_, eye_));
        // Hair: a ring round the head, broken by every lock.
        if (uCel.y > 0.5) {
          float lock = (dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * uPale * 2.3 - 0.012) * 7.0, up = nWorld.y * 0.92 + normal.z * 0.18 - 0.5;
          float ring = 0.9 * smoothstep(0.066, 0.05, abs(up + clamp(lock, -0.1, 0.14))) + 0.5 * smoothstep(0.03, 0.018, abs(up + 0.17 + clamp(lock, -0.05, 0.08)));
          outgoingLight = mix(outgoingLight, uRing * here * (0.45 + 0.55 * bright), min(1.0, ring) * smoothstep(0.0, 0.25, nv));
        }
        outgoingLight += uRim * here * celStep(1.0 - nv + 0.14 * nWorld.y, 0.74) * step(-0.2, nWorld.y);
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
