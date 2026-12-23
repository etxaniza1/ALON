/**
 * The bodies, one GLB each in public/models/creatures. `facing` turns what the file calls forward
 * into +Z; `clips` name the animations in the order they come in the file; `neck` runs from the
 * shoulders up. `walk` is the clip that travels: its travel is taken out on loading, and `pace` is how
 * many metres per second, at this height, it looks like it is going.
 */
export interface CreatureSpec {
  height: number; facing: number; neck: readonly string[]; clips: readonly string[]; pace: number;
  /** The clip whose legs carry `walk`, when its own do not keep to the ground. The rest of the body is still `walk`'s. */
  gait?: string;
  /** Towards a paler, greyer version of its own surface, from 0 to 1. */
  wash?: number;
  /** The bone that rests on a seat, and how far above it. */
  sits?: readonly [string, number];
}

export const CREATURES = {
  clay: { height: 1.95, facing: -Math.PI / 2, neck: ['NeckTwist01', 'NeckTwist02', 'Head'], clips: ['walk', 'hands', 'stand', 'sit', 'wave'], pace: 1.2, wash: 0.8, sits: ['Hip', 0.1] },
  animal: { height: 4.6, facing: Math.PI, neck: ['tripoSpine_4', 'tripoSpine_5', 'tripoHead_0'], clips: ['walk'], pace: 2.3 },
  namer: { height: 3.1, facing: -Math.PI / 2, neck: ['NeckTwist01', 'NeckTwist02', 'Head'], clips: ['walk', 'point', 'stand', 'gait'], pace: 1.73, gait: 'gait' },
  mender: { height: 2.25, facing: -Math.PI / 2, neck: ['NeckTwist01', 'NeckTwist02', 'Head'], clips: ['walk', 'work', 'reach', 'gait'], pace: 1.38, gait: 'gait' },
} as const satisfies Record<string, CreatureSpec>;
export type CreatureId = keyof typeof CREATURES;

/** How many of the first people there may be about at once, and when they begin to be found. */
export const CLAY = { most: 4, from: 300, nearest: 26, stay: 9 } as const;
