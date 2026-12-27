import { SCHOOL_Y } from '../../world/school/layout.ts';
import { range } from '../../core/rng.ts';
import type { HorrorEvent } from '../types.ts';

/** On the floor above, chairs are being put in their places. Over the canteen there is no floor above. */
export const overhead: HorrorEvent = {
  id: 'overhead',
  zone: 'school',
  limit: 2,
  cooldown: 160,
  rarity: 'uncommon',
  weight: (c) => ((c.place === 'school:class' || c.place === 'school:canteen') && c.stillFor > 1.5 && !c.school.trio?.busy ? 3 : 0),
  begin: (c) => {
    const { x, z } = c.player, count = 3 + Math.floor(c.rng() * 3);
    let next = 0, done = 0;
    return {
      witnessed: true,
      update(dt, now) {
        if ((next -= dt) > 0) return false;
        if (done++ === count) return true;
        now.audio.play('scrape', { bus: 'indoor', group: 'effects', position: { x: x + range(now.rng, -3, 3), y: SCHOOL_Y + 4.2, z: z + range(now.rng, -3, 3) }, volume: 0.7, near: 3, rate: range(now.rng, 0.7, 0.85), lowpass: 700, echo: 0.4 });
        next = range(now.rng, 0.7, 1.9);
        return false;
      },
      abort: () => {},
    };
  },
};
