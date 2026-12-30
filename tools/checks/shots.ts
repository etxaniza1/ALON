/** Pictures of the game in known situations: `node tools/checks/shots.ts [name...]`. Output in .shots/ */
import { mkdirSync } from 'node:fs';
import { MESSAGES, type MessageSpec } from '../../src/config/messages.ts';
import { wall } from '../../src/world/corridor/layout.ts';
import { BELONGS, CELLS } from '../../src/world/lab/layout.ts';
import { open } from './browser.ts';

const begin = `alon.game.begin(); alon.run(21); `;
/** Looking at a place in the wood, by where it is from the way out, from so many metres nearer to it. */
/** From so far off a place in the wood, on the side that is `a` of it, looking at it. */
const near = (x: number, z: number, off: number, a: number, pitch = 0, more = '', turn = 0): [string, number, number, number, number, string] => ['forest', -48.99 + x + off * Math.sin(a), 9.48 + z + off * Math.cos(a), a + turn, pitch, more];
const spot = (x: number, z: number, off: number, pitch = 0): [string, number, number, number, number] => { const l = Math.hypot(x, z), k = 1 - off / l; return ['forest', -48.99 + x * k, 9.48 + z * k, Math.atan2(-x, -z), pitch]; };
const inside = (s: number, turn = 0, pitch = 0, aside = 0, more = ''): string => `${begin} await alon.beyond(); alon.in(${s}, ${turn}, ${pitch}, ${aside}); alon.game.director.quietUntil = 1e9; ${more} alon.run(1.2)`;
/** A thing on the wall of the corridor, or anywhere, from as near as one gets: in front of it, `d` away, and `low` for on one's heels. */
const facing = (zone: 'corridor' | 'school', x: number, z: number, yaw: number, d: number, pitch: number, low = false, more = ''): string =>
  `${begin} await alon.beyond(); alon.at('${zone}', ${x + Math.sin(yaw) * d}, ${z + Math.cos(yaw) * d}, ${yaw}, ${pitch}); alon.game.director.quietUntil = 1e9; ${more} ${low ? 'alon.game.input.crouch = true;' : ''} alon.run(${low ? 1 : 0.3})`;
