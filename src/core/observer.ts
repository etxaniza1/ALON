import { Frustum, Matrix4, Sphere, Vector3, type PerspectiveCamera } from 'three';
import type { Observer } from '../entities/Entity.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import { Burrow } from '../world/hills/Burrow.ts';
import type { Door } from '../world/hills/Door.ts';
import type { HeightField } from '../world/hills/HeightField.ts';
import { SITE } from '../world/hills/site.ts';
import type { World } from '../world/World.ts';

export interface GameObserver extends Observer { refresh(): void }

/** Answers "can the player see that?" from the real camera, the hills, and the walls of the house. */
export const createObserver = (camera: PerspectiveCamera, player: PlayerController, world: World, field: HeightField, frontDoor: Door): GameObserver => {
  const frustum = new Frustum(), m = new Matrix4(), sphere = new Sphere(new Vector3(), 0.6);
  const facing = (p: Vector3): boolean => {
    sphere.center.copy(p);
    sphere.radius = 0.6 + p.distanceTo(camera.position) * 0.03;
    return frustum.intersectsSphere(sphere);
  };
  const roomBelow = (p: Vector3): string | null => Burrow.room(p);
  return {
    eye: camera.position,
    forward: new Vector3(),
    velocity: player.velocity,
    get indoors() { return world.isIndoors; },
    facing,
    sees(p) {
      if (!facing(p)) return false;
      const e = camera.position, a = roomBelow(e), b = roomBelow(p);
      if (a !== null || b !== null) {
        // Between rooms: only the same room, or looking straight along the way in.
        if (a === b) return true;
        const pair = [a, b];
        if (pair.includes('entry') && (pair.includes('living') || pair.includes(null))) return pair.includes('living') || frontDoor.amount > 0.4 || (e.z > SITE.doorZ && p.z > SITE.doorZ - 0.4);
        return pair.includes('living') && (pair.includes('kitchen') || pair.includes('hall')) && Math.abs(e.z - p.z) < 3.2;
      }
      return field.clearLine(e.x, e.y, e.z, p.x, p.y, p.z);
    },
    refresh() {
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      camera.getWorldDirection(this.forward);
    },
  };
};
