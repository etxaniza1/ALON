import type { HorrorEvent } from '../types.ts';
import { between, distanceTo } from './near.ts';

/**
 * The set standing in the grass comes on. It shows the player from behind, where they are now,
 * without the player. Watched long enough, somebody is standing there instead.
 */
export const fieldTelevision: HorrorEvent = {
  id: 'field_television',
  limit: 2,
  cooldown: 500,
  weight: (c) => (!c.indoors && between(distanceTo(c, 'tv'), 9, 55) && !c.hills.places.television.on && !c.entitiesActive && c.televised ? 2.6 : 0),
  begin: (c) => {
    const tv = c.hills.places.television, figure = c.televised, { field } = c.hills;
    if (!figure) return null;
    let t = 0, watched = 0;
    figure.root.visible = false;
    tv.set(true, true);
    const finish = (): void => { figure.root.visible = false; tv.set(false, false); };
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (!tv.on) { figure.root.visible = false; return true; }
        const close = now.player.distanceTo(tv.position) < 5, watching = close && now.observer.sees(tv.position);
        if (watching) { watched += dt; this.witnessed = true; }
        if (figure.root.visible && !watching) { finish(); return true; }
        if (watched > 7 && now.count('field_television') > 1) {
          // Between the camera and the place where the player is, with its back to the camera.
          const cam = tv.camera.position, k = 0.45, x = cam.x + (now.player.x - cam.x) * k, z = cam.z + (now.player.z - cam.z) * k;
          if (!figure.root.visible) figure.play('stand', { fade: 0 });
          figure.root.visible = true;
          figure.place(x, field.height(x, z) - 0.02, z, Math.atan2(now.player.x - x, now.player.z - z));
          figure.update(dt);
        }
        if (t < 100 && watched < 24) return false;
        finish();
        return true;
      },
      abort: finish,
    };
  },
};
