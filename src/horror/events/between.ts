import { GROUND_Y, swell } from '../../world/forest/layout.ts';
import type { HorrorEvent } from '../types.ts';

/** Off to one side somebody walks the same way, as far from them all the time as it is from one trunk to the next. */
export const between: HorrorEvent = {
  id: 'between_trunks',
  zone: 'forest',
  limit: 4,
  cooldown: 110,
  weight: (c) => (c.forest.quiet && !c.indoors && c.station === null && c.walkingFor > 7 ? 2.5 : 0),
  begin: (c) => {
    const side = c.rng() < 0.5 ? -1 : 1, seconds = 8 + c.rng() * 6, was = c.player.clone();
    let t = 0, next = 0.4, late = 0, wx = 0, wz = 0;
    return {
      witnessed: true,
      update(dt, now) {
        t += dt; next -= dt;
        const dx = now.player.x - was.x, dz = now.player.z - was.z, l = Math.hypot(dx, dz);
        // Put back a whole wood away, or going another way: whichever way they last went.
        if (l > 0.4 && l < 5) { wx = dx / l; wz = dz / l; }
        if (l > 0.4) was.copy(now.player);
        if (!now.forest.quiet || t > seconds + 3) return true;
        if (next > 0 || (wx === 0 && wz === 0)) return false;
        const still = now.stillFor > 0.1 || t > seconds;
        if (still && ++late > 2) return true;
        const x = now.player.x + wz * side * 9 - wx * 2, z = now.player.z - wx * side * 9 - wz * 2;
        now.audio.play('step_grass', { bus: 'outdoor', group: 'effects', position: { x, y: GROUND_Y + swell(x, z), z }, volume: 1, near: 6, rate: 0.8, echo: 0.2 });
        next = still ? 0.7 : 0.52;
        return false;
      },
      abort: () => {},
    };
  },
};
