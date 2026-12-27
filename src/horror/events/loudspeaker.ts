import { SCHOOL_Y, areaAt } from '../../world/school/layout.ts';
import type { HorrorEvent } from '../types.ts';

/** Where the loudspeakers hang, room by room. */
const SPEAKERS = { foyer: [-47.4, 37.5, 3.2], south: [-35, 45.7, 2.7], north: [-55, 65.9, 2.7], class: [-60.8, 47.3, 2.7], canteen: [-42, 66.3, 2.8], hall: [-33.7, 58.6, 3.2] } as const;

/** It is switched on. Somebody is about to say something, and thinks better of it. */
export const loudspeaker: HorrorEvent = {
  id: 'loudspeaker',
  zone: 'school',
  limit: 2,
  cooldown: 140,
  rarity: 'uncommon',
  weight: (c) => { if (c.school.trio?.busy) return 0; const id = areaAt(c.player.x, c.player.z, 0, c.player.y - SCHOOL_Y); return id && id in SPEAKERS && c.time > 60 ? 2 : 0; },
  begin: (c) => {
    const id = areaAt(c.player.x, c.player.z, 0, c.player.y - SCHOOL_Y);
    if (!id || !(id in SPEAKERS)) return null;
    const [x, z, h] = SPEAKERS[id as keyof typeof SPEAKERS], position = { x, y: SCHOOL_Y + h, z }, say = (sound: 'switch' | 'breath', volume: number, rate: number): void => { c.audio.play(sound, { bus: 'indoor', group: 'effects', position, volume, near: 3, rate, lowpass: 2400, echo: 0.6 }); };
    let t = 0, step = 0;
    const cue = [() => say('switch', 0.8, 0.8), () => say('breath', 0.9, 1), () => say('switch', 0.7, 0.7)], when = [0, 1.3, 4.4];
    return { witnessed: true, update: (dt) => { t += dt; while (step < 3 && t > when[step]!) cue[step++]!(); return step === 3; }, abort: () => {} };
  },
};
