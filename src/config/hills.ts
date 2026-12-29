/** What stands about in The Hills, and what is seen from there and cannot be reached. Metres and seconds. */
export const HINTS = {
  /** Plates on the sign, from the one that shows: how far one is lifted, how fast, and how long all of them stay up. */
  plates: { says: ['1', '5', '2,914'], up: 2.5, quick: 5, stays: 9 },
  /** The number on the post by the house. The next ones to the east have the next numbers. */
  post: 4108,
  /** How far one gets with the thing at one's ear, how long it rings and how often, and when somebody is heard. */
  phone: { cord: 2.6, rings: 9, every: 4.2, speaks: 1.9, over: 7.5 },
  /** Sitting out on the lawn for so long, something comes on in the house. */
  chair: 7,
} as const;

/** Beyond the last hill. All of it goes with whoever looks: it is never any nearer. Directions are from north, towards the east, in radians. */
export const HORIZON = {
  hills: { near: 1500, from: 2350, to: 4050 },
  stair: { at: -0.62, away: 3300, wide: 95, steps: 23, rise: 34, tread: 27, /** So many of the last were never joined to the rest. */ loose: 2 },
  /** Two rows of the same house, each less finished than the one before. `size`: times that of the one there is. */
  town: { at: 0.74, away: 2520, rows: 2, each: 10, apart: 100, deep: 250, size: 6 },
  /** At night there is somebody in one of them. How straight at it one has to look (radians) and for how long, and how long until there is a light in another. */
  window: { near: 0.085, seen: 2.6, again: [35, 70] as const },
} as const;
