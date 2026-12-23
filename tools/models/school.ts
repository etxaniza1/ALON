import { ALONE, AREAS, COATS, COLD, HILL, LAMPS, MAIN, PANES, PUPILS, SEATS, SLITS, SPARE, STAGE, STEPS, TABLES, TUBES, VIEWS, WAYS, YOURS, hill, type Area } from '../../src/world/school/layout.ts';
import type { BakeLight } from './bake.ts';
import { coat, paneSheet } from './corridor.ts';
import type { GlbNode } from './glb.ts';
import { Lot, ellipsoid, make, metal, set } from './kit.ts';
import { emptyMesh, linear, merge, type Look, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import * as T from './schoolThings.ts';
import { brick, pipe, pitch, roll, sheetY, shift, spin, surround, wallFace, type Hole } from './solid.ts';

/** Behind the last doors: a school round a yard, and in the yard a hill. */

const PAINT: Look = { color: '#ffffff', pattern: 1 }, PARQUET: Look = { color: '#ffffff', pattern: 2 }, TILED: Look = { color: '#ffffff', pattern: 4 }, RENDER: Look = { color: '#b3a583', pattern: 5 };
const RIM: Look = { color: '#6f7f77', gloss: 0.35 }, wood: Look = { color: C.wood, pattern: 6, gloss: 0.3 }, steel: Look = { color: metal, gloss: 1 }, white: Look = { color: '#eceade', gloss: 0.4 }, china: Look = { color: '#eeece4', gloss: 0.9 }, frost: Look = { color: '#f2f5f2', dayGlow: 1, pattern: 12 };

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

/** The house, as it is on its own hill, for somebody of the height of a hand. */
const smallHouse = (): Mesh => {
  const k = 12 * HILL.house, wall: Look = { color: '#e6dcbc' }, tile: Look = { color: '#8f3a2a' }, w = 0.42 * k, d = 0.34 * k, h = 0.3 * k, top = 0.27 * k, sl = Math.atan2(top, d + 0.03);
  const len = Math.hypot(top, d + 0.03) + 0.02, gable = emptyMesh(), col = linear(wall.color);
  for (const s of [-1, 1]) { const b = gable.position.length / 3; gable.position.push(s * w, h, -d, s * w, h, d, s * w, h + top * (d / (d + 0.03)), 0); for (let i = 0; i < 3; i++) { gable.normal.push(s, 0, 0); gable.color.push(...col); gable.misc.push(0, 0, 0, 0); } gable.index.push(...(s < 0 ? [b, b + 1, b + 2] : [b, b + 2, b + 1])); }
  const pane = (x: number, z: number): Mesh => merge(shift(brick(-0.035 * k, 0.035 * k, 0.11 * k, 0.2 * k, 0, 0.004, { color: '#ffd98a', lampGlow: 1 }, 0), x, 0, z), shift(surround(0.035 * k, 0.045 * k, 0.01, 0, 0.008, white, 0.001), x, 0.155 * k, z), brick(x - 0.002, x + 0.002, 0.11 * k, 0.2 * k, z, z + 0.006, white, 0));
  return merge(brick(-w, w, -0.12, h, -d, d, wall, 0.002), gable, ...[-1, 1].map((s) => shift(pitch(brick(-w - 0.03, w + 0.03, -0.006, 0.006, s < 0 ? -len : 0, s < 0 ? 0 : len, tile, 0.002), s * sl), 0, h + top + 0.004, 0)), brick(0.18 * k, 0.24 * k, h + 0.1 * k, h + 0.36 * k, -0.12 * k, -0.06 * k, { color: '#a4553d' }, 0.002),
    // Its door is blue, and is not quite shut.
    brick(-0.045 * k, 0.045 * k, 0, 0.165 * k, d - 0.002, d + 0.001, { color: '#0c0d10' }, 0), shift(set(brick(0, 0.085 * k, 0.002, 0.16 * k, -0.002, 0.003, { color: '#3f78b5', gloss: 0.3 }, 0.001), 0, 0, -0.7), -0.043 * k, 0, d + 0.002), shift(surround(0.045 * k, 0.0825 * k, 0.008, 0, 0.006, white, 0.001), 0, 0.0825 * k, d), brick(-0.07 * k, 0.07 * k, -0.02, 0.003, d, d + 0.05, { color: '#b5b0a2' }, 0.002),
    pane(-0.24 * k, d), pane(0.24 * k, d));
};
/** Glazed, and shut: the way everybody else came in. */
const mainDoors = (): Mesh => {
  const w = MAIN.half, h = MAIN.h, look: Look = { color: '#7d949e', gloss: 0.4 }, m = (x0: number, x1: number, y0: number, y1: number, b = 0.004, d = 0.03): Mesh => brick(x0, x1, y0, y1, -d, d, look, b);
  const post = [-w, -0.95, 0, 0.95, w];
  return merge(m(-w, w, h - 0.08, h, 0.004, 0.06), m(-w, w, 2.15, 2.25, 0.004, 0.06), ...post.map((x) => m(Math.max(-w, x - 0.045), Math.min(w, x + 0.045), 0, h, 0.004, x === 0 ? 0.03 : 0.06)), ...post.slice(1).flatMap((x, i) => { const a = post[i]! + 0.045, b = x - 0.045; return [m(a, b, 0, 0.3), m(a, b, 0.92, 1.02)]; }), brick(-w, w, 0.3, 2.15, -0.004, 0.004, frost, 0, 0.3), brick(-w, w, 2.25, h - 0.08, -0.004, 0.004, frost, 0, 0.3),
    ...[-0.13, 0.13].map((x) => pipe([[x, 0.98, 0.03], [x, 0.98, 0.08], [x, 1.36, 0.08], [x, 1.36, 0.03]], 0.013, steel, 10)),
    // A chain, twice round the handles, from this side.
    ...Array.from({ length: 9 }, (_, i) => { const x = -0.16 + i * 0.04, y = 1.1 - 0.05 * Math.sin((i / 8) * Math.PI), up = i % 2 ? 0.014 : 0; return pipe([[x - 0.02, y - up, 0.1], [x, y + 0.012 - up, 0.1 + up], [x + 0.025, y - up, 0.1], [x, y - 0.012 - up, 0.1 - up], [x - 0.02, y - up, 0.1]], 0.004, steel, 5); }), brick(-0.035, 0.035, 0.94, 1.02, 0.085, 0.115, { color: C.butter, gloss: 0.9 }, 0.006), pipe([[-0.02, 1.02, 0.1], [-0.02, 1.06, 0.1], [0.02, 1.06, 0.1], [0.02, 1.02, 0.1]], 0.006, steel, 6));
};
const mat = brick(-1.5, 1.5, 0, 0.012, -0.6, 0.6, { color: '#4a4238', pattern: 9 }, 0.004, 0.3);
/** Somebody has won something, every year. The plates have nothing on them. */
const cabinet = merge(brick(-1.1, 1.1, 0, 0.7, 0, 0.4, wood, 0.006, 0.3), ...[-1.1, 1.06].map((x) => brick(x, x + 0.04, 0.7, 2.05, 0, 0.4, wood, 0.004)), brick(-1.1, 1.1, 2.05, 2.1, 0, 0.42, wood, 0.006), brick(-1.06, 1.06, 0.7, 2.05, 0, 0.012, { color: '#8a7a5c' }, 0, 0.3), ...[1.14, 1.58].map((y) => brick(-1.06, 1.06, y, y + 0.016, 0.012, 0.34, { color: '#c9d6d2', gloss: 1 }, 0.001, 0.3)), ...[-0.36, 0.36].map((x) => brick(x - 0.012, x + 0.012, 0.7, 2.05, 0.375, 0.4, wood, 0.002)),
  ...Array.from({ length: 13 }, (_, i) => { if (i === 6) return emptyMesh(); const k = 0.8 + 0.5 * random(i + 3), y = [0.7, 1.156, 1.596][i % 3]!, x = -0.92 + (i % 5) * 0.46 + 0.06 * random(i); return set(merge(brick(-0.05, 0.05, 0, 0.05, -0.05, 0.05, { color: '#3b2a1e', gloss: 0.5 }, 0.004), shift(spin([[0.03, 0], [0.012, 0.02], [0.012, 0.06], [0.05, 0.1], [0.055, 0.17], [0.05, 0.17], [0.04, 0.11], [0, 0.08]], { color: i % 4 ? '#c9b05a' : '#c5c9cc', gloss: 1 }, 16), 0, 0.05, 0), ...[-1, 1].map((s) => pipe([[s * 0.05, 0.21, 0], [s * 0.085, 0.2, 0], [s * 0.08, 0.16, 0], [s * 0.035, 0.145, 0]], 0.004, { color: i % 4 ? '#c9b05a' : '#c5c9cc', gloss: 1 }, 5))), x, 0.19, i, y, k); }));
const globe = merge(pipe([[0, 0.42, 0], [0, 1, 0]], 0.008, steel, 6), spin([[0, -0.17], [0.08, -0.15], [0.14, -0.09], [0.165, 0], [0.14, 0.09], [0.08, 0.15], [0.05, 0.16]], { color: '#ffe9c4', lampGlow: 0.95 }, 20), spin([[0.055, 0.15], [0.06, 0.2], [0.012, 0.22], [0.012, 0.42]], steel, 14));
const shade = merge(pipe([[0, 0.2, 0], [0, 0.9, 0]], 0.006, { color: C.ink }, 5), spin([[0.24, 0], [0.21, 0.07], [0.08, 0.15], [0.05, 0.2], [0, 0.2]], { color: '#4f7a72', gloss: 0.7 }, 22), spin([[0, 0.13], [0.07, 0.13], [0.2, 0.066], [0.235, 0.001]], { color: '#efe9d8' }, 22), spin([[0, 0.0], [0.045, 0.02], [0.055, 0.06], [0.03, 0.11]], { color: '#ffe2b0', lampGlow: 1 }, 14));
/** A long table and its two benches, in one piece, as they come. */
const table = merge(brick(-1.15, 1.15, 0.7, 0.735, -0.38, 0.38, { color: '#d9d2bd', gloss: 0.5 }, 0.008, 0.25), surround(1.15, 0, 0, 0, 0.001, wood, 0), ...[-1, 1].map((s) => brick(-1.15, 1.15, 0.42, 0.45, s * 0.68 - 0.13, s * 0.68 + 0.13, wood, 0.008, 0.25)), ...[-0.85, 0.85].map((x) => merge(pipe([[x, 0.01, -0.72], [x, 0.4, -0.68], [x, 0.4, 0.68], [x, 0.01, 0.72]], 0.02, T.LEGS_BLUE, 8), pipe([[x, 0.4, -0.25], [x, 0.7, -0.25]], 0.018, T.LEGS_BLUE, 8), pipe([[x, 0.4, 0.25], [x, 0.7, 0.25]], 0.018, T.LEGS_BLUE, 8))));
const plate = spin([[0.06, 0], [0.07, 0.004], [0.115, 0.018], [0.118, 0.02], [0.112, 0.021], [0.068, 0.008], [0, 0.007]], china, 24);
const tumbler = spin([[0, 0.002], [0.026, 0.002], [0.032, 0.09], [0.03, 0.09], [0.024, 0.008], [0, 0.008]], { color: '#a9c4c0', gloss: 1 }, 16);
const fork = (x: number): Mesh => merge(brick(x - 0.004, x + 0.004, 0, 0.003, -0.02, 0.09, steel, 0.001), brick(x - 0.011, x + 0.011, 0, 0.003, -0.075, -0.02, steel, 0.001));
const place = merge(plate, shift(tumbler, 0.13, 0, -0.12), fork(-0.15), fork(0.15));
const soup = shift(spin([[0, 0.012], [0.085, 0.014]], { color: '#c08a3a', gloss: 1 }, 24), 0, 0, 0);
const counter = merge(brick(-2.4, 2.4, 0, 0.88, -0.35, 0.35, { color: '#b9c4bd', gloss: 0.4 }, 0.01, 0.3), brick(-2.45, 2.45, 0.88, 0.92, -0.4, 0.4, steel, 0.006, 0.3), ...[-0.42, -0.5, -0.58].map((z) => pipe([[-2.4, 0.8, z], [2.4, 0.8, z]], 0.013, steel, 8)), ...[-1.5, -0.5, 0.5, 1.5].map((x) => merge(shift(surround(0.36, 0.0, 0.02, 0, 0.012, steel, 0.002), x, 0.93, 0), brick(x - 0.36, x + 0.36, 0.92, 0.935, -0.22, 0.22, { color: '#4b5553', gloss: 1 }, 0.003))), ...Array.from({ length: 7 }, (_, i) => shift(plate, 2.1, 0.92 + i * 0.012, 0)));
/** Cloth from a rail, down to the boards. */
const curtain = (wide: number, tall: number, color: string): Mesh => {
  const m = emptyMesh(), n = Math.ceil(wide * 26), col = linear(color);
  for (let j = 0; j <= 8; j++) for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * wide, f = u * 21, y = (j / 8) * tall, w = 0.05 * (1.1 - 0.5 * (j / 8)); m.position.push(u, y, w * Math.sin(f) + 0.012 * Math.sin(f * 0.37 + y)); const g = -Math.cos(f) * w * 21, l = Math.hypot(g, 1); m.normal.push(g / l, 0, 1 / l); m.color.push(...col); m.misc.push(0, 0, 0, 0.1); if (i < n && j < 8) { const a = j * (n + 1) + i; m.index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } }
  return m;
};
const piano = merge(brick(-0.74, 0.74, 0.02, 1.22, -0.3, 0.04, { color: '#2c1d14', gloss: 0.7, pattern: 6 }, 0.012, 0.3), brick(-0.76, 0.76, 1.22, 1.25, -0.32, 0.07, { color: '#2c1d14', gloss: 0.8 }, 0.008), brick(-0.74, 0.74, 0.62, 0.68, 0.04, 0.32, { color: '#2c1d14', gloss: 0.8 }, 0.008), brick(-0.72, 0.72, 0.68, 0.715, 0.06, 0.31, { color: '#2c1d14', gloss: 0.8 }, 0.01), ...[-0.68, 0.68].map((x) => brick(x - 0.04, x + 0.04, 0, 0.62, 0.22, 0.3, { color: '#2c1d14', gloss: 0.7 }, 0.01)), brick(-0.3, 0.3, 0.84, 1.08, 0.045, 0.06, { color: '#3b281b', gloss: 0.6 }, 0.004), ...[-0.08, 0.08].map((x) => brick(x - 0.025, x + 0.025, 0.06, 0.075, 0.04, 0.16, { color: C.butter, gloss: 1 }, 0.004)));
/** Wall bars, for climbing up to nothing. */
const bars = merge(...[-0.45, 0.45].map((x) => brick(x - 0.02, x + 0.02, 0.1, 2.7, 0, 0.11, wood, 0.004, 0.3)), ...Array.from({ length: 14 }, (_, i) => pipe([[-0.45, 0.22 + i * 0.18, 0.08], [0.45, 0.22 + i * 0.18, 0.08]], 0.017, wood, 8)));

