import { ShaderMaterial } from 'three';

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
