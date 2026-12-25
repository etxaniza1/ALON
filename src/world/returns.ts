import type { Vector3 } from 'three';

/** What can be thrown, by the name of its model in `bag.glb`. */
export type Loose = 'back_chair' | 'back_blue_chair' | 'back_ball' | 'back_clock' | 'school_chair';

/** Something that stands about and that the mirror, once it has changed, can take in and give back. */
export interface Returned {
  /** Light, from the sun or from anything smaller; or a thing. */
  what: 'sun' | 'lamp' | Loose;
  /** Where to look for it. The sun is simply very far away. */
  at: Vector3;
}
