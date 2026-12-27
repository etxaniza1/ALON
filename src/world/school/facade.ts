import type { BufferGeometry } from 'three';
import { WALL } from '../../rendering/forestMaterial.ts';
import { Cast, type Hole } from '../Cast.ts';
import { BLOCKS, COURT, LOW, SLAB } from './grounds.ts';
import { AREAS, COLD, MAIN, OVER, SLITS, UP, VIEWS } from './layout.ts';

/** The school from outside: two floors over the way in and the class, one over the rest. */
const { foyer: F, body: B, class: K, canteen: D, hall: H, south: P, west: Q } = BLOCKS, Y = AREAS.yard;
const TOP = 8.3, ROOF = 7.9, ONE = 4, FOOT = LOW - 0.6;
const PLASTER: [number, number, number] = [0.76, 0.72, 0.62], CONCRETE: [number, number, number] = [0.6, 0.58, 0.54], IRON: [number, number, number] = [0.4, 0.33, 0.27], WOOD: [number, number, number] = [0.52, 0.45, 0.36], TAR: [number, number, number] = [0.36, 0.34, 0.32];
type Side = 1 | -1;
/** A stretch of wall: which way it runs, where, which way it looks, from where to where, how high, and the height of its foot. */
interface Stretch { along: 'x' | 'z'; at: number; to: Side; a: number; b: number; y0: number; y1: number; holes?: Hole[]; /** Middles of the windows of the upper floor, and of the ones downstairs that somebody bricked up. */ up?: number[]; blind?: number[] }
const every = (a: number, b: number, n: number): number[] => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);
const gaps = (at: readonly number[], { half, y0, y1 }: { half: number; y0: number; y1: number }): Hole[] => at.map((v) => ({ a0: v - half, a1: v + half, y0, y1 }));
/** Those that can be looked out of. */
const HIGH = { half: OVER.half, y0: UP + OVER.y0, y1: UP + OVER.y1 };
const door: Hole = { a0: MAIN.z - MAIN.half, a1: MAIN.z + MAIN.half, y0: 0, y1: MAIN.h };

