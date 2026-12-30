import { clamp01 } from '../../core/math.ts';
import { LEGS } from '../corridor/layout.ts';

/**
 * The plan of what is under the cellar: stairs down, a room with a window, behind the window a passage, and
 * beside it where four of them lived: a room for each suit of a pack of cards, and what all of them shared.
 * Pure data and functions, shared by the game, its shader and the offline model tools.
 *
 * It goes on from the bend behind the blue door (`LEGS`), with its origin at the sill of that door.
 */
export const LAB_Y = -400;
/** The floor of all of it, under the passage. */
export const DOWN = -2.16;

export interface Area { x0: number; x1: number; z0: number; z1: number; /** Floor and ceiling. */ y: number; top: number }
const { lead } = LEGS;
export const STAIRS = { from: -7.9, to: -11.14, steps: 12 } as const;

/** The stairs down into the hole, along its side, and the floor they lead to. */
export const FLIGHT = { from: 14, one: 0.27, steps: 28, rise: 0.18 } as const;
export const PIT = DOWN - FLIGHT.steps * FLIGHT.rise;

/** And of the tank beside the great room, under its ledge: where its stairs begin, how they go, and where they rest. */
export const TANK = { ledge: -53.6, z: 27.1, one: 0.3, rise: 0.18, flights: [7, 7, 6], rest: 1.4 } as const;
export const BASIN = PIT - 20 * TANK.rise;

/** Where they played lies deeper than the rest, and so does all that opens onto it: down from a landing, by broad steps. */
export const STEPS = { landing: { x0: 2.6, x1: 4.6, z0: 15.7, z1: 19.7 }, z0: 16.5, z1: 18.4, one: 0.3, rise: 0.18, count: 12 } as const;
export const HOLLOW = DOWN - STEPS.count * STEPS.rise;

/** The largest of all lies behind the bottom of the hole: a ledge as one comes in, broad steps down from it, and its floor. */
export const BROAD = { x0: -31, x1: -27, ledge: 34.2, one: 0.42, rise: 0.18, count: 6 } as const;
export const CORE = PIT - BROAD.count * BROAD.rise;
/** And upstairs, behind the hall, a floor to fight on: where one stands as one comes in, and the steps from there. */
export const STAND = { x0: -23.6, x1: -20.8, z: 1.4, one: 0.3, rise: 0.18, count: 8 } as const;
export const ARENA = DOWN - STAND.count * STAND.rise;

/** Whose each of the four rooms is, from the way in to the far end. */
export const SUITS = ['diamonds', 'clubs', 'hearts', 'spades'] as const;
export type Suit = (typeof SUITS)[number];
/** The middles of those rooms, and how wide, deep and high each is. */
export const CELL = { half: 2.925, z0: 25.9, z1: 32.4, h: 3 } as const;
export const CELLS: Readonly<Record<Suit, { x: number }>> = { diamonds: { x: 5.525 }, clubs: { x: 11.575 }, hearts: { x: 17.625 }, spades: { x: 23.675 } };
const cell = (s: Suit): Area => ({ x0: CELLS[s].x - CELL.half, x1: CELLS[s].x + CELL.half, z0: CELL.z0, z1: CELL.z1, y: HOLLOW, top: HOLLOW + CELL.h });

