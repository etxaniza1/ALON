import { CLAY } from '../../config/creatures.ts';
import type { HorrorEvent } from '../types.ts';

/** Where the player has sat or stood for a while there is now somebody, doing the same. They stay. */
export const firstPeople: HorrorEvent = {
  id: 'first_people',
  limit: CLAY.most + 2,
  cooldown: 200,
  weight: (c) => (c.time > CLAY.from && !c.clay.full && c.clay.traces.length > 0 ? 2.6 : 0),
  begin: (c) => {
    if (!c.clay.learn(c.observer)) return null;
    let waited = 0;
    return {
      witnessed: false,
      // They will still be there. Other things may happen before anyone comes back to find them.
      update(dt, now) { waited += dt; this.witnessed = now.clay.seen; return this.witnessed || waited > 30; },
      abort: () => {},
    };
  },
};
