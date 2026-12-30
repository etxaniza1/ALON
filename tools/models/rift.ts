import { AREAS, ARENA, BROAD, CANNONS, CLASS_TUBES, CORE, DOWN, FIELD_FLOODS, FIELD_TUBES, GATES, HEART, OWN_TARGET, PIT, PLINTH, PODS, PORTAL, RIFT_LAMPS, SCORE, STAND, START, STUDY, SUITS, TARGETS, WAYS, areaAt, type Way } from '../../src/world/lab/layout.ts';
import { FLOATS } from '../../src/world/lab/floats.ts';
import type { BakeLight } from './bake.ts';
import { crafted } from './crafted.ts';
import type { GlbNode } from './glb.ts';
import { Lot, lift, set } from './kit.ts';
import { E, FLOOR, N, RAW, S, STEEL, W, WALL, made as lab, over, room } from './lab.ts';
import { merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, pipe, pitch, sheetY, wallFace, type Hole } from './solid.ts';

/** What it was all built round, the gates beside it, and a floor to fight on, and where they were taught. */
const made = crafted('rift.bin.gz'), big = crafted('park.bin.gz');
const A = AREAS, STEP = 0.4, FAIR = 0.002;
const SOIL: Look = { color: '#8d8069', pattern: 11 };
export const RIFT_ROOMS = ['core', 'lock', 'field', 'class'] as const;
type Room = (typeof RIFT_ROOMS)[number];

const LIGHTS: BakeLight[] = [];
const shine = (x: number, y: number, z: number, r: number, power: number, channel: number): void => { LIGHTS.push({ p: [x, y, z], r, power, channel, down: false }); };
const gap = (w: Way): Hole => { const at = w.across === 'x' ? w.z : w.x, y = w.y ?? DOWN; return { a0: at - w.half, a1: at + w.half, y0: y, y1: y + w.h }; };

const shells = (step: number): Record<Room, Mesh> => {
  const w = WAYS, c = A.core, f = A.field, b = BROAD, q = STAND, high = CORE + 1.9;
  // Lined as high as one can reach, and bare over that.
  const banded = (axis: 'x' | 'z', at: number, dir: 1 | -1, a0: number, a1: number, y0: number, y1: number, holes: Hole[] = []): Mesh => (holes.length ? wallFace(axis, at, dir, a0, a1, y0, y1, RAW, holes, step) : merge(wallFace(axis, at, dir, a0, a1, y0, high, WALL, [], step), wallFace(axis, at, dir, a0, a1, high, y1, RAW, [], step)));
  return {
    core: merge(
      sheetY(c.x0, c.x1, b.ledge, c.z1, CORE, 1, RAW, step), sheetY(c.x0, c.x1, c.z0, b.ledge, PIT, 1, RAW, step), sheetY(c.x0, c.x1, c.z0, c.z1, c.top, -1, RAW, step),
      wallFace('x', b.ledge, 1, c.x0, c.x1, CORE, PIT, RAW, [], step), wallFace('x', c.z0, 1, c.x0, c.x1, PIT, c.top, RAW, [gap(w.core)], step), banded('x', c.z1, -1, c.x0, c.x1, CORE, c.top),
      ...([[c.x0, 1], [c.x1, -1]] as const).flatMap(([x, d]) => [banded('z', x, d, b.ledge, c.z1, CORE, c.top), wallFace('z', x, d, c.z0, b.ledge, PIT, c.top, RAW, [], step)]),
      ...Array.from({ length: b.count - 1 }, (_, i) => merge(brick(b.x0, b.x1, CORE, PIT - b.rise * (i + 1), b.ledge + b.one * i, b.ledge + b.one * (i + 1), RAW, 0, 0.4), brick(b.x0 + 0.01, b.x1 - 0.01, PIT - b.rise * (i + 1) - 0.03, PIT - b.rise * (i + 1) + 0.003, b.ledge + b.one * (i + 1) - 0.05, b.ledge + b.one * (i + 1) + 0.004, STEEL, 0.002, 0.4))),
    ),
    class: room(A.class, FLOOR, WALL, { z1: [gap(w.class)] }, step, RAW),
    lock: room(A.lock, FLOOR, WALL, { z0: [gap(w.lock)], z1: [gap(w.test)] }, step, RAW),
    field: merge(
      room(f, SOIL, RAW, { z1: [gap(w.field)] }, step, RAW),
      brick(q.x0, q.x1, ARENA, DOWN, q.z, f.z1, RAW, 0, 0.4), ...Array.from({ length: q.count - 1 }, (_, i) => merge(brick(q.x0, q.x1, ARENA, DOWN - q.rise * (i + 1), q.z - q.one * (i + 1), q.z - q.one * i, RAW, 0, 0.4), brick(q.x0 + 0.01, q.x1 - 0.01, DOWN - q.rise * (i + 1) - 0.03, DOWN - q.rise * (i + 1) + 0.003, q.z - q.one * (i + 1) - 0.004, q.z - q.one * (i + 1) + 0.05, STEEL, 0.002, 0.4))),
    ),
  };
};

