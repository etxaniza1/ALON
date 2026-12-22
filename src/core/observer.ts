import { Frustum, Matrix4, Sphere, Vector3, type PerspectiveCamera } from 'three';
import type { Observer } from '../entities/Entity.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import type { World } from '../world/World.ts';

export interface GameObserver extends Observer { refresh(): void }

/** Answers "can the player see that?" from the real camera and whatever stands in the way in this zone. */
export const createObserver = (camera: PerspectiveCamera, player: PlayerController, world: World): GameObserver => {
  const frustum = new Frustum(), m = new Matrix4(), sphere = new Sphere(new Vector3(), 0.6);
  const facing = (p: Vector3): boolean => {
    sphere.center.copy(p);
    sphere.radius = 0.6 + p.distanceTo(camera.position) * 0.03;
    return frustum.intersectsSphere(sphere);
  };
  return {
    eye: camera.position,
    forward: new Vector3(),
    velocity: player.velocity,
    get indoors() { return world.isIndoors; },
    facing,
    sees: (p) => facing(p) && world.current.clear(camera.position, p),
    refresh() {
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      camera.getWorldDirection(this.forward);
    },
  };
};
