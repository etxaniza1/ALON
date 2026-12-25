import { AREAS, CELL, CELLS, DOWN, FILL, LAMPS, PORT, STAIRS, SUITS, TUBES, WAYS, WINDOW, type Area, type Suit } from '../../src/world/lab/layout.ts';
import type { BakeLight } from './bake.ts';
import { crafted } from './crafted.ts';
import type { GlbNode } from './glb.ts';
import { Lot, boxed, lift, set } from './kit.ts';
import { emptyMesh, linear, merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, pipe, pitch, roll, sheetY, wallFace, type Hole } from './solid.ts';

/** Under the cellar: stairs, a room with a window, and four cells behind it. */
const made = crafted('lab.bin.gz');
/** What the machine throws. */
export const steelBall = made('ball_steel');

// Patterns of its own: 7 its walls, tiled as high as one can reach, 8 its floor, 10 what is only concrete, 11 earth. See `kind` in src/rendering/corridorMaterial.ts
const WALL: Look = { color: '#ffffff', pattern: 7 }, FLOOR: Look = { color: '#ffffff', pattern: 8 }, RAW: Look = { color: '#9b9a92', pattern: 10 }, EARTH: Look = { color: '#4a3a2b', pattern: 11 };
const STEEL: Look = { color: '#8d9896', pattern: 18, gloss: 0.6 }, GREEN: Look = { color: '#a9cbbd', gloss: 1 }, GLASS: Look = { color: '#ffffff', pattern: 15 };
/** How far a surface may be moved to save triangles, in metres. */
const FAIR = 0.001;
const S = 0, N = Math.PI, E = Math.PI / 2, W = -E;
const random = (n: number): number => Math.abs(Math.sin(n * 127.1 + 11.7) * 43758.5453) % 1;

const LIGHTS: BakeLight[] = [];
const shine = (x: number, y: number, z: number, r: number, power: number, channel: number): void => { LIGHTS.push({ p: [x, y, z], r, power, channel, down: false }); };

