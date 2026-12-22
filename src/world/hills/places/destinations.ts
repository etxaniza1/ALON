import type { Rng } from '../../../core/rng.ts';
import { START, type HeightField } from '../HeightField.ts';
import { DENS_Y, ROOMS } from '../../burrows/layout.ts';
import { SITE } from '../site.ts';
import { PLACES, groundOf } from './layout.ts';

export type DestinationId = 'start' | 'living' | 'circle' | 'tunnel' | 'yellow' | 'tower' | 'far' | 'dens';

export interface Destination { id: DestinationId; x: number; y: number; z: number; yaw: number }

/** What the door knows about the player when they step through it. */
export interface Crossing { crossings: number; contamination: number; visited: ReadonlySet<string>; runs: number; /** Is there an underground to go to at this moment? */ dens?: boolean }

/** Weights only: which places are possible, and how much each one wants this player. */
export const weighDestinations = (c: Crossing): Record<DestinationId, number> => ({
  // The first time it is almost nothing: the same hill, a step further back.
  start: c.crossings === 0 ? 3 : 1,
  circle: c.visited.has('circle') ? 0.5 : 2.5,
  tunnel: c.visited.has('tunnel') ? 1.5 : 1,
  tower: c.visited.has('tower') ? 1 : 0.4,
  living: c.visited.has('living') ? 2 : 0,
  yellow: c.visited.has('yellow') ? 1.5 : 0,
  dens: c.dens ? 1.6 : 0,
  far: c.crossings === 0 && c.runs === 0 ? 0 : 0.6 + 0.35 * c.contamination,
});

const at = (id: keyof typeof PLACES, field: HeightField, dx: number, dy: number, dz: number, yaw: number): Omit<Destination, 'id'> =>
  ({ x: PLACES[id].x + dx, y: groundOf(id, (x, z) => field.height(x, z)) + dy, z: PLACES[id].z + dz, yaw });

const SPOTS: Record<DestinationId, (field: HeightField, rng: Rng) => Omit<Destination, 'id'>> = {
  start: (f) => ({ x: START.x + 1.2, y: f.height(START.x + 1.2, START.z + 2.2), z: START.z + 2.2, yaw: Math.atan2(START.x, START.z) }),
  circle: (f) => at('circle', f, 0, 0.05, 0, 1.2),
  tunnel: (f) => at('tunnel', f, 0, 0.08, 0, 0),
  tower: (f) => at('tower', f, 2.35, 7.25, 0.2, -1.4),
  living: () => ({ x: 0.4, y: SITE.base + SITE.floorY + 0.05, z: 1.6, yaw: 0.2 }),
  yellow: (f) => at('yellow', f, 0.4, 0.1, 0.9, 0),
  // The door of a room below, with its back to it.
  dens: () => ({ x: ROOMS.hub.x, y: DENS_Y + 0.05, z: ROOMS.hub.z + 0.4, yaw: 0 }),
  // Half a world away, where the hills are only hills. The door comes too.
  far: (f, rng) => {
    const a = rng() * Math.PI * 2;
    let x = 0, z = 0;
    for (let i = 0; i < 24; i++) {
      x = Math.round(Math.cos(a + i) * 720); z = Math.round(Math.sin(a + i) * 720);
      if (f.slope(x, z) < 0.22) break;
    }
    return { x, y: f.height(x, z), z, yaw: a };
  },
};

export const chooseDestination = (c: Crossing, field: HeightField, rng: Rng): Destination => {
  const options = Object.entries(weighDestinations(c)) as [DestinationId, number][];
  let roll = rng() * options.reduce((n, [, w]) => n + w, 0);
  const id = options.find(([, w]) => (roll -= w) < 0)?.[0] ?? 'start';
  return destination(id, field, rng);
};

export const destination = (id: DestinationId, field: HeightField, rng: Rng): Destination => ({ id, ...SPOTS[id](field, rng) });
