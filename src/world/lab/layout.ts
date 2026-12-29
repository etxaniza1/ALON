import { clamp01 } from '../../core/math.ts';
import { LEGS } from '../corridor/layout.ts';

/**
 * The plan of what is under the cellar: stairs down, a room with a window, and behind the window four
 * cells with glass in front of them, one for each suit of a pack of cards. Pure data and functions,
 * shared by the game, its shader and the offline model tools.
 *
 * It goes on from the bend behind the blue door (`LEGS`), with its origin at the sill of that door.
 */
export const LAB_Y = -400;
/** The floor of all of it, under the passage. */
export const DOWN = -2.16;

export interface Area { x0: number; x1: number; z0: number; z1: number; /** Floor and ceiling. */ y: number; top: number }
const { lead } = LEGS;
export const STAIRS = { from: -7.9, to: -11.14, steps: 12 } as const;

/** The stairs down into the hole, along its side, and the floor they lead to. */
export const FLIGHT = { from: 14, one: 0.27, steps: 28, rise: 0.18 } as const;
export const PIT = DOWN - FLIGHT.steps * FLIGHT.rise;

/** And of the tank beside the great room, under its ledge: where its stairs begin, how they go, and where they rest. */
export const TANK = { ledge: -53.6, z: 27.1, one: 0.3, rise: 0.18, flights: [7, 7, 6], rest: 1.4 } as const;
export const BASIN = PIT - 20 * TANK.rise;

/** The cells, from the way in to the way out. The last to be left is the last. */
export const SUITS = ['diamonds', 'clubs', 'hearts', 'spades'] as const;
export type Suit = (typeof SUITS)[number];
export const CELL = { half: 1.85, z0: -3, z1: 1, h: 3, /** The front: how wide the opening in the wall is, how high, and where the glass stands. */ front: 1.55, frontH: 2.7, glass: 1.1, /** The door in the glass, from the middle of the cell. */ door: [0.48, 1.5] } as const;
export const CELLS: Readonly<Record<Suit, { x: number }>> = { diamonds: { x: -20.9 }, clubs: { x: -25.1 }, hearts: { x: -29.3 }, spades: { x: -33.5 } };
const cell = (s: Suit): Area => ({ x0: CELLS[s].x - CELL.half, x1: CELLS[s].x + CELL.half, z0: CELL.z0, z1: CELL.z1, y: DOWN, top: DOWN + CELL.h });

export const AREAS = {
  stairs: { x0: -12.2, x1: lead.to[0], z0: 4.55, z1: 5.85, y: DOWN, top: lead.h },
  watch: { x0: -18.2, x1: -12.4, z0: 1.4, z1: 7.4, y: DOWN, top: DOWN + 2.7 },
  hall: { x0: -36, x1: -18.4, z0: 1.2, z1: 6.8, y: DOWN, top: DOWN + 4.2 },
  diamonds: cell('diamonds'), clubs: cell('clubs'), hearts: cell('hearts'), spades: cell('spades'),
  out: { x0: -43, x1: -36.2, z0: 3.1, z1: 4.9, y: DOWN, top: DOWN + 2.5 },
  // Behind the hall, and round what has come down in it: where four beds are, a hole in the ground, what was written down.
  ward: { x0: -25.9, x1: -18.6, z0: 7, z1: 12, y: DOWN, top: DOWN + 2.9 },
  gallery: { x0: -33, x1: -21, z0: 12.2, z1: 13.8, y: DOWN, top: DOWN + 3.6 },
  pit: { x0: -33, x1: -22.4, z0: 13.8, z1: 22.3, y: PIT, top: DOWN + 3.6 },
  flight: { x0: -22.4, x1: -21, z0: 13.8, z1: 22.3, y: PIT, top: DOWN + 3.6 },
  ring: { x0: -33, x1: -25, z0: 22.5, z1: 30.5, y: PIT, top: PIT + 4.2 },
  archive: { x0: -33, x1: -26.5, z0: 7, z1: 12, y: DOWN, top: DOWN + 2.7 },
  // And from the bottom of the hole on, what all of it was for: they were looking for somebody.
  nave: { x0: -51, x1: -33.2, z0: 14.6, z1: 32.6, y: PIT, top: PIT + 8 },
  plant: { x0: -50.4, x1: -39.6, z0: 32.8, z1: 42.4, y: PIT, top: PIT + 4.6 },
  tank: { x0: -65.2, x1: -51.2, z0: 15, z1: 28.6, y: BASIN, top: PIT + 4.6 },
  lift: { x0: -53.6, x1: -51.2, z0: 29.3, z1: 31.7, y: PIT, top: PIT + 3 },
  stacks: { x0: -24.8, x1: -12, z0: 22.6, z1: 31, y: PIT, top: PIT + 4.2 },
  map: { x0: -11.8, x1: -2, z0: 22.6, z1: 31, y: PIT, top: PIT + 4.2 },
  hush: { x0: -11.4, x1: -3, z0: 31.2, z1: 39.6, y: PIT, top: PIT + 4.2 },
  test: { x0: -37.4, x1: -27.2, z0: 32.8, z1: 41, y: PIT, top: PIT + 3.6 },
  fifth: { x0: -27, x1: -20.8, z0: 33, z1: 40.8, y: PIT, top: PIT + 3 },
} as const satisfies Record<string, Area>;
export type AreaId = keyof typeof AREAS;
export const AREA_IDS = Object.keys(AREAS) as AreaId[];