// ---------------------------------------------------------------- where it all goes

export interface SchoolParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildSchool = (): SchoolParts => {
  const A = AREAS, seen = shells(0.4), lots = { foyer: new Lot(), gallery: new Lot(), yard: new Lot(), class: new Lot(), canteen: new Lot(), hall: new Lot() }, { foyer, gallery, yard, class: lesson, canteen, hall } = lots;
  const S = 0, N = Math.PI, E = Math.PI / 2, W = -E; // The way a thing faces: from the south wall (low z) into the room, and so on.
  /** Lining for a way through a wall between two rooms, `at` its middle. */
  const lined = (lot: Lot, w: { x: number; z: number; across: 'x' | 'z'; half: number; h: number }, deep = 0.13, look = RIM): void => {
    const t = 0.09; lot.add(merge(brick(-w.half - t, -w.half, 0, w.h + t, -deep, deep, look, 0.006), brick(w.half, w.half + t, 0, w.h + t, -deep, deep, look, 0.006), brick(-w.half, w.half, w.h, w.h + t, -deep, deep, look, 0.006), brick(-w.half, w.half, 0, 0.008, -deep + 0.02, deep - 0.02, { color: metal, gloss: 0.9 }, 0.002)), w.x, w.z, w.across === 'z' ? 0 : E, 0, 'exact');
  };