export const AREAS = {
  stairs: { x0: -12.2, x1: lead.to[0], z0: 4.55, z1: 5.85, y: DOWN, top: lead.h },
  watch: { x0: -18.2, x1: -12.4, z0: 1.4, z1: 7.4, y: DOWN, top: DOWN + 2.7 },
  hall: { x0: -36, x1: -18.4, z0: 3, z1: 6.8, y: DOWN, top: DOWN + 3.3 },
  out: { x0: -43, x1: -36.2, z0: 3.1, z1: 4.9, y: DOWN, top: DOWN + 2.5 },
  // Behind the hall, and round what has come down in it: where they were weighed and measured, a hole in the ground, what was written down.
  ward: { x0: -25.9, x1: -18.6, z0: 7, z1: 12, y: DOWN, top: DOWN + 2.9 },
  gallery: { x0: -33, x1: -21, z0: 12.2, z1: 13.8, y: DOWN, top: DOWN + 3.6 },
  pit: { x0: -33, x1: -22.4, z0: 13.8, z1: 22.3, y: PIT, top: DOWN + 3.6 },
  flight: { x0: -22.4, x1: -21, z0: 13.8, z1: 22.3, y: PIT, top: DOWN + 3.6 },
  ring: { x0: -33, x1: -25, z0: 22.5, z1: 31, y: PIT, top: PIT + 4.2 },
  archive: { x0: -33, x1: -26.5, z0: 7, z1: 12, y: DOWN, top: DOWN + 2.7 },
  // Where they lived: they ate and played together, and each had a door to shut. It has a garden, as far as one can see from the windows.
  mess: { x0: -18.4, x1: -8.4, z0: 7.7, z1: 16.2, y: DOWN, top: DOWN + 3.5 },
  kitchen: { x0: -8.2, x1: 2.4, z0: 7.7, z1: 16.2, y: DOWN, top: DOWN + 3.1 },
  lane: { x0: -18.4, x1: 2.4, z0: 16.4, z1: 18.6, y: DOWN, top: DOWN + 2.8 },
  laundry: { x0: -18.4, x1: -8.4, z0: 18.8, z1: 22.4, y: DOWN, top: DOWN + 2.8 },
  larder: { x0: -8.2, x1: 2.4, z0: 18.8, z1: 22.4, y: DOWN, top: DOWN + 2.6 },
  play: { x0: 2.6, x1: 26.6, z0: 7.7, z1: 25.7, y: HOLLOW, top: HOLLOW + 4.6 },
  diamonds: cell('diamonds'), clubs: cell('clubs'), hearts: cell('hearts'), spades: cell('spades'),
  bath: { x0: 26.8, x1: 34.8, z0: 17.7, z1: 25.7, y: HOLLOW, top: HOLLOW + 3 },
  behind: { x0: 26.8, x1: 28.6, z0: 25.9, z1: 32.4, y: HOLLOW, top: HOLLOW + 2.4 },
  garden: { x0: 2.6, x1: 28.6, z0: 32.6, z1: 37.6, y: HOLLOW, top: HOLLOW + 4 },
  // And from the bottom of the hole on, what all of it was for: they were looking for somebody.
  nave: { x0: -51, x1: -33.2, z0: 14.6, z1: 32.6, y: PIT, top: PIT + 8 },
  plant: { x0: -50.4, x1: -39.6, z0: 32.8, z1: 42.4, y: PIT, top: PIT + 4.6 },
  tank: { x0: -65.2, x1: -51.2, z0: 15, z1: 28.6, y: BASIN, top: PIT + 4.6 },
  lift: { x0: -53.6, x1: -51.2, z0: 29.3, z1: 31.7, y: PIT, top: PIT + 3 },
  stacks: { x0: -24.8, x1: -12, z0: 22.6, z1: 31, y: PIT, top: PIT + 4.2 },
  map: { x0: -11.8, x1: -2, z0: 22.6, z1: 31, y: PIT, top: PIT + 4.2 },
  hush: { x0: -11.4, x1: -3, z0: 31.2, z1: 39.6, y: PIT, top: PIT + 4.2 },
  // What it was all built round; and, beside it, the only way to where the one was kept that was not to be met.
  core: { x0: -33, x1: -11.8, z0: 31.2, z1: 47.6, y: CORE, top: PIT + 8.9 },
  lock: { x0: -37.4, x1: -33.4, z0: 32.8, z1: 47.6, y: PIT, top: PIT + 3.4 },
  field: { x0: -36, x1: -19.4, z0: -19.2, z1: 2.8, y: ARENA, top: DOWN + 4.6 },
  test: { x0: -37.4, x1: -27.2, z0: 47.8, z1: 56, y: PIT, top: PIT + 3.6 },
  fifth: { x0: -27, x1: -20.8, z0: 48, z1: 55.8, y: PIT, top: PIT + 3 },
  // Behind the cell that was got ready for a fifth, and larger than all that was made for the other four.
  cloak: { x0: -26.8, x1: -20.8, z0: 56, z1: 62, y: PIT, top: PIT + 3 },
  trial: { x0: -34, x1: -14, z0: 62.2, z1: 78.2, y: PIT, top: PIT + 7 },
  booth: { x0: -20.6, x1: -14, z0: 56, z1: 62, y: PIT, top: PIT + 2.8 },
  drop: { x0: -13.8, x1: -6, z0: 62.2, z1: 70.2, y: PIT, top: PIT + 8 },
  work: { x0: -13.8, x1: -4, z0: 70.4, z1: 78.2, y: PIT, top: PIT + 3.3 },
  long: { x0: -66, x1: -34.2, z0: 66.6, z1: 69, y: PIT, top: PIT + 2.8 },
  still: { x0: -84.2, x1: -66.2, z0: 59, z1: 77, y: PIT, top: PIT + 5.4 },
  nest: { x0: -27, x1: -21, z0: 78.4, z1: 84.4, y: PIT, top: PIT + 2.6 },
  // At the foot of the stairs, behind the wall: where they were taught. It lies under what they were weighed and written down in, and whoever asks for it says how high they are.
  class: { x0: -32.6, x1: -23.2, z0: 4.6, z1: 13.6, y: PIT, top: PIT + 4.2 },
} as const satisfies Record<string, Area>;
export type AreaId = keyof typeof AREAS;
export const AREA_IDS = Object.keys(AREAS) as AreaId[];

