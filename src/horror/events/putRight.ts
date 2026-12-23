import type { HorrorEvent } from '../types.ts';

/** The house, a good while after leaving it: every door shut, the set off, the table laid for one. */
export const putRight: HorrorEvent = {
  id: 'put_right',
  limit: 2,
  cooldown: 420,
  weight: (c) => {
    const { burrow } = c.hills, away = !c.indoors && Math.hypot(c.player.x, c.player.z) > 55;
    return away && c.visited.has('living') && (burrow.frontDoor.isOpen || burrow.smallDoor.isOpen || burrow.television.on || burrow.hasSecondPlace) ? 2.2 : 0;
  },
  begin: (c) => {
    const { burrow } = c.hills;
    burrow.frontDoor.set(0);
    burrow.bedroomDoor.set(0);
    burrow.smallDoor.set(0);
    burrow.television.set(false, false);
    burrow.setSecondPlace(false);
    let waited = 0;
    return {
      witnessed: false,
      update(dt, now) { waited += dt; this.witnessed = now.place === 'living' || now.place === 'entry'; return this.witnessed || waited > 40; },
      abort: () => {},
    };
  },
};
