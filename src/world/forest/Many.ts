import { InstancedBufferAttribute, InstancedMesh, type BufferGeometry, type Matrix4 } from 'three';

/** One kind of thing, many times over, each with a tone of its own. */
export class Many {
  readonly mesh: InstancedMesh;
  private readonly tones: InstancedBufferAttribute;
  /** All of them as they were put down, for one that is sifted. */
  private readonly all: { at: Float32Array; tone: Float32Array; unseen: Uint8Array } | null;
  private n = 0;
  /** `sifted`: only what is in view is drawn, once `sift` has been told which that is. */
  constructor(geometry: BufferGeometry, material: ConstructorParameters<typeof InstancedMesh>[1], most: number, shadow: boolean, sifted = false) {
    this.tones = new InstancedBufferAttribute(new Float32Array(most), 1);
    geometry.setAttribute('tone', this.tones);
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    this.all = sifted ? { at: new Float32Array(most * 16), tone: new Float32Array(most), unseen: new Uint8Array(most) } : null;
    if (sifted) this.mesh.count = 1;
  }
  begin(): void { this.n = 0; }
  /** `unseen`: it is there for its shadow. */
  put(m: Matrix4, tone: number, unseen = false): void {
    if (this.n >= this.tones.count) return;
    if (this.all) { m.toArray(this.all.at, this.n * 16); this.all.tone[this.n] = tone; this.all.unseen[this.n] = unseen ? 1 : 0; } else { this.mesh.setMatrixAt(this.n, m); this.tones.setX(this.n, tone); }
    this.n++;
  }
  end(): void { if (!this.all) this.show(this.n, this.n); }
  /** What of it is in view, which is drawn, and what is only near enough for its shadow to be. */
  sift(seen: (x: number, y: number, z: number) => boolean, casts: (x: number, z: number) => boolean): void {
    const { all, mesh, tones, n } = this;
    if (!all) return;
    const to = mesh.instanceMatrix.array as Float32Array, tone = tones.array as Float32Array;
    let k = 0, first = 0;
    for (const pass of mesh.castShadow ? [true, false] : [true]) {
      for (let i = 0; i < n; i++) {
        const o = i * 16, x = all.at[o + 12]!, z = all.at[o + 14]!;
        if ((all.unseen[i] === 0 && seen(x, all.at[o + 13]!, z)) !== pass || (!pass && !casts(x, z))) continue;
        for (let j = 0; j < 16; j++) to[k * 16 + j] = all.at[o + j]!;
        tone[k++] = all.tone[i]!;
      }
      if (pass) first = k;
    }
    this.show(first, k);
  }
  private show(seen: number, casts: number): void {
    const { mesh, tones } = this;
    mesh.visible = casts > 0;
    mesh.count = seen;
    if (casts !== seen) { mesh.onBeforeShadow = () => { mesh.count = casts; }; mesh.onBeforeRender = () => { mesh.count = seen; }; } else { mesh.onBeforeShadow = mesh.onBeforeRender = () => {}; }
    for (const a of [mesh.instanceMatrix, tones]) { a.clearUpdateRanges(); a.addUpdateRange(0, casts * a.itemSize); a.needsUpdate = true; }
  }
}