const WALLS: readonly Stretch[] = [
  { along: 'z', at: F.x0, to: -1, a: F.z0, b: B.z0, y0: FOOT, y1: TOP, holes: [door], up: [38.5, 41.4, 44.2] },
  { along: 'x', at: F.z0, to: -1, a: F.x0, b: F.x1, y0: FOOT, y1: TOP, up: every(F.x0, F.x1, 4), blind: [-48.9, -41.1] },
  { along: 'z', at: F.x1, to: 1, a: F.z0, b: P.z0, y0: FOOT, y1: TOP },
  { along: 'x', at: P.z0, to: -1, a: P.x0, b: P.x1, y0: FOOT, y1: TOP, up: [-37.6, -35.7], blind: [-36.6] },
  { along: 'z', at: P.x1, to: 1, a: P.z0, b: B.z0, y0: FOOT, y1: TOP, up: [41.8], blind: [41.8] },
  { along: 'x', at: B.z0, to: -1, a: B.x0, b: F.x0, y0: FOOT, y1: TOP, up: [-53.6], blind: [-53.6] },
  { along: 'x', at: B.z0, to: -1, a: P.x1, b: B.x1, y0: FOOT, y1: TOP },
  { along: 'z', at: B.x1, to: 1, a: B.z0, b: H.z0, y0: FOOT, y1: TOP },
  { along: 'z', at: B.x1, to: 1, a: H.z0, b: 48.72, y0: 6, y1: TOP },
  { along: 'z', at: B.x1, to: 1, a: H.z1, b: B.z1, y0: FOOT, y1: ONE },
  { along: 'x', at: B.z1, to: 1, a: D.x1, b: B.x1, y0: FOOT, y1: ONE },
  { along: 'x', at: B.z1, to: 1, a: B.x0, b: D.x0, y0: FOOT, y1: TOP, blind: [-54.8] },
  { along: 'x', at: B.z1, to: 1, a: D.x0, b: -52.88, y0: 3, y1: TOP },
  { along: 'z', at: B.x0, to: -1, a: B.z0, b: K.z0, y0: FOOT, y1: TOP },
  { along: 'z', at: B.x0, to: -1, a: K.z1, b: Q.z0, y0: FOOT, y1: TOP, up: every(K.z1, Q.z0, 2), blind: every(K.z1, Q.z0, 2) },
  { along: 'x', at: Q.z0, to: -1, a: Q.x0, b: B.x0, y0: FOOT, y1: TOP, up: [-59.7], blind: [-59.7] },
  { along: 'z', at: Q.x0, to: -1, a: Q.z0, b: Q.z1, y0: FOOT, y1: TOP, up: [64], blind: [64] },
  { along: 'x', at: Q.z1, to: 1, a: Q.x0, b: B.x0, y0: FOOT, y1: TOP, up: [-61.4, -58] },
  { along: 'x', at: K.z0, to: -1, a: K.x0, b: B.x0, y0: FOOT, y1: TOP, up: every(K.x0, B.x0, 3), blind: every(K.x0, B.x0, 3) },
  { along: 'z', at: K.x0, to: -1, a: K.z0, b: K.z1, y0: FOOT, y1: TOP, holes: gaps(VIEWS.z, VIEWS), up: [...VIEWS.z] },
  { along: 'x', at: K.z1, to: 1, a: K.x0, b: B.x0, y0: FOOT, y1: TOP, up: every(K.x0, B.x0, 3) },
  // What looks at the yard from over it.
  { along: 'x', at: 48.72, to: 1, a: -52.88, b: B.x1, y0: ONE, y1: TOP, holes: gaps(OVER.x, HIGH), up: [-35.3] },
  { along: 'z', at: -52.88, to: 1, a: 48.72, b: B.z1, y0: ONE, y1: TOP, holes: gaps(OVER.z, HIGH), up: [64.5] },
  { along: 'z', at: D.x0, to: -1, a: B.z1, b: D.z1, y0: FOOT, y1: 4.3, blind: [68.6, 72.4] },
  { along: 'z', at: D.x1, to: 1, a: B.z1, b: D.z1, y0: FOOT, y1: 4.3 },
  { along: 'x', at: D.z1, to: 1, a: D.x0, b: D.x1, y0: FOOT, y1: 4.3, holes: gaps(COLD.x, COLD) },
  { along: 'x', at: H.z0, to: -1, a: B.x1, b: H.x1, y0: FOOT, y1: 6.5, holes: gaps(SLITS.x, SLITS) },
  { along: 'x', at: H.z1, to: 1, a: B.x1, b: H.x1, y0: FOOT, y1: 6.5, holes: gaps(SLITS.x, SLITS) },
  { along: 'z', at: H.x1, to: 1, a: H.z0, b: H.z1, y0: FOOT, y1: 6.5 },
  { along: 'z', at: B.x1, to: -1, a: 48.72, b: H.z1, y0: ONE, y1: 6.5 },
];
const UPPER = { half: 0.85, y0: 5.1, y1: 6.9 } as const, BLIND = { half: 0.85, y0: 1, y1: 2.5 } as const;