/** Ways through the walls: where, which wall, half as wide, how high. The first and the last have doors. */
export interface Way { x: number; z: number; across: 'x' | 'z'; half: number; h: number; /** Its sill, where that is not `DOWN`. */ y?: number }
export const WAYS = {
  watch: { x: -12.3, z: 5.2, across: 'x', half: 0.5, h: 2.1 },
  hall: { x: -18.3, z: 5.9, across: 'x', half: 0.6, h: 2.2 },
  out: { x: -36.1, z: 4, across: 'x', half: 0.8, h: 2.25 },
  ward: { x: -21.5, z: 6.9, across: 'z', half: 0.6, h: 2.2 },
  gallery: { x: -24.6, z: 12.1, across: 'z', half: 0.6, h: 2.2 },
  archive: { x: -31.6, z: 12.1, across: 'z', half: 0.6, h: 2.2 },
  back: { x: -30, z: 6.9, across: 'z', half: 0.6, h: 2.2 },
  ring: { x: -29, z: 22.4, across: 'z', half: 0.8, h: 2.25, y: PIT },
  nave: { x: -33.1, z: 17.6, across: 'x', half: 0.8, h: 2.25, y: PIT },
  plant: { x: -45, z: 32.7, across: 'z', half: 0.8, h: 2.25, y: PIT },
  tank: { x: -51.1, z: 21, across: 'x', half: 0.8, h: 2.25, y: PIT },
  stacks: { x: -24.9, z: 27, across: 'x', half: 0.8, h: 2.25, y: PIT },
  map: { x: -11.9, z: 28.6, across: 'x', half: 0.8, h: 2.25, y: PIT },
  hush: { x: -7.2, z: 31.1, across: 'z', half: 0.8, h: 2.25, y: PIT },
  test: { x: -35.6, z: 32.7, across: 'z', half: 0.8, h: 2.25, y: PIT },
  // This one is glass, like those of the cells, and what opens in it is only a part of it. And this one is never opened.
  fifth: { x: -27.1, z: 36.9, across: 'x', half: 1.55, h: 2.7, y: PIT },
  lift: { x: -51.1, z: 30.5, across: 'x', half: 0.8, h: 2.25, y: PIT },
} as const satisfies Record<string, Way>;
/** The ceiling of the hall has come down between the second cell and the third, and whoever wants to go on has to go round. */
export const FALL = { x: -27.2, half: 0.95 } as const;
/** On the way out, past the last doors and before the stairs, from wall to wall: whoever steps here is not alone. */
export const LAST = { x0: -40.8, x1: -38.6, z0: 2.9, z1: 5.1 } as const;
/** What stands at the bottom of it all, and is broken. */
export const RING = { x: -29, z: 27, y: 1.4, r: 1.2 } as const;
/** What the room before the cells looks at them through. */
export const WINDOW = { x: -18.3, z: 3.2, half: 1.35, y0: 0.95, y1: 2.05 } as const;

