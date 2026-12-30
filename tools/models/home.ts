import { AREAS, BASIN_AT, BELONGS, BENCHES, CELL, CELLS, COTTAGE, DOME, DOWN, FORT, HATCH, HOLLOW, HOME_LAMPS, HOME_TUBES, HORSES, NOUGHTS, PANES, PIPE, PITCHER, PLACES, RANGE, ROUND, SANDBOX, SEESAW, SHAM_SUN, SKY_LIGHTS, SLIDES, SPARE, STALLS, STEPS, SUITS, SUN_SWITCH, SWINGS, TABLE, WAYS, areaAt, floorOf, type Suit, type Way } from '../../src/world/lab/layout.ts';
import type { BakeLight } from './bake.ts';
import { crafted } from './crafted.ts';
import type { GlbNode } from './glb.ts';
import { Lot, boxed, lift, set } from './kit.ts';
import { CUT, E, FLOOR, N, RAW, S, STEEL, W, WALL, made as lab, opened, over, random, room, rubble, slab } from './lab.ts';
import { merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, pitch, roll, wallFace, type Hole } from './solid.ts';

/** Where four of them lived: what they shared, a room for each, and what they were shown through the window. */
const made = crafted('home.bin.gz'), big = crafted('park.bin.gz'), search = crafted('search.bin.gz');
/** What is thrown, for a game. */
export const softBall = made('soft_ball');

const A = AREAS, Y = DOWN, G = HOLLOW;
/** 40 a painted wall, 41 lino, 42 a painted day, 43 grass by the metre, 44 where they played: `kind` in src/rendering/corridorMaterial.ts */
const wall = (color: string): Look => ({ color, pattern: 40 }), lino = (color: string): Look => ({ color, pattern: 41 }), DAY: Look = { color: '#ffffff', pattern: 42 }, LAWN: Look = { color: '#ffffff', pattern: 43 }, GROUND: Look = { color: '#ffffff', pattern: 44 }, DARK: Look = { color: '#2b2e30' };
const PLANK: Look = { color: '#a87b4c', pattern: 16, gloss: 0.2 }, BAR: Look = { color: '#6d4a2d', pattern: 16, gloss: 0.2 };
const OF: Readonly<Record<Suit, { wall: string; floor: string }>> = { diamonds: { wall: '#a86a58', floor: '#a59a86' }, clubs: { wall: '#7f9678', floor: '#98a08c' }, hearts: { wall: '#b88f88', floor: '#b3a594' }, spades: { wall: '#7d858c', floor: '#8e9292' } };
export const HOME_ROOMS = ['mess', 'kitchen', 'lane', 'laundry', 'larder', 'play', ...SUITS, 'bath', 'behind', 'garden'] as const;
export type HomeRoom = (typeof HOME_ROOMS)[number];
/** How far apart what holds the light is on a wall; and where there is more of it than anyone looks at closely. */
const STEP = 0.32, WIDE = 0.4;
/** How far a surface may be moved to save triangles, in metres: there is a lot of it, and phones have to carry it. */
const FAIR = 0.003;

const LIGHTS: BakeLight[] = [];
const shine = (x: number, y: number, z: number, r: number, power: number, channel: number): void => { LIGHTS.push({ p: [x, y, z], r, power, channel, down: false }); };
const gap = (w: Way): Hole => { const at = w.across === 'x' ? w.z : w.x, y = w.y ?? Y; return { a0: at - w.half, a1: at + w.half, y0: y, y1: y + w.h }; };
const look = (s: Suit): Hole => { const h = gap(PANES[`pane_${s}`]); return { ...h, y0: h.y0 + 0.95 }; };

const shells = (step: number): Record<HomeRoom, Mesh> => {
  const w = WAYS, wide = step < 1 ? WIDE : step, bed = (s: Suit): Mesh => room(A[s], lino(OF[s].floor), wall(OF[s].wall), { z0: [gap(w[s])], z1: [look(s)] }, step, s === 'spades' && step < 1 ? opened(A[s]) : RAW);
  const through: Hole = { a0: HATCH.z - HATCH.half, a1: HATCH.z + HATCH.half, y0: Y + HATCH.y0, y1: Y + HATCH.h }, l = STEPS.landing;
  return {
    mess: room(A.mess, lino('#a89c80'), wall('#a8945c'), { x0: [gap(w.home)], x1: [gap(w.pass), through], z1: [gap(w.mess)] }, step, RAW),
    kitchen: room(A.kitchen, FLOOR, WALL, { x0: [gap(w.pass), through], z1: [gap(w.galley)] }, step, RAW),
    lane: room(A.lane, lino('#9a9a88'), wall('#8d8f7a'), { z0: [gap(w.mess), gap(w.galley)], z1: [gap(w.laundry), gap(w.larder)], x1: [gap(w.play)] }, step, RAW),
    laundry: room(A.laundry, FLOOR, WALL, { z0: [gap(w.laundry)] }, step, RAW), larder: room(A.larder, RAW, RAW, { z0: [gap(w.larder)] }, step, RAW),
    play: merge(room(A.play, GROUND, DAY, { x0: [gap(w.play)], x1: [gap(w.bath)], z1: SUITS.map((s) => gap(w[s])) }, wide, DAY), ...(step < 1 ? [
      wallFace('x', l.z0, -1, l.x0, l.x1, G, Y - 0.06, DAY, [], step), wallFace('x', l.z1, 1, l.x0, l.x1, G, Y - 0.06, DAY, [], step), wallFace('z', l.x1, 1, l.z0, l.z1, G, Y - 0.06, DAY, [], step)] : [])),
    bath: room(A.bath, FLOOR, WALL, { x0: [gap(w.bath)], z1: [gap(w.behind)] }, step, RAW), behind: room(A.behind, RAW, RAW, { z0: [gap(w.behind)], z1: [gap(w.garden)] }, step, RAW),
    garden: room(A.garden, LAWN, DAY, { z0: null, z1: [] }, wide, DARK),
    diamonds: bed('diamonds'), clubs: bed('clubs'), hearts: bed('hearts'), spades: bed('spades'),
  };
};