/** Ways through the walls: where, which wall, half as wide, how high. */
export interface Way { x: number; z: number; across: 'x' | 'z'; half: number; h: number; /** Its sill, where that is not `DOWN`. */ y?: number }
export const WAYS = {
  watch: { x: -12.3, z: 5.2, across: 'x', half: 0.5, h: 2.1 },
  hall: { x: -18.3, z: 5.9, across: 'x', half: 0.6, h: 2.2 },
  out: { x: -36.1, z: 4, across: 'x', half: 0.8, h: 2.25 },
  ward: { x: -21.5, z: 6.9, across: 'z', half: 0.6, h: 2.2 },
  gallery: { x: -24.6, z: 12.1, across: 'z', half: 0.6, h: 2.2 },
  archive: { x: -31.6, z: 12.1, across: 'z', half: 0.6, h: 2.2 },
  home: { x: -18.5, z: 9.4, across: 'x', half: 0.6, h: 2.2 },
  mess: { x: -16.6, z: 16.3, across: 'z', half: 0.6, h: 2.2 },
  pass: { x: -8.3, z: 14.4, across: 'x', half: 0.6, h: 2.2 },
  galley: { x: -0.6, z: 16.3, across: 'z', half: 0.6, h: 2.2 },
  laundry: { x: -12, z: 18.7, across: 'z', half: 0.5, h: 2.1 },
  larder: { x: -4.6, z: 18.7, across: 'z', half: 0.5, h: 2.1 },
  play: { x: 2.5, z: 17.45, across: 'x', half: 0.6, h: 2.2 },
  diamonds: { x: CELLS.diamonds.x, z: 25.8, across: 'z', half: 0.5, h: 2.1, y: HOLLOW },
  clubs: { x: CELLS.clubs.x, z: 25.8, across: 'z', half: 0.5, h: 2.1, y: HOLLOW },
  hearts: { x: CELLS.hearts.x, z: 25.8, across: 'z', half: 0.5, h: 2.1, y: HOLLOW },
  spades: { x: CELLS.spades.x, z: 25.8, across: 'z', half: 0.5, h: 2.1, y: HOLLOW },
  bath: { x: 26.7, z: 23.7, across: 'x', half: 0.5, h: 2.1, y: HOLLOW },
  behind: { x: 27.7, z: 25.8, across: 'z', half: 0.5, h: 2.1, y: HOLLOW },
  garden: { x: 27.7, z: 32.5, across: 'z', half: 0.5, h: 2.1, y: HOLLOW },
  back: { x: -30, z: 6.9, across: 'z', half: 0.6, h: 2.2 },
  ring: { x: -29, z: 22.4, across: 'z', half: 0.8, h: 2.25, y: PIT },
  nave: { x: -33.1, z: 17.6, across: 'x', half: 0.8, h: 2.25, y: PIT },
  plant: { x: -45, z: 32.7, across: 'z', half: 0.8, h: 2.25, y: PIT },
  tank: { x: -51.1, z: 21, across: 'x', half: 0.8, h: 2.25, y: PIT },
  stacks: { x: -24.9, z: 27, across: 'x', half: 0.8, h: 2.25, y: PIT },
  map: { x: -11.9, z: 28.6, across: 'x', half: 0.8, h: 2.25, y: PIT },
  hush: { x: -7.2, z: 31.1, across: 'z', half: 0.8, h: 2.25, y: PIT },
  field: { x: -22.2, z: 2.9, across: 'z', half: 0.8, h: 2.25 },
  core: { x: -29, z: 31.1, across: 'z', half: 2.6, h: 3.2, y: PIT },
  lock: { x: -35.4, z: 32.7, across: 'z', half: 0.8, h: 2.25, y: PIT },
  test: { x: -35.4, z: 47.7, across: 'z', half: 0.8, h: 2.25, y: PIT },
  // This one is glass, and what opens in it is only a part of it. And this one is never opened.
  fifth: { x: -27.1, z: 51.9, across: 'x', half: 1.55, h: 2.7, y: PIT },
  lift: { x: -51.1, z: 30.5, across: 'x', half: 0.8, h: 2.25, y: PIT },
  cloak: { x: -22.3, z: 55.9, across: 'z', half: 0.5, h: 2.1, y: PIT },
  trial: { x: -24.6, z: 62.1, across: 'z', half: 0.8, h: 2.25, y: PIT },
  booth: { x: -15, z: 62.1, across: 'z', half: 0.5, h: 2.1, y: PIT },
  drop: { x: -13.9, z: 66.2, across: 'x', half: 0.8, h: 2.25, y: PIT },
  work: { x: -13.9, z: 74.4, across: 'x', half: 0.8, h: 2.25, y: PIT },
  long: { x: -34.1, z: 67.8, across: 'x', half: 0.8, h: 2.25, y: PIT },
  still: { x: -66.1, z: 67.8, across: 'x', half: 1.2, h: 2.8, y: PIT },
  nest: { x: -24, z: 78.3, across: 'z', half: 0.5, h: 2.1, y: PIT },
  class: { x: -27.9, z: 13.7, across: 'z', half: 0.8, h: 2.25, y: PIT },
} as const satisfies Record<string, Way>;
/**
 * How the doors of where they lived are hung: at which end of their way (1 is towards +x or +z), and how far they
 * go towards the - and the + side of the wall. Where there is wall to lie against they go all the way back to it,
 * so that nobody comes in behind a door; elsewhere they stop square.
 */