/** What the ways to look in are from far off: the same windows and the same doors, with nothing behind them. */
export const buildShut = (): { class: BufferGeometry; door: BufferGeometry } => {
  const panes = new Cast(), doors = new Cast(), grey: [number, number, number] = [0.6, 0.63, 0.64], pale: [number, number, number] = [0.9, 0.88, 0.82];
  const as = (c: Cast, kind: number, tint: [number, number, number]): void => { c.kind = kind; c.tint = tint; c.one = 0.93; };
  for (const h of gaps(VIEWS.z, VIEWS)) {
    const x = K.x0 + 0.03;
    as(panes, WALL.glass, PLASTER); panes.wall('z', x, -1, h.a0, h.a1, h.y0, h.y1);
    as(panes, WALL.frame, pale);
    for (const z of [h.a0 + 0.04, (h.a0 + h.a1) / 2, h.a1 - 0.04]) panes.wall('z', x - 0.02, -1, z - 0.04, z + 0.04, h.y0, h.y1);
    for (const y of [h.y0 + 0.04, h.y0 + 1, h.y1 - 0.04]) panes.wall('z', x - 0.02, -1, h.a0, h.a1, y - 0.03, y + 0.03);
  }
  const x = F.x0 - 0.02;
  as(doors, WALL.roof, grey); doors.wall('z', x, -1, door.a0, door.a1, door.y0, door.y1);
  as(doors, WALL.roof, pale);
  for (const [a, b] of [[-1.76, -1.07], [-0.8, -0.08], [0.08, 0.8], [1.07, 1.76]] as const) { doors.wall('z', x - 0.02, -1, MAIN.z + a, MAIN.z + b, 1.02, 2.08); doors.wall('z', x - 0.02, -1, MAIN.z + a, MAIN.z + b, 2.28, 2.66); }
  return { class: panes.done(), door: doors.done() };
};

