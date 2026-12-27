import type { LookId, PoseId } from '../entities/jester/acting.ts';
import type { LineId } from './voice.ts';

/** The second time, in the turn of the passage under the bank. Seconds from its beginning, metres, and radians. */
export const LESSON = {
  /** How near the middle of the turn they have to be: across it, and along it. */
  turn: { across: 0.7, along: 2.3 },
  /** They stop and see him: the wrong way up, out of the roof. He is there from one moment to the next. */
  sees: [0, 0.7], there: 0.2,
  /** A snap of his fingers, and there is nothing else. He goes round to the way they are, and out of the dark. */
  snap: 4.1, lit: [4.3, 4.7], over: [5, 6.5],
  says: [['again', 0.9], ['things', 6.7], ['closer', 11.2]] as readonly (readonly [LineId, number])[],
  acts: [
    [0, 'greeting', 'curious'], [2.9, 'hushing', 'knowing'], [4.9, 'upright', 'knowing'], [6.6, 'telling', 'intent'], [8.2, 'nobody', 'intent'],
    [9.7, 'holding', 'playful'], [11.1, 'holding', 'intent'], [12.4, 'waiting', 'curious'],
  ] as readonly (readonly [number, PoseId, LookId])[],
  blinks: [2.4, 5.7, 8, 9.9, 12],
  /** How far off he is: in the passage, in the dark, and once he has come nearer. */
  far: [2.15, 1.75, 1.32], comes: [9.8, 11.2],
  /** His hand comes up with nothing in it, and then there is a card. */
  hand: [9.7, 10.6], card: [10.5, 11.2],
  /** From here on it is for them to do something: `waits` until the finger goes up by itself, and `then` until it goes across. */
  asks: 12.6, waits: 7, then: 4,
  /** From the moment that the card is in two. The half that was let go, the other one; he draws back; and what he has to say to it. */
  cut: {
    flies: 1.5, drops: [1.5, 2.6], back: 0.16, folds: 1.5, says: 1, snap: 4.6, until: 5,
    acts: [[0, 'shrugging', 'lunging'], [0.9, 'waiting', 'curious'], [1.2, 'proud', 'playful'], [3.2, 'proud', 'warm'], [3.9, 'hushing', 'knowing']] as readonly (readonly [number, PoseId, LookId])[],
    blinks: [0.25, 3.1],
  },
  /** Where he holds it: to his right, up, and forward. */
  held: [0.17, 1.62, 0.32],
  /** How much is seen from top to bottom while he talks, and what light there is on him at the least where there is any. */
  talking: [50, 42], dim: 1,
} as const;
