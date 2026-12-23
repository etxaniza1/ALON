import { SHUT, CORRIDOR_Y, wall, walked } from '../../world/corridor/layout.ts';
import type { HorrorEvent } from '../types.ts';

/** Behind the player, somebody tries the handle of a door they have just walked past. From the inside. */
export const triedHandle: HorrorEvent = {
  id: 'tried_handle',
  zone: 'corridor',
  limit: 2,
  cooldown: 70,
  rarity: 'uncommon',
  weight: (c) => (c.walkingFor > 3 && passed(c.player.x, c.player.z) ? 2 : 0),
  begin: (c) => {
    const door = passed(c.player.x, c.player.z);
    if (!door) return null;
    const { x, z } = wall(door.s, door.side);
    c.audio.play('locked', { bus: 'indoor', position: { x, y: CORRIDOR_Y + 1, z }, volume: 0.85, near: 1.8, rate: 0.9, echo: 0.6 });
    let t = 0;
    return { witnessed: true, update: (dt) => (t += dt) > 2, abort: () => {} };
  },
};

const passed = (x: number, z: number): (typeof SHUT)[number] | undefined => { const s = walked(x, z); return SHUT.find((d) => s - d.s > 2.5 && s - d.s < 6.5); };
