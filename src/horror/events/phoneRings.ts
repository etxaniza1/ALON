import { HINTS } from '../../config/hills.ts';
import type { HorrorEvent } from '../types.ts';

const { rings, every } = HINTS.phone;

/** Out in the meadow a telephone rings. Whoever gets there in time may pick it up. */
export const phoneRings: HorrorEvent = {
  id: 'phone_rings', rarity: 'uncommon', limit: 2, cooldown: 420,
  weight: (c) => (c.visited.has('house') && c.time > 200 && c.sinceThreshold > 8 && c.place !== 'cellar' && !c.hills.hints.phone.answered && Math.hypot(c.player.x, c.player.z) < 160 ? 2.4 : 0),
  begin: (c) => {
    const { phone } = c.hills.hints, who = c.count('phone_rings') === 0 ? 1 : 2;
    let t: number = every, rung = 0;
    return {
      witnessed: false,
      update(dt) {
        if (phone.answered) { this.witnessed = true; return true; }
        if ((t += dt) < every) return false;
        t = 0;
        if (rung++ >= rings) { phone.quiet(); return true; }
        phone.ring(who);
        return false;
      },
      abort: () => phone.quiet(),
    };
  },
};
