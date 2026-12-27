import { CORRIDOR_Y, END } from '../corridor/layout.ts';

/**
 * The plan of the school behind the last doors: a hall to come in by, a gallery all the way round a
 * yard, and three rooms off it. Pure data and functions, shared by the game, its shader and the
 * offline model tools. It goes on from the corridor, in the same space and on the same floor.
 */
export const SCHOOL_Y = CORRIDOR_Y;

export interface Area { x0: number; x1: number; z0: number; z1: number; h: number }
export const AREAS = {
  foyer: { x0: -50.5, x1: -39.5, z0: 37.4, z1: 45.4, h: 4.2 },
  south: { x0: -56, x1: -34, z0: 45.6, z1: 48.6, h: 3.2 },
  north: { x0: -56, x1: -34, z0: 63, z1: 66, h: 3.2 },
  west: { x0: -56, x1: -53, z0: 48.6, z1: 63, h: 3.2 },
  east: { x0: -37, x1: -34, z0: 48.6, z1: 63, h: 3.2 },
  /** Open to the sky. The meadow has come up in the middle of it. */
  yard: { x0: -52.8, x1: -37.2, z0: 48.8, z1: 62.8, h: 4 },
  class: { x0: -65.2, x1: -56.2, z0: 47.2, z1: 55.4, h: 3.2 },
  canteen: { x0: -53, x1: -37, z0: 66.2, z1: 75.4, h: 3.4 },
  hall: { x0: -33.8, x1: -18.8, z0: 48.4, z1: 63.2, h: 5.6 },
} as const satisfies Record<string, Area>;
export type GroundId = keyof typeof AREAS;
export const AREA_IDS = Object.keys(AREAS) as GroundId[];

/** How high the floor above is. */
export const UP = 4.6;
/** What is on it: over the gallery, on two of its sides, and over the class and the way in. */
export const ABOVE = {
  long: { x0: -56, x1: -34, z0: 45.6, z1: 48.6, h: 3.1 },
  side: { x0: -56, x1: -53, z0: 48.6, z1: 66, h: 3.1 },
  sewing: { x0: -65.2, x1: -56.2, z0: 47.2, z1: 55.4, h: 3.1 },
  store: { x0: -50.5, x1: -39.5, z0: 37.4, z1: 45.4, h: 3.1 },
} as const satisfies Record<string, Area>;
/** Two staircases, each up one side of a wall, round the end of it, and on up the other. */
export const LANES = {
  south_first: { x0: -36.1, x1: -34.4, z0: 38.6, z1: 45.4, h: UP + 3.1 }, south_last: { x0: -38, x1: -36.3, z0: 38.6, z1: 45.4, h: UP + 3.1 },
  west_first: { x0: -62.8, x1: -56.2, z0: 64.1, z1: 65.8, h: UP + 3.1 }, west_last: { x0: -62.8, x1: -56.2, z0: 62.2, z1: 63.9, h: UP + 3.1 },
} as const satisfies Record<string, Area>;
/** Where the steps begin and end along each, the turn being at the far end, and how many there are to a flight. */
export const STAIRS = { south: { along: 'z', foot: 44.4, turn: 40.6 }, west: { along: 'x', foot: -57.2, turn: -61 } } as const;
export const RISERS = 13;
export type AreaId = GroundId | keyof typeof ABOVE | keyof typeof LANES;
export const ABOVE_IDS = Object.keys(ABOVE) as (keyof typeof ABOVE)[];
export const LANE_IDS = Object.keys(LANES) as (keyof typeof LANES)[];

/** Ways through the walls, all of them without a door: where, which wall, half as wide, how high. */
export interface Way { x: number; z: number; across: 'x' | 'z'; half: number; h: number }
export const WAYS = {
  last: { x: END.x, z: 37.3, across: 'z', half: END.half, h: END.h },
  foyer: { x: -45, z: 45.5, across: 'z', half: 3.6, h: 2.9 },
  yard: { x: -45, z: 62.9, across: 'z', half: 0.95, h: 2.3 },
  class: { x: -56.1, z: 48.6, across: 'x', half: 0.5, h: 2.1 },
  canteen: { x: -45, z: 66.1, across: 'z', half: 0.98, h: 2.3 },
  hall: { x: -33.9, z: 55.8, across: 'x', half: 0.98, h: 2.3 },
} as const satisfies Record<string, Way>;

