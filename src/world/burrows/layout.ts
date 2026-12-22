import type { Surface } from '../Zone.ts';

/**
 * The plan of The Burrows. Pure data and functions, shared by the game, its shader and the offline
 * model tools. Metres, floor at y = 0, +X east and -Z north, as in the hills.
 */
export const DENS_Y = -200;

export interface Room { x: number; z: number; r: number; h: number; floor: Surface }

export const ROOMS = {
  parlour: { x: 0, z: 0, r: 5.4, h: 3.6, floor: 'wood' },
  kitchen: { x: 12.2, z: -1.5, r: 3.9, h: 3, floor: 'tile' },
  beds: { x: -12.6, z: -1, r: 4.5, h: 2.9, floor: 'carpet' },
  hub: { x: 0, z: -12, r: 2.3, h: 2.9, floor: 'wood' },
  sets: { x: -9.5, z: -14, r: 3.5, h: 2.8, floor: 'carpet' },
  shop: { x: 10.5, z: -14, r: 4.2, h: 3.2, floor: 'tile' },
  garden: { x: 0, z: -25, r: 7.4, h: 5.4, floor: 'carpet' },
  portraits: { x: 21, z: -20, r: 3.6, h: 3, floor: 'wood' },
  studio: { x: -19.5, z: -25.5, r: 7, h: 5.2, floor: 'tile' },
  bare: { x: 13.8, z: -32, r: 4, h: 3.2, floor: 'stone' },
  /** Behind the pantry door. There is no room for it, so it is kept somewhere else. */
  vast: { x: 5.2, z: 70, r: 9.5, h: 9, floor: 'wood' },
} as const satisfies Record<string, Room>;

export type DenId = keyof typeof ROOMS;
export const DEN_IDS = Object.keys(ROOMS) as DenId[];

export interface Way { path: readonly (readonly [number, number])[]; w: number; h: number }

/** Ways between rooms. Half width and height; every one has a bend or an arch at each end. */
export const WAYS = {
  kitchen: { path: [[4.6, -0.6], [9, -1]], w: 0.95, h: 2.25 },
  beds: { path: [[-4.6, -0.4], [-8.8, -0.8]], w: 0.95, h: 2.25 },
  hub: { path: [[0, -4.8], [0, -10.4]], w: 0.95, h: 2.25 },
  sets: { path: [[-1.6, -12.3], [-6.8, -13.4]], w: 0.9, h: 2.25 },
  shop: { path: [[1.6, -12.3], [7, -13.4]], w: 0.9, h: 2.25 },
  garden: { path: [[0, -13.6], [0, -18.6]], w: 1.05, h: 2.35 },
  larder: { path: [[11.8, -4.8], [11, -10.6]], w: 0.85, h: 2.2 },
  frames: { path: [[13.8, -15.8], [18.2, -18.4]], w: 0.9, h: 2.25 },
  works: { path: [[19.2, -22.8], [16.6, -29.4]], w: 0.9, h: 2.25 },
  lawn: { path: [[6, -28.4], [10.6, -30.8]], w: 0.95, h: 2.25 },
  cables: { path: [[-11.4, -17], [-15.2, -20.4]], w: 0.95, h: 2.3 },
  stage: { path: [[-6.9, -25.6], [-13, -25.6]], w: 1.05, h: 2.4 },
} as const satisfies Record<string, Way>;

/**
 * An S-bend that exists twice, here and somewhere else. From its middle neither end can be seen,
 * so whoever walks through it can be carried from one copy to the other and not notice.
 * Points are A (the far door), B, C, D (this end), in the space of The Burrows.
 */
export interface Bend { points: readonly [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]]; w: number; h: number }

export const BENDS = {
  /** To the tunnel in the hills: its frame there is the tunnel's own, 2.4 m out from the middle. */
  tunnel: { points: [[10.6, 13.5], [6.5, 13.5], [6.5, 8.5], [3.5, 8.5]], w: 0.95, h: 2.2 },
  /** To the lowest room of the first house. On hands and knees. */
  crawl: { points: [[-22.9, 1.45], [-20.7, 1.45], [-20.7, -1], [-18.5, -1]], w: 0.62, h: 1.24 },
  /** From the pantry in the kitchen to the vast room. */
  pantry: { points: [[16.4, -1.5], [18.6, -1.5], [18.6, 2.6], [16, 2.6]], w: 0.85, h: 2.15 },
} as const satisfies Record<string, Bend>;
export type BendId = keyof typeof BENDS;

/** Where the other copy of the pantry bend is, relative to the first. */
export const PANTRY_SHIFT = [0, 68] as const;

/** Joins of the bends to the rooms, dug like any other way. */
export const JOINS = {
  entry: { path: [[3.5, 8.5], [0, 8.5], [0, 4.6]], w: 0.95, h: 2.2 },
  low: { path: [[-18.5, -1], [-16.4, -1]], w: 0.62, h: 1.24 },
  tall: { path: [[16, 70.6], [13, 70.4]], w: 0.85, h: 2.15 },
} as const satisfies Record<string, Way>;

