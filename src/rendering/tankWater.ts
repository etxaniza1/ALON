import { ShaderMaterial, Vector2 } from 'three';
import { BASIN, FAR_LAMPS, FAR_TUBES, LAB_Y } from '../world/lab/layout.ts';
import { GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

const f = (n: number): string => n.toFixed(3);
const tubes = FAR_TUBES.filter((t) => t.x < -52), lamps = FAR_LAMPS.filter((l) => l.x < -51.1);

/** Water that has stood for years with nothing over it but two tubes: black, a little green where it is not deep, and still. `uLight` is how much of the tubes there is, `uStir` how much it moves. */
export const createTankWater = (): ShaderMaterial => new ShaderMaterial({
  name: 'tank water', transparent: true, depthWrite: false,
  uniforms: { uTime: shared.uTime, uTorch: shared.uTorch, uTorchAt: shared.uTorchAt, uTorchTo: shared.uTorchTo, uLight: { value: 0 }, uStir: { value: 0 }, uSink: { value: new Vector2(-58, 23.6) } },
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    varying vec3 vWorld; uniform float uTime, uLight, uStir; uniform vec2 uSink;
    ${GLSL_NOISE} ${GLSL_TORCH}
    float wave(vec2 p) {
      float r = length(p - uSink), slow = vnoise(p * 1.3 + uTime * 0.07) * 0.6 + vnoise(p * 3.7 - uTime * 0.11) * 0.25;
      return slow + uStir * (0.5 * vnoise(p * 5.0 + uTime * 1.3) + 0.35 * sin(r * 7.0 + uTime * 5.0) * exp(-r * 0.35));
    }
    void main() {
      vec2 p = vWorld.xz; float e = 0.05, k = 0.006 + 0.022 * uStir, h = wave(p);
      vec3 n = normalize(vec3((h - wave(p + vec2(e, 0.0))) / e * k, 1.0, (h - wave(p + vec2(0.0, e))) / e * k)), view = normalize(vWorld - cameraPosition), r = reflect(view, n);
      r.y = abs(r.y) + 1e-3;
      float fres = 0.05 + 0.95 * pow(1.0 - max(0.0, dot(-view, n)), 4.0), far = 1.0 / (1.0 + 0.1 * distance(vWorld, cameraPosition));
      // What there is up there to be given back: walls, and what gives light.
      vec3 sees = vec3(0.012, 0.014, 0.013) + vec3(0.05, 0.058, 0.054) * uLight * (0.6 + 0.4 * r.y);
      ${tubes.map((t) => `{ vec3 at = vWorld + r * ((${f(LAB_Y + t.y)} - vWorld.y) / r.y); vec2 d = abs(at.xz - vec2(${f(t.x)}, ${f(t.z)})) - vec2(0.62, 0.05); float l = length(max(d, 0.0)); sees += vec3(0.86, 1.0, 0.95) * uLight * (3.2 * smoothstep(0.09, 0.0, l) + 0.22 * exp(-l * 1.6)); }`).join('\n      ')}
      ${lamps.map((l) => `{ vec3 to = vec3(${f(l.x)}, ${f(LAB_Y + l.y)}, ${f(l.z)}) - vWorld; float a = max(0.0, dot(normalize(to), r)); sees += vec3(1.62, 1.3, 0.93) * (0.5 * pow(a, 900.0) + 0.05 * pow(a, 40.0)); }`).join('\n      ')}
      float deep = smoothstep(0.0, 2.2, vWorld.y - ${f(LAB_Y + BASIN)});
      vec3 own = mix(vec3(0.03, 0.045, 0.035), vec3(0.008, 0.013, 0.011), deep) * (0.12 + uLight), scum = vec3(0.11, 0.12, 0.08) * (0.08 + 0.5 * uLight) * smoothstep(0.62, 0.8, vnoise(p * 0.9 + 0.02 * uTime) * 0.7 + 0.3 * vnoise(p * 7.0));
      vec3 c = mix(own + scum * (1.0 - uStir), sees, fres) + torchLight(vWorld, n) * vec3(0.05, 0.07, 0.055) + sees * 0.06 * far;
      gl_FragColor = vec4(c, mix(0.9, 0.985, deep) + 0.015 * fres);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
