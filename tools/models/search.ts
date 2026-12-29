import { ABOVE, AREAS, BASIN, BOARD, DEAL, ENGINE, FAR_LAMPS, FAR_TUBES, FINDER, FUEL, PIT, RELIEF, SEAT, SEEKERS, SLUICE, SUITS, TANK, WAYS, WHEELS, tankAt, type Way } from '../../src/world/lab/layout.ts';
import { HeightField, WORLD_SIZE } from '../../src/world/hills/HeightField.ts';
import type { BakeLight } from './bake.ts';
import { crafted } from './crafted.ts';
import type { GlbNode } from './glb.ts';
import { Lot, boxed, set } from './kit.ts';
import { E, FAIR, FIXED, FLOOR, N, RAW, S, STEEL, W, WALL, made as lab, over, pane, random, room } from './lab.ts';
import { emptyMesh, linear, merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, pipe, pitch, roll, sheetY, wallFace, type Hole } from './solid.ts';

/** Further down than the cells: a great room with a needle in it, and all that hangs on that. */
const made = crafted('search.bin.gz');
const FOAM: Look = { color: '#6f6a60', pattern: 17 }, FELT: Look = { color: '#5f7a4a', pattern: 17 }, STRING: Look = { color: '#e8e2d2' }, CHART: Look = { color: '#ffffff', pattern: 28 }, BLACK: Look = { color: '#08090a', gloss: 0.9 };
const A = AREAS, Y = PIT;
/** How far apart what holds the light is on a wall. */
const STEP = 0.42;

const LIGHTS: BakeLight[] = [];
const shine = (x: number, y: number, z: number, r: number, power: number, channel: number): void => { LIGHTS.push({ p: [x, y, z], r, power, channel, down: false }); };
const gap = (w: Way): Hole => { const at = w.across === 'x' ? w.z : w.x; return { a0: at - w.half, a1: at + w.half, y0: Y, y1: Y + w.h }; };

type Room = 'nave' | 'plant' | 'tank' | 'lift' | 'stacks' | 'map' | 'hush' | 'test' | 'fifth';
/** The tank: a ledge along one side of it, and stairs along another down to where it is deep. */
const basin = (step: number): Mesh => {
  const { x0, x1, z0, z1, top } = A.tank, { ledge, z: edge, one, rise, flights, rest } = TANK, out: Mesh[] = [
    sheetY(x0, ledge, z0, z1, BASIN, 1, RAW, step), sheetY(ledge, x1, z0, z1, Y, 1, RAW, step), sheetY(x0, x1, z0, z1, top, -1, RAW, step),
    wallFace('z', ledge, -1, z0, z1, BASIN, Y, RAW, [], step), wallFace('z', x0, 1, z0, z1, BASIN, top, RAW, [], step), wallFace('z', x1, -1, z0, z1, Y, top, RAW, [gap(WAYS.tank)], step),
    wallFace('x', z0, 1, x0, ledge, BASIN, top, RAW, [], step), wallFace('x', z0, 1, ledge, x1, Y, top, RAW, [], step), wallFace('x', z1, -1, x0, ledge, BASIN, top, RAW, [], step), wallFace('x', z1, -1, ledge, x1, Y, top, RAW, [], step),
  ];
  let x: number = ledge, y: number = Y;
  flights.forEach((n, k) => {
    for (let i = 0; i < n; i++) { y -= rise; if (y > BASIN + 0.01) out.push(brick(x - one, x, BASIN, y, edge, z1, RAW, 0, 0.4)); if (y > BASIN + 0.01) out.push(brick(x - one - 0.004, x - one + 0.05, y - 0.03, y + 0.003, edge + 0.01, z1 - 0.01, STEEL, 0.002, 0.5)); x -= one; }
    if (k < flights.length - 1) { out.push(brick(x - rest, x, BASIN, y, edge, z1, RAW, 0, 0.4)); x -= rest; }
  });
  return merge(...out);
};
const shells = (step: number): Record<Room, Mesh> => {
  const w = WAYS, front: Hole = { a0: w.fifth.z - w.fifth.half, a1: w.fifth.z + w.fifth.half, y0: Y, y1: Y + w.fifth.h };
  /** The thickness of the walls, where nothing lines them. */
  const jamb = (way: Way, x0: number, x1: number): Mesh => { const a = way.z - way.half, b = way.z + way.half, top = Y + way.h; return merge(wallFace('x', a, 1, x0, x1, Y, top, RAW, [], step), wallFace('x', b, -1, x0, x1, Y, top, RAW, [], step), sheetY(x0, x1, a, b, Y, 1, RAW, step), sheetY(x0, x1, a, b, top, -1, RAW, step)); };
  return {
    nave: room(A.nave, FLOOR, WALL, { x1: [gap(w.nave)], z1: [gap(w.plant), gap(w.test)], x0: [gap(w.tank), gap(w.lift)] }, step, RAW),
    plant: room(A.plant, RAW, RAW, { z0: [gap(w.plant)] }, step, RAW), tank: basin(step),
    lift: merge(room(A.lift, BLACK, RAW, { x1: [gap(w.lift)] }, step, BLACK), jamb(w.lift, A.lift.x1, A.nave.x0)),
    stacks: room(A.stacks, FLOOR, WALL, { x0: [gap(w.stacks)], x1: [gap(w.map)] }, step, RAW), map: room(A.map, FLOOR, WALL, { x0: [gap(w.map)], z1: [gap(w.hush)] }, step, RAW),
    hush: room(A.hush, RAW, RAW, { z0: [gap(w.hush)] }, step * 2, RAW), test: room(A.test, FLOOR, WALL, { z0: [gap(w.test)], x1: [front] }, step, RAW),
    fifth: merge(room(A.fifth, FLOOR, WALL, { x0: [front] }, step, RAW), jamb(w.fifth, A.test.x1, A.fifth.x0)),
  };
};

