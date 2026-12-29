import { ABOVE, AREAS, CELL, CELLS, DEEP_LAMPS, DEEP_TUBES, DOWN, FALL, FLIGHT, LAMPS, PIT, PORT, RING, SEEKERS, STAIRS, SUITS, TUBES, WAYS, WINDOW, type Area, type Suit } from '../../src/world/lab/layout.ts';
import type { BakeLight } from './bake.ts';
import { crafted } from './crafted.ts';
import type { GlbNode } from './glb.ts';
import { Lot, boxed, lift, set } from './kit.ts';
import { emptyMesh, linear, merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, pipe, pitch, roll, sheetY, wallFace, type Hole } from './solid.ts';

/** Under the cellar: stairs, a room with a window, four cells behind it, and what is behind those. */
export const made = crafted('lab.bin.gz');
const found = crafted('search.bin.gz');
/** What the machine throws. */
export const steelBall = made('ball_steel');

// Patterns of its own: 7 its walls, tiled as high as one can reach, 8 its floor, 10 what is only concrete. See `kind` in src/rendering/corridorMaterial.ts
export const WALL: Look = { color: '#ffffff', pattern: 7 }, FLOOR: Look = { color: '#ffffff', pattern: 8 }, RAW: Look = { color: '#9b9a92', pattern: 10 }, EARTH: Look = { color: '#7a6f60', pattern: 11 };
export const STEEL: Look = { color: '#8d9896', pattern: 18, gloss: 0.6 }, GREEN: Look = { color: '#a9cbbd', gloss: 1 }, GLASS: Look = { color: '#ffffff', pattern: 15 };
/** How far a surface may be moved to save triangles, in metres. */
export const FAIR = 0.001;
export const S = 0, N = Math.PI, E = Math.PI / 2, W = -E;
export const random = (n: number): number => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5453) % 1;

const LIGHTS: BakeLight[] = [];
const shine = (x: number, y: number, z: number, r: number, power: number, channel: number): void => { LIGHTS.push({ p: [x, y, z], r, power, channel, down: false }); };

type Side = 'x0' | 'x1' | 'z0' | 'z1';
export const room = (a: Area, floor: Look, walls: Look, holes: Partial<Record<Side, Hole[] | null>>, step: number, ceiling: Look | Mesh): Mesh => {
  const out = [sheetY(a.x0, a.x1, a.z0, a.z1, a.y, 1, floor, step), 'position' in ceiling ? ceiling : sheetY(a.x0, a.x1, a.z0, a.z1, a.top, -1, ceiling, step)];
  const face = (side: Side, axis: 'x' | 'z', c: number, dir: 1 | -1, lo: number, hi: number): void => { const h = holes[side]; if (h !== null) out.push(wallFace(axis, c, dir, lo, hi, a.y, a.top, walls, h ?? [], step)); };
  face('z0', 'x', a.z0, 1, a.x0, a.x1); face('z1', 'x', a.z1, -1, a.x0, a.x1); face('x0', 'z', a.x0, 1, a.z0, a.z1); face('x1', 'z', a.x1, -1, a.z0, a.z1);
  return merge(...out);
};
/**
 * The way out of the last cell: two strokes through its ceiling that meet at both ends, and what was between
 * them down on the floor. In the axes of the cell, from its middle.
 */
