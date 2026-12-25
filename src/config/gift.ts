import type { LineId } from './voice.ts';

/** The scene in the bathroom. Seconds from its beginning, metres, and radians. */
export const GIFT = {
  /** He is still there, in the glass within the glass. Then the mirror goes down, and the player turns round: nobody. */
  lower: 1.2, turn: [1.4, 3.2], back: [5.6, 7.3],
  /** The mirror comes up, and he is right behind. What is in the glass stops doing what they do, and looks at him. */
  raise: 7.1, there: 7.5, aside: [8.9, 9.7],
  /** They do not look in the glass any more. They turn round, and step back: he is there. */
  drop: 10.5, plain: 10.7, round: [10.9, 12.1],
  /** What is said, and when. */
  says: [['nobody', 3.4], ['who', 12.3], ['twice', 18], ['there', 23.2], ['wrong', 25.1], ['card', 31.6], ['forgot', 34.7], ['other', 37], ['done', 47.6], ['give', 51.8]] as readonly (readonly [LineId, number])[],
  /** Asked who he is, he bows. Later he laughs at them, a little. */
  bow: [15, 17.8], laugh: [25, 26.4],
  /** His hand comes up with nothing in it, and then there is a card. */
  hand: [29.7, 30.9], card: [30.7, 31.7], lean: [30.6, 32.4],
  /** Their eyes narrow on it: from when, until when, and to how many degrees from top to bottom. */
  gaze: [31.6, 33.6], blink: [44.6, 45.3], narrow: 27,
  /** And on what they have under one eye, and then on him. */
  peer: [46.4, 48], ease: [50.4, 51.1], closely: 30, face: [51.8, 54.2], unface: [56.3, 57], facing: 34,
  /** He turns it the other way up. The red goes black, and the ink runs down into a foot. */
  over: [38.4, 40.1], ink: [39.7, 42.3],
  /** It leaves the paper, and goes for the player's face. The paper is good for nothing now. */
  blank: [42.7, 44.4], flight: [42.8, 45.6], ash: [44.1, 45.7], letGo: [44.9, 46],
  /** They look for it in the mirror: a drop under one eye, that runs, and draws itself in. */
  look: 45.8, mark: [46.6, 50.2],
  /** They look at him over it, and he says the last of it. The mirror comes up between them, and he goes. It turns over and over, and is another one. */
  lowered: [50.5, 51.4], up: [56.4, 57.2], leave: 57.2, spin: [57.3, 59.9], end: 61.3,
  /** From the glass on the wall: where they stand to look in it, where they step back to, and how near they lean. He, behind them. */
  stand: 1.42, away: 2.06, near: 1.86, behind: 0.62, beside: -0.2,
  /** The hand mirror while it is all there is to see: how near, and turned towards whom. */
  close: { x: 0.004, y: 0.002, z: 0.2, wide: 0.176, turn: [0.045, -0.2, -0.02] },
  /** Nearer still, on the cheek. */
  cheek: { x: 0.012, y: -0.004, z: 0.155, wide: 0.13, turn: [0.09, -0.02, -0.02] },
  /** Down by their side, out of sight, while they talk. */
  down: [0.2, -0.42, -0.3],
  /** And while it changes. */
  shown: { at: [0.01, 0.004, -0.34], turn: [0, -0.06, 0], turns: 4 },
  /** How far that head turns, how far back he bows, and where he holds the card, from between his feet: to his right, up, and forward. */
  head: -0.6, room: 0.14, held: [0.13, 1.5, 0.47],
} as const;
