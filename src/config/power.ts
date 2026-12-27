import type { Grip } from '../player/arm.ts';

/** What the player can do with the first finger of their right hand. Seconds, metres and radians, seen from the eye. */
export const POWER = {
  /** The hand comes up, the ink runs to the tip of the finger, and the cards come out of it, one after another. */
  raise: 9, ink: [0.05, 0.28], first: 0.16, every: 0.022, opens: 0.3,
  /** From when on it gives things back, and for how long; and once it has, for how much longer at the least. */
  ready: 0.34, lasts: 4, more: 1.6,
  /** They go back into the finger. */
  folds: 0.32,
  /** The wheel: how many, where its middle is, how far from there each one is, how large, and how much it is turned like a blade. */
  cards: 13, at: [0.012, 0.004, -0.56], round: 0.142, size: 0.62, blade: 0.42, turns: 0.55,
  /** When something meets it: a push forwards, all of them turned over in a wave, and what is stamped in the middle. */
  struck: { ahead: 0.09, wave: 0.16, over: 0.24, faster: 11, stamp: 0.55 },
} as const;

/**
 * And by hand, once they have been told: the wheel closes along the finger into a horn, thirteen cards long, and goes once
 * across whoever is near. Seconds since it was asked for: drawn back, let go, done, and all of it a wheel again. While it does, nothing is given back.
 */
export const CUT = {
  drawn: 0.15, done: 0.34, held: 0.44, again: 0.8,
  /** When it is through whoever is there; for how long it then sticks, and how much slower it goes. */
  bites: 0.235, sticks: 0.09, slow: 0.12,
  /** The next one can be asked for from here on, goes the other way, and does so much more. */
  next: 0.3, row: 0.25,
  /** From how near their skin, and how far to the side of where they look, as the cosine of it. */
  reach: 1.9, wide: 0.55,
  /** The horn: how long, how much it curves, and how large its cards are at the finger and at the point. */
  long: 0.34, curve: 0.2, size: [0.7, 0.2], lean: 0.95,
  /** The hand from one side to the other, and how far round the finger goes. */
  path: [[0.2, -0.07, -0.42], [0.07, -0.1, -0.56], [-0.13, -0.15, -0.44]], round: [-0.75, 1.5], tip: -0.45,
  /** How long the light stays in the air behind it. */
  trail: 0.13,
} as const;

/** The back of the hand to the eyes, and only that finger straight. */
export const POINT: { at: readonly [number, number, number]; turn: readonly [number, number, number]; from: readonly [number, number, number]; turned: readonly [number, number, number]; grip: Grip } = {
  at: [0.105, -0.135, -0.33], turn: [-0.42, 0.12, 0.34], from: [0.2, -0.42, -0.2], turned: [-1.1, 0.5, -0.2],
  grip: { at: [0, 0, 0], palm: [0, 0, -1], fingers: [0, 1, 0], bends: [[0.04, 0.07, 0.05], [1.25, 1.5, 0.95], [1.3, 1.5, 0.95], [1.3, 1.45, 0.95]], thumb: [0.1, -0.2, 0.55, 0.6] },
};