export const HUNG = {
  home: { end: 1, to: [1.5, 2.86] }, pass: { end: 1, to: [2.86, 2.86] }, galley: { end: -1, to: [2.86, 2.86] }, play: { end: 1, to: [1.5, 2.86] }, laundry: { end: 1, to: [2.86, 2.86] }, larder: { end: 1, to: [2.86, 2.86] },
  diamonds: { end: -1, to: [1.5, 2.86] }, clubs: { end: -1, to: [1.5, 2.86] }, hearts: { end: -1, to: [1.5, 2.86] }, spades: { end: -1, to: [1.5, 2.86] },
  bath: { end: 1, to: [2.86, 2.86] }, behind: { end: 1, to: [2.86, 1.5] }, garden: { end: -1, to: [1.5, 2.86] },
} as const satisfies Partial<Record<keyof typeof WAYS, { end: 1 | -1; to: readonly [number, number] }>>;
/** The ceiling of the hall has come down half way along, and whoever wants to go on has to go round. */
export const FALL = { x: -27.2, half: 0.95 } as const;
/** On the way out, past the last doors and before the stairs, from wall to wall: whoever steps here is not alone. */
export const LAST = { x0: -40.8, x1: -38.6, z0: 2.9, z1: 5.1 } as const;
/** What stands at the bottom of it all, and is broken: its middle, how high that is over the floor, and how wide it is. And what stood in front of it, for somebody to stand on. */
export const PORTAL = { x: -22.4, z: 42.6, y: 3.3, r: 2.75, gap: [0.663, 1.292] } as const;
export const PLINTH = { x: -22.4, z: 39.6, h: 0.42 } as const;
/** Four more stood round it, each of them looking at that one; and which way each went: from where on the floor, and to where. */
export const PODS: Readonly<Record<Suit, { x: number; z: number; from: readonly [number, number]; to: readonly [number, number] }>> = {
  diamonds: { x: -17.4, z: 43.8, from: [-16.6, 43.2], to: [-14.2, 46.9] }, clubs: { x: -27.4, z: 43.8, from: [-26.4, 44], to: [-26.4, 46.4] },
  hearts: { x: -17.4, z: 38.2, from: [-18, 39.6], to: [-11.9, 41] }, spades: { x: -27.4, z: 40, from: [-28.3, 40.6], to: [-32.9, 41.4] },
};
/** Over all of it, what beats. */
export const HEART = { x: -25.4, z: 36.6, y: PIT + 5.6 } as const;
/** Three gates one after another, the last of them no longer shut by anything; where one is weighed before the first, and where it says how many there are between that and the next. */
export const GATES = { x: -35.4, z: [36.4, 41.4, 45.4], half: 0.8, h: 2.25, plate: 34.7, button: { x: -34.1, z: 35.5 }, dial: { x: -34.22, y: 1.75 } } as const;
/** Where they learned: four desks and somebody in front of them. `z` is where the pictures are thrown. */
export const STUDY = { desks: [[-29, 8], [-26.8, 8], [-29, 9.7], [-26.8, 9.7]], teacher: { x: -25, z: 5.9 }, screen: { x: -27.9, y: 2, z: 4.63 }, projector: { x: -27.9, z: 11.3 } } as const;
export const CLASS_TUBES: readonly { x: number; z: number; y: number; power: number }[] = [-30.3, -25.5].flatMap((x) => [7.2, 11].map((z) => ({ x, z, y: PIT + 3.4, power: 7 })));
/** Where they fought: what is thrown at one, and from how high; where that is begun; those that stand about there, one of them not at first. */
export const CANNONS: readonly { x: number; z: number; y: number }[] = [-32.4, -27.7, -23].map((x) => ({ x, z: -19.2, y: 1.6 }));
export const START = { x: -27.7, z: -3 } as const;
export const TARGETS: readonly { x: number; z: number; yaw: number }[] = ([[-34.2, -9.2, 0.6], [-31.4, -13.4, 0.2], [-29.4, -16.6, -0.3], [-25.6, -13.8, 0.15], [-22.4, -16.8, -0.4], [-21.2, -10.2, -0.7], [-33.6, -17.2, 0.5]] as const).map(([x, z, yaw]) => ({ x, z, yaw }));
export const OWN_TARGET = { x: -27.7, z: -9.6 } as const;
export const SCORE = { x: -36, z: -5.4, y: 2.75 } as const;
/** What there is to see by there. Heights over the floor of each. */
export const RIFT_LAMPS: readonly { x: number; z: number; y: number; yaw: number; power: number }[] = [
  { x: -33, z: 33, y: PIT + 2.4, yaw: Math.PI / 2, power: 6 }, { x: -24.6, z: 31.2, y: CORE + 3.3, yaw: 0, power: 7 }, { x: -14.2, z: 31.2, y: CORE + 3.3, yaw: 0, power: 7 }, { x: -11.8, z: 38.6, y: CORE + 3, yaw: -Math.PI / 2, power: 7 }, { x: -33, z: 41.2, y: CORE + 3, yaw: Math.PI / 2, power: 7 }, { x: -15.4, z: 47.6, y: CORE + 3, yaw: Math.PI, power: 7 }, { x: -29.4, z: 47.6, y: CORE + 3, yaw: Math.PI, power: 7 },
  { x: -37.4, z: 34.2, y: PIT + 2.5, yaw: Math.PI / 2, power: 4 }, { x: -37.4, z: 38.9, y: PIT + 2.5, yaw: Math.PI / 2, power: 3.6 }, { x: -33.4, z: 43.4, y: PIT + 2.5, yaw: -Math.PI / 2, power: 3.6 }, { x: -37.4, z: 46.6, y: PIT + 2.5, yaw: Math.PI / 2, power: 2.4 },
  { x: -24, z: 2.8, y: DOWN + 2, yaw: Math.PI, power: 3.4 },
];
export const FIELD_TUBES: readonly { x: number; z: number; y: number; power: number }[] = [-32, -23.4].flatMap((x) => [-2.6, -8.6, -14.6].map((z) => ({ x, z, y: DOWN + 3.9, power: 15 })));
export const FIELD_FLOODS: readonly { x: number; z: number; y: number }[] = [-33.4, -30.2, -25.2, -21.6].map((x) => ({ x, z: 0.9, y: DOWN + 3.7 }));
/** What the first room looks along it through. */
export const WINDOW = { x: -18.3, z: 4.35, half: 0.75, y0: 0.95, y1: 2.05 } as const;

/** What each of the four has to look out of, and how high that is over its floor. What is out there is five metres deep. */
export const PANE = { z: 32.5, half: 1.2, y0: 0.95, y1: 2.05 } as const;
export const PANES = { pane_diamonds: pane('diamonds'), pane_clubs: pane('clubs'), pane_hearts: pane('hearts'), pane_spades: pane('spades') } as const;
function pane(s: Suit): Way { return { x: CELLS[s].x, z: PANE.z, across: 'z', half: PANE.half, h: PANE.y1, y: HOLLOW }; }
/** What was handed in to them came through here, from the kitchen: a hole in the wall, with a shutter. */
export const HATCH = { x: -8.3, z: 10.6, across: 'x', half: 0.75, h: 1.84, y0: 1 } as const;

