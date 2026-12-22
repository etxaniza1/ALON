import type { HorrorEvent } from '../types.ts';
import { between, distanceTo } from './near.ts';

/** A music box in the tunnel. It stops when there is somebody there to hear it. */
export const tunnelMelody: HorrorEvent = {
  id: 'tunnel_melody',
  limit: 2,
  cooldown: 420,
  weight: (c) => (!c.indoors && between(distanceTo(c, 'tunnel'), 20, 95) ? 2.8 : 0),
  begin: (c) => {
    const { places } = c.hills, voice = places.sing();
    let t = 0;
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        const d = distanceTo(now, 'tunnel');
        if (d < 60 && t > 6) this.witnessed = true;
        if (places.inTunnel(now.player) > 0.15) { voice.stop(0.03); return true; }
        if (t < 85 && d < 150) return false;
        voice.stop(4);
        return true;
      },
      abort: () => voice.stop(0.3),
    };
  },
};
