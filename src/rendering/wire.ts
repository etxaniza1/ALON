import { InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Color, Mesh, ShaderMaterial, type Vector3 } from 'three';
import { GLSL_AIR, shared } from './shared.ts';

const PARTS = 12;

/** Thin things that hang between two points: always at least about a dot wide, and fainter instead of thinner from further off. */
export class Wires {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly from: InstancedBufferAttribute;
  private readonly to: InstancedBufferAttribute;

  /** `half` as wide as that, and how many there can be. */
  constructor(count: number, half: number, colour: string) {
    const g = new InstancedBufferGeometry(), p: number[] = [], index: number[] = [];
    for (let i = 0; i <= PARTS; i++) { p.push(i / PARTS, -1, 0, i / PARTS, 1, 0); if (i) { const a = i * 2 - 2; index.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('aFrom', (this.from = new InstancedBufferAttribute(new Float32Array(count * 4), 4)));
    g.setAttribute('aTo', (this.to = new InstancedBufferAttribute(new Float32Array(count * 3), 3)));
    g.setIndex(index);
    g.instanceCount = count;
    this.mesh = new Mesh(g, new ShaderMaterial({
      name: 'wire', transparent: true, depthWrite: false, side: 2,
      uniforms: { uColour: { value: new Color(colour) }, uHalf: { value: half }, uHaze: shared.uHaze, uHazeDensity: shared.uHazeDensity, uNight: shared.uNight },
      vertexShader: /* glsl */ `
        attribute vec4 aFrom; attribute vec3 aTo;
        uniform float uHalf;
        varying float vDist, vThin;
        void main() {
          vec3 at = mix(aFrom.xyz, aTo, position.x);
          at.y -= aFrom.w * 4.0 * position.x * (1.0 - position.x);
          vDist = distance(at, cameraPosition);
          float wide = max(uHalf, vDist * 0.00085);
          vThin = pow(uHalf / wide, 0.62);
          at += normalize(cross(aTo - aFrom.xyz, cameraPosition - at)) * position.y * wide;
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColour; uniform float uNight;
        varying float vDist, vThin;
        ${GLSL_AIR}
        void main() {
          gl_FragColor = vec4(applyAir(uColour * (1.0 - 0.98 * uNight), vDist), vThin * (1.0 - smoothstep(500.0, 900.0, vDist)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
  }

  /** From one point to another, and how far it hangs down in the middle. */
  hang(i: number, a: Vector3, b: Vector3, sag: number): void {
    this.from.setXYZW(i, a.x, a.y, a.z, sag);
    this.to.setXYZ(i, b.x, b.y, b.z);
    this.from.needsUpdate = this.to.needsUpdate = true;
  }
}
