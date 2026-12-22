import type { Observer } from '../../../entities/Entity.ts';

/** The part of the player's view that scenery needs in order to change behind their back. */
export type HorrorSight = Pick<Observer, 'eye' | 'facing'>;
