import type { HorrorEvent } from '../types.ts';

/** The player stops walking. Whatever was walking behind them takes a moment longer to notice. */
export const extraSteps: HorrorEvent = {
  id: 'extra_steps',
  limit: 3,
  cooldown: 260,
  weight: (c) => (!c.indoors && c.walkingFor > 7 && !c.distant.active ? 2 : 0),
  begin: (c) => {
    let waiting = 0, steps = 0, next = 0, gap = 0.47;
    const total = c.rng() < 0.6 ? 2 : 3;
    return {
      witnessed: false,
      update(dt, now) {
        waiting += dt;
        if (steps === 0) {
          if (now.indoors || waiting > 90) return true;
          if (now.speed > 0.25 || now.stillFor < 0.12) return false;
        }
        next -= dt;
        if (next > 0) return false;
        if (steps === total) return true;
        const f = now.observer.forward, k = Math.hypot(f.x, f.z) || 1, d = 3.4 - steps * 0.55;
        now.audio.play('step_grass', {
          position: { x: now.player.x - (f.x / k) * d, y: now.player.y + 0.1, z: now.player.z - (f.z / k) * d },
          near: 2, volume: 0.62 - steps * 0.08, rate: 0.86, lowpass: 5200,
        });
        this.witnessed = true;
        steps++;
        next = gap;
        gap += 0.16;
        return false;
      },
      abort: () => {},
    };
  },
};
