import { ALONE, AREAS, COATS, COLD, HILL, LAMPS, MAIN, PANES, PUPILS, SEATS, SLITS, SPARE, STAGE, STEPS, TABLES, TUBES, VIEWS, WAYS, YOURS, hill, type Area } from '../../src/world/school/layout.ts';
import type { BakeLight } from './bake.ts';
import { coat, paneSheet } from './corridor.ts';
import type { GlbNode } from './glb.ts';
import { Lot, set } from './kit.ts';
import { emptyMesh, linear, merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, roll, sheetY, shift, wallFace, type Hole } from './solid.ts';

/** Behind the last doors: a school round a yard, and in the yard a hill. */

const PAINT: Look = { color: '#ffffff', pattern: 1 }, PARQUET: Look = { color: '#ffffff', pattern: 2 }, TILED: Look = { color: '#ffffff', pattern: 4 }, RENDER: Look = { color: '#b3a583', pattern: 5 };
const wood: Look = { color: '#bb8450', pattern: 16, gloss: 0.35 }, front: Look = { color: '#a8743f', pattern: 19, gloss: 0.35 }, tread: Look = { color: '#b07c48', pattern: 20, gloss: 0.35 }, dark: Look = { color: '#6b4a2e', pattern: 20, gloss: 0.4 }, frost: Look = { color: '#f2f5f2', dayGlow: 1, pattern: 12 };

/** How far a surface may be moved to save triangles, in metres. */
const FAIR = 0.001;

export const LIGHTS: BakeLight[] = [];
const shine = (x: number, y: number, z: number, r: number, power: number, channel: number): void => { LIGHTS.push({ p: [x, y, z], r, power, channel, down: false }); };

// ---------------------------------------------------------------- walls

