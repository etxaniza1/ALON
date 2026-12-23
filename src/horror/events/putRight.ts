import type { HorrorEvent } from '../types.ts';

/** The house, a good while after leaving it: every door shut, the set off, the table laid for one. */
export const putRight: HorrorEvent = {
  id: 'put_right',
  limit: 2,
  cooldown: 420,
  weight: (c) => {
    const { house } = c.hills, away = !c.indoors && Math.hypot(c.player.x, c.player.z) > 55;
    return away && c.visited.has('living') && (house.frontDoor.isOpen || house.smallDoor.isOpen || house.television.on || house.hasSecondPlace) ? 2.2 : 0;
  },
  begin: (c) => {
    const { house } = c.hills;
    house.frontDoor.set(0);
    house.bedroomDoor.set(0);
    house.smallDoor.set(0);
    house.television.set(false, false);
    house.setSecondPlace(false);
    let waited = 0;
    return {
      witnessed: false,
      update(dt, now) { waited += dt; this.witnessed = now.place === 'living'; return this.witnessed || waited > 40; },
      abort: () => {},
    };
  },
};