/** Something of each of them, in the shape of its own sign: where it has been left lying, and where it belongs. Heights over the floor. */
export interface Spot { x: number; y: number; z: number; yaw: number; /** Head down, or near enough. */ roll?: number }
export const BELONGS: Readonly<Record<Suit, { left: Spot; home: Spot }>> = {
  diamonds: { left: { x: 5.2, y: 1.72, z: 37.53, yaw: Math.PI }, home: { x: CELLS.diamonds.x + CELL.half, y: 1.5, z: 29.9, yaw: -Math.PI / 2 } },
  clubs: { left: { x: 34.25, y: 0.09, z: 18.3, yaw: 0.6 }, home: { x: CELLS.clubs.x + 0.75, y: 0.985, z: CELL.z1 - 0.1, yaw: 0 } },
  hearts: { left: { x: -11.48, y: 0.47, z: 11.62, yaw: -Math.PI / 2 }, home: { x: CELLS.hearts.x - 2.45, y: 0.55, z: CELL.z1 - 0.44, yaw: Math.PI } },
  spades: { left: { x: 6.1, y: 0.33, z: 11.2, yaw: 0.35, roll: 2.9 }, home: { x: CELLS.spades.x + CELL.half, y: 1.45, z: 29.9, yaw: -Math.PI / 2 } },
};
/** The board they played on: three by three, and how far one square is from the next. */
export const NOUGHTS = { x: 6, y: 1.5, z: 7.8, step: 0.34 } as const;
/** What throws balls, and how high they come out of it. */
export const PITCHER = { x: 25.7, y: 1.12, z: 13.2 } as const;
/** What there is to play on. The seats that hang: the first of them, from one to the next, how many, and what goes by itself. */
export const SWINGS = { x: 11.4, z: 10, y: 2.45, step: 1.05, count: 4, alone: 2 } as const;
/** Two ways down faster than on foot: from where, to where (x, height, z), and which way one looks. */
export const SLIDES = {
  landing: { from: [4.75, HOLLOW + STEPS.count * STEPS.rise, 19.05], to: [8.75, HOLLOW + 0.3, 19.05] },
  fort: { from: [21.85, HOLLOW + 1.44, 10.9], to: [24.35, HOLLOW + 0.3, 10.9] },
} as const;
/** Whoever sat behind this looked at whoever stood in front of it. */
export const GLASS: Way = { x: -18.2, z: 62.1, across: 'z', half: 1.7, h: 2.35, y: PIT };
/** The front of a house, that stands by itself in a great room; and its door. */
export const FRONT = { x: -24, z: 75, half: 5.4, h: 5.9, door: 0.5, high: 2.05 } as const;
/** Where somebody was sat down in front of the glass; those who sat behind it. */
export const STOOD = { x: -18.2, z: 65.7 } as const;
export const WATCHERS: readonly { x: number; z: number }[] = [-19.6, -18.9, -18.2, -17.5, -16.8].map((x) => ({ x, z: 60.5 }));
/** What a ball is let go from, how high, how high the room is over it, and where it lands. The lever is on this side of it. */
export const TOWER = { x: -9, z: 66.2, y: 2.75, top: 7.3, tray: 0.62, lever: { x: -12.3, z: 65.3, y: 1.02 } } as const;
/** The passage: the same again every so many metres, from here to there; and where its end is when it is where it was built. */
export const LONG = { every: 4, from: -36, end: -61.6 } as const;
/** One seat that hangs, and what is up on the wall there. */
export const LONE = { x: -76.4, z: 68, y: 2.45 } as const;
/** What there is to see by behind that cell. Heights over the floor; `on` as for the others. */
export const OWN_LAMPS: readonly { x: number; z: number; y: number; yaw: number; power: number; on: 'wall' | 'cord' | 'cage' }[] = [
  { x: -26.8, z: 59, y: 2.5, yaw: Math.PI / 2, power: 4.6, on: 'wall' }, { x: -20.8, z: 61.2, y: 2.2, yaw: -Math.PI / 2, power: 4.2, on: 'wall' }, { x: -14, z: 64.1, y: 2.4, yaw: -Math.PI / 2, power: 6, on: 'wall' }, { x: -14, z: 76.6, y: 2.4, yaw: -Math.PI / 2, power: 6, on: 'wall' }, { x: -34, z: 65.4, y: 2.4, yaw: Math.PI / 2, power: 6, on: 'wall' }, { x: -34, z: 73.6, y: 2.4, yaw: Math.PI / 2, power: 6, on: 'wall' }, { x: -27.6, z: 62.2, y: 2.4, yaw: 0, power: 5, on: 'wall' },
  { x: -17.4, z: 58.6, y: 2, yaw: 0, power: 5.5, on: 'cord' }, { x: -10, z: 74.2, y: 2.15, yaw: 0, power: 13, on: 'cord' }, { x: -4, z: 73.6, y: 2.2, yaw: -Math.PI / 2, power: 5, on: 'wall' }, { x: -24.2, z: 81.6, y: 1.9, yaw: 0, power: 5, on: 'cord' },
  { x: -13.8, z: 68.6, y: 2.3, yaw: Math.PI / 2, power: 5, on: 'wall' }, { x: -6, z: 63.6, y: 2.3, yaw: -Math.PI / 2, power: 5, on: 'wall' }, { x: -6, z: 68.8, y: 5.4, yaw: -Math.PI / 2, power: 5, on: 'wall' },
];
/** Its tubes: over the glass-watched floor, along the passage, and at the end of that. */
export const OWN_TUBES: readonly { x: number; z: number; y: number; power: number }[] = [
  ...[-29.4, -18.6].flatMap((x) => [66, 71.4].map((z) => ({ x, z, y: 5.2, power: 9 }))), ...Array.from({ length: 7 }, (_, i) => ({ x: LONG.from - 2 - LONG.every * i, z: 67.8, y: 2.8, power: 3.4 })),
  ...[-70.6, -79.8].flatMap((x) => [63, 73].map((z) => ({ x, z, y: 5.4, power: 26 }))), { x: -9.9, z: 66.2, y: 7.9, power: 9 },
];
/** What was hung up there to be a day. */
export const FLOODS: readonly { x: number; z: number; y: number }[] = [-29.2, -26, -22, -18.8].map((x) => ({ x, z: 68.4, y: 6 }));
export type SlideId = keyof typeof SLIDES;
/** What one climbs up on: its middle, half its deck, how high that is, and its steps, that come from -x. */
export const FORT = { x: 20.8, z: 10.9, half: 0.95, y: 1.44, one: 0.28, rise: 0.18, count: 8 } as const;
export const SANDBOX = { x: 6, z: 11.1, half: 1.6 } as const;
export const SEESAW = { x: 12.6, z: 14.4, y: 0.52, reach: 1.45 } as const;
export const ROUND = { x: 17.2, z: 15, r: 1.35 } as const;
export const DOME = { x: 23.8, z: 17, r: 1.6 } as const;
/** A pipe to creep through: its middle, how long, and how wide inside. */
export const PIPE = { x: 15.6, z: 21.6, long: 3.4, r: 0.62 } as const;
/** A house for whoever is not tall yet: one can go in. Its door looks at -z. */
export const COTTAGE = { x: 8.8, z: 22, half: 1.15 } as const;
export const HORSES: readonly { x: number; z: number; yaw: number; kind: 'snail' | 'fish' | 'rocker' }[] = [{ x: 8.7, z: 10.2, yaw: 0.5, kind: 'snail' }, { x: 9.1, z: 12.3, yaw: 2.4, kind: 'fish' }, { x: 3.9, z: 22.5, yaw: 0.5, kind: 'rocker' }];
/** To sit on, and watch the others. `yaw`: the way one faces from there. */
export const BENCHES: readonly { x: number; z: number; yaw: number }[] = ([[14.6, 19.3, Math.PI], [9.5, 8.35, 0], [15.6, 12.3, Math.PI], [20.65, 25.38, Math.PI], [23.28, 19.94, -0.8], [3.3, 14.6, Math.PI / 2]] as const).map(([x, z, yaw]) => ({ x, z, yaw }));
/** The mirror; what puts the sun out; the sun. */
export const BASIN_AT = { x: 26.8, z: 20.3, y: 1.5 } as const;
export const SUN_SWITCH = { x: 28.6, z: 31.2, y: 1.35 } as const;
export const SHAM_SUN = { x: 16.4, y: 3, z: 37.35 } as const;
/** And over where they played: what lets the day in. */
export const SKY_LIGHTS: readonly { x: number; z: number }[] = [6.6, 14.6, 22.6].flatMap((x) => [12, 21.4].map((z) => ({ x, z })));
/** Where one is alone, and which of those is shut from within. */
export const STALLS = { x: 30.2, z: 25.7, wide: 1.1, count: 4, shut: 2 } as const;
/** The table they ate at, and its five places: where each sits, and which way they face. The last is the one nobody has sat in. */
export const TABLE = { x: -13.4, z: 11.6, w: 2.3, d: 1 } as const;
export const PLACES: readonly { x: number; z: number; yaw: number }[] = ([[-0.6, -0.65, 0], [0.6, -0.65, 0], [-0.6, 0.65, Math.PI], [0.6, 0.65, Math.PI], [1.75, 0, -Math.PI / 2]] as const).map(([x, z, yaw]) => ({ x: TABLE.x + x, z: TABLE.z + z, yaw }));
/** Two more tables, that were never needed. */
export const SPARE: readonly number[] = [8.75, 14.55];
/** Where it was cooked: what it was cooked on, and the four rings of it that still have gas. */
export const RANGE = { x: -3.2, z: 11.4, w: 2.4, d: 1.1 } as const;
/** What there is to see by, there. Heights over the floor. */
export const HOME_LAMPS: readonly { x: number; z: number; y: number; on: 'cord' | 'wall' | 'post'; yaw?: number; power: number }[] = [
  ...[TABLE.z, ...SPARE].map((z, i) => ({ x: TABLE.x, z, y: i ? 2.2 : 1.95, on: 'cord' as const, power: i ? 7 : 11 })), { x: -8.4, z: 12.6, y: 2.2, on: 'wall', yaw: -Math.PI / 2, power: 3.4 },
  ...SUITS.flatMap((s) => [{ x: CELLS[s].x, z: 28.7, y: 2.15, on: 'cord' as const, power: 9 }, { x: CELLS[s].x - CELL.half, z: 30.9, y: 1.7, on: 'wall' as const, yaw: Math.PI / 2, power: 2.4 }]),
  ...([[10.7, 20.3], [18.6, 19.9], [23.4, 13.9], [6.5, 14.7], [13.6, 23.7], [25.4, 21.7]] as const).map(([x, z]) => ({ x, z, y: 2.35, on: 'post' as const, power: 5 })),
  { x: 28.6, z: 29, y: 1.95, on: 'wall', yaw: -Math.PI / 2, power: 2.6 },
];
export const HOME_TUBES: readonly { x: number; z: number; y: number; power: number }[] = [
  ...[-15.6, -8, -0.4].map((x) => ({ x, z: 17.5, y: 2.8, power: 4 })), ...[-6.2, -0.4].flatMap((x) => [9.6, 14].map((z) => ({ x, z, y: 3.1, power: 7 }))),
  { x: -16, z: 20.6, y: 2.8, power: 5 }, { x: -10.8, z: 20.6, y: 2.8, power: 5 }, { x: -5.6, z: 20.6, y: 2.6, power: 4 }, { x: -0.2, z: 20.6, y: 2.6, power: 2.6 },
  ...[29.2, 33].flatMap((x) => [19.6, 23.4].map((z) => ({ x, z, y: 3, power: 6 }))),
];