type Side = 'x0' | 'x1' | 'z0' | 'z1';
/** The inside of a room: floor, ceiling, and the four walls with what goes through them. A wall left out is `null`. */
const room = (a: Area, floor: Look, walls: Look, holes: Partial<Record<Side, Hole[] | null>>, step: number, ceiling = true): Mesh[] => {
  const out = [sheetY(a.x0, a.x1, a.z0, a.z1, 0, 1, floor, step)];
  if (ceiling) out.push(sheetY(a.x0, a.x1, a.z0, a.z1, a.h, -1, PAINT, step));
  const face = (side: Side, axis: 'x' | 'z', c: number, dir: 1 | -1, lo: number, hi: number): void => { const h = holes[side]; if (h !== null) out.push(wallFace(axis, c, dir, lo, hi, 0, a.h, walls, h ?? [], step)); };
  face('z0', 'x', a.z0, 1, a.x0, a.x1); face('z1', 'x', a.z1, -1, a.x0, a.x1); face('x0', 'z', a.x0, 1, a.z0, a.z1); face('x1', 'z', a.x1, -1, a.z0, a.z1);
  return out;
};
const gap = (at: number, half: number, y1: number, y0 = 0): Hole => ({ a0: at - half, a1: at + half, y0, y1 });
const shells = (step: number): Record<'foyer' | 'gallery' | 'yard' | 'class' | 'canteen' | 'hall', Mesh> => {
  const { foyer, south, north, west, east, yard, canteen, hall } = AREAS, W = WAYS, panes = (at: readonly number[]): Hole[] => at.map((v) => gap(v, PANES.half, PANES.y1, PANES.y0));
  const across = panes(PANES.x), along = panes(PANES.z), door = [...panes(PANES.x.filter((x) => x !== W.yard.x)), gap(W.yard.x, W.yard.half, W.yard.h)], g = PAINT;
  return {
    foyer: merge(...room(foyer, g, g, { z0: [gap(W.last.x, W.last.half + 0.1, W.last.h + 0.62)], z1: [gap(W.foyer.x, W.foyer.half, W.foyer.h)], x0: [gap(MAIN.z, MAIN.half, MAIN.h)] }, step)),
    gallery: merge(
      ...room(south, g, g, { z0: [gap(W.foyer.x, W.foyer.half, W.foyer.h)], z1: null, x0: null, x1: null }, step), ...room(north, g, g, { z0: null, z1: [gap(W.canteen.x, W.canteen.half, W.canteen.h)], x0: null, x1: null }, step),
      ...room(west, g, g, { z0: null, z1: null, x0: null, x1: along }, step), ...room(east, g, g, { z0: null, z1: null, x1: null, x0: along }, step),
      wallFace('x', south.z1, -1, west.x1, east.x0, 0, south.h, g, across, step), wallFace('x', north.z0, 1, west.x1, east.x0, 0, north.h, g, door, step),
      wallFace('z', west.x0, 1, south.z0, north.z1, 0, south.h, g, [gap(W.class.z, W.class.half, W.class.h)], step), wallFace('z', east.x1, -1, south.z0, north.z1, 0, south.h, g, [gap(W.hall.z, W.hall.half, W.hall.h)], step)),
    yard: merge(...room(yard, RENDER, RENDER, { z0: across, z1: door, x0: along, x1: along }, step, false).slice(1)),
    class: merge(...room(AREAS.class, g, g, { x1: [gap(W.class.z, W.class.half, W.class.h)], x0: VIEWS.z.map((z) => gap(z, VIEWS.half, VIEWS.y1, VIEWS.y0)) }, step)),
    canteen: merge(...room(canteen, TILED, TILED, { z0: [gap(W.canteen.x, W.canteen.half, W.canteen.h)], z1: COLD.x.map((x) => gap(x, COLD.half, COLD.y1, COLD.y0)) }, step)),
    hall: merge(...room(hall, PARQUET, g, { x0: [gap(W.hall.z, W.hall.half, W.hall.h)], z0: SLITS.x.map((x) => gap(x, SLITS.half, SLITS.y1, SLITS.y0)), z1: SLITS.x.map((x) => gap(x, SLITS.half, SLITS.y1, SLITS.y0)) }, step)),
  };
};
/** The meadow, in a yard, from wall to wall. */
const ground = (step: number): Mesh => {
  const { x0, x1, z0, z1 } = AREAS.yard, m = emptyMesh(), nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), col = linear('#4f8f2a'), e = 0.05;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, dx = (hill(x + e, z) - hill(x - e, z)) / (2 * e), dz = (hill(x, z + e) - hill(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz);
    m.position.push(x, hill(x, z), z); m.normal.push(-dx / l, 1 / l, -dz / l); m.color.push(...col); m.misc.push(0, 0, 14 / 255, 0);
    if (i < nx && j < nz) { const a = j * (nx + 1) + i; m.index.push(a, a + nx + 1, a + nx + 2, a, a + nx + 2, a + 1); }
  }
  return m;
};
const random = (n: number): number => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5453) % 1;
/** Blades, each one a triangle, that take their light from the ground they stand on. */
const blades = (count: number, seed: number, where: (a: number, b: number) => { x: number; z: number; y: number; tall: number } | null): Mesh => {
  const m = emptyMesh();
  for (let i = 0; i < count; i++) {
    const p = where(random(i * 3 + seed), random(i * 3 + 1 + seed)), r = random(i * 3 + 2 + seed);
    if (!p) continue;
    const a = r * 40, h = p.tall * (0.6 + 0.8 * random(i + seed * 5)), w = 0.012 + 0.008 * r, lean = 0.4 * h * (r - 0.3), c = Math.cos(a), s = Math.sin(a), col = linear(r < 0.3 ? '#2f6418' : r < 0.75 ? '#437d23' : '#5f8f30');
    const base = m.position.length / 3;
    m.position.push(p.x - c * w, p.y - 0.01, p.z - s * w, p.x + c * w, p.y - 0.01, p.z + s * w, p.x + s * lean, p.y + h, p.z - c * lean);
    for (let k = 0; k < 3; k++) { m.normal.push(0, 1, 0); m.color.push(...col.map((v) => v * (k === 2 ? 1.25 : 0.7))); m.misc.push(0, 0, 0, 0); }
    m.index.push(base, base + 1, base + 2, base, base + 2, base + 1);
  }
  return m;
};

// ---------------------------------------------------------------- what is only found here