export interface HomeParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildHome = (): HomeParts => {
  LIGHTS.length = 0;
  const seen = shells(STEP), lots = Object.fromEntries(HOME_ROOMS.map((r) => [r, new Lot()])) as Record<HomeRoom, Lot>;
  const { mess, kitchen, lane, laundry, larder, play, bath, behind, garden } = lots, moving: GlbNode[] = [], onWall = (m: Mesh): Mesh => pitch(m, E), half = (m: Mesh, k: number): Mesh => set(m, 0, 0, 0, 0, k);
  const move = (name: string, m: Mesh, x: number, y: number, z: number, yaw = 0): void => { moving.push({ name, mesh: set(m, x, z, yaw, y), pivot: [x, y, z], error: FAIR }); };
  /** What is walked into, where a box round the whole of it would be in the way. */
  const block = (lot: Lot, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => { lot.solid.push(brick(x0, x1, y0, y1, z0, z1, RAW, 0, 50)); };
  /** A pair of doors on a cupboard whose back is at (x, z): `w` wide each, `d` from its back. The game opens them. */
  const pair = (name: string, leaf: Mesh, x: number, y: number, z: number, yaw: number, w: number, d: number): void => {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (u: number): [number, number] => [x + c * u + s * d, z - s * u + c * d], [ax, az] = at(-w), [bx, bz] = at(w), other: Mesh = { ...leaf, position: leaf.position.map((v, i) => (i % 3 === 0 ? -v : v)), normal: leaf.normal.map((v, i) => (i % 3 === 0 ? -v : v)), index: leaf.index.map((_, i, l) => (i % 3 === 0 ? l[i]! : i % 3 === 1 ? l[i + 1]! : l[i - 1]!)) };
    move(`lid_${name}_a`, leaf, ax, y, az, yaw); move(`lid_${name}_b`, other, bx, y, bz, yaw);
  };
  // What the garden sees of the house: its other side.
  const g = A.garden, back = (step: number): Mesh => wallFace('x', g.z0, 1, g.x0, g.x1, G, g.top, RAW, [...SUITS.map(look), gap(WAYS.garden)], step);
  garden.seen.push(back(STEP)); garden.solid.push(back(50));

  // --- the ways, and a door in most of them
  const leaf = (id: string, w: Way, name: string): void => { const h = w.half - 0.012, y = w.y ?? Y; moving.push({ name: `leaf_${id}`, mesh: set(lab(name), w.x, w.z, w.across === 'x' ? E : S, y), pivot: w.across === 'x' ? [w.x, y, w.z - h] : [w.x + h, y, w.z], error: FAIR }); };
  const lined = (id: keyof typeof WAYS, lot: Lot, broad: boolean, door = true): void => { const w: Way = WAYS[id]; lot.add(lab(broad ? 'lining_hall' : 'lining_watch'), w.x, w.z, w.across === 'x' ? E : S, w.y ?? Y, 'exact'); if (door) leaf(id, w, broad ? 'leaf_hall' : 'leaf_watch'); };
  leaf('home', WAYS.home, 'leaf_hall');
  lined('pass', kitchen, true); lined('galley', lane, true); lined('mess', lane, true, false); lined('play', lane, true); lined('laundry', lane, false); lined('larder', lane, false);
  for (const id of SUITS) lined(id, play, false);
  lined('bath', bath, false); lined('behind', bath, false); lined('garden', behind, false);

  // --- where they ate
  const m = A.mess; mess.add(made('mess_table'), TABLE.x, TABLE.z, 0, Y);
  PLACES.forEach((c, i) => {
    move(`chair_${i}`, T.chair, c.x, Y, c.z, c.yaw);
    // Each tray before whoever sits there; the last one has been laid, and that is all.
    const d = i === 4 ? 0.62 : 0.4; mess.add(made(`place_${i}`), c.x + Math.sin(c.yaw) * d, c.z + Math.cos(c.yaw) * d, c.yaw + N, Y + 0.7505, false);
  });
  // And for whom there were two more, with their chairs still up on them, nobody ever said.
  SPARE.forEach((z, k) => {
    mess.add(made('mess_table'), TABLE.x, z, 0, Y);
    for (const [i, x] of [-0.72, 0, 0.72].entries()) for (const side of [-1, 1]) if ((i + k + (side > 0 ? 1 : 0)) % 5 !== 4) mess.add(over(roll(T.chair, Math.PI)), TABLE.x + x + 0.03 * Math.sin(i * 5 + k), z + side * 0.24, side > 0 ? 0.08 * i : N + 0.06, Y + 0.752, false);
  });
  mess.add(big('hatch_through'), HATCH.x, HATCH.z, E, Y, false); move('shutter', big('hatch_shutter'), HATCH.x, Y + 1, HATCH.z, E);
  block(mess, m.x1 - 0.36, A.kitchen.x0 + 0.36, Y, Y + 0.99, HATCH.z - 0.92, HATCH.z + 0.92);
  mess.add(made('five_pegs'), m.x0, 11.9, E, Y, false).add(T.clock, -13.4, m.z0, S, Y + 2.6, false).add(T.speaker, -9.4, m.z0, S, Y + 2.6, false).add(T.radiator, -11, m.z1 - 0.1, N, Y + 0.02).add(T.radiator, -15.9, m.z0 + 0.1, S, Y + 0.02);
  mess.add(T.made('piano'), m.x0 + 0.34, 14, E, Y).add(lab('stool'), m.x0 + 1.05, 14, W, Y).add(big('press'), -10.4, m.z0, S, Y).add(T.plant, -17.9, 8.15, 0.4, Y).add(T.plant, -8.9, 15.7, 2, Y).add(T.bin, -8.75, 13.3, 0, Y);
  pair('press2', big('press_door'), -10.4, Y, m.z0, S, 0.647, 0.42);
  mess.add(T.frame('wide'), m.x0, 15.4, E, Y + 1.7, false).add(T.frame('big'), -12.6, m.z1, N, Y + 1.75, false).add(T.drawings, -14.7, m.z1, N, Y + 1.6, false).add(big('bunting'), TABLE.x, 10.2, 0, m.top - 0.25, false).add(big('bunting'), TABLE.x, 13, 0.05, m.top - 0.25, false);

  // --- where it was cooked
  const k = A.kitchen, R = RANGE; kitchen.add(big('range'), R.x, R.z, 0, Y).add(big('hood'), R.x, R.z, 0, k.top, false);
  kitchen.add(big('pot_big'), R.x - 0.78, R.z - 0.26, 0.4, Y + 0.95, false).add(big('pot_small'), R.x + 0.78, R.z + 0.26, 1.2, Y + 0.95, false).add(big('pan_flat'), R.x, R.z - 0.26, 2.2, Y + 0.95, false);
  kitchen.add(big('washup'), -3.2, k.z0, S, Y).add(big('worktable'), 0.4, 11.4, E, Y).add(big('worktable'), -5.6, k.z1 - 0.45, N, Y);
  for (const [i, z] of [9, 10.5].entries()) { kitchen.add(big('press'), k.x1, z, W, Y); pair(`press${i}`, big('press_door'), k.x1, Y, z, W, 0.647, 0.42); }
  kitchen.add(big('worktable'), -6, k.z0 + 0.45, S, Y).add(lab('trolley'), -6.4, 12.9, 0.5, Y).add(T.bin, -1.4, k.z0 + 0.3, 0, Y).add(T.sideTable, 1.2, k.z1, N, Y).add(big('crate'), 1.95, 14.6, 0.1, Y).add(big('sacks'), 1.9, 13.3, W, Y).add(T.clock, k.x1, 12.6, W, Y + 2.3, false).add(lab('drain'), -1, 13.6, 0, Y, false).add(lab('duct'), R.x, 8.9, E, k.top - 0.25, false).add(T.extinguisher, 0.6, k.z1 - 0.1, N, Y);
  // Four of five have been washed.
  for (const [i, x] of [-4.62, -4.72, -4.82, -4.92].entries()) kitchen.add(pitch(made(`place_4`), -0.0), x, k.z0 + 0.3, E + 0.02 * i, Y + 0.93 + 0.028 * i, false);

  // --- the way between them
  const l = A.lane; lane.add(lab('lamps'), l.x0, 17.5, E, Y + 2.05, false).add(T.speaker, -9.6, l.z1, N, Y + 2.35, false).add(T.extinguisher, -13.4, l.z0 + 0.1, S, Y).add(T.bench, -8.6, l.z0 + 0.18, S, Y).add(T.lockers(3), -15.8, l.z1 - 0.21, N, Y).add(T.made('board'), -8.4, l.z0, S, Y, false).add(T.fountain, 1.4, l.z1, N, Y, false);
  for (const x of [-13, -6.8, -2.6]) lane.add(lab('cables'), x, l.z0, S, Y + 2.5, false);
  lane.add(T.shoes('red'), -9.3, l.z0 + 0.42, 0.1, Y, false).add(T.shoes('grey'), -8.5, l.z0 + 0.46, 0.2, Y, false).add(T.shoes('blue'), -7.9, l.z0 + 0.42, 0, Y, false).add(T.drawings, -1.6, l.z1, N, Y + 1.6, false).add(T.plant, 1.9, l.z0 + 0.4, 1, Y).add(T.radiator, -7.4, l.z1 - 0.1, N, Y + 0.02);
  SUITS.forEach((s, i) => { moving.push({ name: `home_${s}`, mesh: set(lab(`lamp_${s}`), l.x0, 17.5 - (-0.45 + 0.3 * i), E, Y + 2.05) }); });

  // --- where it was washed and hung up, and where it was kept
  const y = A.laundry; for (const [i, x] of [-17.6, -16.45].entries()) { laundry.add(big('washer'), x, y.z1, N, Y); move(`drum_${i}`, big('washer_drum'), x, Y + 0.62, y.z1 - 0.734, N); move(`lid_wash${i}_a`, set(big('washer_glass'), 0.285, 0), x + 0.285, Y + 0.62, y.z1 - 0.745, N); }
  laundry.add(big('line_a'), -13.9, 20.9, 0.05, Y, false).add(big('line_b'), -14.1, 19.9, 0, Y, false).add(big('line_b'), -13.6, 21.8, N, Y, false).add(big('line_a'), -10.4, 20.3, E + 0.08, Y, false);
  laundry.add(big('basket'), -16.9, 20.9, 0.4, Y).add(big('basket'), -11.6, 21.7, 1.7, Y).add(T.sideTable, -17.6, y.z0, S, Y).add(half(big('linen'), 0.85), -9.4, y.z1 - 0.3, 0, Y + 0.755, false).add(made('mess_table'), -9.62, y.z1 - 0.52, 0, Y).add(lab('drain'), -15.6, 21.2, 0, Y, false).add(lab('cables'), -14, y.z1, N, Y + 2.4, false);
  const c = A.larder; [...SUITS, 'fifth'].forEach((s, i) => larder.add(big(`rack_${s}`), c.x0 + 1.05 + 1.98 * i, c.z1, N, Y));
  larder.add(big('sacks'), -7.4, c.z0 + 0.4, 0.3, Y).add(big('sacks'), -6.3, c.z0 + 0.35, -0.2, Y).add(big('crate'), -2.8, c.z0 + 0.35, 0.05, Y).add(big('crate'), -2.78, c.z0 + 0.35, -0.08, Y + 0.33, false).add(big('crate'), -2, c.z0 + 0.36, 0, Y).add(lab('stool'), 0.6, 19.9, 2.6, Y).add(lab('duct'), 1.2, 20.6, E, c.top - 0.25, false);

  // --- where they played: down from a landing, by steps as broad as a room, or by what is beside them
  const p = A.play, st = STEPS, la = st.landing; play.solid.push(brick(la.x0, la.x1, G, Y, la.z0, la.z1, RAW, 0, 50));
  for (let i = 0; i < 6; i++) play.seen.push(brick(la.x0, la.x1 + 0.04, Y - 0.06, Y, la.z0 + 0.6667 * i + 0.003, la.z0 + 0.6667 * (i + 1) - 0.003, PLANK, 0.004));
  for (let i = 0; i < st.count - 1; i++) {
    const x = la.x1 + st.one * i, top = Y - st.rise * (i + 1); play.seen.push(brick(x, x + st.one + 0.03, top - 0.05, top, st.z0, st.z1, PLANK, 0.005), brick(x + 0.03, x + 0.05, top, top + st.rise - 0.05, st.z0, st.z1, BAR, 0)); block(play, x, x + st.one, G, top, st.z0, st.z1);
  }
  { const n = st.count - 1, x = la.x1 + st.one * n; play.seen.push(brick(x + 0.0, x + 0.02, G, G + st.rise - 0.05, st.z0, st.z1, BAR, 0)); }
  for (const z of [st.z0, st.z1]) { const long = Math.hypot(st.one * 11.4, st.rise * 11.4), slope = Math.atan2(st.rise, st.one); play.seen.push(set(roll(brick(0, long, -0.3, 0.02, -0.03, 0.03, BAR, 0.004), -slope), la.x1, z, 0, Y)); }
  const rail = (x: number, z: number, yaw: number, long: number): void => { const n = Math.max(1, Math.round(long)); for (let i = 0; i < n; i++) { const q = big('rail_board'); play.seen.push(set({ ...q, position: q.position.map((v, j) => (j % 3 === 0 && v > 0.06 ? 0.06 + ((v - 0.06) * (long / n - 0.06)) / 0.94 : v)) }, x + Math.cos(yaw) * (long / n) * i, z - Math.sin(yaw) * (long / n) * i, yaw, Y)); } };
  rail(la.x0 + 0.06, la.z0 + 0.05, 0, 1.94); rail(la.x0 + 0.06, la.z1 - 0.05, 0, 1.94); rail(la.x1 - 0.05, st.z0, E, 0.75); rail(la.x1 - 0.05, 18.74, E, 0.3); rail(la.x1 - 0.05, la.z1 - 0.05, E, 0.29);
  for (const [x0, x1, z0, z1] of [[la.x0, la.x1, la.z0, la.z0 + 0.1], [la.x0, la.x1, la.z1 - 0.1, la.z1], [la.x1 - 0.1, la.x1, la.z0, st.z0], [la.x1 - 0.1, la.x1, st.z1, 18.72], [la.x1 - 0.1, la.x1, 19.38, la.z1]] as const) block(play, x0, x1, Y, Y + 1.1, z0, z1);
  const far = SLIDES.landing, near = SLIDES.fort;
  play.add(big('slide_long'), far.from[0], far.from[2], 0, far.from[1] - 0.02, false).add(big('slide_short'), near.from[0], near.from[2], 0, near.from[1] - 0.02, false);
  // As one climbs a slide from below: not at all.
  for (const [q, y0] of [[far, G], [near, G]] as const) { const [ax, ay, z] = q.from, [bx] = q.to, n = 6; for (let i = 0; i < n; i++) block(play, ax + ((bx - ax) * i) / n - (i ? 0 : 0.1), ax + ((bx - ax) * (i + 1)) / n, y0, Math.max(G + 0.45, ay + 0.35 - ((ay - y0) * i) / n), z - 0.32, z + 0.32); block(play, bx, bx + 0.45, G, G + 0.45, z - 0.32, z + 0.32); }

  const F = FORT, h = F.half, up = G + F.y; play.add(big('fort'), F.x, F.z, 0, G, false);
  block(play, F.x - h, F.x + h, up - 0.17, up, F.z - h, F.z + h);
  for (const q of [-1, 1]) { block(play, F.x - h, F.x + h, up, up + 0.85, F.z + q * h - 0.05, F.z + q * h + 0.05); for (const x of [-1, 1]) { block(play, F.x + x * h - 0.06, F.x + x * h + 0.06, G, G + 3, F.z + q * h - 0.06, F.z + q * h + 0.06); const e = x > 0 ? 0.36 : 0.54; block(play, F.x + x * h - 0.04, F.x + x * h + 0.04, up, up + 0.85, F.z + (q > 0 ? e : -h), F.z + (q > 0 ? h : -e)); } const x0 = F.x - h - F.one * F.count; for (let i = 0; i < 4; i++) block(play, x0 + 0.56 * i, x0 + 0.56 * (i + 1), G, G + 0.36 * i + 1.2, F.z + q * 0.56 - 0.03, F.z + q * 0.56 + 0.03); }
  for (let i = 0; i < F.count; i++) block(play, F.x - h - F.one * (F.count - i), F.x - h - F.one * (F.count - i - 1), G, G + F.rise * (i + 1), F.z - 0.54, F.z + 0.54);

  const w = SWINGS, mid = w.x + 1.5 * w.step, leg = 1.5 * 1.05 + 0.62; play.add(big('swing_frame'), mid, w.z, 0, G, false);
  for (const x of [-leg, 0, leg]) for (const q of [-1, 1]) block(play, mid + x - 0.05, mid + x + 0.05, G, G + 1.3, w.z + q * 0.7 - 0.28, w.z + q * 0.7 + 0.28);
  for (let i = 0; i < w.count; i++) move(`swing_${i}`, big(i % 2 ? 'swing_b' : 'swing_a'), w.x + w.step * i, G + w.y, w.z);
  play.add(big('sand_big'), SANDBOX.x, SANDBOX.z, 0, G, false); { const { x, z, half: r } = SANDBOX; for (const [a, b, d, e] of [[-r, r, r - 0.09, r + 0.09], [-r, r, -r - 0.09, -r + 0.09], [r - 0.09, r + 0.09, -r, r], [-r - 0.09, -r + 0.09, -r, r]] as const) block(play, x + a, x + b, G, G + 0.25, z + d, z + e); block(play, x - r, x + r, G, G + 0.13, z - r, z + r); block(play, x - 1, x + 0.1, G, G + 0.5, z - 0.9, z + 0.2); }
  play.add(big('seesaw_foot'), SEESAW.x, SEESAW.z, 0, G); move('seesaw', big('seesaw'), SEESAW.x, G + SEESAW.y, SEESAW.z); block(play, SEESAW.x - 1.6, SEESAW.x + 1.6, G, G + 0.6, SEESAW.z - 0.12, SEESAW.z + 0.12);
  move('roundabout', big('roundabout'), ROUND.x, G, ROUND.z); for (let i = 0; i < 4; i++) play.solid.push(set(brick(-ROUND.r * 0.92, ROUND.r * 0.92, 0, 0.9, -ROUND.r * 0.38, ROUND.r * 0.38, RAW, 0, 50), ROUND.x, ROUND.z, (i * Math.PI) / 4, G));
  play.add(big('dome'), DOME.x, DOME.z, 0, G, false); for (let i = 0; i < 4; i++) { play.solid.push(set(brick(-1.55, 1.55, 0, 0.75, -0.64, 0.64, RAW, 0, 50), DOME.x, DOME.z, (i * Math.PI) / 4, G)); play.solid.push(set(brick(-1.05, 1.05, 0.75, 1.55, -0.42, 0.42, RAW, 0, 50), DOME.x, DOME.z, (i * Math.PI) / 4, G)); }
  play.add(big('pipe'), PIPE.x, PIPE.z, 0, G, 'exact').add(big('cottage'), COTTAGE.x, COTTAGE.z, N, G, false);
  { const { x, z, half: r } = COTTAGE; for (const [a, b, d, e] of [[-r, r, r - 0.05, r + 0.03], [-r - 0.03, -r + 0.05, -r, r], [r - 0.05, r + 0.03, -r, r], [-r, -0.38, -r - 0.03, -r + 0.05], [0.38, r, -r - 0.03, -r + 0.05]] as const) block(play, x + a, x + b, G, G + 1.95, z + d, z + e); block(play, x - 0.38, x + 0.38, G + 1.83, G + 2.4, z - r, z - r + 0.05); block(play, x + 0.05, x + 0.65, G, G + 0.47, z + 0.15, z + 0.75);
    move('leaf_cottage', big('cottage_door'), x + 0.376, G, z - r + 0.0, N); }
  HORSES.forEach((o, i) => { move(`horse_${i}`, o.kind === 'rocker' ? made('rocker') : big(o.kind), o.x, G, o.z, o.yaw); play.solid.push(set(brick(-0.42, 0.42, 0, 0.8, -0.2, 0.2, RAW, 0, 50), o.x, o.z, o.yaw, G)); });
  // A corner for whoever would rather sit, by the wall; a board; and what threw balls.
  play.add(made('toys'), p.x0, 21.6, E, G).add(made('toys'), p.x0, 23.3, E, G).add(made('ring_rug'), 4.6, 22.5, 0.3, G + 0.004, false).add(T.made('blackboard'), NOUGHTS.x, p.z0, S, G, false).add(made('pitcher'), PITCHER.x + 0.02, PITCHER.z, W, G);
  for (let i = 0; i < 3; i++) moving.push({ name: `bulb_${i}`, mesh: set(made('pitcher_bulb'), PITCHER.x + 0.02, PITCHER.z + (-0.06 + 0.06 * i), W, G + 0.69) });
  play.add(made('hop'), 20.6, 20.6, 0.25, G + 0.004, false).add(T.speaker, 14, p.z0, S, G + 3.4, false).add(T.clock, p.x0, 20.6, E, G + 3, false).add(T.fountain, p.x1, 20.4, W, G, false).add(T.bin, 13, 19.3, 0, G).add(T.bin, 25.9, 24.9, 0, G);
  for (const { x, z, yaw } of BENCHES) play.add(big('park_bench'), x, z, yaw, G);
  for (const [x, z, a, kind] of [[3.7, 8.9, 0.2, 'a'], [17.4, 8.7, 1.1, 'b'], [25.5, 8.9, 0.7, 'a'], [10.4, 15.2, 2, 'b'], [19.8, 21.9, 0.4, 'a'], [12.9, 20.6, 1.6, 'b'], [6.2, 20.4, 0.9, 'b'], [25.4, 19.5, 2.3, 'b'], [20.4, 14.6, 0.1, 'b']] as const) { play.add(big(`tree_${kind}`), x, z, a, G, false); block(play, x - 0.12, x + 0.12, G, G + 1.8, z - 0.12, z + 0.12); }
  for (const [x, z, yaw] of [[8.3, 8.2, 0], [12.6, 8.1, 0], [14.8, 8.1, 0], [20.2, 8.1, 0], [22.4, 8.1, 0], [26.2, 16.2, W], [26.2, 18.2, W]] as const) play.add(made('pickets'), x, z, yaw, G);
  for (const [i, [x, z]] of ([[8.6, 8.45], [13.2, 8.4], [15.2, 8.45], [20.6, 8.45], [22.3, 8.4], [18, 21.2], [19.5, 23.1], [6.4, 19.2], [11.1, 20.9], [9.9, 16.2]] as const).entries()) play.add(big('clump'), x, z, i * 1.7, G, false);
  for (const [x, z, yaw] of [[9, 13.4, 0.35], [16.6, 11.6, -0.2], [16.2, 18.7, 0.1], [22.2, 15.6, 0.5], [9.6, 20.4, -0.35]] as const) play.add(big('bunting'), x, z, yaw, p.top - 0.45, false);
  for (const q of SKY_LIGHTS) { play.add(big('sky_light'), q.x, q.z, 0, p.top, false); shine(q.x, p.top - 0.22, q.z, 0.75, 26, 2); }
  for (const s of SUITS) { const x = CELLS[s].x; play.add(big(`porch_${s}`), x, p.z1, N, G, false).add(half(lab(`sign_${s}`), 0.62), x - 0.86, p.z1, N, G + 1.62, false); for (const q of [-0.86, 0.86]) block(play, x + q - 0.07, x + q + 0.07, G, G + 2.3, p.z1 - 0.96, p.z1 - 0.81); for (const q of [-0.72, 0.72]) block(play, x + q - 0.17, x + q + 0.17, G, G + 0.5, p.z1 - 0.4, p.z1 - 0.06); }

  // --- a room each: a bed with its head to the window wall, a box beside it, a cupboard, a rug, and the place where something belongs
  for (const s of SUITS) {
    const { x } = CELLS[s], lot = lots[s], { home, left } = BELONGS[s], lies = roll(made(`own_${s}`), left.roll ?? 0), under = floorOf(areaAt(left.x, left.z, 0.05)!);
    lot.add(made(`cot_${s}`), x - 2.44, 31.3, E, G).add(made('bedside'), x - 1.72, CELL.z1 - 0.23, N, G).add(made('sham_window'), x, CELL.z1 + 0.1, S, G, false).add(big(`mat_${s}`), x - 0.1, 29.4, 0, G + 0.002, false);
    lot.add(big('wardrobe'), x - CELL.half, 28.3, E, G).add(big(`kept_shut_${s}`), x - CELL.half, 28.3, E, G, false); pair(s, big('wardrobe_door'), x - CELL.half, G, 28.3, E, 0.757, 0.6);
    lot.add(T.desk, x - 1.9, CELL.z0 + 0.3, N, G).add(T.chair, x - 1.9, CELL.z0 + 0.8, N, G).add(T.radiator, x + 0.05, CELL.z1 - 0.1, N, G + 0.02);
    if (s === 'hearts') lot.add(made('trace_hearts'), x - 2.44, CELL.z1 - 0.135, N, G + 0.545, false);
    else if (s === 'clubs') lot.add(made('trace_clubs'), home.x, home.z, N, G + 0.956, false);
    else lot.add(made(`trace_${s}`), home.x, home.z, home.yaw, G + home.y, false);
    move(`own_${s}`, lies, left.x, under + left.y, left.z, left.yaw);
    moving.push({ name: `kept_${s}`, mesh: set(made(`own_${s}`), home.x + (home.yaw === W ? -0.05 : 0), home.z, home.yaw, G + home.y), error: FAIR });
  }
  const { diamonds, clubs, hearts, spades } = lots, x = (s: Suit): number => CELLS[s].x, floor = CELL.z0, right = (s: Suit): number => CELLS[s].x + CELL.half, end = CELL.z1;
  // It grew there as well, and nobody took it away.
  diamonds.add(big('kite_bench'), right('diamonds') - 0.52, 27.6, E, G).add(big('kite_plain'), right('diamonds'), 27.1, W, G + 1.7, false).add(big('kite_plain'), right('diamonds'), 28.2, W, G + 1.95, false).add(T.shelves(2), x('diamonds') + 1.7, floor, S, G).add(big('bunting'), x('diamonds'), 27.2, 0.1, G + 2.95, false);
  diamonds.add(lab('crystals_a'), x('diamonds') + 2.1, 31.6, 0.4, G).add(onWall(half(lab('crystals_a'), 0.8)), right('diamonds'), 31.3, W, G + 1.1, false).add(lab('crystals_d'), x('diamonds') + 1.2, 30.8, 2, G, false).add(onWall(lab('crystals_b')), x('diamonds') + 1.85, end, N, G + 0.6, false).add(half(lab('crystals_b'), 0.7), x('diamonds') - 2.55, 28.75, 1.2, G + 0.1, false);
  clubs.add(big('trough'), right('clubs') - 0.4, 28, E, G).add(T.plant, x('clubs') + 2.35, 31.8, 0.7, G).add(T.plant, x('clubs') + 2.4, 30.3, 2.7, G).add(T.plant, x('clubs') + 1.6, 31.7, 4, G).add(half(lab('vines'), 0.8), right('clubs'), 28.6, W, G, false).add(lab('deep_sprout'), x('clubs') + 0.9, 30.6, 0.4, G, false).add(half(lab('heave'), 0.8), x('clubs') + 1.3, 30.7, 1, G, false).add(T.shelves(1), x('clubs') + 1.7, floor, S, G);
  // Everything in it is where it should be. There are more drawings than anywhere.
  hearts.add(big('tent'), x('hearts') + 1.75, 27.5, 0.12, G, false).add(T.drawings, right('hearts'), 30.6, W, G + 1.6, false).add(T.drawings, x('hearts') + 1.9, floor, S, G + 1.75, false).add(T.drawings, right('hearts'), 27.6, W, G + 1.9, false).add(T.shelves(5), right('hearts'), 31.6, W, G).add(T.made('little_house'), x('hearts') + 1.6, 31.6, 2.6, G + 0.12).add(T.paper(), x('hearts') - 1.95, floor + 0.3, N, G, false).add(lab('deep_folded'), x('hearts') - 1.55, 30.6, 0.2, G, false).add(T.runner(0.7, 0.42), x('hearts') - 1.55, 30.4, 0, G, false);
  block(hearts, x('hearts') + 0.9, x('hearts') + 2.6, G, G + 1.2, 27, 28);
  // Out through the ceiling, one day.
  spades.add(slabUp(), right('spades') - 0.33, 31.6, W, G).add(rubble(x('spades') + CUT.x, CUT.z), 0, 0, 0, G - Y, false).add(half(lab('cuts_a'), 0.8), right('spades'), 27.6, W, G + 0.1, false).add(half(lab('cuts_b'), 0.9), x('spades') + 1.8, floor, S, G, false).add(over(pitch(T.chair, -1.52)), x('spades') + 1.1, 31, 0.4, G).add(lab('cuffs'), x('spades') + 0.4, 30.6, 0.9, G, false).add(big('strung'), x('spades') + 1.75, 27.7, W, A.spades.top, false).add(T.lockers(5), x('spades') + 0.2 + 1.3, floor + 0.21, S, G);
  block(spades, x('spades') + 1.55, x('spades') + 1.95, G, G + 1.9, 27.5, 27.9);

  // --- where they washed: a row of basins, three places to stand under water, two to lie in it, and four to be alone
  const b = A.bath; for (const z of [18.7, BASIN_AT.z, 21.9]) bath.add(made('washing'), b.x0, z, E, G);
  for (const [i, z] of [b.z0, b.z0 + 1.15, b.z0 + 2.3].entries()) {
    bath.add(made('shower'), b.x1, z, N, G, false); block(bath, b.x1 - 0.95, b.x1, G, G + 0.1, z, z + 0.95);
    if (i) { bath.add(big('stall_side'), b.x1, z - 0.1, W, G, false); block(bath, b.x1 - 1.5, b.x1, G, G + 2, z - 0.12, z - 0.08); }
  }
  bath.add(big('stall_side'), b.x1, b.z0 + 3.35, W, G);
  for (const x_ of [30.2, 31.9]) bath.add(big('bath'), x_, 19, 0, G);
  bath.add(T.bench, 31.2, 21.4, 0, G).add(made('towels'), 29.6, b.z0, S, G, false).add(T.radiator, 32.4, b.z0 + 0.1, S, G + 0.02).add(lab('drain'), 31.05, 20.3, 0, G, false).add(lab('drain'), 33.2, 21.4, 0, G, false).add(big('basket'), 28.4, 18.1, 0.3, G).add(T.runner(0.7, 0.42), 31.05, 19.1, 0, G, false).add(T.speaker, b.x1, 23, W, G + 2.5, false).add(big('stall_side'), STALLS.x - 0.55, b.z1, N, G);
  for (let i = 0; i < STALLS.count; i++) {
    const sx = STALLS.x + STALLS.wide * i; bath.add(big('stall_side'), sx + 0.55, b.z1, N, G).add(big('stall_front'), sx, b.z1, N, G, false).add(made('lavatory'), sx, b.z1 - 0.38, N, G).add(made('roll'), sx + 0.53, b.z1 - 0.8, W, G + 0.72, false);
    for (const q of [-1, 1]) block(bath, sx + q * 0.455 - 0.095, sx + q * 0.455 + 0.095, G, G + 2, b.z1 - 1.5, b.z1 - 1.46);
    move(`leaf_stall_${i}`, big('stall_door'), sx + 0.358, G, b.z1 - 1.485, N);
  }

  // --- behind it all: a passage nobody was meant to find, what puts the sun out, and a chair to watch from
  const q = A.behind; behind.add(search('box_switch'), SUN_SWITCH.x, SUN_SWITCH.z, W, G + SUN_SWITCH.y, false).add(T.shelves(1), q.x0, 28, E, G).add(T.shelves(4), q.x0, 29.4, E, G).add(lab('sheet_table'), q.x1 - 0.2, 27.2, 0.2, G, false).add(lab('duct'), 27.7, 27.4, 0, q.top - 0.26, false).add(lab('duct'), 27.7, 30.2, 0, q.top - 0.26, false).add(lab('stool'), 28.3, 30.2, 0, G);
  behind.add(onWall(lab('sheet_table')), q.x1 - 0.012, 30.55, W, G + 1.45, false);
  moving.push({ name: 'sun_lever', mesh: set(search('lever'), SUN_SWITCH.x + 0.03, SUN_SWITCH.z, W, G + SUN_SWITCH.y), pivot: [SUN_SWITCH.x + 0.03, G + SUN_SWITCH.y, SUN_SWITCH.z] });

  // --- the garden, five metres deep
  const deep = g.z1 - 0.5; for (const [i, tx] of [3.6, 8.3, 11.9, 14, 19.6, 22.1, 26.3].entries()) garden.add(half(made('ply_tree'), 0.85 + 0.3 * random(i)), tx, deep - 0.5 * random(i + 9), N, G);
  for (const [i, bx] of [7, 10.2, 13, 18.4, 21, 24.6, 27.4].entries()) garden.add(made('ply_bush'), bx, deep - 0.2 - 0.6 * random(i + 3), N, G);
  garden.add(made('sham_sun'), SHAM_SUN.x, SHAM_SUN.z, N, G + SHAM_SUN.y, false).add(big('tree_a'), 9.6, 35, 0.3, G, false).add(big('tree_b'), 20.6, 34.8, 1.4, G, false).add(big('park_bench'), 14.6, 34.4, N, G);
  for (const [tx, tz] of [[9.6, 35], [20.6, 34.8]] as const) block(garden, tx - 0.12, tx + 0.12, G, G + 1.8, tz - 0.12, tz + 0.12);
  for (let i = 0; i < 9; i++) if (i % 4 !== 2) garden.add(made('pickets'), 7.6 + 2.2 * i, deep - 1, N, G);
  for (let i = 0; i < 16; i++) garden.add(big('clump'), 4 + 1.45 * i, 33.6 + 1.7 * random(i * 3), i * 2, G, false);
  // One could sit out there, and be seen from none of the four.
  garden.add(lab('stool'), 27.6, 34.6, 0, G).add(lab('sheet_table'), 27.6, 34.6, 0.4, G + 0.552, false);
  const sun = SHAM_SUN; shine(sun.x, G + sun.y, sun.z - 0.35, 0.36, 22, 2);
  // It would not have reached the ends by itself.
  for (const at of [4.6, 8.6, 12.6, 20.4, 24.2, 27.4]) { garden.add(T.tubeLamp, at, g.z0 + 0.7, 0, g.top, false); shine(at, g.top - 0.2, g.z0 + 0.7, 0.3, 7, 2); }

  // --- what there is to see by
  const lotAt = (px: number, pz: number): { lot: Lot; y: number } => { const id = areaAt(px, pz, 0.01); if (!id || !(id in lots)) throw new Error(`a lamp in a wall: ${px}, ${pz}`); return { lot: lots[id as HomeRoom], y: floorOf(id) }; };
  for (const o of HOME_LAMPS) {
    const { lot, y: on } = lotAt(o.x, o.z), at = on + o.y, yaw = o.yaw ?? 0;
    if (o.on === 'cord') { lot.add(T.made('pendant_green'), o.x, o.z, 0, at, false); shine(o.x, at - 0.03, o.z, 0.07, o.power, 0); } else if (o.on === 'post') { lot.add(big('lamp_post'), o.x, o.z, 0, on, false); block(lot, o.x - 0.07, o.x + 0.07, on, on + 2.2, o.z - 0.07, o.z + 0.07); for (const [u, v] of [[0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]] as const) shine(o.x + u, at, o.z + v, 0.06, o.power / 4, 0); } else { lot.add(lab('wall_lamp'), o.x, o.z, yaw, at, false); shine(o.x + 0.13 * Math.sin(yaw), at, o.z + 0.13 * Math.cos(yaw), 0.09, o.power, 0); }
  }
  for (const o of HOME_TUBES) { const { lot, y: on } = lotAt(o.x, o.z); lot.add(T.tubeLamp, o.x, o.z, 0, on + o.y, false); shine(o.x, on + o.y - 0.24, o.z, 0.3, o.power, 1); }
  // Through the first door, from where one comes.
  shine(WAYS.home.x - 0.3, Y + 1.8, WAYS.home.z, 0.3, 1.2, 0);

  const coarse = shells(50);
  return {
    lights: LIGHTS, moving,
    statics: [...HOME_ROOMS.map((r) => ({ name: `shell_${r}`, mesh: seen[r] })), ...HOME_ROOMS.flatMap((r) => lots[r].split(() => `set_${r}`, FAIR))],
    solids: [{ name: 'shell', mesh: merge(...HOME_ROOMS.map((r) => coarse[r])) }, { name: 'set', mesh: merge(...HOME_ROOMS.flatMap((r) => lots[r].solid)) },
      { name: 'panes', mesh: merge(...SUITS.map((s) => boxed(brick(CELLS[s].x - 1.2, CELLS[s].x + 1.2, G + 0.95, G + 2.05, g.z0 - 0.13, g.z0 - 0.07, STEEL, 0))), boxed(brick(HATCH.x - 0.02, HATCH.x + 0.02, Y + 1, Y + HATCH.h, HATCH.z - HATCH.half, HATCH.z + HATCH.half, STEEL, 0))) }],
  };
};
/** What came down, stood against the wall. */
function slabUp(): Mesh { return pitch(lift(slab(), CUT.long * 0.97), -0.2); }
