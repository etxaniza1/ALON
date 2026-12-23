import { wall } from '../world/corridor/layout.ts';
import type { ZoneId } from '../world/Zone.ts';

export const TOOL_IDS = ['torch', 'binoculars', 'camera', 'radio', 'music', 'mirror', 'eraser'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

/** Where a thing lies: a point from which it is dropped onto whatever is underneath. */
export interface Lying { zone: ZoneId; x: number; z: number; /** Above the ground of the hills, or the floor of the corridor. */ from: number; yaw: number }

/** In the house, whose floor is 0.2 above the grass and whose cellar is 2.5 below it. */
const home = (x: number, z: number, from: number, yaw: number): Lying => ({ zone: 'hills', x, z, from, yaw });
/** On the bench or the floor along the wall of the corridor, so many metres in. */
const along = (s: number, side: 1 | -1, off: number, from: number, yaw: number): Lying => { const w = wall(s, side, off); return { zone: 'corridor', x: w.x, z: w.z, from, yaw }; };

/** The first place is where it always is in the first run. Later on it may be the other. */
export const LYING: Record<ToolId, readonly [Lying, Lying]> = {
  torch: [home(4.78, 1.05, 1.5, 0.9), home(-3.5, 1.6, 1, 2.1)],
  binoculars: [home(-1.72, -0.02, 1.3, 0.25), home(-4.45, -3.1, 1.2, 0.7)],
  camera: [home(-2.55, -3.1, 0.95, -0.9), home(2.65, 2.3, 1.3, 1.3)],
  radio: [home(4.3, 0, 1.5, 0.1), home(2.6, 0.8, -1.5, 3.3)],
  music: [home(-1.63, -4.62, 1, 0.2), home(4, 0.02, 1.5, 1.1)],
  mirror: [home(1.55, -3.56, 1.3, 1.57), home(4.84, 2.75, 1.5, 0.6)],
  eraser: [along(59.5, -1, 0.24, 1, 0.5), along(40.9, -1, 0.24, 1, 2)],
};

/** Where a thing is held, seen from the eye, resting and in use. Metres and radians. */
export interface Hold { at: readonly [number, number, number]; turn: readonly [number, number, number] }
export const HOLDS: Record<ToolId, { rest: Hold; use: Hold }> = {
  torch: { rest: { at: [0.17, -0.15, -0.36], turn: [0.12, 0.12, 0] }, use: { at: [0.16, -0.14, -0.37], turn: [0.05, 0.08, 0] } },
  binoculars: { rest: { at: [0.13, -0.17, -0.38], turn: [0.35, 0.25, 0.05] }, use: { at: [0, -0.02, -0.1], turn: [0, 0, 0] } },
  camera: { rest: { at: [0.15, -0.15, -0.38], turn: [0.1, 0.2, 0.03] }, use: { at: [0.03, -0.055, -0.27], turn: [0, 0.02, 0] } },
  radio: { rest: { at: [0.18, -0.16, -0.46], turn: [0.1, -0.35, 0.02] }, use: { at: [0.14, -0.12, -0.42], turn: [0.08, -0.2, -0.04] } },
  music: { rest: { at: [0.13, -0.15, -0.4], turn: [0.35, 0.3, 0] }, use: { at: [0.07, -0.11, -0.36], turn: [0.5, 0.15, 0] } },
  mirror: { rest: { at: [0.2, -0.17, -0.42], turn: [-0.75, -0.35, -0.3] }, use: { at: [0.1, 0.01, -0.33], turn: [0, -0.24, -0.06] } },
  eraser: { rest: { at: [0.13, -0.13, -0.34], turn: [0.3, 0.5, 0.1] }, use: { at: [0.02, -0.03, -0.3], turn: [0.2, 0.2, 0.3] } },
};
