import { GATE } from '../../src/world/corridor/layout.ts';
import { CLIMB, HOUSE, ROOMS, STAIRS, WAY_ON, WINDOWS, climbHeight, rampHeight, type HouseRoom } from '../../src/world/hills/houseSite.ts';
import { around } from './burrow.ts';
import { crafted } from './crafted.ts';
import { thin, type GlbNode } from './glb.ts';
import { letter } from './landmarks.ts';
import { emptyMesh, filterTriangles, merge, meshSdf, type Bounds, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import { bloom, silhouette } from './places.ts';
import { box, union, type Sdf } from './sdf.ts';

const { floor: F, ceiling: TOP, cellar: LOW, cellarTop, upper: UP, upperTop, x: X, back: BACK, front: FRONT, ridge, slope, doorZ, doorHalf, doorHeight } = HOUSE;
const DEEP = Math.hypot(1, slope);

/** A box from one corner to the other. */
const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.006): Sdf =>
  box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, r);
const inRoom = (id: HouseRoom, y0: number, y1: number): Sdf => { const [x0, x1, z0, z1] = ROOMS[id]; return span(x0, x1, y0, y1, z0, z1); };

// ---------------------------------------------------------------- walls

const DOOR = WAY_ON;
/** How far the side of the stairs stands over them. */
const STRINGER = 0.12;
const ROOF_OUT = 0.45;

/** The hole a window makes, and what lies in it, turned to its wall. `d` is towards the outside. */
const inWall = (w: (typeof WINDOWS)[number], make: (along: number) => Sdf): { sdf: Sdf; bounds: Bounds } => {
  const s = make(0), out = w.side === 'front' ? FRONT : w.side === 'back' ? -BACK : X, y = (w.y0 + w.y1) / 2;
  const at: Sdf = w.side === 'front' ? (x, yy, z) => s(x - w.at, yy, z - out) : w.side === 'back' ? (x, yy, z) => s(-(x - w.at), yy, -z - out)
    : w.side === 'east' ? (x, yy, z) => s(-(z - w.at), yy, x - out) : (x, yy, z) => s(z - w.at, yy, -x - out);
  const n = w.half + 0.4, [cx, cz] = w.side === 'front' ? [w.at, FRONT] : w.side === 'back' ? [w.at, BACK] : w.side === 'east' ? [X, w.at] : [-X, w.at], flat = w.side === 'front' || w.side === 'back';
  return { sdf: at, bounds: around(cx, y, cz, flat ? n : 0.5, (w.y1 - w.y0) / 2 + 0.3, flat ? 0.5 : n) };
};

const below = union(
  inRoom('cellar', LOW, cellarTop),
  // From the foot of the stairs.
  span(4.32, 5.15, LOW, LOW + 2.02, -4.2, -3.4),
  // To the blue door, which hangs in the middle of the wall.
  span(DOOR.x - 0.4, DOOR.x + 0.1, LOW, LOW + GATE.h + 0.02, DOOR.z - GATE.half - 0.02, DOOR.z + GATE.half + 0.02),
);
/** Nothing goes under the floor. */
const cellarRooms: Sdf = (x, y, z) => Math.max(below(x, y, z), LOW - y);
/** What one climbs on is over what one goes down by: a slab between the two, thick enough to hold. */
const TOP_STEP = CLIMB.to + (CLIMB.from - CLIMB.to) / CLIMB.steps / 2 - 0.02;
const slab = (x: number): number => (x < TOP_STEP ? UP : Math.max(F, climbHeight(x) - 0.17));
/** Where the floor of the hall ends and the stairs to the cellar begin. */
const BRINK = 0.97;
const well: Sdf = (x, y, z) => Math.max(inRoom('stairs', LOW - 0.02, TOP)(x, y, z), (x < BRINK ? F : Math.max(LOW, rampHeight(x) - 0.3)) - y, y - Math.max(F - 0.25, climbHeight(x) - 0.36));
const climb: Sdf = (x, y, z) => Math.max(inRoom('climb', F, upperTop)(x, y, z), slab(x) - y);
/** Beside it the wall is no higher than the treads, and at its foot there is none. */
const beside: Sdf = (x, y, z) => Math.max(span(0.92, 5.15, F, TOP, -4, -3.6)(x, y, z), (x > CLIMB.from ? F : climbHeight(x) + STRINGER) - y);
const cavity = union(
  inRoom('living', F, TOP), inRoom('kitchen', F, TOP), inRoom('hall', F, TOP), inRoom('study', F, TOP), inRoom('foot', F, TOP), well, cellarRooms,
  inRoom('landing', UP, upperTop), inRoom('bedroom', UP, upperTop), inRoom('bathroom', UP, upperTop), inRoom('long', UP, upperTop), climb, beside,
  span(1.1, 1.5, F, F + 2.18, 0.67, 2.53), span(-0.45, 0.55, F, F + 2.08, -0.6, -0.2),
  span(-0.9, -0.5, F, F + 2.05, -1.6, -0.7), span(0.6, 1, F, F + 2.08, -2.1, -0.67), span(0.6, 1, F, F + 2.05, -4.9, -4),
  span(-0.45, 0.55, UP, UP + 2.08, -0.6, -0.2), span(-0.9, -0.5, UP, UP + 2.05, -1.6, -0.7), span(0.6, 1, UP, UP + 2.05, -1.53, -0.67), span(0.6, 1, UP, UP + 2.3, -4.95, -3.9),
  span(-doorHalf - 0.05, doorHalf + 0.05, F, F + doorHeight + 0.05, 3.8, 4.4),
);
const holes = union(...WINDOWS.map((w) => inWall(w, () => span(-w.half, w.half, w.y0, w.y1, -0.6, 0.3)).sdf));
const body: Sdf = (x, y, z) => Math.max(Math.abs(x) - X, z - FRONT, BACK - z, -0.4 - y, (y - ridge + slope * Math.abs(x)) / DEEP);