const CUT = { x: 0.78, z: -1.75, wide: 0.5, long: 1.02, deep: 0.62 } as const;
const outline = (n: number, k = 1): [number, number][] => Array.from({ length: n * 2 }, (_, i) => { const u = i <= n ? -1 + (2 * i) / n : 1 - (2 * (i - n)) / n; return [(i <= n ? 1 : -1) * CUT.wide * (1 - u * u) * k, u * CUT.long * k]; });
/** One flat piece between two lines of as many points, facing `n`. */
const strip = (a: readonly [number, number, number][], b: readonly [number, number, number][], look: Look, facing: (i: number) => [number, number, number]): Mesh => {
  const m = emptyMesh(), col = linear(look.color);
  a.forEach((_, i) => {
    const j = (i + 1) % a.length, q = [a[i]!, a[j]!, b[j]!, b[i]!], [p0, p1, p2] = q as unknown as [number[], number[], number[]], e = [0, 1, 2].map((k) => p1[k]! - p0[k]!), f = [0, 1, 2].map((k) => p2[k]! - p0[k]!), g = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!], n = facing(i), o = m.position.length / 3, ok = g[0]! * n[0] + g[1]! * n[1] + g[2]! * n[2] > 0;
    for (const v of q) { m.position.push(...v); m.normal.push(...n); m.color.push(...col); m.misc.push(0, look.gloss ?? 0, (look.pattern ?? 0) / 255, 0); }
    m.index.push(...(ok ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2]));
  });
  return m;
};
/** The ceiling of that cell round the hole, what one sees of its thickness, and the dark over it. */
const opened = (a: Area): Mesh => {
  const cx = CELLS.spades.x + CUT.x, { x0, x1, z0, z1 } = a, line = outline(21), y = a.top, top = y + CUT.deep;
  const flat = line.map(([u, v]): [number, number, number] => [cx + u, y, CUT.z + v]), high = flat.map(([u, , w]): [number, number, number] => [u, top, w]);
  // Round it in rows that end where the cut does, so that the light lies evenly on them.
  const tips = [CUT.z - CUT.long, CUT.z + CUT.long], rows = [z0, tips[0]!, tips[1]!, z1].flatMap((to, i, all) => { const from = all[i - 1]; if (from === undefined) return [to]; const n = Math.max(1, Math.ceil((to - from) / 0.1)); return Array.from({ length: n }, (_, k) => from + ((to - from) * (k + 1)) / n); });
  const round = emptyMesh(), col = linear(RAW.color), across = 14, open_ = (z: number): number => CUT.wide * Math.max(0, 1 - ((z - CUT.z) / CUT.long) ** 2);
  for (const [from, side] of [[x0, -1], [x1, 1]] as const) {
    const o = round.position.length / 3;
    for (const z of rows) for (let k = 0; k <= across; k++) { const to = cx + side * open_(z); round.position.push(from + ((to - from) * k) / across, y, z); round.normal.push(0, -1, 0); round.color.push(...col); round.misc.push(0, RAW.gloss ?? 0, (RAW.pattern ?? 0) / 255, 0); }
    for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < across; k++) { const p = o + r * (across + 1) + k, q = p + across + 1; round.index.push(...(side < 0 ? [p, p + 1, q + 1, p, q + 1, q] : [p, q + 1, p + 1, p, q, q + 1])); }
  }
  const inward = (i: number): [number, number, number] => { const p = line[i]!, q = line[(i + 1) % line.length]!, dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), s = dz * p[0] - dx * p[1] > 0 ? -1 : 1; return [(s * dz) / l, 0, (-s * dx) / l]; };
  const over: [number, number, number][] = high.map(() => [cx, top, CUT.z]), down = (): [number, number, number] => [0, -1, 0], black: Look = { color: '#030303' };
  return merge(round, strip(flat, high, RAW, inward), strip(high, over, black, down));
};
/** And what came down: standing on one of its points. */
const slab = (): Mesh => {
  const n = 14, across = 8, col = linear(RAW.color), face = (z: number, side: 1 | -1): Mesh => {
    const m = emptyMesh(); // in rows, so that the light lies evenly on it
    for (let j = 0; j <= n; j++) for (let i = 0; i <= across; i++) { const v = -1 + (2 * j) / n; m.position.push(CUT.wide * 0.97 * (1 - v * v) * (-1 + (2 * i) / across), v * CUT.long * 0.97, z); m.normal.push(0, 0, side); m.color.push(...col); m.misc.push(0, RAW.gloss ?? 0, (RAW.pattern ?? 0) / 255, 0); }
    for (let j = 0; j < n; j++) for (let i = 0; i < across; i++) { const p = j * (across + 1) + i, q = p + across + 1; m.index.push(...(side > 0 ? [p, p + 1, q + 1, p, q + 1, q] : [p, q + 1, p + 1, p, q, q + 1])); }
    return m;
  };
  const line = outline(14, 0.97), at = (z: number) => line.map(([u, v]): [number, number, number] => [u, v, z]), out = (i: number): [number, number, number] => { const [u, v] = line[i]!, [p, q] = line[(i + 1) % line.length]!, dx = p - u, dy = q - v, l = Math.hypot(dx, dy), s = dy * (u + p) - dx * (v + q) > 0 ? 1 : -1; return [(s * dy) / l, (-s * dx) / l, 0]; };
  return merge(face(0.09, 1), face(-0.09, -1), strip(at(-0.09), at(0.09), RAW, out));
};
/** What it left round it. */
const rubble = (x: number, z: number): Mesh => merge(...Array.from({ length: 34 }, (_, i) => { const far = 0.15 + 1.1 * random(i * 3.1) ** 1.6, a = random(i * 7.7) * 6.283, s = 0.008 + 0.034 * random(i * 5.3) ** 2; return set(brick(-s, s, 0, s * 1.1, -s * 0.8, s * 0.8, RAW, 0, 0.3), x + Math.cos(a) * far * 0.8, Math.max(CELL.z0 + 0.05, z + Math.sin(a) * far), a * 3, DOWN); }));
const gap = (at: number, half: number, h: number, y0 = 0): Hole => ({ a0: at - half, a1: at + half, y0: DOWN + y0, y1: DOWN + h });
type Shell = 'stairs' | 'watch' | 'hall' | 'out' | 'ward' | 'archive' | 'pit' | 'ring' | Suit;
const shells = (step: number): Record<Shell, Mesh> => {
  const w = WAYS, through = (x: { z: number; half: number; h: number }): Hole => gap(x.z, x.half, x.h), look = gap(WINDOW.z, WINDOW.half, WINDOW.y1, WINDOW.y0), fronts = SUITS.map((s) => gap(CELLS[s].x, CELL.front, CELL.frontH));
  const cell = (s: Suit): Mesh => merge(room(AREAS[s], FLOOR, WALL, { z1: [gap(CELLS[s].x, CELL.front, CELL.frontH)] }, step, s === 'spades' && step < 1 ? opened(AREAS[s]) : RAW), jamb(CELLS[s].x, step));
  return {
    stairs: merge(room(AREAS.stairs, FLOOR, RAW, { x1: null, x0: [through(w.watch)] }, step, RAW), flight()),
    watch: merge(room(AREAS.watch, FLOOR, WALL, { x1: [through(w.watch)], x0: [through(w.hall), look] }, step, RAW), sill()),
    hall: room(AREAS.hall, FLOOR, WALL, { z0: fronts, z1: [gap(w.ward.x, w.ward.half, w.ward.h), gap(w.back.x, w.back.half, w.back.h)], x1: [through(w.hall), look], x0: [through(w.out)] }, step, RAW),
    ward: room(AREAS.ward, FLOOR, WALL, { z0: [gap(w.ward.x, w.ward.half, w.ward.h)], z1: [gap(w.gallery.x, w.gallery.half, w.gallery.h)] }, step, RAW),
    archive: room(AREAS.archive, FLOOR, WALL, { z0: [gap(w.back.x, w.back.half, w.back.h)], z1: [gap(w.archive.x, w.archive.half, w.archive.h)] }, step, RAW),
    pit: hollow(step),
    ring: room(AREAS.ring, RAW, RAW, { x1: [{ a0: w.stacks.z - w.stacks.half, a1: w.stacks.z + w.stacks.half, y0: PIT, y1: PIT + w.stacks.h }], z0: [gap(w.ring.x, w.ring.half, PIT - DOWN + w.ring.h, PIT - DOWN)] }, step, RAW),
    out: room(AREAS.out, RAW, RAW, { x1: [through(w.out)], x0: null }, step, RAW),
    diamonds: cell('diamonds'), clubs: cell('clubs'), hearts: cell('hearts'), spades: cell('spades'),
  };
};
/** The hole behind the hall: a way along its edge, stairs down one side of it, and its floor. */
const hollow = (step: number): Mesh => {
  const { gallery: g, pit: p, flight: s, ring } = AREAS, w = WAYS, { from, one, steps, rise } = FLIGHT;
  return merge(
    sheetY(g.x0, g.x1, g.z0, g.z1, DOWN, 1, RAW, step), sheetY(p.x0, s.x1, p.z0, p.z1, PIT, 1, RAW, step), sheetY(g.x0, g.x1, g.z0, p.z1, g.top, -1, RAW, step),
    wallFace('x', g.z0, 1, g.x0, g.x1, DOWN, g.top, RAW, [gap(w.gallery.x, w.gallery.half, w.gallery.h), gap(w.archive.x, w.archive.half, w.archive.h)], step), wallFace('x', g.z1, 1, p.x0, s.x0, PIT, DOWN, RAW, [], step),
    wallFace('x', p.z1, -1, p.x0, s.x1, PIT, p.top, RAW, [{ a0: w.ring.x - w.ring.half, a1: w.ring.x + w.ring.half, y0: PIT, y1: PIT + w.ring.h }], step),
    ...[1, -1].flatMap((d) => { const x = d > 0 ? g.x0 : s.x1; return [wallFace('z', x, d as 1 | -1, g.z0, g.z1, DOWN, g.top, RAW, [], step), wallFace('z', x, d as 1 | -1, g.z1, p.z1, PIT, p.top, RAW, d > 0 ? [{ a0: w.nave.z - w.nave.half, a1: w.nave.z + w.nave.half, y0: PIT, y1: PIT + w.nave.h }] : [], step)]; }),
    brick(s.x0, s.x1, PIT, DOWN, g.z1, from, RAW, 0, 0.4), ...Array.from({ length: steps - 1 }, (_, i) => merge(brick(s.x0, s.x1, PIT, DOWN - rise * (i + 1), from + one * i, from + one * (i + 1), RAW, 0, 0.4), brick(s.x0 + 0.01, s.x1 - 0.01, DOWN - rise * (i + 1) - 0.03, DOWN - rise * (i + 1) + 0.003, from + one * (i + 1) - 0.05, from + one * (i + 1) + 0.004, STEEL, 0.002, 0.4))),
    // Through the wall to what is behind it.
    ...[-1, 1].map((k) => wallFace('z', w.ring.x + k * w.ring.half, -k as 1 | -1, p.z1, ring.z0, PIT, PIT + w.ring.h, RAW, [], step)), sheetY(w.ring.x - w.ring.half, w.ring.x + w.ring.half, p.z1, ring.z0, PIT, 1, RAW, step), sheetY(w.ring.x - w.ring.half, w.ring.x + w.ring.half, p.z1, ring.z0, PIT + w.ring.h, -1, RAW, step),
  );
};
/** What has come down in the hall: earth up to where the ceiling was, and the ceiling. Wider where nothing is in its way. */
const heapAt = (x: number, z: number): number => {
  const { z0, z1, top } = AREAS.hall, wide = FALL.half + 1.0 * Math.sin(Math.PI * Math.min(1, Math.max(0, (z - z0 - 0.5) / (z1 - z0)))) ** 1.3 + 0.12 * Math.sin(z * 3.1 + (x > FALL.x ? 1 : 4)), d = Math.max(0, 1 - Math.abs(x - FALL.x) / wide);
  const lumps = 0.17 * Math.sin(x * 5.3 + z * 3.1) * Math.sin(z * 4.7 - x * 2) + 0.07 * Math.sin(x * 13 + z * 9) * Math.sin(z * 15 - x * 7);
  return Math.min(top - DOWN + 0.2, 5 * d ** 0.9 + lumps * Math.min(1, d * 5));
};
const heap = (step: number): Mesh => {
  const m = emptyMesh(), col = linear(EARTH.color), { z0, z1, y } = AREAS.hall, nx = Math.round(4.6 / step), nz = Math.round((z1 - z0) / step), x0 = FALL.x - 2.3, high = (x: number, z: number): number => y - 0.04 + heapAt(x, z);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (4.6 * i) / nx, z = z0 + ((z1 - z0) * j) / nz, e = 0.06, a = (high(x - e, z) - high(x + e, z)) / (2 * e), b = (high(x, z - e) - high(x, z + e)) / (2 * e), l = Math.hypot(a, 1, b);
    m.position.push(x, high(x, z), z); m.normal.push(a / l, 1 / l, b / l); m.color.push(...col); m.misc.push(0, 0, EARTH.pattern! / 255, 0);
    if (i < nx && j < nz) { const p = j * (nx + 1) + i, q = p + nx + 1; m.index.push(p, q, q + 1, p, q + 1, p + 1); }
  }
  return m;
};
/** The thickness of the wall round the front of a cell. */
const jamb = (x: number, step: number): Mesh => {
  const { front: h, frontH, z1 } = CELL, z2 = AREAS.hall.z0;
  return merge(wallFace('z', x - h, 1, z1, z2, DOWN, DOWN + frontH, RAW, [], step), wallFace('z', x + h, -1, z1, z2, DOWN, DOWN + frontH, RAW, [], step), sheetY(x - h, x + h, z1, z2, DOWN + frontH, -1, RAW, step), sheetY(x - h, x + h, z1, z2, DOWN, 1, RAW, step));
};
/** And round the window. */
const sill = (): Mesh => {
  const { x, z, half, y0, y1 } = WINDOW, a = x - 0.12, b = x + 0.12, t = 0.05;
  return merge(brick(a, b, DOWN + y0 - 0.02, DOWN + y0 + t, z - half - 0.05, z + half + 0.05, STEEL, 0.006, 0.3), brick(a, b, DOWN + y1 - t, DOWN + y1 + 0.02, z - half - 0.05, z + half + 0.05, STEEL, 0.006, 0.3), ...[-1, 0, 1].map((k) => brick(a + (k ? 0 : 0.08), b - (k ? 0 : 0.08), DOWN + y0, DOWN + y1, z + k * half - (k ? t : 0.02), z + k * half + (k ? t : 0.02), STEEL, 0.004, 0.3)));
};
const flight = (): Mesh => {
  const { z0, z1, x1 } = AREAS.stairs, { from, to, steps } = STAIRS, one = (from - to) / steps, rise = -DOWN / steps;
  return merge(brick(from, x1, DOWN, 0, z0, z1, RAW, 0, 0.3), ...Array.from({ length: steps - 1 }, (_, i) => merge(
    brick(from - one * (i + 1), from - one * i, DOWN, -rise * (i + 1), z0, z1, RAW, 0, 0.3), brick(from - one * (i + 1) - 0.004, from - one * (i + 1) + 0.05, -rise * (i + 1) - 0.03, -rise * (i + 1) + 0.003, z0 + 0.01, z1 - 0.01, STEEL, 0.002, 0.3))));
};

