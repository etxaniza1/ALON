import type { LookId, PoseId } from '../entities/jester/acting.ts';
import type { LineId } from './voice.ts';

/** The scene in the bathroom. Seconds from its beginning, metres, and radians. */
export const GIFT = {
  /** He is there, in the glass within the glass, and they do not move until they have understood it. A start, and they swing round to the glass on the wall: nobody. They look for him, and turn back. */
  lower: 2.2, turn: 2.3, search: [3.2, 5], back: [5.1, 6.4],
  /** How much nearer the mirror comes that first time. */
  nears: 0.3,
  /** And how far to the right of the middle of it he is then (-1, its edge). */
  framed: -0.2,
  /** The mirror comes up, and he is right behind. What is in the glass stops doing what they do, and looks at him. Hardly a moment, and they swing round. */
  raise: 6.2, there: 6.55, aside: [7.1, 7.4],
  drop: 7.8, plain: 7.9, round: 7.95, stepped: [7.95, 8.8],
  /** And when they have had time to see it, he leaps out of the glass on the wall, at them. From there on there is nothing else. */
  leap: [9.1, 9.42],
  /** How far over he goes, how far behind the glass his head is at first, and how near their eyes it gets. */
  lunge: { tilt: 1.22, from: 0.3, near: 0.24, rise: 0.12 },
  /** They turn round, and there is nobody and nothing. Then they hear him, back where they came from. */
  astray: [11, 12.8], hush: 13.8, heard: 14.05,
  /** He is there the other way up, and very near; and goes round to the way they are. */
  over: [16.5, 18.3], hang: 0.4, lit: [13.9, 14.35],
  /** How they swing round: how fast, and how much it goes past. */
  swing: { fast: 7.2, damp: 0.74 },
  /** What is said, and when. */
  says: [
    ['nobody', 3.3], ['dark', 10.7], ['listens', 13.8], ['who', 19.6], ['twice', 26.2], ['why', 31.6], ['called', 34.9], ['caller', 40.2], ['wants', 43.1], ['empty', 46.8], ['others', 49.8],
    ['card', 55.6], ['forgot', 58.7], ['other', 61], ['done', 71.6], ['give', 75.8], ['wake', 85],
  ] as readonly (readonly [LineId, number])[],
  /** Asked who he is, he bows: all of it, and from down there he looks up at them. */
  bow: [22.3, 25.9], glance: 24.35, slow: 0.62,
  /** How he stands and moves his hands from each moment on, and what his face does. */
  acts: [
    [0, 'still', 'knowing'], [6.5, 'peering', 'curious'], [7.45, 'peering', 'knowing'], [9, 'lunging', 'lunging'], [10.1, 'hushing', 'curious'], [16, 'listening', 'curious'], [18, 'upright', 'knowing'], [22.3, 'gathering', 'warm'], [23.05, 'bowing', 'warm'], [24.35, 'lookingup', 'curious'], [25.35, 'upright', 'knowing'],
    [26.3, 'two', 'playful'], [28.6, 'nobody', 'intent'], [31.1, 'waiting', 'curious'],
    [35, 'shrugging', 'knowing'], [36.7, 'calling', 'intent'], [39.7, 'listening', 'curious'],
    [42.9, 'telling', 'intent'], [44.4, 'pointing', 'grave'], [46.5, 'waiting', 'curious'],
    [49.7, 'me', 'sorry'], [51.3, 'nobody', 'grave'], [52.9, 'still', 'calm'],
    [54, 'covering', 'intent'], [55.1, 'offering', 'playful'], [57.2, 'holding', 'playful'], [58.4, 'waiting', 'curious'], [60.3, 'waiting', 'sorry'],
    [61, 'round', 'knowing'], [63.6, 'holding', 'intent'], [65.6, 'blowing', 'blow'], [68.1, 'proud', 'warm'],
    [74, 'proud', 'calm'], [75.6, 'taking', 'grave'], [77.9, 'giving', 'intent'], [79.5, 'holding', 'playful'], [81, 'holding', 'intent'], [82, 'holding', 'curious'], [82.9, 'holding', 'warm'], [84.2, 'upright', 'warm'], [86.1, 'closing', 'warm'],
  ] as readonly (readonly [number, PoseId, LookId])[],
  /** When he shuts his eyes for a moment. */
  blinks: [7.3, 17.5, 20, 21.7, 28.1, 31.8, 33.9, 38.4, 40, 42.1, 46.3, 48.7, 52.9, 55.3, 59.7, 62.6, 69.8, 75.3, 77.6, 80.4, 85.8],
  /** He shakes his head: nobody; no. */
  shakes: [[28.7, 30.6], [36.2, 37.2]],
  /** He comes nearer, to say what is not said aloud; and at the end, to shut their eyes. */
  nearer: [[42.5, 43.4], [46.7, 47.7]], last: 0.46,
  /** What the player's own face does in the mirrors: brows up, their inner ends, brows together, lips parted, their corners down; the eyes wide, and what is in the middle of them small. */
  feels: [
    [0, 0.5, 0.35, 0, 0.35, 0, 0.55, 0.5], [1.9, 0.65, 0.4, 0, 0.55, 0, 0.8, 0.7], [3, 0.2, 0.5, 0.35, 0, 0.35, 0.15, 0], [6, 0, 0.35, 0.45, 0, 0.3, 0, 0],
    [6.85, 0.75, 0.45, 0, 0.75, 0, 1, 1], [80, 0, 0.35, 0.25, 0, 0.2, 0.05, 0],
  ] as readonly (readonly [number, number, number, number, number, number, number, number])[],
  /** And when they blink: just before they see him, and at the end. */
  winks: [6.7, 84.6],
  /** His hand comes up with nothing in it, and then there is a card. */
  hand: [53.7, 54.9], card: [54.7, 55.7], lean: [54.6, 56.4],
  /** While he talks they look at his face, nearer and nearer. */
  talk: [14.1, 14.7], push: [26.2, 45.5], quiet: [53.4, 54.6], talking: [50, 34],
  /** Their eyes narrow on it: from when, until when, and to how many degrees from top to bottom. */
  gaze: [55.6, 57.6], blink: [68.6, 69.3], narrow: 27,
  /** He bends down to it to blow the ink off, and that they see. */
  blow: [65.6, 66.4], blown: [67.5, 68.4], puff: 44,
  /** And then on him. */
  face: [75.8, 78.2], unface: [80, 80.9], facing: 34,
  /** He turns it the other way up. The red goes black, and the heart grows three points with a bell on each. */
  turned: [62.4, 64.1], ink: [63.7, 66.3],
  /** It leaves the paper, and goes for the player. The paper is good for nothing now. */
  blank: [66.7, 68.4], flight: [66.8, 69.6], ash: [68.1, 69.7], letGo: [68.9, 70],
  /** They have put their hand up between it and them. It goes in over the first knuckle, and from there on to the middle of the hand. */
  bare: [67.3, 68.7], mark: [69.35, 72], tattoo: [71.5, 74.1],
  /** They look at him over it, and he says the last of it. */
  lowered: [74.7, 75.7],
  /**
   * And he shows them. Another card in his hand, and he throws it. Their own finger goes up before they know; it meets what has come
   * out of there, and goes back; he catches it, and folds it away. Then theirs goes back too.
   */
  toss: { hand: [79.5, 80.3], shown: [80.2, 80.8], up: 81.25, thrown: 81.4, meets: 81.98, back: 82.4, fold: 82.85, away: [83.7, 84.1], down: [83.9, 84.6] },
  /** How far from their eyes it meets them, and how far his hand draws back and goes forward. */
  meet: { far: 0.62, draw: 0.07, flick: 0.17 },
  /** He comes nearer, and puts a hand over their eyes. */
  comes: [84.5, 86.1], cover: [87.7, 88.7],
  /** From there on it is in `waking`. */
  floor: 89.7,
  /** From the glass on the wall: where they stand to look in it, where they step back to, and how near they lean. He, behind them. */
  stand: 1.42, away: 2.06, near: 1.86, behind: 0.62, beside: -0.2,
  /** The hand mirror while it is all there is to see: how near, and turned towards whom. */
  close: { x: 0.004, y: 0.002, z: 0.2, wide: 0.176, turn: [0.045, -0.2, -0.02] },
  /** Down by their side, out of sight, from then on. */
  down: [0.2, -0.42, -0.3],
  /** How far that head turns, how far back he bows, and where he holds the card, from between his feet: to his right, up, and forward. */
  head: -0.6, room: 0.3, held: [0.13, 1.55, 0.47],
  /** What little light there is where there is nothing. It is only for him. */
  light: [1.75, 1.66, 1.6],
} as const;

