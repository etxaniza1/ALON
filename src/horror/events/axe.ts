import { GROUND_Y, swell } from '../../world/forest/layout.ts';
import type { HorrorEvent } from '../types.ts';

/** Far off somebody is felling a tree. They stop when whoever hears it stops, a stroke late. */
export const axe: HorrorEvent = {
  id: 'axe',
  zone: 'forest',
  limit: 3,
  cooldown: 150,
  weight: (c) => (c.forest.quiet && !c.indoors && c.station === null && c.walkingFor > 5 ? 2 : 0),
  begin: (c) => {
    const a = c.rng() * Math.PI * 2, x = c.player.x + Math.cos(a) * 58, z = c.player.z + Math.sin(a) * 58, y = GROUND_Y + swell(x, z) + 1, strokes = 9 + Math.floor(c.rng() * 8);
    let t = 0, n = 0, late = 0;
    return {
      witnessed: true,
      update(dt, now) {
        if ((t -= dt) > 0) return false;
        if (n >= strokes || !now.forest.quiet || (now.stillFor > 0.1 && ++late > 1)) return true;
        now.audio.play('knock', { bus: 'outdoor', group: 'effects', position: { x, y, z }, volume: 1, near: 26, rate: 0.62 + 0.03 * (n % 3), lowpass: 1700, echo: 0.7 });
        n++;
        t = 1.25 + 0.12 * now.rng();
        return false;
      },
      abort: () => {},
    };
  },
};
