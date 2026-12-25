import { ShaderMaterial, type Color } from 'three';

/** `grain` and, finer and finer over it, `cloud`: 0 .. 1. */
export const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
  float cloud(vec2 p) { return grain(p) * 0.55 + grain(p * 2.3 + 7.0) * 0.3 + grain(p * 5.1 + 3.0) * 0.15; }`;

/** Drops of it: black, and wet. */
export const createInkMaterial = (light: { value: Color }): ShaderMaterial => new ShaderMaterial({
  name: 'ink', uniforms: { uLight: light },
  vertexShader: /* glsl */ `
    varying vec3 vN, vV;
    void main() { mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); mat3 r = mat3(m); vN = r * (normal / vec3(dot(r[0], r[0]), dot(r[1], r[1]), dot(r[2], r[2]))); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uLight; varying vec3 vN, vV;
    void main() {
      vec3 n = normalize(vN), v = normalize(vV), h = normalize(normalize(vec3(-0.35, 0.85, 0.4)) + v);
      float rim = pow(1.0 - max(0.0, dot(n, v)), 3.0);
      gl_FragColor = vec4(vec3(0.004, 0.003, 0.006) + uLight * (0.75 * pow(max(0.0, dot(n, h)), 60.0) + 0.09 * rim * (0.5 + 0.5 * n.y)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
