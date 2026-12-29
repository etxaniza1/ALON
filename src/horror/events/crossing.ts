import type { HorrorEvent } from '../types.ts';

/** Something goes by in front of the light. It is only the light that shows it. */
export const crossing: HorrorEvent = {
  id: 'crossing',
  zone: 'forest',
  limit: 3,
  cooldown: 170,
  intense: true,
  weight: (c) => { const { quiet, trail } = c.forest; return quiet && trail && c.station === null && trail.at.distanceTo(c.player) > 14 && c.observer.sees(trail.at) ? 2 : 0; },
  begin: (c) => {
    const { trail } = c.forest;
    if (!trail) return null;
    let t = 0;
    trail.cross(0.55);
    c.audio.play('cloth', { bus: 'outdoor', group: 'effects', position: trail.at, volume: 1, near: 12, rate: 0.5, echo: 0.4 });
    return { witnessed: true, update: (dt) => (t += dt) > 1, abort: () => {} };
  },
};
