import type { HorrorEvent } from '../types.ts';

/** Someone is standing on a hill. No sound, no hint. It may well go unnoticed. */
export const onTheHill: HorrorEvent = {
  id: 'on_the_hill',
  limit: 5,
  cooldown: 170,
  weight: (c) => (!c.indoors && !c.distant.active && c.sinceThreshold > 8 ? 3 : 0),
  begin: (c) => {
    if (!c.distant.appear(c.observer)) return null;
    return {
      witnessed: false,
      update(_dt, now) {
        this.witnessed = now.distant.seen;
        return !now.distant.active;
      },
      abort: (now) => now.distant.dismiss(),
    };
  },
};
