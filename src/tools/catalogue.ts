import { wall } from '../world/corridor/layout.ts';
import type { Grip } from '../player/arm.ts';
import { HOUSE } from '../world/hills/houseSite.ts';
import type { ZoneId } from '../world/Zone.ts';

export const TOOL_IDS = ['torch', 'binoculars', 'camera', 'radio', 'music', 'mirror', 'eraser'] as const;
export type ToolId = (typeof TOOL_IDS)[number];
/** Those that are in the game now. The others are whole, but lie nowhere until there is a use for them. */
export const IN_PLAY: readonly ToolId[] = ['mirror'];

/** Where a thing lies: a point from which it is dropped onto whatever is underneath. */
export interface Lying { zone: ZoneId; x: number; z: number; /** Above the ground of the hills, or the floor of the corridor. */ from: number; yaw: number }

/** In the house, whose floor is 0.2 above the grass and whose cellar is 2.5 below it. */
const home = (x: number, z: number, from: number, yaw: number): Lying => ({ zone: 'hills', x, z, from, yaw });
/** On its upper floor. */
const up = (x: number, z: number, from: number, yaw: number): Lying => home(x, z, from + HOUSE.upper - HOUSE.floor, yaw);
/** On the bench or the floor along the wall of the corridor, so many metres in. */
const along = (s: number, side: 1 | -1, off: number, from: number, yaw: number): Lying => { const w = wall(s, side, off); return { zone: 'corridor', x: w.x, z: w.z, from, yaw }; };

/** The first place is where it always is in the first run. Later on it may be the other. */
export const LYING: Record<ToolId, readonly [Lying, Lying]> = {
  torch: [home(4.78, 1.05, 1.5, 0.9), home(-3.5, 1.6, 1, 2.1)],
  binoculars: [home(-1.72, -0.02, 1.3, 0.25), up(-4.45, -3.1, 1.2, 0.7)],
  camera: [up(-2.55, -3.1, 0.95, -0.9), home(2.65, 2.3, 1.3, 1.3)],
  radio: [home(4.3, 0, 1.5, 0.1), home(2.6, 0.8, -1.5, 3.3)],
  music: [up(-1.63, -4.62, 1, 0.2), home(4, 0.02, 1.5, 1.1)],
  mirror: [up(1.55, -3.56, 1.3, 1.57), home(4.84, 2.75, 1.5, 0.6)],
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
  mirror: { rest: { at: [0.19, -0.1, -0.42], turn: [-0.75, -0.35, -0.3] }, use: { at: [0.1, 0.01, -0.33], turn: [0.03, -0.28, -0.06] } },
  eraser: { rest: { at: [0.13, -0.13, -0.34], turn: [0.3, 0.5, 0.1] }, use: { at: [0.02, -0.03, -0.3], turn: [0.2, 0.2, 0.3] } },
};