const shell = (): Mesh => {
  const solid: Sdf = (x, y, z) => Math.max(-cavity(x, y, z), -holes(x, y, z), Math.min(body(x, y, z), Math.max(Math.min(cellarRooms(x, y, z), well(x, y, z)) - 0.3, y + 0.1)));
  const m = meshSdf(solid, [-5.65, LOW - 0.35, -5.45, 5.95, ridge + 0.2, 4.45], 0.1, { color: '#ffffff', pattern: 1 });
  return filterTriangles(m, (x, y, z) => {
    // The way on is another model, from the middle of its door.
    if (x < DOOR.x - DOOR.deep && y < cellarTop) return false;
    return y > -0.2 || cavity(x, y, z) < 0.06;
  });
};

const roof = (): Mesh => {
  const under: Sdf = (x, y) => (y - ridge + slope * Math.abs(x)) / DEEP;
  const slab: Sdf = (x, y, z) => Math.max(-under(x, y, z) - 0.02, under(x, y, z) - 0.15, Math.abs(x) - X - ROOF_OUT, z - FRONT - ROOF_OUT, BACK - ROOF_OUT - z);
  return meshSdf(slab, [-6, HOUSE.eaves - 0.6, -5.8, 6, ridge + 0.42, 4.8], 0.1, { color: '#9c4636', pattern: 13 });
};

/** Treads down to the cellar, drawn only: what is walked on is a slope through the middle of them. Those that go up are in tools/blender/study.py. */
const stairs = (): Mesh => {
  const { from, to, steps } = STAIRS, run = (to - from) / steps, rise = (F - LOW) / steps, [, , z0, z1] = ROOMS.stairs;
  const treads = Array.from({ length: steps - 1 }, (_, i) => {
    const x = 1 + i * run, y = F - (i + 1) * rise;
    return union(span(x - 0.03, x + run + 0.02, y - 0.045, y, z0 - 0.02, z1 + 0.02, 0.012), span(x + run - 0.03, x + run, y - rise, y - 0.03, z0 - 0.02, z1 + 0.02));
  });
  return meshSdf(union(...treads), [0.9, LOW - 0.1, z0 - 0.05, to + 0.4, F + 0.05, z1 + 0.05], 0.045, { color: C.wood, pattern: 8 });
};

const quad = (...p: [number, number, number][]): Mesh => {
  const m = emptyMesh();
  for (const v of p) { m.position.push(...v); m.normal.push(0, 1, 0); m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 0); }
  m.index.push(0, 1, 2, 0, 2, 3);
  return m;
};
const ramp = (): Mesh => { const { from, to } = STAIRS, [, , z0, z1] = ROOMS.stairs; const on = Math.max(0, BRINK - from); return quad([from + on, F, z0], [from + on, F, z1], [to + 0.1 + on, LOW, z1], [to + 0.1 + on, LOW, z0]); };
/** It reaches the floor above where the slab starts: there is no edge to stumble on. */
const rampUp = (): Mesh => { const { from, to } = CLIMB, on = TOP_STEP - to, [, , z0, z1] = ROOMS.climb; return quad([from + on, F, z0], [from + on, F, z1], [to + on, UP, z1], [to + on, UP, z0]); };
/** Nobody climbs out of a window. */
const panes = (): Mesh => merge(...WINDOWS.map((w) => {
  const a = w.at - w.half - 0.05, b = w.at + w.half + 0.05, { y0, y1 } = w;
  if (w.side === 'front' || w.side === 'back') { const z = w.side === 'front' ? FRONT - 0.12 : BACK + 0.12; return quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]); }
  const x = w.side === 'east' ? X - 0.12 : -X + 0.12;
  return quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
}));

// ---------------------------------------------------------------- what is in it

/** Where things stand, those by the bed upstairs. They are modelled in tools/blender/house.py, which has the same places. */
const TV = { x: -3.3, z: 0.12 }, SOFA = { x: -3.3, z: 2.85 }, LAMP = { x: -4.72, z: 3.5 }, CLOCK = { x: -1.45, z: -0.06 };
const TABLE = { x: 2.95, z: 2.55 }, tableTop = F + 0.74, FRIDGE = { x: 1.95, z: 0.08 };
const NIGHT = { x: -3.55, z: -4.62 };