/** Pieces of a thing that hang together, sorted by where each of them is. */
const sorted = <K extends string>(m: Mesh, which: (lo: readonly number[], hi: readonly number[]) => K): Record<K, Mesh> => {
  const n = m.position.length / 3, up = Array.from({ length: n }, (_, i) => i), at = new Map<string, number>(), top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => m.position[i * 3 + c]!.toFixed(5)).join(), had = at.get(k); if (had === undefined) at.set(k, i); else up[top(i)] = top(had); }
  m.index.forEach((v, i) => { up[top(v)] = top(m.index[i - (i % 3)]!); });
  const reach = new Map<number, { lo: number[]; hi: number[] }>();
  for (let i = 0; i < n; i++) { const r = top(i), b = reach.get(r) ?? { lo: [9, 9, 9], hi: [-9, -9, -9] }; for (let c = 0; c < 3; c++) { b.lo[c] = Math.min(b.lo[c]!, m.position[i * 3 + c]!); b.hi[c] = Math.max(b.hi[c]!, m.position[i * 3 + c]!); } reach.set(r, b); }
  const out = {} as Record<K, Mesh>, to = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const b = reach.get(top(i))!, o = (out[which(b.lo, b.hi)] ??= emptyMesh());
    to.set(i, o.position.length / 3);
    for (let c = 0; c < 3; c++) { o.position.push(m.position[i * 3 + c]!); o.normal.push(m.normal[i * 3 + c]!); o.color.push(m.color[i * 3 + c]!); }
    for (let c = 0; c < 4; c++) o.misc.push(m.misc[i * 4 + c]!);
  }
  for (let i = 0; i < m.index.length; i += 3) { const b = reach.get(top(m.index[i]!))!; out[which(b.lo, b.hi)].index.push(to.get(m.index[i]!)!, to.get(m.index[i + 1]!)!, to.get(m.index[i + 2]!)!); }
  return out;
};
const glazing = (...at: (readonly [number, number])[]): Mesh[] => at.map(([a, b]) => brick(a, b, 1.01, 2.08, -0.004, 0.004, frost, 0, 0.3));
/** The way everybody else came in: what stays, the two leaves in the middle of it, and the chain round their handles. */
const mainDoors = (): Record<'frame' | 'left' | 'right' | 'chain', Mesh> => {
  const p = sorted(T.made('main_doors'), (lo, hi) => (hi[0]! - lo[0]! < 0.07 && hi[1]! - lo[1]! < 0.07 && lo[2]! > 0.04 && Math.abs(lo[0]!) < 0.2 ? 'chain' : lo[0]! < -0.94 || hi[0]! > 0.94 || (lo[0]! < -0.2 && hi[0]! > 0.2) ? 'frame' : lo[0]! + hi[0]! <= 0.001 ? 'left' : 'right'));
  return {
    frame: merge(p.frame, ...glazing([-1.76, -1.07], [1.07, 1.76]), ...([[-1.84, -0.9], [-0.91, 0.91], [0.9, 1.84]] as const).map(([a, b]) => brick(a, b, 2.24, MAIN.h - 0.07, -0.004, 0.004, frost, 0, 0.3))),
    left: merge(p.left, ...glazing([-0.835, -0.075])), right: merge(p.right, ...glazing([0.075, 0.835])), chain: p.chain,
  };
};
/** Bricks up to the top of a way through, and what was nailed over them. */
const closed = (half: number, h: number): Mesh => merge(
  sheetWall(half, h),
  ...Array.from({ length: 6 }, (_, i) => roll(brick(-half - 0.16, half + 0.16, -0.085, 0.085, 0, 0.026, { color: i % 2 ? '#7d6a55' : '#8d7b66', pattern: 16, gloss: 0.05 }, 0.004, 0.3), Math.sin(i * 4.7) * 0.07)).map((m, i) => shift(m, 0.03 * Math.sin(i * 9), 0.3 + i * 0.37, 0.02 + 0.027 * (i % 2)))
);
const sheetWall = (half: number, h: number): Mesh => wallFace('x', -0.02, 1, -half - 0.12, half + 0.12, 0, h, { color: '#7a4a38', pattern: 28 }, [], 0.3);

/** Cloth from a rail, down to the boards. */
const curtain = (wide: number, tall: number, color: string): Mesh => {
  const m = emptyMesh(), n = Math.ceil(wide * 26), col = linear(color);
  for (let j = 0; j <= 8; j++) for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * wide, f = u * 21, y = (j / 8) * tall, w = 0.05 * (1.1 - 0.5 * (j / 8)); m.position.push(u, y, w * Math.sin(f) + 0.012 * Math.sin(f * 0.37 + y)); const g = -Math.cos(f) * w * 21, l = Math.hypot(g, 1); m.normal.push(g / l, 0, 1 / l); m.color.push(...col); m.misc.push(0, 0, 0, 0.1); if (i < n && j < 8) { const a = j * (n + 1) + i; m.index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } }
  return m;
};
// ---------------------------------------------------------------- where it all goes