  // --- where they came in
  const F = A.foyer;
  lined(foyer, WAYS.foyer, 0.12); lined(foyer, { ...WAYS.last, z: 37.36, half: WAYS.last.half + 0.1, h: WAYS.last.h + 0.62 }, 0.07);
  foyer.add(mainDoors(), F.x0 - 0.1, MAIN.z, E).add(mat, F.x0 + 1.1, MAIN.z, E, 0, false);
  for (const dz of [-1, 0, 1]) { shine(F.x0 + 0.25, 1.5, MAIN.z + dz * 1.1, 0.4, 3.4, 2); shine(F.x0 + 1.3, 1.1, MAIN.z + dz * 1.1, 0.4, 2, 2); }
  foyer.add(cabinet, F.x1, 41.4, W).add(T.bench, F.x1 - 0.24, 44, W).add(T.pot(), F.x0 + 0.5, 38, 0).add(T.pot(), F.x1 - 0.5, 38, 1.3).add(T.board, -48.4, F.z0, S, 1.6).add(T.clock, -45, F.z1, N, 3.45, false).add(T.speaker, -47.4, F.z0, S, 3.2, false).add(T.frame(0.42, 0.55, '#5d4c3a'), -42, F.z0, S, 1.75).add(T.extinguisher, -49.6, F.z1 - 0.1, N).add(T.sideTable, F.x0 + 0.02, 44.2, E).add(T.telephone, F.x0 + 0.17, 44.1, E, 0.745);
  for (const { x, z, y } of LAMPS.slice(0, 4)) { foyer.add(globe, x, z, 0, y, false); shine(x, y, z, 0.17, 5, 0); }

