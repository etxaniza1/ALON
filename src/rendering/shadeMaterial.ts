import { ShaderMaterial } from 'three';

/** Something that is only there in the pictures of certain things. Flat, and darker than the room. */
export const createShadeMaterial = (): ShaderMaterial =>
  new ShaderMaterial({
    name: 'shade', transparent: true,
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vW; void main() { float e = max(0.0, dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(vec3(0.012, 0.012, 0.016), smoothstep(0.05, 0.55, e) * 0.93); }',
  });
