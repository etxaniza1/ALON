import { AREAS, FLOODS, FRONT, GLASS, LONE, LONG, OWN_LAMPS, OWN_TUBES, PIT, STOOD, TOWER, WATCHERS, WAYS, areaAt, type Way } from '../../src/world/lab/layout.ts';
import type { BakeLight } from './bake.ts';
import { crafted } from './crafted.ts';
import type { GlbNode } from './glb.ts';
import { Lot, set } from './kit.ts';
import { E, FLOOR, N, RAW, S, STEEL, W, WALL, made as lab, over, pane, random, room } from './lab.ts';
import { merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, pipe, pitch, wallFace, type Hole } from './solid.ts';

/** Behind the cell that was got ready and never used: where all of it was tried out. */
const made = crafted('trial.bin.gz'), search = crafted('search.bin.gz'), big = crafted('park.bin.gz'), house = crafted('house.bin.gz');
const A = AREAS, Y = PIT;
/** Those of tools/models/home.ts: 40 a painted wall, 41 lino, 42 a painted day, 43 grass by the metre. */
const wall = (color: string): Look => ({ color, pattern: 40 }), lino = (color: string): Look => ({ color, pattern: 41 });
const DAY: Look = { color: '#ffffff', pattern: 42 }, LAWN: Look = { color: '#ffffff', pattern: 43 }, PALE: Look = { color: '#b7afa0', pattern: 42 }, STRAW: Look = { color: '#d9b98a', pattern: 43 };
const STEP = 0.36, FAIR = 0.002;
export const TRIAL_ROOMS = ['cloak', 'trial', 'booth', 'drop', 'work', 'long', 'still', 'nest'] as const;
type Room = (typeof TRIAL_ROOMS)[number];

const LIGHTS: BakeLight[] = [];
const shine = (x: number, y: number, z: number, r: number, power: number, channel: number): void => { LIGHTS.push({ p: [x, y, z], r, power, channel, down: false }); };
const gap = (w: Way): Hole => { const at = w.across === 'x' ? w.z : w.x; return { a0: at - w.half, a1: at + w.half, y0: Y, y1: Y + w.h }; };
const pane_: Hole = { ...gap(GLASS), y0: Y + 0.95 };

const shells = (step: number): Record<Room, Mesh> => {
  const w = WAYS;
  return {
    cloak: room(A.cloak, lino('#a3a69c'), wall('#8f9a94'), { z0: [gap(w.cloak)], z1: [gap(w.trial)] }, step, RAW),
    // Only the wall behind the house has been painted.
    trial: merge(room(A.trial, FLOOR, WALL, { z0: [gap(w.trial), pane_, gap(w.booth)], z1: null, x0: [gap(w.long)], x1: [gap(w.drop), gap(w.work)] }, step, RAW), wallFace('x', A.trial.z1, -1, A.trial.x0, A.trial.x1, Y, A.trial.top, DAY, [gap(w.nest)], step)),
    booth: room(A.booth, lino('#7f8076'), wall('#6f7a72'), { z1: [pane_, gap(w.booth)] }, step, RAW),
    drop: room(A.drop, RAW, RAW, { x0: [gap(w.drop)] }, step, RAW), work: room(A.work, FLOOR, WALL, { x0: [gap(w.work)] }, step, RAW),
    long: room(A.long, lino('#8f9489'), wall('#7d8a84'), { x1: [gap(w.long)], x0: [gap(w.still)] }, step, RAW),
    still: merge(room(A.still, STRAW, PALE, { x1: [gap(w.still)] }, step, PALE), wallFace('z', w.still.z - w.still.half, 1, A.still.x1, A.long.x0, Y, Y + w.still.h, RAW, [], step)),
    nest: room(A.nest, lino('#a2988a'), wall('#9d9484'), { z0: [gap(w.nest)] }, step, RAW),
  };
};