/** Tubes under the ceiling of the hall, their height above its floor; the first has gone out. */
export const TUBES: readonly { x: number; z: number; y: number }[] = [-20.9, -25.1, -29.3, -33.5].map((x) => ({ x, z: 4.8, y: 3.3 }));
/** The lamps of the stairs, on their walls, and of the room with the window. */
export const LAMPS: readonly { x: number; z: number; y: number }[] = [{ x: -9.2, z: 4.65, y: 0.95 }, { x: -10.7, z: 5.75, y: 0.1 }, { x: -14.3, z: 4.2, y: DOWN + 1.86 }, { x: -16.7, z: 4, y: DOWN + 1.86 }];

/** Those of what is behind: lamps with a shade, or on a wall, and tubes. Heights from the origin. */
export const DEEP_LAMPS: readonly { x: number; z: number; y: number; on: 'cord' | 'wall' }[] = [
  { x: -23.6, z: 9.2, y: DOWN + 1.95, on: 'cord' }, { x: -28.2, z: 9.6, y: DOWN + 1.86, on: 'cord' }, { x: -21, z: 16.5, y: DOWN + 0.4, on: 'wall' }, { x: -21, z: 21.2, y: PIT + 2.1, on: 'wall' }, { x: -33, z: 25, y: PIT + 2.2, on: 'wall' },
  // On each side of the door of where they were taught.
  { x: -29.5, z: 13.8, y: PIT + 2.3, on: 'wall' }, { x: -26.3, z: 13.8, y: PIT + 2.3, on: 'wall' },
];
export const DEEP_TUBES: readonly { x: number; z: number }[] = [{ x: -30, z: 15.6 }, { x: -25.4, z: 19.6 }];

