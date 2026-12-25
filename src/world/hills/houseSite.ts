import { clamp01, smoothstep } from '../../core/math.ts';
import type { Returned } from '../returns.ts';
import { SITE } from './site.ts';

/**
 * The plan of the house in the meadow: pure data and functions, shared by the game, its shader and
 * the offline model tools.
 *
 * House space: origin on the lawn, under the middle of the house. +Z is out of the front door,
 * y = 0 is the grass. World space only adds `SITE.base` to y.
 */
export const HOUSE = {
  /** Floor of the rooms, their ceiling, and the floor of the cellar. */
  floor: 0.2, ceiling: 2.8, cellar: -2.5, cellarTop: -0.25,
  /** The same upstairs. */
  upper: 3.1, upperTop: 5.7,
  /** Outer faces of the walls. */
  x: 5.4, back: -5.2, front: 4.2,
  /** Height of the walls at the sides, of the ridge, and the slope between. */
  eaves: 5.9, ridge: 9.68, slope: 0.7,
  /** The front door's leaf hangs here. */
  doorZ: 4.07, doorHalf: 0.5, doorHeight: 2.05,
} as const;

/** x0, x1, z0, z1 of the rooms, wall to wall. */
export const ROOMS = {
  living: [-5.15, 1.2, -0.3, 3.95],
  kitchen: [1.4, 5.15, -0.3, 3.95],
  hall: [-0.6, 0.7, -4.95, -0.5],
  study: [-5.15, -0.8, -4.95, -0.5],
  /** Where the stairs begin that go up. */
  foot: [0.9, 5.15, -3.7, -0.5],
  /** Down to the cellar, and over it the way up. */
  stairs: [0.9, 5.15, -4.95, -3.9],
  climb: [0.9, 5.15, -4.95, -3.9],
  cellar: [0.4, 5.2, -3.65, 1],
  landing: [-0.6, 0.7, -4.95, -0.5],
  bedroom: [-5.15, -0.8, -4.95, -0.5],
  bathroom: [0.9, 5.15, -3.7, -0.5],
  /** All along the front. */
  long: [-5.15, 5.15, -0.3, 3.95],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type HouseRoom = keyof typeof ROOMS;

/** The stairs go down along +X. */
export const STAIRS = { from: 0.87, to: 4.27, steps: 13 } as const;
/** And up along -X, over them. */
export const CLIMB = { from: 4.3, to: 1.1, steps: 14 } as const;
export const climbHeight = (x: number): number => HOUSE.floor + (HOUSE.upper - HOUSE.floor) * clamp01((CLIMB.from - x) / (CLIMB.from - CLIMB.to));
export const rampHeight = (x: number): number => HOUSE.floor + (HOUSE.cellar - HOUSE.floor) * clamp01((x - STAIRS.from) / (STAIRS.to - STAIRS.from));

/** Holes in the walls with glass in them. `at` runs along the wall, y is above the lawn. */
export const WINDOWS: readonly { side: 'front' | 'back' | 'west' | 'east'; at: number; half: number; y0: number; y1: number }[] = [
  { side: 'front', at: -2.9, half: 0.75, y0: 1.15, y1: 2.3 },
  { side: 'front', at: 3.2, half: 0.75, y0: 1.15, y1: 2.3 },
  { side: 'west', at: 1.8, half: 0.65, y0: 1.15, y1: 2.3 },
  { side: 'west', at: -2, half: 0.6, y0: 1.15, y1: 2.3 },
  { side: 'east', at: 1.8, half: 0.65, y0: 1.25, y1: 2.3 },
  { side: 'east', at: -2.1, half: 0.6, y0: 1.15, y1: 2.3 },
  { side: 'back', at: -2.3, half: 0.6, y0: 1.15, y1: 2.3 },
  // Upstairs. The last one lights the stairs.
  { side: 'front', at: -2.9, half: 0.75, y0: 4.05, y1: 5.2 },
  { side: 'front', at: 3.2, half: 0.75, y0: 4.05, y1: 5.2 },
  { side: 'front', at: 0, half: 0.5, y0: 4.3, y1: 5.2 },
  { side: 'west', at: 1.8, half: 0.65, y0: 4.05, y1: 5.2 },
  { side: 'west', at: -2, half: 0.6, y0: 4.05, y1: 5.2 },
  { side: 'east', at: 1.8, half: 0.65, y0: 4.05, y1: 5.2 },
  { side: 'east', at: -2.1, half: 0.35, y0: 4.4, y1: 5.2 },
  { side: 'back', at: -2.3, half: 0.6, y0: 4.05, y1: 5.2 },
  { side: 'back', at: 2.6, half: 0.5, y0: 4.05, y1: 5.2 },
];

/** The blue door in the west wall of the cellar: where the wall is, and how deep in it the door hangs. */
export const WAY_ON = { x: ROOMS.cellar[0], z: -1.3, deep: 0.15 } as const;

/** Photographs in the hall, on the wall of the study. */
export const PICTURES = { x: -0.6, y: HOUSE.floor + 1.5, z: [-2.35, -3.1, -3.85], half: [0.26, 0.195] } as const;

/** The glass above the basin, upstairs: just in front of the one modelled in its frame. */
export const MIRROR = { x: 2.9, y: HOUSE.upper + 1.45, z: -3.668, half: [0.243, 0.313] } as const;

/** What stands in the house that can be given back by a mirror: its lamps, and what is light enough. By their middles. */
export const LOOSE: readonly { what: Returned['what']; at: readonly [number, number, number] }[] = [
  ...([
    [-4.72, 1.5, 3.5], [2.95, 1.82, 2.55], [0.05, 2.58, -2.4], [2.7, 2.58, -2.1], [-3, 2.58, -2.7], [2.6, 0.89, -4.42], [2.7, HOUSE.cellar + 1.78, -1.3],
    [-3.63, HOUSE.upper + 0.88, -4.66], [0.05, 5.48, -2.4], [2.7, 5.48, -2.1], [-2.6, 5.48, 1.8], [2.6, 5.48, 1.8],
  ] as const).map((at) => ({ what: 'lamp' as const, at })),
  { what: 'back_chair', at: [2.95, HOUSE.floor + 0.7, 3.27] }, { what: 'back_chair', at: [-4.12, HOUSE.floor + 0.7, -2] }, { what: 'back_clock', at: [-1.3, HOUSE.floor + 1, -0.08] },
  { what: 'back_blue_chair', at: [-2.55, HOUSE.upper + 0.7, -3.1] }, { what: 'back_blue_chair', at: [-2.9, HOUSE.upper + 0.7, 2.72] }, { what: 'back_blue_chair', at: [1.75, HOUSE.cellar + 0.45, -0.25] },
  { what: 'back_ball', at: [-1.3, HOUSE.upper + 0.61, -4.6] },
];

/** Whole one-metre cells of the lawn, by their centre, that the house stands on. */
export const underHouse = (x: number, z: number): boolean => Math.abs(x) < 5 && z > -5 && z < 4;

/** What grows around it: x = how bare of grass, y = how much of the soil shows. */
export const soil = (x: number, z: number): [number, number] => {
  const dx = Math.max(Math.abs(x) - HOUSE.x, 0), dz = Math.max(z - HOUSE.front, HOUSE.back - z, 0);
  const wall = 1 - smoothstep(0.15, 0.7, Math.hypot(dx, dz));
  const step = 1 - smoothstep(0.7, 1.6, Math.hypot(x * 0.8, z - 5.2));
  return [clamp01(Math.max(wall, step)), clamp01(Math.max(wall * 0.55, step * 0.7))];
};

/** Room at a point of house space, or null outdoors. Everything below the grass counts as the cellar. */
export const roomAt = (x: number, y: number, z: number): HouseRoom | null => {
  const stairs = x > 0.8 && x < 5.3 && z < -3.75 && z > -5.1;
  if (y < -0.3) return Math.hypot(x, z) < SITE.flatInner - 2 ? (stairs ? 'stairs' : 'cellar') : null;
  if (y > HOUSE.upperTop + 0.1 || Math.abs(x) > 5.25 || z < -5.05 || z > 4.05) return null;
  if (stairs) return y > climbHeight(x) - 0.15 ? 'climb' : 'stairs';
  const up = y > HOUSE.upper - 0.15;
  if (z > -0.4) return up ? 'long' : x < 1.3 ? 'living' : 'kitchen';
  if (x < -0.7) return up ? 'bedroom' : 'study';
  if (x < 0.8) return up ? 'landing' : 'hall';
  return up ? 'bathroom' : 'foot';
};

/** Is a point of the house in the open air? A face just outside a wall is. */
export const outdoors = (x: number, y: number, z: number, nx: number, nz: number): boolean => {
  const px = Math.abs(x + nx * 0.05), pz = z + nz * 0.05;
  return y > -0.05 && (px > HOUSE.x - 0.12 || pz > HOUSE.front - 0.12 || pz < HOUSE.back + 0.12 || y > HOUSE.upperTop + 0.12);
};
