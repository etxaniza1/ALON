import { AREAS, BASIN_AT, BELONGS, CELL, CELLS, DOWN, HOME_LAMPS, HOME_TUBES, NOUGHTS, PANES, PITCHER, PLACES, SHAM_SUN, SUITS, SUN_SWITCH, SWING, TABLE, WAYS, type AreaId, type Suit, type Way } from '../../src/world/lab/layout.ts';
import type { BakeLight } from './bake.ts';
import { crafted } from './crafted.ts';
import type { GlbNode } from './glb.ts';
import { Lot, boxed, lift, set } from './kit.ts';
import { CUT, E, FAIR, FLOOR, N, RAW, S, STEEL, W, WALL, made as lab, opened, over, random, room, rubble, slab } from './lab.ts';
import { merge, type Look, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { brick, pitch, roll, wallFace, type Hole } from './solid.ts';

/** Where four of them lived: what they shared, a room for each, and what they were shown through the window. */
const made = crafted('home.bin.gz'), search = crafted('search.bin.gz');
/** What is thrown, for a game. */
export const softBall = made('soft_ball');

const A = AREAS, Y = DOWN;
/** 40 a painted wall, 41 lino, 42 a painted day, 43 grass by the metre: `kind` in src/rendering/corridorMaterial.ts */
const wall = (color: string): Look => ({ color, pattern: 40 }), lino = (color: string): Look => ({ color, pattern: 41 }), DAY: Look = { color: '#ffffff', pattern: 42 }, LAWN: Look = { color: '#ffffff', pattern: 43 }, DARK: Look = { color: '#2b2e30' };
const OF: Readonly<Record<Suit, { wall: string; floor: string }>> = { diamonds: { wall: '#a86a58', floor: '#a59a86' }, clubs: { wall: '#7f9678', floor: '#98a08c' }, hearts: { wall: '#b88f88', floor: '#b3a594' }, spades: { wall: '#7d858c', floor: '#8e9292' } };
export type HomeRoom = 'mess' | 'play' | 'lane' | 'bath' | 'behind' | 'garden' | Suit;
/** How far apart what holds the light is on a wall. */
const STEP = 0.3;

const LIGHTS: BakeLight[] = [];
const shine = (x: number, y: number, z: number, r: number, power: number, channel: number): void => { LIGHTS.push({ p: [x, y, z], r, power, channel, down: false }); };
const gap = (w: Way): Hole => { const at = w.across === 'x' ? w.z : w.x; return { a0: at - w.half, a1: at + w.half, y0: Y, y1: Y + w.h }; };
const look = (s: Suit): Hole => ({ ...gap(PANES[`pane_${s}`]), y0: Y + 0.95 });

const shells = (step: number): Record<HomeRoom, Mesh> => {
  const w = WAYS, bed = (s: Suit): Mesh => room(A[s], lino(OF[s].floor), wall(OF[s].wall), { z0: [gap(w[s])], z1: [look(s)] }, step, s === 'spades' && step < 1 ? opened(A[s]) : RAW);
  return {
    mess: room(A.mess, lino('#a89c80'), wall('#a8945c'), { x0: [gap(w.home)], x1: [gap(w.arch)], z1: [gap(w.mess)] }, step, RAW),
    play: room(A.play, lino('#8ea39a'), wall('#6f8f92'), { x0: [gap(w.arch)], z1: [gap(w.play)] }, step, RAW),
    lane: room(A.lane, FLOOR, WALL, { z0: [gap(w.mess), gap(w.play)], z1: [...SUITS.map((s) => gap(w[s])), gap(w.bath), gap(w.behind)] }, step, RAW),
    bath: room(A.bath, FLOOR, WALL, { z0: [gap(w.bath)] }, step, RAW), behind: room(A.behind, RAW, RAW, { z0: [gap(w.behind)], z1: [gap(w.garden)] }, step, RAW),
    garden: room(A.garden, LAWN, DAY, { z0: null, z1: [] }, step, DARK),
    diamonds: bed('diamonds'), clubs: bed('clubs'), hearts: bed('hearts'), spades: bed('spades'),
  };
};

export interface HomeParts { statics: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; lights: BakeLight[] }

export const buildHome = (): HomeParts => {
  LIGHTS.length = 0;
  const seen = shells(STEP), lots = { mess: new Lot(), play: new Lot(), lane: new Lot(), bath: new Lot(), behind: new Lot(), garden: new Lot(), diamonds: new Lot(), clubs: new Lot(), hearts: new Lot(), spades: new Lot() } satisfies Record<HomeRoom, Lot>;
  const { mess, play, lane, bath, behind, garden } = lots, moving: GlbNode[] = [], onWall = (m: Mesh): Mesh => pitch(m, E), half = (m: Mesh, k: number): Mesh => set(m, 0, 0, 0, 0, k);
  // What the garden sees of the house: its other side.
  const g = A.garden, back = (step: number): Mesh => wallFace('x', g.z0, 1, g.x0, g.x1, Y, g.top, RAW, [...SUITS.map(look), gap(WAYS.garden)], step);
  garden.seen.push(back(STEP)); garden.solid.push(back(50));

  // --- the ways, and a door in most of them
  for (const id of ['mess', 'play'] as const) lane.add(lab('lining_hall'), WAYS[id].x, WAYS[id].z, S, Y, 'exact');
  mess.add(lab('lining_hall'), WAYS.arch.x, WAYS.arch.z, E, Y, 'exact');
  const leaf = (id: string, w: Way, name: string): void => { const h = w.half - 0.012; moving.push({ name: `leaf_${id}`, mesh: set(lab(name), w.x, w.z, w.across === 'x' ? E : S, Y), pivot: w.across === 'x' ? [w.x, Y, w.z - h] : [w.x + h, Y, w.z], error: FAIR }); };
  leaf('home', WAYS.home, 'leaf_hall');
  for (const id of [...SUITS, 'bath', 'behind'] as const) { lane.add(lab('lining_watch'), WAYS[id].x, WAYS[id].z, S, Y, 'exact'); leaf(id, WAYS[id], 'leaf_watch'); }
  behind.add(lab('lining_watch'), WAYS.garden.x, WAYS.garden.z, S, Y, 'exact'); leaf('garden', WAYS.garden, 'leaf_watch');

  // --- where they ate
  const m = A.mess; mess.add(made('mess_table'), TABLE.x, TABLE.z, 0, Y);
  PLACES.forEach((c, i) => {
    moving.push({ name: `chair_${i}`, mesh: set(T.chair, c.x, c.z, c.yaw, Y), pivot: [c.x, Y, c.z], error: FAIR });
    // Each tray before whoever sits there; the last one has been laid, and that is all.
    const d = i === 4 ? 0.62 : 0.4; mess.add(made(`place_${i}`), c.x + Math.sin(c.yaw) * d, c.z + Math.cos(c.yaw) * d, c.yaw + N, Y + 0.7505, false);
  });
  mess.add(made('hatch'), -14.7, m.z0, S, Y, false).add(made('five_pegs'), m.x0, 11.7, E, Y, false).add(T.clock, m.x1, 8.9, W, Y + 2.3, false).add(T.speaker, -16.8, m.z0, S, Y + 2.4, false).add(T.radiator, -13.4, m.z1 - 0.1, N, Y + 0.02);
  mess.solid.push(brick(-15.65, -13.75, Y, Y + 0.99, m.z0, m.z0 + 0.34, RAW, 0));
  mess.add(T.sideTable, -12.4, m.z0, S, Y).add(lab('folders'), -12.4, m.z0 + 0.16, 0.2, Y + 0.76, false).add(T.bin, -17.9, m.z0 + 0.35, 0, Y).add(T.plant, -17.7, 12.4, 0.4, Y).add(T.frame('wide'), -14.6, m.z1, N, Y + 1.65, false).add(T.drawings, -12.6, m.z1, N, Y + 1.6, false);

  // --- where they played
  const p = A.play; play.add(made('sandbox'), -9.6, 8.7, 0, Y).add(made('toys'), -4.4, p.z1, N, Y).add(made('ring_rug'), -8.6, 11, 0.3, Y + 0.002, false).add(made('hop'), -5.1, 9.5, 0, Y + 0.002, false);
  play.add(made('swing_hang'), SWING.x, SWING.z, 0, p.top, false).add(T.made('blackboard'), NOUGHTS.x, p.z0, S, Y, false).add(made('pitcher'), PITCHER.x + 0.02, PITCHER.z, W, Y).add(T.speaker, p.x1, 8.4, W, Y + 2.6, false).add(T.clock, -9.6, p.z1, N, Y + 2.3, false);
  moving.push({ name: 'swing', mesh: set(made('swing'), SWING.x, SWING.z, 0, p.top - 0.07), pivot: [SWING.x, p.top - 0.07, SWING.z], error: FAIR }, { name: 'rocker', mesh: set(made('rocker'), -10.4, 12.3, 0.5, Y), pivot: [-10.4, Y + 0.6, 12.3], error: FAIR });
  play.solid.push(brick(-10.8, -10, Y, Y + 0.75, 12.05, 12.55, RAW, 0));
  for (let i = 0; i < 3; i++) moving.push({ name: `bulb_${i}`, mesh: set(made('pitcher_bulb'), PITCHER.x + 0.02, PITCHER.z + (-0.06 + 0.06 * i), W, Y + 0.69) });

  // --- the way between them, with a name over each door that is only a sign
  SUITS.forEach((s) => lane.add(half(lab(`sign_${s}`), 0.62), CELLS[s].x + 0.86, A.lane.z1, N, Y + 1.62, false));
  lane.add(lab('lamps'), A.lane.x0, 14, E, Y + 2.05, false).add(T.speaker, A.lane.x1, 14.4, W, Y + 2.1, false).add(T.extinguisher, -10.6, A.lane.z0 + 0.1, S, Y).add(T.bench, -12.6, A.lane.z0 + 0.18, S, Y).add(lab('cables'), -10, A.lane.z0, S, Y + 2.25, false).add(lab('cables'), -14, A.lane.z0, S, Y + 2.25, false).add(lab('rail'), -9, A.lane.z0, S, Y, false).add(T.shoes('red'), -15.7, A.lane.z1 - 0.15, 0.1, Y, false).add(T.shoes('grey'), -6, A.lane.z1 - 0.16, 1.2, Y, false).add(T.shoes('blue'), -9.3, A.lane.z1 - 0.15, 0, Y, false);
  SUITS.forEach((s, i) => { moving.push({ name: `home_${s}`, mesh: set(lab(`lamp_${s}`), A.lane.x0, 14 - (-0.45 + 0.3 * i), E, Y + 2.05) }); });

  // --- a room each: a bed with its head to the window, a box beside it, and the place on the wall
  for (const s of SUITS) {
    const { x } = CELLS[s], lot = lots[s], { home, left } = BELONGS[s];
    lot.add(made(`cot_${s}`), x - 1.07, 18.2, E, Y).add(made('bedside'), x - 0.33, 19.05, N, Y).add(made('sham_window'), x, A.garden.z0 - 0.1, S, Y, false);
    if (s === 'hearts') lot.add(made('trace_hearts'), x - 1.07, 19.165, N, Y + 0.545, false);
    else if (s === 'clubs') lot.add(made('trace_clubs'), home.x, home.z, N, Y + 0.956, false);
    else lot.add(made(`trace_${s}`), home.x, home.z, home.yaw, Y + home.y, false);
    const lies = roll(made(`own_${s}`), left.roll ?? 0); moving.push({ name: `own_${s}`, mesh: set(lies, left.x, left.z, left.yaw, Y + left.y), pivot: [left.x, Y + left.y, left.z], error: FAIR });
    moving.push({ name: `kept_${s}`, mesh: set(made(`own_${s}`), home.x + (home.yaw === W ? -0.05 : 0), home.z, home.yaw, Y + home.y), error: FAIR });
  }
  const { diamonds, clubs, hearts, spades } = lots, x = (s: Suit): number => CELLS[s].x, floor = CELL.z0;
  // It grew there as well, and nobody took it away.
  diamonds.add(T.desk, x('diamonds') + 0.95, floor + 0.75, W, Y).add(T.shelves(2), x('diamonds') - 1.5, 16.1, E, Y).add(lab('crystals_a'), x('diamonds') + 1.1, 18.9, 0.4, Y).add(onWall(half(lab('crystals_a'), 0.8)), x('diamonds') + 1.5, 18.7, W, Y + 1.0, false).add(lab('crystals_d'), x('diamonds') + 0.4, 18.4, 2, Y, false).add(onWall(lab('crystals_b')), x('diamonds') + 1.05, CELL.z1, N, Y + 0.5, false);
  clubs.add(T.plant, x('clubs') + 1.1, 18.75, 0.7, Y).add(T.plant, x('clubs') + 1.1, 16.9, 2.7, Y).add(T.desk, x('clubs') - 1.1, floor + 0.75, E, Y).add(half(lab('vines'), 0.72), x('clubs') - 1.5, 16.6, E, Y, false).add(lab('deep_sprout'), x('clubs') + 0.75, 17.9, 0.4, Y, false).add(half(lab('heave'), 0.6), x('clubs') + 0.95, 18.0, 1, Y, false);
  // Everything in it is where it should be. There are more drawings than anywhere.
  hearts.add(T.drawings, x('hearts') + 1.5, 17.3, W, Y + 1.55, false).add(T.desk, x('hearts') + 1.1, floor + 1.95, W, Y).add(T.chair, x('hearts') + 0.55, floor + 1.95, E, Y).add(T.shelves(5), x('hearts') - 1.5, 16.1, E, Y).add(T.paper(), x('hearts') + 1.1, floor + 1.95, W, Y, false).add(lab('deep_folded'), x('hearts') + 1.1, 18.7, 0.2, Y, false).add(T.runner(0.7, 0.42), x('hearts') - 0.1, 17.7, 0, Y, false);
  // Out through the ceiling, one day.
  spades.add(slabUp(), x('spades') + 1.17, 18.62, W, Y).add(rubble(x('spades') + CUT.x, CUT.z), 0, 0, 0, 0, false).add(half(lab('cuts_a'), 0.62), x('spades') - 1.5, 16.2, E, Y + 0.1, false).add(half(lab('cuts_b'), 0.8), x('spades') + 1.5, 16.6, W, Y, false).add(over(pitch(T.chair, -1.52)), x('spades') + 0.75, floor + 0.55, 0.4, Y).add(lab('cuffs'), x('spades') + 0.1, 17.9, 0.9, Y, false);

  // --- where they washed
  const b = A.bath; bath.add(made('washing'), BASIN_AT.x, BASIN_AT.z, E, Y).add(made('shower'), b.x0, b.z1, S, Y, false).add(made('towels'), b.x1, 17, W, Y, false).add(lab('drain'), -3.8, 17.6, 0, Y, false);
  bath.solid.push(brick(b.x0, b.x0 + 0.95, Y, Y + 0.1, b.z1 - 0.95, b.z1, RAW, 0), brick(b.x0 + 0.93, b.x0 + 0.97, Y, Y + 2, b.z1 - 0.42, b.z1, RAW, 0));
  bath.add(made('stall'), -2.5, b.z1 - 1.25, S, Y, 'exact').add(made('lavatory'), -2.48, b.z1 - 0.36, N, Y).add(made('roll'), -2.92, b.z1 - 0.75, E, Y + 0.72, false);

  // --- behind it all: a passage nobody was meant to find, what puts the sun out, and a chair to watch from
  const h = A.behind; behind.add(search('box_switch'), SUN_SWITCH.x, SUN_SWITCH.z, W, Y + SUN_SWITCH.y, false).add(T.shelves(1), h.x0, 18.2, E, Y).add(lab('sheet_table'), h.x1 - 0.2, 16.2, 0.2, Y, false).add(lab('duct'), -1.1, 16.4, 0, h.top - 0.26, false).add(lab('stool'), -0.62, 16.75, 0, Y);
  behind.add(onWall(lab('sheet_table')), h.x1 - 0.012, 17.75, W, Y + 1.45, false);
  moving.push({ name: 'sun_lever', mesh: set(search('lever'), SUN_SWITCH.x + 0.03, SUN_SWITCH.z, W, Y + SUN_SWITCH.y), pivot: [SUN_SWITCH.x + 0.03, Y + SUN_SWITCH.y, SUN_SWITCH.z] });

  // --- the garden, three metres deep
  const far = g.z1 - 0.5; garden.add(made('ply_tree'), -12.2, far, N, Y).add(made('ply_tree'), -5.4, far + 0.05, N, Y).add(half(made('ply_tree'), 0.8), -15.1, far + 0.1, N, Y).add(made('ply_bush'), -13.7, far - 0.15, N, Y).add(made('ply_bush'), -7.6, far, N, Y).add(made('ply_bush'), -3.2, far, N, Y).add(made('sham_sun'), SHAM_SUN.x, SHAM_SUN.z, N, Y + SHAM_SUN.y, false);
  for (const at of [-17.2, -10.5, -6.6]) garden.add(made('pickets'), at, far - 0.35, N, Y);
  for (const [i, at] of [-16.1, -13.9, -11.4, -9.7, -7.9, -5.6].entries()) garden.add(made('plastic_flowers'), at, 20.35 + 0.35 * random(i * 3), i * 2, Y, false);
  // One could sit out there, and be seen from none of the four.
  garden.add(lab('stool'), -2.4, 20.1, 0, Y).add(lab('sheet_table'), -2.4, 20.1, 0.4, Y + 0.552, false);
  const sun = SHAM_SUN; shine(sun.x, Y + sun.y, sun.z - 0.35, 0.36, 11, 2);
  // It would not have reached the ends by itself.
  for (const at of [-16.6, -13, -5.4, -2]) { garden.add(T.tubeLamp, at, g.z0 + 0.6, 0, g.top, false); shine(at, g.top - 0.2, g.z0 + 0.6, 0.3, 5, 2); }

  // --- what there is to see by
  const lotAt = (px: number, pz: number): Lot => { const id = (Object.keys(lots) as HomeRoom[]).find((r) => { const a = A[r as AreaId]; return px >= a.x0 - 0.01 && px <= a.x1 + 0.01 && pz >= a.z0 - 0.01 && pz <= a.z1 + 0.01; }); if (!id) throw new Error(`a lamp in a wall: ${px}, ${pz}`); return lots[id]; };
  for (const l of HOME_LAMPS) {
    if (l.on === 'cord') { mess.add(T.made('pendant_green'), l.x, l.z, 0, Y + l.y, false); shine(l.x, Y + l.y - 0.03, l.z, 0.07, l.power, 0); continue; }
    const yaw = l.yaw ?? 0; lotAt(l.x, l.z).add(lab('wall_lamp'), l.x, l.z, yaw, Y + l.y, false); shine(l.x + 0.13 * Math.sin(yaw), Y + l.y, l.z + 0.13 * Math.cos(yaw), 0.09, l.power, 0);
  }
  for (const l of HOME_TUBES) { lotAt(l.x, l.z).add(T.tubeLamp, l.x, l.z, 0, Y + l.y, false); shine(l.x, Y + l.y - 0.24, l.z, 0.3, l.power, 1); }
  // Through the first door, from where one comes.
  shine(WAYS.home.x - 0.3, Y + 1.8, WAYS.home.z, 0.3, 1.2, 0);

  const names = Object.keys(lots) as HomeRoom[], coarse = shells(50);
  return {
    lights: LIGHTS, moving,
    statics: [...names.map((r) => ({ name: `shell_${r}`, mesh: seen[r] })), ...names.flatMap((r) => lots[r].split(() => `set_${r}`, FAIR))],
    solids: [{ name: 'shell', mesh: merge(...names.map((r) => coarse[r])) }, { name: 'set', mesh: merge(...names.flatMap((r) => lots[r].solid)) }, { name: 'panes', mesh: merge(...SUITS.map((s) => boxed(brick(CELLS[s].x - 0.8, CELLS[s].x + 0.8, Y + 0.95, Y + 2.05, A.garden.z0 - 0.13, A.garden.z0 - 0.07, STEEL, 0)))) }],
  };
};
/** What came down, stood against the wall. */
function slabUp(): Mesh { return pitch(lift(slab(), CUT.long * 0.97), -0.2); }
