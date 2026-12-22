import type { HorrorEvent } from '../types.ts';
import { between, distanceTo } from './near.ts';

/** The door of the yellow house was another colour. Or was it? */
export const doorColour: HorrorEvent = {
  id: 'door_colour',
  limit: 2,
  cooldown: 300,
  weight: (c) => {
    const { door } = c.hills.places.yellow;
    if (!c.visited.has('yellow') || c.place === 'yellow' || c.observer.facing(door.position)) return 0;
    return between(distanceTo(c, 'yellow'), 14, 200) ? 1.8 : 0;
  },
  begin: (c) => {
    const { yellow } = c.hills.places;
    yellow.setColour(1 - yellow.colour);
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (now.player.distanceTo(yellow.door.position) < 45 && now.observer.sees(yellow.door.position)) this.witnessed = true;
        // It keeps the colour. Nothing else has to wait for it to be noticed.
        return this.witnessed || t > 30;
      },
      abort: () => {},
    };
  },
};