export interface RiftParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildRift = (): RiftParts => {
  LIGHTS.length = 0;
  const seen = shells(STEP), lots: Record<Room, Lot> = { core: new Lot(), lock: new Lot(), field: new Lot(), class: new Lot() }, { core, lock, field, class: taught } = lots, moving: GlbNode[] = [];
  const block = (lot: Lot, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => { lot.solid.push(brick(x0, x1, y0, y1, z0, z1, RAW, 0, 50)); };
  const move = (name: string, m: Mesh, x: number, y: number, z: number, yaw = 0, error: number | undefined = FAIR): void => { moving.push({ name, mesh: set(m, x, z, yaw, y), pivot: [x, y, z], ...(error ? { error } : {}) }); };
  const onWall = (m: Mesh): Mesh => pitch(m, E);

  // --- the way in, and what shut it: out there, in the room before
  const c = A.core, b = BROAD, P = PORTAL, w = WAYS.core; core.add(made('core_frame'), w.x, w.z, S, PIT, false);
  for (const s of [-1, 1]) block(core, w.x + s * 2.56 - 0.06, w.x + s * 2.56 + 0.06, PIT, PIT + 3.2, w.z - 0.17, w.z + 0.17);
  // --- along the ledge
  const railed = (x0: number, x1: number): void => { const n = Math.round((x1 - x0) / 2); for (let i = 0; i < n; i++) core.add(made('ledge_rail'), x0 + ((x1 - x0) * i) / n, b.ledge - 0.06, 0, PIT, false); core.add(pipe([[x1, PIT, b.ledge - 0.06], [x1, PIT + 1.05, b.ledge - 0.06]], 0.02, STEEL, 9), 0, 0, 0, 0, false); block(core, x0, x1, PIT, PIT + 1.15, b.ledge - 0.09, b.ledge - 0.03); };
  railed(c.x0 + 0.03, b.x0); railed(b.x1, c.x1 - 0.03);
  for (const x of [b.x0 + 0.04, b.x1 - 0.04]) { const lo = CORE, end = b.ledge + b.one * (b.count - 0.6); for (const y of [0.52, 1.05]) core.add(pipe([[x, PIT + y, b.ledge - 0.06], [x, lo + y + 0.1, end]], y > 1 ? 0.022 : 0.017, STEEL, 9), 0, 0, 0, 0, false); core.add(pipe([[x, lo, end], [x, lo + 1.15, end]], 0.02, STEEL, 9), 0, 0, 0, 0, false); for (let i = 0; i < b.count - 1; i++) { const y = PIT - b.rise * (i + 1), z = b.ledge + b.one * i; block(core, x - 0.04, x + 0.04, CORE, y + 1.2, z, z + b.one); } }
  // They stood behind these. On this side of them everything has been knocked over; on the other it is burnt.
  for (const [x, yaw] of [[-24.4, 0.04], [-20.6, -0.06]] as const) core.add(made('blast_wall'), x, 33.55, yaw, PIT);
  core.add(lab('console'), -24.4, 32.95, N, PIT).add(lab('console'), -20.7, 33, N, PIT).add(over(pitch(lab('stool'), 1.35)), -22.6, 33.3, 0.7, PIT).add(lab('stool'), -18.6, 33.2, 0.3, PIT).add(T.lockers(3), -16.8, c.z0 + 0.21, S, PIT).add(lab('drawers'), -15.2, c.z0 + 0.32, S, PIT).add(made('pole_rack'), -13.2, c.z0, S, PIT).add(T.speaker, -18.2, c.z0, S, PIT + 2.8, false).add(lab('sign_hearts'), w.x, c.z0, S, PIT + 4.1, false);
  move('sheet_core', lab('sheet_table'), -20.95, PIT + 0.83, 33.04, 0.2, 0);

  // --- the ring, and what was on the floor before it
  core.add(made('ring_big'), P.x, P.z, 0, CORE + P.y, false).add(made('floor_cables'), P.x, P.z, 0, CORE, false).add(made('burst'), P.x + 0.6, P.z - 0.4, 0.3, CORE + 0.004, false);
  for (let i = 0; i < 16; i++) { const a = P.gap[1] + 0.12 + (i / 15) * (Math.PI * 2 - (P.gap[1] - P.gap[0]) - 0.24), x = P.x + (P.r + 0.24) * Math.cos(a), y = CORE + P.y + (P.r + 0.24) * Math.sin(a); if (y < CORE + 3.6) block(core, x - 0.34, x + 0.34, y - 0.34, y + 0.34, P.z - 0.4, P.z + 0.4); }
  for (const s of [-1, 1]) block(core, P.x + s * 2.1 - 0.4, P.x + s * 2.1 + 0.4, CORE, CORE + 1.6, P.z - 1.25, P.z + 1.25);
  for (let i = 0; i < 8; i++) { const a = ((90 + 22 + i * 40.5) * Math.PI) / 180; move(`glow_${i}`, made('ring_lamp'), P.x + (P.r + 0.24) * Math.cos(a), CORE + P.y + (P.r + 0.24) * Math.sin(a), P.z, 0, 0); }
  // Both sides of it have them.
  core.add(made('plinth'), PLINTH.x, PLINTH.z, 0, CORE, false); block(core, PLINTH.x - 0.86, PLINTH.x + 0.86, CORE, CORE + PLINTH.h, PLINTH.z - 0.86, PLINTH.z + 0.86); for (const s of [-1, 1]) block(core, PLINTH.x + s * 0.56 - 0.07, PLINTH.x + s * 0.56 + 0.07, CORE, CORE + 1.75, PLINTH.z + 0.2, PLINTH.z + 0.4);
  // Four more were stood round it. None of these was opened by whoever had shut it.
  for (const k of SUITS) {
    const q = PODS[k], dx = PLINTH.x - q.x, dz = PLINTH.z - q.z, yaw = Math.atan2(dx, dz), wide = k === 'spades' || k === 'clubs' ? 0.86 : 0.7;
    core.add(made(`pod_${k}`), q.x, q.z, yaw, CORE, false).add(made(`pod_cable_${Math.hypot(dx, dz) > 6 ? 'b' : 'a'}`), q.x, q.z, yaw, CORE, false); block(core, q.x - wide, q.x + wide, CORE, CORE + 2.3, q.z - wide, q.z + wide);
    move(`pod_${k}`, made(`pod_lit_${k}`), q.x, CORE, q.z, yaw, 0);
  }
  // And each went its own way, by where there was none.
  moving.push({ name: 'prints_out', mesh: merge(...SUITS.map((k) => { const { from: [x, z], to } = PODS[k]; return set(made(`trail_${k}`), x, z, Math.atan2(x - to[0], z - to[1]), CORE + 0.002); })) });
  core.add(made('gantry'), P.x - 0.4, P.z - 0.6, 0.12, CORE + 7.6, false).add(made('gantry'), P.x + 0.6, 36.2, -0.05, c.top - 1.15, false);
  core.add(made('heart_lamp'), HEART.x, HEART.z, 0, HEART.y, false).add(pipe([[HEART.x, HEART.y + 0.5, HEART.z], [HEART.x, c.top, HEART.z]], 0.024, STEEL, 8), 0, 0, 0, 0, false);
  core.add(over(pitch(made('ring_piece'), 0.3)), -13.5, 38.1, 0.9, CORE).add(made('lump_4'), -14.4, 43.6, 0.4, CORE + 0.12).add(made('lump_1'), -17.8, 45.7, 2, CORE + 0.08).add(made('lump_2'), -15.8, 37.8, 1.1, CORE + 0.06, false);
  FLOATS.forEach((f, i) => { move(`float_${i}`, set(f.kind === 'piece' ? made('ring_piece') : made(`lump_${f.kind}`), 0, 0, 0, 0, f.size), f.x, CORE + f.y, f.z, f.yaw); });
  // What holds the walls apart, what comes and goes along them, and where it has gone in.
  for (const x of [-30.4, -23, -17.4]) { core.add(brick(x - 0.26, x + 0.26, CORE, c.top, c.z1 - 0.34, c.z1, RAW, 0.015, 0.4), 0, 0, 0, 0); core.add(brick(x - 0.22, x + 0.22, c.top - 0.5, c.top, c.z0, c.z1, RAW, 0.015, 0.4), 0, 0, 0, 0, false); }
  for (const z of [38, 43.6]) for (const [x0, x1] of [[c.x0, c.x0 + 0.34], [c.x1 - 0.34, c.x1]] as const) core.add(brick(x0, x1, CORE, c.top, z - 0.26, z + 0.26, RAW, 0.015, 0.4), 0, 0, 0, 0);
  for (let x = c.x0 + 1; x < c.x1 - 0.5; x += 2) core.add(lab('duct'), x, c.z1 - 0.6, 0, CORE + 5.4, false).add(lab('cables'), x, c.z1, N, CORE + 4.3, false).add(lab('cables'), x, c.z0, S, PIT + 4.9, false);
  core.add(set(lab('deep_ripple'), 0, 0, 0, 0, 1.25), c.x1, 41.1, W, CORE + 1.5, false).add(set(lab('cuts_a'), 0, 0, 0, 0, 1.7), c.x0, 41.5, E, CORE - 0.1, false).add(set(lab('cuts_b'), 0, 0, 0, 0, 1.3), c.x0, 40.4, E, CORE - 0.2, false);
  core.add(set(lab('vines'), 0, 0, 0, 0, 1.4), -26.6, c.z1, N, CORE, false).add(lab('heave'), -26.4, 46.4, 0.3, CORE, false).add(set(lab('crystals_a'), 0, 0, 0, 0, 1.8), -13, 46.3, 0.8, CORE).add(set(lab('crystals_b'), 0, 0, 0, 0, 1.6), -14.6, 46.8, 2, CORE).add(lab('crystals_c'), -16.2, 46.2, 1, CORE, false).add(lab('crystals_d'), -12.7, 44.4, 2, CORE, false).add(onWall(set(lab('crystals_b'), 0, 0, 0, 0, 1.5)), -14.2, c.z1, N, CORE + 2, false);
  for (const [x, z] of [[-28.4, 38.6], [-19.2, 36.8]] as const) core.add(lab('drain'), x, z, 0, CORE, false);
  core.add(T.clock, c.x1, 33, W, PIT + 2.6, false).add(lab('gurney'), -31.8, 36.4, 0.06, CORE).add(lab('trolley'), -31.6, 45.2, 1.2, CORE);

  // --- three gates
  const l = A.lock, G = GATES; for (const z of G.z) { lock.add(made('bulkhead'), G.x, z, 0, PIT, false); for (const [x0, x1] of [[l.x0, G.x - G.half], [G.x + G.half, l.x1]] as const) block(lock, x0, x1, PIT, l.top, z - 0.2, z + 0.2); }
  G.z.slice(0, 2).forEach((z, i) => { move(`gate_${i}`, made('gate_slab'), G.x, PIT, z); });
  // The last was opened from the other side.
  lock.add(made('gate_scars'), G.x, G.z[2], 0, PIT, false).add(over(pitch(made('gate_torn'), E - 0.02)), G.x - 0.55, 43.5, 0.3, PIT + 0.02, false); block(lock, l.x0, G.x - 1.2, PIT, PIT + 0.3, 42.4, 44.6);
  lock.add(made('stand_plate'), G.x, G.plate, 0, PIT, false).add(made('gate_button'), G.button.x, G.button.z, W, PIT).add(made('count_dial'), G.dial.x, G.z[1] - 0.27, N, PIT + G.dial.y, false);
  move('count_needle', made('count_needle'), G.dial.x, PIT + G.dial.y - 0.09, G.z[1] - 0.27, N, 0);
  lock.add(made('watch_eye'), l.x0, 36, E, PIT + 2.7, false).add(made('watch_eye'), l.x1, 33.4, W, PIT + 2.7, false).add(made('watch_eye'), l.x0, 41, E + 0.4, PIT + 2.7, false).add(made('watch_eye'), l.x1, 37, W, PIT + 2.7, false).add(made('watch_eye'), l.x1, 45, W, PIT + 2.7, false);
  lock.add(made('pole_rack'), l.x0, 35, E, PIT, false).add(made('nozzles'), l.x0, 39.8, E, PIT + 2.4, false).add(made('nozzles'), l.x1, 38.6, W, PIT + 2.4, false).add(made('nozzles'), l.x1, 42.7, W, PIT + 2.4, false).add(lab('drain'), G.x, 38.9, 0, PIT, false).add(lab('drain'), G.x, 46.6, 0, PIT, false).add(T.speaker, l.x0, 37.7, E, PIT + 2.7, false);
  lock.add(set(lab('cuts_a'), 0, 0, 0, 0, 1.5), l.x1, 44.2, W, PIT + 0.1, false).add(set(lab('cuts_b'), 0, 0, 0, 0, 1.4), l.x0, 40.5, E, PIT, false);
  moving.push({ name: 'sheet_lock', mesh: set(onWall(lab('sheet_table')), l.x1 - 0.012, 34.6, W, PIT + 1.45) });
  lock.add(lab('lining_out'), WAYS.test.x, WAYS.test.z, S, PIT, 'exact').add(over(pitch(lab('out_a'), E - 0.03)), WAYS.test.x - 0.5, 46.4, 2.2, PIT, false);

  // --- where they fought
  const f = A.field, q = STAND, D = ARENA;
  for (const x of [q.x0 + 0.05, q.x1 - 0.05]) { const end = q.z - q.one * (q.count - 0.6); for (const y of [0.52, 1.05]) field.add(pipe([[x, DOWN + y, f.z1 - 0.05], [x, DOWN + y, q.z], [x, D + y + 0.1, end]], y > 1 ? 0.022 : 0.017, STEEL, 9), 0, 0, 0, 0, false); for (const [z, y] of [[f.z1 - 0.1, DOWN], [q.z, DOWN], [end, D]] as const) field.add(pipe([[x, y, z], [x, y + 1.12, z]], 0.02, STEEL, 9), 0, 0, 0, 0, false); block(field, x - 0.04, x + 0.04, D, DOWN + 1.15, q.z, f.z1); for (let i = 0; i < q.count - 1; i++) block(field, x - 0.04, x + 0.04, D, DOWN - q.rise * (i + 1) + 1.2, q.z - q.one * (i + 1), q.z - q.one * i); }
  CANNONS.forEach((k, i) => { field.add(made('cannon_socket'), k.x, f.z0, S, D + k.y + 0.62, false); field.add(merge(made('cannon')), k.x, f.z0 + 0.02, S, D + k.y, false); block(field, k.x - 0.5, k.x + 0.5, D, D + k.y + 0.5, f.z0, f.z0 + 0.55); move(`cannon_${i}`, made('cannon_lamp'), k.x, D + k.y + 0.62, f.z0 + 0.02, 0, 0); });
  field.add(made('start_post'), START.x, START.z, 0, D);
  TARGETS.forEach((t, i) => move(`target_${i}`, made('cutout'), t.x, D, t.z, t.yaw)); move('target_own', made('cutout_own'), OWN_TARGET.x, D, OWN_TARGET.z);
  field.add(made('score'), SCORE.x, SCORE.z, E, D + SCORE.y, false); move('score_own', made('score_own'), SCORE.x, D + SCORE.y, SCORE.z, E, 0);
  field.add(made('low_wall'), -27.7, -6.3, 0.05, D).add(made('low_wall'), -23.6, -11.8, -0.4, D).add(made('sand_wall'), -31.8, -8, 0.3, D).add(made('sand_wall'), -24, -7.4, -0.2, D).add(made('sand_wall'), -27.2, -15.4, 0.1, D).add(made('plank_wall'), -29.8, -13.8, 0.15, D).add(made('plank_wall'), -21.6, -13.7, -0.3, D).add(made('hedgehog'), -34.2, -13.4, 0.4, D).add(made('hedgehog'), -25, -17.2, 1.2, D).add(made('hedgehog'), -20.8, -7.4, 2, D);
  field.add(made('crater'), -29.4, -12.9 + 3.6, 0.6, D, false).add(set(made('crater'), 0, 0, 0, 0, 0.7), -23.4, -14.8, 2, D, false).add(set(made('burst'), 0, 0, 0, 0, 0.42), -29.4, -9.3, 0, D + 0.02, false).add(set(made('burst'), 0, 0, 0, 0, 0.34), -23.4, -14.8, 1, D + 0.02, false).add(set(made('burst'), 0, 0, 0, 0, 0.5), -33, -16.2, 2, D + 0.006, false);
  field.add(made('cargo_net'), f.x1, -4.4, W, D, false).add(set(lab('cuts_a'), 0, 0, 0, 0, 2.4), f.x0, -13.6, E, D + 0.1, false).add(set(lab('cuts_b'), 0, 0, 0, 0, 2.2), f.x1, -15.2, W, D - 0.5, false).add(set(lab('deep_ripple'), 0, 0, 0, 0, 1.3), f.x0, -16.6, E, D + 1.9, false).add(set(lab('crystals_b'), 0, 0, 0, 0, 1.5), -35.2, -18.4, 0.6, D).add(lab('crystals_c'), -34.2, -18.2, 2, D, false).add(set(lab('crystals_a'), 0, 0, 0, 0, 1.3), -20.1, -18.5, 1, D);
  const fallen = (x: number, z: number, yaw: number, lean: number): void => { field.add(over(pitch(lift(merge(lab('gun_stand_bare'), lab('gun')), 1.32, -0.62), lean)), x, z, yaw, D); }; fallen(-34.6, -2.4, 1.9, 1.45); fallen(-20.8, -11.2, 3.4, 1.5);
  field.add(T.bench, -31.6, f.z1 - 0.22, N, D).add(T.bench, -29.4, f.z1 - 0.22, N, D).add(T.hooks, -30.5, f.z1, N, D + 0.2, false).add(T.lockers(2), -34.6, f.z1 - 0.21, N, D).add(T.lockers(), -33.4, f.z1 - 0.21, N, D).add(big('basket'), -27.6, f.z1 - 0.5, 0.4, D).add(T.extinguisher, -25, f.z1 - 0.1, N, D).add(T.speaker, -28, f.z1, N, DOWN + 2.6, false).add(T.clock, SCORE.x, SCORE.z - 2.4, E, D + 3, false).add(T.sideTable, f.x0, -1.2, E, D);
  move('sheet_field', lab('sheet_table'), f.x0 + 0.22, D + 0.765, -1.2, E + 0.1, 0);
  // Padded along both sides, as far up as one is thrown.
  for (const [x, yaw] of [[f.x0, E], [f.x1, W]] as const) for (let z = f.z0 + 0.9; z < -6.6; z += 1.62) if (yaw === W || Math.abs(z + 16.6) > 1.6) field.add(made('wall_pad'), x, z, yaw, D + 0.1, false);
  field.add(made('ruin'), -34.4, -11.4 + 0.2, -0.25, D, false).add(made('wire_coil'), -28, -11.4, 0.12, D).add(made('wire_coil'), -30.8, -17.6, -0.3, D).add(made('wire_coil'), -22.6, -9.4, 0.5, D);
  for (let i = 0; i < 6; i++) { const u = 0.3 + 0.6 * i, c0 = Math.cos(-0.25), s0 = Math.sin(-0.25), px = -34.4 + c0 * u, pz = -11.2 - s0 * u; block(field, px - 0.32, px + 0.32, D, D + (i < 4 ? 1.6 : 0.6), pz - 0.14, pz + 0.14); }
  for (let i = 0; i < 4; i++) { const u = 0.3 + 0.55 * i, px = -34.4 + Math.sin(-0.25) * u, pz = -11.2 + Math.cos(-0.25) * u; block(field, px - 0.14, px + 0.14, D, D + (i < 3 ? 1.6 : 0.6), pz - 0.3, pz + 0.3); }
  for (const [x, z] of [[-20.6, -1.6], [-20.6, -2.9]] as const) { field.add(made('hung_bag'), x, z, x + z, D + 3.2, false); field.add(pipe([[x, D + 3.2, z], [x, f.top, z]], 0.01, STEEL, 5), 0, 0, 0, 0, false); block(field, x - 0.17, x + 0.17, D + 0.95, D + 2.1, z - 0.17, z + 0.17); }
  SUITS.forEach((k, i) => { const [x, z] = ([[-35.3, -7.6], [-20.2, -12.4], [-30.4, -18.6], [-24.8, -18.6]] as const)[i]!; field.add(made(`flag_${k}`), x, z, 0.4 * i - 0.5, D); });
  for (const x of [-32.4, -27.7, -23]) field.add(brick(x - 0.16, x + 0.16, f.top - 0.42, f.top, f.z0, f.z1, RAW, 0.015, 0.4), 0, 0, 0, 0, false);
  for (let x = -35; x < -20; x += 2) field.add(lab('duct'), x, -18.7, 0, f.top - 0.4, false).add(lab('cables'), x, f.z1, N, DOWN + 3.2, false);
  // Its doors open into it.
  { const g = WAYS.field; moving.push({ name: 'leaf_field_frame', mesh: set(lab('lining_out'), g.x, g.z, S, DOWN) }); field.solid.push(set(lab('lining_out'), g.x, g.z, S, DOWN)); for (const [n, s] of [['out_a', -1], ['out_b', 1]] as const) { const x = g.x + s * g.half; moving.push({ name: `leaf_field_${n.at(-1)}`, mesh: set(lab(n), x, g.z, S, DOWN), pivot: [x, DOWN, g.z], error: FAIR }); } }

  // --- where they were taught: with their backs to the door
  { const r = A.class, K = STUDY, g = WAYS.class, Y = PIT;
    taught.add(made('books_high'), -31.2, r.z0, S, Y).add(made('books_high'), -24.6, r.z0, S, Y).add(made('book_ladder'), -30.4, r.z0, S, Y).add(made('books_low'), r.x1, 8.4, W, Y).add(made('books_low'), r.x1, 10.4, W, Y).add(made('screen_'), K.screen.x, r.z0, S, Y + K.screen.y, false).add(made('projector'), K.projector.x, K.projector.z, 0, Y).add(made('globe_stand'), -29.6, 5.5, 0.5, Y);
    K.desks.forEach(([x, z], i) => { taught.add(T.desk, x, z, N, Y).add(T.chair, x, z + 0.62, N + 0.12 * (i - 1.5), Y).add(made('exercise_book'), x - 0.02, z, N + 0.05 * (i - 1), Y + 0.765, false).add(made('desk_lamp'), x + 0.2, z - 0.14, N, Y + 0.765, false); shine(x + 0.2, Y + 1.03, z - 0.19, 0.08, 1.5, 0); });
    const t = K.teacher; taught.add(T.teacherDesk, t.x, t.z, S, Y).add(T.chair, t.x + 0.1, t.z - 0.62, 0.2, Y).add(made('desk_lamp'), t.x + 0.42, t.z - 0.05, S, Y + 0.77, false).add(lab('folders'), t.x - 0.45, t.z, 0.3, Y + 0.77, false).add(T.bin, t.x - 1.05, t.z - 0.4, 0, Y); shine(t.x + 0.42, Y + 1.03, t.z, 0.08, 1.8, 0);
    for (let i = 0; i < 7; i++) move(`slide_${i}`, made(`slide_${i}`), K.screen.x, Y + K.screen.y, r.z0, S, 0);
    move('study_teacher', lab('sheet_table'), t.x - 0.05, Y + 0.771, t.z + 0.02, S + 0.08, 0); move('study_task', lab('sheet_table'), K.desks[1][0] - 0.24, Y + 0.771, K.desks[1][1] + 0.06, N - 0.2, 0);
    // Along the walls: what they hung up as they came in, what they had to learn, and what has got in since.
    taught.add(T.hooks, -30.6, r.z1, N, Y, false).add(T.lockers(2), -24.6, r.z1 - 0.21, N, Y).add(T.board, r.x0, 8.6, E, Y + 1.6, false).add(T.clock, r.x1, 6.4, W, Y + 2.6, false).add(T.speaker, r.x0, 5.4, E, Y + 3, false).add(T.radiator, r.x0, 11.4, E, Y).add(made('watch_eye'), r.x1, 12.8, W, Y + 3, false);
    SUITS.forEach((k, i) => { taught.add(made(`flag_${k}`), i % 2 ? r.x1 - 0.45 : r.x0 + 0.45, i < 2 ? 12.7 : 6.6, i % 2 ? W : E, Y); });
    taught.add(set(lab('vines'), 0, 0, 0, 0, 1.2), r.x0, 13, E, Y, false).add(lab('crystals_c'), -23.9, 12.6, 1, Y, false);
    for (const z of [7.6, 10.6]) taught.add(brick(r.x0, r.x1, r.top - 0.4, r.top, z - 0.18, z + 0.18, RAW, 0.015, 0.4), 0, 0, 0, 0, false);
    for (const o of CLASS_TUBES) { taught.add(T.tubeLamp, o.x, o.z, 0, o.y, false); for (const dx of [-0.5, 0.5]) taught.add(pipe([[o.x + dx, o.y, o.z], [o.x + dx, r.top, o.z]], 0.006, STEEL, 5), 0, 0, 0, 0, false); shine(o.x, o.y - 0.24, o.z, 0.3, o.power, 1); }
    for (const s of [-1.6, 1.6]) shine(g.x + s, Y + 2.3, g.z + 0.6, 0.12, 3.6, 0); shine(-27.6, Y + 4, 17, 0.4, 9, 1);
    // Its doors open into it.
    moving.push({ name: 'leaf_class_frame', mesh: set(lab('lining_out'), g.x, g.z, S, Y) }); taught.solid.push(set(lab('lining_out'), g.x, g.z, S, Y));
    for (const [n, s] of [['out_a', -1], ['out_b', 1]] as const) { const x = g.x + s * g.half; moving.push({ name: `leaf_class_${n.at(-1)}`, mesh: set(lab(n), x, g.z, S, Y), pivot: [x, Y, g.z], error: FAIR }); } }

  // --- what there is to see by
  const lotAt = (x: number, z: number): Lot => { const id = areaAt(x, z, 0.01); if (!id || !(id in lots)) throw new Error(`a lamp in a wall: ${x}, ${z}`); return lots[id as Room]; };
  for (const o of RIFT_LAMPS) { lotAt(o.x, o.z).add(lab('wall_lamp'), o.x, o.z, o.yaw, o.y, false); shine(o.x + 0.13 * Math.sin(o.yaw), o.y, o.z + 0.13 * Math.cos(o.yaw), 0.09, o.power, 0); }
  for (const o of FIELD_TUBES) { field.add(T.tubeLamp, o.x, o.z, 0, o.y, false); for (const dx of [-0.5, 0.5]) field.add(pipe([[o.x + dx, o.y, o.z], [o.x + dx, f.top, o.z]], 0.006, STEEL, 5), 0, 0, 0, 0, false); shine(o.x, o.y - 0.24, o.z, 0.3, o.power, 1); }
  const trial = crafted('trial.bin.gz'); for (const o of FIELD_FLOODS) { field.add(trial('flood'), o.x, o.z, N, o.y, false); shine(o.x, o.y - 0.43, o.z - 0.28, 0.2, 34, 2); }
  field.add(trial('truss'), -27.6, FIELD_FLOODS[0]!.z, 0, FIELD_FLOODS[0]!.y, false);
  // What it gives when it is on: in front of it and behind.
  for (const z of [-0.7, 0.7]) shine(P.x, CORE + P.y, P.z + z, 1.4, 60, 2);
  shine(HEART.x, HEART.y - 0.45, HEART.z, 0.2, 30, 3);
  // And what gets in from where one has come.
  shine(WAYS.lock.x, PIT + 1.8, A.lock.z0 - 0.4, 0.3, 1.2, 0); shine(w.x, PIT + 2, w.z - 0.5, 0.4, 2.4, 0); shine(WAYS.field.x, DOWN + 1.8, 3.4, 0.3, 1.6, 1);

  const coarse = shells(50);
  return {
    lights: LIGHTS, moving,
    statics: [...RIFT_ROOMS.map((r) => ({ name: `shell_${r}`, mesh: seen[r] })), ...RIFT_ROOMS.flatMap((r) => lots[r].split(() => `set_${r}`, FAIR))],
    solids: [{ name: 'shell', mesh: merge(...RIFT_ROOMS.map((r) => coarse[r])) }, { name: 'set', mesh: merge(...RIFT_ROOMS.flatMap((r) => lots[r].solid)) }],
  };
};