  // --- the gallery
  for (const w of [WAYS.yard, WAYS.canteen, WAYS.hall, WAYS.class]) lined(gallery, w);
  for (const { x, z, y, along } of TUBES) { gallery.add(T.tubeLamp, x, z, along === 'x' ? 0 : E, y, false); shine(x, y - 0.24, z, 0.3, 1.7, 1); }
  // The frames of what looks onto the yard, one through each hole, and what little there is of the glass.
  const light = (x: number, z: number, yaw: number, inX: number, inZ: number): void => { gallery.add(T.windowFrame(PANES.half, PANES.y0, PANES.y1, 0.2, false), x, z, yaw, 0, false); for (const d of [-0.5, 0.5]) shine(x + inX * 0.12 + (inX ? 0 : d), 1.7, z + inZ * 0.12 + (inZ ? 0 : d), 0.35, 1.9, 2); };
  for (const x of PANES.x) { light(x, A.south.z1, N, 0, -1); if (x !== WAYS.yard.x) light(x, A.north.z0, S, 0, 1); }
  for (const z of PANES.z) { light(A.west.x1, z, W, -1, 0); light(A.east.x0, z, E, 1, 0); }
  gallery.add(T.classLeaf(WAYS.yard.half / 2 - 0.005, 2.28, '#5f7a86'), WAYS.yard.x - WAYS.yard.half + 0.03, A.yard.z1 - 0.55, W).add(T.classLeaf(WAYS.yard.half / 2 - 0.005, 2.28, '#5f7a86'), WAYS.yard.x + WAYS.yard.half - 0.03, A.yard.z1 - 0.55, E);
  const w0 = A.west.x0, e1 = A.east.x1, n1 = A.north.z1, s0 = A.south.z0;
  // Pegs with coats on them, and under them the benches.
  for (const z of [52.1, 58.7]) gallery.add(T.hooks, w0, z, E).add(T.bench, w0 + 0.24, z, E);
  for (const x of [-40.4, -50.2]) gallery.add(T.hooks, x, n1, N).add(T.bench, x, n1 - 0.24, N);
  gallery.add(T.classDoor, w0, 55.4, E).add(T.classDoor, w0, 62, E).add(T.classDoor, e1, 50.6, W).add(T.classDoor, e1, 61, W).add(T.classDoor, -36.8, n1, N).add(T.classDoor, -53.6, n1, N);
  gallery.add(T.lockers(), -51.6, s0 + 0.21, S).add(T.lockers(3), -38.2, s0 + 0.21, S).add(T.drawings, e1, 47.4, W, 1.5).add(T.drawings, w0, 60.6, E, 1.5).add(T.board, e1, 58.6, W, 1.55).add(T.fountain, e1, 53, W).add(T.bin, e1 - 0.22, 54.2, 0).add(T.extinguisher, w0 + 0.1, 56.4, E).add(T.extinguisher, e1 - 0.1, 57.2, W).add(T.speaker, -35, s0, S, 2.7, false).add(T.speaker, -55, n1, N, 2.7, false).add(T.clock, -47, n1, N, 2.6, false).add(T.clock, e1, 63.8, W, 2.4, false);
  for (const x of [-51.2, -41.9]) gallery.add(T.radiator, x, A.north.z0 + 0.11, S); for (const z of [53.2, 58.4]) gallery.add(T.radiator, A.west.x1 - 0.11, z, W).add(T.radiator, A.east.x0 + 0.11, z, E);
  gallery.add(T.satchel('#8a4a3c'), w0 + 0.24, 52.7, E, 0.445).add(T.satchel('#46636e'), -40.9, n1 - 0.24, N, 0.445).add(T.shoes('#34505c'), w0 + 0.24, 58.2, W + 0.1, 0, false).add(T.shoes('#7c2f28'), w0 + 0.26, 59.1, W, 0, false).add(T.shoes('#4a4640'), -50.6, n1 - 0.24, 0.1, 0, false);

