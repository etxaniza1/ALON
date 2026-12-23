import type { HorrorEvent } from '../types.ts';

/** One more shadow on the grass, half a step behind. */
export const secondShadow: HorrorEvent = {
  id: 'second_shadow',
  limit: 2,
  cooldown: 420,
  weight: (c) => (!c.indoors && !c.entitiesActive && c.walkingFor > 5 && c.time > 240 ? 1.5 : 0),
  begin: (c) => {
    c.second.join(16 + c.rng() * 12);
    return {
      witnessed: false,
      update(_dt, now) { this.witnessed = now.second.seen; return !now.second.active; },
      abort: (now) => now.second.dismiss(),
    };
  },
};