// ---------------------------------------------------------------- glass

/** What is left of a pane in its frame, from (x0, y0) to (x1, y1), standing at z = 0: teeth all round, and the green of their edges. */
const teeth = (x0: number, x1: number, y0: number, y1: number, seed: number): { glass: Mesh; edge: Mesh } => {
  const glass = emptyMesh(), edge = emptyMesh(), w = x1 - x0, h = y1 - y0, round = 2 * (w + h), n = Math.round(round / 0.13), green = linear(GREEN.color);
  const rim = (d: number): [number, number, number, number] => (d < w ? [x0 + d, y0, 0, 1] : d < w + h ? [x1, y0 + d - w, -1, 0] : d < 2 * w + h ? [x1 - (d - w - h), y1, 0, -1] : [x0, y1 - (d - 2 * w - h), 1, 0]);
  const at = Array.from({ length: n }, (_, i) => {
    const d = ((i + 0.6 * (random(seed + i) - 0.5)) / n) * round, [x, y, nx, ny] = rim((d + round) % round), low = ny > 0;
    // Longest where nobody had to go through.
    const long = (low ? 0.16 : ny < 0 ? 0.42 : 0.3) * (i % 2 ? 0.15 + 0.2 * random(seed + i * 3) : 0.35 + 0.75 * random(seed + i * 5)), side = 0.1 * (random(seed + i * 7) - 0.5);
    return { rim: [x, y] as const, tip: [Math.min(x1, Math.max(x0, x + nx * long + ny * side)), Math.min(y1, Math.max(y0, y + ny * long + nx * side))] as const };
  });
  at.forEach((a, i) => {
    const b = at[(i + 1) % n]!;
    for (const s of [1, -1]) { const o = glass.position.length / 3; for (const [x, y] of [a.rim, b.rim, b.tip, a.tip]) { glass.position.push(x, y, 0.004 * s); glass.normal.push(0, 0, s); glass.color.push(1, 1, 1); glass.misc.push(0, 0, 15 / 255, 0); } glass.index.push(...(s > 0 ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); }
    const dx = b.tip[0] - a.tip[0], dy = b.tip[1] - a.tip[1], l = Math.hypot(dx, dy) || 1, o = edge.position.length / 3;
    for (const [[x, y], z] of [[a.tip, 0.005], [b.tip, 0.005], [b.tip, -0.005], [a.tip, -0.005]] as const) { edge.position.push(x, y, z); edge.normal.push(-dy / l, dx / l, 0); edge.color.push(...green); edge.misc.push(0, 0, 0, 1); }
    edge.index.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2);
  });
  return { glass, edge };
};
/** And what is not left of it: out on the floor of the hall, in front of (x, z). It all went that way. */
export const splinters = (x: number, z: number, count: number, seed: number): Mesh => {
  const m = emptyMesh(), pale = linear('#c5dcd3');
  for (let i = 0; i < count; i++) {
    const r = (k: number): number => random(seed + i * 9.7 + k), far = 0.1 + 3 * r(1) ** 1.8, px = x + (r(2) - 0.5) * (2.6 + far * 0.7), pz = z + far, s = (0.012 + 0.075 * r(3) ** 3) * (1.2 - far * 0.2), a = r(4) * 6.3, tilt = 0.25 * (r(5) - 0.5), o = m.position.length / 3;
    for (const [q, k] of [[0, 1], [2 + r(6) * 0.8, 0.5 + r(7) * 0.6], [4.2 + r(8) * 0.7, 0.6 + r(9) * 0.5]] as const) { const c = Math.cos(a + q) * s * k, d = Math.sin(a + q) * s * k; m.position.push(px + c, DOWN + 0.004 + s * 0.12 + tilt * c, pz + d); m.normal.push(-tilt, 1, 0.2 * (r(10) - 0.5)); m.color.push(...pale.map((v) => v * (0.7 + 0.6 * r(11)))); m.misc.push(0, 0, 0, 1); }
    m.index.push(o, o + 2, o + 1, o, o + 1, o + 2);
  }
  return m;
};
/** The two panes of a front, in its own axes: the one that stays, and the one in its door. */
export const FIXED = [-1.49, 0.42, 0.07, 2.61] as const, SLIDING = [0.035, 1.025, 0.075, 2.565] as const;
export const pane = ([x0, x1, y0, y1]: readonly [number, number, number, number]): Mesh => brick(x0, x1, y0, y1, -0.004, 0.004, GLASS, 0, 0.6);

