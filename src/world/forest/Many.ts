import { InstancedBufferAttribute, InstancedMesh, type BufferGeometry, type Matrix4 } from 'three';

/** One kind of thing, many times over, each with a tone of its own. */
export class Many {
  readonly mesh: InstancedMesh;
  private readonly tones: InstancedBufferAttribute;
  private n = 0;
  constructor(geometry: BufferGeometry, material: ConstructorParameters<typeof InstancedMesh>[1], most: number, shadow: boolean) {
    this.tones = new InstancedBufferAttribute(new Float32Array(most), 1);
    geometry.setAttribute('tone', this.tones);
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
  }
  begin(): void { this.n = 0; }
  put(m: Matrix4, tone: number): void { if (this.n >= this.tones.count) return; this.mesh.setMatrixAt(this.n, m); this.tones.setX(this.n++, tone); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = this.tones.needsUpdate = true; }
}