/** How the right hand takes hold of each, and the left one of a print. */
export const GRIPS: Record<ToolId | 'print', Grip> = {
  torch: { at: [0.019, -0.008, 0.035], palm: [-0.6, 0.8, 0], fingers: [-0.8, -0.6, 0.05], bends: [[0.615, 1.13, 0.701], [0.745, 0.945, 0.586], [0.815, 0.765, 0.474], [0.66, 0.74, 0.459]], thumb: [-0.95, -0.45, 0, -0.1] },
  binoculars: { at: [0.055, -0.007, 0.014], palm: [-1, -0.2, 0], fingers: [-0.1, 0.9, -0.35], bends: [[0.72, 0.62, 0.384], [0.66, 0.68, 0.422], [0.53, 0.615, 0.381], [0.14, 0.38, 0.236]], thumb: [0.3, -0.45, 0, 0.6] },
  camera: { at: [0.074, -0.01, 0.014], palm: [-1, 0, 0], fingers: [0, 0.1, -1], bends: [[-0.035, 0.92, 0.57], [0.4, 0.23, 0.143], [0.4, 0.08, 0.05], [0.14, 0.205, 0.127]], thumb: [0.3, -0.45, 0.09, -0.04] },
  radio: { at: [0.086, -0.011, 0.016], palm: [-1, 0, 0], fingers: [0, 0.05, -1], bends: [[0.14, 0.915, 0.567], [0.555, 0.59, 0.366], [0.59, 0.62, 0.384], [0.46, 0.47, 0.291]], thumb: [-1.11, -0.45, 0, -0.15] },
  music: { at: [0.02, -0.039, 0.018], palm: [0, 1, 0], fingers: [-0.8, 0, -0.6], bends: [[-0.06, 0.08, 0.05], [0.14, 0.08, 0.05], [0.295, 0.05, 0.031], [0.2, 0.05, 0.031]], thumb: [0.3, -0.45, 0, -0.11] },
  mirror: { at: [0.015, -0.144, 0.022], palm: [-0.95, 0, 0.3], fingers: [-0.3, 0.25, -0.95], bends: [[-0.035, 1.28, 0.794], [0.435, 1.215, 0.753], [0.685, 0.98, 0.608], [0.555, 0.915, 0.567]], thumb: [0.05, -0.09, 0, -0.15] },
  eraser: { at: [0.001, 0.015, 0.017], palm: [-0.15, -1, 0], fingers: [-1, 0.15, -0.25], bends: [[0.72, 0.955, 0.592], [0.79, 0.705, 0.437], [0.765, 0.705, 0.437], [0.4, 0.59, 0.366]], thumb: [0.1, -0.5, 0.15, 0.6] },
  print: { at: [-0.02, -0.036, -0.005], palm: [0, 0, 1], fingers: [0.75, 0.65, 0], bends: [[-0.12, 0.08, 0.05], [0.035, 0.205, 0.127], [0.33, 0.05, 0.031], [0.27, 0.14, 0.087]], thumb: [-0.75, -0.09, 0.9, 0.4] },
};
/** The right hand on its own, the back of it to the eyes: up, and from where it comes. A little closed, as nobody holds it quite straight. */
export const BARE: { at: Hold['at']; turn: Hold['turn']; from: Hold['at']; turned: Hold['turn']; grip: Grip } = {
  at: [0.05, -0.064, -0.3], turn: [-0.12, 0.1, 0.12], from: [0.16, -0.36, -0.2], turned: [-0.9, 0.5, -0.3],
  grip: { at: [0, 0, 0], palm: [0, 0, -1], fingers: [0, 1, 0], bends: [[0.22, 0.3, 0.18], [0.3, 0.38, 0.22], [0.36, 0.42, 0.25], [0.34, 0.4, 0.24]], thumb: [0.35, -0.55, 0.05, 0.1] },
};
/** A chair, by the sides of its back, and where it is while it is carried. */
export const BURDEN: { hold: Hold; right: Grip; left: Grip } = {
  hold: { at: [0, -0.96, -0.74], turn: [0.04, Math.PI, 0.03] },
  right: { at: [-0.191, 0.741, -0.205], palm: [1, 0, 0], fingers: [0, 0.1, 1], bends: [[1.31, 0.105, 0.065], [1.205, 0.355, 0.22], [1.37, 0.17, 0.105], [1.24, 0.17, 0.105]], thumb: [0.2, -0.35, 0.05, 0.3] },
  left: { at: [0.191, 0.741, -0.205], palm: [-1, 0, 0], fingers: [0, 0.1, 1], bends: [[1.31, 0.105, 0.065], [1.205, 0.355, 0.22], [1.345, 0.195, 0.121], [1.215, 0.195, 0.121]], thumb: [0.2, -0.35, 0.05, 0.3] },
};
/** Where the arms come from, seen from the eye, and which way their elbows go. For the left one, mirrored. */
export const SHOULDER = { at: [0.2, -0.3, 0.03], elbow: [0.55, -1, 0.1] } as const;