/** Off: what no longer gives any light. */
export const dead = (m: Mesh): Mesh => ({ ...m, misc: m.misc.map((v, i) => (i % 4 === 0 ? 0 : i % 4 === 3 && m.misc[i - 3]! > 0 ? 0.8 : v)), color: m.color.map((v, i) => (m.misc[Math.floor(i / 3) * 4]! > 0 ? v * 0.42 : v)) });
/** Turned over on its side, resting on the floor again. */
export const over = (m: Mesh): Mesh => { let low = Infinity; for (let i = 1; i < m.position.length; i += 3) low = Math.min(low, m.position[i]!); return lift(m, -low); };

// ---------------------------------------------------------------- where it all goes

export interface LabParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildLab = (): LabParts => {
  const A = AREAS, seen = shells(0.35), lots = { ward: new Lot(), archive: new Lot(), pit: new Lot(), ring: new Lot(), stairs: new Lot(), watch: new Lot(), hall: new Lot(), out: new Lot(), diamonds: new Lot(), clubs: new Lot(), hearts: new Lot(), spades: new Lot() }, { stairs, watch, hall, out } = lots;
  const Y = DOWN, ceiling = (h: number): number => DOWN + h;

  // --- down
  stairs.add(T.made('hall_casing'), A.stairs.x1, 5.2, E, 0, 'exact');
  const slope = (z: number, off: number): Mesh => { const k = -DOWN / (STAIRS.from - STAIRS.to), y = (x: number): number => 0.9 + Math.min(0, (x - STAIRS.from) * k); return merge(pipe([[-7.35, 0.9, z], [STAIRS.from, 0.9, z], [STAIRS.to, y(STAIRS.to), z], [STAIRS.to - 0.5, y(STAIRS.to), z]], 0.019, STEEL, 10), ...[-7.6, -9, -10.4, -11.5].map((x) => pipe([[x, Math.max(y(x), DOWN + 0.9) - 0.09, z + off], [x, Math.max(y(x), DOWN + 0.9) - 0.08, z], [x, Math.max(y(x), DOWN + 0.9), z]], 0.009, STEEL, 7))); };
  stairs.add(slope(A.stairs.z0 + 0.06, -0.06), 0, 0, 0, 0, false).add(slope(A.stairs.z1 - 0.06, 0.06), 0, 0, 0, 0, false);
  LAMPS.slice(0, 2).forEach((l) => { const north = l.z < 5.2; stairs.add(made('wall_lamp'), l.x, north ? A.stairs.z0 : A.stairs.z1, north ? S : N, l.y, false); shine(l.x, l.y, l.z + (north ? 0.03 : -0.03), 0.09, 4.2, 0); });
  // The light of the passage reaches as far as this.
  shine(-6.2, 2.05, 5.2, 0.12, 4, 0);

  // --- the room with the window
  const w = A.watch;
  watch.add(made('lining_watch'), WAYS.watch.x, WAYS.watch.z, E, Y, 'exact').add(made('lining_hall'), WAYS.hall.x, WAYS.hall.z, E, Y, 'exact');
  watch.add(made('console'), w.x0 + 0.36, WINDOW.z, E, Y).add(made('stool'), -16.85, 2.75, 0, Y).add(over(pitch(made('stool'), 1.35)), -16.4, 5, 0.7, Y);
  watch.add(T.teacherDesk, -14.4, w.z0 + 0.42, S, Y).add(T.chair, -14.6, w.z0 + 1.15, N + 0.5, Y).add(made('reels'), -14.85, w.z0 + 0.34, 0.12, Y + 0.77, false).add(made('folders'), -13.95, w.z0 + 0.36, -0.2, Y + 0.77, false);
  watch.add(made('drawers'), w.x1 - 0.32, 2.4, W, Y).add(made('drawers'), w.x1 - 0.32, 2.92, W, Y).add(T.shelves(4), -13.4, w.z1, N, Y).add(T.shelves(5), -14.65, w.z1, N, Y).add(T.lockers(3), -16.6, w.z1 - 0.21, N, Y);
  watch.add(T.clock, w.x0, 4.95, E, Y + 2.35, false).add(T.board, -16.4, w.z0, S, Y + 1.6, false).add(T.extinguisher, w.x1 - 0.1, 6.3, W, Y).add(T.speaker, -12.9, w.z0, S, Y + 2.25, false).add(T.bin, -15.5, w.z0 + 0.3, 0, Y);
  LAMPS.slice(2).forEach((l) => { watch.add(T.made('pendant_green'), l.x, l.z, 0, l.y, false); shine(l.x, l.y - 0.03, l.z, 0.07, 3.6, 0); });
  // From the hall, through the glass.
  shine(w.x0 + 0.1, Y + 1.6, WINDOW.z, 0.4, 0.8, 1);