/** Three wedges side by side, `up` or across, pointing to +z: .84 square. Nothing comes back from them. */
const LONG = 0.42, SIDE = 0.84;
const wedges = (up: boolean): Mesh => {
  const m = emptyMesh(), col = linear(FOAM.color), w = SIDE / 3, h = SIDE / 2;
  const tri = (ps: [number, number, number][], n: [number, number, number]): void => { const o = m.position.length / 3; for (const [x, y, z] of ps) { m.position.push(...(up ? [x, y, z] : [-y, x, z])); m.normal.push(...(up ? n : [-n[1], n[0], n[2]])); m.color.push(...col); m.misc.push(0, 0, FOAM.pattern! / 255, 0); } for (let i = 1; i < ps.length - 1; i++) m.index.push(o, o + i, o + i + 1); };
  const l = Math.hypot(LONG, w / 2), nx = LONG / l, nz = w / 2 / l;
  for (let i = 0; i < 3; i++) {
    const a = -SIDE / 2 + i * w, b = a + w, c = a + w / 2;
    tri([[a, -h, 0], [c, -h, LONG], [c, h, LONG], [a, h, 0]], [-nx, 0, nz]); tri([[c, -h, LONG], [b, -h, 0], [b, h, 0], [c, h, LONG]], [nx, 0, nz]);
    tri([[c, h, LONG], [b, h, 0], [a, h, 0]], [0, 1, 0]); tri([[a, -h, 0], [b, -h, 0], [c, -h, LONG]], [0, -1, 0]);
  }
  return m;
};

/** The hills, as they are, over a kilometre and more: and the house in them, where it is, no larger than it is. */
const relief = (): { land: Mesh; at: [number, number, number] } => {
  const field = HeightField.generate(), { x, z, w, d } = RELIEF, y = PIT + RELIEF.y, m = emptyMesh(), nx = 96, nz = 64, k = 1180 / w, up = 2.2 / k, off = { x: 0.85, z: -0.45 };
  const wrap = (v: number): number => ((v % WORLD_SIZE) + WORLD_SIZE) % WORLD_SIZE, high = (u: number, v: number): number => field.height(wrap((u - off.x) * k), wrap((v - off.z) * k)) * up;
  let low = Infinity; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) low = Math.min(low, high((i / nx - 0.5) * w, (j / nz - 0.5) * d));
  const green = linear(FELT.color), dry = linear('#9a9460');
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = (i / nx - 0.5) * w, v = (j / nz - 0.5) * d, e = 0.03, a = (high(u - e, v) - high(u + e, v)) / (2 * e), b = (high(u, v - e) - high(u, v + e)) / (2 * e), l = Math.hypot(a, 1, b), t = Math.min(1, Math.max(0, (high(u, v) - low) * 4));
    m.position.push(x + u, y + 0.02 + high(u, v) - low, z + v); m.normal.push(a / l, 1 / l, b / l); m.color.push(...green.map((g, n) => g * (1 - t * 0.6) + dry[n]! * t * 0.6)); m.misc.push(0, 0, 17 / 255, 0);
    if (i < nx && j < nz) { const p = j * (nx + 1) + i, q = p + nx + 1; m.index.push(p, q, q + 1, p, q + 1, p + 1); }
  }
  const at: [number, number, number] = [x + off.x, y + 0.02 + high(off.x, off.z) - low, z + off.z];
  // Its sides, down to the table.
  const rim = (pick: (t: number) => [number, number], n: number, face: [number, number, number]): Mesh => { const r = emptyMesh(), col = linear('#54452f'); for (let i = 0; i <= n; i++) { const [u, v] = pick(i / n), top = y + 0.02 + high(u, v) - low; for (const h of [y, top]) { r.position.push(x + u, h, z + v); r.normal.push(...face); r.color.push(...col); r.misc.push(0, 0, 0, 0); } if (i < n) { const o = i * 2; r.index.push(o, o + 2, o + 3, o, o + 3, o + 1); } } return r; };
  return { land: merge(m, rim((t) => [(t - 0.5) * w, d / 2], nx, [0, 0, 1]), rim((t) => [(0.5 - t) * w, -d / 2], nx, [0, 0, -1]), rim((t) => [w / 2, (0.5 - t) * d], nz, [1, 0, 0]), rim((t) => [-w / 2, (t - 0.5) * d], nz, [-1, 0, 0])), at };
};

