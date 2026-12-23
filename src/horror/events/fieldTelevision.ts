import type { HorrorEvent } from '../types.ts';
import { between, distanceTo } from './near.ts';

/**
 * The set standing in the grass comes on. It shows the player from behind, where they are now,
 * without the player.
 */
export const fieldTelevision: HorrorEvent = {
  id: 'field_television',
  limit: 2,
  cooldown: 500,
  weight: (c) => (!c.indoors && between(distanceTo(c, 'tv'), 9, 55) && !c.hills.places.television.on && !c.entitiesActive ? 2.6 : 0),
  begin: (c) => {
    const tv = c.hills.places.television;
    let t = 0, watched = 0;
    tv.set(true, true);
    const finish = (): void => tv.set(false, false);
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (!tv.on) return true;
        const close = now.player.distanceTo(tv.position) < 5, watching = close && now.observer.sees(tv.position);
        if (watching) { watched += dt; this.witnessed = true; }
        if (t < 100 && watched < 24) return false;
        finish();
        return true;
      },
      abort: finish,
    };
  },
};