export const buildFacade = (): { seen: BufferGeometry; points: Float32Array; corners: Uint32Array } => {
  const c = new Cast(), solid = new Cast();
  const as = (kind: number, tint: [number, number, number], one = 0): void => { c.kind = kind; c.tint = tint; c.one = one; };
  /** Something on a wall: so far along it and so far out of it. */
  const on = (w: Stretch, a0: number, a1: number, y0: number, y1: number, out0: number, out1: number): void => { const p = w.at + w.to * out0, q = w.at + w.to * out1, lo = Math.min(p, q), hi = Math.max(p, q); if (w.along === 'x') c.block(a0, a1, y0, y1, lo, hi); else c.block(lo, hi, y0, y1, a0, a1); };
  WALLS.forEach((w, n) => {
    as(WALL.plaster, PLASTER);
    const upper = gaps(w.up ?? [], UPPER), blind = gaps(w.blind ?? [], BLIND), holes = [...(w.holes ?? []), ...upper, ...blind];
    // The way in and the real windows go through to what is behind them; the rest is as deep as a wall is.
    c.pierced(w.along, w.at, w.to, w.a, w.b, w.y0, w.y1, holes, 0.2);
    solid.pierced(w.along, w.at, w.to, w.a, w.b, w.y0, w.y1, w.holes?.filter((h) => h === door) ?? []);
    upper.forEach((h, i) => {
      const seed = ((n * 7 + i * 3) % 11) / 11, back = w.at - w.to * 0.19;
      as(WALL.glass, PLASTER, seed); c.wall(w.along, back, w.to, h.a0, h.a1, h.y0, h.y1);
      as(WALL.frame, WOOD);
      for (const a of [h.a0 + 0.035, (h.a0 + h.a1) / 2, h.a1 - 0.035]) on(w, a - 0.035, a + 0.035, h.y0, h.y1, -0.19, -0.12);
      for (const y of [h.y0 + 0.035, h.y0 + 1.15, h.y1 - 0.035]) on(w, h.a0, h.a1, y - 0.03, y + 0.03, -0.19, -0.125);
      if ((n * 5 + i * 7) % 6 === 1) { as(WALL.boards, WOOD, seed); on(w, h.a0 - 0.1, h.a1 + 0.1, h.y0 + 0.05, h.y1 - 0.2, 0, 0.03); }
      as(WALL.plaster, CONCRETE); on(w, h.a0 - 0.08, h.a1 + 0.08, h.y0 - 0.09, h.y0, -0.18, 0.07);
    });
    blind.forEach((h) => { as(WALL.bricks, PLASTER); c.wall(w.along, w.at - w.to * 0.1, w.to, h.a0, h.a1, h.y0, h.y1); as(WALL.plaster, CONCRETE); on(w, h.a0 - 0.08, h.a1 + 0.08, h.y0 - 0.09, h.y0, -0.1, 0.07); });
    for (const h of w.holes ?? []) if (h !== door) {
      // Dark, from out here. Those of the class are the only ones that can be looked through.
      if (h.y0 === HIGH.y0) {
        as(WALL.frame, WOOD);
        for (const a of [h.a0 + 0.035, (h.a0 + h.a1) / 2, h.a1 - 0.035]) on(w, a - 0.035, a + 0.035, h.y0, h.y1, -0.19, -0.12);
        for (const y of [h.y0 + 0.035, h.y0 + 1.15, h.y1 - 0.035]) on(w, h.a0, h.a1, y - 0.03, y + 0.03, -0.19, -0.125);
      } else if (w.at !== K.x0) { as(WALL.glass, PLASTER, 0.93); c.wall(w.along, w.at - w.to * 0.19, w.to, h.a0, h.a1, h.y0, h.y1); }
      as(WALL.plaster, CONCRETE); on(w, h.a0 - 0.08, h.a1 + 0.08, h.y0 - 0.1, h.y0 - 0.005, -0.2, 0.08); }
    // Along the top, along the foot, and between the floors.
    as(WALL.plaster, CONCRETE);
    on(w, w.a - 0.1, w.b + 0.1, w.y1 - 0.22, w.y1, -0.25, 0.1);
    if (w.y1 === TOP && w.y0 === FOOT) on(w, w.a - 0.05, w.b + 0.05, 4.35, 4.6, -0.02, 0.06);
    if (w.y0 === FOOT) for (const [a, b] of w.holes?.includes(door) ? [[w.a, door.a0 - 0.12], [door.a1 + 0.12, w.b]] as const : [[w.a, w.b]] as const) on(w, a, b, FOOT, 0.32, -0.02, 0.05);
  });
  // Roofs.
  as(WALL.roof, TAR);
  c.flat(F.x0, F.x1, F.z0, B.z0, ROOF); c.flat(B.x0, B.x1, B.z0, 48.72, ROOF); c.flat(B.x0, -52.88, 48.72, B.z1, ROOF); c.flat(K.x0, B.x0, K.z0, K.z1, ROOF); c.flat(P.x0, P.x1, P.z0, B.z0, ROOF); c.flat(Q.x0, B.x0, Q.z0, Q.z1, ROOF);
  c.flat(-52.88, B.x1, Y.z1 + 0.1, B.z1, 3.85); c.flat(Y.x1 + 0.1, B.x1, 48.72, Y.z1 + 0.1, 3.85); c.flat(D.x0, D.x1, B.z1, D.z1, 4); c.flat(B.x1, H.x1, H.z0, H.z1, 6.2);
  // Over the way in, on two posts, and the step up to it.
  as(WALL.roof, CONCRETE);
  c.block(F.x0 - 3.3, F.x0, 3.05, 3.3, MAIN.z - 3, MAIN.z + 3);
  for (const z of [MAIN.z - 2.7, MAIN.z + 2.7]) { c.block(F.x0 - 3.1, F.x0 - 2.85, LOW - 0.2, 3.05, z - 0.125, z + 0.125); solid.block(F.x0 - 3.1, F.x0 - 2.85, LOW - 0.2, 3.05, z - 0.125, z + 0.125); }
  c.block(SLAB.x0, F.x0 + 0.05, LOW - 0.3, 0, SLAB.z0, SLAB.z1); solid.block(SLAB.x0, SLAB.x1, LOW - 0.3, 0, SLAB.z0, SLAB.z1);
  // A clock over it that has lost its hands.
  const y = 7.1, R = 0.62;
  as(WALL.frame, IRON);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832, b = ((k + 1) / 24) * 6.2832, z = MAIN.z + 1.45, x = F.x0 - 0.09, p = (t: number, r: number, d = 0): [number, number, number] => [x - d, y + 0.45 + Math.cos(t) * r, z + Math.sin(t) * r]; c.face(p(a, R + 0.08), p(b, R + 0.08), p(b, R), p(a, R)); c.face([F.x0, p(a, R + 0.08)[1], p(a, R + 0.08)[2]], [F.x0, p(b, R + 0.08)[1], p(b, R + 0.08)[2]], p(b, R + 0.08), p(a, R + 0.08)); }
  as(WALL.roof, [0.86, 0.84, 0.78]);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832, b = ((k + 1) / 24) * 6.2832, z = MAIN.z + 1.45, x = F.x0 - 0.07; c.face([x, y + 0.45, z], [x, y + 0.45 + Math.cos(a) * R, z + Math.sin(a) * R], [x, y + 0.45 + Math.cos(b) * R, z + Math.sin(b) * R], [x, y + 0.45, z]); }
  as(WALL.frame, [0.22, 0.2, 0.18]);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832, z = MAIN.z + 1.45 + Math.sin(a) * 0.5, h = y + 0.45 + Math.cos(a) * 0.5, l = k % 3 ? 0.03 : 0.05; c.block(F.x0 - 0.085, F.x0 - 0.07, h - l, h + l, z - l, z + l); }
  // Down the corners, where the rain went.
  as(WALL.frame, IRON);
  for (const [x, z] of [[F.x0 - 0.1, F.z0 + 0.25], [K.x0 - 0.1, K.z1 - 0.2], [B.x0 - 0.1, 66], [F.x0 - 0.1, B.z0 - 0.2]] as const) c.block(x - 0.045, x + 0.045, 0.1, TOP - 0.25, z - 0.045, z + 0.045);

  // What stands in front: a pole without a flag, two posts where there was a gate, and what is left of a wall.
  as(WALL.frame, [0.62, 0.6, 0.56]);
  const pole = [-60, 32.6] as const;
  c.block(pole[0] - 0.045, pole[0] + 0.045, LOW - 0.1, 8.6, pole[1] - 0.045, pole[1] + 0.045); c.block(pole[0] - 0.25, pole[0] + 0.25, LOW - 0.1, 0.06, pole[1] - 0.25, pole[1] + 0.25);
  solid.block(pole[0] - 0.25, pole[0] + 0.25, LOW - 0.1, 3, pole[1] - 0.25, pole[1] + 0.25);
  const x = COURT.x0;
  for (const z of [MAIN.z - 3.2, MAIN.z + 3.2]) { as(WALL.bricks, PLASTER); c.block(x - 0.32, x + 0.32, LOW - 0.3, 2.5, z - 0.32, z + 0.32); solid.block(x - 0.32, x + 0.32, LOW - 0.3, 2.5, z - 0.32, z + 0.32); as(WALL.plaster, CONCRETE); c.block(x - 0.4, x + 0.4, 2.5, 2.64, z - 0.4, z + 0.4); }
  for (const [a, b, h] of [[27, 31.5, 1.1], [31.5, 34.2, 0.75], [35.6, 37.9, 1.1], [44.9, 48.4, 1.1], [48.4, 50.1, 0.5], [53.5, 57, 1.1]] as const) { as(WALL.plaster, PLASTER); c.block(x - 0.14, x + 0.14, LOW - 0.3, h, a, b); solid.block(x - 0.14, x + 0.14, LOW - 0.3, h, a, b); as(WALL.plaster, CONCRETE); if (h > 1) c.block(x - 0.19, x + 0.19, h, h + 0.08, a, b); }
  // A board by the way in. Whatever it said has come off.
  as(WALL.boards, WOOD, 0.4); c.block(x + 2.9, x + 2.96, 1, 2.05, MAIN.z + 4.6, MAIN.z + 7); as(WALL.frame, IRON);
  for (const z of [MAIN.z + 4.7, MAIN.z + 6.9]) c.block(x + 2.96, x + 3.04, LOW - 0.2, 2.15, z - 0.04, z + 0.04);
  solid.block(x + 2.86, x + 3.04, LOW, 2.1, MAIN.z + 4.6, MAIN.z + 7);
  return { seen: c.done(), points: solid.points, corners: solid.corners };
};
