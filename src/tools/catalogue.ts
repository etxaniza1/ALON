import { wall } from '../world/corridor/layout.ts';
import type { Grip } from '../player/arm.ts';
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
  music: { rest: { at: [0.13, -0.13, -0.4], turn: [0.35, 0.3, 0] }, use: { at: [0.07, -0.11, -0.36], turn: [0.5, 0.15, 0] } },
  mirror: { rest: { at: [0.19, -0.1, -0.42], turn: [-0.75, -0.35, -0.3] }, use: { at: [0.1, 0.01, -0.33], turn: [0, -0.24, -0.06] } },
  eraser: { rest: { at: [0.13, -0.13, -0.34], turn: [0.3, 0.5, 0.1] }, use: { at: [0.02, -0.03, -0.3], turn: [0.2, 0.2, 0.3] } },
};

/** How the right hand takes hold of each, and the left one of a print. */
export const GRIPS: Record<ToolId | 'print', Grip> = {
  torch: { at: [0.013, -0.034, 0.036], palm: [-0.6, 0.8, 0], fingers: [-0.8, -0.6, 0.05], bends: [[0.62, 0.2, 0.89], [0.72, 0.22, 0.89], [0.6, 0.28, 0.85], [0.56, 0.35, 0.8]], thumb: [-0.45, 0.8, -0.1] },
  binoculars: { at: [0.064, 0.004, 0.01], palm: [-1, -0.2, 0], fingers: [-0.1, 0.9, -0.35], bends: [[0.24, 0.59, 0.89], [0.12, 0.3, 0.89], [0.06, 0.23, 0.89], [-0.05, 0.2, 0.65]], thumb: [0.95, 1.1, -0.3] },
  camera: { at: [0.09, -0.012, 0.006], palm: [-1, 0, 0], fingers: [0, 0.1, -1], bends: [[-0.1, 0.11, 0.6], [0.12, 0.05, 0.89], [0.12, 0.05, 0.4], [0.06, 0.11, 0.2]], thumb: [-0.35, 0.6, 0.4] },
  radio: { at: [0.098, -0.012, 0.004], palm: [-1, 0, 0], fingers: [0, 0.05, -1], bends: [[0, 0.11, 0.89], [0.18, 0.11, 0.89], [0.36, 0.05, 0.77], [0.18, 0.17, 0.4]], thumb: [0.6, 0.7, 0.15] },
  music: { at: [0.012, -0.059, 0.012], palm: [0, 1, 0], fingers: [-0.8, 0, -0.6], bends: [[-0.15, 0.11, 0.17], [-0.12, 0.05, 0.25], [0, 0.05, 0.15], [0.06, 0.11, 0.11]], thumb: [-0.05, 1.1, 0.4] },
  mirror: { at: [0.016, -0.133, -0.028], palm: [-1, 0, 0.1], fingers: [0, -0.1, -1], bends: [[1.32, 1.07, 0.89], [1.26, 0.23, 0.89], [1.26, 0.2, 0.89], [0.9, 0.47, 0.89]], thumb: [0.65, 1.15, 1.05] },
  eraser: { at: [-0.003, 0.051, 0.015], palm: [-0.15, -1, 0], fingers: [-1, 0.15, -0.25], bends: [[0.36, 0.11, 0.89], [0.48, 0.17, 0.35], [0.54, 0.17, 0.23], [0.42, 0.11, 0.2]], thumb: [-0.65, 0.7, -0.1] },
  print: { at: [-0.035, -0.049, -0.019], palm: [0, 0, 1], fingers: [0.75, 0.65, 0], bends: [[-0.35, 0.05, 0.11], [-0.17, 0.05, 0.17], [0.01, 0.05, 0.17], [0.01, 0.05, 0.05]], thumb: [1.15, -0.35, 0] },
};
/** A chair, by the sides of its back, and where it is while it is carried. */
export const BURDEN: { hold: Hold; right: Grip; left: Grip } = {
  hold: { at: [0, -0.96, -0.74], turn: [0.04, Math.PI, 0.03] },
  right: { at: [-0.2, 0.743, -0.185], palm: [1, 0, 0], fingers: [0, 0.1, 1], bends: [[1.08, 0.11, 0.17], [1.08, 0.11, 0.05], [1.14, 0.05, 0.11], [0.84, 0.05, 0.4]], thumb: [0.2, 0.5, 0.4] },
  left: { at: [0.2, 0.743, -0.185], palm: [-1, 0, 0], fingers: [0, 0.1, 1], bends: [[1.08, 0.11, 0.17], [1.08, 0.11, 0.05], [1.14, 0.05, 0.11], [0.78, 0.29, 0.41]], thumb: [0.2, 0.75, 0] },
};
/** Where the arms come from, seen from the eye, and which way their elbows go. For the left one, mirrored. */
export const SHOULDER = { at: [0.2, -0.3, 0.03], elbow: [0.55, -1, 0.1] } as const;
