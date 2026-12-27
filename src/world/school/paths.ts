import { AREAS, HILL, PANES, PUPILS, SEATS, STAGE, TABLES, UP, WAYS, areaAt, hill, inSight, isLane, isUp } from './layout.ts';

import { HIDES, NEST, from } from './hides.ts';

/** Which way somebody else goes about the school. A place on it, `y` over the floor below. */
export interface Spot { x: number; z: number; y: number }
/** What is walked round. */
export interface Post { x: number; z: number; r: number; up?: boolean }

const LOW: readonly (readonly [number, number])[] = [
  [-54.4, 47.1], [-49.6, 47.6], [-45, 47.3], [-42.4, 48], [-38.4, 47.3], [-35.4, 47.2], [-35.3, 51], [-35.6, 55.8], [-35.2, 59.4], [-34.9, 62.2], [-35.6, 64.5], [-40.4, 64.3], [-45, 64.4], [-50.2, 64.2], [-54.4, 64.6],
  [-53.8, 61], [-53.65, 58.2], [-54.3, 55.2], [-54.3, 51.3],
  // The rooms. Not the one they come in by: nobody follows them there.
  [-57, 51.3], [-57, 48.9], [-57, 54.2], [-60.6, 49.2],
  [-45, 67.4], [-45, 70.9], [-41.3, 70.9], [-51.6, 70.9], [-45, 74.4],
  [-33, 55.8], [-28.4, 55.8], [-24.4, 55.8], [-24.3, 51.2], [-24.6, 60.8], [-32.7, 60.9], [-32.6, 50.9],
  [-45, 61.8], [-41, 60], [-40.4, 54.6], [-42, 50.4], [-48.6, 50.4], [-51.4, 54.4], [-51, 59.6],
];
const HIGH: readonly (readonly [number, number])[] = [[-35.6, 47.1], [-37.15, 46.6], [-41, 47.1], [-45, 47.1], [-50, 47], [-54.4, 47.1], [-54.5, 50], [-54.6, 52], [-54.5, 56.5], [-54.5, 60.4], [-54.9, 63.05], [-54.5, 65], [-57, 52], [-57.1, 53.7], [-45, 44.4], [-43.2, 43.6], [-43, 40.6], [-47.4, 41]];
const STEPS: readonly (readonly [number, number, number])[] = [[-35.25, 46.1, 0], [-35.25, 44.6, 0], [-35.25, 40, UP / 2], [-35.25, 39.3, UP / 2], [-37.15, 39.3, UP / 2], [-37.15, 40, UP / 2], [-37.15, 44.6, UP], [-55.5, 64.95, 0], [-57, 64.95, 0], [-61.6, 64.95, UP / 2], [-62.3, 64.95, UP / 2], [-62.3, 63.05, UP / 2], [-61.6, 63.05, UP / 2], [-57, 63.05, UP]];
export const SPOTS: readonly Spot[] = [...LOW.map(([x, z]) => ({ x, z, y: 0 })), ...HIGH.map(([x, z]) => ({ x, z, y: UP })), ...STEPS.map(([x, z, y]) => ({ x, z, y }))];

