import { Group, type Mesh, Vector3 } from 'three';
import type { AssetLoader } from '../../../assets/AssetLoader.ts';
import { createToolMaterial } from '../../../rendering/toolMaterial.ts';
import type { HeightField } from '../HeightField.ts';
import type { HorrorSight } from './sight.ts';

/** Where they turn up, in order. */
const SPOTS = [[1.9, 12.4], [-85.4, 9.4], [12.6, 119.4], [-19.2, 82.3], [102.2, 55.8], [-59.4, 113.6]] as const;

/** From a shelf in another place. Each one faces whoever finds it, or did a moment ago. */
export class Dolls {
  readonly group = new Group();
  private readonly all: Mesh[];
  private readonly at = new Vector3();

  constructor(assets: AssetLoader, field: HeightField) {
    const material = createToolMaterial();
    this.all = SPOTS.map(([x, z]) => {
      const m = assets.mesh('bag', 'doll').clone();
      m.material = material;
      m.position.set(x, field.height(x, z) - 0.01, z);
      m.castShadow = true;
      m.visible = false;
      this.group.add(m);
      return m;
    });
  }

  reset(): void { for (const m of this.all) m.visible = false; }

  spread(level: number, sight: HorrorSight | null): void {
    this.all.forEach((m, i) => {
      const seen = sight !== null && (sight.eye.distanceTo(m.position) < 5 || sight.facing(this.at.copy(m.position)));
      if (seen) return;
      m.visible = i < level;
      if (sight) m.rotation.y = Math.atan2(sight.eye.x - m.position.x, sight.eye.z - m.position.z);
    });
  }
}