/** Where the machine looks into the last cell, from its middle, and how high. */
export const PORT = { x: -0.95, y: 1.32, r: 0.13 } as const;

/** Tubes under the ceiling of the hall, their height above its floor; the first has gone out. */
export const TUBES: readonly { x: number; z: number; y: number }[] = [-20.9, -25.1, -29.3, -33.5].map((x) => ({ x, z: 4.2, y: 4.2 }));
/** The lamps of the stairs, on their walls, and of the room with the window. */
export const LAMPS: readonly { x: number; z: number; y: number }[] = [{ x: -9.2, z: 4.65, y: 0.95 }, { x: -10.7, z: 5.75, y: 0.1 }, { x: -14.3, z: 4.2, y: DOWN + 1.86 }, { x: -16.7, z: 3.2, y: DOWN + 1.86 }];

/** Those of what is behind: lamps with a shade, or on a wall, and tubes. Heights from the origin. */
export const DEEP_LAMPS: readonly { x: number; z: number; y: number; on: 'cord' | 'wall' }[] = [
  { x: -23.6, z: 9.2, y: DOWN + 1.95, on: 'cord' }, { x: -28.2, z: 9.6, y: DOWN + 1.86, on: 'cord' }, { x: -21, z: 16.5, y: DOWN + 0.4, on: 'wall' }, { x: -21, z: 21.2, y: PIT + 2.1, on: 'wall' }, { x: -33, z: 25, y: PIT + 2.2, on: 'wall' },
];
export const DEEP_TUBES: readonly { x: number; z: number }[] = [{ x: -30, z: 15.6 }, { x: -25.4, z: 19.6 }];

