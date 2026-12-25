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
  /** How they swing round: how fast, and how much it goes past. */
  swing: { fast: 7.2, damp: 0.74 },
  /** What is said, and when. */
  says: [['nobody', 2], ['who', 12.3], ['twice', 18], ['there', 23.2], ['wrong', 25.1], ['card', 31.6], ['forgot', 34.7], ['other', 37], ['done', 47.6], ['give', 51.8]] as readonly (readonly [LineId, number])[],
  /** Asked who he is, he bows. */
  bow: [15, 17.8],
  /** How he stands and moves his hands from each moment on, and what his face does. */
  acts: [
    [0, 'still', 'knowing'], [6.9, 'peering', 'curious'], [9.3, 'peering', 'knowing'], [10.45, 'peering', 'curious'], [12.9, 'upright', 'calm'], [14.6, 'still', 'warm'], [17.6, 'upright', 'knowing'],
    [18.1, 'two', 'playful'], [20.4, 'nobody', 'intent'], [22.7, 'listening', 'curious'],
    [25, 'me', 'warm'], [27.1, 'yonder', 'knowing'], [29.3, 'still', 'calm'],
    [30, 'covering', 'intent'], [31.1, 'offering', 'playful'], [34.4, 'waiting', 'curious'], [36.3, 'waiting', 'sorry'],
    [37, 'round', 'knowing'], [39.6, 'offering', 'intent'], [41.6, 'blowing', 'blow'], [44.1, 'proud', 'warm'],
    [50, 'proud', 'calm'], [51.6, 'taking', 'grave'], [53.9, 'giving', 'intent'], [55.6, 'giving', 'warm'], [56.3, 'farewell', 'knowing'],
  ] as readonly (readonly [number, PoseId, LookId])[],
  /** When he shuts his eyes for a moment. */
  blinks: [8.3, 11.9, 14.4, 19.9, 23.6, 24.9, 28.9, 31.3, 35.7, 38.6, 45.8, 51.3, 53.6, 56.4],
  /** He shakes his head: nobody. */
  shake: [20.5, 22.4],
  /** What the player's own face does in the mirrors: brows up, their inner ends, brows together, lips parted, their corners down; the eyes wide, and what is in the middle of them small. */
  feels: [
    [0, 0.5, 0.35, 0, 0.35, 0, 0.55, 0.5], [2, 0.2, 0.5, 0.35, 0, 0.35, 0.15, 0], [6.4, 0, 0.35, 0.45, 0, 0.3, 0, 0],
    [7.45, 0.75, 0.45, 0, 0.75, 0, 1, 1], [8.6, 0.55, 0.6, 0.1, 0.4, 0.25, 0.75, 0.9], [10.5, 0.5, 0.6, 0.1, 0.3, 0.2, 0.6, 0.6],
    [45.8, 0.1, 0.6, 0.55, 0.1, 0.4, 0.1, 0.2], [47.1, 0.6, 0.65, 0, 0.35, 0.15, 0.8, 0.7], [49.4, 0.25, 0.75, 0.35, 0.1, 0.5, 0.35, 0.3], [56.4, 0, 0.35, 0.25, 0, 0.2, 0.05, 0],
  ] as readonly (readonly [number, number, number, number, number, number, number, number])[],
  /** And when they blink: just before they see him, and once more, not believing it. */
  winks: [3.1, 5.6, 7.28, 9.35, 46.85, 49.3, 50.9, 57],
  /** His hand comes up with nothing in it, and then there is a card. */
  hand: [29.7, 30.9], card: [30.7, 31.7], lean: [30.6, 32.4],
  /** While he talks they look at his face, nearer and nearer. */
  talk: [12.6, 14.6], push: [18, 28.5], hush: [29.4, 30.6], talking: [44, 34],
  /** Their eyes narrow on it: from when, until when, and to how many degrees from top to bottom. */
  gaze: [31.6, 33.6], blink: [44.6, 45.3], narrow: 27,
  /** He bends down to it to blow the ink off, and that they see. */
  blow: [41.6, 42.4], blown: [43.5, 44.4], puff: 44,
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
