import { clamp01 } from '../../core/math.ts';

/**
 * The plan of what is behind the blue door: the hall of the house, which goes on for too long and
 * ends as the corridor of a school. Pure data and functions, shared by the game, its shader and the
 * offline model tools.
 *
 * Metres, floor at y = 0. The origin is the sill of the blue door; the way starts towards -X.
 */
export const CORRIDOR_Y = -200;

/** One straight piece: from its start to its end along the middle, half its width, and its height. */
export interface Leg { from: readonly [number, number]; to: readonly [number, number]; w: number; h: number; /** Metres walked from the blue door to where it starts. */ s: number }

/**
 * `sill`, `bend` and `lead` exist twice, here and under the house: from the middle of `bend` neither
 * end can be seen, and that is where one world is exchanged for the other.
 */
export const LEGS = {
  sill: { from: [0, 0], to: [-3.6, 0], w: 0.65, h: 2.3, s: 0 },
  bend: { from: [-3.6, 0], to: [-3.6, 5.2], w: 0.65, h: 2.3, s: 3.6 },
  lead: { from: [-3.6, 5.2], to: [-7, 5.2], w: 0.65, h: 2.3, s: 8.8 },
  hall: { from: [-7, 5.2], to: [-26, 5.2], w: 0.65, h: 2.3, s: 12.2 },
  between: { from: [-26, 5.2], to: [-45, 5.2], w: 1.2, h: 2.85, s: 31.2 },
  school: { from: [-45, 5.2], to: [-45, 37.2], w: 1.55, h: 3.1, s: 50.2 },
} as const satisfies Record<string, Leg>;
export type LegId = keyof typeof LEGS;
export const LEG_IDS = Object.keys(LEGS) as LegId[];

/** How far the ends of the part that exists twice are drawn under the house. */
export const TWICE: readonly LegId[] = ['sill', 'bend', 'lead'];

/** The blue door, in its frame: hinged on the north side. */
export const GATE = { half: 0.45, h: 2.05 } as const;

/** Where one kind of place turns into the other, in metres walked. Before it is all house, after it all school. */
export const TURNS = { from: 25, to: 47 } as const;

/** The way to somewhere that is not there yet. */
export const END = { x: LEGS.school.from[0], z: LEGS.school.to[1], half: 0.98, h: 2.3 } as const;
export const LENGTH = LEGS.school.s + (LEGS.school.to[1] - LEGS.school.from[1]);

/** Lamps: metres walked, and whether it is a lamp of the house or a tube of the school. */
export const LAMPS: readonly { s: number; tube: boolean }[] = [
  ...[1.9, 6.2, 11.2, 15.6, 20, 24.4, 28.8].map((s) => ({ s, tube: false })),
  ...[33.6, 38, 42.4, 46.8, 53.4, 58, 62.6, 67.2, 71.8, 76.4].map((s) => ({ s, tube: true })),
];
/** Lamps from here on go out behind whoever has passed them. */
export const FIRST_OUT = 34;

/** Windows in the outer wall of the school, by their middle along z. */
export const WINDOWS = { z: [12, 17, 22, 27], half: 0.95, y0: 1.05, y1: 2.35 } as const;

/** Doors that are only there. `side` is the right hand (+1) or the left (-1) of whoever is walking in. */
export const SHUT: readonly { s: number; side: 1 | -1; school: boolean }[] = [
  { s: 14, side: 1, school: false }, { s: 17.8, side: -1, school: false }, { s: 21.6, side: 1, school: false }, { s: 25.4, side: -1, school: false }, { s: 29, side: 1, school: false },
  { s: 34, side: -1, school: false }, { s: 38.6, side: 1, school: true }, { s: 43, side: -1, school: true },
  { s: 56, side: -1, school: true }, { s: 62, side: -1, school: true }, { s: 68, side: -1, school: true }, { s: 74, side: -1, school: true },
];

/** The point at `s` metres from the blue door, and the way on from there. */
export const at = (s: number): { x: number; z: number; dx: number; dz: number; leg: Leg } => {
  let leg: Leg = LEGS.sill;
  for (const id of LEG_IDS) if (s >= LEGS[id].s) leg = LEGS[id];
  const lx = leg.to[0] - leg.from[0], lz = leg.to[1] - leg.from[1], l = Math.hypot(lx, lz), dx = lx / l, dz = lz / l;
  return { x: leg.from[0] + dx * (s - leg.s), z: leg.from[1] + dz * (s - leg.s), dx, dz, leg };
};

/** On the wall at `s`: `side` as for the doors, `off` out from it. `yaw` turns +Z to face into the corridor. */
export const wall = (s: number, side: 1 | -1, off = 0): { x: number; z: number; yaw: number } => {
  const { x, z, dx, dz, leg } = at(s), nx = -dz * side, nz = dx * side, d = leg.w - off;
  return { x: x + nx * d, z: z + nz * d, yaw: Math.atan2(-nx, -nz) };
};

const inside = (l: Leg, x: number, z: number, more: number): boolean =>
  x > Math.min(l.from[0], l.to[0]) - l.w - more && x < Math.max(l.from[0], l.to[0]) + l.w + more && z > Math.min(l.from[1], l.to[1]) - l.w - more && z < Math.max(l.from[1], l.to[1]) + l.w + more;

/** Which piece a point is in, the last one of them where two meet. */
export const legAt = (x: number, z: number, more = 0.05): LegId | null => {
  let found: LegId | null = null;
  for (const id of LEG_IDS) if (inside(LEGS[id], x, z, more)) found = id;
  return found;
};

/** Metres walked from the blue door at a point, near enough. */
export const walked = (x: number, z: number): number => {
  const id = legAt(x, z, 0.4);
  if (!id) return 0;
  const l = LEGS[id], lx = l.to[0] - l.from[0], lz = l.to[1] - l.from[1], n = Math.hypot(lx, lz);
  return l.s + clamp01(((x - l.from[0]) * lx + (z - l.from[1]) * lz) / (n * n)) * n;
};

/** Is there nothing but air between two points? Around a corner there is not. */
export const inSight = (ax: number, az: number, bx: number, bz: number): boolean => {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
  for (let i = 0; i <= n; i++) if (!legAt(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, 0.02)) return false;
  return true;
};