export interface SearchParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildSearch = (): SearchParts => {
  const seen = shells(STEP), lots: Record<Room, Lot> = { nave: new Lot(), plant: new Lot(), tank: new Lot(), lift: new Lot(), stacks: new Lot(), map: new Lot(), hush: new Lot(), test: new Lot(), fifth: new Lot() };
  const { nave, plant, tank, stacks, map, hush, test, fifth } = lots, moving: GlbNode[] = [], P = (w: Way): number => (w.across === 'x' ? E : S);
  const onWall = (m: Mesh): Mesh => pitch(m, E);

  // --- the ways: all of them lined alike, and with two heavy leaves in all but one
  const lined = (lot: Lot, id: 'nave' | 'plant' | 'tank' | 'stacks' | 'map' | 'hush' | 'test'): void => { const w = WAYS[id]; lot.add(lab('lining_out'), w.x, w.z, P(w), Y, 'exact'); };
  lined(nave, 'nave'); lined(nave, 'plant'); lined(nave, 'tank'); lined(stacks, 'stacks'); lined(stacks, 'map'); lined(map, 'hush'); lined(nave, 'test');
  for (const id of ['nave', 'plant', 'tank', 'stacks', 'hush', 'test'] as const) {
    const w: Way = WAYS[id], yaw = P(w);
    for (const [n, s] of [['out_a', -1], ['out_b', 1]] as const) { const x = w.across === 'x' ? w.x : w.x + s * w.half, z = w.across === 'x' ? w.z - s * w.half : w.z; moving.push({ name: `leaf_${id}_${n.at(-1)}`, mesh: set(lab(n), x, z, yaw, Y), pivot: [x, Y, z], error: FAIR }); }
  }
  const sign = (lot: Lot, m: Mesh, x: number, z: number, yaw: number, y = 2.72): void => { lot.add(m, x, z, yaw, Y + y, false); };
  sign(nave, lab('sign_diamonds'), WAYS.plant.x, A.nave.z1, N); sign(nave, lab('sign_clubs'), A.nave.x0, WAYS.tank.z, E); sign(nave, made('sign_none'), WAYS.test.x, A.nave.z1, N);

  // --- the great room
  const n = A.nave, F = FINDER, high = n.top - F.y;
  // It is hung as high as the room allows.
  nave.add(made('finder_hang'), F.x, F.z, 0, F.y, false); if (high > 4.7) nave.add(brick(-0.4, 0.4, 0, high - 4.69, -0.4, 0.4, RAW, 0.02), F.x, F.z, 0, F.y + 4.69, false);
  moving.push({ name: 'finder', mesh: set(made('finder'), F.x, F.z, 0, F.y), pivot: [F.x, F.y, F.z], error: FAIR });
  nave.add(lab('deep_mark'), F.x, F.z, 0, Y, false);
  for (const x of [-47.6, -37.6]) for (const z of [16, 29]) nave.add(brick(-0.42, 0.42, 0, n.top - Y, -0.42, 0.42, RAW, 0.02, 0.4), x, z, 0, Y);
  for (const z of [16, 29]) nave.add(brick(n.x0, n.x1, n.top - 0.6, n.top, z - 0.3, z + 0.3, RAW, 0.02, 0.5), 0, 0, 0, 0, false);
  for (let x = -50; x < -33.5; x += 2) nave.add(lab('duct'), x, n.z0 + 0.4, 0, Y + 5.2, false).add(lab('cables'), x, n.z1, N, Y + 4.1, false);
  // Four desks, each with its back to what they were watching the dials of.
  for (const [i, [x, z, yaw]] of ([[-42, 17.6, S], [-37.2, 23.6, W], [-42, 29.8, N], [-47, 23.6, E]] as const).entries()) { nave.add(lab('console'), x, z, yaw + N, Y); const d = 1.05; nave.add(i === 2 ? over(pitch(lab('stool'), 1.35)) : lab('stool'), x + Math.sin(yaw + N) * d + 0.2, z + Math.cos(yaw + N) * d, i, Y); }
  // Somebody could look down on it all from up there.
  const black = brick(-2.4, 2.4, 0, 1.3, 0, 0.03, BLACK, 0, 1.2); nave.add(black, -42, n.z0, S, Y + 4.4 - 1.3, false); for (const [a, b, c, e] of [[-2.5, 2.5, -0.1, 0], [-2.5, 2.5, 1.3, 1.4], [-2.5, -2.4, 0, 1.3], [2.4, 2.5, 0, 1.3], [-0.84, -0.76, 0, 1.3], [0.76, 0.84, 0, 1.3]] as const) nave.add(brick(a, b, c, e, 0, 0.09, STEEL, 0.006, 0.6), -42, n.z0, S, Y + 3.1, false);
  nave.add(set(lab('cuts_a'), 0, 0, 0, 0, 2.2), -38, n.z0, S, Y + 0.1, false).add(set(lab('cuts_b'), 0, 0, 0, 0, 1.8), -35.6, n.z0, S, Y - 1, false);
  nave.add(T.lockers(3), -49.4, n.z0 + 0.21, S, Y).add(T.lockers(), -47.4, n.z0 + 0.21, S, Y).add(lab('trolley'), -34.2, 28.4, 1.4, Y).add(lab('gurney'), -49.4, 27, 1.5, Y).add(T.clock, n.x1, 21.6, W, Y + 2.9, false).add(T.speaker, n.x0, 26.4, E, Y + 3.3, false).add(T.extinguisher, n.x1 - 0.1, 19.6, W, Y);
  for (let i = 0; i < 40; i++) { const r = (k: number): number => random(i * 5.1 + k + 700), a = r(1) * 6.283, d = 1.5 + 6 * r(2), x = F.x + Math.cos(a) * d, z = F.z + Math.sin(a) * d; if (Math.abs(x - F.x) < 8 && Math.abs(z - F.z) < 8) nave.add(lab('sheet_table'), x, z, r(3) * 6, Y + 0.002 + 0.0004 * i, false); }
  nave.add(lab('lamps'), n.x1, WAYS.nave.z, W, Y + 2.72, false);
  SUITS.forEach((s, i) => { const x = n.x1, z = WAYS.nave.z + (-0.45 + 0.3 * i); moving.push({ name: `far_${s}`, mesh: set(lab(`lamp_${s}`), x, z, W, Y + 2.72) }); });

