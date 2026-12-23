import { smoothstep } from '../../core/math.ts';
import { CORRIDOR_Y, END, LENGTH, walked } from '../../world/corridor/layout.ts';
import type { HorrorEvent } from '../types.ts';

const SECONDS = 4.2, WIDE = 1.9;

/** Something goes past behind the glass of the last doors. It has steps, and no hurry. */
export const passingBy: HorrorEvent = {
  id: 'passing_by',
  zone: 'corridor',
  limit: 1,
  cooldown: 0,
  priority: 1,
  weight: (c) => { const left = LENGTH - walked(c.player.x, c.player.z); return left < 17 && left > 4 && c.observer.forward.z > 0.8 ? 3 : 0; },
  begin: (c) => {
    const { value } = c.corridor.light.passing, way = c.rng() < 0.5 ? 1 : -1;
    let t = 0, step = 0;
    return {
      witnessed: true,
      update(dt, now) {
        t += dt;
        const k = t / SECONDS, x = way * (k * 2 - 1) * WIDE;
        value.set(x, smoothstep(0, 0.15, k) * (1 - smoothstep(0.85, 1, k)));
        if (t > step * 0.62) { step++; now.audio.play('step_tile', { bus: 'indoor', position: { x: END.x + x, y: CORRIDOR_Y, z: END.z + 1.5 }, volume: 0.6, near: 3, rate: 0.8, lowpass: 1500, echo: 0.5 }); }
        return t > SECONDS;
      },
      abort: () => { value.set(0, 0); },
    };
  },
};
