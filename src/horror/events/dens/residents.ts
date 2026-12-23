import { been, change, distance, inRoom, unseen, visit } from './common.ts';

/** The rows are full. They face the stage, where there is nothing, and wait for it to begin. */
export const theRows = change(
  { id: 'the_rows', limit: 1, cooldown: 0, weight: (c) => (c.burrows.company && !c.burrows.audience && !inRoom(c, 'studio') && unseen(c, 'studio') && c.time > 300 ? (distance(c, 'studio') < 22 ? 2.4 : 0.9) : 0) },
  (c) => { c.burrows.setAudience(true); c.touch('applause'); }, (c) => inRoom(c, 'studio'), 60,
);

/** One of them in front of the sets, close, with the lights as they are. */
export const theyWatch = change(
  { id: 'they_watch', limit: 1, cooldown: 0, rarity: 'uncommon', weight: (c) => (c.burrows.company && been(c, 'parlour') && !c.burrows.watcher && unseen(c, 'sets') ? 1.7 : 0) },
  (c) => { c.burrows.setWatcher(true); for (const t of c.burrows.screens.slice(1)) t.set(true, false); }, (c) => inRoom(c, 'sets'), 60,
);

/** Small sounds of work, two rooms away. */
export const itMends = visit(
  { id: 'it_mends', rarity: 'common', limit: 4, cooldown: 190, weight: (c) => (c.mender.free && c.time > 180 ? 1.7 : 0) },
  (c) => c.mender.mend(c.observer),
);

/** It comes to see what has been touched. Never before it has been heard. */
export const itVisits = visit(
  { id: 'it_visits', limit: 3, cooldown: 300, intense: true, weight: (c) => (c.mender.free && c.count('it_mends') > 0 && c.sinceEntity > 150 ? 0.7 + 0.4 * Math.min(3, c.mender.known) : 0) },
  (c) => c.mender.visit(c.observer),
);