const SMALL = { x: 0.8, hinge: -4.85 };

const screen = (): Mesh => {
  const m = emptyMesh(), n = 14;
  m.uv = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / n;
      m.position.push(TV.x + (u - 0.5) * 0.76, F + 0.86 + (v - 0.5) * 0.58, TV.z + 0.205 - 0.0175 * ((u * 2 - 1) ** 2 + (v * 2 - 1) ** 2));
      m.normal.push(0, 0, 1); m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 0); m.uv.push(u, v);
      if (i < n && j < n) { const a = j * (n + 1) + i; m.index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); }
    }
  return m;
};

export const HOUSE_LAMPS: { p: [number, number, number]; power: number; r: number }[] = [
  { p: [LAMP.x, F + 1.3, LAMP.z], power: 1.5, r: 0.14 },
  { p: [TABLE.x, F + 1.62, TABLE.z], power: 1.5, r: 0.1 },
  { p: [NIGHT.x - 0.08, UP + 0.88, NIGHT.z - 0.04], power: 0.9, r: 0.1 },
  { p: [0.05, TOP - 0.22, -2.4], power: 1.2, r: 0.14 },
  { p: [2.7, TOP - 0.22, -2.1], power: 1.3, r: 0.14 },
  { p: [-3, TOP - 0.22, -2.7], power: 1.2, r: 0.14 },
  { p: [4.75, F - 0.25 - 0.22, -4.42], power: 0.6, r: 0.14 },
  { p: [2.6, 0.89, -4.42], power: 0.9, r: 0.05 },
  { p: [0.05, upperTop - 0.22, -2.4], power: 1.1, r: 0.14 },
  { p: [2.7, upperTop - 0.22, -2.1], power: 1.3, r: 0.14 },
  { p: [-2.6, upperTop - 0.22, 1.8], power: 1, r: 0.14 },
  { p: [2.6, upperTop - 0.22, 1.8], power: 1, r: 0.14 },
  { p: [2.7, LOW + 1.78, -1.3], power: 1.3, r: 0.05 },
];
export const HOUSE_TV = { p: [TV.x, F + 0.86, TV.z + 0.5] as [number, number, number], power: 1.6, r: 0.25 };

/** How far a surface may move, in metres, when points nobody would miss are left out. */
const FAIR = 0.0009;

export interface HouseParts { nodes: GlbNode[]; statics: number; colliders: GlbNode[]; anchors: Record<string, [number, number, number]> }

export const buildHouse = (): HouseParts => {
  const made = crafted('house.bin.gz'), walls = shell();
  const nodes: GlbNode[] = [
    { name: 'shell', mesh: walls, error: 0.004 }, { name: 'roof', mesh: roof(), error: 0.004 }, { name: 'fittings', mesh: made('fittings'), error: FAIR },
    { name: 'furniture', mesh: merge(thin({ name: 'furniture', mesh: made('furniture'), error: FAIR }).mesh, made('near')) },
    { name: 'upstairs', mesh: made('upstairs'), error: FAIR }, { name: 'steps', mesh: stairs(), error: 0.002 },
    { name: 'front_door', mesh: made('front_door'), pivot: [-doorHalf, F, doorZ] },
    { name: 'bedroom_door', mesh: made('bedroom_door'), pivot: [-0.7, UP, -1.55] },
    { name: 'small_door', mesh: made('small_door'), pivot: [SMALL.x, F, SMALL.hinge] },
    { name: 'second_place', mesh: made('second_place') },
    { name: 'tv_screen', mesh: screen() },
  ];
  const solid = (name: string, mesh: Mesh, error: number): GlbNode => ({ name: `collider_${name}`, mesh, error, positionOnly: true });
  return {
    nodes, statics: 6,
    colliders: [solid('shell', walls, 0.02), solid('fittings', made('solid_fittings'), 0), solid('furniture', made('solid_furniture'), 0), solid('ramp', merge(ramp(), rampUp()), 0), solid('panes', panes(), 0)],
    anchors: { tv: [TV.x, F + 0.86, TV.z + 0.2], clock: [CLOCK.x + 0.15, F + 1.04, CLOCK.z], fridge: [FRIDGE.x, F + 0.7, FRIDGE.z], table: [TABLE.x, tableTop, TABLE.z], sofa: [SOFA.x, F + 0.46, SOFA.z - 0.05], note: [NIGHT.x + 0.08, UP + 0.485, NIGHT.z + 0.06] },
  };
};
/** Small things that go with it: what lies in the grass, and what finds its way from here to other places. */
export const buildMeadow = (): GlbNode[] => [letter(), silhouette(), { name: 'chair', mesh: crafted('house.bin.gz')('small_chair'), error: 0.001 }, bloom()];