export interface TrialParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildTrial = (): TrialParts => {
  LIGHTS.length = 0;
  const seen = shells(STEP), lots = Object.fromEntries(TRIAL_ROOMS.map((r) => [r, new Lot()])) as Record<Room, Lot>, { cloak, trial, booth, drop, work, long, still, nest } = lots, moving: GlbNode[] = [];
  const block = (lot: Lot, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => { lot.solid.push(brick(x0, x1, Y + y0, Y + y1, z0, z1, RAW, 0, 50)); };
  const move = (name: string, m: Mesh, x: number, y: number, z: number, yaw = 0, error: number | undefined = FAIR): void => { moving.push({ name, mesh: set(m, x, z, yaw, Y + y), pivot: [x, Y + y, z], ...(error ? { error } : {}) }); };
  const facing = (w: Way): number => (w.across === 'x' ? E : S);

  // --- the ways
  for (const [id, lot] of [['trial', cloak], ['drop', trial], ['work', trial], ['long', trial]] as const) {
    const w: Way = WAYS[id], yaw = facing(w); moving.push({ name: `leaf_${id}_frame`, mesh: set(lab('lining_out'), w.x, w.z, yaw, Y) }); lot.solid.push(set(lab('lining_out'), w.x, w.z, yaw, Y));
    for (const [n, s] of [['out_a', -1], ['out_b', 1]] as const) { const x = w.across === 'x' ? w.x : w.x + s * w.half, z = w.across === 'x' ? w.z - s * w.half : w.z; moving.push({ name: `leaf_${id}_${n.at(-1)}`, mesh: set(lab(n), x, z, yaw, Y), pivot: [x, Y, z], error: FAIR }); }
  }
  // One that has no handle, and one like any other. Both are hung at the end towards +x.
  for (const [id, lot, name] of [['cloak', cloak, made('leaf_own')], ['booth', trial, lab('leaf_watch')]] as const) { const w = WAYS[id]; moving.push({ name: `leaf_${id}_frame`, mesh: set(lab('lining_watch'), w.x, w.z, S, Y) }); lot.solid.push(set(lab('lining_watch'), w.x, w.z, S, Y)); moving.push({ name: `leaf_${id}`, mesh: set(name, w.x, w.z, S, Y), pivot: [w.x + w.half - 0.012, Y, w.z], error: FAIR }); }
  nest.add(lab('lining_watch'), WAYS.nest.x, WAYS.nest.z, S, Y, 'exact');
  const sign = (m: Mesh, x: number, z: number, yaw: number): void => { trial.add(m, x, z, yaw, Y + 2.72, false); };
  for (const id of ['drop', 'work'] as const) sign(search('sign_none'), A.trial.x1, WAYS[id].z, W); sign(search('sign_none'), A.trial.x0, WAYS.long.z, E); cloak.add(search('sign_none'), WAYS.trial.x, A.cloak.z1, N, Y + 2.58, false);

  // --- what one of them was dressed in, from the last to the first
  const c = A.cloak; cloak.add(made('gowns'), c.x0, 59, E, Y, false).add(made('slippers'), c.x0, 59, E, Y).add(made('heights_own'), c.x1, 58.9, W, Y, false).add(T.bench, c.x1 - 0.22, 60, W, Y).add(T.radiator, c.x1 - 0.1, 57.3, W, Y + 0.02).add(lab('drain'), -23.6, 59.2, 0, Y, false).add(T.speaker, -21.8, c.z1, N, Y + 2.4, false);
  move('gown_last', made('gown_last'), c.x0, 0, 59, E);

  // --- the front of a house
  const t = A.trial, F = FRONT; trial.add(made('flat'), F.x, F.z, N, Y, false).add(made('tunnel'), F.x, F.z, N, Y, false).add(made('lawn_edge'), F.x, F.z, N, Y, false);
  trial.seen.push(brick(F.x - 6, F.x + 6, Y, Y + 0.03, F.z - 7.55, F.z, LAWN, 0, 0.36));
  for (const [a, b, h0, h1] of [[-F.half, -F.door, 0, F.h], [F.door, F.half, 0, F.h], [-F.door, F.door, F.high, F.h]] as const) block(trial, F.x + a, F.x + b, h0, h1, F.z - 0.03, F.z + 0.1);
  for (const s of [-1, 1]) block(trial, F.x + s * 0.57 - 0.05, F.x + s * 0.57 + 0.05, 0, 2.2, F.z, t.z1); block(trial, F.x - 0.6, F.x + 0.6, 2.1, 2.2, F.z, t.z1);
  for (const x of [-5, -2, 1.6, 4.9]) block(trial, F.x - x - 0.22, F.x - x + 0.22, 0, 0.9, F.z + 1.5, F.z + 2.45);
  const front = house('front_door'); move('front', { ...front, position: front.position.map((v, i) => (i % 3 === 0 ? v : i % 3 === 1 ? v - 0.2 : v - 4.07)) }, F.x, 0, F.z + 0.03, N); moving.at(-1)!.pivot = [F.x + F.door, Y, F.z + 0.03];
  trial.add(made('sign_blank'), -28.7, 68.5, N + 0.25, Y + 0.03).add(big('clump'), -27.2, 73.9, 1, Y + 0.03, false).add(big('clump'), -21.4, 74.2, 2.4, Y + 0.03, false).add(big('clump'), -19.6, 72.6, 0.4, Y + 0.03, false).add(big('clump'), -28.9, 71.8, 3, Y + 0.03, false);
  trial.add(made('truss'), F.x, FLOODS[0]!.z, 0, t.top - 0.95, false); for (const f of FLOODS) { trial.add(made('flood'), f.x, f.z, S, t.top - 0.95, false); shine(f.x, t.top - 1.38, f.z + 0.28, 0.2, 30, 2); }
  trial.add(made('count'), -16.6, 71.9, N + 0.55, Y); for (let i = 0; i < 3; i++) move(`count_${i}`, made('count_on'), -16.6, 1.14 + 0.31 * i, 71.9, N + 0.55, 0);
  trial.add(made('chair_mark'), STOOD.x, STOOD.z, 0, Y, false).add(T.chair, STOOD.x, STOOD.z, N, Y);
  trial.add(lab('console'), -32.6, 72.4, W + N, Y).add(lab('stool'), -31.4, 72.3, 1, Y).add(T.lockers(3), -30.6, t.z0 + 0.21, S, Y).add(lab('trolley'), -15.2, 69.6, 1.2, Y).add(T.teacherDesk, -32.9, 64.2, E, Y).add(T.chair, -32.1, 64.4, W + 0.4, Y).add(T.speaker, -21.4, t.z0, S, Y + 3.1, false).add(T.clock, t.x1, 70.3, W, Y + 2.9, false).add(T.extinguisher, t.x1 - 0.1, 68.2, W, Y);
  for (let x = -33; x < -14.5; x += 2) trial.add(lab('cables'), x, t.z0, S, Y + 4.3, false);
  for (const z of [63.4, 77.2]) for (let x = -32; x < -15; x += 2) trial.add(lab('duct'), x, z, 0, t.top - 0.5, false);

  // --- those who looked
  const g = GLASS, b = A.booth; trial.add(made('booth_frame'), g.x, g.z, S, Y, false); trial.solid.push(brick(g.x - g.half, g.x + g.half, Y + 0.9, Y + 2.4, g.z - 0.03, g.z + 0.03, STEEL, 0));
  moving.push({ name: 'booth_glass', mesh: set(pane([-1.69, 1.69, 0.96, 2.34]), g.x, g.z, S, Y) });
  booth.add(made('booth_desk'), g.x, b.z1, N, Y); WATCHERS.forEach((q, i) => move(`watcher_${i}`, made('watcher'), q.x, 0, q.z));
  booth.add(T.shelves(4), -19.6, b.z0, S, Y).add(T.shelves(2), -18.2, b.z0, S, Y).add(lab('drawers_shut'), -16.6, b.z0 + 0.32, S, Y).add(lab('drawers_shut'), -16.1, b.z0 + 0.32, S, Y).add(T.sideTable, b.x0, 58.2, E, Y).add(lab('reels'), b.x0 + 0.3, 58.2, E, Y + 0.76, false).add(T.hooks, b.x1, 58.4, W, Y, false).add(T.clock, -17, b.z0, S, Y + 2.2, false).add(lab('folders'), -16.35, b.z0 + 0.32, 0.2, Y + 1.36, false);
  move('sheet_booth', lab('sheet_table'), -17.62, 0.741, b.z1 - 0.47, N + 0.12, 0);

  // --- what things were dropped from
  const d = A.drop, O = TOWER; drop.add(made('tower'), O.x, O.z, 0, Y, false); block(drop, O.x - 0.45, O.x + 0.45, 0, 2.2, O.z - 0.45, O.z + 0.45);
  drop.add(made('lever_post'), O.lever.x, O.lever.z, W, Y); move('drop_lever', search('lever'), O.lever.x - 0.005, O.lever.y, O.lever.z, W);
  for (let i = 0; i < 3; i++) move(`ball_${i}`, made('drop_ball'), O.x, O.y, O.z);
  drop.add(made('ball_rack'), -12.4, d.z1 - 0.4, N, Y).add(T.sideTable, -11.1, d.z1, N, Y).add(made('high_row'), O.x - 0.9, d.z0, S, Y + 4.3, false).add(lab('drain'), O.x + 1.2, 68.4, 0, Y, false).add(lab('stool'), -7, 69.2, 0.3, Y).add(T.extinguisher, -13.2, d.z0 + 0.1, S, Y).add(lab('heave'), -7.2, 63.6, 1.2, Y, false);
  for (const z of [62.6, 69.8]) for (let x = -12.8; x < -6.5; x += 2) drop.add(lab('duct'), x, z, 0, Y + 7.2, false);
  move('sheet_drop', lab('sheet_table'), -11.1, 0.765, d.z1 - 0.22, N - 0.1, 0);

  // --- where it was worked
  const k = A.work; work.add(made('exam_chair'), -9.7, 74.3, W, Y).add(made('exam_lamp'), -9.0, 75.25, E, Y); move('exam_glow', made('exam_glow'), -9.0, 0, 75.25, E, 0);
  work.add(made('viewer'), -10, k.z1, N, Y + 1.6, false); moving.push({ name: 'viewer_on', mesh: set(merge(made('viewer_on'), made('films')), -10, k.z1, N, Y + 1.6) });
  work.add(made('jars'), k.x1, 75.6, W, Y + 1.02, false).add(made('screen'), -6.4, 72.4, 0.75, Y).add(T.sideTable, -8.3, 73.1, E, Y).add(made('tools'), -8.1, 73.1, E, Y + 0.765, false).add(T.teacherDesk, -6.2, k.z1 - 0.45, N, Y).add(T.chair, -6.3, k.z1 - 1.2, 0.3, Y).add(T.shelves(4), -12.6, k.z0, S, Y).add(T.shelves(5), -11.2, k.z0, S, Y).add(lab('drawers_shut'), -9.6, k.z0 + 0.32, S, Y).add(lab('drawers'), -9.1, k.z0 + 0.32, S, Y).add(lab('gurney'), -5.1, 73.1, E, Y).add(lab('drain'), -10.2, 75.9, 0, Y, false).add(T.clock, k.x1, 72.4, W, Y + 2.4, false).add(T.speaker, -13, k.z1, N, Y + 2.5, false).add(lab('deep_ripple'), -12.8, 77.2, 0, Y, false);
  move('sheet_work', lab('sheet_table'), -6.35, 0.771, k.z1 - 0.52, N + 0.1, 0);

  // --- a passage, the same again every four metres
  const l = A.long; for (let i = 0; i < 8; i++) { const x = LONG.from - LONG.every * i; long.add(made('rib'), x, WAYS.long.z, E, Y, false); if (i < 7) long.add(made('hand_rail'), x, l.z0, W, Y, false).add(made('hand_rail'), x - 4, l.z1, E, Y, false); }
  move('long_end', made('long_end'), LONG.end, 0, WAYS.long.z, E); moving.push({ name: 'long_leaf', mesh: set(made('long_leaf'), LONG.end - 0.02, WAYS.long.z + 0.598, E, Y), pivot: [LONG.end - 0.02, Y, WAYS.long.z + 0.598], error: FAIR });
  long.add(T.sideTable, -38, l.z0, S, Y); move('sheet_long', lab('sheet_table'), -38, 0.765, l.z0 + 0.22, 0.14, 0);

  // --- and somewhere to play, for one
  const q = A.still, H = LONE; still.add(made('lone_frame'), H.x, H.z, 0, Y, false).add(made('worn_seat'), H.x, H.z, 0, Y, false).add(made('worn_round'), H.x, H.z, 0, Y, false); for (const x of [-0.8, 0.8]) for (const s of [-1, 1]) block(still, H.x + x - 0.05, H.x + x + 0.05, 0, 1.3, H.z + s * 0.7 - 0.28, H.z + s * 0.7 + 0.28);
  move('lone_seat', made('lone_seat'), H.x, H.y, H.z);
  still.add(made('lone_seesaw'), -71.4, 73.4, 0.5, Y).add(made('tree_bare'), -80.6, 63.2, 0.4, Y, false).add(made('tree_bare'), -69.2, 61.6, 2.6, Y, false).add(big('sand_big'), -72.4, 62.6, 0.06, Y, false).add(big('park_bench'), -83.5, 72.2, E, Y).add(made('high_row'), q.x0, 68, E, Y + 3.5, false).add(made('high_row'), -75.4, q.z1, N, Y + 3.5, false).add(T.speaker, -79.4, q.z0, S, Y + 3.4, false).add(big('lamp_post'), -80.2, 73.6, 0, Y, false);
  for (const [x, z] of [[-80.6, 63.2], [-69.2, 61.6], [-80.2, 73.6]] as const) block(still, x - 0.12, x + 0.12, 0, 1.8, z - 0.12, z + 0.12); block(still, -74, -70.8, 0, 0.19, 61, 64.2);
  for (const [x, z, yaw] of [[-83, 60.2, 0], [-80.7, 60.2, 0], [-78.4, 60.2, 0], [-67.2, 75.2, W], [-67.2, 73, W]] as const) still.add(crafted('home.bin.gz')('pickets'), x, z, yaw, Y);
  move('lone_ball', made('lone_ball'), -74.1, 0, 71.6);

  // --- where he slept
  const n = A.nest; nest.add(made('nest_bed'), n.x0 + 0.44, 82.9, E, Y).add(made('tallies'), -24, n.z1, N, Y + 0.62, false).add(made('nest_window'), n.x1, 81.7, W, Y + 1.5, false).add(made('letters'), -21.5, 79.6, W + 0.1, Y).add(T.drawings, n.x0, 80.4, E, Y + 1.55, false).add(T.made('little_house'), -21.9, 83.7, 2.6, Y + 0.12).add(T.sideTable, n.x0, 81.5, E, Y).add(T.runner(0.7, 0.42), -25.4, 82.9, 0, Y, false).add(over(pitch(T.chair, -1.52)), -22.6, 82.4, 0.5, Y).add(big('basket'), -26.5, 79, 0.4, Y);
  for (let i = 0; i < 17; i++) { const r = (e: number): number => random(i * 5.7 + e + 60); nest.add(made('letter_loose'), -23.4 + 1.9 * r(1), 79.1 + 2.4 * r(2), r(3) * 6, Y + 0.002 + 0.0012 * i, false); }
  move('ball_back', made('drop_ball'), n.x0 + 0.47, 0.6, 83.5);

  // --- what there is to see by
  const lotAt = (x: number, z: number): Lot => { const id = areaAt(x, z, 0.01); if (!id || !(id in lots)) throw new Error(`a lamp in a wall: ${x}, ${z}`); return lots[id as Room]; };
  for (const o of OWN_LAMPS) { const lot = lotAt(o.x, o.z), dim = areaAt(o.x, o.z, 0.01) === 'booth' ? 3 : 0; if (o.on === 'cord') { lot.add(T.made('pendant_green'), o.x, o.z, 0, Y + o.y, false); shine(o.x, Y + o.y - 0.03, o.z, 0.07, o.power, dim); } else { lot.add(lab('wall_lamp'), o.x, o.z, o.yaw, Y + o.y, false); shine(o.x + 0.13 * Math.sin(o.yaw), Y + o.y, o.z + 0.13 * Math.cos(o.yaw), 0.09, o.power, dim); } }
  for (const o of OWN_TUBES) { const lot = lotAt(o.x, o.z), id = areaAt(o.x, o.z, 0.01)!, top = A[id].top - Y; lot.add(T.tubeLamp, o.x, o.z, id === 'long' ? E : 0, Y + o.y, false); if (top - o.y > 0.05) for (const dx of [-0.5, 0.5]) lot.add(pipe([[o.x + dx, Y + o.y, o.z], [o.x + dx, Y + top, o.z]], 0.006, STEEL, 5), 0, 0, 0, 0, false); shine(o.x, Y + o.y - 0.24, o.z, 0.3, o.power, 1); }
  shine(WAYS.cloak.x, Y + 1.8, A.cloak.z0 - 0.4, 0.3, 1.4, 0);

  const coarse = shells(50);
  return {
    lights: LIGHTS, moving,
    statics: [...TRIAL_ROOMS.map((r) => ({ name: `shell_${r}`, mesh: seen[r] })), ...TRIAL_ROOMS.flatMap((r) => lots[r].split(() => `set_${r}`, FAIR))],
    solids: [{ name: 'shell', mesh: merge(...TRIAL_ROOMS.map((r) => coarse[r])) }, { name: 'set', mesh: merge(...TRIAL_ROOMS.flatMap((r) => lots[r].solid)) }],
  };
};
