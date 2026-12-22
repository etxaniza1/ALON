import { smoothstep } from '../../core/math.ts';

/**
 * The burrow's site: pure functions shared by the terrain, the physics, the grass and the
 * offline model tools, so that the hill and the house that is dug into it always agree.
 *
 * Burrow space: origin on the ground plane in front of the mound's centre, +Z is out of the
 * front door, y = 0 is the threshold. World space only adds `SITE.base` to y.
 */
export const SITE = {
  base: 6,
  moundX: 0,
  moundZ: -2,
  moundRadius: 17,
  moundHeight: 5.6,
  /** Where the lawn is levelled, and where the levelling has fully faded into the hills. */
  flatInner: 22,
  flatOuter: 70,
  doorZ: 8.35,
  livingZ: -0.8,
  floorY: -1.5,
} as const;

/** Height of the mound above the levelled lawn, in burrow space. */
export const moundHeight = (x: number, z: number): number => {
  const dx = x - SITE.moundX;
  const dz = z - SITE.moundZ;
  const r2 = (dx * dx + dz * dz) / (SITE.moundRadius * SITE.moundRadius);
  if (r2 >= 1) return 0;
  const dome = (1 - r2) * (1 - r2) * SITE.moundHeight;
  // A shallow approach cut into the slope, so the lawn runs level up to the door.
  const side = smoothstep(1.7, 4.2, Math.abs(x));
  const depth = 1 - smoothstep(6.4, 8.5, z);
  return dome * Math.max(side, depth);
};

/**
 * The gap in the turf that the porch covers. Only turf lower than the porch roof is open:
 * further back the hill passes over the top of it.
 */
export const HOLE = { halfWidth: 1.3, height: 2.5, minZ: 4.4, maxZ: 9.4 } as const;

/** The gap in the side of the tunnel's bank, behind its concrete. */
export const MOUTH = { x: 98 - 2.5, z: -28, halfX: 0.65, halfZ: 1.05, height: 2.35 } as const;

/** For whole one-metre cells, by their centre. */
export const inTerrainHole = (x: number, z: number): boolean =>
  (Math.abs(x - MOUTH.x) < 0.6 && Math.abs(z - MOUTH.z) < 1.1) ||
  Math.abs(x) < HOLE.halfWidth + 0.5 && z > HOLE.minZ - 0.5 && z < HOLE.maxZ + 0.5 && moundHeight(x, z) < HOLE.height + 0.15;

/** Floor height inside the burrow, in burrow space: level rooms and one ramp up to the door. */
export const burrowFloor = (z: number): number => {
  if (z <= 3.9) return SITE.floorY;
  if (z >= 7.7) return 0;
  const t = (z - 3.9) / (7.7 - 3.9);
  return SITE.floorY + (0 - SITE.floorY) * t;
};