  // --- the hall
  const h = A.hall;
  TUBES.forEach((t, i) => {
    if (i === 0) hall.add(roll(dead(T.tubeLamp), -0.32), t.x, t.z, 0.1, Y + t.y - 0.24, false);
    else { hall.add(T.tubeLamp, t.x, t.z, 0, Y + t.y, false); shine(t.x, Y + t.y - 0.24, t.z, 0.3, i === 3 ? 4.6 : 3.8, 1); }
  });
  for (let x = -19.4; x > -36; x -= 2) hall.add(made('duct'), x, h.z1 - 0.24, 0, ceiling(3.75), false).add(made('cables'), x, h.z1, N, Y + 3.05, false);
  for (const x of [-19.6, -23.6]) hall.add(made('rail'), x, h.z1, N, Y, false);
  hall.add(made('gurney'), -24.0, 6.3, 0.04, Y).add(made('trolley'), -32.4, 6.3, N + 0.15, Y).add(made('drawers'), -34.6, h.z1 - 0.32, N, Y).add(T.speaker, h.x0, 5.9, E, Y + 3.2, false).add(T.clock, h.x1, 2.0, W, Y + 2.7, false).add(T.extinguisher, h.x1 - 0.1, 4.9, W, Y);
  hall.add(made('lining_out'), WAYS.out.x, WAYS.out.z, E, Y, 'exact').add(made('lamps'), h.x0, WAYS.out.z, E, Y + 2.72, false);
  for (const x of [-23, -31.4]) hall.add(made('drain'), x, 3.6, 0, Y, false);
  // What stood in front of the others. It did them no good.
  const machine = (x: number, z: number, yaw: number, lean: number): void => { hall.add(over(pitch(lift(merge(made('gun_stand_bare'), made('gun')), PORT.y, -0.62), lean)), x, z, yaw, Y); };
  machine(CELLS.diamonds.x - 1.2, 3.4, 0.5, 1.45); machine(CELLS.clubs.x - 0.4, 3.2, -0.7, 1.5); machine(CELLS.hearts.x - 0.8, 3.2, 0.2, 1.42);

  // --- the cells
  const broken: Mesh[] = [], glint: Mesh[] = [];
  for (const [i, s] of SUITS.entries()) {
    const { x } = CELLS[s], lot = lots[s], z = CELL.glass;
    hall.add(made(`sign_${s}`), x, h.z0, S, Y + 3.2, false);
    lot.add(made('front'), x, z, S, Y, false).add(made('drain'), x + 0.2, -0.6, 0, Y, false);
    for (const [a, b, t] of [[-1.55, -1.49, 2.7], [0.42, 0.48, 2.7], [1.5, 1.55, 2.7], [-1.49, 0.42, 0.07]] as const) lot.solid.push(brick(x + a, x + b, Y, Y + t, z - 0.05, z + 0.05, RAW, 0));
    if (s === 'spades') continue;
    const fixed = teeth(...FIXED, 11 + i * 97), out_ = splinters(x, h.z0, 330, 1000 * i + 5);
    broken.push(set(fixed.glass, x, z, 0, Y)); lot.add(fixed.edge, x, z, 0, Y, false); glint.push(out_);
    lot.add(dead(made('cell_light')), x, -1, 0, Y + CELL.h, false);
    // Enough of the hall gets in to see by.
    if (s !== 'hearts') shine(x, Y + 2.5, 0, 0.5, 1.5, 1);
  }
  const { diamonds, clubs, hearts, spades } = lots, back = CELL.z0;
  // Their doors: one has been pushed out of its rail, one is not there, one lies in the hall.
  const door = (seed: number): Mesh => { const t = teeth(...SLIDING, seed); return merge(made('slide'), t.edge); };
  hall.add(pitch(door(31), -0.13), CELLS.diamonds.x + 0.62, 1.62, 0.16, Y, false).add(over(pitch(door(57), E - 0.02)), CELLS.hearts.x + 0.9, 1.7, 0.5, Y, false);
  // The first: it has grown on the floor, the wall and the ceiling, and some of it went with whoever it was.
  const d = CELLS.diamonds.x, onWall = (m: Mesh): Mesh => pitch(m, E), under = (m: Mesh): Mesh => pitch(m, N);
  diamonds.add(made('crystals_a'), d - 0.75, -2.1, 0.4, Y).add(made('crystals_b'), d - 1.5, -0.9, 1.9, Y).add(made('crystals_b'), d + 0.7, back + 0.35, 2.4, Y).add(onWall(made('crystals_a')), d - 0.2, back, 0, Y + 1.7, false).add(onWall(made('crystals_b')), d + 1.0, back, 0, Y + 2.2, false).add(onWall(made('crystals_b')), d - CELL.half, -1.7, E, Y + 1.35, false).add(under(made('crystals_a')), d - 0.6, -1.9, 0.7, Y + CELL.h, false).add(made('crystals_c'), d + 0.35, -0.4, 0.2, Y, false);
  diamonds.add(over(roll(made('bunk_bare'), 1.9)), d + 1.05, -1.7, 1.15, Y);
  ([[-0.1, 1.9, 'c'], [-1.6, 3.0, 'd'], [-3.6, 3.7, 'c'], [-5.4, 3.3, 'd'], [-7.9, 4.3, 'd'], [-10.2, 4.0, 'c'], [-12.4, 4.5, 'd'], [-14.4, 4.2, 'd'], [-14.9, 4.75, 'c']] as const).forEach(([x, z, k], i) => hall.add(made(`crystals_${k}`), d + x, z, i * 2.3, Y, false));
  out.add(made('crystals_c'), -37.6, 3.5, 1, Y, false).add(made('crystals_d'), -39.2, 4.4, 2, Y, false).add(onWall(made('crystals_c')), -39.8, A.out.z0, 0, Y + 1.1, false).add(made('crystals_b'), -41.8, 3.45, 2, Y, false);
  // The second: from under the floor.
  const c = CELLS.clubs.x;
  clubs.add(made('vines'), c, back, 0, Y, false).add(made('heave'), c - 0.7, back + 0.55, 0, Y).add(over(pitch(made('bunk_bare'), -0.5)), c + 0.8, -2.2, -0.35, Y);
  // The third: held down, until it was not.
  const v = CELLS.hearts.x;
  hearts.add(made('bunk'), v - 0.1, -1.35, 0, Y).add(made('straps'), v - 0.1, -1.35, 0, Y, false).add(made('heart_light'), v - 0.1, -1.35, 0, Y + CELL.h, false).add(T.speaker, v + 0.9, back, S, Y + 2.4, false);
  shine(v - 0.1, Y + CELL.h - 0.13, -1.35, 0.09, 5, 3);
  // The last. Its glass never broke: whoever it was went another way, and not so long ago.
  const p = CELLS.spades.x;
  spades.add(made('bunk_bare'), p - 0.45, back + 0.42, 0, Y).add(made('gown'), p - 0.75, -1.15, 0.5, Y, false).add(made('cuffs'), p + 0.05, -0.75, 0.9, Y, false).add(over(pitch(made('stool'), 1.35)), p + 1.3, -0.35, 2.1, Y).add(roll(T.speaker, 0.3), p - 0.3, back, S, Y + 2.4, false);
  spades.add(made('cuts_a'), p - CELL.half, -1.2, E, Y, false).add(made('cuts_b'), p + 1.15, back, S, Y, false).add(pitch(lift(slab(), CUT.long * 0.97), -0.2), p + CUT.x + 0.1, back + 0.52, -0.12, Y).add(rubble(p + CUT.x, CUT.z), 0, 0, 0, 0, false);
  spades.add(made('cell_light'), p - 0.1, -0.2, 0, Y + CELL.h, false).add(roll(dead(made('cell_light')), 0.42), p - 0.35, -2, 0, Y + CELL.h - 0.16, false);
  for (const s of [-1, 1]) shine(p - 0.1 + s * 0.2, Y + CELL.h - 0.1, -0.2, 0.25, 4.2, 2);

