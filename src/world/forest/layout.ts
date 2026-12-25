import { smoothstep } from '../../core/math.ts';
import { AREAS, DOWN, LAB_Y } from '../lab/layout.ts';

/**
 * The plan of what is above the laboratory: two flights of stairs up into the open, and a wood that was
 * planted, tree after tree in straight rows. Pure data and functions, shared by the game and the offline
 * model tools. It is measured from the same origin as the laboratory, and nothing moves from one to the other.
 */
const { out } = AREAS;
/** The two flights: along x out of the way out, round a landing, and along z into the light. */
export const CLIMB = {
  steps: 16, rise: 0.18, going: 0.28,
  first: { x: -43.6, z0: out.z0, z1: out.z1 },
  landing: { x0: -49.9, x1: -48.08, z0: out.z0, z1: 5 },
  /** Where there is no roof any more, and where the last step is. */
  open: 5.2, top: 9.48,
  /** How thick the walls are up there, and how high they stand over the ground. */
  thick: 0.25, over: 0.55,
} as const;
export const LANDING = DOWN + CLIMB.steps * CLIMB.rise;
export const GROUND = LANDING + CLIMB.steps * CLIMB.rise;
export const GROUND_Y = LAB_Y + GROUND;
/** Where one comes out: the middle of everything here. */
export const MOUTH = { x: (CLIMB.landing.x0 + CLIMB.landing.x1) / 2, z: CLIMB.top } as const;
/** What is dug out of the ground. */
export const PIT = { x0: CLIMB.landing.x0 - CLIMB.thick, x1: CLIMB.landing.x1 + CLIMB.thick, z0: CLIMB.open - CLIMB.thick, z1: CLIMB.top } as const;

/** Metres between one tree and the next, and after how many of them the wood is the same again. */
export const ROW = 5;
export const ROWS = 32;
export const SPAN = ROW * ROWS;

const mod = (v: number, m: number): number => ((v % m) + m) % m;
/** The nearest there is of a point that comes back every `SPAN` metres. */
export const nearest = (v: number, to: number): number => v + Math.round((to - v) / SPAN) * SPAN;

const dice = (i: number, j: number, k: number): number => { const s = Math.sin(mod(i, ROWS) * 127.1 + mod(j, ROWS) * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
export interface Tree { x: number; z: number; r: number; yaw: number; tall: number; kind: 0 | 1; tone: number }
/** The tree in this row and that column, wherever in the world they are. One in a while is not there. */
export const tree = (i: number, j: number): Tree | null => {
  if (dice(i, j, 1) < 0.035 && (mod(i, ROWS) > 1 || mod(j, ROWS) > 6)) return null;
  const wide = 0.85 + 0.35 * dice(i, j, 4);
  return {
    x: MOUTH.x + (i + 0.5) * ROW + (dice(i, j, 2) - 0.5) * 0.36, z: MOUTH.z + (j + 0.5) * ROW + (dice(i, j, 3) - 0.5) * 0.36,
    r: 0.22 * wide, yaw: dice(i, j, 5) * Math.PI * 2, tall: 0.92 + 0.16 * dice(i, j, 6), kind: dice(i, j, 7) < 0.5 ? 0 : 1, tone: dice(i, j, 8),
  };
};
export const rowOf = (x: number): number => Math.floor((x - MOUTH.x) / ROW);
export const lineOf = (z: number): number => Math.floor((z - MOUTH.z) / ROW);

/** Every tree within so many metres. */
export const treesNear = (x: number, z: number, reach: number): Tree[] => {
  const all: Tree[] = [];
  for (let i = rowOf(x - reach); i <= rowOf(x + reach); i++) for (let j = lineOf(z - reach); j <= lineOf(z + reach); j++) { const t = tree(i, j); if (t && Math.hypot(t.x - x, t.z - z) <= reach) all.push(t); }
  return all;
};

/** Height of the ground, over `GROUND`: level by the stairs, and hardly anything anywhere else. */
export const swell = (x: number, z: number): number => {
  const dx = x - nearest(MOUTH.x, x), dz = z - nearest(MOUTH.z, z), a = (Math.PI * 2) / SPAN;
  return smoothstep(7, 20, Math.hypot(dx, dz + 2)) * (0.24 * Math.sin(a * (3 * dx + 2 * dz) + 0.6) + 0.2 * Math.sin(a * (5 * dz - 2 * dx) + 2.1) + 0.12 * Math.sin(a * (7 * dx + 6 * dz)));
};

const within = (x: number, z: number, x0: number, x1: number, z0: number, z1: number): boolean => x > x0 && x < x1 && z > z0 && z < z1;
const F = CLIMB.first, L = CLIMB.landing, run = CLIMB.steps * CLIMB.going;
/** Is this in the stairs, by its place alone? */
export const inStairs = (x: number, z: number, more = 0): boolean => within(x, z, L.x1 - more, out.x0 + more, F.z0 - more, F.z1 + more) || within(x, z, L.x0 - more, L.x1 + more, L.z0 - more, CLIMB.top);
/** What there is under somebody's feet, from the origin. On the stairs, as if they were a slope. */
export const floorHeight = (x: number, z: number): number => {
  if (!inStairs(x, z)) return GROUND + swell(x, z);
  if (x > L.x1) return DOWN + (LANDING - DOWN) * Math.min(1, Math.max(0, (F.x - x) / run));
  return LANDING + (GROUND - LANDING) * Math.min(1, Math.max(0, (z - L.z1) / run));
};

/** Nothing but air between two points? Trees count, and so does the ground if one of them is on the stairs. */
export const inSight = (ax: number, az: number, bx: number, bz: number): boolean => {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
  if (l < 0.01) return true;
  const ux = dx / l, uz = dz / l;
  for (const t of treesNear((ax + bx) / 2, (az + bz) / 2, l / 2 + 1)) {
    const along = (t.x - ax) * ux + (t.z - az) * uz;
    if (along > 0.3 && along < l - 0.3 && Math.abs((t.x - ax) * uz - (t.z - az) * ux) < t.r) return false;
  }
  return true;
};
