import { Group, Mesh, type MeshStandardMaterial } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createCreatureMaterial } from '../../rendering/creatureMaterial.ts';

/** Where it was left, how tall it would be out of the ground, and how far it has sunk. */
const SPOT = { x: -84, z: -172, yaw: 0.9, tall: 9, sunk: 2.1, lean: 0.07 } as const;

/** Stone, on its knees, holding up something that is not there. Grass has grown round it. */
export const createStatue = (assets: AssetLoader, physics: PhysicsWorld, height: (x: number, z: number) => number): Group => {
  const { x, z, yaw, tall, sunk, lean } = SPOT, group = new Group(), body = assets.figure('holder').clone(), y = height(x, z);
  body.traverse((o) => { if (o instanceof Mesh) { o.material = createCreatureMaterial(o.material as MeshStandardMaterial); o.castShadow = o.receiveShadow = true; } });
  body.scale.setScalar(tall);
  group.add(body);
  group.position.set(x, y - sunk, z);
  group.rotation.set(lean, yaw, 0, 'YXZ');
  physics.addCylinder(x, y + 1.6, z, 3, tall * 0.27);
  return group;
};