export const alongPath = (path: readonly (readonly [number, number])[], x: number, z: number): number => {
  let d = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1]!, [bx, bz] = path[i]!, dx = bx - ax, dz = bz - az;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return d;
};

export type DenPlace = DenId | 'way';

/** Which room a point is in: rooms first, then anything dug between them. */
export const denAt = (x: number, z: number): DenPlace | null => {
  for (const id of DEN_IDS) { const r = ROOMS[id]; if (Math.hypot(x - r.x, z - r.z) < r.r + 0.1) return id; }
  for (const w of [...Object.values(WAYS), ...Object.values(JOINS)]) if (alongPath(w.path, x, z) < w.w + 0.2) return 'way';
  for (const b of Object.values(BENDS)) if (alongPath(b.points, x, z) < b.w + 0.2) return 'way';
  const [sx, sz] = PANTRY_SHIFT;
  return alongPath(BENDS.pantry.points, x - sx, z - sz) < 1.05 ? 'way' : null;
};

/** Places one can walk between in a straight line, clear of the furniture. For whoever else lives here. */
export const NODES = {
  parlour: [1.5, 2.9], parlourE: [3.9, -0.5], parlourW: [-3.8, -0.3], parlourN: [0, -4], south: [0, 6],
  kitchen: [9.9, -1.1], kitchenN: [11.7, -4.1], beds: [-9.6, -0.9], bedsC: [-12.4, -0.6],
  hub: [0, -11.2], hubW: [-1.3, -12.2], hubE: [1.3, -12.2], hubN: [0, -13.4],
  sets: [-7.2, -13.5], setsS: [-10.6, -16.2], shop: [7.6, -13.5], shopN: [11, -10.9], shopE: [13.4, -15.5],
  garden: [0, -19], gardenC: [1.2, -23.5], gardenW: [-6, -25.6], gardenE: [5.2, -28],
  portraits: [18.6, -18.7], portraitsS: [19.5, -22.2], bare: [16.4, -29.9], bareW: [11, -30.9],
  studioE: [-13.6, -25.6], studioS: [-15.8, -20.9], studio: [-17, -25.6],
} as const satisfies Record<string, readonly [number, number]>;
export type NodeId = keyof typeof NODES;

const LINKS: readonly (readonly [NodeId, NodeId])[] = [
  ['parlour', 'parlourE'], ['parlour', 'parlourW'], ['parlour', 'south'], ['parlourE', 'parlourN'], ['parlourW', 'parlourN'],
  ['parlourE', 'kitchen'], ['kitchen', 'kitchenN'], ['kitchenN', 'shopN'], ['parlourW', 'beds'], ['beds', 'bedsC'], ['parlourN', 'hub'],
  ['hub', 'hubW'], ['hub', 'hubE'], ['hubW', 'hubN'], ['hubE', 'hubN'], ['hubW', 'sets'], ['hubE', 'shop'], ['sets', 'setsS'], ['shop', 'shopN'], ['shop', 'shopE'],
  ['hubN', 'garden'], ['garden', 'gardenC'], ['gardenC', 'gardenW'], ['gardenC', 'gardenE'], ['shopE', 'portraits'], ['portraits', 'portraitsS'],
  ['portraitsS', 'bare'], ['bare', 'bareW'], ['bareW', 'gardenE'], ['gardenW', 'studioE'], ['studioE', 'studio'], ['studioS', 'studioE'], ['setsS', 'studioS'],
];

export const neighbours = (id: NodeId): NodeId[] => LINKS.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));

export const nearestNode = (x: number, z: number): NodeId => {
  let best: NodeId = 'parlour', d = Infinity;
  for (const id of Object.keys(NODES) as NodeId[]) { const [nx, nz] = NODES[id], e = Math.hypot(nx - x, nz - z); if (e < d) { d = e; best = id; } }
  return best;
};

/** Shortest way on foot, both ends included. */
export const route = (from: NodeId, to: NodeId): NodeId[] => {
  const cost = new Map<NodeId, number>([[from, 0]]), back = new Map<NodeId, NodeId>(), open = new Set<NodeId>([from]);
  while (open.size) {
    const at = [...open].reduce((a, b) => (cost.get(a)! <= cost.get(b)! ? a : b));
    if (at === to) break;
    open.delete(at);
    for (const n of neighbours(at)) {
      const c = cost.get(at)! + Math.hypot(NODES[n][0] - NODES[at][0], NODES[n][1] - NODES[at][1]);
      if (c < (cost.get(n) ?? Infinity)) { cost.set(n, c); back.set(n, at); open.add(n); }
    }
  }
  const out = [to];
  while (out[0] !== from) { const b = back.get(out[0]!); if (!b) return [from]; out.unshift(b); }
  return out;
};

const clearWay = (ax: number, az: number, bx: number, bz: number): boolean => {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3);
  for (let i = 1; i < n; i++) if (denAt(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n) === null) return false;
  return true;
};
/** Could one point be seen from the other, walls considered and furniture not? */
export const inSight = (ax: number, az: number, bx: number, bz: number): boolean => clearWay(ax, az, bx, bz);