/** What stands in those: the needle over the middle of the great room, the engine, the table with the hills on it, the chair, the cards. */
export const FINDER = { x: -42, z: 23.6, y: PIT + 3.3, long: 2.7 } as const;
export const ENGINE = { x: -45, z: 38.2 } as const;
export const RELIEF = { x: -6.7, z: 26.2, w: 4.8, d: 3.2, y: 0.86 } as const;
export const SEAT = { x: -7.2, z: 35.6 } as const;
export const DEAL = { x: -31.6, z: 36.9, step: 0.3, y: 0.98 } as const;
/** The five switches on the board: four, and one with nothing on it. And where the wheel is that has to be turned first. */
export const BOARD = { x: -39.6, z: 38.2, y: 1.42, step: 0.34 } as const;
export const FUEL = { x: -50.4, z: 37.4, y: 1.15 } as const;
/** The three wheels of the tank, each only to be reached once the one before has been turned; how high the water stands with none, one, two and three of them; and where it can be gone into no further. */
const rests = TANK.flights.slice(0, 2).map((_, i) => { const n = 7 * (i + 1); return { x: TANK.ledge - n * TANK.one - i * TANK.rest - TANK.rest / 2, y: PIT - n * TANK.rise }; });
export const WHEELS: readonly { x: number; z: number; y: number; yaw: number }[] = [{ x: -52.4, z: 15, y: PIT + 1.15, yaw: 0 }, ...rests.map((r) => ({ x: r.x, z: 28.6, y: r.y + 1.15, yaw: Math.PI }))];
export const LEVELS: readonly number[] = [PIT - 0.1, rests[0]!.y - 0.1, rests[1]!.y - 0.1, BASIN - 0.2];
export const SHORES: readonly number[] = [TANK.ledge - 0.12, rests[0]!.x - TANK.rest / 2 - 0.12, rests[1]!.x - TANK.rest / 2 - 0.12];
/** The switch at the bottom of it. */
export const SLUICE = { x: -65.2, z: 17.2, y: BASIN + 1.3 } as const;
/** Lamps that were never put out, and tubes that need the engine. Heights from the origin, like the rest. */
export const FAR_LAMPS: readonly { x: number; z: number; y: number; yaw: number }[] = [
  { x: -33.2, z: 20.2, y: PIT + 2.3, yaw: -Math.PI / 2 }, { x: -43, z: 32.6, y: PIT + 2.5, yaw: Math.PI }, { x: -47, z: 32.6, y: PIT + 2.5, yaw: Math.PI }, { x: -41.6, z: 32.8, y: PIT + 2.2, yaw: 0 }, { x: -39.6, z: 36.4, y: PIT + 2.3, yaw: -Math.PI / 2 }, { x: -50.4, z: 39, y: PIT + 2.2, yaw: Math.PI / 2 },
  { x: -51.2, z: 23.6, y: PIT + 2.2, yaw: -Math.PI / 2 }, { x: -58, z: 28.6, y: PIT + 1.4, yaw: Math.PI }, { x: -65.2, z: 18.3, y: BASIN + 2.2, yaw: Math.PI / 2 }, { x: -18, z: 31, y: PIT + 3.4, yaw: Math.PI }, { x: -2, z: 24.4, y: PIT + 2.2, yaw: -Math.PI / 2 },
];
export const FAR_TUBES: readonly { x: number; z: number; y: number; power: number }[] = [
  ...[-46.6, -37.4].flatMap((x) => [18.4, 23.6, 28.8].map((z) => ({ x, z, y: PIT + 5.6, power: 13 }))), { x: -47.6, z: 35, y: PIT + 3.9, power: 8 }, { x: -42.4, z: 40.4, y: PIT + 3.9, power: 8 },
  { x: -56.6, z: 21.4, y: PIT + 3.6, power: 13 }, { x: -62, z: 21.4, y: PIT + 3.6, power: 13 }, { x: -21.6, z: 27, y: PIT + 3.7, power: 7 }, { x: -15.4, z: 27, y: PIT + 3.7, power: 7 }, { x: -18.6, z: 23.7, y: PIT + 3.7, power: 4 }, { x: -6.7, z: 26.2, y: PIT + 3.5, power: 9 }, { x: -31.6, z: 36.9, y: PIT + 3.2, power: 6 },
];
/** Small needles on the walls, which way each of them faces. They look for the same as the great one. The first few are upstairs. */
export const SEEKERS: readonly { x: number; z: number; y: number; yaw: number }[] = [
  { x: -18.2, z: 6.95, y: DOWN + 1.62, yaw: Math.PI / 2 }, { x: -19.9, z: 6.8, y: DOWN + 1.62, yaw: Math.PI }, { x: -36, z: 5.5, y: DOWN + 1.62, yaw: Math.PI / 2 }, { x: -29, z: 12.2, y: DOWN + 1.62, yaw: 0 },
  { x: -33.2, z: 24.4, y: PIT + 1.62, yaw: -Math.PI / 2 }, { x: -48.2, z: 32.6, y: PIT + 1.62, yaw: Math.PI }, { x: -51, z: 18.4, y: PIT + 1.62, yaw: Math.PI / 2 }, { x: -51.2, z: 25.4, y: PIT + 1.62, yaw: -Math.PI / 2 }, { x: -24.8, z: 25.2, y: PIT + 1.62, yaw: Math.PI / 2 }, { x: -11.8, z: 26.4, y: PIT + 1.62, yaw: Math.PI / 2 }, { x: -7.2, z: 22.6, y: PIT + 1.72, yaw: 0 }, { x: -37.4, z: 35.2, y: PIT + 1.62, yaw: Math.PI / 2 },
];
/** How many of those are upstairs. */
export const ABOVE = 4;

/** Height of the floor along the stairs. */
export const stairAt = (x: number): number => DOWN * clamp01((STAIRS.from - x) / (STAIRS.from - STAIRS.to));

