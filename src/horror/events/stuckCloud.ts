import { Vector3 } from 'three';
import { SUN_DIRECTION } from '../../rendering/shared.ts';
import type { HorrorEvent } from '../types.ts';

/** The clouds begin to hurry. One of them does not. */
export const stuckCloud: HorrorEvent = {
  id: 'stuck_cloud',
  limit: 1,
  cooldown: 0,
  weight: (c) => (!c.indoors && c.sinceThreshold > 12 && c.time > 200 ? 1.3 : 0),
  begin: (c) => {
    const f = c.observer.forward, still = new Vector3(f.x, 0, f.z).normalize().multiplyScalar(0.87);
    still.y = 0.42;
    still.normalize();
    // Never beside the sun: that is where nobody looks.
    if (still.dot(SUN_DIRECTION) > 0.8) return null;
    c.sky.keep(still);
    let t = 0, watched = 0;
    const at = new Vector3();
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        if (!now.indoors && now.observer.facing(at.copy(now.observer.eye).addScaledVector(still, 200))) watched += dt;
        if (watched > 8) this.witnessed = true;
        if (t < 70) return false;
        now.sky.keep(null);
        return true;
      },
      abort: (now) => now.sky.keep(null),
    };
  },
};