const hung = (s: number, side: 1 | -1, d: number, pitch: number, low = false): string => { const w = wall(s, side); return facing('corridor', w.x, w.z, w.yaw, d, pitch, low); };
/** The school as it is in the game: from where, and which way. */
const dry = (zone: 'school' | 'forest', x: number, z: number, tx: number, tz: number, pitch = 0, more = ''): string => `${begin} await alon.school(); alon.game.forest.stalker.act = 'gone'; alon.game.forest.arrive(); alon.at('${zone}', ${x}, ${z}, Math.atan2(${x - tx}, ${z - tz}), ${pitch}); alon.game.director.quietUntil = 1e9; ${more} alon.run(0.6)`;
/** The same, on the floor above it or on the way there. */
const up = (x: number, z: number, tx: number, tz: number, pitch = 0, y = 4.65): string => `${dry('school', x, z, tx, tz, pitch)}; alon.at('school', ${x}, ${z}, Math.atan2(${x} - ${tx}, ${z} - ${tz}), ${pitch}, ${y}); alon.run(0.3)`;
const doors = 'alon.game.school.leaves.left.set(-1); alon.game.school.leaves.right.set(-1);';
/** Further down than the cells: from where, towards where, and how far they have got with it. */
const DEEP = { dark: '', power: 'S.fuel = S.power = true;', low: 'S.fuel = S.power = true; S.water = 2;', dry: 'S.fuel = S.power = true; S.water = 3; S.clubs = true;', all: 'S.fuel = S.power = S.clubs = S.hearts = S.armed = true; S.water = S.dealt = 3;' } as const;
const deep = (x: number, z: number, tx: number, tz: number, pitch: number, state: keyof typeof DEEP, more = ''): string => `${begin} await alon.game.lab.prepare(); { const S = alon.game.lab.search; ${DEEP[state]} S.settle(); alon.at('lab', ${x}, ${z}, Math.atan2(${x - tx}, ${z - tz}), ${pitch}); alon.game.director.quietUntil = 1e9; for (const d of Object.values(S.doors)) for (const l of d) if (!l.lock) l.set(1); alon.run(3); ${more} alon.run(0.6); alon.draw(); }`;
/** Behind the last cell: from where, towards where, and what has been going on. R is what runs it. */
const own = (x: number, z: number, tx: number, tz: number, pitch = 0, more = ''): string => deep(x, z, tx, tz, pitch, 'all', `const R = alon.game.lab.trial; ${more}`);
/** What it was all built round, and what came with it. */
const rift = (x: number, z: number, tx: number, tz: number, pitch = 0, more = ''): string => deep(x, z, tx, tz, pitch, 'all', `const F = alon.game.lab.rift, G = alon.game.lab.field, P = alon.game.lab.study; ${more}`);
const on = (seconds: number): string => `F.free = () => true; alon.game.events.emit('station:taken', { id: 'lab_plinth' }); alon.run(${seconds});`;
/** Where they lived: from where, towards where, and how high over the floor when that is on something. */
type View = [number, number, number, number, string?, number?];
const see = (x: number, z: number, tx: number, tz: number, pitch = 0, more: string | number = ''): View => [x, z, Math.atan2(x - tx, z - tz), pitch, typeof more === 'string' ? more : '', typeof more === 'number' ? more : 0];
const SHOTS: Record<string, string> = {
  far_nave: deep(-34, 17.4, -46, 26, -0.02, 'dark'), far_nave_on: deep(-34, 17.4, -46, 26, 0.02, 'power', 'alon.run(9);'), far_finder: deep(-39.5, 27, -42, 23.6, 0.28, 'power', 'alon.run(9);'), far_back: deep(-46, 28, -33.2, 17.6, 0, 'power'), far_lift: deep(-47.6, 29.4, -51.1, 30.5, 0.12, 'power'), far_button: deep(-50.2, 29.4, -51.1, 29.4, 0, 'power'),
  far_plant: deep(-45, 33.6, -45, 38, -0.05, 'dark'), far_plant_on: deep(-49, 34, -43, 39, -0.05, 'power'), far_board: deep(-41.2, 38.2, -39.6, 38.2, 0, 'power'), far_idle: deep(-41.2, 38.2, -45, 38, -0.05, 'dark', 'S.close(1); alon.run(1.2);'), far_falls: deep(-41.2, 38.2, -39.6, 38.2, 0, 'dark', 'S.fuel = true; alon.run(5); S.close(0); alon.run(4.5); S.close(3); alon.run(2.4);'), far_fuel: deep(-48.9, 37, -50.4, 37.4, -0.1, 'dark'),
  far_tank: deep(-51.8, 21, -65, 22, -0.1, 'power'), far_tank_low: deep(-55.8, 27.8, -65, 21, -0.1, 'low'), far_tank_dry: deep(-53, 22, -65, 21.4, -0.25, 'dry'), far_tank_in: deep(-57, 25.4, -65.2, 21.6, 0.1, 'dry'), far_sluice: deep(-63.6, 17.6, -65.2, 17.2, 0, 'dry'), far_wet: deep(-49.6, 20.6, -44, 23, -0.4, 'dry'),
  far_stacks: deep(-23.9, 27, -13, 27, 0, 'power'), far_reels: deep(-14.2, 26.2, -12.7, 25.4, -0.4, 'power'), far_stray: deep(-20.6, 27.1, -20.2, 25.4, -0.6, 'power', 'S.stray = true; S.drawer = 1; S.pull();'),
  own_door: own(-23.6, 53.2, -22.3, 55.9, -0.05), own_cloak: own(-22.3, 56.6, -26.4, 60.4, -0.05), own_cloak_back: own(-24.6, 61.5, -22.4, 56, 0, 'R.over = true; R.settle(); R.own.set(1); alon.run(0.2);'),
  own_trial: own(-24.6, 62.9, -23.6, 75, 0.04), own_day: own(-28.6, 65.6, -22.4, 75, 0.05, 'for (const k of Object.keys(R.done)) R.done[k] = true; R.settle(); alon.run(2);'), own_side: own(-15, 76.6, -26, 70, 0), own_count: own(-17.4, 69.6, -16.6, 71.9, 0), own_glass: own(-18.2, 67.4, -18.2, 62, -0.02, 'alon.run(0.5);'), own_looked: own(-18.2, 65, -18.2, 62, -0.05, 'R.done.stood = true; R.settle(); alon.run(2);'),
  own_booth: own(-19.8, 56.8, -17, 62, -0.12, 'R.done.stood = true; R.settle(); alon.run(2);'), own_drop: own(-13, 63.2, -8.6, 67, 0, 'R.release(); alon.run(0.5);'), own_up: own(-11.6, 68.4, -9, 66.2, 0.75, 'R.ball = 2; alon.run(0.2);'), own_work: own(-13, 71.4, -7, 77, -0.05, "R.part('viewer_on').visible = true;"), own_films: own(-10, 76.2, -10, 78.2, 0), own_jars: own(-6.2, 75.4, -4, 75.6, -0.05),
  own_long: own(-37, 67.8, -60, 67.8, 0), own_end: own(-58.2, 67.8, -62, 67.8, 0, 'R.done.long = true; R.settle(); alon.run(0.5);'), own_still: own(-67, 68, -80, 67.6, 0, 'R.done.long = true; R.settle(); alon.run(0.5);'), own_lone: own(-74, 62.4, -77, 69, 0.02, 'R.done.long = true; R.settle(); R.phase = 1.2;'), own_nest: own(-24.6, 79, -24.4, 84, -0.16, 'for (const k of Object.keys(R.done)) R.done[k] = true; R.settle(); alon.run(2);'), own_bed: own(-22, 82.8, -26.6, 81.8, -0.2, 'for (const k of Object.keys(R.done)) R.done[k] = true; R.ball = 3; R.settle(); alon.run(2);'),
  far_map: deep(-10.8, 28.8, -5, 26, -0.25, 'power'), far_relief: deep(-7, 28.2, -6, 26, -0.75, 'power'), far_chart: deep(-3.9, 27.4, -2, 27.4, 0, 'power'),
  far_hush: deep(-7.2, 32.2, -7.2, 36, 0, 'power'), far_seat: deep(-7.2, 34, -7.2, 39, 0, 'power', "alon.game.events.emit('station:taken', { id: 'lab_hush' }); alon.run(9);"), far_chair: deep(-7.2, 37.4, -7.2, 34, -0.2, 'all'),
  far_test: deep(-35.6, 48.6, -30, 53, -0.05, 'all'), far_cards: deep(-32.5, 51.9, -31.6, 51.9, -0.8, 'dry', 'S.dealt = 0; S.cards = { pick: 1, since: 0, round: 0, heard: 0 }; alon.run(2);'), far_caps: deep(-32.5, 51.9, -31.6, 51.9, -0.8, 'dry', 'S.dealt = 2; S.cards = { pick: 1, since: 0, round: 2, heard: 0 }; alon.run(2);'), far_glass: deep(-29.6, 51.9, -22, 51.9, 0, 'all'), far_fifth: deep(-25.8, 52.8, -21, 51.6, 0, 'all'),
  // What it was all built round, the gates beside it, where they fought and where they learned. F, G and P run them.
  rift_in: rift(-29, 31.9, -23, 42, 0.04), rift_steps: rift(-29, 29.4, -24, 42.6, -0.02), rift_ring: rift(-24.4, 38.2, -22.2, 43, 0.12), rift_wide: rift(-13.4, 35.2, -24.6, 43.6, 0.08), rift_back: rift(-20.4, 46.6, -26.4, 33, 0.06), rift_ledge: rift(-14.4, 33.4, -25, 33, -0.05), rift_floats: rift(-22, 37.6, -18.4, 41.6, 0.4),
  rift_on: rift(-26.6, 36.2, -22, 43, 0.12, on(12)), rift_up: rift(-22.4, 38, -22.4, 42, 0.12, on(12)), rift_lamps: rift(-24.4, 38.2, -22.2, 43, 0.12, on(4)), rift_after: rift(-22, 41, -28, 36, -0.35, 'F.over = true; F.settle();'),
  rift_diamonds: rift(-19, 41.4, -17.4, 43.8, -0.08), rift_clubs: rift(-25.2, 41.4, -27.4, 43.8, -0.1), rift_hearts: rift(-20.4, 39.2, -17.4, 38.2, -0.12), rift_spades: rift(-24.6, 39.4, -27.4, 40, -0.12),
  rift_four: rift(-28.6, 37.2, -20.6, 42.6, -0.04), rift_goes: rift(-22.4, 38, -22.4, 42, 0.05, on(9.4)), rift_gone_hearts: rift(-18.6, 40.6, -11.8, 40.8, -0.3, 'F.over = true; F.settle();'), rift_gone_spades: rift(-26.8, 41.6, -33, 41, -0.3, 'F.over = true; F.settle();'), rift_gone_diamonds: rift(-17.6, 42, -14.4, 46.4, -0.3, 'F.over = true; F.settle();'), rift_gone_clubs: rift(-25.2, 43.2, -26.5, 46.4, -0.35, 'F.over = true; F.settle();'),
  rift_room: rift(-29, 23, -28.6, 31, -0.02), rift_room_back: rift(-26.4, 30, -32, 23.4, -0.05),
  lock_in: rift(-35.4, 33.2, -35.4, 40, -0.02), lock_shut: rift(-35.6, 38, -34.6, 42, 0, 'F.gates[0].at = F.gates[0].goal = 1; alon.run(0.2); alon.run(6);'), lock_dial: rift(-34.6, 40.2, -34.2, 41.4, -0.02, 'F.passed = false; F.settle(); F.gates[0].at = F.gates[0].goal = 1; alon.run(6);'), lock_torn: rift(-35.2, 42, -35.6, 47, -0.16, 'F.passed = true; F.settle();'), lock_back: rift(-35.4, 47, -35.4, 40, 0, 'F.passed = true; F.settle();'), lock_plate: rift(-35.8, 33.2, -34.1, 35.5, -0.25),
  field_in: rift(-22.2, 2.2, -28.6, -10, -0.14), field_low: rift(-27.7, -2, -27.7, -19, 0.02), field_board: rift(-31.4, -4.4, -36, -5.4, 0.1), field_back: rift(-30, -17.4, -24, 0, 0.06), field_on: rift(-24.4, -1.6, -28.6, -19, 0.02, 'G.begin(); alon.run(5.4);'), field_after: rift(-27.7, -3.8, -27.7, -19, 0, 'G.done = true; G.last(alon.game.renderer.camera.position);'), field_side: rift(-20.4, -5.4, -36, -13, 0),
study_door: rift(-27.4, 18.4, -27.9, 13.8, 0.02), study_open: rift(-27.9, 16.6, -27.9, 8, 0, 'for (const d of P.doors) d.set(1);'), ...Object.fromEntries(([['all', -27.9, 13, -27.9, 4.6, 0], ['side', -32, 12.6, -24, 6, -0.06], ['desk', -26.7, 10.6, -26.8, 7.6, -0.5], ['back', -25.6, 6.6, -29, 13.6, -0.02], ['last', -26.2, 12, -27.9, 4.6, 0, 'P.slide = 6; P.show();'], ['up', -30, 13, -27, 18.4, -0.75, '', 5.09]] as const).map(([n, x, z, tx, tz, pitch, more = '', y = 0.05]) => [`study_${n}`, rift(x, z, tx, tz, pitch, `for (const d of P.doors) d.set(1); ${more} alon.at('lab', ${x}, ${z}, Math.atan2(${x - tx}, ${z - tz}), ${pitch}, ${y - 5.04});`)])),
  // The way there: the bank in the wood, through it, and what is at the other end.
  dry_wood: dry('forest', -66, -113, -49, -104), dry_bank: dry('forest', -56, -112, -49, -104.5), dry_in: dry('forest', -52, -104.5, -42, -104.5), dry_bars: dry('forest', -53, -104.3, -49, -104.5, 0, 'alon.game.forest.places.unbar(false);'), dry_bend: dry('forest', -43, -104.4, -43, -98),
  dry_other: dry('school', -172, 40.5, -172, 36), dry_out: dry('school', -169.5, 41.4, -150, 41.4), dry_first: dry('school', -163, 41.4, -60, 43, 0.03), dry_back: dry('school', -152, 45, -166, 40),
  dry_road: dry('school', -120, 42, -58, 44, 0.05), dry_gate: dry('school', -90, 41, -58, 44, 0.08), dry_front: dry('school', -66, 39, -50, 43, 0.16), dry_court: dry('school', -72, 30, -52, 44, 0.12), dry_doors: dry('school', -55.5, 41.6, -50, 41.4, -0.02), dry_open: dry('school', -55, 41.6, -50, 41.8, -0.02, doors),
  // Where what can be looked into opens up, from close to.
  dry_near: `${dry('school', -96, 44, -62, 47, 0.02)}; alon.game.renderer.camera.fov = 24; alon.game.renderer.camera.updateProjectionMatrix()`, dry_nearer: `${dry('school', -87, 44, -62, 47, 0.02)}; alon.game.renderer.camera.fov = 24; alon.game.renderer.camera.updateProjectionMatrix()`,
  dry_side: dry('school', -78, 66, -58, 54, 0.1), dry_rear: dry('school', -30, 92, -42, 66, 0.08), dry_hall: dry('school', -8, 34, -26, 50, 0.1), dry_far: dry('school', 60, 150, -40, 60, 0.02), dry_goals: dry('school', -100, 88, -110, 70, 0), dry_none: dry('school', 100, 200, 160, 260, 0),
  // The floor above, and the ways up to it.
  up_foot: dry('school', -35.3, 47.3, -35.25, 42, 0), up_first: dry('school', -35.2, 45, -35.3, 39, 0.3), up_turn: up(-35.3, 39.6, -37.2, 41.5, 0.25, 2.3), up_out: up(-37.15, 43, -37.15, 48, 0.0), up_long: up(-36, 47.1, -54, 47.2, -0.03), up_side: up(-54.6, 46.4, -54.4, 64, -0.05), up_down: up(-41.8, 48, -45, 55, -0.35),
  up_sewing: up(-56.8, 52, -62, 50.4, -0.1), up_dummies: up(-59.4, 51.3, -57.6, 49.2, -0.05), up_machine: up(-61.3, 50.4, -61.4, 49.6, -0.75), up_store: up(-45, 44.9, -45, 40, -0.12), up_west: up(-57, 63.05, -61.5, 63.05, -0.35), up_foot2: dry('school', -55.4, 65, -60, 65, 0.1), up_seen: dry('school', -45, 58, -46, 47, 0.32),
  dry_foyer: dry('school', -45, 38.2, -45, 50, 0), dry_entry: dry('school', -43, 43.5, -51, 40.5, -0.05, doors), dry_shut: dry('school', -46, 43.8, -44, 37.4, 0), dry_gallery: dry('school', -36, 47.1, -56, 47.3, -0.05), dry_north: dry('school', -52, 64.5, -34, 64.5, -0.05), dry_yard: dry('school', -45, 62.4, -46.4, 50, 0.05),
  dry_class: dry('school', -57.2, 54, -64, 49, -0.05), dry_window: dry('school', -62.6, 51.9, -66, 51.3, 0), dry_canteen: dry('school', -45, 66.8, -42, 75, -0.08), dry_stage: dry('school', -33, 55.8, -20, 55.8, 0), dry_floor: dry('school', -46.5, 43, -48, 40, -0.8),
  title: `alon.run(2)`,
  // What there is round the house, and further off than anybody gets.
  hint_sign: `${begin} alon.go(-0.6, 95.2, 0.15, -0.05)`, hint_plates: `${begin} alon.go(-1.5, 93.7, 0, -0.18); alon.run(0.3); alon.game.interactions.use(); alon.run(1.2)`, hint_plates3: `${begin} alon.go(-1.5, 93.7, 0, -0.18); alon.run(0.3); for (let i = 0; i < 3; i++) { alon.game.interactions.use(); alon.run(0.8); }`, hint_signback: `${begin} alon.go(-1.2, 89.6, Math.PI, -0.05); alon.run(3)`,
  // Where they wake up, ahead and behind.
  hint_wake: `${begin} alon.go(11, 122, 0.09, 0)`, hint_wakeback: `${begin} alon.go(11, 122, 3.23, -0.1)`, hint_far: `${begin} alon.go(30, 60, -0.74, 0.05)`, hint_chair: `${begin} alon.go(12, 35.6, 0.5, -0.12)`, hint_sat: `${begin} alon.game.events.emit('station:taken', { id: 'lawn_chair' }); alon.run(9)`,
  hint_vents: `${begin} alon.go(-13.5, 1.5, 1.35, -0.12)`, hint_vent: `${begin} alon.go(-24.6, -0.4, 0.05, -0.5)`, hint_opened: `${begin} alon.go(-32.6, -0.2, 0.2, -0.5)`, hint_phone: `${begin} alon.go(72.3, -10.4, -0.05, -0.02)`, hint_line: `${begin} alon.go(20, -8, -1.45, 0.05)`, hint_number: `${begin} alon.go(70.6, -14, -1.7, 0)`,
  hint_drop: `${begin} alon.go(16, -22, 2.4, 0.2)`, far_stair: `${begin} alon.go(-20, 40, 0.62, 0.1)`,
  // As near as one gets.
  near_phone: `${begin} alon.go(72.62, -10.55, 0.16, -0.1); alon.run(0.6)`, near_number: `${begin} alon.go(7.2, -13, -1.57, 0.05); alon.run(0.6)`, near_chair: `${begin} alon.go(10.9, 33.4, 0.62, -0.75); alon.run(0.6)`,
  far_stairs: `${begin} alon.go(-20, 40, 0.68, 0.12); alon.run(0.1); alon.game.rig.zoom = 16; alon.run(0.5)`,
  wake11: `alon.game.begin(); alon.run(11.4)`, wake15: `alon.game.begin(); alon.run(15.2)`, wake16: `alon.game.begin(); alon.run(16.6)`,
  body: `${begin} alon.go(20, 100, 0.7, -0.75); alon.run(0.6)`, bodydown: `${begin} alon.go(20, 100, 0.7, -1.5); alon.run(0.6)`,
  bodywalk: `${begin} alon.go(20, 100, 0.7, -0.95); alon.game.input.moveY = 1; alon.run(1.5)`, bodyrun: `${begin} alon.go(20, 100, 0.7, -0.8); alon.game.input.moveY = 1; alon.game.input.run = true; alon.run(2.1)`,
  bodyside: `${begin} alon.go(20, 100, 0.7, -1.0); alon.game.input.moveX = 1; alon.run(1.5)`, bodycrouch: `${begin} alon.go(20, 100, 0.7, -0.9); alon.game.input.crouch = true; alon.run(1.5)`, bodycreep: `${begin} alon.go(20, 100, 0.7, -0.9); alon.game.input.crouch = true; alon.game.input.moveY = 1; alon.run(1.5)`,
  bodyjump: `${begin} alon.go(20, 100, 0.7, -0.9); alon.game.input.pressJump(); alon.run(0.35)`, bodysofa: `${begin} alon.game.events.emit('station:taken', { id: 'sofa' }); alon.run(1.5); alon.game.rig.face(0, -0.8); alon.run(0.3)`,
  bodylow: `${begin} alon.go(20, 100, 0.7, -1.35); alon.game.input.crouch = true; alon.run(1.5)`, bodyread: `${begin} alon.go(20, 100, 0.7, -0.9); alon.game.mode = 'reading'; alon.run(1)`, bodyreach: `${begin} alon.go(20, 100, 0.7, -0.45); alon.game.body.reach(); alon.run(0.45)`, bodyhall: inside(20, 0, -1.1), bodytorch: inside(44, 0, -1.1, 0, "alon.game.tools.take('torch'); alon.run(0.8); alon.game.tools.use();"),
  bodyindoors: `${begin} alon.go(-1.6, 2.4, 0.4, -0.95, 6.25); alon.run(0.5)`, bodyshadow: `${begin} alon.go(20, 100, 3.8, -0.45); alon.game.input.moveY = 1; alon.run(1.5)`,
  saywhere: `alon.game.begin(); alon.run(14); alon.draw()`, sayletter: `${begin} alon.game.hills.letter.use(); alon.run(6); alon.draw()`, basin: `${begin} alon.go(2.9, -2.9, 0, -0.02, 9.15); alon.run(0.6); alon.draw()`, basinside: `${begin} alon.go(3.5, -2.3, 0.45, 0, 9.15); alon.run(0.6); alon.draw()`, handmirrorin: `${begin} alon.go(2.6, -1.6, 0.3, 0, 9.15); alon.game.tools.take('mirror'); alon.run(1); alon.game.tools.use(); alon.run(1); alon.draw()`, handmirrorword: `${begin} { const g = alon.game; alon.run(4); const m = g.messages.all.find((k) => k.id === 'bathroom'), y = m.spec.yaw; alon.go(m.middle.x - Math.sin(y) * 1.9, m.middle.z - Math.cos(y) * 1.9, y, 0, m.middle.y - m.spec.y + 0.05); g.tools.take('mirror'); alon.run(1); g.tools.use(); alon.run(1); alon.draw() }`, handmirrorhall: inside(20, 0, 0, 0, "alon.game.tools.take('mirror'); alon.run(1); alon.game.tools.use(); alon.run(1);"), handmirror: `${begin} alon.go(20, 100, 0.7, -0.05); alon.game.tools.take('mirror'); alon.run(1); alon.game.tools.use(); alon.run(1); alon.draw()`,
  // Back to the glass of the bathroom, with the other one held up: at first, and a moment later.
  ...Object.fromEntries((Object.entries({ '': [3.4, -2.5, 0.12], near: [2.9, -2.8, -0.44], far: [2.9, -1.7, -0.24] }) as [string, number[]][]).flatMap(([k, [x, z, turn]]) => [['', '0.55, 1 / 20'], ['after', '1.6, 1 / 10']].map(([n, s]) =>
    [`twice${k}${n}`, `${begin} alon.go(${x}, ${z}, Math.PI + ${turn}, 0, 9.15); alon.game.tools.take('mirror'); alon.run(6, 1 / 20); alon.game.tools.use(); alon.run(${s}); alon.draw()`]))),
  ...Object.fromEntries(['torch', 'radio', 'camera'].map((t) => [`glass_${t}`, `${begin} alon.game.tools.take('${t}'); alon.go(2.9, -2.6, 0, -0.02, 9.15); alon.run(1); alon.draw()`])),
  bodyheld: `${begin} alon.go(20, 100, 0.7, -1.1); alon.game.tools.take('torch'); alon.run(1)`, shadowheld: `${begin} alon.go(20, 100, 3.8, -0.45); alon.game.tools.take('radio'); alon.run(1)`,
  // What happens the first time he is seen, at so many tenths of a second.
  ...Object.fromEntries([4, 10, 20, 35, 66, 74, 85, 92, 93, 94, 106, 144, 161, 174, 192, 230, 235, 242, 250, 295, 370, 380, 440, 450, 520, 552, 580, 632, 646, 657, 672, 690, 700, 710, 722, 734, 744, 785, 825, 855, 881, 928, 950, 960, 970, 985, 1005].map((t) => [`gift_${t}`,
    `${begin} alon.go(3.1, -2.6, Math.PI - 0.1, 0, alon.game.reflection.glass.getWorldPosition(new (alon.game.player.position.constructor)()).y - 1.4); alon.game.tools.take('mirror'); alon.run(3, 1 / 20); alon.game.tools.use(); for (let i = 0; i < 90 && alon.game.mode !== 'cinema'; i++) alon.run(1 / 30); alon.run(${t / 10}, 1 / 30); alon.draw()`])),
  // The same places when there is nothing in the sky.
  ...Object.fromEntries((Object.entries({ front: [2, 24, 0.05, 0.05], plain: [20, 100, 2.4, 0], living: [-2.9, 1.4, Math.PI, 0.02, 6.25], landing: [0.05, -4.3, 3.14, -0.08, 9.15], study: [-3.5, -3.9, -2.4, -0.1, 6.25] }) as [string, number[]][]).map(([k, at]) => [`night_${k}`, `${begin} alon.game.give(true); alon.go(${at.join(', ')}); alon.run(0.6)`])),
  // That finger up, and something thrown at it: on its way, meeting it, and going back.
  ...Object.fromEntries((Object.entries({ power_up: 0, power_comes: 0.35, power_meets: 0.62, power_back: 0.85 }) as [string, number][]).map(([n, t]) => [n,
    `${begin} const g = alon.game; g.give(true); alon.go(20, 100, 0.7, 0); alon.run(1); g.power.press(); alon.run(0.8); { const e = g.renderer.camera.position, V = e.constructor, at = new V(e.x - Math.sin(0.7) * 7, e.y + 0.2, e.z - Math.cos(0.7) * 7); if (${t} > 0) g.thrown.toss('back_chair', at, e.clone(), 10, g.world.current, { position: at, struck() {} }); } { const r = g.renderer.renderTo; g.renderer.renderTo = () => {}; if (${t} > 0) alon.run(${t}, 1 / 60); g.renderer.renderTo = r; } alon.draw(); alon.draw()`])),
  door_mark: `${begin} alon.go(1.9, -1.3, Math.PI / 2, -0.1, 3.55); alon.run(1); alon.draw()`,
  // What they have on the back of the hand from then on: with the mirror in it, and on its own.
  marked: `${begin} alon.go(20, 100, 3.9, 0); alon.game.body.ink.mark.value = alon.game.body.ink.tattoo.value = 1; alon.game.tools.take('mirror'); alon.run(1); alon.game.tools.use(); alon.run(1); alon.draw()`,
  marked_hand: `${begin} alon.go(20, 100, 3.9, 0); alon.game.body.ink.mark.value = alon.game.body.ink.tattoo.value = 1; alon.game.tools.take('mirror'); alon.run(1); alon.game.tools.bare = 1; alon.run(0.5); alon.draw()`,
  // From outside, which nobody in the game ever is.
  ...Object.fromEntries((Object.entries({ stand: '', walk: 'i.moveY = 1;', run: 'i.moveY = 1; i.run = true;', side: 'i.moveX = 1;', back: 'i.moveY = -1;', crouch: 'i.crouch = true;', jump: 'i.pressJump();' }) as [string, string][]).map(([n, keys]) => [`zen_${n}`, `${begin} alon.go(20, 100, 3.9, 0); { const i = alon.game.input; ${keys} } alon.run(${n === 'jump' ? 0.3 : 1.6}); { const c = alon.game.renderer.camera, y = alon.game.rig.yaw, r = alon.game.renderer.render.bind(alon.game.renderer); alon.game.renderer.render = () => { const p = alon.game.player.position; c.layers.enable(6); c.position.set(p.x - Math.sin(y + 0.8) * 2.6, p.y + 1.1, p.z - Math.cos(y + 0.8) * 2.6); c.lookAt(p.x, p.y + 0.9, p.z); c.updateMatrixWorld(); r(); c.layers.disable(6); }; }`])),
  lying: `alon.game.begin(); alon.run(9)`,
  sitting: `alon.game.begin(); alon.run(13)`,
  letter: `alon.game.begin(); alon.run(18)`,
  standing: begin,
  hills: `${begin} alon.go(11, 122, 2.4, 0.02)`,
  house: `${begin} alon.go(3, 22, 0.13, 0.04)`,
  near: `${begin} alon.go(-7, 13, -0.55, 0.1)`,
  side: `${begin} alon.go(15, 9, 1.05, 0.06)`,
  behind: `${begin} alon.go(-11, -13, 3.85, 0.08)`,
  door: `${begin} alon.go(0, 7.2, 0, -0.05)`,
  dooropen: `${begin} alon.game.hills.house.frontDoor.set(1); alon.go(0.1, 6.2, 0, -0.05)`,
  living: `${begin} alon.go(0.75, 3.3, 1.0, -0.12, 6.25)`,
  // Its things, from as near as one gets: the set, the shelf with the clock, a place laid at the table, the hob, the sinks, the bed.
  h_set: `${begin} alon.go(-3.1, 1.25, 0.1, -0.22, 6.25)`, h_clock: `${begin} alon.go(-1.35, 1.1, 0, -0.3, 6.25)`, h_sofa: `${begin} alon.go(-2.5, 1, 2.75, -0.35, 6.25)`, h_table: `${begin} alon.go(2.2, 2.9, -1.2, -0.75, 6.25)`,
  h_hob: `${begin} alon.go(3.4, 1.15, 0, -0.45, 6.25)`, h_sink: `${begin} alon.go(3.95, 1.6, -1.6, -0.5, 6.25)`, h_fridge: `${begin} alon.go(1.9, 1.7, 0, -0.15, 6.25)`, h_basin: `${begin} alon.go(2.7, -2.4, -0.1, -0.35, 9.15)`,
  h_toilet: `${begin} alon.go(1.7, -2.1, 0.1, -0.6, 9.15)`, h_tub: `${begin} alon.go(3.5, -1.9, -1.4, -0.6, 9.15)`, h_bed: `${begin} alon.go(-3.2, -2.3, 0.75, -0.45, 9.15)`, h_night: `${begin} alon.go(-3.05, -3.7, 0.45, -0.5, 9.15)`,
  h_fork: `${begin} alon.go(2.95, 3.02, 0, -0.95, 6.25); alon.game.input.crouch = true; alon.run(1)`,
  h_coat: `${begin} alon.go(-0.4, 3.1, -1.9, -0.2, 6.25)`,
  livingback: `${begin} alon.go(-4.6, 0.3, -2.5, -0.1, 6.25)`,
  // What is seen from the windows.
  ...Object.fromEntries((Object.entries({ living: [-2.9, 1.4], kitchen: [3.2, 1.7], west: [-3, 1.8, Math.PI / 2] }) as [string, number[]][]).map(([k, [x, z, turn = Math.PI]]) =>
    [`window_${k}`, `${begin} alon.go(${x}, ${z}, ${turn}, 0.02, 6.25); alon.run(2); alon.game.rig.face(${turn} + 0.42, 0.02); alon.run(3); alon.draw()`])),
  sofa: `${begin} alon.game.events.emit('station:taken', { id: 'sofa' }); alon.run(1)`,
  kitchen: `${begin} alon.go(0.9, 1.6, -1.57, -0.12, 6.25)`,
  kitchenin: `${begin} alon.go(1.9, 3.5, -0.85, -0.2, 6.25)`,
  hall: `${begin} alon.go(0.05, 0.2, 0, -0.08, 6.25)`,
  pictures: `${begin} alon.go(0.3, -2.5, 1.2, 0, 6.25)`,
  bedroom: `${begin} alon.go(-1.1, -1.1, 0.85, -0.2, 9.15)`,
  bedroomback: `${begin} alon.go(-4.6, -1.2, -0.85, -0.2, 9.15)`,
  note: `${begin} alon.go(-3.3, -4, 0.35, -0.9, 9.15)`,
  bathroom: `${begin} alon.go(1.2, -1.1, -1.0, -0.2, 9.15)`,
  // The study, the stairs from their foot to their top, and what is up there besides.
  study: `${begin} alon.go(-1.1, -1.1, 0.85, -0.12, 6.25)`, studyback: `${begin} alon.go(-3.5, -3.9, -2.4, -0.1, 6.25)`, desk: `${begin} alon.go(-3.9, -1.5, 1.2, -0.5, 6.25)`,
  arch: `${begin} alon.go(0.1, -0.7, -1.0, -0.05, 6.25)`, foot: `${begin} alon.go(1.2, -0.9, -0.95, 0.1, 6.25)`, footback: `${begin} alon.go(4.7, -3.2, 2.3, -0.1, 6.25)`, climb: `${begin} alon.go(4.7, -4.4, 1.57, 0.35, 6.25)`, climbmid: `${begin} alon.go(2.6, -4.4, 1.57, 0.1, 7.7)`, climbdown: `${begin} alon.go(0.4, -4.4, -1.57, -0.5, 9.15)`,
  landing: `${begin} alon.go(0.05, -4.3, 3.14, -0.08, 9.15)`, long: `${begin} alon.go(-4.6, 0.4, -2.0, -0.1, 9.15)`, longwest: `${begin} alon.go(4.6, 3.3, 1.1, -0.12, 9.15)`, longwall: `${begin} alon.go(-1.4, 2.9, 0.4, 0, 9.15)`, lookout: `${begin} alon.game.events.emit('station:taken', { id: 'window_chair' }); alon.run(1)`,
  smalldoor: `${begin} alon.go(0, -3.6, -0.75, -0.1, 6.25)`,
  stairs: `${begin} alon.game.hills.house.smallDoor.set(1); alon.go(0.6, -4.45, -1.57, -0.45, 6.25)`,
  stairsup: `${begin} alon.game.hills.house.smallDoor.set(1); alon.go(4.8, -4.4, 1.57, 0.5, 3.55)`,
  cellar: `${begin} alon.go(4.8, -3.2, 2.4, -0.12, 3.55)`,
  cellarwest: `${begin} alon.go(4.3, -0.4, 1.75, -0.08, 3.55)`,
  cellareast: `${begin} alon.go(0.9, -0.6, -1.35, -0.12, 3.55)`,
  gate: `${begin} alon.go(2.2, -1.3, 1.57, -0.05, 3.55); alon.game.way.gate.set(1); alon.run(0.5)`,
  locked: `${begin} alon.go(1.9, -1.5, 1.4, -0.05, 3.55); alon.run(0.5)`,
  key: `${begin} alon.go(-3.4, -2.2, 0.6, -0.75, 9.15); alon.game.input.crouch = true; alon.run(1)`,
  key1: `${begin} alon.game.way.hide(1); alon.go(2.8, -2.5, 0, -0.9, 9.15); alon.game.input.crouch = true; alon.run(1)`,
  key2: `${begin} alon.game.way.hide(2); alon.go(3.2, -0.4, 3.14, -0.8, 3.55); alon.game.input.crouch = true; alon.run(1)`,
...Object.fromEntries((Object.entries({
    // Under the cellar: x, z, which way, up or down, and what has happened first.
    stairs: [-7.3, 5.2, 1.57, -0.25], stairs_up: [-11.7, 5.2, -1.57, 0.35], watch: [-12.8, 5.2, 1.35, -0.08], watch_back: [-17.6, 6.6, -0.75, -0.1], window: [-16.7, 3.2, 1.57, -0.12], desk: [-14.4, 2.75, 0, -0.45], hall: [-18.8, 5.9, 1.2, 0], hall_out: [-29, 4, 1.57, 0.03], hall_back: [-35, 4.6, -1.35, 0.02],
    out: [-34.4, 4, 1.57, 0.05, 'L.open = true; L.release(); alon.run(2);'], out_in: [-37.4, 4, 1.57, 0], stop: [-39.6, 3.6, 3.14, 0], weigh: [-24.8, 11.4, -1.05, -0.12], weigh_back: [-19.2, 7.6, 2.4, -0.1],
    // Where they lived.
    mess: see(-17.8, 9, -12, 12.4, -0.12), mess_back: see(-9, 15.6, -16, 9, -0.12), mess_risen: see(-17.8, 9, -12, 12.4, -0.12, 'H.rise(true);'), piano: see(-14.6, 10, -17.6, 13, -0.1), hatch: see(-10.6, 10.4, -8.3, 10.6, -0.05),
    kitchen: see(-7.6, 14.6, -1, 9.6, -0.12), kitchen_back: see(1.6, 8.6, -6, 14.6, -0.12), range: see(-3.6, 13.6, -3.2, 11.4, -0.35), larder: see(-4.6, 19.2, -0.4, 21.4, -0.1), larder_back: see(-1.4, 21.6, -7, 20, -0.1), laundry: see(-12, 19.2, -17, 21.6, -0.1), laundry_back: see(-17.6, 20, -9.6, 21.4, -0.1),
    lane: see(-17.8, 17.5, 0, 17.5), lane_back: see(1.8, 17.5, -10, 17.5),
    yard: see(3.4, 17.45, 16, 16, -0.1), yard_down: see(8.6, 17.4, 20, 11, 0.02), yard_far: see(25.4, 24.6, 10, 12, 0.02), yard_swings: see(15.4, 13.2, 11, 9.6, 0), yard_fort: see(16.6, 14, 20.8, 10.6, 0.05), yard_fort_top: see(20.8, 10.9, 10, 17, -0.15, 1.44), yard_sand: see(8, 13.6, 5.4, 10.4, -0.25), yard_round: see(14.6, 17.8, 17.6, 14, -0.1), yard_pipe: see(12.2, 19.6, 16, 22, -0.1), yard_house: see(9.6, 18.9, 8.6, 22, 0), yard_dome: see(19.9, 18.4, 24, 16.6, 0), yard_porches: see(16, 20.5, 22, 25.7, 0.02), yard_back: see(22.6, 21.6, 4.6, 17.4, 0.05),
    board: see(6, 9.8, 6, 7.8, 0), pitcher: see(22.6, 13.4, 25.7, 13.2, -0.1),
    ...Object.fromEntries((['diamonds', 'clubs', 'hearts', 'spades'] as const).flatMap((s) => { const x = CELLS[s].x; return [[s, see(x, 26.3, x - 0.6, 31, -0.12)], [`${s}_in`, see(x + 2, 31.4, x - 1.6, 26.6, -0.12)], [`${s}_side`, see(x - 2.3, 26.6, x + 2, 31, -0.12)]]; })),
    pane: see(CELLS.diamonds.x, 31, CELLS.diamonds.x + 1, 36, 0.02),
    bath: see(27.3, 23.7, 33, 19.6, -0.12), bath_back: see(34, 18.6, 28, 25, -0.12), mirror: see(27.9, 20.3, 26.8, 20.3, 0, 'H.steam = 1; H.mist();'), stall: see(30.4, 22.4, 31.6, 25.7, -0.1), shower: see(31.6, 20.4, 34.4, 18.2, -0.2), behind: see(27.7, 26.4, 27.7, 32, -0.05), garden: see(27.6, 34.4, 10, 35, 0), garden_kite: see(6.4, 35, 5.2, 37.5, 0.05), garden_dark: see(24, 34.6, 12, 35, 0, 'H.lit = false; alon.run(2);'), garden_in: see(15, 35.4, 11.575, 32.5, -0.05),
    held: see(6, 24, 12, 24, 0, 'for (const s of ["hearts", "spades"]) H.take(s); alon.run(1);'), ...Object.fromEntries((['diamonds', 'clubs', 'hearts', 'spades'] as const).map((s) => { const h = BELONGS[s].home, x = CELLS[s].x; return [`kept_${s}`, see(x + (h.x - x) * 0.35, h.z - 1.7 + (h.z < 31 ? 1.7 : 0), h.x, h.z, h.y < 1.2 ? -0.35 : -0.05, `H.take("${s}"); H.put("${s}");`)]; })),
  }) as [string, View][]).map(([k, [x, z, yaw, pitch, more = '', high = 0]]) => [`lab_${k}`, `${begin} alon.at('lab', ${x}, ${z}, ${yaw}, ${pitch}${high ? `, ${high + 0.05}` : ''}); const L = alon.game.lab, H = L.home; L.doors.watch.set(${/^(watch|stairs)/.test(k) ? 1 : 0}); for (const d of Object.values(H.doors)) d.set(1); alon.run(0.3); ${more} alon.run(0.1)`])),
  gatein: `${begin} alon.game.way.gate.set(1); alon.go(-2.6, -1.3, -1.57, 0, 3.55); alon.run(0.5)`,
  in_sill: inside(1.2), in_bend: inside(5), in_lead: inside(9.5), in_hall: inside(13), in_hall2: inside(24), in_hallback: inside(28, Math.PI), in_between: inside(31.8), in_between2: inside(41), in_betweenback: inside(47, Math.PI),
  in_school: inside(51), in_window: inside(60.5, 1.2, 0, 0.3), in_window2: inside(68, 0.8, 0, 0.6), in_school2: inside(66), in_end: inside(79), in_endnear: inside(80.6, 0, 0, 0.3), in_schoolback: inside(70, Math.PI), in_dark: inside(35, 0, 0, 0, 'alon.in(76, Math.PI); alon.run(4);'), in_passing: inside(74, 0, 0, 0, 'alon.game.corridor.light.passing.value.set(0.4, 1);'),
  // The room: from its door, from the back, its missing chair, with it in their hands, and sitting at the desk.
  room_door: `${begin} await alon.beyond(); alon.at('corridor', -44.2, 17.2, -1.75, -0.08); alon.run(0.3)`,
  room_in: `${begin} await alon.beyond(); alon.at('corridor', -42.6, 24, -0.75, -0.12); alon.run(0.3)`,
  room_front: `${begin} await alon.beyond(); alon.at('corridor', -40.4, 16.4, 3.6, -0.15); alon.run(0.3)`,
  room_desk: `${begin} await alon.beyond(); alon.at('corridor', -38, 19.3, -1.1, -0.35); alon.run(0.3)`,
  room_chair: `${begin} await alon.beyond(); alon.at('corridor', -44.6, 20.6, 2.75, -0.35); alon.run(0.3)`,
  room_carry: `${begin} await alon.beyond(); alon.at('corridor', -45, 19, 3.14, -0.1); alon.game.corridor.room.take.use(); alon.run(1.5)`,
  room_sit: `${begin} await alon.beyond(); alon.at('corridor', -37, 19, -1, 0); { const r = alon.game.corridor.room; r.take.use(); alon.run(0.5); r.put.use(); r.seat.use(); alon.run(1.5); }`,
  room_after: `${begin} await alon.beyond(); alon.at('corridor', -37, 19, -1, 0); { const r = alon.game.corridor.room; r.take.use(); alon.run(0.5); r.put.use(); r.seat.use(); alon.run(12); alon.at('corridor', -40.4, 16.4, 3.6, -0.15); alon.run(0.3); }`,
  // The school.
  w_near: facing('corridor', -46.55, 27, Math.PI / 2, 0.55, -0.3), w_side: facing('corridor', -46.55, 22, Math.PI / 2 - 0.7, 1.2, -0.05), w_class: facing('school', -65.2, 51.3, Math.PI / 2, 1.3, -0.1), w_room: facing('corridor', -35.25, 16.9, -Math.PI / 2, 1.2, -0.05),
  sc_foyer: `${begin} await alon.beyond(); alon.at('school', -45, 38.2, 3.14, 0); alon.run(0.4)`,
  sc_main: `${begin} await alon.beyond(); alon.at('school', -42, 43.4, 1.3, 0); alon.run(0.4)`,
  sc_south: `${begin} await alon.beyond(); alon.at('school', -54.5, 47, -1.75, 0); alon.run(0.4)`,
  sc_west: `${begin} await alon.beyond(); alon.at('school', -54.6, 46.6, 3.14, 0); alon.run(0.4)`,
  sc_yard: `${begin} await alon.beyond(); alon.at('school', -45, 47.2, 3.14, 0); alon.run(0.4)`,
  sc_door: `${begin} await alon.beyond(); alon.at('school', -45, 64.8, 0, 0); alon.run(0.4)`,
  // The stairs up, and the wood: `G` seconds in it, with whoever is there where he is put.
  ...Object.fromEntries((Object.entries({
    tunnel: ['lab', -41.5, 4, Math.PI / 2, 0.12], flight: ['lab', -46.6, 4, Math.PI / 2 + 0.25, 0.3], landing: ['forest', -49, 4.1, Math.PI, 0.45], out: ['forest', -48.99, 9.9, Math.PI, 0.02],
    elder: spot(38, 44, 13), elder_in: spot(38, 44, 5.4, 0.05), pond: spot(-50, 32, 12, -0.12), dial: spot(58, -36, 9, -0.05), fallen_tree: spot(-20, 80, 10, -0.05), swing: spot(-72, -46, 8, 0.05), stumps: spot(6, -64, 5.5, -0.25), boulders: spot(96, 16, 9.5, 0), hide: spot(142, 62, 8, 0.12),
    oaks: ['forest', -24, -12, 0.6, 0.05], birches: ['forest', -24, 74, 2.4, 0.05], pines: ['forest', -75, 60, 1, 0.05], burnt: ['forest', -48.99, 12, 0, 0.1, "const b = L.find((t) => t.burnt); alon.at('forest', b.x + Math.cos(b.yaw) * 2.4, b.z - Math.sin(b.yaw) * 2.4, 0); f.rig.face(Math.atan2(Math.cos(b.yaw), -Math.sin(b.yaw)), 0.3); alon.run(0.3);"], back: ['forest', -48.2, 16, 0.05, -0.12], aisle: ['forest', -48.99, 24, 2.4, 0.04], face: ['forest', -48.99, 20, Math.PI, 0.32, "S.at.set(-48.7, S.at.y, 23.6); S.yaw = Math.PI; S.go('stand', 9); S.play('Reposo'); alon.run(1);"], up: ['forest', -48.99, 24, 2.4, 0.9], floor: ['forest', -44, 32, 1.2, -0.7], bark: ['forest', -46.9, 21.2, -0.9, 0], down: ['forest', -48.99, 9.4, 0, -0.55],
    // The candles by the way, and the sky over the light.
    lamp: ['forest', -48.99 + 5, 9.48 + 23.5, 0.3, -0.05, "f.forest.trail.out = 1; const l = f.forest.lamps.all[0]; alon.at('forest', l.x + 1.5, l.z + 1.2, Math.atan2(1.5, 1.2)); alon.run(3);"], lamps: ['forest', -48.99 + 31, 9.48 + 29, 0, 0, "f.forest.trail.out = 2; const l = f.forest.lamps.all[1], b = f.forest.lamps.all[0]; alon.at('forest', l.x + 3, l.z + 3, Math.atan2(l.x + 3 - b.x, l.z + 3 - b.z)); alon.run(4);"],
    lamp_mark: ['forest', 0, 0, 0, 0, "f.forest.trail.out = 7; const m = f.forest.lamps.all.filter((l) => l.suit === 0), n = m[1], q = n.yaw + Math.PI / 2; f.forest.lamps.passed[0] = 2; alon.at('forest', n.x + Math.sin(q) * 5, n.z + Math.cos(q) * 5, q); alon.run(4);"], lamp_next: near(58, -36, 5, 3.9, 0.05, "f.forest.trail.out = 7; alon.run(3);"),
    dawn_far: ['forest', -20, 90, 0.4, 0.2, "f.forest.trail.out = 7; alon.run(2); const t = f.forest.trail.at, p = f.player.feet; alon.at('forest', p.x, p.z, Math.atan2(p.x - t.x, p.z - t.z)); alon.game.rig.face(Math.atan2(p.x - t.x, p.z - t.z), 0.22); alon.run(1);"], dawn_mid: ['forest', -48.99, 11, 0.4, 0.2, "f.forest.trail.out = 3; alon.run(2); const t = f.forest.trail.at, p = f.player.feet; alon.game.rig.face(Math.atan2(p.x - t.x, p.z - t.z), 0.15); alon.run(1);"],
    // What four others left there. `from`: so far off a place, on the side that is that way.
    ring: near(58, -36, 10.5, 0.5, 0.06, "f.forest.trail.out = 7; alon.run(1);"), ring_lit: near(58, -36, 11, 0.5, 0.06, "f.forest.trail.out = 7; f.forest.hidden.freed = 7; alon.run(3);"), ring_in: near(58, -36, 3.4, 3.4, -0.02, "f.forest.trail.out = 7; alon.run(1);", Math.PI), blaze: ['forest', 0, 0, 0, 0, "const m = f.forest.hidden.marks[2], q = m.mesh.position, n = m.mesh.geometry.attributes.normal; alon.at('forest', m.x + n.getX(0) * 3, m.z + n.getZ(0) * 3, Math.atan2(n.getX(0), n.getZ(0)), 0); alon.run(0.6);"], blaze_far: ['forest', 0, 0, 0, 0, "const m = f.forest.hidden.marks[2], n = m.mesh.geometry.attributes.normal; alon.at('forest', m.x + n.getX(0) * 11, m.z + n.getZ(0) * 11, Math.atan2(n.getX(0), n.getZ(0)), 0); alon.run(0.6);"],
    tower: near(142, 62, 7.5, 3.9, 0.12), tower_up: near(142, 62, 4, 3.9, 0, "f.forest.trail.out = 7; f.forest.hidden.rungs = 12; f.forest.hidden.show(); alon.game.settle(f.forest.station('wood_tower')); alon.run(1.5);"),
    mounds: near(160, -84, 10, 0.4, -0.18), mound_open: near(160, -84, 8, 0.4, -0.3, "f.forest.hidden.dug = 511; f.forest.hidden.show(); alon.run(0.5);"), sheet: near(160, -84, 8, 0.4, -0.3, "f.events.emit('picture:looked', { index: 6 });"),
    wheel: near(-40.8, 26.2, 3, 1, -0.2), dry: near(-51.6, 32, 4.6, 1, -0.45, "f.forest.hidden.turns = 3; f.forest.hidden.show(true); alon.run(0.5);"),
    house: near(84, -152, 13, 0.1, 0.06), house_open: near(84, -152, 4.6, -0.22, 0, "f.forest.hidden.ajar.is = f.forest.hidden.ajar.to = 1.55; f.forest.hidden.swing(); alon.run(0.6);"), house_side: near(84, -152, 8, 1.5, 0.02), house_back: near(84, -152, 9, 2.9, 0.02, "f.forest.hidden.ajar.is = f.forest.hidden.ajar.to = 1.55; f.forest.hidden.swing(); alon.run(0.6);"), house_in: near(84, -152, 1.5, -0.22, -0.1, "const h = f.forest.hidden; h.ajar.is = h.ajar.to = 1.55; h.swing(); alon.run(0.2); f.input.moveY = 1; alon.run(1); f.input.reset(); alon.run(0.3);"),
    hole: near(-132, -80, 12, 0.95, -0.25), hole_in: near(-132, -80, 7.9, 3.4, -0.95), hole_fall: near(-132, -80, 8.6, 3.4, -0.9, "f.input.moveY = 1; alon.run(1.75); f.input.reset();"), hole_passes: near(-132, -80, 7.7, 3.4, -1.05, "f.forest.hidden.passes = 5.6; alon.run(0.3);"), pulled: near(160, -84, 9, 0.4, 0.1, "f.forest.trail.out = 7; f.forest.hidden.dug |= 32; f.forest.hidden.show(); f.forest.hidden.pull(f.forest.hidden.rays[1]); alon.run(0.9);"), hole_across: near(-132, -80, 8.1, 3.4, -0.6, "f.forest.hidden.passes = 5.6; alon.run(0.3);"),
    trail: spot(5, 20, 17, 0), ember: spot(5, 20, 4.5, -0.15), next: ['forest', -48.99 + 1, 9.48 + 28.5, Math.atan2(-29, -3.5), 0, "alon.run(3.5);"], ash: ['forest', -48.99 - 25.5, 9.48 - 88, 0.62, 0, "f.forest.trail.out = 20;"], ash_in: ['forest', -48.99 - 33, 9.48 - 99, 0.66, -0.1, "f.forest.trail.out = 20;"],
    sits: ['forest', -48.99 - 25.5, 9.48 - 88, 0.62, 0, "f.forest.trail.out = 19; f.forest.trail.heat = 0; alon.run(0.2); S.lead.there = true; S.sit({ sees: () => false }); alon.run(3);"], sits_near: ['forest', -48.99 - 33, 9.48 - 98.5, 0.64, -0.12, "f.forest.trail.out = 20; S.lead.there = true; S.sit({ sees: () => false }); alon.run(3);"],
    ...Object.fromEntries([15, 28, 36, 44, 54].map((t) => [`rise${t}`, ['forest', -48.99 - 35.4, 9.48 - 101.8, 0.64, 0.04, `f.forest.trail.out = 20; S.lead.there = true; S.sit({ sees: () => false }); alon.run(0.1); alon.run(${t / 10} + 0.1);`]] as [string, [string, number, number, number, number, string]])),
    come: ['forest', -48.99, 20, Math.PI, 0.08, "S.at.set(-48.6, S.at.y, 31); S.up = true; S.go('come'); alon.run(1.2);"], roar: ['forest', -48.99, 20, Math.PI, 0.18, "S.at.set(-48.7, S.at.y, 27); S.yaw = Math.PI; S.go('roar', 3.2); S.play('Rugir'); alon.run(1.5);"],
    throw: ['forest', -48.99, 20, Math.PI, 0.1, "S.at.set(-48.7, S.at.y, 29); S.yaw = Math.PI; S.go('throw', 2.8); S.play('Lanzar'); alon.run(1.55);"], flying: ['forest', -48.99, 20, Math.PI, 0.05, "S.at.set(-48.7, S.at.y, 29); S.yaw = Math.PI; S.go('throw', 2.8); S.play('Lanzar'); alon.run(2.0);"], swipe: ['forest', -48.99, 20, Math.PI, 0.35, "S.at.set(-48.8, S.at.y, 22.6); S.yaw = Math.PI; S.go('swipe', 1.9); S.play('Zarpazo'); alon.run(0.6);"],
    fallen: ['forest', -48.99, 20, Math.PI, -0.15, "S.at.set(-48.7, S.at.y, 27); S.yaw = Math.PI; S.hits = 2; S.go('stand', 9); S.struck(); alon.run(5.5);"], after: ['forest', -48.99, 20, 3.85, 0.3, "S.go('gone'); S.onGone();"],
  }) as [string, [string, number, number, number, number, string?]][]).map(([k, [zone, x, z, yaw, pitch, more = '']]) => [`wood_${k}`, `${begin} await alon.game.lab.prepare(); await alon.game.lab.onward(); alon.at('lab', -38, 4, 0); alon.at('${zone}', ${x}, ${z}, ${yaw}, ${pitch}); { const f = alon.game, S = f.forest.stalker, L = f.forest.near(120); f.speech.hush(); S.reset();  ${zone === 'lab' && x < -43 ? `alon.game.player.teleport(${x}, alon.game.forest.floorAt(${x}, ${z}) + 0.05, ${z});` : ''} alon.run(0.6); ${more} } alon.run(0.05)`])),
  sc_hill: `${begin} await alon.beyond(); alon.at('school', -43.2, 60.6, 0.65, -0.05, 1.4); alon.run(0.4)`,
  sc_north: `${begin} await alon.beyond(); alon.at('school', -36, 64.6, 1.57, 0); alon.run(0.4)`,
  sc_class: `${begin} await alon.beyond(); alon.at('school', -56.9, 48.4, 2.3, -0.1); alon.run(0.4)`,
  sc_class2: `${begin} await alon.beyond(); alon.at('school', -63.8, 54.6, -0.8, -0.1); alon.run(0.4)`,
  sc_canteen: `${begin} await alon.beyond(); alon.at('school', -45, 66.9, 3.6, -0.08); alon.run(0.4)`,
  sc_canteen2: `${begin} await alon.beyond(); alon.at('school', -38.4, 74.4, 0.9, -0.2); alon.run(0.4)`,
  sc_hall: `${begin} await alon.beyond(); alon.at('school', -33.2, 55.8, -1.57, 0); alon.run(0.4)`,
  sc_hall2: `${begin} await alon.beyond(); alon.at('school', -27.5, 50.2, -2.3, 0); alon.run(0.4)`,
  sc_east: `${begin} await alon.beyond(); alon.at('school', -35.5, 48, 3.14, 0); alon.run(0.4)`,
  sc_last: `${begin} await alon.beyond(); alon.at('corridor', -45, 33.6, 3.14, 0); { const z = alon.game.corridor; z.last.left.lock = z.last.right.lock = null; z.last.left.set(1); z.last.right.set(1); } alon.run(0.5)`,
  sc_stage: `${begin} await alon.beyond(); alon.at('school', -21.6, 55.8, 1.57, 0, 0.9); alon.game.school.station('stage').use(); alon.run(1)`,
  in_spread: inside(72, 0, -0.1, 0, 'Object.assign(alon.game.contamination.levels, { chairs: 6, flowers: 6 }); alon.game.corridor.spread(alon.game.contamination.levels, null);'),
  // What a school is full of, a thing at a time.
  k_phone: hung(20.1, -1, 0.95, -0.75), k_pot: hung(30.6, 1, 1, -0.75), k_ext: hung(35.35, -1, 1.1, -0.5), k_board: hung(36.8, -1, 1.2, 0), k_drawings: hung(71, -1, 1.2, 0), k_lockers: hung(46.2, 1, 1.9, -0.25), k_fountain: hung(45.4, -1, 1.1, -0.6),
  k_hooks: hung(40.4, -1, 1.6, -0.2), k_shoes: hung(58.6, -1, 1.25, -0.6, true), k_satchel: hung(58.5, -1, 1.1, -0.75), k_bin: hung(72.6, -1, 1, -0.9), k_door: hung(68, -1, 2, -0.2), k_last: facing('corridor', -45, 37.2, Math.PI, 2, -0.1), k_frame: hung(15.3, -1, 0.95, 0),
  k_window: facing('corridor', -46.55, 17, Math.PI / 2, 1.9, -0.25), k_tube: facing('corridor', -45, 16, 0, 1.6, 0.75), k_speaker: facing('corridor', -46.55, 24.5, Math.PI / 2, 1.5, 0.6), k_clock: facing('corridor', -43.45, 35.5, -Math.PI / 2, 1.5, 0.35),
  k_desk: facing('corridor', -39.7, 20.2, 0, 0.85, -0.85), k_chair: facing('corridor', -45.25, 22.3, 2.6, 1.3, -0.65), k_teacher: facing('corridor', -37.45, 16.85, 0, 1.3, -0.5), k_register: facing('corridor', -37.45, 16.8, 0, 0.7, -0.9), k_chalk: facing('corridor', -39.05, 15.7, 0, 1.6, -0.2),
  k_shelves: facing('corridor', -42.05, 24.7, Math.PI, 1.5, -0.4), k_blind: facing('corridor', -35.25, 21.3, -Math.PI / 2, 1.6, 0), k_chairs: facing('corridor', -39.7, 20.6, 0, 1.4, -0.6),
  k_case: facing('school', -39.5, 41.4, -Math.PI / 2, 1.7, -0.15), k_main: facing('school', -50.5, 41.4, Math.PI / 2, 1.5, -0.25), k_globe: facing('school', -47.6, 40, 0, 1.6, 0.75), k_picture: facing('school', -42, 37.4, 0, 1.4, 0.05),
  k_table: facing('school', -47, 72.6, 0, 1.25, -0.7), k_place: facing('school', -47, 72.83, 0, 0.55, -1), k_counter: facing('school', -38.1, 70.9, -Math.PI / 2, 1.9, -0.45), k_shade: facing('school', -47, 72.6, 0, 1.6, 0.5), k_stack: facing('school', -61.7, 53.2, 0, 1.6, -0.35),
  k_piano: `${begin} await alon.beyond(); alon.at('school', -21.7, 53.5, -0.67, -0.35, 0.9); alon.game.director.quietUntil = 1e9; alon.run(0.3)`, k_bars: facing('school', -31.6, 48.4, 0, 2, 0), k_seats: facing('school', -28.4, 53, Math.PI / 2, 1.4, -0.55), k_house: facing('school', -46.4, 56.6, 3, 1.2, -0.4), k_goal: facing('school', -39.4, 51.6, -0.82, 3.6, -0.1), k_yard: facing('school', -45, 62.9, 0, 2.4, -0.1),
  far: `${begin} alon.go(-60, 40, -0.95, 0.03)`,
  tv: `${begin} alon.game.hills.house.television.set(true, true); alon.go(-3.3, 2.1, 0, -0.18, 6.25); alon.run(2); alon.draw(); alon.draw()`,
  second: `${begin} alon.game.hills.house.setSecondPlace(true); alon.go(1.9, 3.5, -0.85, -0.2, 6.25)`,
  grass: `${begin} alon.go(40, 90, 1.2, -0.25)`,
  shadows: `${begin} alon.go(20, 100, 0.7, -0.5); alon.game.second.join(30); alon.run(1)`,
  letterclose: `${begin} alon.go(10.93, 121.2, 0.09, -1.35, alon.game.hills.field.height(11,121)-0.75)`,
  letterui: `${begin} alon.game.events.emit('letter:read', { lines: ['Population: 1', '...'], id: 'first' }); alon.run(1)`,
  settings: `alon.game.leave(); alon.game.menu.go('settings')`,
  pause: `${begin} alon.game.pause()`,
  ...Object.fromEntries(['torch', 'binoculars', 'camera', 'radio', 'music', 'mirror', 'eraser'].flatMap((t) => [[`tool_${t}`, `${begin} alon.go(20, 100, 0.7, -0.05); alon.game.tools.take('${t}'); alon.run(1)`], [`use_${t}`, inside(53, 0, -0.05, 0, `alon.game.tools.take('${t}'); alon.run(1); alon.game.tools.use(); alon.run(${t === 'camera' ? 6 : 0.6});`)]])),
  sun: `${begin} alon.go(11, 122, 3.8, 0.2)`,
  // What is written: by torch, with the naked eye or through a lens, from where it can be read.
  ...Object.fromEntries((Object.entries(MESSAGES) as [string, MessageSpec][]).map(([id, m]) => [`msg_${id}`, `${begin} ${m.zone === 'corridor' ? 'await alon.beyond(); alon.in(14);' : ''} { const g = alon.game; g.context.visited.add('corridor:school'); alon.run(4); const m = g.messages.all.find((k) => k.id === '${id}'), y = m.spec.yaw, d = ${id === 'front' ? 5 : id === 'stairs' ? 0.75 : m.zone === 'corridor' ? Math.min(m.width * 1.1, m.from[0] === -45 ? 2.4 : 0.95) : Math.min(m.width * 1.1, 2.6)}, x = m.middle.x - Math.sin(y) * d, z = m.middle.z - Math.cos(y) * d; ${m.zone === 'corridor' ? 'g.player.teleport(x, -199.95, z); g.player.yaw = y + Math.PI; g.rig.face(y + Math.PI, 0.02)' : `alon.go(x, z, y + Math.PI, 0.02, ${id === 'front' ? 6.05 : id === 'stairs' ? 5.1 : 'm.middle.y - m.spec.y + 0.05'})`}; ${m.how === 'torch' ? "g.tools.take('torch'); alon.run(0.8); g.tools.use();" : ''} alon.run(1); ${m.how === 'lens' ? 'g.renderer.camera.layers.enable(3);' : ''} }`])),
};

const names = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const quality = process.argv.find((a) => a.startsWith('--quality='))?.slice(10) ?? 'high';
mkdirSync('.shots', { recursive: true });
const s = await open({ quality });
for (const name of names.length ? names : Object.keys(SHOTS)) {
  const started = Date.now();
  await s.page.evaluate(`(async () => { alon.game.save.openingSeen = false; ${SHOTS[name]}; alon.draw(); alon.draw(); })()`);
  if (/glass|letterui/.test(name)) await s.page.waitForTimeout(500);
  await s.page.screenshot({ path: `.shots/${name}.jpg`, type: 'jpeg', quality: 88 });
  console.log(name, `${Date.now() - started} ms`);
}
for (const p of new Set(s.problems)) console.log(p.slice(0, 1200));
await s.close();
process.exit(0);