export interface SchoolParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildSchool = (): SchoolParts => {
  const A = AREAS, seen = shells(0.4), lots = { foyer: new Lot(), gallery: new Lot(), yard: new Lot(), class: new Lot(), canteen: new Lot(), hall: new Lot() }, { foyer, gallery, yard, class: lesson, canteen, hall } = lots;
  const S = 0, N = Math.PI, E = Math.PI / 2, W = -E; // The way a thing faces: from the south wall (low z) into the room, and so on.
  /** What lines a way through a wall between two rooms, `at` its middle. */
  const lined = (lot: Lot, w: { x: number; z: number; across: 'x' | 'z' }, which: 'yard' | 'way' | 'class' | 'foyer' | 'last'): void => { lot.add(T.made(`lining_${which}`), w.x, w.z, w.across === 'z' ? 0 : E, 0, 'exact'); };

  // --- where they came in
  const F = A.foyer;
  lined(foyer, WAYS.foyer, 'foyer'); lined(foyer, { ...WAYS.last, z: 37.36 }, 'last');
  const doors = mainDoors(), way = (m: Mesh): Mesh => set(m, F.x0 - 0.1, MAIN.z, E);
  foyer.add(doors.frame, F.x0 - 0.1, MAIN.z, E, 0, false).add(T.made('mat'), F.x0 + 1.1, MAIN.z, E, 0, false);
  for (const d of [-1, 1]) foyer.solid.push(way(brick(Math.min(d * 0.91, d * 1.95), Math.max(d * 0.91, d * 1.95), 0, MAIN.h, -0.06, 0.06, frost, 0, 9)));
  foyer.solid.push(way(brick(-1.9, 1.9, 2.16, MAIN.h, -0.06, 0.06, frost, 0, 9)));
  for (const dz of [-1, 0, 1]) { shine(F.x0 + 0.25, 1.5, MAIN.z + dz * 1.1, 0.4, 3.4, 2); shine(F.x0 + 1.3, 1.1, MAIN.z + dz * 1.1, 0.4, 2, 2); }
  foyer.add(T.made('cabinet'), F.x1, 41.4, W).add(T.bench, F.x1 - 0.24, 44, W).add(T.plant, F.x0 + 0.5, 38, 0).add(T.plant, F.x1 - 0.5, 38, 1.3).add(T.board, -48.4, F.z0, S, 1.6).add(T.clock, -45, F.z1, N, 3.45, false).add(T.speaker, -47.4, F.z0, S, 3.2, false).add(T.frame('big'), -42, F.z0, S, 1.75).add(T.extinguisher, -49.6, F.z1 - 0.1, N).add(T.sideTable, F.x0 + 0.02, 44.2, E).add(T.telephone, F.x0 + 0.17, 44.1, E, 0.745);
  for (const { x, z, y } of LAMPS.slice(0, 4)) { foyer.add(T.made('globe'), x, z, 0, y, false); shine(x, y, z, 0.17, 5, 0); }

  // --- the gallery
  lined(gallery, WAYS.yard, 'yard'); lined(gallery, WAYS.canteen, 'way'); lined(gallery, WAYS.hall, 'way'); lined(gallery, WAYS.class, 'class');
  for (const { x, z, y, along } of TUBES) { gallery.add(T.tubeLamp, x, z, along === 'x' ? 0 : E, y, false); shine(x, y - 0.24, z, 0.3, 1.7, 1); }
  // The frames of what looks onto the yard, one through each hole, and what little there is of the glass.
  const light = (x: number, z: number, yaw: number, inX: number, inZ: number): void => { gallery.add(T.windowFrame('yard'), x, z, yaw, 0, false); for (const d of [-0.5, 0.5]) shine(x + inX * 0.12 + (inX ? 0 : d), 1.7, z + inZ * 0.12 + (inZ ? 0 : d), 0.35, 1.9, 2); };
  for (const x of PANES.x) { light(x, A.south.z1, N, 0, -1); if (x !== WAYS.yard.x) light(x, A.north.z0, S, 0, 1); }
  for (const z of PANES.z) { light(A.west.x1, z, W, -1, 0); light(A.east.x0, z, E, 1, 0); }
  gallery.add(T.made('leaf_yard_l'), WAYS.yard.x - WAYS.yard.half + 0.03, A.yard.z1 - 0.55, W).add(T.made('leaf_yard_r'), WAYS.yard.x + WAYS.yard.half - 0.03, A.yard.z1 - 0.55, E);
  const w0 = A.west.x0, e1 = A.east.x1, n1 = A.north.z1, s0 = A.south.z0;
  // Pegs with coats on them, and under them the benches.
  for (const z of [52.1, 58.7]) gallery.add(T.hooks, w0, z, E).add(T.bench, w0 + 0.24, z, E);
  for (const x of [-40.4, -50.2]) gallery.add(T.hooks, x, n1, N).add(T.bench, x, n1 - 0.24, N);
  gallery.add(T.classDoor, w0, 55.4, E).add(T.classDoor, w0, 62, E).add(T.classDoor, e1, 50.6, W).add(T.classDoor, e1, 61, W).add(T.classDoor, -36.8, n1, N).add(T.classDoor, -53.6, n1, N);
  gallery.add(T.lockers(), -51.6, s0 + 0.21, S).add(T.lockers(3), -38.2, s0 + 0.21, S).add(T.drawings, e1, 47.4, W, 1.5).add(T.drawings, w0, 60.6, E, 1.5).add(T.board, e1, 58.6, W, 1.55).add(T.fountain, e1, 53, W).add(T.bin, e1 - 0.22, 54.2, 0).add(T.extinguisher, w0 + 0.1, 56.4, E).add(T.extinguisher, e1 - 0.1, 57.2, W).add(T.speaker, -35, s0, S, 2.7, false).add(T.speaker, -55, n1, N, 2.7, false).add(T.clock, -47, n1, N, 2.6, false).add(T.clock, e1, 63.8, W, 2.4, false);
  for (const x of [-51.2, -41.9]) gallery.add(T.radiator, x, A.north.z0 + 0.11, S); for (const z of [53.2, 58.4]) gallery.add(T.radiator, A.west.x1 - 0.11, z, W).add(T.radiator, A.east.x0 + 0.11, z, E);
  gallery.add(T.satchel('red'), w0 + 0.24, 52.7, E, 0.445).add(T.satchel('blue'), -40.9, n1 - 0.24, N, 0.445).add(T.shoes('blue'), w0 + 0.24, 58.2, W + 0.1, 0, false).add(T.shoes('red'), w0 + 0.26, 59.1, W, 0, false).add(T.shoes('grey'), -50.6, n1 - 0.24, 0.1, 0, false);

