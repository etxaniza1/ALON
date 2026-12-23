import { SCHOOL_Y, ring, round } from '../../world/school/layout.ts';
import type { HorrorEvent } from '../types.ts';

/** On the other side of the yard somebody walks round the gallery, always half of it away. They stop a moment after the player does. */
export const acrossYard: HorrorEvent = {
  id: 'across_yard',
  zone: 'school',
  limit: 3,
  cooldown: 90,
  weight: (c) => (c.place === 'school:gallery' && c.walkingFor > 4 ? 3 : 0),
  begin: (c) => {
    let t = 0, next = 0, late = 0;
    const seconds = 9 + c.rng() * 7;
    return {
      witnessed: true,
      update(dt, now) {
        t += dt;
        next -= dt;
        const u = round(now.player.x, now.player.z);
        if (u === null || t > seconds + 6) return true;
        const still = now.stillFor > 0.1 || t > seconds;
        if (next > 0) return false;
        if (still && ++late > 2) return true;
        const p = ring((u + 0.5) % 1);
        now.audio.play('step_tile', { bus: 'indoor', position: { x: p.x, y: SCHOOL_Y, z: p.z }, volume: 0.9, near: 6, rate: 0.84, echo: 0.8 });
        next = still ? 0.72 : 0.56;
        return false;
      },
      abort: () => {},
    };
  },
};
