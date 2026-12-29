import { BufferAttribute, type BufferGeometry, Mesh, MeshStandardMaterial, type Material } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import { createLit, createMade } from '../../rendering/forestMaterial.ts';
import { DEEP } from './pieces.ts';

/** What is lit by itself, and not by the day: a lamp or the sky over it was painted on it in Blender. */
const LIT = ['room', 'shaft', 'shape'];

/** What four people left in the wood and what they found there, as Blender made it (tools/blender/wood), each on the origin of its place. */
export class Made {
  private readonly assets: AssetLoader;
  private readonly skins = new Map<string, Material>();
  private readonly shapes = new Map<string, BufferGeometry>();
  private readonly day: { value: number };

  /** `day`: how much of its light there is, for what the sky gets into. */
  constructor(assets: AssetLoader, day: { value: number }) { this.assets = assets; this.day = day; }

  /** One of them, by the name it has there. As many as one likes. */
  one(name: string): Mesh {
    const from = this.assets.mesh('wood', name), m = new Mesh(this.shape(name, from), this.skin(from.material as MeshStandardMaterial));
    m.castShadow = m.receiveShadow = !LIT.includes((from.material as MeshStandardMaterial).name);
    return m;
  }
  /** In metres, and not as it was packed. */
  private shape(name: string, from: Mesh): BufferGeometry {
    const known = this.shapes.get(name);
    if (known) return known;
    from.updateWorldMatrix(true, false);
    const g = from.geometry.clone();
    for (const [key, a] of Object.entries(g.attributes)) {
      const n = a.itemSize, out = new Float32Array(a.count * n);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = a.getComponent(i, k);
      g.setAttribute(key, new BufferAttribute(out, n));
    }
    g.applyMatrix4(from.matrixWorld);
    // How much of it the mist has, the deeper the more.
    const kind = (from.material as MeshStandardMaterial).name, p = g.attributes.position!;
    if (LIT.includes(kind)) g.setAttribute('fade', new BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => (kind === 'shaft' ? Math.min(1, Math.max(0, (-p.getY(i) - 7) / (DEEP - 14))) ** 1.15 : kind === 'shape' ? 0.72 : 0)), 1));
    this.shapes.set(name, g);
    return g;
  }
  private skin({ name, map, normalMap }: MeshStandardMaterial): Material {
    let m = this.skins.get(name);
    if (!m) this.skins.set(name, (m = LIT.includes(name) ? createLit(map, name === 'room' ? undefined : this.day) : createMade(map!, normalMap!)));
    return m;
  }
}