  // --- the yard
  yard.add(shift(T.made('little_house'), 0, hill(HILL.x, HILL.z) - 0.01, 0), HILL.x, HILL.z, HILL.turn, 0, true);
  const { yard: Y } = A;
  yard.add(merge(...[[Y.x0 - 0.2, Y.x1 + 0.2, Y.z0 - 0.2, Y.z0 + 0.04], [Y.x0 - 0.2, Y.x1 + 0.2, Y.z1 - 0.04, Y.z1 + 0.2], [Y.x0 - 0.2, Y.x0 + 0.04, Y.z0, Y.z1], [Y.x1 - 0.04, Y.x1 + 0.2, Y.z0, Y.z1]].map(([a, b, c, d]) => brick(a!, b!, Y.h, Y.h + 0.09, c!, d!, { color: '#9c9684' }, 0.01, 0.5))), 0, 0, 0, 0, false);
  // What was in the yard before: the hill has come up under it.
  yard.add(roll(T.made('goal'), -0.13), -39.4, 51.6, N + 0.5, hill(-39.4, 51.6) - 0.06);
  yard.add(roll(T.bench, 0.1), -50.9, 52.2, E + 0.2, hill(-50.9, 52.2) - 0.05);

  // --- the class: everybody has gone home, and put up their chair, but one
  const K = A.class;
  PUPILS.forEach((p, i) => { lesson.add(T.desk, p.x, p.z, N + Math.sin(i * 5.3) * 0.02); if (p !== SPARE) lesson.add(roll(T.chair, Math.PI), p.x + Math.sin(i * 3.7) * 0.03, p.z + 0.12, N + Math.sin(i * 2.1) * 0.08, 0.76 + 0.45, true); });
  lesson.add(T.chair, SPARE.x, SPARE.z + 0.5, N).add(T.paper(-0.1), SPARE.x + 0.03, SPARE.z + 0.02, N, 0, false);
  lesson.add(T.blackboard, -60.8, K.z0, S).add(T.teacherDesk, -62.4, K.z0 + 1.2, S).add(T.register, -62.4, K.z0 + 1.15, -0.1, 0, false).add(roll(T.chair, 0), -62.4, K.z0 + 0.62, S).add(T.speaker, -60.8, K.z0, S, 2.7, false).add(T.clock, -58, K.z0, S, 2.55, false).add(T.shelves(4), -58.2, K.z1, N).add(T.shelves(5), -59.45, K.z1, N).add(T.drawings, -62.6, K.z1, N, 1.55).add(T.bin, -56.7, K.z0 + 0.4);
  lesson.add(T.made('leaf_room_r'), K.x1 - 0.1, WAYS.class.z + WAYS.class.half * 2 + 0.1, W - 0.06);
  VIEWS.z.forEach((z, i) => { lesson.add(T.windowFrame('class'), K.x0, z, E).add(paneSheet(VIEWS.half, VIEWS.y0, VIEWS.y1), K.x0 - 0.27, z, E, 0, false); if (i === 1) lesson.add(T.radiator, K.x0 + 0.11, z, E); for (const d of [-0.45, 0.45]) shine(K.x0 + 0.08, 1.75, z + d, 0.4, 5.5, 2); });
  for (const [x, z] of [[-62.4, 50.2], [-59, 50.2], [-62.4, 53.4], [-59, 53.4]] as const) { lesson.add(T.tubeLamp, x, z, 0, K.h, false); shine(x, K.h - 0.24, z, 0.3, 2.2, 1); }

