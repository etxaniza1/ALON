import { ABOVE, AREAS, MAIN, UP } from './layout.ts';

/** The cupboards somebody has got into, before. `yaw` is the way each faces, and `y` the floor it stands on. Pure data, for the game and for the model tools. */
export interface Hide { x: number; z: number; yaw: number; y: number }
export const HIDE = { half: 0.4, deep: 0.8, tall: 2, /** The door, from the back of it, and as thick as that. */ door: 0.782, thick: 0.018, leaf: 0.38,
  /** What one looks out through: half as wide, from and up to where, and how many bars. */ slot: { half: 0.29, y0: 1.42, y1: 1.84, bars: 8 },
  /** Where their eyes are, how far out they step, and where whoever is at the door stands. */ eye: { z: 0.27, y: 1.6 }, out: 1.12, near: 1.62 } as const;
export const HIDES: readonly Hide[] = [
  { x: -49.55, z: AREAS.south.z0, yaw: 0, y: 0 },
  { x: AREAS.east.x1, z: 49.3, yaw: -Math.PI / 2, y: 0 },
  { x: -47.6, z: AREAS.north.z1, yaw: Math.PI, y: 0 },
  { x: -43, z: ABOVE.long.z0, yaw: 0, y: UP },
  { x: ABOVE.side.x0, z: 60.4, yaw: Math.PI / 2, y: UP },
];
/** So far out from its back, and so far to the side of its middle. */
export const from = (h: Hide, out: number, side = 0): { x: number; z: number } => ({ x: h.x + Math.sin(h.yaw) * out + Math.cos(h.yaw) * side, z: h.z + Math.cos(h.yaw) * out - Math.sin(h.yaw) * side });

/** Where somebody has been sleeping: the corner of the chair store behind the coats. */
export const NEST = { x: -40.75, z: 44.35, y: UP, lamp: { x: -39.78, z: 43.35 }, /** The line they hang on. */ line: [[-42.65, ABOVE.store.z1 - 0.03], [ABOVE.store.x1 - 0.03, 42.62]] as const, coats: [0.43, 0.57, 0.71, 0.86] } as const;

/** One print of a bare foot: which way it goes, and which foot. */
export interface Print { x: number; z: number; y: number; yaw: number; left: boolean }
const along = (points: readonly (readonly [number, number])[], y: number, every = 0.6): Print[] => {
  const out: Print[] = [];
  let rest = 0.2;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1]!, [bx, bz] = points[i]!, l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
    for (; rest < l; rest += every) { const left = out.length % 2 === 0, side = left ? 0.085 : -0.085; out.push({ x: ax + dx * rest + dz * side, z: az + dz * rest - dx * side, y, yaw: Math.atan2(dx, dz), left }); }
    rest -= l;
  }
  return out;
};
/** To each of the cupboards, from the middle of the floor, and none that comes away from it. */
export const CAME: readonly Print[] = HIDES.flatMap((h, i) => { const a = from(h, 2.5, i % 2 ? 1.5 : -1.5), b = from(h, 1.9, i % 2 ? 0.35 : -0.35), c = from(h, 0.98); return along([[a.x, a.z], [b.x, b.z], [c.x, c.z]], h.y, 0.5); });
/** And when it is over: from where they slept, past everything, and out by the way in. */
export const WENT: readonly Print[] = [
  ...along([[-41.6, 44.1], [-43.4, 43.9], [-44.8, 44.6], [-44.9, 46.4], [-42.5, 47.3], [-38.2, 47], [-37.15, 46]], UP),
  ...along([[-35.3, 45.9], [-36.2, 47], [-41, 47.2], [-44.2, 46.7], [-45.4, 44.6], [-47.6, 42.2], [AREAS.foyer.x0 + 0.3, MAIN.z + 0.4]], 0),
];