/** The same for what is above, and for the stairs: where they are come to from below, where they turn, and where they let out. */
export const WAYS_UP = {
  south_in: { x: -35.25, z: 45.5, across: 'z', half: 0.75, h: 2.3 },
  west_in: { x: -56.1, z: 64.95, across: 'x', half: 0.75, h: 2.3 },
  south_turn: { x: -36.2, z: 39.6, across: 'x', half: 1, h: 0 },
  west_turn: { x: -61.9, z: 64, across: 'z', half: 0.9, h: 0 },
  south_out: { x: -37.15, z: 45.5, across: 'z', half: 0.75, h: 2.3 },
  west_out: { x: -56.1, z: 63.05, across: 'x', half: 0.75, h: 2.3 },
  sewing: { x: -56.1, z: 52, across: 'x', half: 0.5, h: 2.1 },
  store: { x: -45, z: 45.5, across: 'z', half: 0.95, h: 2.3 },
} as const satisfies Record<string, Way>;

/** What looks down on the yard, from its floor up. */
export const OVER = { half: 0.85, y0: 0.5, y1: 2.3, x: [-51.28, -48.08, -44.89, -41.69, -38.49], z: [50.48, 53.99, 57.51, 61.03] } as const;
/** What looks onto the yard: along each side of it, by their middles. */
export const PANES = { half: 1.1, y0: 0.85, y1: 2.55, x: [-51.2, -48.1, -45, -41.9, -38.8], z: [50.6, 53.2, 55.8, 58.4, 61] } as const;
/** Real windows, onto the same meadow as ever. */
export const VIEWS = { half: 0.95, y0: 0.95, y1: 2.45, z: [48.7, 51.3, 53.9] } as const;
export const SLITS = { half: 0.8, y0: 3.3, y1: 4.9, x: [-31.4, -28.6, -25.8] } as const;
export const COLD = { half: 0.95, y0: 1.2, y1: 2.6, x: [-50.6, -47.8, -45, -42.2, -39.4] } as const;

/** The hill in the yard: as high as a child, and on top of it a house. */
export const HILL = { x: -46.4, z: 56.6, r: 5.6, top: 1.35, /** Of the size of the real one, and which way it looks: at whoever comes in. */ house: 0.075, turn: Math.PI - 0.12 } as const;
export const hill = (x: number, z: number): number => {
  const d = Math.hypot(x - HILL.x, (z - HILL.z) * 1.12) / HILL.r, k = Math.max(0, 1 - d * d);
  return HILL.top * k * k * (3 - 2 * k) + 0.05 * Math.sin(x * 1.9) * Math.sin(z * 1.6) * Math.min(1, k * 4 + 0.3);
};

/** The way everybody else came in, in the side of the first room. */
export const MAIN = { z: 41.4, half: 1.9, h: 2.75 } as const;
export const STAGE = { x: -22.6, y: 0.85 } as const;
/** Up to it, at one side: how far out each step comes, and how high it is. */
export const STEPS: readonly { x0: number; z: number; y: number }[] = [1, 2, 3, 4].map((i) => ({ x0: STAGE.x - 0.28 * (5 - i), z: 59, y: 0.17 * i }));
/** The chairs of the hall: rows towards the stage, with a way through the middle. */
export const SEATS: readonly { x: number; z: number }[] = [-31, -29.7, -28.4, -27.1, -25.8].flatMap((x) => [-3.6, -2.9, -2.2, -1.5, 1.5, 2.2, 2.9, 3.6].map((d) => ({ x, z: 55.8 + d })));
/** On the stage, one, facing all of them. */
export const ALONE = { x: -20.9, z: 55.8 } as const;

