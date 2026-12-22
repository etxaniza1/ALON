import { been, distance, inRoom, unseen, visit } from './common.ts';

/** The programme, going out as usual. */
export const theShow = visit(
  { id: 'the_show', limit: 3, cooldown: 260, weight: (c) => (c.happy.free && !inRoom(c, 'studio') && unseen(c, 'studio') ? (distance(c, 'studio') < 22 ? 3 : 0.8) * (been(c, 'studio') ? 0.7 : 1.4) : 0) },
  (c) => { if (!c.happy.perform(c.observer)) return false; c.burrows.setStage(true); c.touch('applause'); return true; },
);

/** In front of the sets, close, with the lights as they are. */
export const heWatches = visit(
  { id: 'he_watches', limit: 2, cooldown: 300, weight: (c) => (c.happy.free && been(c, 'parlour') && unseen(c, 'sets') ? 1.7 : 0) },
  (c) => { if (!c.happy.watch(c.observer)) return false; for (const t of c.burrows.screens.slice(1)) t.set(true, false); return true; },
);

/** Face to a wall, for no reason that could be asked about. */
export const heFaces = visit(
  { id: 'he_faces', limit: 3, cooldown: 240, weight: (c) => (c.happy.free && c.time > 200 ? 1.5 : 0) },
  (c) => c.happy.face(c.observer),
);

/** He comes to see who it is. */
export const heVisits = visit(
  { id: 'he_visits', limit: 4, cooldown: 210, intense: true, weight: (c) => (c.happy.free && c.sinceEntity > 90 ? 0.9 + 0.5 * Math.min(3, c.happy.known) : 0) },
  (c) => c.happy.visit(c.observer),
);
