import type { LookId, PoseId } from '../entities/jester/acting.ts';
import type { LineId } from './voice.ts';

/** The second time, on the way out from under the cellar. Seconds from its beginning, metres, and radians. */
export const LESSON = {
  /** Whoever is already past it when they go on with a game from before meets him where they are, once their eyes are open. */
  late: 2.5,
  /** Out of nothing, a snap of somebody's fingers, and there is nothing at all. Then, from one moment to the next, there he is. */
  snap: 0.12, there: 1.25,
  says: [['again', 2], ['things', 4.1], ['closer', 8.6]] as readonly (readonly [LineId, number])[],
  acts: [
    [0, 'snapping', 'knowing'], [2.3, 'upright', 'knowing'], [4, 'telling', 'intent'], [5.6, 'nobody', 'intent'],
    [7.1, 'holding', 'playful'], [8.5, 'holding', 'intent'], [9.8, 'waiting', 'curious'],
  ] as readonly (readonly [number, PoseId, LookId])[],
  blinks: [3.1, 5.4, 7.3, 9.4],
  /** When he shakes his head at it. */
  no: [4.3, 5.9],
  /** How far off he is, and once he has come nearer. */
  far: [1.75, 1.32], comes: [7.2, 8.6],
  /** His hand comes up with nothing in it, and then there is a card. */
  hand: [7.1, 8], card: [7.9, 8.6],
  /** From here on it is for them to do something: `waits` until the finger goes up by itself, and `then` until it goes across. */
  asks: 10, waits: 7, then: 4,
  /** From the moment that the card is in two. The half that was let go, the other one; he draws back; and what he has to say to it. */
  cut: {
    flies: 1.5, drops: [1.5, 2.6], back: 0.16, folds: 1.5, says: 1, snap: 4.6, until: 5,
    acts: [[0, 'shrugging', 'lunging'], [0.9, 'waiting', 'curious'], [1.2, 'proud', 'playful'], [3.2, 'proud', 'warm'], [3.6, 'hushing', 'knowing'], [4.3, 'snapping', 'knowing']] as readonly (readonly [number, PoseId, LookId])[],
    blinks: [0.25, 3.1],
  },
  /** Where he holds it: to his right, up, and forward. */
  held: [0.17, 1.62, 0.32],
  /** How much is seen from top to bottom while he talks. */
  talking: [50, 42],
} as const;