  // --- the canteen: the table is laid
  const D = A.canteen;
  for (const [i, { x, z }] of TABLES.entries()) {
    canteen.add(T.made('table'), x, z, 0); const lamp = LAMPS[4 + i]!; canteen.add(T.made('pendant_green'), lamp.x, lamp.z, 0, lamp.y, false); shine(lamp.x, lamp.y - 0.03, lamp.z, 0.07, 3.2, 0);
    for (const s of [-1, 1]) for (const dx of [-0.75, 0, 0.75]) canteen.add(T.made('place'), x + dx, z + s * 0.23, s > 0 ? 0 : N, 0.736, false);
  }
  canteen.add(T.made('soup'), YOURS.x, YOURS.z, 0, 0.738, false).add(T.made('counter'), D.x1 - 0.45, 70.9, W).add(T.clock, D.x1, 70.9, W, 2.7, false).add(T.bin, D.x0 + 0.3, 66.6).add(T.radiator, D.x0 + 0.11, 70.9, E).add(T.fountain, D.x0, 73.6, E).add(T.board, -48.6, D.z0, S, 1.9).add(T.speaker, -42, D.z0, S, 2.8, false);
  for (const x of COLD.x) { canteen.add(T.windowFrame('canteen'), x, D.z1, N, 0, false).add(brick(-COLD.half - 0.05, COLD.half + 0.05, COLD.y0 - 0.05, COLD.y1 + 0.05, -0.004, 0.004, frost, 0, 0.3), x, D.z1 + 0.22, N, 0, false); shine(x, 1.9, D.z1 - 0.1, 0.4, 3.2, 2); }

  // --- the hall: they have all sat down to look
  const H = A.hall, deep = H.x1 - STAGE.x;
  hall.add(brick(STAGE.x, H.x1, 0, STAGE.y, H.z0, H.z1, wood, 0.012, 0.4));
  STEPS.forEach((s) => hall.add(brick(s.x0, STAGE.x, 0, s.y, s.z - 0.6, s.z + 0.6, wood, 0.008, 0.3)));
  // Boards along its front, and an edge to every step. Nobody walks into them: they are as thick as a finger.
  const n = 40, one = (H.z1 - H.z0) / n;
  hall.add(merge(...Array.from({ length: n }, (_, i) => brick(STAGE.x - 0.014, STAGE.x, 0.1, STAGE.y - 0.03, H.z0 + i * one + 0.002, H.z0 + (i + 1) * one - 0.002, front, 0.004)), brick(STAGE.x - 0.02, STAGE.x, 0, 0.1, H.z0, H.z1, dark, 0.004, 0.4), brick(STAGE.x - 0.026, STAGE.x + 0.05, STAGE.y - 0.03, STAGE.y + 0.004, H.z0, H.z1, dark, 0.008, 0.4)), 0, 0, 0, 0, false);
  STEPS.forEach((s) => hall.add(merge(brick(s.x0 - 0.018, s.x0 + 0.04, s.y - 0.028, s.y + 0.003, s.z - 0.61, s.z + 0.61, dark, 0.008, 0.3), brick(s.x0 + 0.04, STAGE.x, s.y - 0.02, s.y + 0.002, s.z - 0.6, s.z + 0.6, tread, 0, 0.3)), 0, 0, 0, 0, false));
  const RED = '#6d1f1c';
  hall.add(curtain(3.4, H.h - STAGE.y - 0.1, RED), STAGE.x + 0.5, H.z0 + 1.7, W, STAGE.y, 'exact').add(curtain(3.4, H.h - STAGE.y - 0.1, RED), STAGE.x + 0.5, H.z1 - 1.7, W, STAGE.y, 'exact').add(curtain(H.z1 - H.z0, 0.9, RED), STAGE.x + 0.4, (H.z0 + H.z1) / 2, W, H.h - 0.9, false).add(curtain(H.z1 - H.z0 - 0.2, H.h - STAGE.y - 0.1, '#41201d'), H.x1 - 0.3, (H.z0 + H.z1) / 2, W, STAGE.y, false);
  hall.add(T.made('piano'), STAGE.x + deep * 0.62, H.z0 + 3.2, 0.9 + W, STAGE.y).add(T.chair, ALONE.x, ALONE.z, W, STAGE.y);
  for (const x of SLITS.x) for (const [z, yaw, off] of [[H.z0, S, -0.22], [H.z1, N, 0.22]] as const) { hall.add(T.windowFrame('hall'), x, z, yaw, 0, false).add(brick(-SLITS.half - 0.05, SLITS.half + 0.05, SLITS.y0 - 0.05, SLITS.y1 + 0.05, -0.004, 0.004, frost, 0, 0.3), x, z + off, yaw, 0, false); shine(x, 4.1, z - Math.sign(off) * 0.12, 0.4, 7, 2); }
  for (const x of [-32.6, -31.6, -30.6]) hall.add(T.made('bars'), x, H.z0, S).add(T.made('bars'), x, H.z1, N);
  hall.add(T.clock, H.x0, 53, E, 3.2, false).add(T.speaker, H.x0, 58.6, E, 3.2, false);
  // One lamp, over the one chair.
  hall.add(T.made('stage_lamp'), ALONE.x, ALONE.z, 0, 4.2, false);
  shine(ALONE.x, 4.1, ALONE.z, 0.1, 9, 0);

