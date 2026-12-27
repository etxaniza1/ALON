import { BANK, PASS, bank, inPass } from '../passage.ts';
import { AREAS, MAIN, VIEWS, areaAt, inSight as within } from './layout.ts';

/**
 * What there is round the school once nobody has been there for years: nothing. A dry plain with a road
 * across it, from the passage under the bank to the main door, the same again every `SPAN` metres. Whoever
 * walks away from the school comes back to it. Pure data and functions.
 */
export const LOW = -0.12;
export const CELL = 5.5;
export const CELLS = 80;
export const SPAN = CELL * CELLS;
/** The middle of it. */
export const HUB = { x: -42, z: 56 } as const;
/** Beyond this there is only air. The school is further than that from where the plain begins again. */
export const REACH = 190;
/** The passage: its middle. The open end looks at the school. */
export const EXIT = { x: -172, z: MAIN.z - PASS.off } as const;
export const ROAD = { z: MAIN.z, half: 2.6, x0: EXIT.x + PASS.end, x1: -50.7 } as const;
/** Where they lined up in the morning. */
export const COURT = { x0: -84, x1: -50.7, z0: 28, z1: 46.9 } as const;

const mod = (v: number, m: number): number => ((v % m) + m) % m;
/** The same point as near the middle as there is. */
export const foldX = (x: number): number => mod(x - HUB.x + SPAN / 2, SPAN) - SPAN / 2 + HUB.x;
export const foldZ = (z: number): number => mod(z - HUB.z + SPAN / 2, SPAN) - SPAN / 2 + HUB.z;
export const dice = (i: number, j: number, k: number): number => { const s = Math.sin(mod(i, CELLS) * 269.5 + mod(j, CELLS) * 183.3 + k * 57.3) * 43758.5453; return s - Math.floor(s); };

export interface Rect { x0: number; x1: number; z0: number; z1: number }
/** The building from outside. How thick its walls are is in it. */
export const BLOCKS = {
  foyer: { x0: -50.7, x1: -39.3, z0: 37.1, z1: 45.4 }, body: { x0: -56.3, x1: -33.7, z0: 45.3, z1: 66.3 }, class: { x0: -65.5, x1: -56.2, z0: 46.9, z1: 55.7 },
  canteen: { x0: -53.3, x1: -36.7, z0: 66.2, z1: 75.7 }, hall: { x0: -33.8, x1: -18.5, z0: 48.1, z1: 63.5 },
  /** What the stairs go up in. */
  south: { x0: -39.3, x1: -34.1, z0: 38.3, z1: 45.4 }, west: { x0: -63.1, x1: -56.2, z0: 61.9, z1: 66.1 },
} as const satisfies Record<string, Rect>;
const inRect = (r: Rect, x: number, z: number, more = 0): boolean => x > r.x0 - more && x < r.x1 + more && z > r.z0 - more && z < r.z1 + more;
/** Out in the open, or under the bank? */
/** The slab before the doors, as high as the floor behind them. */
export const SLAB: Rect = { x0: BLOCKS.foyer.x0 - 3.3, x1: BLOCKS.foyer.x0 + 0.25, z0: MAIN.z - 3, z1: MAIN.z + 3 };
export const onSlab = (x: number, z: number): boolean => inRect(SLAB, x, z);
export const outside = (x: number, z: number): boolean => !Object.values(BLOCKS).some((r) => inRect(r, x, z));
const fromRect = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(0, r.x0 - x, x - r.x1), Math.max(0, r.z0 - z, z - r.z1));
/** How far the nearest of its walls is. */
export const fromSchool = (x: number, z: number): number => Math.min(...Object.values(BLOCKS).map((r) => fromRect(r, x, z)));
export const fromRoad = (x: number, z: number): number => Math.min(fromRect({ x0: ROAD.x0 - 2, x1: ROAD.x1, z0: ROAD.z - ROAD.half, z1: ROAD.z + ROAD.half }, x, z), fromRect(COURT, x, z));
/** How far the middle of the bank is. */
export const fromExit = (x: number, z: number): number => Math.hypot(foldX(x) - EXIT.x, foldZ(z) - EXIT.z);