  // --- what has come down across the hall
  hall.seen.push(heap(0.12)); hall.solid.push(brick(FALL.x - 0.5, FALL.x + 0.5, Y, h.top, h.z0, h.z1, RAW, 0), heap(0.45));
  for (let i = 0; i < 120; i++) {
    // Pieces of ceiling lie on it as they fell, the larger ones further down.
    const r = (k: number): number => random(i * 13.7 + k), s = i % 2 ? 1 : -1, big = i < 34, u = r(1) ** 0.7, z = h.z0 + 0.3 + (h.z1 - h.z0 - 0.6) * r(6), x = FALL.x + s * (0.25 + 1.75 * u), up = heapAt(x, z), e = 0.1, lean = Math.atan2(heapAt(x + e, z) - heapAt(x - e, z), 2 * e);
    if (up < 0.02 && (r(8) > 0.4 || big) || up > 4.1 || (z < h.z0 + 1 && up < 0.02)) continue;
    const a = big ? 0.5 + 0.6 * r(2) : 0.08 + 0.2 * r(2), l = big ? 0.4 + 0.7 * r(3) : 0.08 + 0.22 * r(3), thick = big ? 0.08 : 0.03 + 0.05 * r(9);
    hall.seen.push(set(roll(pitch(set(brick(-a / 2, a / 2, -thick, thick, -l / 2, l / 2, RAW, 0.01, 0.3), 0, 0, 3 * r(7)), 0.7 * (r(4) - 0.5)), lean * (big ? 0.8 : 1) + 0.6 * (r(5) - 0.5)), x, z, 0, Y + up + thick * 0.4));
  }
  for (let i = 0; i < 9; i++) { const r = (k: number): number => random(i * 5.9 + k + 400), s = i % 2 ? 1 : -1, z = h.z0 + 0.5 + 4.6 * r(1), y = Y + 1.2 + 2.6 * r(2); hall.seen.push(pipe([[FALL.x, y + 0.2, z], [FALL.x + s * 0.55, y, z + 0.1], [FALL.x + s * (0.9 + 0.3 * r(3)), y - 0.15 - 0.5 * r(4), z + 0.5 * (r(5) - 0.5)]], 0.011, { color: '#6a4632', pattern: 9 }, 6)); }

  // --- where the beds are
  const { ward, archive, pit, ring } = lots, q = A.ward, beds = [7.6, 8.75, 9.9, 11.05] as const, plate = (s: Suit): Mesh => set(made(`sign_${s}`), 0, 0, 0, 0, 0.5);
  hall.add(made('lining_hall'), WAYS.ward.x, WAYS.ward.z, S, Y, 'exact').add(made('lining_hall'), WAYS.back.x, WAYS.back.z, S, Y, 'exact');
  SUITS.forEach((s, i) => { ward.add(made(s === 'hearts' ? 'bunk' : 'bunk_bare'), q.x1 - 1.05, beds[i]!, N, Y).add(plate(s), q.x1, beds[i]!, W, Y + 1.5, false); });
  ward.add(made('crystals_c'), q.x1 - 0.5, beds[0] + 0.05, 0.3, Y + 0.44, false).add(made('crystals_d'), q.x1 - 1.2, beds[0] - 0.12, 2, Y + 0.45, false).add(made('crystals_d'), q.x1 - 0.35, beds[0] + 0.7, 1, Y, false).add(made('deep_sprout'), q.x1 - 1.1, beds[1], 0.4, Y + 0.46, false).add(set(made('cuts_b'), 0, 0, 0, 0, 0.5), q.x1, beds[3] + 0.1, W, Y - 0.1, false);
  // Five chairs, and four of them have been sat on.
  const T5 = { x: -23.6, z: 9.2 }; ward.add(made('deep_table'), T5.x, T5.z, 0, Y).add(T.chair, T5.x, T5.z + 0.62, N, Y);
  for (let i = 1; i < 5; i++) { const a = (i * 2 * Math.PI) / 5 + Math.PI / 2, far = 0.95 + 0.14 * random(i * 3); ward.add(i === 3 ? over(pitch(T.chair, -1.52)) : T.chair, T5.x + Math.cos(a) * far, T5.z + Math.sin(a) * far, Math.atan2(-Math.cos(a), -Math.sin(a)) + 0.6 * (random(i * 7) - 0.5), Y); }
  ward.add(T.drawings, -23.9, q.z0, S, Y + 1.5, false).add(made('deep_heights'), -23.45, q.z1, N, Y, false).add(T.hooks, q.x0, 9.6, E, Y, false).add(T.radiator, -20.2, q.z1 - 0.1, N, Y + 0.02).add(T.speaker, -19.8, q.z1, N, Y + 2.35, false).add(T.sideTable, -20.1, q.z0, S, Y).add(made('gown'), q.x0 + 0.7, 8.6, 2, Y, false).add(T.shelves(4), q.x0, 11, E, Y);
  ward.add(pitch(made('sheet_table'), E), -22.55, q.z0 + 0.012, S, Y + 1.45, false).add(made('lining_hall'), WAYS.gallery.x, WAYS.gallery.z, S, Y, 'exact');