export const POSTS: readonly Post[] = [
  ...PUPILS.map((p) => ({ x: p.x, z: p.z + 0.12, r: 0.5 })), ...TABLES.flatMap((t) => [-0.7, 0, 0.7].map((d) => ({ x: t.x + d, z: t.z, r: 0.5 }))), ...SEATS.map((s) => ({ x: s.x, z: s.z, r: 0.3 })),
  { x: HILL.x, z: HILL.z, r: 0.75 }, { x: -39.4, z: 51.6, r: 0.8 }, { x: -50.9, z: 52.2, r: 0.7 }, { x: -62.4, z: 48.3, r: 0.8 }, { x: -42.6, z: 46.9, r: 0.45 }, { x: -54.6, z: 58.2, r: 0.45 }, { x: -36.1, z: 62.2, r: 0.45 },
  ...Array.from({ length: 9 }, (_, i) => ({ x: -63.4 + (i % 3) * 2.05, z: 49.85 + Math.floor(i / 3) * 1.75, r: 0.6, up: true })), { x: -57.6, z: 49.2, r: 0.85, up: true }, { x: -45.2, z: 42.4, r: 0.95, up: true },
  ...HIDES.map((h) => ({ ...from(h, 0.4), r: 0.5, up: h.y > 0 })), { x: NEST.x, z: NEST.z, r: 1.5, up: true },
];
/** What stands in the way between two places that are otherwise open to each other. */
const between = (a: Spot, b: Spot): boolean => {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, up = Math.max(a.y, b.y) > 3.9;
  return POSTS.some((p) => { if ((p.up ?? false) !== up) return false; const k = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l; return k > 0 && k < l && Math.abs((p.x - a.x) * dz - (p.z - a.z) * dx) / l < p.r + 0.12; });
};
/** Whether one can go from one to the other in a straight line. */
export const open = (a: Spot, b: Spot): boolean => {
  const p = areaAt(a.x, a.z, 0.1, a.y), q = areaAt(b.x, b.z, 0.1, b.y);
  if (p === 'foyer' || q === 'foyer') return false;
  // From one floor to the other only by the steps, a flight at a time.
  if (Math.abs(a.y - b.y) > 0.4 && !(isLane(p) && isLane(q))) return false;
  if (!isLane(p) && !isLane(q) && isUp(p) !== isUp(q)) return false;
  // Nobody of them gets up on the stage.
  if (Math.max(a.x, b.x) > STAGE.x && a.y < 1 && a.z > AREAS.hall.z0 && a.z < AREAS.hall.z1) return false;
  return inSight(a.x, a.z, b.x, b.z, a.y, b.y, false) && !between(a, b);
};
/** Whoever is about on a floor is on it. */
const level = (p: Spot): Spot => ({ x: p.x, z: p.z, y: Math.abs(p.y - UP) < 0.2 ? UP : Math.abs(p.y) < 0.2 ? 0 : p.y });
interface Edge { to: number; far: number }
let known: Edge[][] | null = null;
const edges = (): Edge[][] => {
  if (known) return known;
  known = SPOTS.map(() => []);
  for (let i = 0; i < SPOTS.length; i++) for (let k = i + 1; k < SPOTS.length; k++) {
    const a = SPOTS[i]!, b = SPOTS[k]!, far = Math.hypot(a.x - b.x, a.z - b.z, a.y - b.y);
    if (far < 11 && open(a, b)) { known[i]!.push({ to: k, far }); known[k]!.push({ to: i, far }); }
  }
  return known;
};
/** From one place to another, by way of the fewest metres: each turn of it, and the end. Empty if there is none. */
export const route = (begin: Spot, end: Spot): Spot[] => {
  const from = level(begin), to = level(end);
  if (open(from, to)) return [to];
  const all = edges(), cost = SPOTS.map((s) => (Math.hypot(s.x - from.x, s.z - from.z) < 12 && open(from, s) ? Math.hypot(s.x - from.x, s.z - from.z) : Infinity)), back = SPOTS.map(() => -1), left = new Set(SPOTS.map((_, i) => i));
  // Among furniture, whichever is nearest will do.
  const near = (p: Spot): number => { let best = -1, d = Infinity; SPOTS.forEach((s, i) => { const l = Math.hypot(s.x - p.x, s.z - p.z); if (Math.abs(s.y - p.y) < 1.4 && l < d && inSight(p.x, p.z, s.x, s.z, p.y, s.y, false)) { d = l; best = i; } }); return best; };
  if (cost.every((c) => c === Infinity)) { const n = near(from); if (n < 0) return []; cost[n] = 0; }
  const ends = new Set(SPOTS.flatMap((s, i) => (open(s, to) ? [i] : [])));
  if (!ends.size) { const n = near(to); if (n < 0) return []; ends.add(n); }
  while (left.size) {
    let at = -1;
    for (const i of left) if (at < 0 || cost[i]! < cost[at]!) at = i;
    if (cost[at] === Infinity) return [];
    left.delete(at);
    if (ends.has(at)) { const out: Spot[] = [to]; for (let i = at; i >= 0; i = back[i]!) out.unshift(SPOTS[i]!); return out; }
    for (const e of all[at]!) if (left.has(e.to) && cost[at]! + e.far < cost[e.to]!) { cost[e.to] = cost[at]! + e.far; back[e.to] = at; }
  }
  return [];
};

const { yard: Y } = AREAS, BACK = 0.8;
/** Behind the windows of the yard, in the middle of each, near enough to the glass for the day to fall on whoever stands there. */
export const PANED: readonly Spot[] = [
  ...PANES.x.flatMap((x) => [{ x, z: Y.z0 - BACK, y: 0 }, ...(x === WAYS.yard.x ? [] : [{ x, z: Y.z1 + BACK, y: 0 }])]),
  ...PANES.z.flatMap((z) => [{ x: Y.x0 - BACK, z, y: 0 }, { x: Y.x1 + BACK, z, y: 0 }]),
].filter((s) => areaAt(s.x, s.z, -0.2) !== null && !POSTS.some((p) => !p.up && Math.hypot(p.x - s.x, p.z - s.z) < p.r + 0.2));
/** Across the yard, can all of whoever stands there be seen from the waist up? Not behind its doors, which are open, or its hill. */
export const plainly = (x: number, z: number, s: Spot): boolean => {
  const l = Math.hypot(s.x - x, s.z - z) || 1, ax = (s.z - z) / l, az = (x - s.x) / l;
  for (const o of [-0.45, -0.2, 0, 0.2, 0.45]) {
    const tx = s.x + ax * o, tz = s.z + az * o;
    if (!inSight(x, z, tx, tz)) return false;
    for (let k = 0.05; k < 1; k += 0.03) {
      const px = x + (tx - x) * k, pz = z + (tz - z) * k;
      if (Math.abs(Math.abs(px - WAYS.yard.x) - WAYS.yard.half) < 0.35 && pz > Y.z1 - 1.3 && pz < Y.z1 + 0.2) return false;
      if (Math.hypot(px - HILL.x, pz - HILL.z) < 0.7 || areaAt(px, pz) === 'yard' && hill(px, pz) > 1.6 + (1.25 - 1.6) * k) return false;
    }
  }
  return true;
};
