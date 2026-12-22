import type { Vector3 } from 'three';

export type Surface = 'grass' | 'wood' | 'carpet' | 'tile' | 'stone' | 'sand' | 'water';

/** Every place the world is planned to have. Only the ones in the registry exist so far. */
export type ZoneId = 'hills' | 'burrows' | 'nursery' | 'neighborhood' | 'waterpark' | 'fair';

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
  /** Lets a repeating zone move the player to the equivalent position. Returns the shift applied. */
  wrap(p: Vector3): { dx: number; dz: number } | null;
}