const inside = (a: Area, x: number, z: number, more: number): boolean => x >= a.x0 - more && x <= a.x1 + more && z >= a.z0 - more && z <= a.z1 + more;
export const areaAt = (x: number, z: number, more = 0): AreaId | null => { for (const id of AREA_IDS) if (inside(AREAS[id], x, z, more)) return id; return null; };
const inWay = (w: Way, x: number, z: number): boolean => { const u = w.across === 'z' ? x - w.x : z - w.z, v = w.across === 'z' ? z - w.z : x - w.x; return Math.abs(u) < w.half && Math.abs(v) < 0.2; };
/** Which room a point is in is asked hundreds of times over: the plan, drawn once on squares of 10 cm. 0 is wall. */
const PLAN = { x0: -66, z0: -4, w: 660, h: 480, at: null as Uint8Array | null };
const drawn = (): Uint8Array => {
  const { x0, z0, w, h } = PLAN, out = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + (i + 0.5) / 10, z = z0 + (j + 0.5) / 10; if (seeThrough(x, z)) out[j * w + i] = 1; }
  return out;
};
const isCell = (id: AreaId | null): id is Suit => id !== null && (SUITS as readonly string[]).includes(id);
export const cellAt = (x: number, z: number, more = 0): Suit | null => { const id = areaAt(x, z, more); return isCell(id) ? id : null; };
/** The passage of the bend, the part of it that is here. */
const inBend = (x: number, z: number): boolean => ([LEGS.sill, LEGS.bend, lead] as const).some((l) => x > Math.min(l.from[0], l.to[0]) - l.w - 0.02 && x < Math.max(l.from[0], l.to[0]) + (l === lead ? 0.02 : l.w + 0.02) && z > Math.min(l.from[1], l.to[1]) - l.w - 0.02 && z < Math.max(l.from[1], l.to[1]) + l.w + 0.02);
const inFront = (x: number, z: number): boolean => z > CELL.z1 - 0.05 && z < AREAS.hall.z0 + 0.05 && SUITS.some((s) => Math.abs(x - CELLS[s].x) < CELL.front);

const seeThrough = (x: number, z: number): boolean => areaAt(x, z) !== null || Object.values(WAYS).some((w) => inWay(w, x, z)) || (Math.abs(x - WINDOW.x) < 0.15 && Math.abs(z - WINDOW.z) < WINDOW.half) || inFront(x, z) || inBend(x, z);
/** Nothing but air, or glass, between two points? */
export const inSight = (ax: number, az: number, bx: number, bz: number): boolean => {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12)), plan = (PLAN.at ??= drawn());
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    const u = Math.floor((x - PLAN.x0) * 10), v = Math.floor((z - PLAN.z0) * 10);
    if (u < 0 || v < 0 || u >= PLAN.w || v >= PLAN.h ? !seeThrough(x, z) : !plan[v * PLAN.w + u]) return false;
  }
  return true;
};

/** And along those into the hole. */
export const flightAt = (z: number): number => Math.max(PIT, DOWN - FLIGHT.rise * Math.max(0, Math.ceil((z - FLIGHT.from) / FLIGHT.one)));
/** In the tank: its ledge, the stairs along its wall with their two rests, and its floor. */
export const tankAt = (x: number, z: number): number => {
  if (x > TANK.ledge) return PIT;
  if (z < TANK.z) return BASIN;
  let far = TANK.ledge - x, y = PIT;
  for (const n of TANK.flights) { const long = n * TANK.one; if (far <= long) return y - TANK.rise * Math.ceil(far / TANK.one); far -= long; y -= n * TANK.rise; if (far <= TANK.rest) return y; far -= TANK.rest; }
  return BASIN;
};
const LOW: readonly AreaId[] = ['pit', 'ring', 'nave', 'plant', 'lift', 'stacks', 'map', 'hush', 'test', 'fifth'];
/** What there is under somebody's feet, from the origin. */
export const floorHeight = (x: number, z: number): number => { const id = areaAt(x, z) ?? areaAt(x, z, 0.3); return id === 'stairs' ? stairAt(x) : id === 'flight' ? flightAt(z) : id === 'tank' ? tankAt(x, z) : id !== null && LOW.includes(id) ? PIT : id === null && x > lead.to[0] ? 0 : DOWN; };
