import type { Color, PerspectiveCamera, Vector3 } from 'three';
import type { Station } from '../interactions/Station.ts';
import type { Near } from './Near.ts';
import type { Television } from './hills/Television.ts';

export type Surface = 'grass' | 'wood' | 'carpet' | 'tile' | 'stone' | 'sand' | 'water';

/** Every place there is, and the next one. Only the ones in the registry exist so far. */
export type ZoneId = 'hills' | 'lab' | 'forest' | 'corridor' | 'school';

/** A physical way from one zone to another. `to` may not be built yet; then the way stays shut. */
export interface Passage { id: string; to: ZoneId; position: Vector3 }

/**
 * A self-contained place. A zone owns its scenery, colliders and interactables, and answers the
 * questions other systems ask about it. It never reaches into another zone.
 */
export interface Zone {
  readonly id: ZoneId;
  readonly passages: readonly Passage[];
  enter(): void;
  exit(): void;
  update(dt: number, player: Vector3): void;
  surfaceAt(p: Vector3): Surface;
  /** 0 in the open, 1 fully enclosed; in between while passing a threshold. */
  enclosure(p: Vector3): number;
  /** Named spot, or null. Used by the horror director for conditions such as "in the kitchen". */
  placeAt(p: Vector3): string | null;
  /** Is there nothing solid between two points, near enough? */
  clear(from: Vector3, to: Vector3): boolean;
  /** Lowest the ground gets around here: anyone below it has fallen out of the world. */
  floorAt(x: number, z: number): number;
  /** How much of the open air gets in where the player is, and how large the space sounds. */
  opening(p: Vector3): number;
  size(p: Vector3): number;
  station(id: string): Station | null;
  /** Something hung up to be looked at. */
  picture(index: number): HTMLCanvasElement | null;
  readonly screens: readonly Television[];
  /** Who is about, for whoever has a way of reaching them by hand. Nobody, if it does not say. */
  reachable?(): readonly Near[];
  /** Scenery that depends on the final camera of this frame. */
  /** `camera` is given when it is not the player's own: a mirror, for one. */
  updateView(eye: Vector3, camera?: PerspectiveCamera): void;
  /** The light that falls on what the player holds. */
  lightAt(p: Vector3, out: Color): void;
  /** Lets a repeating zone move the player to the equivalent position. Returns the shift applied. */
  wrap(p: Vector3): { dx: number; dz: number } | null;
}
