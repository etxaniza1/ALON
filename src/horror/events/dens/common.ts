import { Vector3 } from 'three';
import type { HappyVisit } from '../../types.ts';
import { DENS_Y, ROOMS, denAt, inSight, type DenId } from '../../../world/burrows/layout.ts';
import type { HorrorContext, HorrorEvent } from '../../types.ts';

/** Is a room out of the player's sight altogether? */
export const unseen = (c: HorrorContext, id: DenId): boolean => {
  const { x, z, r } = ROOMS[id], { eye } = c.observer;
  if (denAt(eye.x, eye.z) === id) return false;
  return [[0, 0], [r * 0.7, 0], [-r * 0.7, 0], [0, r * 0.7], [0, -r * 0.7]].every(([dx, dz]) => !inSight(eye.x, eye.z, x + dx!, z + dz!));
};
export const inRoom = (c: HorrorContext, ...ids: DenId[]): boolean => ids.some((id) => c.place === `den:${id}`);
export const been = (c: HorrorContext, id: DenId): boolean => c.visited.has(`den:${id}`);
export const distance = (c: HorrorContext, id: DenId): number => Math.hypot(c.player.x - ROOMS[id].x, c.player.z - ROOMS[id].z);
/** A point in a room, near its middle or off it. */
export const inside = (id: DenId, dx = 0, y = 1.4, dz = 0): Vector3 => new Vector3(ROOMS[id].x + dx, DENS_Y + y, ROOMS[id].z + dz);

/** Something of him that lasts as long as he does. */
export const visit = (o: Pick<HorrorEvent, 'id' | 'limit' | 'cooldown' | 'weight'> & Partial<HorrorEvent>, come: HappyVisit, after?: (c: HorrorContext) => void): HorrorEvent => ({
  rarity: 'uncommon', ...o, zone: 'burrows', entity: true,
  begin: (c) => {
    if (!come(c)) return null;
    return {
      witnessed: false,
      update(_dt, now) {
        this.witnessed ||= now.happy.seen;
        if (now.happy.active) return false;
        after?.(now);
        return true;
      },
      abort: (now) => { now.happy.dismiss(); after?.(now); },
    };
  },
});

/** Something that is changed while nobody looks, and is over once it has been found, or never is. */
export const change = (o: Pick<HorrorEvent, 'id' | 'limit' | 'cooldown' | 'weight'> & Partial<HorrorEvent>, make: (c: HorrorContext) => void, found: (c: HorrorContext) => boolean, patience = 150): HorrorEvent => ({
  ...o, zone: 'burrows',
  begin: (c) => {
    make(c);
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) { t += dt; this.witnessed = found(now); return this.witnessed || t > patience; },
      abort: () => { /* It stays as it is. */ },
    };
  },
});