  // --- the hole
  const g = A.gallery, bottom = A.pit, rail = (pts: [number, number, number][]): Mesh => merge(...[0.55, 1.02].map((y) => pipe(pts.map(([x, b, z]): [number, number, number] => [x, b + y, z]), 0.021, STEEL, 10)));
  pit.add(rail([[g.x0, Y, g.z1 - 0.06], [-22.46, Y, g.z1 - 0.06], [-22.46, Y, FLIGHT.from], [-22.46, PIT + 0.1, FLIGHT.from + (FLIGHT.steps - 0.6) * FLIGHT.one]]), 0, 0, 0, 0, false);
  for (let x = g.x0 + 0.5; x < -22.4; x += 1.5) pit.add(pipe([[x, Y, g.z1 - 0.06], [x, Y + 1.02, g.z1 - 0.06]], 0.018, STEEL, 8), 0, 0, 0, 0, false);
  for (let i = 0; i < FLIGHT.steps; i += 4) { const z = FLIGHT.from + (i + 0.5) * FLIGHT.one, y = Y - FLIGHT.rise * (i + 1); pit.add(pipe([[-22.46, y - 0.02, z], [-22.46, y + 1.1, z]], 0.018, STEEL, 8), 0, 0, 0, 0, false); }
  pit.solid.push(brick(g.x0, -22.4, Y, Y + 1.1, g.z1 - 0.1, g.z1 - 0.02, RAW, 0), ...Array.from({ length: FLIGHT.steps - 1 }, (_, i) => { const y = Y - FLIGHT.rise * (i + 1), z = FLIGHT.from + FLIGHT.one * i; return brick(-22.5, -22.42, Math.max(PIT, y - 0.3), y + 1.2, z, z + FLIGHT.one, RAW, 0); }));
  // What holds the walls apart: ribs, and a beam over each pair.
  for (const z of [16, 19.2]) { pit.add(brick(g.x0, g.x0 + 0.34, PIT, g.top - 0.4, z - 0.22, z + 0.22, RAW, 0.015, 0.4), 0, 0, 0, 0); pit.add(brick(g.x0, -21, g.top - 0.45, g.top, z - 0.22, z + 0.22, RAW, 0.015, 0.4), 0, 0, 0, 0, false); }
  for (const x of [-31.4, -26, -23.6]) pit.add(brick(x - 0.22, x + 0.22, PIT, g.top, bottom.z1 - 0.3, bottom.z1, RAW, 0.015, 0.4), 0, 0, 0, 0);
  for (let x = -32; x < -21.5; x += 2) pit.add(made('duct'), x, g.z0 + 0.3, 0, g.top - 0.35, false).add(made('cables'), x, bottom.z1, N, Y - 0.4, false);
  DEEP_TUBES.forEach((t) => { pit.add(pipe([[t.x - 0.5, g.top, t.z], [t.x - 0.5, g.top - 1.2, t.z]], 0.006, STEEL, 5), 0, 0, 0, 0, false).add(pipe([[t.x + 0.5, g.top, t.z], [t.x + 0.5, g.top - 1.2, t.z]], 0.006, STEEL, 5), 0, 0, 0, 0, false).add(T.tubeLamp, t.x, t.z, 0, g.top - 1.2, false); shine(t.x, g.top - 1.44, t.z, 0.3, 16, 1); });
  // Each had a quarter of the floor. The middle was for nobody.
  const M = { x: -27.6, z: 18.2 }; pit.add(made('deep_mark'), M.x, M.z, 0, PIT, false);
  pit.add(set(made('crystals_a'), 0, 0, 0, 0, 1.7), -23.6, 15.2, 0.4, PIT).add(set(made('crystals_b'), 0, 0, 0, 0, 1.6), -24.9, 14.5, 2, PIT).add(onWall(set(made('crystals_a'), 0, 0, 0, 0, 1.5)), -25.6, g.z1, 0, PIT + 2.4, false).add(made('crystals_c'), -25.2, 16.4, 1, PIT, false).add(onWall(set(made('crystals_b'), 0, 0, 0, 0, 1.5)), -25.5, g.z1, 0, PIT + 2.5, false);
  pit.add(made('vines'), g.x0, 14.9 + 0.3, E, PIT, false).add(made('heave'), g.x0 + 0.75, 15.0, 0, PIT).add(set(made('vines'), 0, 0, 0, 0, 1.25), -30.6, g.z1, S, PIT, false);
  pit.add(set(made('cuts_a'), 0, 0, 0, 0, 1.9), -24.5, bottom.z1, N, PIT + 0.2, false).add(set(made('cuts_b'), 0, 0, 0, 0, 2.2), -22.3, bottom.z1, N, PIT - 0.8, false).add(set(made('cuts_a'), 0, 0, 0, 0, 1.6), -22.4, 17.5, W, PIT - 0.2, false);
  pit.add(made('deep_ripple'), g.x0, 21, E, PIT + 1.75, false);
  const fallen = (x: number, z: number, yaw: number, lean: number): void => { pit.add(over(pitch(lift(merge(made('gun_stand_bare'), made('gun')), PORT.y, -0.62), lean)), x, z, yaw, PIT); };
  fallen(-31.4, 20.4, 1.9, 1.45); fallen(-24.9, 17.4, 3.4, 1.5);
  // Its door went the same way as whoever it was: into the room behind.
  ring.add(set(made('lining_out'), 0, 0, S), WAYS.ring.x, WAYS.ring.z, 0, PIT, 'exact').add(over(pitch(made('out_a'), E - 0.03)), WAYS.ring.x + 0.9, 24.6, 0.35, PIT, false).add(roll(made('out_b'), 0.05), WAYS.ring.x + 0.86, WAYS.ring.z + 0.16, -1.9, PIT);

