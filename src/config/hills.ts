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
  /** `size`: times that of the model, whose steps are in tools/blender/hints/far.py. */
  stair: { at: -0.62, away: 3300, size: 100 },
} as const;
