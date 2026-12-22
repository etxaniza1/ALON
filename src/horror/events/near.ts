import { PLACES, type PlaceId } from '../../world/hills/places/layout.ts';
import type { HorrorContext } from '../types.ts';

/** Metres from the player to a place. */
export const distanceTo = (c: HorrorContext, id: PlaceId): number => Math.hypot(c.player.x - PLACES[id].x, c.player.z - PLACES[id].z);

export const between = (v: number, lo: number, hi: number): boolean => v > lo && v < hi;