  // --- the bottom of it all
  const r0 = A.ring; ring.add(made('sign_hearts'), r0.x1, WAYS.stacks.z, W, PIT + 2.72, false);
  ring.add(made('deep_ring'), RING.x, RING.z, 0, PIT + RING.y, false).add(over(pitch(made('deep_piece'), 1.4)), RING.x + 1.9, RING.z - 1.4, 0.8, PIT).add(set(made('deep_prints'), 0, 0, N), RING.x + 0.1, RING.z - 3.45, 0, PIT, false).add(made('deep_folded'), RING.x - 1.9, RING.z - 1.5, 0.5, PIT, false);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = 0.35 + i * 0.6, x = RING.x + s * 1.42 * Math.sin(a), y = PIT + RING.y - 1.42 * Math.cos(a); ring.solid.push(brick(x - 0.2, x + 0.2, i ? y - 0.45 : PIT, i ? y + 0.45 : PIT + 0.15, RING.z - 0.15, RING.z + 0.15, RAW, 0)); }
  ring.add(made('drawers'), r0.x1 - 0.32, 24, W, PIT).add(over(pitch(made('stool'), 1.35)), RING.x + 2.6, 25.4, 0.4, PIT).add(made('console'), r0.x0 + 0.4, 27.4, E, PIT).add(made('heart_light'), RING.x, RING.z - 1.2, 0, r0.top, false).add(made('deep_ripple'), RING.x, r0.z1, N, PIT + 1.85, false);
  shine(RING.x, r0.top - 0.14, RING.z - 1.2, 0.09, 8, 3);
  for (let x = -32; x < -25; x += 2) ring.add(made('cables'), x, r0.z1, N, PIT + 3.7, false);

  // --- what was written down
  const f = A.archive, files = made('drawers_shut');
  for (let i = 0; i < 4; i++) archive.add(i === 1 ? made('drawers') : files, f.x1 - 0.32, 7.5 + i * 0.5, W, Y);
  archive.add(files, -28.6, f.z1 - 0.32, N, Y).add(files, -28.1, f.z1 - 0.32, N, Y).add(made('drawers_heart'), -27.6, f.z1 - 0.32, N, Y).add(files, -27.1, f.z1 - 0.32, N, Y);
  // One that is for nobody, by itself.
  archive.add(made('drawers_blank'), f.x0 + 0.32, 8.1, E, Y);
  archive.add(T.shelves(5), f.x0, 9.6, E, Y).add(T.shelves(4), f.x0, 10.85, E, Y).add(T.teacherDesk, -28.2, 9.6, E, Y).add(T.chair, -29, 9.7, E + 0.4, Y).add(made('folders'), -28.1, 9.2, 1.4, Y + 0.77, false).add(made('reels'), -27.95, 10.05, -E, Y + 0.77, false).add(T.speaker, -27.4, f.z0, S, Y + 2.25, false).add(T.bin, -27.6, 10.6, 0, Y).add(made('lining_hall'), WAYS.archive.x, WAYS.archive.z, S, Y, 'exact');
  // Somebody has been through it before, in a hurry.
  for (let i = 0; i < 16; i++) { const a = (k: number): number => random(i * 3.3 + k + 90); archive.add(i % 4 ? made('sheet_table') : made('folders'), -29.6 + 2.2 * (a(1) - 0.3), 8 + 3.4 * a(2), a(3) * 6, Y + 0.002 * i, false); }

  // On a wall here and there, a needle that has stopped.
  SEEKERS.slice(0, ABOVE).forEach((k, i) => { (i === 0 ? watch : i === 3 ? pit : hall).add(found('seek'), k.x, k.z, k.yaw, k.y, false); });

  DEEP_LAMPS.forEach((l) => {
    const lot = l.y < DOWN - 3 ? (l.z > 22.4 ? ring : pit) : l.on === 'wall' ? pit : l.x > -26 ? ward : archive;
    if (l.on === 'cord') { lot.add(T.made('pendant_green'), l.x, l.z, 0, l.y, false); shine(l.x, l.y - 0.03, l.z, 0.07, l.x > -26 ? 9 : 7, 0); return; }
    const s = l.x > -26 ? -1 : 1; lot.add(made('wall_lamp'), l.x, l.z, s > 0 ? E : W, l.y, false); shine(l.x + s * 0.13, l.y, l.z, 0.09, 4.6, 0);
  });

  // --- the way out, as far as it goes
  out.add(made('roots'), -39.6, 4, 0, Y + 2.5, false).add(made('wall_lamp'), -37.2, A.out.z1, N, Y + 1.95, false);
  shine(-37.2, Y + 1.95, A.out.z1 - 0.1, 0.09, 2.6, 0);

  const names = Object.keys(lots) as Shell[], coarse = shells(50);
  const third = (x: number): string => (x > -24.4 ? 'a' : x > -30.2 ? 'b' : 'c');
  const statics: GlbNode[] = [...names.map((n) => ({ name: `shell_${n}`, mesh: seen[n] })), ...names.flatMap((n) => lots[n].split((x) => `set_${n === 'hall' ? `hall_${third(x)}` : n}`, FAIR)), { name: 'splinters', mesh: merge(...glint) }];
  const last = { x: p + PORT.x, y: Y + PORT.y }, whole = teeth(...FIXED, 613), slid = teeth(...SLIDING, 811), leaf = (n: string, way: { x: number; z: number; half: number }): GlbNode => ({ name: n, mesh: set(made(n), way.x, way.z, E, Y), pivot: [way.x, Y, way.z - (way.half - 0.012)], error: FAIR });
  const slide: [number, number, number] = [p + 0.45, Y, CELL.glass + 0.075];
  const heavy = (n: string, s: 1 | -1): GlbNode => { const z = WAYS.out.z + s * WAYS.out.half; return { name: n, mesh: set(made(n), WAYS.out.x, z, E, Y), pivot: [WAYS.out.x, Y, z], error: FAIR }; };
  return {
    statics, lights: LIGHTS,
    moving: [
      leaf('leaf_watch', WAYS.watch), leaf('leaf_hall', WAYS.hall), heavy('out_a', 1), heavy('out_b', -1),
      { name: 'slide', mesh: set(made('slide'), slide[0], slide[2], 0, Y), pivot: slide, error: FAIR }, { name: 'slide_glass', mesh: set(pane(SLIDING), slide[0], slide[2], 0, Y), pivot: slide },
      { name: 'pane', mesh: set(pane(FIXED), p, CELL.glass, 0, Y) }, { name: 'broken', mesh: merge(...broken) },
      // What the last front will look like.
      { name: 'after_glass', mesh: merge(set(whole.glass, p, CELL.glass, 0, Y), set(slid.glass, slide[0], slide[2], 0, Y)) }, { name: 'after', mesh: merge(set(whole.edge, p, CELL.glass, 0, Y), set(slid.edge, slide[0], slide[2], 0, Y), splinters(p, h.z0, 360, 7001), set(pitch(made('port'), E), p - 0.35, h.z0 + 1.1, 0, Y + 0.031)) },
      { name: 'port', mesh: set(made('port'), last.x, CELL.glass, 0, last.y) },
      { name: 'window_glass', mesh: brick(WINDOW.x - 0.004, WINDOW.x + 0.004, Y + WINDOW.y0 + 0.05, Y + WINDOW.y1 - 0.05, WINDOW.z - WINDOW.half + 0.05, WINDOW.z + WINDOW.half - 0.05, GLASS, 0, 0.6) },
      { name: 'gun', mesh: set(made('gun'), last.x, CELL.glass, 0, last.y), pivot: [last.x, last.y, CELL.glass], error: FAIR }, { name: 'gun_stand', mesh: set(made('gun_stand'), last.x, CELL.glass, 0, last.y), pivot: [last.x, Y, CELL.glass + 0.62], error: FAIR },
      ...SUITS.map((s, i): GlbNode => { const z = WAYS.out.z - (-0.45 + 0.3 * i); return { name: `lamp_${s}`, mesh: set(made(`lamp_${s}`), h.x0, z, E, Y + 2.72) }; }),
      ...SEEKERS.slice(0, ABOVE).map((k, i): GlbNode => ({ name: `seek_${i}`, mesh: set(found('seek_needle'), k.x, k.z, k.yaw, k.y), pivot: [k.x, k.y, k.z] })),
      { name: 'sheet_heart', mesh: set(made('sheet_table'), -28.42, 9.62, E + 0.1, Y + 0.771) },
      { name: 'sheet', mesh: set(made('sheet_table'), -14.35, w.z0 + 0.55, 0.12, Y + 0.771) },
    ],
    solids: [
      { name: 'shell', mesh: merge(...names.map((n) => coarse[n])) }, { name: 'set', mesh: merge(...names.flatMap((n) => lots[n].solid), boxed(brick(WINDOW.x - 0.03, WINDOW.x + 0.03, Y + WINDOW.y0, Y + WINDOW.y1, WINDOW.z - WINDOW.half, WINDOW.z + WINDOW.half, GLASS, 0))) },
      { name: 'gun', mesh: brick(last.x - 0.3, last.x + 0.3, Y, Y + 1.6, CELL.glass + 0.12, CELL.glass + 1.05, RAW, 0) },
    ],
  };
};
