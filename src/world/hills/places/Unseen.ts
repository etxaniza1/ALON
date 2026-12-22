import { Group } from 'three';
import type { AssetLoader } from '../../../assets/AssetLoader.ts';
import { createShadeMaterial } from '../../../rendering/dollMaterial.ts';
import { HIDDEN_LAYER } from '../../../rendering/layers.ts';
import type { HeightField } from '../HeightField.ts';
import { PLACES } from './layout.ts';

/** Model, place, offset from it, lift and turn. */
const SPOTS = [
  ['shade_stand', PLACES.circle, 0, 0.9, 0, 1.2], ['shade_stand', PLACES.pond, 2.2, -3.4, 0.9, 2.6], ['shade_stand', PLACES.yellow, 1.9, 6.4, 0, 0.2], ['shade_stand', PLACES.tv, -1.6, 2.4, 0, 2.6],
  ['shade_stand', PLACES.park, -2.4, 3.2, 0, -0.8], ['shade_stand', PLACES.tree, 3.1, 1.4, 0, 0.6], ['shade_stand', PLACES.tunnel, 0.4, -14.6, 0, 3.1], ['shade_stand', PLACES.door, 1.9, 2.2, 0, 0.4],
  ['shade_stand', { x: 0, z: 0 }, 3.2, 15.5, 0, 3.4], ['shade_stand', { x: 11, z: 121 }, -7, -9, 0, 0.7],
] as const;

/** They have been standing here all along. Only film, a mirror and a good pair of lenses are told. */
export class Unseen {
  readonly group = new Group();

  constructor(assets: AssetLoader, field: HeightField) {
    const material = createShadeMaterial();
    for (const [name, at, dx, dz, lift, yaw] of SPOTS) {
      const m = assets.mesh('bag', name).clone(), x = at.x + dx, z = at.z + dz;
      m.material = material;
      m.layers.set(HIDDEN_LAYER);
      m.position.set(x, field.height(x, z) + lift - 0.03, z);
      m.rotation.y = yaw;
      this.group.add(m);
    }
  }
}