  // --- the yard
  yard.add(shift(smallHouse(), 0, hill(HILL.x, HILL.z) - 0.01, 0), HILL.x, HILL.z, HILL.turn, 0, true);
  const { yard: Y } = A;
  yard.add(merge(...[[Y.x0 - 0.2, Y.x1 + 0.2, Y.z0 - 0.2, Y.z0 + 0.04], [Y.x0 - 0.2, Y.x1 + 0.2, Y.z1 - 0.04, Y.z1 + 0.2], [Y.x0 - 0.2, Y.x0 + 0.04, Y.z0, Y.z1], [Y.x1 - 0.04, Y.x1 + 0.2, Y.z0, Y.z1]].map(([a, b, c, d]) => brick(a!, b!, Y.h, Y.h + 0.09, c!, d!, { color: '#9c9684' }, 0.01, 0.5))), 0, 0, 0, 0, false);
  // What was in the yard before: the hill has come up under it.
  const goal = merge(pipe([[-0.9, 0, 0], [-0.9, 2.9, 0]], 0.035, T.LEGS_BLUE, 10), pipe([[-0.9, 2.8, 0], [-0.55, 2.8, 0]], 0.025, T.LEGS_BLUE, 8), brick(-0.55, -0.52, 2.45, 3.2, -0.5, 0.5, { color: '#e4e0d2' }, 0.004), pipe(Array.from({ length: 17 }, (_, i) => [-0.29 + 0.22 * Math.cos((i / 16) * Math.PI * 2), 2.62, 0.22 * Math.sin((i / 16) * Math.PI * 2)] as const), 0.012, { color: '#b5482f' }, 6));
  yard.add(roll(goal, -0.13), -39.4, 51.6, N + 0.5, hill(-39.4, 51.6) - 0.06);
  yard.add(roll(T.bench, 0.1), -50.9, 52.2, E + 0.2, hill(-50.9, 52.2) - 0.05);

