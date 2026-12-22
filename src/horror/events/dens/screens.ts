import { Vector3 } from 'three';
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
 * The set in the parlour shows the parlour. It is all as it should be, except for who is standing in
 * it. He gets nearer to the viewer whenever they look round to check.
 */
export const denFeed: HorrorEvent = {
  id: 'den_feed', zone: 'burrows', rarity: 'uncommon', intense: true, limit: 1, cooldown: 0,
  weight: (c) => (c.visited.has('den:hub') && unseen(c, 'parlour') && !c.happy.active && c.happy.televised ? 2.2 : 0),
  begin: (c) => {
    const tv = c.burrows.screens[0]!, body = c.happy.televised;
    if (!body) return null;
    const at = new Vector3();
    let t = 0, away = 1, step = 0, watched = 0;
    tv.set(false, false);
    tv.set(true, true);
    const place = (p: Vector3): void => {
      // Behind whoever is watching, on the side away from the set.
      const dx = p.x - tv.position.x, dz = p.z - tv.position.z, l = Math.hypot(dx, dz) || 1, d = [2.4, 1.6, 0.95][Math.min(step, 2)]!;
      at.set(p.x + (dx / l) * d, 0, p.z + (dz / l) * d);
      const k = Math.min(1, (ROOMS.parlour.r - 0.7) / Math.max(0.01, Math.hypot(at.x, at.z)));
      body.root.position.set(at.x * k, 0, at.z * k);
      body.root.rotation.y = Math.atan2(p.x - at.x * k, p.z - at.z * k);
      body.root.visible = true;
      body.perform(null);
      body.gaze = 0; body.gazeDown = step > 1 ? 0.2 : 0;
      body.settle();
      body.update(0);
    };
    const finish = (): void => { body.root.visible = false; if (tv.live) tv.set(false, false); };
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (!tv.live) { finish(); return true; }
        const p = now.player, near = inRoom(now, 'parlour'), sees = near && now.observer.sees(tv.position);
        if (sees) {
          watched += dt;
          if (watched > 2.5 && away > 0.5) { place(p); away = 0; }
          if (body.root.visible) { this.witnessed = true; body.update(dt); body.look(p.x, p.z); }
        } else {
          if (away === 0) step++;
          away += dt;
        }
        const over = t > 170 || step > 3 || watched > 34 || (this.witnessed && !near && !inSight(p.x, p.z, 0, 0));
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
