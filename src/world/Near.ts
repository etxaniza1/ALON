import type { Vector3 } from 'three';

/** Somebody who can be reached by a hand. A world that has any says who, in `Zone.reachable`. */
export interface Near {
  /** The middle of their body, and how wide it is from there. */
  readonly at: Vector3;
  readonly r: number;
  /**
   * They have been cut, from there. `how` is 1 for the first of a row and a little more for the next.
   * True if it has done something to them; false if it has only glanced off, and then it sounds like it.
   */
  cut(how: number, from: Vector3): boolean;
}
