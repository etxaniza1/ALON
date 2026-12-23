import type { HorrorEvent } from '../types.ts';

/** Three knocks on the small door at the end of the hall, from the inside. Whoever opens it finds nobody. */
export const knocking: HorrorEvent = {
  id: 'knocking',
  limit: 1,
  cooldown: 0,
  weight: (c) => (c.indoors && !c.hills.house.smallDoor.isOpen && c.visited.has('hall') && c.place !== 'hall' && c.place !== 'stairs' && c.place !== 'cellar' && c.stillFor > 1.5 && c.time > 300 ? 1.4 : 0),
  begin: (c) => {
    c.audio.play('knock', { bus: 'indoor', position: c.hills.house.smallDoor.position, volume: 0.95, near: 2.4, echo: 0.8, lowpass: 2600 });
    let t = 0;
    return { witnessed: true, update: (dt) => (t += dt) > 3, abort: () => {} };
  },
};
