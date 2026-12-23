import type { HorrorEvent } from '../../types.ts';
import { DENS_Y, ROOMS, inSight } from '../../../world/burrows/layout.ts';
import { inRoom, unseen } from './common.ts';

/** A set comes on in a room nobody is in. */
export const denTelevision: HorrorEvent = {
  id: 'den_television', zone: 'burrows', limit: 4, cooldown: 150,
  weight: (c) => (!c.burrows.screens[0]!.on && unseen(c, 'parlour') ? 2 : c.burrows.screens.slice(1).filter((t) => t.on).length < 3 && unseen(c, 'sets') ? 1.4 : 0),
  begin: (c) => {
    const { screens } = c.burrows, tv = unseen(c, 'parlour') && !screens[0]!.on ? screens[0]! : screens.slice(1).find((t) => !t.on);
    if (!tv) return null;
    tv.programme = tv === screens[0] ? (c.traces.flowers > 1 ? 0 : 1) : tv.programme;
    tv.set(true, false);
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (now.observer.sees(tv.position)) this.witnessed = true;
        const over = !tv.on || t > 120;
        // Left alone, it goes off just before anybody would have come.
        if (over && !this.witnessed) tv.set(false, false);
        return over || (this.witnessed && t > 30);
      },
      abort: () => tv.set(false, false),
    };
  },
};

/**
 * The set in the parlour shows the parlour, empty, though somebody is in it. After a while there is something
 * written across it, in the picture and only there.
 */
export const denFeed: HorrorEvent = {
  id: 'den_feed', zone: 'burrows', rarity: 'uncommon', limit: 1, cooldown: 0,
  weight: (c) => (c.visited.has('den:hub') && unseen(c, 'parlour') ? 2.2 : 0),
  begin: (c) => {
    const tv = c.burrows.screens[0]!, wall = c.burrows.televised;
    let t = 0, watched = 0;
    tv.set(false, false);
    tv.set(true, true);
    const finish = (): void => { if (wall) wall.visible = false; if (tv.live) tv.set(false, false); };
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (!tv.live) { finish(); return true; }
        const near = inRoom(now, 'parlour');
        if (near && now.observer.sees(tv.position)) { watched += dt; this.witnessed = true; }
        // It comes while the picture is being looked at. There is no other moment to see it.
        if (wall) wall.visible = watched > 4;
        const over = t > 170 || watched > 34 || (this.witnessed && !near && !inSight(now.player.x, now.player.z, 0, 0));
        if (over) finish();
        return over;
      },
      abort: finish,
    };
  },
};

/** Clapping, from the rows. The seats are empty when one gets there. */
export const applause: HorrorEvent = {
  id: 'applause', zone: 'burrows', limit: 4, cooldown: 170,
  weight: (c) => {
    const d = Math.hypot(c.player.x - ROOMS.studio.x, c.player.z - ROOMS.studio.z);
    // On stage, under the lamps, it is only what one would expect.
    if (inRoom(c, 'studio')) return c.burrows.stageOn && c.player.x < -21 && c.player.y > DENS_Y + 0.15 ? 9 : 0;
    return d < 30 ? 1.6 : 0;
  },
  begin: (c) => {
    c.audio.play('applause', { bus: 'indoor', position: { x: -15.6, y: DENS_Y + 1, z: -25.6 }, near: 5, volume: inRoom(c, 'studio') ? 0.7 : 0.9, lowpass: inRoom(c, 'studio') ? 9000 : 2200, echo: 0.8 });
    c.touch('applause');
    let t = 0;
    return { witnessed: true, update: (dt) => (t += dt) > 7, abort: () => {} };
  },
};