export const PUPILS: readonly { x: number; z: number }[] = [50.6, 51.9, 53.2, 54.5].flatMap((z) => [-63.4, -61.7, -60, -58.3].map((x) => ({ x, z })));
/** The one whose chair has been left down. */
export const SPARE = PUPILS[4]!;
export const TABLES: readonly { x: number; z: number }[] = [-50.4, -47, -43, -39.6].flatMap((x) => [69.2, 72.6].map((z) => ({ x, z })));

/** A place at one of the tables where something has been served. */
export const YOURS = { x: TABLES[3]!.x, z: TABLES[3]!.z + 0.23 } as const;

/** Along the gallery, by the hooks: whose coats these are cannot be said. There are fewer every time. */
export const COATS: readonly { x: number; z: number; yaw: number }[] = [
  ...[52.1, 58.7].flatMap((z) => [-0.9, 0, 0.9].map((d) => ({ x: -56, z: z + d, yaw: Math.PI / 2 }))),
  ...[-40.4, -50.2].flatMap((x) => [-0.9, 0, 0.9].map((d) => ({ x: x + d, z: 66, yaw: Math.PI }))),
];

export const TUBES: readonly { x: number; z: number; y: number; along: 'x' | 'z' }[] = [
  ...[-53.5, -48, -42, -36.5].flatMap((x) => [{ x, z: 47.1, y: 3.2, along: 'x' as const }, { x, z: 64.5, y: 3.2, along: 'x' as const }]),
  ...[52, 56, 60].flatMap((z) => [{ x: -54.5, z, y: 3.2, along: 'z' as const }, { x: -35.5, z, y: 3.2, along: 'z' as const }]),
];
export const LAMPS: readonly { x: number; z: number; y: number }[] = [...[-47.6, -42.4].flatMap((x) => [40, 43].map((z) => ({ x, z, y: 3.2 }))), ...[-50.4, -47, -43, -39.6].flatMap((x) => [69.2, 72.6].map((z) => ({ x, z, y: 2.5 })))];

const inside = (a: Area, x: number, z: number, more: number): boolean => x >= a.x0 - more && x <= a.x1 + more && z >= a.z0 - more && z <= a.z1 + more;
/** From this high on, over the floor below, one is on the one above. */
export const STOREY = 3.9;
/** `y`: how high, over the floor below. */
export const areaAt = (x: number, z: number, more = 0, y = 0): AreaId | null => {
  if (y > STOREY) { for (const id of ABOVE_IDS) if (inside(ABOVE[id], x, z, more)) return id; } else for (const id of AREA_IDS) if (inside(AREAS[id], x, z, more)) return id;
  for (const id of LANE_IDS) if (inside(LANES[id], x, z, more)) return id;
  // The yard has no ceiling, and the hall is as high as both.
  return y > STOREY ? (inside(AREAS.yard, x, z, more) ? 'yard' : inside(AREAS.hall, x, z, more) ? 'hall' : null) : null;
};
export const isUp = (id: AreaId | null): id is keyof typeof ABOVE => id !== null && id in ABOVE;
export const isLane = (id: AreaId | null): id is keyof typeof LANES => id !== null && id in LANES;
/** How high the steps are there. */
export const stepAt = (id: keyof typeof LANES, x: number, z: number): number => {
  const south = id.startsWith('south'), { foot, turn } = STAIRS[south ? 'south' : 'west'], k = Math.min(1, Math.max(0, ((south ? z : x) - foot) / (turn - foot)));
  return id.endsWith('first') ? (UP / 2) * k : UP - (UP / 2) * k;
};
/** The floor there, for somebody about so high. */
export const floorOf = (x: number, z: number, y = 0): number => { const id = areaAt(x, z, 0.25, y); return isLane(id) ? stepAt(id, x, z) : isUp(id) ? UP : 0; };
const inWay = (w: Way, x: number, z: number): boolean => { const u = w.across === 'z' ? x - w.x : z - w.z, v = w.across === 'z' ? z - w.z : x - w.x; return Math.abs(u) < w.half && Math.abs(v) < 0.2; };
const BELOW: readonly Way[] = [...Object.values(WAYS), WAYS_UP.south_in, WAYS_UP.west_in], HIGH: readonly Way[] = [WAYS_UP.south_out, WAYS_UP.west_out, WAYS_UP.sewing, WAYS_UP.store], TURNS: readonly Way[] = [WAYS_UP.south_turn, WAYS_UP.west_turn];
const glass = (x: number, z: number): boolean => {
  const { yard } = AREAS, nz = PANES.x.some((p) => Math.abs(x - p) < PANES.half), nx = PANES.z.some((p) => Math.abs(z - p) < PANES.half);
  return (nz && (Math.abs(z - yard.z0 + 0.1) < 0.15 || Math.abs(z - yard.z1 - 0.1) < 0.15)) || (nx && (Math.abs(x - yard.x0 + 0.1) < 0.15 || Math.abs(x - yard.x1 - 0.1) < 0.15));
};
/** The same from above, and it is open over what has only one floor. */
const glassUp = (x: number, z: number): boolean => { const { yard } = AREAS; return (Math.abs(z - yard.z0 + 0.1) < 0.15 && OVER.x.some((p) => Math.abs(x - p) < OVER.half)) || (Math.abs(x - yard.x0 + 0.1) < 0.15 && OVER.z.some((p) => Math.abs(z - p) < OVER.half)); };

