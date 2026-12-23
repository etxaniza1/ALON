import { Group } from 'three';
import type { AssetLoader } from '../../../assets/AssetLoader.ts';
import { createShadeMaterial } from '../../../rendering/shadeMaterial.ts';
import { HIDDEN_LAYER } from '../../../rendering/layers.ts';
import type { HeightField } from '../HeightField.ts';

/** Model, where, and turn. */
const SPOTS = [
  ['shade_stand', 3.2, 15.5, 3.4], ['shade_stand', 4, 113, 0.7], ['shade_stand', -14.5, -9, 1.2], ['shade_stand', 61, 74, 2.6], ['shade_stand', -46, 58, 0.3],
] as const;

/** They have been standing here all along. Only film, a mirror and a good pair of lenses are told. */
export class Unseen {
  readonly group = new Group();

  constructor(assets: AssetLoader, field: HeightField) {
    const material = createShadeMaterial();
    for (const [name, x, z, yaw] of SPOTS) {
      const m = assets.mesh('bag', name).clone();
      m.material = material;
      m.layers.set(HIDDEN_LAYER);
      m.position.set(x, field.height(x, z) - 0.03, z);
      m.rotation.y = yaw;
      this.group.add(m);
    }
  }
}