  // --- the lift that is not there
  const li = WAYS.lift; nave.add(made('gate'), n.x0 - 0.06, li.z, E, Y, false).add(made('lift_dial'), n.x0, li.z, E, Y + 2.62, false).add(made('button'), n.x0, li.z - 1.12, E, Y + 1.25, false); nave.solid.push(brick(n.x0 - 0.12, n.x0 - 0.02, Y, Y + 2.3, li.z - 0.82, li.z + 0.82, RAW, 0));
  moving.push({ name: 'lift_needle', mesh: set(made('lift_needle'), n.x0, li.z, E, Y + 2.57), pivot: [n.x0, Y + 2.57, li.z] });
  for (const z of [li.z - 0.5, li.z + 0.5]) lots.lift.add(pipe([[-52.4, Y, z], [-52.4, Y + 3, z]], 0.014, STEEL, 6), 0, 0, 0, 0, false); lots.lift.add(pipe([[-52.4, Y, li.z], [-52.4, Y + 3, li.z]], 0.03, STEEL, 8), 0, 0, 0, 0, false);

  // --- the engine
  const p = A.plant; plant.add(made('engine'), ENGINE.x, ENGINE.z, 0, Y, 'exact'); plant.solid.pop(); plant.solid.push(boxed(brick(ENGINE.x - 2.0, ENGINE.x + 1.7, Y, Y + 1.9, ENGINE.z - 0.85, ENGINE.z + 0.85, RAW, 0)));
  moving.push({ name: 'rotor', mesh: set(made('rotor'), ENGINE.x - 1.75, ENGINE.z, 0, Y + 0.98), pivot: [ENGINE.x - 1.75, Y + 0.98, ENGINE.z], error: FAIR });
  plant.add(made('board'), BOARD.x, BOARD.z, W, Y + BOARD.y, false).add(made('wheel_base'), FUEL.x, FUEL.z, E, Y + FUEL.y);
  for (let i = 0; i < 5; i++) { const z = BOARD.z + (i - 2) * BOARD.step; moving.push({ name: `lever_${i}`, mesh: set(made('lever'), BOARD.x, z, W, Y + BOARD.y), pivot: [BOARD.x, Y + BOARD.y, z] }); }
  moving.push({ name: 'fuel', mesh: set(made('wheel'), FUEL.x, FUEL.z, E, Y + FUEL.y), pivot: [FUEL.x, Y + FUEL.y, FUEL.z], error: FAIR });
  plant.add(pipe([[p.x0 + 0.055, Y + 2.3, FUEL.z], [p.x0 + 0.055, Y + 3.6, FUEL.z], [p.x0 + 0.5, Y + 3.8, FUEL.z], [ENGINE.x, Y + 3.8, FUEL.z], [ENGINE.x, Y + 3.8, ENGINE.z]], 0.05, STEEL, 10), 0, 0, 0, 0, false);
  for (const z of [34.2, 41]) plant.add(brick(p.x0, p.x1, p.top - 0.4, p.top, z - 0.2, z + 0.2, RAW, 0.015, 0.5), 0, 0, 0, 0, false);
  plant.add(T.teacherDesk, -41, p.z0 + 0.45, S, Y).add(T.chair, -41.1, p.z0 + 1.2, N + 0.3, Y).add(lab('folders'), -40.6, p.z0 + 0.4, 0.3, Y + 0.77, false).add(T.shelves(4), -48.6, p.z0, S, Y).add(lab('drawers'), p.x1 - 0.32, 41.4, W, Y).add(T.lockers(3), -47.6, p.z1 - 0.21, N, Y).add(T.extinguisher, p.x1 - 0.1, 35.4, W, Y).add(T.speaker, -42.6, p.z1, N, Y + 2.8, false);
  // It has grown here as well, nearest to where it was warm.
  plant.add(set(lab('crystals_a'), 0, 0, 0, 0, 1.3), -43.2, 41.3, 0.4, Y).add(lab('crystals_b'), -44.4, 41.8, 2, Y).add(onWall(set(lab('crystals_a'), 0, 0, 0, 0, 1.3)), -43.6, p.z1, N, Y + 1.5, false).add(lab('crystals_c'), -44.1, 39.7, 1, Y, false).add(lab('crystals_d'), -42.6, 39.8, 1, Y, false).add(lab('crystals_c'), -44.6, 39.1, 0.4, Y + 1.0, false);
  moving.push({ name: 'sheet_engine', mesh: set(lab('sheet_table'), -41.4, p.z0 + 0.46, 0.1, Y + 0.771) });

