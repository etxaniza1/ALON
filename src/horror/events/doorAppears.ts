import { Vector3 } from 'three';
import { range } from '../../core/rng.ts';
import type { HorrorContext, HorrorEvent } from '../types.ts';

/** Level, open ground, away from anything else, that the player is not looking at. */
const findSpot = (c: HorrorContext): { at: Vector3; yaw: number } | null => {
  const { field } = c.hills, p = c.player, at = new Vector3();
  for (let i = 0; i < 90; i++) {
    const a = range(c.rng, 0, Math.PI * 2), d = range(c.rng, 16, 46);
    at.set(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d);
    if (field.slope(at.x, at.z) > 0.32 || Math.hypot(at.x, at.z) < 34 || c.hills.placeAt(at) !== null) continue;
    at.y = field.height(at.x, at.z) + 0.02;
    if (c.observer.facing(at)) continue;
    // Behind them, but not behind a hill.
    const { eye } = c.observer;
    if (!field.clearLine(eye.x, eye.y, eye.z, at.x, at.y + 1.1, at.z)) continue;
    return { at, yaw: Math.atan2(p.x - at.x, p.z - at.z) };
  }
  return null;
};

/** There is a door here now. */
export const doorAppears: HorrorEvent = {
  id: 'door_appears',
  limit: 3,
  cooldown: 260,
  weight: (c) => (!c.indoors && !c.hills.places.wandering.present && c.time > 180 ? 1.2 + 0.5 * c.traces.door : 0),
  begin: (c) => {
    const spot = findSpot(c), door = c.hills.places.wandering;
    if (!spot) return null;
    door.place(spot.at.x, spot.at.y, spot.at.z, spot.yaw);
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (!door.present) return true;
        if (now.observer.sees(door.position)) this.witnessed = true;
        const d = now.player.distanceTo(door.position);
        if (t < 75 || d < 12 || now.observer.facing(door.position)) return false;
        door.hide();
        return true;
      },
      abort: () => door.hide(),
    };
  },
};
