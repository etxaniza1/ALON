import { Vector3 } from 'three';
import { PLACES } from '../../world/hills/places/layout.ts';
import type { HorrorEvent } from '../types.ts';
import { between, distanceTo } from './near.ts';

const inSight = new Vector3();

/** All the flowers have turned to the player, wherever the player was. */
export const flowersTurn: HorrorEvent = {
  id: 'flowers_turn',
  limit: 3,
  cooldown: 200,
  weight: (c) => {
    const { x, z } = PLACES.flowers;
    if (c.indoors || !between(distanceTo(c, 'flowers'), 12, 90) || c.observer.facing(inSight.set(x, c.player.y, z))) return 0;
    return c.visited.has('flowers') ? 3 : 1.4;
  },
  begin: (c) => {
    const { flowers } = c.hills.places, { x, z } = PLACES.flowers, at = new Vector3(x, c.hills.field.height(x, z) + 0.6, z);
    flowers.face(c.player);
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (distanceTo(now, 'flowers') < 30 && now.observer.sees(at)) this.witnessed = true;
        return this.witnessed || t > 30;
      },
      abort: () => {},
    };
  },
};

/** The chairs had their backs to the world. Now they have them to each other. */
export const chairsTurn: HorrorEvent = {
  id: 'chairs_turn',
  limit: 1,
  cooldown: 0,
  weight: (c) => (c.visited.has('circle') && distanceTo(c, 'circle') > 12 && !c.observer.facing(c.hills.places.chairs.centre) ? 1.6 : 0),
  begin: (c) => {
    const { chairs } = c.hills.places;
    chairs.turn(true);
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (now.player.distanceTo(chairs.centre) < 22 && now.observer.sees(chairs.centre)) this.witnessed = true;
        return this.witnessed || t > 30;
      },
      abort: () => {},
    };
  },
};