type Side = 'x0' | 'x1' | 'z0' | 'z1';
const room = (a: Area, floor: Look, walls: Look, holes: Partial<Record<Side, Hole[] | null>>, step: number, ceiling: Look): Mesh => {
  const out = [sheetY(a.x0, a.x1, a.z0, a.z1, a.y, 1, floor, step), sheetY(a.x0, a.x1, a.z0, a.z1, a.top, -1, ceiling, step)];
  const face = (side: Side, axis: 'x' | 'z', c: number, dir: 1 | -1, lo: number, hi: number): void => { const h = holes[side]; if (h !== null) out.push(wallFace(axis, c, dir, lo, hi, a.y, a.top, walls, h ?? [], step)); };
  face('z0', 'x', a.z0, 1, a.x0, a.x1); face('z1', 'x', a.z1, -1, a.x0, a.x1); face('x0', 'z', a.x0, 1, a.z0, a.z1); face('x1', 'z', a.x1, -1, a.z0, a.z1);
  return merge(...out);
};
const gap = (at: number, half: number, h: number, y0 = 0): Hole => ({ a0: at - half, a1: at + half, y0: DOWN + y0, y1: DOWN + h });
type Shell = 'stairs' | 'watch' | 'hall' | 'out' | Suit;
const shells = (step: number): Record<Shell, Mesh> => {
  const w = WAYS, through = (x: { z: number; half: number; h: number }): Hole => gap(x.z, x.half, x.h), look = gap(WINDOW.z, WINDOW.half, WINDOW.y1, WINDOW.y0), fronts = SUITS.map((s) => gap(CELLS[s].x, CELL.front, CELL.frontH));
  const cell = (s: Suit): Mesh => merge(room(AREAS[s], FLOOR, WALL, { z1: [gap(CELLS[s].x, CELL.front, CELL.frontH)] }, step, RAW), jamb(CELLS[s].x, step));
  return {
    stairs: merge(room(AREAS.stairs, FLOOR, RAW, { x1: null, x0: [through(w.watch)] }, step, RAW), flight()),
    watch: merge(room(AREAS.watch, FLOOR, WALL, { x1: [through(w.watch)], x0: [through(w.hall), look] }, step, RAW), sill()),
    hall: room(AREAS.hall, FLOOR, WALL, { z0: fronts, x1: [through(w.hall), look], x0: [through(w.out)] }, step, RAW),
    out: room(AREAS.out, RAW, RAW, { x1: [through(w.out)] }, step, RAW),
    diamonds: cell('diamonds'), clubs: cell('clubs'), hearts: cell('hearts'), spades: cell('spades'),
  };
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
const splinters = (x: number, z: number, count: number, seed: number): Mesh => {
  const m = emptyMesh(), pale = linear('#c5dcd3');
  for (let i = 0; i < count; i++) {
    const r = (k: number): number => random(seed + i * 9.7 + k), far = 0.1 + 3 * r(1) ** 1.8, px = x + (r(2) - 0.5) * (2.6 + far * 0.7), pz = z + far, s = (0.012 + 0.075 * r(3) ** 3) * (1.2 - far * 0.2), a = r(4) * 6.3, tilt = 0.25 * (r(5) - 0.5), o = m.position.length / 3;
    for (const [q, k] of [[0, 1], [2 + r(6) * 0.8, 0.5 + r(7) * 0.6], [4.2 + r(8) * 0.7, 0.6 + r(9) * 0.5]] as const) { const c = Math.cos(a + q) * s * k, d = Math.sin(a + q) * s * k; m.position.push(px + c, DOWN + 0.004 + s * 0.12 + tilt * c, pz + d); m.normal.push(-tilt, 1, 0.2 * (r(10) - 0.5)); m.color.push(...pale.map((v) => v * (0.7 + 0.6 * r(11)))); m.misc.push(0, 0, 0, 1); }
    m.index.push(o, o + 2, o + 1, o, o + 1, o + 2);
  }
  return m;
};
/** The two panes of a front, in its own axes: the one that stays, and the one in its door. */
const FIXED = [-1.49, 0.42, 0.07, 2.61] as const, SLIDING = [0.035, 1.025, 0.075, 2.565] as const;
const pane = ([x0, x1, y0, y1]: readonly [number, number, number, number]): Mesh => brick(x0, x1, y0, y1, -0.004, 0.004, GLASS, 0, 0.6);

/** Off: what no longer gives any light. */
const dead = (m: Mesh): Mesh => ({ ...m, misc: m.misc.map((v, i) => (i % 4 === 0 ? 0 : i % 4 === 3 && m.misc[i - 3]! > 0 ? 0.8 : v)), color: m.color.map((v, i) => (m.misc[Math.floor(i / 3) * 4]! > 0 ? v * 0.42 : v)) });
/** Turned over on its side, resting on the floor again. */
const over = (m: Mesh): Mesh => { let low = Infinity; for (let i = 1; i < m.position.length; i += 3) low = Math.min(low, m.position[i]!); return lift(m, -low); };

/** Earth that has come in: from the floor at `x1` up to the ceiling at `x0`. */
const fill = (): Mesh => {
  const { x0, z0, z1, y, top } = AREAS.out, x1 = FILL, m = emptyMesh(), nx = 22, nz = 14, h = (u: number, v: number): number => { const bump = 0.16 * Math.sin(u * 13 + v * 5) + 0.12 * Math.sin(v * 17 - u * 9) + 0.1 * random(Math.round(u * nx) * 31 + Math.round(v * nz) * 7); return Math.min(top - y, Math.max(-0.02, (1 - u) ** 0.75 * (top - y) * 1.12 + bump * (1 - Math.abs(2 * u - 1) ** 3) - 0.02)); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / nz, e = 0.03, L = x1 - x0, Z = z1 - z0, dx = (h(u + e, v) - h(u - e, v)) / (2 * e * L), dz = (h(u, v + e) - h(u, v - e)) / (2 * e * Z), l = Math.hypot(dx, 1, dz);
    m.position.push(x0 + u * L, y + h(u, v), z0 + v * Z); m.normal.push(-dx / l, 1 / l, -dz / l); m.color.push(...linear(EARTH.color)); m.misc.push(0, 0, 11 / 255, 0);
    if (i < nx && j < nz) { const a = j * (nx + 1) + i; m.index.push(a, a + nx + 1, a + nx + 2, a, a + nx + 2, a + 1); }
  }
  return m;
};

// ---------------------------------------------------------------- where it all goes

export interface LabParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildLab = (): LabParts => {
  const A = AREAS, seen = shells(0.35), lots = { stairs: new Lot(), watch: new Lot(), hall: new Lot(), out: new Lot(), diamonds: new Lot(), clubs: new Lot(), hearts: new Lot(), spades: new Lot() }, { stairs, watch, hall, out } = lots;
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
  for (const x of [-19.6, -21.6, -23.6, -25.6]) hall.add(made('rail'), x, h.z1, N, Y, false);
  hall.add(made('gurney'), -27.3, 6.25, 0.06, Y).add(made('trolley'), -31.3, 6.3, N + 0.15, Y).add(made('drawers'), -29.2, h.z1 - 0.32, N, Y).add(T.speaker, h.x0, 5.9, E, Y + 3.2, false).add(T.clock, h.x1, 2.0, W, Y + 2.7, false).add(T.extinguisher, h.x1 - 0.1, 4.9, W, Y);
  hall.add(made('lining_out'), WAYS.out.x, WAYS.out.z, E, Y, 'exact').add(made('lamps'), h.x0, WAYS.out.z, E, Y + 2.72, false);
  for (const x of [-23, -31.4]) hall.add(made('drain'), x, 3.6, 0, Y, false);
  // What stood in front of the others. It did them no good.
  const machine = (x: number, z: number, yaw: number, lean: number): void => { hall.add(over(pitch(lift(merge(made('gun_stand'), made('gun')), PORT.y, -0.62), lean)), x, z, yaw, Y); };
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
  out.add(made('crystals_c'), -37.6, 3.5, 1, Y, false).add(made('crystals_d'), -39.2, 4.4, 2, Y, false).add(onWall(made('crystals_c')), -39.8, A.out.z0, 0, Y + 1.1, false).add(made('crystals_b'), FILL - 0.15, 3.6, 2, Y + 0.35, false);
  // The second: from under the floor.
  const c = CELLS.clubs.x;
  clubs.add(made('vines'), c, back, 0, Y, false).add(made('heave'), c - 0.7, back + 0.55, 0, Y).add(over(pitch(made('bunk_bare'), -0.5)), c + 0.8, -2.2, -0.35, Y);
  // The third: held down, until it was not.
  const v = CELLS.hearts.x;
  hearts.add(made('bunk'), v - 0.1, -1.35, 0, Y).add(made('straps'), v - 0.1, -1.35, 0, Y, false).add(made('heart_light'), v - 0.1, -1.35, 0, Y + CELL.h, false).add(T.speaker, v + 0.9, back, S, Y + 2.4, false);
  shine(v - 0.1, Y + CELL.h - 0.13, -1.35, 0.09, 5, 3);
  // The last. Nobody has slept in it.
  const p = CELLS.spades.x;
  spades.add(made('bunk'), p - 0.45, back + 0.42, 0, Y).add(made('gown'), p - 0.2, back + 0.42, 0.06, Y + 0.485, false).add(made('cuffs'), p - 0.19, back + 0.40, 0.2, Y + 0.555, false).add(made('stool'), p + 1.35, back + 0.45, 0, Y).add(T.speaker, p + 0.6, back, S, Y + 2.4, false);
  for (const z of [-0.2, -2]) { spades.add(made('cell_light'), p, z, 0, Y + CELL.h, false); shine(p - 0.2, Y + CELL.h - 0.1, z, 0.25, 3.4, 2); shine(p + 0.2, Y + CELL.h - 0.1, z, 0.25, 3.4, 2); }

  // --- the way out, as far as it goes
  out.add(made('roots'), -39.6, 4, 0, Y + 2.5, false).add(made('wall_lamp'), -37.2, A.out.z1, N, Y + 1.95, false);
  shine(-37.2, Y + 1.95, A.out.z1 - 0.1, 0.09, 2.6, 0);
  const earth = fill();

  const names = Object.keys(lots) as Shell[], coarse = shells(50);
  const third = (x: number): string => (x > -24.4 ? 'a' : x > -30.2 ? 'b' : 'c');
  const statics: GlbNode[] = [...names.map((n) => ({ name: `shell_${n}`, mesh: seen[n] })), { name: 'earth', mesh: earth }, ...names.flatMap((n) => lots[n].split((x) => `set_${n === 'hall' ? `hall_${third(x)}` : n}`, FAIR)), { name: 'splinters', mesh: merge(...glint) }];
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
      { name: 'sheet', mesh: set(made('sheet_table'), -14.35, w.z0 + 0.55, 0.12, Y + 0.771) },
    ],
    solids: [
      { name: 'shell', mesh: merge(...names.map((n) => coarse[n]), earth) }, { name: 'set', mesh: merge(...names.flatMap((n) => lots[n].solid), boxed(brick(WINDOW.x - 0.03, WINDOW.x + 0.03, Y + WINDOW.y0, Y + WINDOW.y1, WINDOW.z - WINDOW.half, WINDOW.z + WINDOW.half, GLASS, 0))) },
      { name: 'gun', mesh: brick(last.x - 0.3, last.x + 0.3, Y, Y + 1.6, CELL.glass + 0.12, CELL.glass + 1.05, RAW, 0) },
    ],
  };
};
