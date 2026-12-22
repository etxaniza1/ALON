import type { HorrorEvent } from '../types.ts';
import { between, distanceTo } from './near.ts';

/** Wet prints coming out of the pond. Nine of them, and then clean sand. */
export const footprints: HorrorEvent = {
  id: 'footprints',
  limit: 1,
  cooldown: 0,
  weight: (c) => {
    const { pond } = c.hills.places;
    return !pond.hasPrints && !c.indoors && between(distanceTo(c, 'pond'), 17, 110) && !c.observer.facing(pond.printsAt) ? 1.8 : 0;
  },
  begin: (c) => {
    const { pond } = c.hills.places;
    pond.setPrints(true);
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (now.player.distanceTo(pond.printsAt) < 11 && now.observer.sees(pond.printsAt)) this.witnessed = true;
        return this.witnessed || t > 30;
      },
      abort: () => {},
    };
  },
};
