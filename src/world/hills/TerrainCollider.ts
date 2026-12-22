import type { Collider } from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import type { HeightField } from './HeightField.ts';
import { inTerrainHole } from './site.ts';

const SIZE = 48;
const REBUILD = 10;

/** The patch of ground under the player, rebuilt as they walk. Same triangles as the drawn terrain. */
export class TerrainCollider {
  private readonly physics: PhysicsWorld;
  private readonly field: HeightField;
  private collider: Collider | null = null;
  private cx = NaN;
  private cz = NaN;

  constructor(physics: PhysicsWorld, field: HeightField) {
    this.physics = physics;
    this.field = field;
  }

  update(x: number, z: number): void {
    if (Math.abs(x - this.cx) < REBUILD && Math.abs(z - this.cz) < REBUILD) return;
    this.cx = Math.round(x);
    this.cz = Math.round(z);
    const n = SIZE, w = n + 1, half = n / 2;
    const vertices = new Float32Array(w * w * 3), index: number[] = [];
    for (let j = 0, k = 0; j < w; j++)
      for (let i = 0; i < w; i++) {
        const wx = this.cx + i - half, wz = this.cz + j - half;
        vertices[k++] = wx;
        vertices[k++] = this.field.at(wx, wz);
        vertices[k++] = wz;
        if (i === n || j === n || inTerrainHole(wx + 0.5, wz + 0.5)) continue;
        const a = j * w + i;
        index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    const next = this.physics.addMesh(vertices, new Uint32Array(index));
    if (this.collider) this.physics.remove(this.collider);
    this.collider = next;
  }
}