/** Afterwards: on their back on the floor of that bathroom, and up. In seconds of the first time that they woke up, which their body knows how to do. */
export const WAKING = {
  from: 6.3, until: 18.9,
  /** Where they will be standing, and facing the window over the bath. */
  at: { x: 3.35, z: -2 }, yaw: -Math.PI / 2,
  /** Seconds, height of the eyes over the floor, pitch, yaw and roll. */
  keys: [
    [0, 0.12, 1.15, 0.3, 0.14], [8, 0.12, 1.15, 0.3, 0.14], [9.6, 0.13, 0.9, 0.05, -0.05], [10.6, 0.17, 0.62, -0.04, -0.03],
    [12.9, 0.76, 0.3, 0.05, 0.04], [14.2, 0.8, -0.5, 0.02, 0], [15.7, 1.25, -0.12, 0, -0.02], [16.9, 1.6, 0, 0, -0.01], [18.9, 1.6, 0.03, 0, 0],
  ] as readonly (readonly [number, number, number, number, number])[],
  /** How open the eyes are. */
  lids: [[0, 0], [7.3, 0], [7.9, 0.35], [8.3, 0.04], [8.8, 0.04], [9.5, 0.8], [9.8, 0.65], [10.4, 1], [11.6, 1], [11.7, 0.1], [11.9, 1]] as readonly (readonly [number, number])[],
} as const;
