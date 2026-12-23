import { range } from '../../core/rng.ts';
import type { HorrorEvent } from '../types.ts';

/** The wind stops. Grass, clouds, all of it. Then one sound from the house, and the wind again. */
export const stillness: HorrorEvent = {
  id: 'stillness',
  limit: 2,
  cooldown: 420,
  weight: (c) => (!c.indoors && c.sinceThreshold > 15 ? 1.6 : 0),
  begin: (c) => {
    const hold = range(c.rng, 20, 32), soundAt = range(c.rng, 10, hold - 6);
    let t = 0, sounded = false;
    c.ambience.setWind(0, 4);
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (t > 7 && !now.indoors) this.witnessed = true;
        if (t > soundAt && !sounded) { sounded = true; now.audio.play('door_close', { bus: 'outdoor', position: now.hills.house.frontDoor.position, volume: 0.8, near: 12, rate: 0.8, echo: 0.6 }); }
        if (t < hold) return false;
        now.ambience.setWind(1, 9);
        return true;
      },
      abort: (now) => now.ambience.setWind(1, 0.5),
    };
  },
};
