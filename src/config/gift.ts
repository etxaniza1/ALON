import type { LookId, PoseId } from '../entities/jester/acting.ts';
import type { LineId } from './voice.ts';

/** The scene in the bathroom. Seconds from its beginning, metres, and radians. */
export const GIFT = {
  /** He is still there, in the glass within the glass. A start, and they swing round to the glass on the wall: nobody. They look for him, and turn back slowly. */
  lower: 0.45, turn: 0.55, search: [1.7, 4.7], back: [5.2, 6.7],
  /** The mirror comes up, and he is right behind. What is in the glass stops doing what they do, and looks at him. */
  raise: 6.5, there: 6.9, aside: [8.5, 9.1],
  /** They do not look in the glass any more. They swing round again, and step back: he is there. */
  drop: 10.35, plain: 10.45, round: 10.5, stepped: [10.5, 11.7],
  /**
   * What they find there: a spade of ink on the glass that runs, falls to the floor and gathers. He gets up out of
   * it, turning, all black; opens his arms, and what is left of it on him is flung off or runs down. Only then his eyes.
   */
  blot: [10.45, 10.95], pour: [11.1, 12.4], pool: [11.6, 12.7], rise: [12.5, 14.1], deep: 2.12, whirl: 2.7, flung: 14.05, dries: [13.3, 15], eyes: [14.45, 14.65], drained: [13.9, 15.2],
  /** How they swing round: how fast, and how much it goes past. */
  swing: { fast: 7.2, damp: 0.74 },
  /** What is said, and when. */
  says: [['nobody', 2], ['who', 15.1], ['twice', 20.8], ['there', 26], ['wrong', 27.9], ['card', 34.4], ['forgot', 37.5], ['other', 39.8], ['done', 50.4], ['give', 54.6]] as readonly (readonly [LineId, number])[],
  /** Asked who he is, he bows. */
  bow: [17.8, 20.6],
  /** How he stands and moves his hands from each moment on, and what his face does. */
  acts: [
    [0, 'still', 'knowing'], [6.9, 'peering', 'curious'], [9.3, 'peering', 'knowing'], [10.45, 'folded', 'calm'], [13.75, 'unfolded', 'playful'], [15.1, 'peering', 'curious'], [15.8, 'upright', 'calm'], [17.4, 'still', 'warm'], [20.4, 'upright', 'knowing'],
    [20.9, 'two', 'playful'], [23.2, 'nobody', 'intent'], [25.5, 'listening', 'curious'],
    [27.8, 'me', 'warm'], [29.9, 'yonder', 'knowing'], [32.1, 'still', 'calm'],
    [32.8, 'covering', 'intent'], [33.9, 'offering', 'playful'], [36, 'holding', 'playful'], [37.2, 'waiting', 'curious'], [39.1, 'waiting', 'sorry'],
    [39.8, 'round', 'knowing'], [42.4, 'holding', 'intent'], [44.4, 'blowing', 'blow'], [46.9, 'proud', 'warm'],
    [52.8, 'proud', 'calm'], [54.4, 'taking', 'grave'], [56.7, 'giving', 'intent'], [58.4, 'giving', 'warm'], [59.1, 'farewell', 'knowing'],
  ] as readonly (readonly [number, PoseId, LookId])[],
  /** When he shuts his eyes for a moment. */
  blinks: [8.3, 15.5, 17.2, 22.7, 26.4, 27.7, 31.7, 34.1, 38.5, 41.4, 48.6, 54.1, 56.4, 59.2],
  /** He shakes his head: nobody. */
  shake: [23.3, 25.2],
  /** What the player's own face does in the mirrors: brows up, their inner ends, brows together, lips parted, their corners down; the eyes wide, and what is in the middle of them small. */
  feels: [
    [0, 0.5, 0.35, 0, 0.35, 0, 0.55, 0.5], [2, 0.2, 0.5, 0.35, 0, 0.35, 0.15, 0], [6.4, 0, 0.35, 0.45, 0, 0.3, 0, 0],
    [7.45, 0.75, 0.45, 0, 0.75, 0, 1, 1], [8.6, 0.55, 0.6, 0.1, 0.4, 0.25, 0.75, 0.9], [10.5, 0.5, 0.6, 0.1, 0.3, 0.2, 0.6, 0.6],
    [48.6, 0.1, 0.6, 0.55, 0.1, 0.4, 0.1, 0.2], [49.9, 0.6, 0.65, 0, 0.35, 0.15, 0.8, 0.7], [52.2, 0.25, 0.75, 0.35, 0.1, 0.5, 0.35, 0.3], [59.2, 0, 0.35, 0.25, 0, 0.2, 0.05, 0],
  ] as readonly (readonly [number, number, number, number, number, number, number, number])[],
  /** And when they blink: just before they see him, and once more, not believing it. */
  winks: [3.1, 5.6, 7.28, 9.35, 49.65, 52.1, 53.7, 59.8],
  /** His hand comes up with nothing in it, and then there is a card. */
  hand: [32.5, 33.7], card: [33.5, 34.5], lean: [33.4, 35.2],
  /** While he talks they look at his face, nearer and nearer. */
  talk: [15.4, 17.4], push: [20.8, 31.3], hush: [32.2, 33.4], talking: [44, 34],
  /** Their eyes narrow on it: from when, until when, and to how many degrees from top to bottom. */
  gaze: [34.4, 36.4], blink: [47.4, 48.1], narrow: 27,
  /** He bends down to it to blow the ink off, and that they see. */
  blow: [44.4, 45.2], blown: [46.3, 47.2], puff: 44,
  /** And on what they have under one eye, and then on him. */
  peer: [49.2, 50.8], ease: [53.2, 53.9], closely: 30, face: [54.6, 57], unface: [59.1, 59.8], facing: 34,
  /** He turns it the other way up. The red goes black, and the ink runs down into a foot. */
  over: [41.2, 42.9], ink: [42.5, 45.1],
  /** It leaves the paper, and goes for the player's face. The paper is good for nothing now. */
  blank: [45.5, 47.2], flight: [45.6, 48.4], ash: [46.9, 48.5], letGo: [47.7, 48.8],
  /** They look for it in the mirror: a drop under one eye, that runs, and draws itself in. */
  look: 48.6, mark: [49.4, 53],
  /** They look at him over it, and he says the last of it. The mirror comes up between them, and he goes. It turns over and over, and is another one. */
  lowered: [53.3, 54.2], up: [59.2, 60], leave: 60, spin: [60.1, 62.7], end: 64.1,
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
  head: -0.6, room: 0.14, held: [0.13, 1.55, 0.47],
} as const;
