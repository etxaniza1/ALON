import { smoothstep } from '../../core/math.ts';
import type { HorrorEvent } from '../types.ts';

const ARRIVE = 13, WAIT = 9, LEAVE = 14;

/** Waiting at the stop, one hears it come. The doors open. It waits as long as is polite. */
export const busArrives: HorrorEvent = {
  id: 'bus',
  limit: 1,
  cooldown: 0,
  weight: (c) => (c.station === 'bus' ? 14 : 0),
  begin: (c) => {
    const at = c.hills.places.bus, start = { x: at.x + 130, y: at.y, z: at.z + 4 };
    const engine = c.audio.play('bus_engine', { position: start, loop: true, near: 6, volume: 0.6, lowpass: 900, rate: 1.25, echo: 0.2 });
    let t = 0, opened = false, closed = false;
    const doors = (): void => { c.audio.play('bus_doors', { position: { x: at.x + 1.5, y: at.y, z: at.z }, near: 3, volume: 0.6, echo: 0.1 }); };
    return {
      witnessed: false,
      update(dt, now) {
        t += dt;
        this.witnessed ||= t > 6 && now.station === 'bus';
        const away = t < ARRIVE ? (1 - smoothstep(-ARRIVE, ARRIVE, t)) * 2 : t < ARRIVE + WAIT ? 0 : -(((t - ARRIVE - WAIT) / LEAVE) ** 2);
        engine.setPosition(at.x + 130 * away, at.y, at.z + 4 * Math.min(1, Math.abs(away)));
        engine.setLowpass(500 + 2200 * Math.exp(-Math.abs(away) * 5), 0.3);
        if (t > ARRIVE + 1 && !opened) { opened = true; doors(); }
        if (t > ARRIVE + WAIT - 1.4 && !closed) { closed = true; doors(); }
        if (t < ARRIVE + WAIT + LEAVE) return false;
        engine.stop(2);
        return true;
      },
      abort: () => engine.stop(0.2),
    };
  },
};