/** The gallery is one room with four sides. */
export const placeOf = (id: AreaId): string => (id === 'south' || id === 'north' || id === 'west' || id === 'east' ? 'gallery' : id === 'long' || id === 'side' ? 'above' : isLane(id) ? 'stairs' : id);

/** Nothing but air, or glass, between two points? `ay` and `by`: how high they are, over the floor below; not `glazed`, for whoever wants to walk it. */
export const inSight = (ax: number, az: number, bx: number, bz: number, ay = 0, by = 0, glazed = true): boolean => {
  const n = Math.max(1, Math.ceil(Math.max(Math.hypot(bx - ax, bz - az) / 0.12, Math.abs(by - ay) / 0.3)));
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    const y = ay + ((by - ay) * i) / n, up = y > STOREY, id = areaAt(x, z, 0, y);
    // Between the floors there is something, but on the stairs, over the yard and in the hall.
    if (id ? y > 3.3 && y < UP && !isLane(id) && id !== 'yard' && id !== 'hall' : !(up ? HIGH : BELOW).some((w) => inWay(w, x, z)) && !TURNS.some((w) => inWay(w, x, z)) && !(glazed && (up ? glassUp(x, z) : glass(x, z)))) return false;
  }
  return true;
};

/** The middle of the gallery, so far round it. */
export const ring = (u: number): { x: number; z: number } => { const a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), k = 1 / Math.max(Math.abs(s) / 9.5, Math.abs(c) / 8.7); return { x: -45 + s * k, z: 55.8 + c * k }; };
/** How far round the gallery, 0 to 1, from its south side, or null away from it. */
export const round = (x: number, z: number): number | null => {
  const id = areaAt(x, z);
  if (!id || placeOf(id) !== 'gallery') return null;
  return ((Math.atan2(x + 45, z - 55.8) / (Math.PI * 2)) + 1) % 1;
};

/** The rooms off the gallery, which hide what is in them from nearly everywhere. */
export const ROOMS = ['class', 'canteen', 'hall'] as const;
export type RoomId = (typeof ROOMS)[number];
/** Can anything of what is in one of them be seen from here? Through its way in, or from within. */
export const into = (id: RoomId, x: number, z: number): boolean => {
  const from = areaAt(x, z);
  if (!from || from === id) return true;
  const w = WAYS[id], reach = w.half - 0.02, n = Math.ceil(reach / 0.09);
  for (let i = -n; i <= n; i++) { const d = (i / n) * reach; if (w.across === 'z' ? inSight(x, z, w.x + d, w.z) : inSight(x, z, w.x, w.z + d)) return true; }
  return false;
};
