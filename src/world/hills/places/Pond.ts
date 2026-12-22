import { CircleGeometry, Group, Mesh, MeshBasicMaterial, Vector3, type Texture } from 'three';
import { createWaterMaterial, type WaterMaterial } from '../../../rendering/water.ts';
import type { HeightField } from '../HeightField.ts';
import { PLACES, POND, groundOf } from './layout.ts';

const STEPS = 9;

/** Still water. It shows the sky, and now and then somebody standing where nobody is. */
export class Pond {
  readonly group = new Group();
  readonly level: number;
  /** End of the trail of wet prints, for knowing whether they have been noticed. */
  readonly printsAt = new Vector3();
  private readonly water: WaterMaterial;
  private readonly prints = new Group();

  constructor(clouds: Texture, field: HeightField) {
    const { x, z } = PLACES.pond, ground = groundOf('pond', (a, b) => field.height(a, b));
    this.level = ground + POND.water;
    this.water = createWaterMaterial(clouds);
    const surface = new Mesh(new CircleGeometry(POND.edge, 64).rotateX(-Math.PI / 2), this.water.material);
    surface.position.set(x, this.level, z);
    this.group.add(surface, this.prints);

    // Out of the water, up the sand, and then no further.
    const wet = new MeshBasicMaterial({ color: 0x2b2114, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const sole = new CircleGeometry(1, 14).rotateX(-Math.PI / 2), out = Math.atan2(30, -63), c = Math.cos(out), s = Math.sin(out);
    for (let i = 0; i < STEPS; i++) {
      const r = 8.6 + i * 0.46, side = i % 2 ? 0.13 : -0.13;
      for (const [ahead, w, l] of [[0.05, 0.05, 0.085], [-0.08, 0.036, 0.05]] as const) {
        const m = new Mesh(sole, wet), px = x + c * (r + ahead) - s * side, pz = z + s * (r + ahead) + c * side;
        m.position.set(px, field.height(px, pz) + 0.012, pz);
        m.rotation.set(Math.atan((field.height(px, pz - 0.2) - field.height(px, pz + 0.2)) / -0.4), -out, Math.atan((field.height(px + 0.2, pz) - field.height(px - 0.2, pz)) / 0.4), 'XZY');
        m.scale.set(l, 1, w);
        this.prints.add(m);
        this.printsAt.copy(m.position);
      }
    }
    this.reset();
  }

  reset(): void { this.prints.visible = false; this.reflect(null, 0); }
  get hasPrints(): boolean { return this.prints.visible; }
  setPrints(on: boolean): void { this.prints.visible = on; }

  /** Give the water a figure to reflect, standing at a point on the far shore. */
  reflect(at: Vector3 | null, strength: number): void {
    this.water.ghost.value.set(at?.x ?? 0, at?.y ?? 0, at?.z ?? 0, at ? strength : 0);
  }
}
