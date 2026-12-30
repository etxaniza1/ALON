import { CustomBlending, DoubleSide, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { GLSL_NOISE, shared } from './shared.ts';

/**
 * What there is in the ring while it is on: it goes round, and the further in one looks the further away it is. Drawn on a
 * disc whose edge is at 1. `uOpen`: how much of it there is. `uTurn`: how far it has gone round.
 */
export const createRiftMaterial = (): ShaderMaterial => new ShaderMaterial({
  name: 'rift', transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  uniforms: { uTime: shared.uTime, uOpen: { value: 0 }, uTurn: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vAt, vView;
    void main() { vAt = position; vView = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec3 vAt, vView; uniform float uTime, uOpen, uTurn;
    ${GLSL_NOISE}
    /** One of the layers of it, so much further off: arms that wind inwards. */
    vec3 layer(vec2 p, float deep, float seed) {
      float r = length(p), a = atan(p.y, p.x), wind = a * 2.0 + 5.5 * log(r + 0.05) - uTurn * (1.0 + deep);
      vec2 q = vec2(cos(wind), sin(wind)) * (1.2 + r * 1.5) + seed;
      float arms = vnoise(q * 1.7 + r * 2.0) * 0.65 + vnoise(q * 4.3 - uTurn * 0.35) * 0.35;
      float thread = smoothstep(0.56, 0.78, arms), thin = smoothstep(0.70, 0.74, vnoise(q * 7.0 + seed * 3.0));
      vec3 cold = mix(vec3(0.05, 0.13, 0.20), vec3(0.62, 0.86, 1.0), thread);
      return cold * (0.22 + thread) + vec3(1.0, 0.94, 0.8) * thin * 0.55 * smoothstep(0.1, 0.5, r);
    }
    void main() {
      vec2 p = vAt.xy; float r = length(p); vec3 view = normalize(vAt - vView); vec2 slip = view.xy / max(0.25, abs(view.z));
      float edge = 1.0 - smoothstep(0.90, 1.0, r + 0.05 * (vnoise(vec2(atan(p.y, p.x) * 5.0, uTurn * 1.3)) - 0.5)), hold = smoothstep(1.02 - uOpen * 1.1, 1.12 - uOpen * 1.1, 1.0 - r + 0.12);
      vec3 c = vec3(0.0); float left = 1.0;
      for (int i = 0; i < 4; i++) { float d = float(i) * 0.55; vec2 at = (p + slip * d * 0.5) * (1.0 + d * 0.55); if (length(at) < 2.6) c += left * layer(at, d, float(i) * 7.3); left *= 0.62; }
      // In the middle there is nothing at all.
      float eye = smoothstep(0.05, 0.42, length(p + slip * 0.55));
      c *= eye * (0.55 + 0.75 * smoothstep(0.35, 1.0, r));
      c += vec3(0.55, 0.80, 1.0) * pow(smoothstep(0.62, 0.97, r), 3.0) * 1.1;
      c = c * 0.5 * mix(vec3(0.72, 0.9, 1.08), vec3(1.0), smoothstep(0.7, 1.0, r)); float k = edge * hold * uOpen;
      gl_FragColor = vec4(c * k, k * mix(1.0, 0.86, r));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
