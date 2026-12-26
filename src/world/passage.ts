import { smoothstep } from '../core/math.ts';

/**
 * A passage under a bank, for people on foot, with a turn in it one way and then the other: in the middle of
 * it neither end can be seen. It is the same turned half round, and it is in two worlds: in the wood one goes in at
 * its west end, and what comes out at its east end is somewhere else.
 *
 * Measured from its middle, on the ground.
 */
export const PASS = {
  /** How far out the ends are, how far to the side of the middle, and how wide and high it is. */
  end: 6.5, off: 3, half: 1.3, h: 2.6,
  /** How much there is of the far one: as much as can be seen before it is the near one. */
  stub: 3.4,
  floor: 0.03, thick: 0.4,
} as const;
/** The bank over it: how high, and where it begins to go down. */
export const BANK = { top: 4.1, x1: 4.2, z: 5, slope: 7 } as const;
/** Which end is open, by the way it looks. */
export type End = 1 | -1;

/** How high the bank stands at a point, with the open end towards `end`. */
export const bank = (x: number, z: number, end: End): number => {
  const u = -end * x, v = Math.abs(z);
  if (u < -PASS.end) return 0;
  const d = Math.hypot(Math.max(0, u - BANK.x1), Math.max(0, v - BANK.z)) / BANK.slope;
  return BANK.top * (1 - smoothstep(0, 1, d));
};
/** Inside it: how far the nearer end is, along the way, or null outside. */
export const inPass = (x: number, z: number, y = 0): number | null => {
  const { end, off, half } = PASS;
  if (y > PASS.h + 0.2 || y < -1) return null;
  if (Math.abs(x) <= half && Math.abs(z) <= off + half) return end + off - Math.abs(z);
  const s = Math.sign(x);
  return s !== 0 && Math.abs(x) <= end && Math.abs(z - s * off) <= half ? end - Math.abs(x) : null;
};
/** How far in, 0 to 1. */
export const underneath = (x: number, z: number, y: number): number => { const d = inPass(x, z, y); return d === null ? 0 : smoothstep(0, 3.5, d); };