  const seats = (turned: boolean): Lot => { const l = new Lot(); SEATS.forEach((s, i) => l.add(T.chair, s.x + Math.sin(i * 2.7) * 0.02, s.z, (turned ? W : E) + Math.sin(i * 1.9) * 0.04)); return l; };
  const facing = seats(false), away = seats(true);

  // Grass, thicker towards the hill, and against the walls where nobody has ever cut it.
  const inYard = (a: number, b: number): { x: number; z: number; y: number; tall: number } | null => { const x = Y.x0 + 0.04 + a * (Y.x1 - Y.x0 - 0.08), z = Y.z0 + 0.04 + b * (Y.z1 - Y.z0 - 0.08); if (Math.hypot(x - HILL.x, z - HILL.z) < 0.5) return null; const rim = Math.min(x - Y.x0, Y.x1 - x, z - Y.z0, Y.z1 - z); return { x, z, y: hill(x, z), tall: rim < 0.35 ? 0.2 : 0.09 }; };
  const grass = blades(15000, 1, inYard);
  // And where it has got to since: in by the door, and along the foot of the walls.
  const crept = blades(2600, 77, (a, b) => { const edge = b < 0.5; const x = edge ? A.south.x0 + a * 22 : WAYS.yard.x + (a - 0.5) * 3.4, z = edge ? (a * 97) % 1 < 0.5 ? n1 - 0.02 - (b * 0.2) ** 1.3 : A.north.z0 + 0.02 + (b * 0.2) ** 1.3 : 62.7 + (b - 0.5) * 4.4 * (1 - Math.abs(a - 0.5) * 1.6); return z > A.north.z0 - 0.05 || Math.abs(x - WAYS.yard.x) < WAYS.yard.half ? { x, z, y: 0, tall: edge ? 0.1 : 0.08 } : null; });
  const flower = T.made('flower');
  const flowers = merge(...Array.from({ length: 46 }, (_, i) => { const a = random(i + 400) * 6.3, r = 0.7 + 4.6 * random(i + 500), x = HILL.x + Math.cos(a) * r, z = HILL.z + Math.sin(a) * r; return x < Y.x0 + 0.2 || x > Y.x1 - 0.2 || z > Y.z1 - 0.2 || z < Y.z0 + 0.2 ? emptyMesh() : set(flower, x, z, a * 3, hill(x, z) - 0.02, 0.8 + 0.5 * random(i)); }));

