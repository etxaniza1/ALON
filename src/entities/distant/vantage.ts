import { range, type Rng } from '../../core/rng.ts';

/** The part of the height field that placement needs; lets tests use invented hills. */
export interface Ground {
  height(x: number, z: number): number;
  clearLine(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
}

export interface Spot { x: number; y: number; z: number; /** How far the head stands clear above the land behind, in radians. */ clearance: number }

export interface VantageQuery {
  eye: { x: number; y: number; z: number };
  min: number;
  max: number;
  height: number;
  /** Refuse a spot, for instance because the player is looking there. */
  reject?: (x: number, y: number, z: number) => boolean;
  tries?: number;
}

/** Steepest land behind a point, seen from the eye, as an angle above the horizontal. */
const landBehind = (g: Ground, eye: VantageQuery['eye'], dx: number, dz: number, from: number): number => {
  let best = -Infinity;
  for (let d = from + 6; d < from + 700; d += 6 + (d - from) * 0.06)
    best = Math.max(best, (g.height(eye.x + dx * d, eye.z + dz * d) - eye.y) / d);
  return Math.atan(best);
};

/**
 * Look for a place on a crest where a standing figure would be cut out against the sky.
 * Returns the best of a number of random candidates, or null when the land offers none.
 */
export const findVantage = (g: Ground, rng: Rng, q: VantageQuery): Spot | null => {
  let best: Spot | null = null, bestScore = -Infinity;
  for (let i = 0; i < (q.tries ?? 90); i++) {
    const a = rng() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), d = range(rng, q.min, q.max);
    const x = q.eye.x + dx * d, z = q.eye.z + dz * d, y = g.height(x, z);
    if (Math.hypot(g.height(x + 1, z) - y, g.height(x, z + 1) - y) > 0.42) continue;
    if (q.reject?.(x, y, z)) continue;
    // From the knees up, or it does not read as standing there.
    if (!g.clearLine(q.eye.x, q.eye.y, q.eye.z, x, y + q.height * 0.25, z)) continue;
    const head = Math.atan((y + q.height - q.eye.y) / d);
    const clearance = head - landBehind(g, q.eye, dx, dz, d);
    const score = Math.min(clearance, 0.02) * 60 + rng() * 0.25;
    if (score > bestScore) { bestScore = score; best = { x, y, z, clearance }; }
  }
  return best;
};
