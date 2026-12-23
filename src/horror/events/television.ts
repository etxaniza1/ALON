import type { HorrorEvent } from '../types.ts';

/** Where the picture is taken from: each time nearer the front door. Then from right in front of it. */
const STAGES = [[10, 33, 2.6], [6.5, 23, 1.9], [2.2, 15.5, 1.6], [0.15, 11.4, 1.5]] as const;

/**
 * The television comes on by itself in another room. It shows this house, from outside, now.
 * There is nobody in the picture. It only changes while nobody is watching it.
 */
export const television: HorrorEvent = {
  id: 'television',
  limit: 1,
  cooldown: 0,
  weight: (c) => {
    if (!c.indoors || !c.visited.has('living') || c.hills.burrow.television.on || c.entitiesActive) return 0;
    return c.place === 'kitchen' || c.place === 'bedroom' || c.place === 'bathroom' || c.place === 'hall' ? 3.2 : 0;
  },
  begin: (c) => {
    const { burrow, field, floor } = c.hills, tv = burrow.television;
    let t = 0, watched = 0, unwatched = 0, stage = 0;
    const stand = (i: number): void => {
      const [x, z, up] = STAGES[i]!;
      tv.camera.position.set(x, field.height(x, z) + up, z);
      tv.camera.lookAt(0, i < 2 ? floor + 3 : field.height(0, 9) + 1.2, 7);
    };
    stand(0);
    tv.set(true, true);
    const finish = (): void => { if (tv.live) tv.set(false, false); stand(0); };
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        // Switched off by hand, or left alone too long: it was never on.
        if (!tv.live) { finish(); return true; }
        if (now.place === 'living' && now.observer.sees(tv.position)) {
          watched += dt;
          this.witnessed = true;
          if (unwatched > 0.7 && watched > 1) stand((stage = Math.min(stage + 1, STAGES.length - 1)));
          unwatched = 0;
        } else unwatched += dt;
        const over = t > 150 || (!now.indoors && t > 3) || (stage === STAGES.length - 1 && unwatched > 0.7) || watched > 45;
        if (over) finish();
        return over;
      },
      abort: finish,
    };
  },
};
