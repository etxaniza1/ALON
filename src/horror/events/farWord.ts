import { Vector3 } from 'three';
import type { HorrorEvent } from '../types.ts';

/** Out on the hills somebody begins to say something, and does not find the word. There is nobody there. */
export const farWord: HorrorEvent = {
  id: 'far_word', rarity: 'uncommon', limit: 2, cooldown: 600,
  weight: (c) => (!c.indoors && c.time > 420 && c.sinceThreshold > 20 && c.stillFor > 2 ? 2 : 0),
  begin: (c) => {
    const a = Math.atan2(c.observer.forward.x, c.observer.forward.z) + (c.rng() < 0.5 ? 1 : -1) * (1.6 + c.rng()), d = 26 + c.rng() * 14, x = c.player.x + Math.sin(a) * d, z = c.player.z + Math.cos(a) * d;
    c.audio.play('word', { bus: 'outdoor', position: new Vector3(x, c.hills.field.height(x, z) + 1.6, z), volume: 0.9, near: 9 });
    let t = 0;
    return { witnessed: true, update: (dt) => (t += dt) > 6, abort: () => {} };
  },
};
