import type { AnchorId } from '../world/burrows/BurrowsZone.ts';
import { PLACES } from '../world/hills/places/layout.ts';
import type { ZoneId } from '../world/Zone.ts';

export const TOOL_IDS = ['torch', 'binoculars', 'camera', 'radio', 'music', 'mirror', 'eraser'] as const;
export type ToolId = (typeof TOOL_IDS)[number];

/** Where a thing lies: a point from which it is dropped onto whatever is underneath. */
export interface Lying { zone: ZoneId; x: number; z: number; /** Above the ground of the hills, or the floor of The Burrows. */ from: number; yaw: number }

const hills = (id: keyof typeof PLACES, dx: number, dz: number, from: number, yaw: number): Lying => ({ zone: 'hills', x: PLACES[id].x + dx, z: PLACES[id].z + dz, from, yaw });
const dens = (x: number, z: number, from: number, yaw: number): Lying => ({ zone: 'burrows', x, z, from, yaw });

/** The first place is where it always is in the first run. Later on it may be the other. */
export const LYING: Record<ToolId, readonly [Lying, Lying]> = {
  torch: [hills('tunnel', -1.15, 2.6, 1, 0.9), { zone: 'hills', x: 1.75, z: 12.2, from: 0.6, yaw: 2.1 }],
  binoculars: [hills('tower', 1.9, 0.9, 8.2, 0.5), hills('tree', 1.9, 1.6, 0.6, 0.7)],
  camera: [hills('yellow', 1.9, 0.7, 1.6, -0.4), hills('circle', 0.3, 0.2, 0.6, 1.3)],
  radio: [hills('bus', 0.5, -0.9, 1.6, 0.1), hills('tv', 0.75, 0.5, 0.8, 0.5)],
  music: [dens(10.7, -12.31, 1.3, 0.2), dens(-13.1, -3.6, 1, 1.1)],
  mirror: [dens(12.35, -2.1, 1.3, 0.8), dens(20.4, -20.3, 1, 0.6)],
  eraser: [dens(13.6, -31.8, 1.2, 0.5), dens(-17.6, -21.4, 0.8, 2)],
};

/** Whatever has been taken from the player is for sale. */
export const LOST = (i: number): Lying => dens(10.8 + (i % 2) * 0.26, -12.52 + Math.floor(i / 2) * 0.17, 1.3, 0.4 + i);
export const COUNTER: AnchorId = 'counter';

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
