import type { HorrorEvent } from '../types.ts';

/** The front door is not how it was left. */
export const frontDoor: HorrorEvent = {
  id: 'front_door',
  limit: 3,
  cooldown: 300,
  weight: (c) => {
    if (!c.visited.has('living')) return 0;
    const door = c.hills.burrow.frontDoor;
    if (c.observer.facing(door.position) && !c.indoors) return 0;
    const d = Math.hypot(c.player.x, c.player.z - 8.3);
    if (c.indoors) return c.place === 'kitchen' || c.place === 'bedroom' || c.place === 'bathroom' ? 2 : 0;
    return d > 14 && d < 160 ? 1.5 : 0;
  },
  begin: (c) => {
    const door = c.hills.burrow.frontDoor, heard = c.indoors || c.player.distanceTo(door.position) < 45;
    door.move(!door.isOpen, false, heard);
    let t = 0;
    return {
      witnessed: heard,
      update(dt, now) {
        t += dt;
        if (now.observer.sees(door.position) && now.player.distanceTo(door.position) < 30) this.witnessed = true;
        return t > 25 || (t > 4 && this.witnessed);
      },
      abort: () => {},
    };
  },
};
