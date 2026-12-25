import { ShaderMaterial, type Vector3 } from 'three';

/** Clean glass: nothing to be seen of it but what it gives back of the light, more of it from the side. */
export const createPaneMaterial = (): ShaderMaterial => new ShaderMaterial({
  name: 'pane', transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec3 vWorld; varying vec3 vN;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    varying vec3 vWorld; varying vec3 vN;
    void main() {
      vec3 e = normalize(cameraPosition - vWorld);
      float side = pow(1.0 - abs(dot(normalize(vN), e)), 3.0), u = vWorld.x + vWorld.z + vWorld.y * 0.6 + (cameraPosition.x + cameraPosition.z) * 0.35;
      // Two streaks that move as one goes by.
      float streak = smoothstep(0.18, 0.2, abs(fract(u * 0.45) - 0.5)) - smoothstep(0.3, 0.32, abs(fract(u * 0.45) - 0.5));
      gl_FragColor = vec4(vec3(0.86, 0.93, 0.95), 0.03 + 0.04 * streak + 0.3 * side);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** The same, thick, and giving way: `cracks` is how many times it has been hit, from 0 to 3, always at `at`. */
export const createCellGlass = (at: Vector3, cracks: { value: number }): ShaderMaterial => new ShaderMaterial({
  name: 'cell glass', transparent: true, depthWrite: false, uniforms: { uAt: { value: at }, uCracks: cracks },
  vertexShader: /* glsl */ `
    varying vec3 vWorld; varying vec3 vN;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    varying vec3 vWorld; varying vec3 vN; uniform vec3 uAt; uniform float uCracks;
    float h1(float n) { return fract(sin(n * 91.3 + 4.7) * 43758.5); }
    /** Lines out from one point, and others between them, as far as it has got. */
    float star(vec2 q, float n, float seed, float far) {
      float r = length(q), a = (atan(q.y, q.x) / 6.28318 + 0.5) * n, i = floor(a), side = fract(a), w = fwidth(r) * 0.8 + 0.0012;
      float line = 0.5 + 0.34 * (h1(i + seed) - 0.5) + 0.05 * sin(r * 21.0 + i * 3.0 + seed), reach = far * (0.45 + 0.75 * h1(i * 1.7 + seed));
      float spoke = (1.0 - smoothstep(w * 0.5, w * 1.6, abs(side - line) * 6.28318 * r / n)) * step(r, reach);
      float k = r / 0.11 + 0.7 * h1(i + seed * 2.0) + 0.5 * side, ring = (1.0 - smoothstep(w * 0.4, w * 1.4, abs(fract(k) - 0.5) * 0.11)) * step(h1(floor(k) * 7.0 + i + seed), 0.75 - r / far) ;
      return max(spoke, ring);
    }
    void main() {
      vec3 e = normalize(cameraPosition - vWorld);
      float side = pow(1.0 - abs(dot(normalize(vN), e)), 3.0), u = vWorld.x + vWorld.z + vWorld.y * 0.6 + (cameraPosition.x + cameraPosition.z) * 0.35;
      float streak = smoothstep(0.18, 0.2, abs(fract(u * 0.45) - 0.5)) - smoothstep(0.3, 0.32, abs(fract(u * 0.45) - 0.5));
      vec2 q = vWorld.xy - uAt.xy; float c = 0.0;
      if (uCracks > 0.5) c = star(q, 11.0, 3.0, 0.7);
      if (uCracks > 1.5) c = max(c, max(star(q, 17.0, 31.0, 1.5), star(q - vec2(0.32, -0.21), 9.0, 53.0, 0.6)));
      if (uCracks > 2.5) c = 1.0;
      gl_FragColor = vec4(mix(vec3(0.82, 0.93, 0.92), vec3(1.0), c), 0.05 + 0.05 * streak + 0.32 * side + 0.7 * c);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
