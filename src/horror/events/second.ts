import { PLACES, POND } from '../../world/hills/places/layout.ts';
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

/** Somebody on the far bank, in the water only. */
export const reflection: HorrorEvent = {
  id: 'reflection',
  limit: 2,
  cooldown: 300,
  weight: (c) => (c.place === 'pond' && !c.entitiesActive && c.speed < 1 ? 4 : 0),
  begin: (c) => {
    c.second.reflect(c.observer, PLACES.pond, POND.edge + 2, 14);
    return {
      witnessed: false,
      update(_dt, now) { this.witnessed = now.second.seen; return !now.second.active; },
      abort: (now) => now.second.dismiss(),
    };
  },
};
