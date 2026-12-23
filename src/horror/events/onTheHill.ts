import type { HorrorContext, HorrorEvent } from '../types.ts';

/** Somebody who lives out there turns up of their own accord. No sound, no hint. It may well go unnoticed. */
const about = (who: 'animal' | 'namer', o: Pick<HorrorEvent, 'id' | 'limit' | 'cooldown' | 'weight'> & Partial<HorrorEvent>): HorrorEvent => ({
  ...o, entity: true,
  begin: (c: HorrorContext) => {
    if (!c[who].appear(c.observer)) return null;
    return {
      witnessed: false,
      update(_dt, now) { this.witnessed = now[who].seen; return !now[who].active; },
      abort: (now) => now[who].dismiss(),
    };
  },
});

/** Large, on a hill, going about its business. The first living thing anyone is likely to meet. */
export const onTheHill = about('animal', { id: 'on_the_hill', limit: 3, cooldown: 300, weight: (c) => (!c.indoors && !c.entitiesActive && c.sinceThreshold > 8 && c.time > 210 ? 2.4 : 0) });

/** Standing in front of something, one arm lifted, about to say what it is. */
export const noWord = about('namer', { id: 'no_word', rarity: 'uncommon', limit: 2, cooldown: 600, weight: (c) => (!c.indoors && !c.entitiesActive && c.time > 540 && c.sinceThreshold > 20 ? 2.2 : 0) });
