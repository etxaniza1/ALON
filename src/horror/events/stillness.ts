import { range } from '../../core/rng.ts';
import type { HorrorEvent } from '../types.ts';

/** The wind stops. Grass, clouds, all of it. Then one sound from the swing, and the wind again. */
export const stillness: HorrorEvent = {
  id: 'stillness',
  limit: 2,
  cooldown: 420,
  weight: (c) => (!c.indoors && c.sinceThreshold > 15 ? 1.6 : 0),
  begin: (c) => {
    const hold = range(c.rng, 20, 32), swingAt = range(c.rng, 10, hold - 6), company = c.rng() < 0.35;
    let t = 0, swung = false, joined = false;
    c.ambience.setWind(0, 4);
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (t > 7 && !now.indoors) this.witnessed = true;
        if (t > 8 && company && !joined) { joined = true; if (!now.indoors && !now.distant.active) now.distant.appear(now.observer, 90, 190); }
        if (t > swingAt && !swung) { swung = true; now.hills.landmarks.push(0.42); }
        if (t < hold) return false;
        now.ambience.setWind(1, 9);
        return true;
      },
      abort: (now) => now.ambience.setWind(1, 0.5),
    };
  },
};
