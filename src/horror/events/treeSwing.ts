import type { HorrorEvent } from '../types.ts';
import { between, distanceTo } from './near.ts';

/** The big swing is going, high, with no wind for it. Come close and it is not slowing down: it is still. */
export const treeSwing: HorrorEvent = {
  id: 'tree_swing',
  limit: 2,
  cooldown: 400,
  weight: (c) => (!c.indoors && between(distanceTo(c, 'tree'), 18, 110) && !c.observer.facing(c.hills.places.treeSwing) ? 2.2 : 0),
  begin: (c) => {
    const places = c.hills.places, at = places.treeSwing;
    places.rock(0.42);
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        const d = now.player.distanceTo(at);
        if (d < 75 && !now.indoors && now.observer.sees(at)) this.witnessed = true;
        if (d > 8.5 && t < 110) return false;
        // Not where it could be watched stopping from afar: only at arm's length.
        if (d > 8.5 && now.observer.facing(at)) return false;
        places.rock(0);
        return true;
      },
      abort: () => places.rock(0),
    };
  },
};
