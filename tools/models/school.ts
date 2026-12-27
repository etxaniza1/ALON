import { ABOVE, ALONE, AREAS, COATS, COLD, HILL, LAMPS, LANES, MAIN, OVER, PANES, PUPILS, SEATS, RISERS, SLITS, SPARE, STAGE, STAIRS, STEPS, TABLES, TUBES, UP, VIEWS, WAYS, WAYS_UP, YOURS, hill, stepAt, type Area } from '../../src/world/school/layout.ts';
import { HIDE, HIDES, NEST, from } from '../../src/world/school/hides.ts';
import type { BakeLight } from './bake.ts';
import { coat, paneSheet } from './corridor.ts';
import type { GlbNode } from './glb.ts';
import { Lot, set } from './kit.ts';
import { dummy, machine, thread } from './sewing.ts';
import { emptyMesh, linear, merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, pipe, roll, sheetY, shift, spin, wallFace, type Hole } from './solid.ts';

/** Behind the last doors: a school round a yard, and in the yard a hill. */

const PAINT: Look = { color: '#ffffff', pattern: 1 }, PARQUET: Look = { color: '#ffffff', pattern: 2 }, TILED: Look = { color: '#ffffff', pattern: 4 }, RENDER: Look = { color: '#b3a583', pattern: 5 };
const wood: Look = { color: '#bb8450', pattern: 16, gloss: 0.35 }, front: Look = { color: '#a8743f', pattern: 19, gloss: 0.35 }, tread: Look = { color: '#b07c48', pattern: 20, gloss: 0.35 }, dark: Look = { color: '#6b4a2e', pattern: 20, gloss: 0.4 }, STONE: Look = { color: '#a39c8c' }, STEP: Look = { color: '#8f887a', gloss: 0.1 }, IRON: Look = { color: '#4a4640', gloss: 0.3 }, frost: Look = { color: '#f2f5f2', dayGlow: 1, pattern: 12 };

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
/** The windows of the floor above that nothing is seen through: on which wall of what, and where along it. */
const DIM: readonly (readonly [keyof typeof ABOVE | 'south' | 'west', 'x' | 'z', number, 1 | -1, readonly number[]])[] = [
  ['sewing', 'z', ABOVE.sewing.x0, 1, VIEWS.z], ['store', 'z', ABOVE.store.x0, 1, [38.5, 41.4, 44.2]], ['store', 'x', ABOVE.store.z0, 1, [-49.125, -46.375, -43.625, -40.875]],
  ['south', 'x', LANES.south_first.z0, 1, [-37.2, -35.2]], ['west', 'z', LANES.west_first.x0, 1, [64]], ['west', 'x', LANES.west_first.z1, -1, [-61.4, -58]],
];
const dim = (id: string, axis: 'x' | 'z', up = 0): Hole[] => DIM.filter((d) => d[0] === id && d[1] === axis).flatMap((d) => d[4].map((v) => gap(v, OVER.half, up + OVER.y1, up + OVER.y0)));
/** What the stairs go up in, and the wall they go round. */
const shaft = (which: 'south' | 'west', step: number): Mesh => {
  const a = LANES[`${which}_first`], b = LANES[`${which}_last`], W = WAYS_UP, top = a.h, x0 = Math.min(a.x0, b.x0), x1 = Math.max(a.x1, b.x1), z0 = Math.min(a.z0, b.z0), z1 = Math.max(a.z1, b.z1), into = W[`${which}_in`], out = W[`${which}_out`], along = into.across === 'z' ? into.x : into.z, across = into.across === 'z' ? out.x : out.z;
  const doors = [gap(along, into.half, into.h), gap(across, out.half, UP + out.h, UP)], glass = (axis: 'x' | 'z'): Hole[] => dim(which, axis, UP), south = which === 'south', turn = STAIRS[which].turn;
  return merge(
    wallFace('x', z0, 1, x0, x1, 0, top, PAINT, south ? glass('x') : [], step), wallFace('x', z1, -1, x0, x1, 0, top, PAINT, south ? doors : glass('x'), step),
    wallFace('z', x0, 1, z0, z1, 0, top, PAINT, south ? [] : glass('z'), step), wallFace('z', x1, -1, z0, z1, 0, top, PAINT, south ? [] : doors, step), sheetY(x0, x1, z0, z1, top, -1, PAINT, step),
    south ? merge(wallFace('z', a.x0, 1, turn, z1, 0, top, PAINT, [], step), wallFace('z', b.x1, -1, turn, z1, 0, top, PAINT, [], step), wallFace('x', turn, -1, b.x1, a.x0, 0, top, PAINT, [], step))
      : merge(wallFace('x', a.z0, 1, turn, x1, 0, top, PAINT, [], step), wallFace('x', b.z1, -1, turn, x1, 0, top, PAINT, [], step), wallFace('z', turn, -1, b.z1, a.z0, 0, top, PAINT, [], step)),
  );
};
/** Every step of both flights, and the flat of the turn; or, to be walked on, a slope. */
const flights = (which: 'south' | 'west', smooth: boolean): Mesh => {
  const { along, foot, turn } = STAIRS[which], a = LANES[`${which}_first`], b = LANES[`${which}_last`], sign = Math.sign(turn - foot), out: Mesh[] = [], z = along === 'z', deep = Math.abs(turn - foot) / RISERS;
  const far = z ? a.z0 : a.x0, near = z ? a.z1 : a.x1, flat = (l: Area, from: number, to: number, y: number): Mesh => (z ? sheetY(l.x0, l.x1, Math.min(from, to), Math.max(from, to), y, 1, PAINT, 0.4) : sheetY(Math.min(from, to), Math.max(from, to), l.z0, l.z1, y, 1, PAINT, 0.4));
  const both = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), z0: Math.min(a.z0, b.z0), z1: Math.max(a.z1, b.z1), h: 0 };
  out.push(flat(a, foot, near, 0), flat(both, far, turn, UP / 2), flat(b, foot, near, UP));
  for (const [l, first] of [[a, true], [b, false]] as const) {
    if (smooth) {
      const m = emptyMesh(), id = `${which}_${first ? 'first' : 'last'}` as const;
      for (const v of [foot, turn]) for (const w of z ? [l.x0, l.x1] : [l.z0, l.z1]) { const x = z ? w : v, q = z ? v : w; m.position.push(x, stepAt(id, x, q), q); m.normal.push(0, 1, 0); m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 0); }
      m.index.push(0, 1, 2, 2, 1, 3, 0, 2, 1, 2, 3, 1);
      out.push(m);
      continue;
    }
    for (let i = 0; i < RISERS; i++) {
      // The first goes up to the turn, and the other comes back from it.
      const s = first ? foot + sign * deep * i : turn - sign * deep * i, e = s + (first ? 1 : -1) * sign * deep, y = (first ? 0 : UP / 2) + ((i + 1) * UP) / 2 / RISERS, r = UP / 2 / RISERS, lo = Math.min(s, e), hi = Math.max(s, e), nose = (e > s ? -1 : 1) * 0.022;
      const slab = (p: number, q: number, y0: number, y1: number, look: Look, bevel: number): Mesh => (z ? brick(l.x0, l.x1, y0, y1, Math.min(p, q), Math.max(p, q), look, bevel, 0.45) : brick(Math.min(p, q), Math.max(p, q), y0, y1, l.z0, l.z1, look, bevel, 0.45));
      out.push(slab(lo, hi, y - r - 0.002, y - 0.03, STONE, 0), slab(s + nose, e, y - 0.034, y, STEP, 0.006), slab(s + nose - nose * 0.2, s - nose * 1.6, y - 0.001, y + 0.003, IRON, 0.001));
    }
  }
  return merge(...out);
};
const upstairs = (step: number): Record<'above' | 'sewing' | 'store', Mesh> => {
  const { long, side, sewing, store } = ABOVE, W = WAYS_UP, g = PAINT, raise = (...m: Mesh[]): Mesh => shift(merge(...m), 0, UP, 0), over = (at: readonly number[]): Hole[] => at.map((v) => gap(v, OVER.half, OVER.y1, OVER.y0));
  return {
    above: raise(
      ...room(long, g, g, { x0: null, z1: null, z0: [gap(W.south_out.x, W.south_out.half, W.south_out.h), gap(W.store.x, W.store.half, W.store.h)] }, step), ...room(side, g, g, { x0: null, x1: null, z0: null }, step),
      wallFace('x', long.z1, -1, side.x1, long.x1, 0, long.h, g, over(OVER.x), step), wallFace('z', side.x1, -1, side.z0, side.z1, 0, side.h, g, over(OVER.z), step),
      wallFace('z', side.x0, 1, long.z0, side.z1, 0, side.h, g, [gap(W.sewing.z, W.sewing.half, W.sewing.h), gap(W.west_out.z, W.west_out.half, W.west_out.h)], step)),
    sewing: raise(...room(sewing, g, g, { x1: [gap(W.sewing.z, W.sewing.half, W.sewing.h)], x0: dim('sewing', 'z') }, step)),
    store: raise(...room(store, g, g, { z1: [gap(W.store.x, W.store.half, W.store.h)], x0: dim('store', 'z'), z0: dim('store', 'x') }, step)),
  };
};
const shells = (step: number): Record<'foyer' | 'gallery' | 'yard' | 'class' | 'canteen' | 'hall', Mesh> => {
  const { foyer, south, north, west, east, yard, canteen, hall } = AREAS, W = WAYS, panes = (at: readonly number[]): Hole[] => at.map((v) => gap(v, PANES.half, PANES.y1, PANES.y0));
  const across = panes(PANES.x), along = panes(PANES.z), door = [...panes(PANES.x.filter((x) => x !== W.yard.x)), gap(W.yard.x, W.yard.half, W.yard.h)], g = PAINT;
  return {
    foyer: merge(...room(foyer, g, g, { z0: [gap(W.last.x, W.last.half + 0.1, W.last.h + 0.62)], z1: [gap(W.foyer.x, W.foyer.half, W.foyer.h)], x0: [gap(MAIN.z, MAIN.half, MAIN.h)] }, step)),
    gallery: merge(
      ...room(south, g, g, { z0: [gap(W.foyer.x, W.foyer.half, W.foyer.h), gap(WAYS_UP.south_in.x, WAYS_UP.south_in.half, WAYS_UP.south_in.h)], z1: null, x0: null, x1: null }, step), ...room(north, g, g, { z0: null, z1: [gap(W.canteen.x, W.canteen.half, W.canteen.h)], x0: null, x1: null }, step),
      ...room(west, g, g, { z0: null, z1: null, x0: null, x1: along }, step), ...room(east, g, g, { z0: null, z1: null, x1: null, x0: along }, step),
      wallFace('x', south.z1, -1, west.x1, east.x0, 0, south.h, g, across, step), wallFace('x', north.z0, 1, west.x1, east.x0, 0, north.h, g, door, step),
      wallFace('z', west.x0, 1, south.z0, north.z1, 0, south.h, g, [gap(W.class.z, W.class.half, W.class.h), gap(WAYS_UP.west_in.z, WAYS_UP.west_in.half, WAYS_UP.west_in.h)], step), wallFace('z', east.x1, -1, south.z0, north.z1, 0, south.h, g, [gap(W.hall.z, W.hall.half, W.hall.h)], step)),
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
// ---------------------------------------------------------------- where somebody has hidden

const TIN: Look = { color: '#7b958a', gloss: 0.4 }, TIN_IN: Look = { color: '#4b5a54', gloss: 0.12 };
/** A cupboard that one can stand in, its back at z = 0, without its door. */
const cupboard = (): Mesh => {
  const { half: w, deep: d, tall: h, door } = HIDE, t = 0.02;
  return merge(
    brick(-w, w, 0, 0.08, 0.01, d - 0.02, TIN, 0.004, 0.3), brick(-w, w, h - t, h, 0, d, TIN, 0.004, 0.3), brick(-w, w, 0.08, h - t, 0, 0.012, TIN_IN, 0, 0.25),
    ...[-1, 1].flatMap((s) => [brick(s < 0 ? -w : w - t, s < 0 ? -w + t : w, 0.08, h - t, 0.012, d, TIN, 0.003, 0.25), brick(s < 0 ? -w + t : w - t - 0.03, s < 0 ? -w + t + 0.03 : w - t, 0.08, h - t, door - 0.03, door - 0.004, TIN_IN, 0.002, 0.3)]),
    // A rail, and a hook that has nothing on it.
    pipe([[-w + t, 1.83, 0.3], [w - t, 1.83, 0.3]], 0.011, { color: '#8a8f90', pattern: 18, gloss: 0.6 }, 8),
  );
};
/** Its door, with what one looks out through. */
const cupboardDoor = (): Mesh => {
  const { leaf: w, door: z0, thick, tall, slot: { half, y0, y1, bars } } = HIDE, z1 = z0 + thick, low = 0.09, high = tall - 0.03, pitchOf = (y1 - y0) / bars;
  return merge(
    brick(-w, w, low, y0, z0, z1, TIN, 0.003, 0.2), brick(-w, w, y1, high, z0, z1, TIN, 0.003, 0.2), brick(-w, -half, y0, y1, z0, z1, TIN, 0, 0.2), brick(half, w, y0, y1, z0, z1, TIN, 0, 0.2),
    ...Array.from({ length: bars - 1 }, (_, i) => { const y = y0 + pitchOf * (i + 1); return brick(-half, half, y - 0.0115, y + 0.0115, z0 - 0.004, z1 + 0.004, TIN, 0.003, 0.2); }),
    brick(w - 0.075, w - 0.045, 0.98, 1.12, z1, z1 + 0.026, { color: '#c4cacd', pattern: 18, gloss: 0.55 }, 0.006),
  );
};
/** What somebody lay down on, and under, thrown back. */
const quilt = (x0: number, x1: number, z0: number, z1: number, high: number, look: Look, seed: number): Mesh => {
  const m = emptyMesh(), nx = Math.ceil((x1 - x0) / 0.045), nz = Math.ceil((z1 - z0) / 0.045), col = linear(look.color);
  const at = (i: number, j: number): number => { const u = i / nx, v = j / nz, rim = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 9); return 0.004 + high * Math.sqrt(rim) * (0.62 + 0.2 * Math.sin(u * 9 + seed + 2.2 * Math.sin(v * 5)) + 0.13 * Math.sin(v * 17 + u * 6 + seed * 3) + 0.05 * Math.sin(u * 31 - v * 12)); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const e = 0.5, dx = (at(Math.min(nx, i + e), j) - at(Math.max(0, i - e), j)) / 0.045, dz = (at(i, Math.min(nz, j + e)) - at(i, Math.max(0, j - e))) / 0.045, l = Math.hypot(dx, 1, dz), out = 0.03 * Math.sin(i * 0.9 + j * 0.7 + seed);
    m.position.push(x0 + ((x1 - x0) * i) / nx + (j === 0 || j === nz ? 0 : out * 0.3), at(i, j), z0 + ((z1 - z0) * j) / nz + (i === 0 || i === nx ? 0 : out * 0.3)); m.normal.push(-dx / l, 1 / l, -dz / l); m.color.push(...col); m.misc.push(0, 0, (look.pattern ?? 0) / 255, look.gloss ?? 0);
    if (i < nx && j < nz) { const a = j * (nx + 1) + i; m.index.push(a, a + nx + 1, a + nx + 2, a, a + nx + 2, a + 1); }
  }
  return m;
};
const mug = (): Mesh => merge(spin([[0, 0.004], [0.034, 0.004], [0.037, 0.012], [0.038, 0.088], [0.035, 0.088], [0.034, 0.07], [0, 0.07]], { color: '#dcdad2', gloss: 0.9 }, 22), pipe([[0.036, 0.07, 0], [0.062, 0.064, 0], [0.064, 0.036, 0], [0.036, 0.024, 0]], 0.0055, { color: '#dcdad2', gloss: 0.9 }, 7));
/** A small lamp that stands on the floor, alight or not. */
const nightLight = (on: boolean): Mesh => merge(spin([[0, 0], [0.062, 0], [0.062, 0.016], [0.03, 0.028], [0.026, 0.05], [0, 0.05]], { color: '#5d4c3a', gloss: 0.4 }, 20), spin([[0, 0.05], [0.036, 0.052], [0.06, 0.082], [0.063, 0.115], [0.046, 0.155], [0.02, 0.172], [0, 0.174]], on ? { color: '#ffd9a0', lampGlow: 1 } : { color: '#8d8371', gloss: 0.6 }, 22));

// ---------------------------------------------------------------- where it all goes

export interface SchoolParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildSchool = (): SchoolParts => {
  const A = AREAS, lots = { foyer: new Lot(), gallery: new Lot(), yard: new Lot(), class: new Lot(), canteen: new Lot(), hall: new Lot(), above: new Lot(), sewing: new Lot(), store: new Lot(), stairs: new Lot() }, { above, sewing, store, stairs, foyer, gallery, yard, class: lesson, canteen, hall } = lots;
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

  // --- the floor above
  /** What goes round a way through a wall that has no door. */
  const cased = (lot: Lot, w: { x: number; z: number; across: string; half: number; h: number }, y: number): void => { const o = 0.05; lot.add(merge(...[-1, 1].map((k) => brick(Math.min(k * (w.half - 0.03), k * (w.half + o)), Math.max(k * (w.half - 0.03), k * (w.half + o)), 0, w.h + o, -0.125, 0.125, dark, 0.006, 0.4)), brick(-w.half + 0.03, w.half - 0.03, w.h - 0.03, w.h + o, -0.125, 0.125, dark, 0.006, 0.4), brick(-w.half, w.half, -0.06, 0.004, -0.115, 0.115, { ...dark, pattern: w.across === 'z' ? 16 : 20 }, 0.002, 0.4)), w.x, w.z, w.across === 'z' ? 0 : E, y, 'exact'); };
  cased(stairs, WAYS_UP.south_in, 0); cased(stairs, WAYS_UP.west_in, 0); cased(stairs, WAYS_UP.south_out, UP); cased(stairs, WAYS_UP.west_out, UP); cased(above, WAYS_UP.sewing, UP); cased(above, WAYS_UP.store, UP);
  for (const [id, axis, at, dir, all] of DIM) for (const v of all) {
    const lot = id === 'south' || id === 'west' ? stairs : lots[id as 'sewing' | 'store'], x = axis === 'x' ? v : at, z = axis === 'x' ? at : v, yaw = axis === 'x' ? (dir > 0 ? S : N) : dir > 0 ? E : W, h = OVER.half, off = -dir * 0.1;
    const bar = (a: number, b: number, y0: number, y1: number): Mesh => brick(a, b, y0, y1, -0.05, 0.02, { color: '#8d8371', pattern: 16, gloss: 0.1 }, 0.006, 0.4);
    lot.add(merge(brick(-h - 0.02, h + 0.02, OVER.y0 - 0.02, OVER.y1 + 0.02, -0.055, -0.045, frost, 0, 0.3), bar(-h - 0.05, -h + 0.05, OVER.y0 - 0.05, OVER.y1 + 0.05), bar(h - 0.05, h + 0.05, OVER.y0 - 0.05, OVER.y1 + 0.05), bar(-0.03, 0.03, OVER.y0, OVER.y1), bar(-h, h, OVER.y0 - 0.05, OVER.y0 + 0.05), bar(-h, h, OVER.y1 - 0.05, OVER.y1 + 0.05), bar(-h, h, OVER.y0 + 1.12, OVER.y0 + 1.18)), axis === 'x' ? x : x + off, axis === 'x' ? z + off : z, yaw, UP, false);
    for (const d of [-0.42, 0.42]) shine(axis === 'x' ? x + d : x + dir * 0.12, UP + 1.45, axis === 'x' ? z + dir * 0.12 : z + d, 0.4, id === 'sewing' ? 4.2 : id === 'store' ? 2.2 : 3, 2);
  }
  const G = ABOVE, L = G.long, V = G.side;
  for (const x of OVER.x) shine(x, UP + 1.45, L.z1 - 0.14, 0.4, 2.4, 2); for (const z of OVER.z) shine(V.x1 - 0.14, UP + 1.45, z, 0.4, 2.4, 2);
  for (const [x, z, yaw] of [[-49, 47.1, 0], [-41, 47.1, 0], [-54.5, 53, E], [-54.5, 60, E]] as const) above.add(T.tubeLamp, x, z, yaw, UP + L.h, false);
  above.add(T.classDoor, -52.9, L.z0, S, UP).add(T.classDoor, -40.4, L.z0, S, UP).add(T.classDoor, V.x0, 58.2, E, UP).add(T.classDoor, L.x1, 47.1, W, UP).add(T.board, -49, L.z0, S, UP + 1.55).add(T.drawings, V.x0, 55.6, E, UP + 1.5).add(T.hooks, V.x0, 48.9, E, UP).add(T.speaker, -47.6, L.z0, S, UP + 2.6, false).add(T.speaker, V.x0, 60.4, E, UP + 2.6, false).add(T.clock, -54.5, V.z1, N, UP + 2.4, false).add(T.radiator, -46.5, L.z1 - 0.11, N, UP).add(T.radiator, V.x1 - 0.11, 55.7, W, UP).add(T.fountain, -54.5, V.z1, N, UP).add(T.lockers(), -47.4, L.z0 + 0.21, S, UP).add(T.lockers(2), L.x1 - 0.21, 46.3 + 1.9, W, UP, false);
  // Where they learnt to sew. Nobody has put away what they were doing.
  const C = G.sewing;
  for (let i = 0; i < 9; i++) { const x = -63.4 + (i % 3) * 2.05, z = 49.6 + Math.floor(i / 3) * 1.75; sewing.add(T.desk, x, z, N + Math.sin(i * 4.3) * 0.05, UP).add(machine, x - 0.02, z, N + Math.sin(i * 4.3) * 0.05, UP + 0.76); if (i !== 4 && i !== 8) sewing.add(T.chair, x + Math.sin(i * 3.1) * 0.05, z + 0.52, N + Math.sin(i * 1.7) * 0.25, UP); }
  sewing.add(roll(T.chair, 0), -59.1, 54.2, 0.6, UP).add(T.blackboard, -60.8, C.z0, S, UP).add(T.teacherDesk, -62.6, C.z0 + 1.1, S, UP).add(T.shelves(1), -57.6, C.z1, N, UP).add(T.shelves(4), -58.85, C.z1, N, UP).add(T.clock, -58, C.z0, S, UP + 2.4, false).add(T.speaker, -64, C.z0, S, UP + 2.6, false);
  // Three of them, together, and turned to one another.
  for (const [k, a] of [0.2, 2.35, 4.4].entries()) sewing.add(dummy(k), -57.6 + Math.sin(a) * 0.42, 49.2 + Math.cos(a) * 0.42, a + N, UP);
  // Where what was not wanted has been put, all but three chairs.
  const M = G.store, turnover = (m: Mesh): Mesh => { const r = roll(m, Math.PI), low = Math.min(...r.position.filter((_, i) => i % 3 === 1)); return shift(r, 0, -low, 0); }, upsideDown = turnover(T.desk), chairDown = turnover(T.chair);
  for (let i = 0; i < 22; i++) {
    const wall = i < 8 ? 0 : i < 15 ? 1 : 2, k = wall === 0 ? i : wall === 1 ? i - 8 : i - 15, x = wall === 0 ? M.x1 - 0.5 - (k % 2) * 0.72 : wall === 1 ? M.x0 + 1.4 + k * 1.25 : M.x0 + 0.55 + (k % 2) * 0.75, z = wall === 0 ? M.z0 + 0.6 + Math.floor(k / 2) * 1.35 : wall === 1 ? M.z0 + 0.5 : M.z0 + 1.7 + Math.floor(k / 2) * 1.3, a = Math.sin(i * 5.1) * 0.16 + (wall === 1 ? 0 : E);
    store.add(T.desk, x, z, a, UP).add(i % 3 ? upsideDown : chairDown, x + 0.03 * Math.sin(i), z, a + Math.sin(i * 2.9) * 0.2, UP + 0.76); if (i % 4 === 1 && i % 3) store.add(chairDown, x, z, a + 1, UP + 1.5);
  }
  for (const [k, a] of [0.4, 2.5, 4.6].entries()) store.add(T.chair, -45.2 + Math.sin(a) * 0.62, 42.4 + Math.cos(a) * 0.62, a + N + (k - 1) * 0.06, UP);
  store.add(T.blackboard, -48.6, M.z1, N, UP).add(T.speaker, -42, M.z1, N, UP + 2.6, false);
  for (const which of ['south', 'west'] as const) stairs.add(flights(which, false), 0, 0, 0, 0, false).solid.push(flights(which, true));
  // Where somebody has slept, behind the coats that are missing downstairs.
  const [[lx, lz], [mx, mz]] = NEST.line, across = Math.atan2(lx - mx, lz - mz) - Math.PI / 2;
  store.add(pipe([[lx, UP + 1.78, lz], [(lx + mx) / 2, UP + 1.72, (lz + mz) / 2], [mx, UP + 1.78, mz]], 0.006, { color: '#d8d0ba' }, 6), 0, 0, 0, 0, false);
  NEST.coats.forEach((k, i) => store.add(coat, lx + (mx - lx) * k, lz + (mz - lz) * k, across + Math.PI + 0.12 * Math.sin(i * 2.9), UP + 0.42, false));
  store.add(quilt(-41.75, -39.75, 43.72, 44.92, 0.075, { color: '#f2e8d2', pattern: 17 }, 1), 0, 0, 0, UP, false).add(quilt(-41.7, -40.72, 43.62, 44.98, 0.2, { color: '#d8694e', pattern: 17 }, 4), 0, 0, 0, UP + 0.03, false)
    .add(T.satchel('olive'), -39.98, 44.3, -Math.PI / 2, UP + 0.06, false).add(T.shoes('grey'), -41.95, 43.72, 2.2, UP, false).add(mug(), -40.42, 43.36, 0.7, UP, false).add(T.paper(0.2), -40.9, 43.4, 0.4, UP, false).add(T.paper(-0.4), -40.62, 43.58, 2.4, UP + 0.002, false);
  for (const h of HIDES) (h.y ? above : gallery).add(cupboard(), h.x, h.z, h.yaw, h.y);
  // A rail along the outer wall of each flight.
  for (const [id, x0, z0, x1, z1] of [['south', LANES.south_first.x1 - 0.07, STAIRS.south.foot, LANES.south_first.x1 - 0.07, STAIRS.south.turn], ['south', LANES.south_last.x0 + 0.07, STAIRS.south.turn, LANES.south_last.x0 + 0.07, STAIRS.south.foot], ['west', STAIRS.west.foot, LANES.west_first.z1 - 0.07, STAIRS.west.turn, LANES.west_first.z1 - 0.07], ['west', STAIRS.west.turn, LANES.west_last.z0 + 0.07, STAIRS.west.foot, LANES.west_last.z0 + 0.07]] as const) { const last = (id === 'south' ? z1 === STAIRS.south.foot : x1 === STAIRS.west.foot), y = last ? UP / 2 : 0; stairs.add(pipe([[x0, y + 0.9, z0], [(x0 + x1) / 2, y + 0.9 + UP / 4, (z0 + z1) / 2], [x1, y + 0.9 + UP / 2, z1]], 0.022, { color: '#6b4a2e', gloss: 0.35 }, 8), 0, 0, 0, 0, false); }
  // One thread, from where they were made to where they are wanted.
  above.add(thread([[-57.6, UP, 49.2], [-57.1, UP, 51.6], [-56.1, UP, 52.05], [-55.1, UP, 51.6], [-54.6, UP, 49], [-53.2, UP, 47.4], [-48, UP, 46.7], [-43, UP, 47.5], [-39, UP, 47.2], [-37.3, UP, 46.4], [-37.15, UP, 45.2]]), 0, 0, 0, 0, false);
  stairs.add(thread([[-37.15, UP, 45.2], [-37.2, UP, 44.45], ...Array.from({ length: RISERS + 1 }, (_, i): [number, number, number] => { const z = 44.4 - (3.8 * i) / RISERS; return [-37.15 + 0.07 * Math.sin(i * 1.7), Math.max(UP / 2, UP - (UP / 2 / RISERS) * i) + 0.012, z - 0.02]; }), [-36.9, UP / 2, 39.8], [-35.6, UP / 2, 39.6], [-35.2, UP / 2, 40.5], ...Array.from({ length: RISERS + 1 }, (_, i): [number, number, number] => { const z = 40.6 + (3.8 * i) / RISERS; return [-35.2 + 0.06 * Math.sin(i * 1.3), (UP / 2 / RISERS) * (RISERS - i) + 0.012, z + 0.02]; }), [-35.3, 0, 45.4]]), 0, 0, 0, 0, false);
  gallery.add(thread([[-35.3, 0, 45.4], [-35.5, 0, 46.6], [-35.1, 0, 49], [-35.7, 0, 52], [-35.2, 0, 55], [-34.6, 0, 55.7], [-33.9, 0, 55.8]]), 0, 0, 0, 0, false);
  hall.add(thread([[-33.9, 0, 55.8], [-31, 0, 55.6], [-28, 0, 56.1], [-25.6, 0, 55.7], [STAGE.x - 0.03, 0, 55.7]]), 0, 0, 0, 0, false).add(thread([[STAGE.x - 0.03, 0.02, 55.7], [STAGE.x - 0.03, STAGE.y, 55.72], [STAGE.x + 0.6, STAGE.y, 55.9], [ALONE.x - 0.5, STAGE.y, ALONE.z + 0.1], [ALONE.x, STAGE.y, ALONE.z]]), 0, 0, 0, 0, false);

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
  const names = ['foyer', 'gallery', 'yard', 'class', 'canteen', 'hall', 'above', 'sewing', 'store', 'stairs'] as const, whole = (step: number): Record<(typeof names)[number], Mesh> => ({ ...shells(step), ...upstairs(step), stairs: merge(shaft('south', step), shaft('west', step)) }), seen = whole(0.4), coarse = whole(50), all = names.map((n) => lots[n]);
  const statics: GlbNode[] = [...names.map((n) => ({ name: `shell_${n}`, mesh: seen[n] })), { name: 'ground', mesh: ground(0.3) }, ...names.flatMap((n) => lots[n].split((x, z) => `set_${n === 'gallery' ? side(x, z) : n}`, FAIR)), { name: 'seats', mesh: merge(...facing.seen), error: FAIR }];
  const coats = COATS.map((c, i) => { const p: [number, number, number] = [c.x, 0.33, c.z]; return { name: `coat_${i}`, mesh: set(coat, c.x, c.z, c.yaw, 0.33), pivot: p, error: 0.002 }; });
  return {
    statics, lights: LIGHTS,
    moving: [{ name: 'seats_turned', mesh: merge(...away.seen), error: FAIR }, ...coats, { name: 'grass', mesh: grass }, { name: 'flowers', mesh: flowers }, { name: 'crept', mesh: crept }, { name: 'glass', mesh: glass },
      ...HIDES.map((h, i): GlbNode => { const p = from(h, HIDE.door + HIDE.thick / 2, -HIDE.leaf); return { name: `hide_${i}${h.y ? '_above' : ''}`, mesh: set(cupboardDoor(), h.x, h.z, h.yaw, h.y), pivot: [p.x, h.y, p.z] }; }),
      ...[true, false].map((on): GlbNode => ({ name: `lamp_${on ? 'on' : 'off'}_store`, mesh: set(nightLight(on), NEST.lamp.x, NEST.lamp.z, 0, UP) })),
      { name: 'main_left', mesh: way(doors.left), pivot: [F.x0 - 0.1, 0, MAIN.z + 0.905] }, { name: 'main_right', mesh: way(doors.right), pivot: [F.x0 - 0.1, 0, MAIN.z - 0.905] }, { name: 'main_chain', mesh: way(doors.chain) }, { name: 'strewn', mesh: merge(...strewn.seen), error: FAIR }],
    solids: [{ name: 'shell', mesh: merge(...names.map((n) => coarse[n])) }, { name: 'ground', mesh: ground(0.4) }, { name: 'set', mesh: merge(glass, ...all.flatMap((l) => l.solid)) }, { name: 'seats', mesh: merge(...facing.solid) }, { name: 'main', mesh: way(brick(-0.91, 0.91, 0, 2.16, -0.06, 0.06, frost, 0, 9)) }, { name: 'strewn', mesh: merge(...strewn.solid) }],
  };
};
