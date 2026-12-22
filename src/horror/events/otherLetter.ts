import { pick } from '../../core/rng.ts';
import type { HorrorEvent } from '../types.ts';

/** The letter says something else. It only happens once it has been read, and far from it. */
export const otherLetter: HorrorEvent = {
  id: 'other_letter',
  limit: 2,
  cooldown: 420,
  weight: (c) => (!c.visited.has('letter') ? 0 : c.player.distanceTo(c.hills.letter.position) > 40 ? 1.5 : 0),
  begin: (c) => {
    const { letter } = c.hills;
    letter.write(pick(c.rng, (['second', 'second', 'turned', 'bare', 'blank'] as const).filter((id) => id !== letter.text)));
    // It waits for whoever goes back.
    return { witnessed: false, update: () => true, abort: () => {} };
  },
};