  // --- the class: everybody has gone home, and put up their chair, but one
  const K = A.class;
  PUPILS.forEach((p, i) => { lesson.add(T.desk, p.x, p.z, N + Math.sin(i * 5.3) * 0.02); if (p !== SPARE) lesson.add(roll(T.chair, Math.PI), p.x + Math.sin(i * 3.7) * 0.03, p.z + 0.12, N + Math.sin(i * 2.1) * 0.08, 0.76 + 0.45, true); });
  lesson.add(T.chair, SPARE.x, SPARE.z + 0.5, N).add(T.paper(-0.1), SPARE.x + 0.03, SPARE.z + 0.02, N, 0, false);
  lesson.add(T.blackboard, -60.8, K.z0, S).add(T.teacherDesk, -62.4, K.z0 + 1.2, S).add(T.register, -62.4, K.z0 + 1.15, -0.1, 0, false).add(roll(T.chair, 0), -62.4, K.z0 + 0.62, S).add(T.speaker, -60.8, K.z0, S, 2.7, false).add(T.clock, -58, K.z0, S, 2.55, false).add(T.shelves(4), -58.2, K.z1, N).add(T.shelves(5), -59.45, K.z1, N).add(T.drawings, -62.6, K.z1, N, 1.55).add(T.bin, -56.7, K.z0 + 0.4);
  lesson.add(T.classLeaf(WAYS.class.half - 0.01, WAYS.class.h - 0.01, '#8fa79a'), K.x1 - 0.1, WAYS.class.z + WAYS.class.half * 2 + 0.1, W - 0.06);
  VIEWS.z.forEach((z, i) => { lesson.add(T.windowFrame(VIEWS.half, VIEWS.y0, VIEWS.y1, 0.24), K.x0, z, E).add(paneSheet(VIEWS.half, VIEWS.y0, VIEWS.y1), K.x0 - 0.27, z, E, 0, false); if (i === 1) lesson.add(T.radiator, K.x0 + 0.11, z, E); for (const d of [-0.45, 0.45]) shine(K.x0 + 0.08, 1.75, z + d, 0.4, 5.5, 2); });
  for (const [x, z] of [[-62.4, 50.2], [-59, 50.2], [-62.4, 53.4], [-59, 53.4]] as const) { lesson.add(T.tubeLamp, x, z, 0, K.h, false); shine(x, K.h - 0.24, z, 0.3, 2.2, 1); }

