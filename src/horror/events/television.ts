import type { HorrorEvent } from '../types.ts';

/** Where the figure stands in the picture: each time nearer the front door. */
const STAGES = [[17, 26], [6.5, 19.5], [1.2, 12.6]] as const;

/**
 * The television comes on by itself in another room. It shows this house, from outside, now.
 * The picture only changes while nobody is watching it.
 */
export const television: HorrorEvent = {
  id: 'television',
  limit: 1,
  cooldown: 0,
  weight: (c) => {
    if (!c.indoors || !c.visited.has('living') || c.hills.burrow.television.on || c.entitiesActive || !c.televised) return 0;
    return c.place === 'kitchen' || c.place === 'bedroom' || c.place === 'bathroom' || c.place === 'hall' ? 3.2 : 0;
  },
  begin: (c) => {
    const { burrow, field } = c.hills, tv = burrow.television, figure = c.televised;
    if (!figure) return null;
    let t = 0, watched = 0, unwatched = 0, stage = -1;
    figure.root.visible = false;
    figure.play('stand', { fade: 0 });
    tv.set(true, true);
    const finish = (): void => { figure.root.visible = false; if (tv.live) tv.set(false, false); };
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        // Switched off by hand, or left alone too long: it was never on.
        if (!tv.live) { finish(); return true; }
        const watching = now.place === 'living' && now.observer.sees(tv.position);
        if (watching) {
          watched += dt;
          this.witnessed = true;
          if (unwatched > 0.7 || (stage < 0 && watched > 5.5)) stage = Math.min(stage + 1, STAGES.length);
          unwatched = 0;
        } else unwatched += dt;
        const spot = STAGES[Math.min(stage, STAGES.length - 1)];
        // After the last step the picture is empty again: whoever it was is no longer outside the door.
        figure.root.visible = spot !== undefined && stage < STAGES.length;
        if (spot) {
          figure.place(spot[0], field.height(spot[0], spot[1]), spot[1], Math.atan2(-spot[0], 8 - spot[1]));
          // Facing the house, but the head has found the camera.
          if (stage === 2) figure.lookAt(tv.camera.position.x, tv.camera.position.z);
          else figure.gaze = 0;
          figure.update(dt);
        }
        const over = t > 150 || (!now.indoors && t > 3) || (stage >= STAGES.length && watched > 3) || (watched > 45);
        if (over) finish();
        return over;
      },
      abort: finish,
    };
  },
};
