import type { HorrorEvent } from '../types.ts';

/** The kitchen table was laid for one. */
export const secondPlace: HorrorEvent = {
  id: 'second_place',
  limit: 1,
  cooldown: 0,
  weight: (c) => (c.visited.has('kitchen') && !c.hills.burrow.hasSecondPlace && (!c.indoors || c.place === 'bedroom' || c.place === 'bathroom') ? 2.6 : 0),
  begin: (c) => {
    c.hills.burrow.setSecondPlace(true);
    let waited = 0;
    return {
      witnessed: false,
      update(dt, now) {
        waited += dt;
        if (now.place === 'kitchen' && now.observer.sees(now.hills.burrow.table)) this.witnessed = true;
        // It stays laid. Other things may happen before anyone comes back to find it.
        return this.witnessed || waited > 40;
      },
      abort: () => {},
    };
  },
};