  // --- the canteen: the table is laid
  const D = A.canteen;
  for (const [i, { x, z }] of TABLES.entries()) {
    canteen.add(table, x, z, 0); const lamp = LAMPS[4 + i]!; canteen.add(shade, lamp.x, lamp.z, 0, lamp.y, false); shine(lamp.x, lamp.y - 0.03, lamp.z, 0.07, 3.2, 0);
    for (const s of [-1, 1]) for (const dx of [-0.75, 0, 0.75]) canteen.add(place, x + dx, z + s * 0.23, s > 0 ? 0 : N, 0.736, false);
  }
  canteen.add(soup, YOURS.x, YOURS.z, 0, 0.738, false).add(counter, D.x1 - 1.1, 70.9, W).add(T.clock, D.x1, 70.9, W, 2.7, false).add(T.bin, D.x0 + 0.3, 66.6).add(T.radiator, D.x0 + 0.11, 70.9, E).add(T.fountain, D.x0, 73.6, E).add(T.board, -48.6, D.z0, S, 1.9).add(T.speaker, -42, D.z0, S, 2.8, false);
  for (const x of COLD.x) { canteen.add(T.windowFrame(COLD.half, COLD.y0, COLD.y1, 0.2), x, D.z1, N, 0, false).add(brick(-COLD.half - 0.05, COLD.half + 0.05, COLD.y0 - 0.05, COLD.y1 + 0.05, -0.004, 0.004, frost, 0, 0.3), x, D.z1 + 0.22, N, 0, false); shine(x, 1.9, D.z1 - 0.1, 0.4, 3.2, 2); }

  // --- the hall: they have all sat down to look
  const H = A.hall, deep = H.x1 - STAGE.x;
  hall.add(brick(STAGE.x, H.x1, 0, STAGE.y, H.z0, H.z1, wood, 0.012, 0.4));
  STEPS.forEach((s) => hall.add(brick(s.x0, STAGE.x, 0, s.y, s.z - 0.6, s.z + 0.6, wood, 0.008, 0.3)));
  const RED = '#6d1f1c';
  hall.add(curtain(3.4, H.h - STAGE.y - 0.1, RED), STAGE.x + 0.5, H.z0 + 1.7, W, STAGE.y, 'exact').add(curtain(3.4, H.h - STAGE.y - 0.1, RED), STAGE.x + 0.5, H.z1 - 1.7, W, STAGE.y, 'exact').add(curtain(H.z1 - H.z0, 0.9, RED), STAGE.x + 0.4, (H.z0 + H.z1) / 2, W, H.h - 0.9, false).add(curtain(H.z1 - H.z0 - 0.2, H.h - STAGE.y - 0.1, '#41201d'), H.x1 - 0.3, (H.z0 + H.z1) / 2, W, STAGE.y, false);
  hall.add(piano, STAGE.x + deep * 0.62, H.z0 + 3.2, 0.9 + W, STAGE.y).add(T.chair, ALONE.x, ALONE.z, W, STAGE.y);
  for (const x of SLITS.x) for (const [z, yaw, off] of [[H.z0, S, -0.22], [H.z1, N, 0.22]] as const) { hall.add(T.windowFrame(SLITS.half, SLITS.y0, SLITS.y1, 0.2), x, z, yaw, 0, false).add(brick(-SLITS.half - 0.05, SLITS.half + 0.05, SLITS.y0 - 0.05, SLITS.y1 + 0.05, -0.004, 0.004, frost, 0, 0.3), x, z + off, yaw, 0, false); shine(x, 4.1, z - Math.sign(off) * 0.12, 0.4, 7, 2); }
  for (const x of [-32.6, -31.6, -30.6]) hall.add(bars, x, H.z0, S).add(bars, x, H.z1, N);
  hall.add(T.clock, H.x0, 53, E, 3.2, false).add(T.speaker, H.x0, 58.6, E, 3.2, false);
  // One lamp, over the one chair.
  hall.add(merge(pipe([[0, 0.3, 0], [0, 1.4, 0]], 0.012, steel, 6), spin([[0.13, 0], [0.11, 0.2], [0.05, 0.3], [0, 0.3]], { color: '#2b2f31', gloss: 0.6 }, 18), spin([[0, 0.05], [0.115, 0.05]], { color: '#fff0cf', lampGlow: 1 }, 18)), ALONE.x, ALONE.z, 0, 4.2, false);
  shine(ALONE.x, 4.1, ALONE.z, 0.1, 9, 0);

  const seats = (turned: boolean): Lot => { const l = new Lot(); SEATS.forEach((s, i) => l.add(T.chair, s.x + Math.sin(i * 2.7) * 0.02, s.z, (turned ? W : E) + Math.sin(i * 1.9) * 0.04)); return l; };
  const facing = seats(false), away = seats(true);

