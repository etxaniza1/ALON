import { InstancedMesh, Matrix4, Object3D, Vector3 } from 'three';
import { WORLD_SIZE } from '../HeightField.ts';
import { SITE } from '../site.ts';
import { PLACES } from './layout.ts';
import type { Stage } from './Stage.ts';

const SIDE = 15, GAP = 1.25, MISSING = 7 * SIDE + 9, ROW = 8, ROWS = 6;

/** Two hundred and twenty-four flowers in perfect rows, and the one that is not there. */
export class Flowers {
  private readonly field: InstancedMesh;
  /** The same rows, elsewhere: they come up beside the path to the house, one row at a time. */
  private readonly spread: InstancedMesh;
  private readonly spots: Vector3[] = [];
  private readonly strays: Vector3[] = [];
  private readonly dummy = new Object3D();

  constructor(stage: Stage) {
    const { geometry } = stage.s.assets.mesh('places', 'bloom'), height = (x: number, z: number): number => stage.s.field.height(x, z);
    const { x: cx, z: cz } = PLACES.flowers;
    for (let i = 0; i < SIDE * SIDE; i++) {
      if (i === MISSING) continue;
      const x = cx + ((i % SIDE) - (SIDE - 1) / 2) * GAP, z = cz + (Math.floor(i / SIDE) - (SIDE - 1) / 2) * GAP;
      this.spots.push(new Vector3(x, height(x, z), z));
    }
    for (let r = 0; r < ROWS; r++)
      for (let i = 0; i < ROW; i++) {
        // Either side of the way to the door, and nearer to it each time.
        const x = (i < ROW / 2 ? -1 : 1) * (2.2 + (i % (ROW / 2)) * GAP), z = 27 - r * GAP * 2;
        this.strays.push(new Vector3(x, SITE.base, z));
      }
    for (const p of this.strays) p.y = height(p.x, p.z);
    const make = (n: number): InstancedMesh => {
      const m = new InstancedMesh(geometry, stage.material, n);
      m.castShadow = m.receiveShadow = true;
      stage.group.add(m);
      return m;
    };
    this.field = make(this.spots.length);
    this.spread = make(this.strays.length);
    this.reset();
  }

  reset(): void {
    // Facing away from the sun, which no flower does.
    this.write(this.field, this.spots, () => Math.atan2(-0.42, -0.52));
    this.setSpread(0);
  }

  get rows(): number { return this.spread.count / ROW; }
  setSpread(rows: number): void {
    this.spread.count = Math.min(ROWS, rows) * ROW;
    this.spread.visible = rows > 0;
    // They face the door.
    this.write(this.spread, this.strays, (p) => Math.atan2(-p.x, 9 - p.z));
  }

  /** Every one of them, exactly, towards a point. */
  face(at: Vector3): void {
    this.write(this.field, this.spots, (p) => Math.atan2(at.x - p.x, at.z - p.z));
  }

  private write(mesh: InstancedMesh, spots: readonly Vector3[], yaw: (p: Vector3) => number): void {
    const m = new Matrix4();
    spots.forEach((p, i) => {
      this.dummy.position.copy(p);
      this.dummy.rotation.y = yaw(p);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, m.copy(this.dummy.matrix));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }

  update(player: Vector3): void {
    const c = PLACES.flowers;
    this.field.position.set(Math.round((player.x - c.x) / WORLD_SIZE) * WORLD_SIZE, 0, Math.round((player.z - c.z) / WORLD_SIZE) * WORLD_SIZE);
  }
}