/** What stands in those: the needle over the middle of the great room, the engine, the table with the hills on it, the chair, the cards. */
export const FINDER = { x: -42, z: 23.6, y: PIT + 3.3, long: 2.7 } as const;
export const ENGINE = { x: -45, z: 38.2 } as const;
export const RELIEF = { x: -6.7, z: 26.2, w: 4.8, d: 3.2, y: 0.86 } as const;
export const SEAT = { x: -7.2, z: 35.6 } as const;
export const DEAL = { x: -31.6, z: 51.9, step: 0.3, y: 0.98 } as const;
/** The five switches on the board: four, and one with nothing on it. And where the wheel is that has to be turned first. */
export const BOARD = { x: -39.6, z: 38.2, y: 1.42, step: 0.34 } as const;
export const FUEL = { x: -50.4, z: 37.4, y: 1.15 } as const;
/** The three wheels of the tank, each only to be reached once the one before has been turned; how high the water stands with none, one, two and three of them; and where it can be gone into no further. */
const rests = TANK.flights.slice(0, 2).map((_, i) => { const n = 7 * (i + 1); return { x: TANK.ledge - n * TANK.one - i * TANK.rest - TANK.rest / 2, y: PIT - n * TANK.rise }; });
export const WHEELS: readonly { x: number; z: number; y: number; yaw: number }[] = [{ x: -52.4, z: 15, y: PIT + 1.15, yaw: 0 }, ...rests.map((r) => ({ x: r.x, z: 28.6, y: r.y + 1.15, yaw: Math.PI }))];
export const LEVELS: readonly number[] = [PIT - 0.1, rests[0]!.y - 0.1, rests[1]!.y - 0.1, BASIN - 0.2];
export const SHORES: readonly number[] = [TANK.ledge - 0.12, rests[0]!.x - TANK.rest / 2 - 0.12, rests[1]!.x - TANK.rest / 2 - 0.12];
/** The switch at the bottom of it. */
export const SLUICE = { x: -65.2, z: 17.2, y: BASIN + 1.3 } as const;
/** Lamps that were never put out, and tubes that need the engine. Heights from the origin, like the rest. */
export const FAR_LAMPS: readonly { x: number; z: number; y: number; yaw: number }[] = [
  { x: -33.2, z: 20.2, y: PIT + 2.3, yaw: -Math.PI / 2 }, { x: -43, z: 32.6, y: PIT + 2.5, yaw: Math.PI }, { x: -47, z: 32.6, y: PIT + 2.5, yaw: Math.PI }, { x: -41.6, z: 32.8, y: PIT + 2.2, yaw: 0 }, { x: -39.6, z: 36.4, y: PIT + 2.3, yaw: -Math.PI / 2 }, { x: -50.4, z: 39, y: PIT + 2.2, yaw: Math.PI / 2 },
  { x: -51.2, z: 23.6, y: PIT + 2.2, yaw: -Math.PI / 2 }, { x: -58, z: 28.6, y: PIT + 1.4, yaw: Math.PI }, { x: -65.2, z: 18.3, y: BASIN + 2.2, yaw: Math.PI / 2 }, { x: -18, z: 31, y: PIT + 3.4, yaw: Math.PI }, { x: -2, z: 24.4, y: PIT + 2.2, yaw: -Math.PI / 2 },
];
export const FAR_TUBES: readonly { x: number; z: number; y: number; power: number }[] = [
  ...[-46.6, -37.4].flatMap((x) => [18.4, 23.6, 28.8].map((z) => ({ x, z, y: PIT + 5.6, power: 13 }))), { x: -47.6, z: 35, y: PIT + 3.9, power: 8 }, { x: -42.4, z: 40.4, y: PIT + 3.9, power: 8 },
  { x: -56.6, z: 21.4, y: PIT + 3.6, power: 13 }, { x: -62, z: 21.4, y: PIT + 3.6, power: 13 }, { x: -21.6, z: 27, y: PIT + 3.7, power: 7 }, { x: -15.4, z: 27, y: PIT + 3.7, power: 7 }, { x: -18.6, z: 23.7, y: PIT + 3.7, power: 4 }, { x: -6.7, z: 26.2, y: PIT + 3.5, power: 9 }, { x: -31.6, z: 51.9, y: PIT + 3.2, power: 6 },
];
/** Small needles on the walls, which way each of them faces. They look for the same as the great one. The first few are upstairs. */
export const SEEKERS: readonly { x: number; z: number; y: number; yaw: number }[] = [
  { x: -18.2, z: 6.95, y: DOWN + 1.62, yaw: Math.PI / 2 }, { x: -19.9, z: 6.8, y: DOWN + 1.62, yaw: Math.PI }, { x: -36, z: 5.5, y: DOWN + 1.62, yaw: Math.PI / 2 }, { x: -29, z: 12.2, y: DOWN + 1.62, yaw: 0 },
  { x: -33.2, z: 24.4, y: PIT + 1.62, yaw: -Math.PI / 2 }, { x: -48.2, z: 32.6, y: PIT + 1.62, yaw: Math.PI }, { x: -51, z: 18.4, y: PIT + 1.62, yaw: Math.PI / 2 }, { x: -51.2, z: 25.4, y: PIT + 1.62, yaw: -Math.PI / 2 }, { x: -24.8, z: 25.2, y: PIT + 1.62, yaw: Math.PI / 2 }, { x: -11.8, z: 26.4, y: PIT + 1.62, yaw: Math.PI / 2 }, { x: -7.2, z: 22.6, y: PIT + 1.72, yaw: 0 }, { x: -37.4, z: 50.2, y: PIT + 1.62, yaw: Math.PI / 2 },
];
/** How many of those are upstairs. */
export const ABOVE = 4;

/** Height of the floor along the stairs. */
export const stairAt = (x: number): number => DOWN * clamp01((STAIRS.from - x) / (STAIRS.from - STAIRS.to));