  // Grass, thicker towards the hill, and against the walls where nobody has ever cut it.
  const inYard = (a: number, b: number): { x: number; z: number; y: number; tall: number } | null => { const x = Y.x0 + 0.04 + a * (Y.x1 - Y.x0 - 0.08), z = Y.z0 + 0.04 + b * (Y.z1 - Y.z0 - 0.08); if (Math.hypot(x - HILL.x, z - HILL.z) < 0.5) return null; const rim = Math.min(x - Y.x0, Y.x1 - x, z - Y.z0, Y.z1 - z); return { x, z, y: hill(x, z), tall: rim < 0.35 ? 0.2 : 0.09 }; };
  const grass = blades(15000, 1, inYard);
  // And where it has got to since: in by the door, and along the foot of the walls.
  const crept = blades(2600, 77, (a, b) => { const edge = b < 0.5; const x = edge ? A.south.x0 + a * 22 : WAYS.yard.x + (a - 0.5) * 3.4, z = edge ? (a * 97) % 1 < 0.5 ? n1 - 0.02 - (b * 0.2) ** 1.3 : A.north.z0 + 0.02 + (b * 0.2) ** 1.3 : 62.7 + (b - 0.5) * 4.4 * (1 - Math.abs(a - 0.5) * 1.6); return z > A.north.z0 - 0.05 || Math.abs(x - WAYS.yard.x) < WAYS.yard.half ? { x, z, y: 0, tall: edge ? 0.1 : 0.08 } : null; });
  const flower = merge(make(0.012, [-0.05, 0.1, -0.05, 0.05, 0.22, 0.05], [ellipsoid(0, 0.17, 0, 0.022, 0.018, 0.022), { color: C.butter }]), ...[0, 1, 2, 3, 4].map((i) => set(shift(spin([[0, 0], [0.02, 0.002], [0, 0.005]], { color: C.white }, 7), 0.034, 0.165, 0), 0, 0, i * 1.257)), pipe([[0, 0, 0], [0.004, 0.09, 0.003], [0, 0.16, 0]], 0.004, { color: '#4f8f2a' }, 4));
  const flowers = merge(...Array.from({ length: 46 }, (_, i) => { const a = random(i + 400) * 6.3, r = 0.7 + 4.6 * random(i + 500), x = HILL.x + Math.cos(a) * r, z = HILL.z + Math.sin(a) * r; return x < Y.x0 + 0.2 || x > Y.x1 - 0.2 || z > Y.z1 - 0.2 || z < Y.z0 + 0.2 ? emptyMesh() : set(flower, x, z, a * 3, hill(x, z) - 0.02, 0.8 + 0.5 * random(i)); }));

  // Nothing is seen of the panes but where they shine.
  const pane = (x: number, z: number, along: boolean): Mesh => (along ? brick(x - PANES.half, x + PANES.half, PANES.y0, PANES.y1, z - 0.002, z + 0.002, { color: '#ffffff', pattern: 15 }, 0) : brick(x - 0.002, x + 0.002, PANES.y0, PANES.y1, z - PANES.half, z + PANES.half, { color: '#ffffff', pattern: 15 }, 0));
  const glass = merge(...PANES.x.flatMap((x) => [pane(x, 48.77, true), ...(x === WAYS.yard.x ? [] : [pane(x, 62.83, true)])]), ...PANES.z.flatMap((z) => [pane(-52.83, z, false), pane(-37.17, z, false)]));

  const names = ['foyer', 'gallery', 'yard', 'class', 'canteen', 'hall'] as const, coarse = shells(50), all = names.map((n) => lots[n]);
  const statics: GlbNode[] = [...names.map((n) => ({ name: `shell_${n}`, mesh: seen[n] })), { name: 'ground', mesh: ground(0.3) }, ...names.map((n) => ({ name: `set_${n}`, mesh: merge(...lots[n].seen), error: 0.002 })), { name: 'seats', mesh: merge(...facing.seen), error: 0.002 }];
  const coats = COATS.map((c, i) => { const p: [number, number, number] = [c.x, 0.33, c.z]; return { name: `coat_${i}`, mesh: set(coat, c.x, c.z, c.yaw, 0.33), pivot: p, error: 0.004 }; });
  return {
    statics, lights: LIGHTS,
    moving: [{ name: 'seats_turned', mesh: merge(...away.seen), error: 0.002 }, ...coats, { name: 'grass', mesh: grass }, { name: 'flowers', mesh: flowers, error: 0.001 }, { name: 'crept', mesh: crept }, { name: 'glass', mesh: glass }],
    solids: [{ name: 'shell', mesh: merge(...names.map((n) => coarse[n])) }, { name: 'ground', mesh: ground(0.4) }, { name: 'set', mesh: merge(glass, ...all.flatMap((l) => l.solid)) }, { name: 'seats', mesh: merge(...facing.solid) }],
  };
};