  // --- the tank
  const t = A.tank, rail = (points: [number, number, number][]): Mesh => merge(...[0.36, 0.7, 1.05].map((y) => pipe(points.map(([x, b, z]): [number, number, number] => [x, b + y, z]), 0.02, STEEL, 9))), edge = TANK.ledge + 0.06, side = TANK.z + 0.05;
  const slope: [number, number, number][] = []; for (let x: number = TANK.ledge, k = 0; k < 3; k++) { const y = k ? tankAt(x + 0.1, side) : Y, long = TANK.flights[k]! * TANK.one; slope.push([x, y, side], [x - long, y - TANK.flights[k]! * TANK.rise, side]); x -= long + TANK.rest; }
  tank.add(rail([[edge, Y, t.z0], [edge, Y, side]]), 0, 0, 0, 0, false).add(rail(slope), 0, 0, 0, 0, false);
  for (let z = t.z0 + 0.4; z < side; z += 1.5) tank.add(pipe([[edge, Y, z], [edge, Y + 1.05, z]], 0.018, STEEL, 8), 0, 0, 0, 0, false);
  for (const [x, y, z] of slope) tank.add(pipe([[x, y - 0.05, z], [x, y + 1.05, z]], 0.018, STEEL, 8), 0, 0, 0, 0, false);
  // Nobody goes over it: there is nothing but water there.
  tank.solid.push(brick(edge - 0.05, edge + 0.05, Y, t.top, t.z0, side, RAW, 0), brick(slope.at(-1)![0], edge, BASIN, t.top, side - 0.05, side + 0.05, RAW, 0));
  WHEELS.forEach((w, i) => { tank.add(made('wheel_base'), w.x, w.z, w.yaw, w.y, false); moving.push({ name: `wheel_${i}`, mesh: set(made('wheel'), w.x, w.z, w.yaw, w.y), pivot: [w.x, w.y, w.z], error: FAIR }); });
  tank.add(made('box_switch'), SLUICE.x, SLUICE.z, E, SLUICE.y, false); moving.push({ name: 'sluice', mesh: set(made('lever'), SLUICE.x + -0.03, SLUICE.z, E, SLUICE.y), pivot: [SLUICE.x - 0.03, SLUICE.y, SLUICE.z] });
  // What was kept under it: it came up through the floor all the same.
  tank.add(set(lab('heave'), 0, 0, 0, 0, 2.1), -58.6, 20.6, 0.4, BASIN).add(set(lab('vines'), 0, 0, 0, 0, 1.45), -58, t.z0, S, BASIN, false).add(set(lab('vines'), 0, 0, 0, 0, 1.2), t.x0, 25, E, BASIN, false);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, r = (k: number): number => random(i * 3.7 + k + 40), l = 1.6 + 2.2 * r(1); tank.seen.push(pipe([0, 0.25, 0.5, 0.75, 1].map((k): [number, number, number] => [-58.6 + Math.cos(a + 0.5 * k * (r(2) - 0.5)) * (0.2 + l * k), BASIN + 0.35 * Math.sin(Math.PI * Math.min(1, k * 1.4 + 0.25)) * (1 - k) + 0.03, 20.6 + Math.sin(a + 0.5 * k * (r(2) - 0.5)) * (0.2 + l * k)]), 0.07 - 0.02 * r(3), { color: '#4d3d2c', gloss: 0.2 }, 8)); }
  for (let i = 0; i < 4; i++) { const a = 0.6 + i * 1.5, d = 2.6; tank.add(i === 1 ? over(pitch(T.chair, -1.52)) : T.chair, -58.6 + Math.cos(a) * d, 20.6 + Math.sin(a) * d, Math.atan2(-Math.cos(a), -Math.sin(a)), BASIN); }
  for (let x = -64; x < -54; x += 3) tank.add(lab('drain'), x, 23.6, 0, BASIN, false);
  for (const x of [-61.6, -56.2]) tank.add(brick(x - 0.2, x + 0.2, t.top - 0.45, t.top, t.z0, t.z1, RAW, 0.015, 0.5), 0, 0, 0, 0, false);
  tank.add(pipe([[t.x1 - 0.3, Y + 3.6, t.z0], [t.x1 - 0.3, Y + 3.6, t.z1]], 0.14, STEEL, 12), 0, 0, 0, 0, false);

  // --- all they wrote down
  const k = A.stacks, bank = made('bank'), row = (z: number, yaw: number, from: number, to: number): void => { for (let x = from; x <= to + 1e-6; x += 1.94) stacks.add(bank, x, z, yaw, Y); };
  row(k.z0 + 0.3, S, -23.7, -12.9); row(k.z1 - 0.3, N, -23.7, -14.1);
  row(24.7, N, -21.9, -14.1); row(25.28, S, -21.9, -14.1); row(28.6, N, -21.9, -14.1); row(29.18, S, -21.9, -14.1);
  stacks.add(T.teacherDesk, -12.95, 25.2, W, Y).add(T.chair, -13.8, 25.3, E + 0.4, Y).add(lab('reels'), -12.72, 25.55, W, Y + 0.77, false);
  moving.push({ name: 'sheet_search', mesh: set(lab('sheet_table'), -13.02, 24.85, W + 0.1, Y + 0.771) });
  // One of them comes out. It is the last of its row.
  const stray: [number, number, number] = [-20.2 - 0.24, Y + 0.09 + 0.322 * 2, 25.28 + 0.299]; moving.push({ name: 'stray', mesh: set(made('stray'), stray[0], stray[2], 0, stray[1]), pivot: stray, error: FAIR });
  moving.push({ name: 'stray_card', mesh: set(roll(made('plaque_cap'), Math.PI), stray[0], stray[2] - 0.12, 0.3, stray[1] + 0.236) });
  for (let i = 0; i < 26; i++) { const r = (q: number): number => random(i * 4.3 + q + 300); stacks.add(i % 5 ? lab('sheet_table') : lab('folders'), -23.4 + 10.4 * r(1), 26.3 + 1.5 * r(2), r(3) * 6, Y + 0.002 + 0.0005 * i, false); }

  // --- the hills on a table, and what is under them on a wall
  const m = A.map, { land, at } = relief(), R = RELIEF; map.seen.push(land);
  map.add(brick(-R.w / 2 - 0.06, R.w / 2 + 0.06, R.y - 0.1, R.y, -R.d / 2 - 0.06, R.d / 2 + 0.06, { color: '#7d4a26', pattern: 16, gloss: 0.35 }, 0.008, 0.4), R.x, R.z, 0, Y);
  for (const x of [-2.1, 0, 2.1]) for (const z of [-1.3, 1.3]) map.add(brick(-0.05, 0.05, 0, R.y - 0.1, -0.05, 0.05, { color: '#5d4c3a', pattern: 19, gloss: 0.3 }, 0.006, 0.5), R.x + x, R.z + z, 0, Y, false);
  // The house is there too. From every side of it all somebody has run a line to it.
  const [hx, hy, hz] = at; map.add(brick(-0.022, 0.022, -0.01, 0.024, -0.019, 0.019, { color: '#e9e2cf' }, 0.001), hx, hz, 0, hy, false).add(pitch(brick(-0.025, 0.025, -0.0165, 0.0165, -0.0165, 0.0165, { color: '#8f3a2a' }, 0.001), Math.PI / 4), hx, hz, 0, hy + 0.024, false);
  for (let i = 0; i < 17; i++) { const a = (i / 17) * 6.283 + 0.25 * random(i + 9), c = Math.cos(a), q = Math.sin(a), far = Math.min((R.w / 2 - 0.03) / Math.max(1e-3, Math.abs(c)), (R.d / 2 - 0.03) / Math.max(1e-3, Math.abs(q))), px = R.x + c * far, pz = R.z + q * far, py = Y + R.y + 0.34; map.add(pipe([[px, Y + R.y, pz], [px, py, pz]], 0.004, STEEL, 5), 0, 0, 0, 0, false).add(pipe([[px, py, pz], [(px + hx) / 2, (py + hy + 0.05) / 2 - 0.012, (pz + hz) / 2], [hx, hy + 0.05, hz]], 0.0016, STRING, 3), 0, 0, 0, 0, false); }
  // There was more of it than would go on one table.
  for (const [x, z, yaw] of [[-10.9, 24, E], [-10.9, 25.1, E]] as const) map.add(T.sideTable, x, z, yaw, Y);
  map.add(brick(-1.75, 1.75, -1.25, 1.25, 0, 0.03, { color: '#5d4c3a', pattern: 16, gloss: 0.3 }, 0.006, 0.4), m.x1, 27.4, W, Y + 2, false).add(brick(-1.68, 1.68, -1.18, 1.18, 0.03, 0.034, CHART, 0, 0.35), m.x1, 27.4, W, Y + 2, false);
  map.add(lab('drawers_shut'), m.x1 - 0.32, 30.2, W, Y).add(T.chair, -3.4, 24.6, W + 0.4, Y).add(T.chair, -9.8, 27.9, 2.4, Y).add(lab('stool'), -5.2, 28.6, 0, Y).add(T.speaker, -4, m.z1, N, Y + 2.9, false).add(T.shelves(5), -9.6, m.z0, S, Y).add(T.shelves(4), -4.2, m.z0, S, Y);

  // --- where nothing makes a sound
  const u = A.hush, up = wedges(true), across = wedges(false), tiles = Math.floor((u.x1 - u.x0) / SIDE), from = u.x0 + SIDE / 2, rows = Math.floor((u.top - u.y - LONG) / SIDE);
  for (let i = 0; i < tiles; i++) for (let j = 0; j < rows; j++) {
    const c = from + i * SIDE, y = Y + SIDE / 2 + j * SIDE, d = u.z0 + SIDE / 2 + i * SIDE, one = (n: number): Mesh => ((i + j + n) % 2 ? up : across);
    hush.seen.push(set(one(0), c, u.z1, N, y), set(one(1), u.x0, d, E, y), set(one(0), u.x1, d, W, y));
    if (Math.abs(c - WAYS.hush.x) > WAYS.hush.half + SIDE / 2 + 0.16 || y - SIDE / 2 > Y + 2.42) hush.seen.push(set(one(1), c, u.z0, S, y));
  }
  for (let i = 0; i < tiles; i++) for (let j = 0; j < tiles; j++) hush.seen.push(set(pitch((i + j) % 2 ? up : across, E), from + i * SIDE, u.z0 + SIDE / 2 + j * SIDE, 0, u.top));
  hush.solid.push(brick(u.x0, u.x0 + LONG, Y, u.top, u.z0, u.z1, RAW, 0), brick(u.x1 - LONG, u.x1, Y, u.top, u.z0, u.z1, RAW, 0), brick(u.x0, u.x1, Y, u.top, u.z1 - LONG, u.z1, RAW, 0), brick(u.x0, WAYS.hush.x - 1.0, Y, u.top, u.z0, u.z0 + LONG, RAW, 0), brick(WAYS.hush.x + 1.0, u.x1, Y, u.top, u.z0, u.z0 + LONG, RAW, 0));
  hush.add(T.chair, SEAT.x, SEAT.z, S, Y).add(lab('cell_light'), SEAT.x, SEAT.z + 0.4, 0, u.top - LONG - 0.02, false).add(pipe([[SEAT.x, u.top, SEAT.z + 0.4], [SEAT.x, u.top - LONG, SEAT.z + 0.4]], 0.02, STEEL, 6), 0, 0, 0, 0, false);
  hush.add(made('meter'), SEAT.x, u.z1 - LONG - 0.5, N, Y + 1.32, false).add(pipe([[SEAT.x, Y, u.z1 - LONG - 0.46], [SEAT.x, Y + 1.1, u.z1 - LONG - 0.46]], 0.03, STEEL, 9), 0, 0, 0, 0, false).add(lab('drain'), SEAT.x, u.z1 - LONG - 0.46, 0, Y, false); hush.solid.push(brick(SEAT.x - 0.36, SEAT.x + 0.36, Y, Y + 1.6, u.z1 - LONG - 0.64, u.z1 - LONG, RAW, 0));
  moving.push({ name: 'meter_needle', mesh: set(made('meter_needle'), SEAT.x, u.z1 - LONG - 0.5, N, Y + 1.22), pivot: [SEAT.x, Y + 1.22, u.z1 - LONG - 0.5] }, { name: 'chair_after', mesh: set(T.chair, SEAT.x + 0.25, SEAT.z - 1.15, S + 0.12, Y), error: FAIR });

  // --- five cards on a table, and what is behind the glass
  const q = A.test; test.add(made('deal_table'), DEAL.x, DEAL.z, W, Y);
  for (let i = 0; i < 5; i++) for (const kind of ['cap', 'none'] as const) { const z = DEAL.z + (i - 2) * DEAL.step; moving.push({ name: `card_${i}_${kind}`, mesh: set(made(`plaque_${kind}`), DEAL.x, z, W, Y + DEAL.y - 0.034), pivot: [DEAL.x, Y + DEAL.y - 0.034, z] }); }
  test.add(lab('drawers_shut'), -36.8, q.z1 - 0.32, N, Y).add(lab('drawers_shut'), -36.3, q.z1 - 0.32, N, Y).add(T.shelves(4), -33.5, q.z1, N, Y).add(T.shelves(5), -32.2, q.z1, N, Y).add(T.teacherDesk, -29, q.z1 - 0.5, N, Y).add(T.chair, -29.2, q.z1 - 1.25, 0.2, Y).add(lab('reels'), -28.6, q.z1 - 0.42, N, Y + 0.77, false).add(T.speaker, -31, q.z0, S, Y + 2.8, false).add(T.clock, q.x0, 38.4, E, Y + 2.4, false).add(lab('stool'), DEAL.x - 1.3, 38.2, 1, Y).add(T.board, -30.4, q.z0, S, Y + 1.6, false);
  // What they had dealt before.
  for (let i = 0; i < 23; i++) { const r = (n_: number): number => random(i * 6.1 + n_ + 520); test.add(i % 3 ? made('plaque_none') : lab('sheet_table'), -34 + 3 * r(1), 39 + 1.2 * r(2), r(3) * 6, Y + 0.006 + 0.0006 * i, false); }
  moving.push({ name: 'sheet_test', mesh: set(lab('sheet_table'), -29.4, q.z1 - 0.52, N + 0.1, Y + 0.771) });
  const v = A.fifth, wf = WAYS.fifth, local = (x: number): number => wf.z - x; fifth.add(lab('front'), wf.x, wf.z, E, Y, false);
  for (const [a, b, h] of [[-1.55, -1.49, 2.7], [0.42, 0.48, 2.7], [1.5, 1.55, 2.7], [-1.49, 0.42, 0.07]] as const) fifth.solid.push(brick(wf.x - 0.05, wf.x + 0.05, Y, Y + h, local(b), local(a), RAW, 0));
  const track = wf.x + 0.075, slide: [number, number, number] = [track, Y, local(0.45)];
  moving.push({ name: 'fifth_pane', mesh: set(pane(FIXED), wf.x, wf.z, E, Y) }, { name: 'fifth_slide', mesh: set(lab('slide'), slide[0], slide[2], E, Y), pivot: slide, error: FAIR }, { name: 'fifth_glass', mesh: set(pane([0.035, 1.025, 0.075, 2.565]), slide[0], slide[2], E, Y), pivot: slide });
  // Everything as it is with the others, only that nobody has ever touched it.
  fifth.add(lab('bunk'), v.x1 - 0.5, 36.9, W + Math.PI / 2 - Math.PI, Y).add(lab('deep_folded'), v.x1 - 0.55, 37.55, 0.2, Y + 0.49, false).add(T.teacherDesk, -24, v.z1 - 0.45, N, Y).add(T.chair, -24.1, v.z1 - 1.15, 0, Y).add(lab('drain'), -24.4, 36.2, 0, Y, false).add(T.speaker, v.x1, 34.4, W, Y + 2.4, false).add(lab('stool'), v.x1 - 0.5, 35.2, 0, Y);
  fifth.add(made('sign_cap'), v.x1, 36.9, W, Y + 1.95, false).add(lab('cell_light'), -24.6, 36.9, E, v.top, false);
  moving.push({ name: 'sheet_fifth', mesh: set(lab('sheet_table'), -24.2, v.z1 - 0.52, N, Y + 0.771) });

  // --- what there is to see by
  const lotAt = (x: number, z: number): Lot => { const id = (Object.keys(lots) as Room[]).find((r) => { const a = A[r]; return x >= a.x0 - 0.01 && x <= a.x1 + 0.01 && z >= a.z0 - 0.01 && z <= a.z1 + 0.01; }); if (!id) throw new Error(`a lamp in a wall: ${x}, ${z}`); return lots[id]; };
  FAR_LAMPS.forEach((l) => { lotAt(l.x, l.z).add(lab('wall_lamp'), l.x, l.z, l.yaw, l.y, false); shine(l.x + 0.13 * Math.sin(l.yaw), l.y, l.z + 0.13 * Math.cos(l.yaw), 0.09, 5.4, 0); });
  FAR_TUBES.forEach((l) => { const lot = lotAt(l.x, l.z), a = AREAS.nave, top = l.x < a.x1 && l.x > a.x0 && l.z < a.z1 ? a.top : l.y + 0.7; lot.add(T.tubeLamp, l.x, l.z, 0, l.y, false); for (const dx of [-0.5, 0.5]) if (top - l.y > 0.05) lot.add(pipe([[l.x + dx, l.y, l.z], [l.x + dx, Math.min(top, top), l.z]], 0.006, STEEL, 5), 0, 0, 0, 0, false); shine(l.x, l.y - 0.24, l.z, 0.3, l.power, 1); });
  shine(SEAT.x, u.top - LONG - 0.14, SEAT.z + 0.4, 0.22, 15, 2);
  for (const s of [-1, 1]) shine(-24.6, v.top - 0.1, 36.9 + s * 0.2, 0.25, 6.5, 2);
  // What gets in by the ways from where one has come.
  shine(A.nave.x1 + 0.3, Y + 1.8, WAYS.nave.z, 0.4, 2.4, 0); shine(A.stacks.x0 - 0.3, Y + 1.8, WAYS.stacks.z, 0.4, 1.6, 0);
  SEEKERS.slice(ABOVE).forEach((w, i) => { lotAt(w.x, w.z).add(made('seek'), w.x, w.z, w.yaw, w.y, false); moving.push({ name: `seek_${i + ABOVE}`, mesh: set(made('seek_needle'), w.x, w.z, w.yaw, w.y), pivot: [w.x, w.y, w.z] }); });

  const names = Object.keys(lots) as Room[], coarse = shells(50);
  return {
    lights: LIGHTS, moving,
    statics: [...names.map((r) => ({ name: `shell_${r}`, mesh: seen[r] })), ...names.flatMap((r) => (lots[r].seen.length ? lots[r].split(() => `set_${r}`, FAIR) : []))],
    solids: [{ name: 'shell', mesh: merge(...names.map((r) => coarse[r])) }, { name: 'set', mesh: merge(...names.flatMap((r) => lots[r].solid)) }],
  };
};