  // What there is once nobody has been here for years: the old way in walled up, and what was dropped.
  const strewn = new Lot(), sheetOf = (m: Mesh): Mesh => { const low = Math.min(...m.position.filter((_, i) => i % 3 === 1)); return shift(m, 0, 0.004 - low, 0); }, leaf = sheetOf(T.paper(0)), over = (a: number): Mesh => { const m = roll(T.chair, a), low = Math.min(...m.position.filter((_, i) => i % 3 === 1)); return shift(m, 0, -low, 0); };
  strewn.add(closed(WAYS.last.half + 0.1, WAYS.last.h + 0.62), WAYS.last.x, WAYS.last.z + 0.14, S, 0, true);
  for (const [i, [x, z]] of ([[-47.6, 40.4], [-46.2, 42.1], [-44.8, 39.2], [-43.4, 43.6], [-45.9, 44.7], [-46.6, 46.3], [-49, 47.4], [-52.4, 46.6], [-54.9, 49.5], [-54.1, 52.6], [-55.1, 56.9], [-53.9, 60.4], [-41.2, 47.6], [-37.9, 46.5], [-35.1, 49.8], [-36, 54.4], [-34.9, 60], [-39.5, 64.1], [-44.2, 64.9], [-49.8, 63.9], [-59.6, 48.6], [-61.6, 50.9], [-57.9, 52.9], [-29.6, 55.2], [-27.2, 56.6], [-46.5, 67.4]] as const).entries()) strewn.add(leaf, x, z, i * 2.3, 0.0015 * (i % 3), false);
  strewn.add(over(Math.PI / 2), -42.6, 46.9, 0.7).add(over(Math.PI / 2), -54.6, 58.2, 2.4).add(over(-Math.PI / 2), -47.7, 43.7, 4).add(over(Math.PI / 2), -36.1, 62.2, 5.4);

  // Nothing is seen of the panes but where they shine.
  const pane = (x: number, z: number, along: boolean): Mesh => (along ? brick(x - PANES.half, x + PANES.half, PANES.y0, PANES.y1, z - 0.002, z + 0.002, { color: '#ffffff', pattern: 15 }, 0) : brick(x - 0.002, x + 0.002, PANES.y0, PANES.y1, z - PANES.half, z + PANES.half, { color: '#ffffff', pattern: 15 }, 0));
  const glass = merge(...PANES.x.flatMap((x) => [pane(x, 48.77, true), ...(x === WAYS.yard.x ? [] : [pane(x, 62.83, true)])]), ...PANES.z.flatMap((z) => [pane(-52.83, z, false), pane(-37.17, z, false)]));

  // The gallery side by side: of its four, hardly ever more than two are looked at.
  const side = (x: number, z: number): string => (z < A.south.z1 + 0.3 ? 'south' : z > A.north.z0 - 0.3 ? 'north' : x < -45 ? 'west' : 'east');
  const names = ['foyer', 'gallery', 'yard', 'class', 'canteen', 'hall'] as const, coarse = shells(50), all = names.map((n) => lots[n]);
  const statics: GlbNode[] = [...names.map((n) => ({ name: `shell_${n}`, mesh: seen[n] })), { name: 'ground', mesh: ground(0.3) }, ...names.flatMap((n) => lots[n].split((x, z) => `set_${n === 'gallery' ? side(x, z) : n}`, FAIR)), { name: 'seats', mesh: merge(...facing.seen), error: FAIR }];
  const coats = COATS.map((c, i) => { const p: [number, number, number] = [c.x, 0.33, c.z]; return { name: `coat_${i}`, mesh: set(coat, c.x, c.z, c.yaw, 0.33), pivot: p, error: 0.002 }; });
  return {
    statics, lights: LIGHTS,
    moving: [{ name: 'seats_turned', mesh: merge(...away.seen), error: FAIR }, ...coats, { name: 'grass', mesh: grass }, { name: 'flowers', mesh: flowers }, { name: 'crept', mesh: crept }, { name: 'glass', mesh: glass },
      { name: 'main_left', mesh: way(doors.left), pivot: [F.x0 - 0.1, 0, MAIN.z + 0.905] }, { name: 'main_right', mesh: way(doors.right), pivot: [F.x0 - 0.1, 0, MAIN.z - 0.905] }, { name: 'main_chain', mesh: way(doors.chain) }, { name: 'strewn', mesh: merge(...strewn.seen), error: FAIR }],
    solids: [{ name: 'shell', mesh: merge(...names.map((n) => coarse[n])) }, { name: 'ground', mesh: ground(0.4) }, { name: 'set', mesh: merge(glass, ...all.flatMap((l) => l.solid)) }, { name: 'seats', mesh: merge(...facing.solid) }, { name: 'main', mesh: way(brick(-0.91, 0.91, 0, 2.16, -0.06, 0.06, frost, 0, 9)) }, { name: 'strewn', mesh: merge(...strewn.solid) }],
  };
};
