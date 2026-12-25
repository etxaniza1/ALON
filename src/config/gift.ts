/** The scene in the bathroom. Seconds from its beginning, metres, and radians. */
export const GIFT = {
  /** He is still there, in the glass within the glass. Then the mirror goes down, and the player turns round: nobody. */
  lower: 1.5, turn: [1.7, 3.5], back: [5, 6.7],
  /** The mirror comes up, and he is right behind. */
  raise: 6.5, there: 6.9,
  /** What is in the glass stops doing what they do, and looks at him. */
  aside: [9.1, 10.1], bow: 10.2,
  /** The card: before his chest, over the shoulder, turning, and under the eye. */
  card: 12.4, leaves: 13.4, lands: 17.2, gone: 17.7,
  /** The one in the glass looks back at them in time for it. He laughs, and nothing is heard. Then he is not there. */
  ahead: [14.7, 15.7], laugh: 18.3, leave: 20.6,
  /** The mirror turns over and over, and is another one. */
  spin: [21.4, 24], end: 25.4,
  /** Where they stand, from the glass on the wall, and he behind them. */
  stand: 1.42, behind: 0.62, beside: -0.2,
  /** The hand mirror while it is all there is to see: how near, and turned towards whom. */
  close: { x: 0.004, y: 0.002, z: 0.2, wide: 0.176, turn: [0.045, -0.2, -0.02] },
  /** And while it changes. */
  shown: { at: [0.01, 0.004, -0.34], turn: [0, -0.06, 0], turns: 4 },
  /** How far that head turns, how far back he bows, and where the card is first seen, from between his feet. */
  head: -0.6, room: 0.34, held: [0.03, 1.47, 0.3],
} as const;