let heights: Float32Array | null = null;
const level = (i: number, j: number): number => {
  if (!heights) {
    heights = new Float32Array(CELLS * CELLS);
    const A = (Math.PI * 2) / SPAN, near = (d: number, a: number, b: number): number => { const t = Math.min(1, Math.max(0, (d - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let b = 0; b < CELLS; b++) for (let a = 0; a < CELLS; a++) {
      const u = (a - CELLS / 2) * CELL, v = (b - CELLS / 2) * CELL, x = HUB.x + u, z = HUB.z + v;
      const y = 0.75 * Math.sin(A * (3 * u + 2 * v) + 0.4) + 0.5 * Math.sin(A * (5 * v - 4 * u) + 2) + 0.3 * Math.sin(A * (9 * u + 7 * v) + 1.1) + 0.16 * Math.sin(A * (17 * v - 13 * u));
      heights[b * CELLS + a] = LOW + y * near(fromSchool(x, z), 9, 45) * near(fromRoad(x, z), 7, 30) * near(fromExit(x, z), 22, 48);
    }
  }
  return heights[mod(j, CELLS) * CELLS + mod(i, CELLS)]!;
};
/** Height of the ground, over the floor of the school: exactly that of the triangles it is drawn with. */
export const plain = (x: number, z: number): number => {
  const u = (x - HUB.x) / CELL + CELLS / 2, v = (z - HUB.z) / CELL + CELLS / 2, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h01 = level(i, j + 1), h10 = level(i + 1, j);
  if (a + b <= 1) { const h = level(i, j); return h + (h10 - h) * a + (h01 - h) * b; }
  const h = level(i + 1, j + 1);
  return h + (h01 - h) * (1 - a) + (h10 - h) * (1 - b);
};

export interface Snag { x: number; z: number; yaw: number; size: number; form: 0 | 1; tone: number }
/** The few trees, in one stretch of plain. None of them is alive. */
export const SNAGS: readonly Snag[] = (() => {
  const all: Snag[] = [];
  for (let j = 0; j < CELLS; j += 4) for (let i = 0; i < CELLS; i += 4) {
    if (dice(i, j, 1) > 0.24) continue;
    const x = HUB.x + (i - CELLS / 2 + 0.4 + 3.2 * dice(i, j, 2)) * CELL, z = HUB.z + (j - CELLS / 2 + 0.4 + 3.2 * dice(i, j, 3)) * CELL;
    if (fromSchool(x, z) < 13 || fromRoad(x, z) < 6 || fromExit(x, z) < 19) continue;
    all.push({ x, z, yaw: dice(i, j, 4) * 6.283, size: 0.65 + 0.75 * dice(i, j, 5), form: dice(i, j, 6) < 0.5 ? 0 : 1, tone: dice(i, j, 7) });
  }
  return all;
})();
/** Along the road, on its left: whatever they carried, it was cut long ago. */
export const POLES: readonly { x: number; z: number; lean: number }[] = [-156, -134, -112, -90].map((x, i) => ({ x, z: ROAD.z - 5.2, lean: [0.03, -0.05, 0.02, 0.09][i]! }));

/** Nothing solid between two points, near enough? `open`: the main door. */
export const clearBetween = (ax: number, az: number, bx: number, bz: number, open: boolean): boolean => {
  const outA = outside(ax, az), outB = outside(bx, bz);
  if (!outA && !outB) return within(ax, az, bx, bz);
  const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.2));
  let near = 0;
  for (let k = 0; k <= n; k++) {
    const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
    if (outside(x, z)) {
      // Over the bank nobody sees; through it, only as far as it goes straight on.
      const u = foldX(x) - EXIT.x, v = foldZ(z) - EXIT.z;
      if (Math.abs(u) < BANK.x1 + BANK.slope && inPass(u, v) === null && bank(u, v, 1) > 1.7) return false;
      continue;
    }
    if (areaAt(x, z) || (open && Math.abs(z - MAIN.z) < 0.9 && x < AREAS.foyer.x0 + 0.1) || (x < AREAS.class.x0 + 0.1 && VIEWS.z.some((w) => Math.abs(z - w) < VIEWS.half))) { near++; continue; }
    return false;
  }
  // From outside, no further into it than the light goes.
  return near * 0.2 < 14;
};
