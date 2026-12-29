import { CONFIG } from '../../config/gameConfig.ts';
import { smoothstep } from '../../core/math.ts';
import { AREAS, DOWN, LAB_Y } from '../lab/layout.ts';
import { PASS } from '../passage.ts';

/**
 * The plan of what is above the laboratory: two flights of stairs up into the open, and an old wood, of
 * oaks here, of pines there, of birches further on, with a few places in it that are like no other. Pure data and functions, shared by the game and the offline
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

/** The wood is the same again every `SPAN` metres. Nothing in it is in rows: `CELL` is only how it is looked up, and how fine the ground is. */
export const CELL = 4;
export const CELLS = 96;
export const SPAN = CELL * CELLS;

const mod = (v: number, m: number): number => ((v % m) + m) % m;
/** The nearest there is of a point that comes back every `SPAN` metres. */
export const nearest = (v: number, to: number): number => v + Math.round((to - v) / SPAN) * SPAN;
/** Chance, always the same for the same cell. */
export const dice = (i: number, j: number, k: number): number => { const s = Math.sin(mod(i, CELLS) * 127.1 + mod(j, CELLS) * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
export const cellX = (x: number): number => Math.floor((x - MOUTH.x) / CELL);
export const cellZ = (z: number): number => Math.floor((z - MOUTH.z) / CELL);

/** The places that are like no other. From the way out, with the room that each has round it. */
export const PLACES = {
  /** The oldest of the oaks, and it is hollow. */
  elder: { x: 38, z: 44, r: 11, yaw: -2.4 },
  pond: { x: -50, z: 32, r: 12, yaw: 0 },
  /** Stones round a stone. Its shadow tells where the light is. */
  dial: { x: 58, z: -36, r: 8.5, yaw: 0.4 },
  /** One that came down, roots and all. */
  fallen: { x: -20, z: 80, r: 11, yaw: 0.35 },
  swing: { x: -72, z: -46, r: 7.5, yaw: 0.9 },
  stumps: { x: 6, z: -64, r: 7, yaw: 0 },
  boulders: { x: 96, z: 16, r: 9, yaw: 1.1 },
  /** Somebody used to wait up there for something to come by. */
  hide: { x: 142, z: 62, r: 8, yaw: 2 },
  /** Things have been put in the ground here, side by side. */
  mounds: { x: 160, z: -84, r: 10.5, yaw: 0.3 },
  /** The front of a house, and nothing at all behind it. */
  front: { x: 84, z: -152, r: 11, yaw: -0.22 },
  /** Where there is no ground. Its middle is a corner of the squares the ground is made of. */
  hole: { x: -132, z: -80, r: 16, yaw: 0 },
  /** Something hot came down here, or got up. Everything lies away from the middle of it. */
  burnt: { x: -40, z: -108, r: 16, yaw: 0 },
  /** A bank, and a way through under it for people on foot. Not from here. */
  way: { x: 6, z: -111, r: 17, yaw: 0 },
} as const;
export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
export const placeX = (id: PlaceId): number => MOUTH.x + PLACES[id].x;
export const placeZ = (id: PlaceId): number => MOUTH.z + PLACES[id].z;
/** How far a point is from a place, the nearest there is of it. */
export const fromPlace = (id: PlaceId, x: number, z: number): number => Math.hypot(nearest(placeX(id), x) - x, nearest(placeZ(id), z) - z);

/** What is left of a road, out of the way under the bank and on towards where it burnt. */
export const TRACK = { from: -16.5, to: -6.9, half: 1.9 } as const;
export const onRoad = (x: number, z: number): boolean => { const u = x - nearest(placeX('way'), x), v = z - nearest(placeZ('way'), z) + PASS.off; return u > TRACK.from && u < TRACK.to && Math.abs(v) < TRACK.half; };

/** How much is left of what a point was before it burnt: 0 to 1. */
export const spared = (x: number, z: number): number => smoothstep(16, 42, fromPlace('burnt', x, z));

/**
 * Where something of somebody is still burning, one after another, from the way out: past the hollow oak,
 * the boulders to the stone in the middle, and from there, later, by the stumps, the swing and the hole to where it was torn from. From each of them the next can be seen.
 */
export const TRAIL: readonly (readonly [number, number])[] = [
  [5, 20], [31, 29], [51, 37], [75, 31], [79, 15], [83, -7], [66, -22],
  [PLACES.dial.x, PLACES.dial.z],
  [38, -42], [15, -58], [-2, -60], [-18, -56], [-45, -50], [-63, -40], [-83, -59], [-114, -65], [-111, -92], [-86, -84], [-59, -82], [-29, -92],
];
/** Which of them is the stone in the middle: it goes on burning until what the four took from it is back. */
export const HUB = 7;

/** Four of them came this way, and each put out one of its lights and hid it. Which place each chose, and which of the stones about the dial it was taken from. */
export type Suit = 'clubs' | 'spades' | 'diamonds' | 'hearts';
export const SUITS: readonly Suit[] = ['clubs', 'spades', 'diamonds', 'hearts'];
export const HIDDEN: Record<Suit, { place: PlaceId; stone: number }> = {
  clubs: { place: 'hide', stone: 2 }, spades: { place: 'mounds', stone: 0 }, diamonds: { place: 'pond', stone: 6 }, hearts: { place: 'front', stone: 10 },
};
/** The stones about the dial: how far out, and at what angle each. */
export const RING = 5.6;
export const ringAngle = (k: number): number => (k / 12) * Math.PI * 2;
/** How wide the hole is, and how far to each side of its middle the ground is left out. */
export const HOLE = { r: 7.3, half: 8, deep: 95 } as const;
export const inHole = (x: number, z: number, r: number = HOLE.r): boolean => fromPlace('hole', x, z) < r;
/** Whether the square of ground from here on is left out. */
export const noGround = (x: number, z: number): boolean => { const u = x + CELL / 2 - nearest(placeX('hole'), x + CELL / 2), v = z + CELL / 2 - nearest(placeZ('hole'), z + CELL / 2); return Math.abs(u) < HOLE.half && Math.abs(v) < HOLE.half; };

const A = (Math.PI * 2) / SPAN;
/** Slow, wide differences: -1 to 1 or so, the same again every `SPAN`. */
const slow = (x: number, z: number, k: number): number => {
  const u = (x - MOUTH.x) * A, v = (z - MOUTH.z) * A;
  return 0.5 * Math.sin(3 * u + 2 * v + k) + 0.4 * Math.sin(5 * v - 2 * u + k * 2.3) + 0.3 * Math.sin(6 * u + 4 * v + k * 4.1) + 0.2 * Math.sin(9 * u - 7 * v + k * 1.7);
};
/** What sort of wood it is at a point, each 0 to 1: oaks, birches, and otherwise pines; and how damp it is. */
export const woodAt = (x: number, z: number): { oak: number; birch: number; damp: number } => {
  const near = 1 - smoothstep(9, 24, fromPlace('pond', x, z)), birch = Math.max(smoothstep(0.35, 0.7, slow(x, z, 4.4)), near * 0.7);
  return { oak: smoothstep(-0.12, 0.35, slow(x, z, 1.2)) * (1 - birch), birch, damp: Math.min(1, Math.max(near, 0.45 + 0.5 * slow(x, z, 2.9))) };
};

/** Hills, before anything has been levelled. */
const hill = (x: number, z: number): number => {
  const u = (x - MOUTH.x) * A, v = (z - MOUTH.z) * A;
  return 1.6 * Math.sin(3 * u + 5 * v + 0.6) + 0.9 * Math.sin(8 * v - 5 * u + 2.1) + 0.42 * Math.sin(10 * u + 6 * v) + 0.2 * Math.sin(17 * v - 13 * u + 1) + 0.13 * Math.sin(20 * u + 15 * v + 2);
};
/** How far under its banks the water stands, and how far the ground goes down in the middle. */
export const WATER = { under: 0.35, deep: 1.1, r: 9.5 } as const;
let heights: Float32Array | null = null;
const level = (i: number, j: number): number => {
  if (!heights) {
    heights = new Float32Array(CELLS * CELLS);
    for (let b = 0; b < CELLS; b++) for (let a = 0; a < CELLS; a++) {
      const x = MOUTH.x + (a < CELLS / 2 ? a : a - CELLS) * CELL, z = MOUTH.z + (b < CELLS / 2 ? b : b - CELLS) * CELL;
      let y = hill(x, z);
      for (const id of PLACE_IDS) { const { r } = PLACES[id]; y += (hill(placeX(id), placeZ(id)) - y) * (1 - smoothstep(r - 1, r + 16, fromPlace(id, x, z))); }
      y -= WATER.deep * (1 - smoothstep(2, WATER.r + 2, fromPlace('pond', x, z)));
      heights[b * CELLS + a] = y * smoothstep(9, 30, Math.hypot(x - MOUTH.x, z - MOUTH.z + 2));
    }
  }
  return heights[mod(j, CELLS) * CELLS + mod(i, CELLS)]!;
};
/** Height of the ground, over `GROUND`: exactly that of the triangles it is drawn with. */
export const swell = (x: number, z: number): number => {
  const u = (x - MOUTH.x) / CELL, v = (z - MOUTH.z) / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h01 = level(i, j + 1), h10 = level(i + 1, j);
  if (a + b <= 1) { const h = level(i, j); return h + (h10 - h) * a + (h01 - h) * b; }
  const h = level(i + 1, j + 1);
  return h + (h01 - h) * (1 - a) + (h10 - h) * (1 - b);
};

export type Kind = 'pine' | 'oak' | 'birch' | 'fir' | 'dead' | 'hazel';
/** How many shapes there are of each, how thick each shape is at the height of a chest and what it stands clear of. In metres, for one of its natural size. */
export const KINDS: Record<Kind, { forms: readonly { r: number; room: number }[]; size: readonly [number, number] }> = {
  pine: { forms: [{ r: 0.26, room: 1.25 }, { r: 0.26, room: 1.25 }], size: [0.6, 1.75] },
  oak: { forms: [{ r: 0.95, room: 3.9 }, { r: 0.5, room: 2.4 }, { r: 0.6, room: 2.8 }], size: [0.72, 1.4] },
  birch: { forms: [{ r: 0.13, room: 0.9 }, { r: 0.13, room: 0.9 }], size: [0.6, 1.4] },
  fir: { forms: [{ r: 0.15, room: 1.1 }], size: [0.18, 1.7] },
  dead: { forms: [{ r: 0.3, room: 1.7 }, { r: 0.24, room: 1.5 }], size: [0.6, 1.4] },
  hazel: { forms: [{ r: 0.34, room: 1.7 }], size: [0.65, 1.3] },
};
export interface Tree {
  x: number; z: number; /** Thickness of the trunk, half of it. */ r: number; yaw: number; /** Against its natural height, and its natural width. */ tall: number; wide: number;
  kind: Kind; form: number; tone: number; /** Something hot has held on to it. */ burnt: boolean;
}
interface Seedling extends Tree { room: number; first: number }
/** What would grow in a cell, if nothing else were there. */
const seedling = (i: number, j: number): Seedling | null => {
  const x = MOUTH.x + (i + dice(i, j, 2)) * CELL, z = MOUTH.z + (j + dice(i, j, 3)) * CELL;
  if (dice(i, j, 1) < 0.04) return null;
  const dx = x - nearest(MOUTH.x, x), dz = z - nearest(MOUTH.z, z);
  // The stairs, and a few steps before them.
  if (Math.abs(dx) < 3 && dz > -7.5 && dz < 6.5) return null;
  const live = spared(x, z), whole = woodAt(x, z), oak = whole.oak * live, birch = whole.birch * live, p = dice(i, j, 7), pick = (list: readonly (readonly [Kind, number])[]): Kind => { let sum = 0; for (const [, w] of list) sum += w; let q = p * sum; for (const [k, w] of list) if ((q -= w) < 0) return k; return 'pine'; };
  const pine = Math.max(0, 1 - oak - birch), kind = pick([['oak', 0.5 * oak + 0.05 * pine + 0.05 * birch], ['birch', 0.62 * birch + 0.08 * oak + 0.07 * pine], ['pine', 0.6 * pine + 0.14 * oak + 0.1 * birch], ['fir', 0.17 * pine + 0.06 * oak + 0.07 * birch], ['dead', 0.07 * pine + 0.07 * oak + 0.06 * birch + 2.2 * (1 - live)], ['hazel', 0.18 * oak + 0.12 * birch + 0.03 * pine]]);
  const { forms, size } = KINDS[kind], q = dice(i, j, 4), form = Math.min(forms.length - 1, Math.floor(dice(i, j, 5) * forms.length)), f = forms[form]!;
  // Many are of a middling size, and a few are not.
  const big = size[0] + (size[1] - size[0]) * (kind === 'fir' ? q * q : 0.5 + 4 * (q - 0.5) ** 3), wide = big * (0.85 + 0.3 * dice(i, j, 6)) * (kind === 'pine' ? big ** 0.35 : 1);
  if (Math.abs(dx) < 3 + f.r * wide + (kind === 'oak' ? 2 : 0) && dz > -9 && dz < 8) return null;
  for (const id of PLACE_IDS) if (fromPlace(id, x, z) < PLACES[id].r + f.r * wide) return null;
  return { x, z, r: f.r * wide, yaw: dice(i, j, 8) * Math.PI * 2, tall: big * (0.92 + 0.16 * dice(i, j, 9)), wide, kind, form, tone: dice(i, j, 10), burnt: kind === 'pine' && f.r * wide > 0.2 && dice(i, j, 11) < 0.12 + 0.88 * (1 - live) && Math.hypot(dx, dz) > 30, room: f.room * Math.max(0.55, wide), first: (kind === 'oak' ? 1 : 0) + dice(i, j, 12) };
};
let grown: (Tree | null)[] | null = null;
/** The tree in a cell, once whatever was there first has kept others from coming too close. */
export const tree = (i: number, j: number): Tree | null => {
  if (!grown) {
    const all: (Seedling | null)[] = [], up: (Seedling | null)[] = new Array<null>(CELLS * CELLS).fill(null);
    for (let b = 0; b < CELLS; b++) for (let a = 0; a < CELLS; a++) all.push(seedling(a, b));
    const order = all.map((_, n) => n).filter((n) => all[n]).sort((a, b) => all[b]!.first - all[a]!.first);
    next: for (const n of order) {
      const t = all[n]!, a = n % CELLS, b = Math.floor(n / CELLS);
      for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) {
        const o = up[mod(b + v, CELLS) * CELLS + mod(a + u, CELLS)];
        if (o && Math.hypot(nearest(o.x, t.x) - t.x, nearest(o.z, t.z) - t.z) < o.room + t.room) continue next;
      }
      up[n] = t;
    }
    grown = up;
  }
  const t = grown[mod(j, CELLS) * CELLS + mod(i, CELLS)];
  if (!t) return null;
  const dx = (i - mod(i, CELLS)) * CELL, dz = (j - mod(j, CELLS)) * CELL;
  return dx || dz ? { ...t, x: t.x + dx, z: t.z + dz } : t;
};
/** Every tree within so many metres. */
export const treesNear = (x: number, z: number, reach: number): Tree[] => {
  const all: Tree[] = [];
  for (let i = cellX(x - reach); i <= cellX(x + reach); i++) for (let j = cellZ(z - reach); j <= cellZ(z + reach); j++) { const t = tree(i, j); if (t && Math.hypot(t.x - x, t.z - z) <= reach) all.push(t); }
  return all;
};

/** The nine mounds, the wheel that lets the water out, and the stone that lies near the edge: where, in the measure of their places. */
export const MOUNDS: readonly (readonly [number, number])[] = Array.from({ length: 9 }, (_, k) => [((k % 3) - 1) * 3.1 + 0.25 * Math.sin(k * 5), (Math.floor(k / 3) - 1) * 3.7 + 0.2 * Math.sin(k * 3)] as const);
export const WHEEL = [9.2, 0, -5.8] as const, EDGE = { x: 7.9, z: 5.5 } as const;
/** Where whoever goes by has to see what is lying there: nothing grows about it. x, z and how far. */
export const BARE: Partial<Record<PlaceId, readonly (readonly [number, number, number])[]>> = {
  hide: [[2.6, 2.3, 2.9], [-1.9, 0, 3]], mounds: MOUNDS.map(([x, z]) => [x, z, 1.75] as const), pond: [[WHEEL[0], WHEEL[2], 1.9]], hole: [[EDGE.x, EDGE.z, 1.7]],
};
export const isBare = (x: number, z: number): boolean => (Object.keys(BARE) as PlaceId[]).some((id) => {
  if (fromPlace(id, x, z) > PLACES[id].r + 3) return false;
  const u = x - nearest(placeX(id), x), v = z - nearest(placeZ(id), z), c = Math.cos(PLACES[id].yaw), s = Math.sin(PLACES[id].yaw);
  return BARE[id]!.some(([a, b, r]) => Math.hypot(u * c - v * s - a, u * s + v * c - b) < r);
});

/** What else is in the way of somebody walking, as if it were round: x, z and radius, in the measure of the place. */
export const SOLID: Record<PlaceId, readonly (readonly [number, number, number])[]> = {
  elder: [[0, 0, 2.7]], pond: [], dial: [[0, 0, 0.5]], fallen: [...[-8, -6.6, -5.2, -3.8, -2.4, -1, 0.4, 1.8, 3.2, 4.6, 6].map((x) => [x, 0, 1] as const), [7.6, 0, 1.9]],
  swing: [[0, 0, 0.75]], stumps: [], mounds: [], hole: [[0, 0, 8.4]], front: [-4.4, -3, -1.6, 1.6, 3, 4.4].map((x) => [x, 0, 0.75] as const), boulders: [[0, 0, 2.6], [3.6, 1.2, 1.7], [-2.6, 2.9, 1.5], [1.2, -3.4, 1.3]], hide: [[0, 0, 1]],
  burnt: [[7.2, -3.4, 0.3], [-5.6, 7.4, 0.34], [2.4, 9.6, 0.26], [-9.6, -2.2, 0.3], [3.6, -9.8, 0.36]],
  way: [-3.3, 1.7, 6.5].flatMap((x) => [-7.4, -2.4, 2.4, 7.4].map((z) => [x, z, 3] as const)),
};
export interface Post { x: number; z: number; r: number }
/** Those that are near a point, where they are. */
export const solidNear = (x: number, z: number, reach: number): Post[] => {
  const all: Post[] = [];
  for (const id of PLACE_IDS) {
    if (!SOLID[id].length || fromPlace(id, x, z) > reach + 14) continue;
    const px = nearest(placeX(id), x), pz = nearest(placeZ(id), z), c = Math.cos(PLACES[id].yaw), s = Math.sin(PLACES[id].yaw);
    for (const [a, b, r] of SOLID[id]) { const q = { x: px + a * c + b * s, z: pz - a * s + b * c, r }; if (Math.hypot(q.x - x, q.z - z) < reach + r) all.push(q); }
  }
  return all;
};

const within = (x: number, z: number, x0: number, x1: number, z0: number, z1: number): boolean => x > x0 && x < x1 && z > z0 && z < z1;
const F = CLIMB.first, L = CLIMB.landing, run = CLIMB.steps * CLIMB.going;
/** Is this in the stairs, by its place alone? */
export const inStairs = (x: number, z: number, more = 0): boolean => within(x, z, L.x1 - more, out.x0 + more, F.z0 - more, F.z1 + more) || within(x, z, L.x0 - more, L.x1 + more, L.z0 - more, CLIMB.top);
/** What there is under somebody's feet, from the origin. On the stairs, as if they were a slope. */
export const floorHeight = (x: number, z: number): number => {
  if (!inStairs(x, z)) return GROUND + swell(x, z) - (inHole(x, z) ? HOLE.deep : 0);
  if (x > L.x1) return DOWN + (LANDING - DOWN) * Math.min(1, Math.max(0, (F.x - x) / run));
  return LANDING + (GROUND - LANDING) * Math.min(1, Math.max(0, (z - L.z1) / run));
};

/** Nothing but air between two points? Trees count, and what lies about, and so does the ground if one of them is on the stairs. */
export const inSight = (ax: number, az: number, bx: number, bz: number): boolean => {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
  if (l < 0.01) return true;
  const ux = dx / l, uz = dz / l;
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  for (const t of [...treesNear(mx, mz, l / 2 + 2), ...solidNear(mx, mz, l / 2)]) {
    const along = (t.x - ax) * ux + (t.z - az) * uz;
    if (along > 0.3 && along < l - 0.3 && Math.abs((t.x - ax) * uz - (t.z - az) * ux) < t.r) return false;
  }
  return true;
};

/** Where a candle hangs by one of the lights on the way, and which way its stake leans over: out of the way of whoever comes and goes, and of every tree. */
export const lampAt = (k: number): readonly [number, number, number] => {
  const L = CONFIG.lamps, [cx, cz] = TRAIL[k]!, x = MOUTH.x + cx, z = MOUTH.z + cz, r = k === HUB ? L.about : L.beside, trees = treesNear(x, z, r + 3), ways = [TRAIL[k - 1] ?? [0, 0], TRAIL[k + 1]].filter((p) => p).map((p) => Math.atan2(p![1] - cz, p![0] - cx));
  let best = 0, most = -Infinity;
  for (let n = 0; n < 24; n++) {
    const a = (n / 24) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    const room = Math.min(1.4, ...trees.map((t) => Math.hypot(t.x - px, t.z - pz) - t.r)), off = Math.min(...ways.map((w) => 1 - Math.cos(a - w)));
    const good = room * 2 + Math.min(1, off);
    if (good > most) { most = good; best = a; }
  }
  return [x + Math.cos(best) * r, z + Math.sin(best) * r, Math.PI - best];
};

/** A trunk that one of the four marked on their way, for finding it again: which tree, how high, and which way the mark looks. */
export interface Blaze { suit: Suit; tree: Tree; y: number; yaw: number }
/** From the dial to where each went, on trunks that can be seen one from another. */
export const blazes = (suit: Suit): Blaze[] => {
  const to = HIDDEN[suit].place, ax = placeX('dial'), az = placeZ('dial'), dx = placeX(to) - ax, dz = placeZ(to) - az, long = Math.hypot(dx, dz), ux = dx / long, uz = dz / long, out: Blaze[] = [];
  let ex = ax + ux * 5, ez = az + uz * 5, at = 5;
  const end = long - PLACES[to].r;
  while (at < end - 3) {
    let best: Tree | null = null, most = -Infinity;
    for (const t of treesNear(ex + ux * 13, ez + uz * 13, 13)) {
      if (t.r < 0.2 || t.kind === 'fir' || t.kind === 'hazel' || (t.kind === 'oak' && t.form === 2)) continue;
      const u = (t.x - ax) * ux + (t.z - az) * uz, v = (t.x - ax) * uz - (t.z - az) * ux, d = Math.hypot(t.x - ex, t.z - ez);
      if (u < at + 6 || u > end + 2) continue;
      const k = 1 - (t.r + 0.35) / d;
      if (!inSight(ex, ez, ex + (t.x - ex) * k, ez + (t.z - ez) * k)) continue;
      const good = Math.min(u - at, 17) - 1.1 * Math.abs(v) + 5 * Math.min(0.5, t.r) - 0.6 * Math.max(0, d - 18);
      if (good > most) { most = good; best = t; }
    }
    if (!best) { at += 4; ex += ux * 4; ez += uz * 4; continue; }
    const back = Math.atan2(ex - best.x, ez - best.z), next = (best.x - ax) * ux + (best.z - az) * uz;
    out.push({ suit, tree: best, y: 1.6, yaw: back });
    // From beside it, which is where one looks for the next.
    const side = (best.x - ax) * uz - (best.z - az) * ux > 0 ? -1 : 1, off = best.r + 0.9;
    ex = best.x + uz * side * off; ez = best.z - ux * side * off; at = next;
  }
  return out;
};
