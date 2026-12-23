import type { Voice } from '../../../audio/AudioEngine.ts';
import { range } from '../../../core/rng.ts';
import { DENS_Y, DEN_IDS, ROOMS } from '../../../world/burrows/layout.ts';
import type { HorrorEvent } from '../../types.ts';
import { distance, unseen } from './common.ts';

/** Small sounds of somebody putting something right, two rooms away. They stop when one gets there, and nothing looks different. */
export const atWork: HorrorEvent = {
  id: 'at_work', zone: 'burrows', limit: 4, cooldown: 190,
  weight: (c) => (c.time > 180 ? 1.7 : 0),
  begin: (c) => {
    const rooms = DEN_IDS.filter((id) => id !== 'vast' && distance(c, id) > 8 && distance(c, id) < 24 && unseen(c, id));
    if (!rooms.length) return null;
    const { x, z, r } = ROOMS[rooms[Math.floor(c.rng() * rooms.length)]!], a = c.rng() * Math.PI * 2, at = { x: x + Math.cos(a) * r * 0.8, y: DENS_Y + 1.2, z: z + Math.sin(a) * r * 0.8 };
    let t = 0, next = 0.5, last: Voice | null = null;
    return {
      witnessed: true,
      update(dt, now) {
        t += dt;
        if (t > 55 || Math.hypot(now.player.x - x, now.player.z - z) < r + 0.8) return true;
        if (t < next) return false;
        const small = now.rng() < 0.7;
        last = now.audio.play(small ? 'knock' : 'rub', { bus: 'indoor', position: at, volume: small ? 0.34 : 0.5, near: 2, rate: small ? range(now.rng, 1.5, 1.9) : range(now.rng, 0.7, 0.9), echo: 0.7 });
        next = t + (now.rng() < 0.6 ? range(now.rng, 0.35, 0.7) : range(now.rng, 2.5, 6));
        return false;
      },
      abort: () => last?.stop(0.1),
    };
  },
};