const inside = (a: Area, x: number, z: number, more: number): boolean => x >= a.x0 - more && x <= a.x1 + more && z >= a.z0 - more && z <= a.z1 + more;
/** Whether somebody as high as that, there, is in the one room that lies under others. */
const below = (x: number, z: number, y: number, more = 0): boolean => y < AREAS.class.top + 0.3 && inside(AREAS.class, x, z, more);
/** Which room that is. `y`, from the origin, is only asked for where there may be one under another: without it, it is the upper one. */
export const areaAt = (x: number, z: number, more = 0, y = Infinity): AreaId | null => { if (below(x, z, y, more)) return 'class'; for (const id of AREA_IDS) if (id !== 'class' && inside(AREAS[id], x, z, more)) return id; return null; };
const inWay = (w: Way, x: number, z: number): boolean => { const u = w.across === 'z' ? x - w.x : z - w.z, v = w.across === 'z' ? z - w.z : x - w.x; return Math.abs(u) < w.half && Math.abs(v) < 0.2; };
/** Which room a point is in is asked hundreds of times over: the plan, drawn once on squares of 10 cm. 0 is wall. */
const PLAN = { x0: -86, z0: -20, w: 1220, h: 1050, at: null as Uint8Array | null };
const drawn = (): Uint8Array => {
  const { x0, z0, w, h } = PLAN, out = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + (i + 0.5) / 10, z = z0 + (j + 0.5) / 10; if (seeThrough(x, z)) out[j * w + i] = 1; }
  return out;
};
/** The passage of the bend, the part of it that is here. */
const inBend = (x: number, z: number): boolean => ([LEGS.sill, LEGS.bend, lead] as const).some((l) => x > Math.min(l.from[0], l.to[0]) - l.w - 0.02 && x < Math.max(l.from[0], l.to[0]) + (l === lead ? 0.02 : l.w + 0.02) && z > Math.min(l.from[1], l.to[1]) - l.w - 0.02 && z < Math.max(l.from[1], l.to[1]) + l.w + 0.02);

const seeThrough = (x: number, z: number): boolean => areaAt(x, z, -0.001) !== null || Object.values(WAYS).some((w) => inWay(w, x, z)) || (Math.abs(x - WINDOW.x) < 0.15 && Math.abs(z - WINDOW.z) < WINDOW.half) || Object.values(PANES).some((w) => inWay(w, x, z)) || inWay(GLASS, x, z) || inWay(HATCH, x, z) || inBend(x, z);
/** And from the room under those, or into it: only by its door. */
const seeUnder = (x: number, z: number): boolean => inside(AREAS.class, x, z, -0.001) || inWay(WAYS.class, x, z) || (z > AREAS.pit.z0 && seeThrough(x, z));
/** Nothing but air, or glass, between two points? `under`: one of them is in the room that lies under others, or in its door. */
export const inSight = (ax: number, az: number, bx: number, bz: number, under = false): boolean => {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12)), plan = (PLAN.at ??= drawn());
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    const u = Math.floor((x - PLAN.x0) * 10), v = Math.floor((z - PLAN.z0) * 10);
    if (under) { if (!seeUnder(x, z)) return false; continue; }
    if (u < 0 || v < 0 || u >= PLAN.w || v >= PLAN.h ? !seeThrough(x, z) : !plan[v * PLAN.w + u]) return false;
  }
  return true;
};

/** The same, for two points that know how high they are, from the origin. */
export const between = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, y0 = 0): boolean => inSight(a.x, a.z, b.x, b.z, below(a.x, a.z, a.y - y0) || below(b.x, b.z, b.y - y0));

/** And along those into the hole. */
export const flightAt = (z: number): number => Math.max(PIT, DOWN - FLIGHT.rise * Math.max(0, Math.ceil((z - FLIGHT.from) / FLIGHT.one)));
/** In the tank: its ledge, the stairs along its wall with their two rests, and its floor. */
export const tankAt = (x: number, z: number): number => {
  if (x > TANK.ledge) return PIT;
  if (z < TANK.z) return BASIN;
  let far = TANK.ledge - x, y = PIT;
  for (const n of TANK.flights) { const long = n * TANK.one; if (far <= long) return y - TANK.rise * Math.ceil(far / TANK.one); far -= long; y -= n * TANK.rise; if (far <= TANK.rest) return y; far -= TANK.rest; }
  return BASIN;
};
/** Where they played: its landing, the steps from it, and its floor. */
export const playAt = (x: number, z: number): number => {
  const { landing: l } = STEPS;
  if (x <= l.x1 && z >= l.z0 && z <= l.z1) return DOWN;
  if (z < STEPS.z0 || z > STEPS.z1 || x < l.x1) return HOLLOW;
  return Math.max(HOLLOW, DOWN - STEPS.rise * Math.ceil((x - l.x1) / STEPS.one));
};
/** Down from the ledge to where the ring stands, and from the door to where they fought. */
export const coreAt = (x: number, z: number): number => { const b = BROAD; return z <= b.ledge ? PIT : x < b.x0 || x > b.x1 ? CORE : Math.max(CORE, PIT - b.rise * Math.ceil((z - b.ledge) / b.one)); };
export const fieldAt = (x: number, z: number): number => { const b = STAND; return x < b.x0 || x > b.x1 ? ARENA : z >= b.z ? DOWN : Math.max(ARENA, DOWN - b.rise * Math.ceil((b.z - z) / b.one)); };
/** What the rooms that lie around it stand on, and any other of where they lived. */
export const floorOf = (id: AreaId): number => AREAS[id].y;
const LOW: readonly AreaId[] = ['pit', 'ring', 'nave', 'plant', 'lift', 'stacks', 'map', 'hush', 'lock', 'test', 'fifth', 'cloak', 'trial', 'booth', 'drop', 'work', 'long', 'still', 'nest'];
/** What there is under somebody's feet, from the origin. */
export const floorHeight = (x: number, z: number): number => { const id = areaAt(x, z) ?? areaAt(x, z, 0.3); return id === 'stairs' ? stairAt(x) : id === 'flight' ? flightAt(z) : id === 'tank' ? tankAt(x, z) : id === 'play' ? playAt(x, z) : id === 'core' ? coreAt(x, z) : id === 'field' ? fieldAt(x, z) : id !== null && AREAS[id].y === HOLLOW ? HOLLOW : id !== null && LOW.includes(id) ? PIT : id === null && x > lead.to[0] ? 0 : DOWN; };
