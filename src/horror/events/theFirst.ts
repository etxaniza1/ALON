import type { HorrorEvent } from '../types.ts';

/** Behind the horizon. Most players will never see this, and those who do will not be sure. */
export const theFirst: HorrorEvent = {
  id: 'the_first',
  rarity: 'exceptional',
  entity: true,
  limit: 1,
  cooldown: 0,
  weight: (c) => (!c.indoors && !c.entitiesActive && c.time > 480 ? (c.memory.witnessed.the_first ? 0.7 : 2) : 0),
  begin: (c) => {
    if (!c.first.appear(c.observer, c.rng)) return null;
    return {
      witnessed: false,
      update(_dt, now) { this.witnessed = now.first.seen; return !now.first.active; },
      abort: (now) => now.first.dismiss(),
    };
  },
};
