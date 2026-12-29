import { CustomBlending, DoubleSide, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector4 } from 'three';
import { CONFIG } from '../config/gameConfig.ts';

const D = CONFIG.dawn;
/** What it gives, and what it lets through: against so pale a sky, light alone would not be seen. */
const over = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, toneMapped: false } as const;

/** A flame that is far off: never smaller than a spark between the trunks. `lit`: how much it burns. */
export const createGlow = (): ShaderMaterial => new ShaderMaterial({
  ...over,
  uniforms: { uHigh: { value: 1 }, uSize: { value: CONFIG.lamps.glow } },
  vertexShader: /* glsl */ `
    attribute float lit; uniform float uHigh, uSize; varying float vLit;
    void main() {
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      // A little nearer than it is, or its own tin would be in front of it.
      at.z += 0.12;
      gl_Position = projectionMatrix * at;
      vLit = lit * smoothstep(${CONFIG.lamps.seen.toFixed(1)}, ${(CONFIG.lamps.seen * 0.6).toFixed(1)}, -at.z);
      gl_PointSize = vLit > 0.003 ? uHigh * projectionMatrix[1][1] * 0.5 * max(uSize * (0.5 + 0.5 * lit) / max(0.4, -at.z), 0.03) : 0.0;
    }`,
  fragmentShader: /* glsl */ `
    varying float vLit;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vLit < 0.003) discard;
      float core = exp(-r * r * 90.0), halo = pow(1.0 - r, 2.6);
      gl_FragColor = vec4(vec3(1.0, 0.78, 0.42) * core * 1.4 + vec3(1.0, 0.5, 0.14) * halo * 0.6, 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb, min(1.0, core + halo * 0.8)) * vLit;
    }`,
});

/** That way, as it is over the light that burns: x and z of the way there, how much of the sky it has, how strong it is. In the mist the wood does the same (forestMaterial.ts). */
export const dawn: { value: Vector4 } = { value: new Vector4(0, 1, 0, 0) };
/** `d`: which way one looks. How much of what is there is that light, and what colour it is. */
export const GLSL_DAWN = /* glsl */ `
  uniform vec4 uDawn;
  vec4 dawn(vec3 d) {
    float off = 1.0 - dot(d.xz / max(length(d.xz), 1e-4), uDawn.xy), up = max(0.0, d.y), a = exp(-off * mix(${D.narrow[0].toFixed(1)}, ${D.narrow[1].toFixed(1)}, uDawn.z)) * exp(-up * mix(${D.low[0].toFixed(1)}, ${D.low[1].toFixed(1)}, uDawn.z));
    return vec4(mix(vec3(0.80, 0.24, 0.05), vec3(1.0, 0.50, 0.14), a), min(0.94, a * uDawn.w));
  }`;
/** The sky is warm over the light that burns, behind every tree there is, from wherever one looks at it. */
export const createDawn = (): ShaderMaterial => new ShaderMaterial({
  ...over, side: DoubleSide, uniforms: { uDawn: dawn },
  vertexShader: /* glsl */ `
    uniform vec4 uDawn; varying vec3 vWay;
    void main() {
      vWay = vec3(uDawn.x, -0.1, uDawn.y) + vec3(-uDawn.y, 0.0, uDawn.x) * position.x * 2.2 + vec3(0.0, position.y * 3.0, 0.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + vWay * 100.0, 1.0);
      // Further off than anything that stands there.
      gl_Position.z = gl_Position.w * 0.99999;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vWay; ${GLSL_DAWN}
    void main() {
      vec4 c = dawn(normalize(vWay));
      c.a *= smoothstep(-0.1, 0.0, vWay.y);
      gl_FragColor = vec4(c.rgb, 1.0);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb, 1.0) * c.a;
    }`,
});
