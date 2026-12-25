import type { LookId, PoseId } from '../entities/jester/acting.ts';
import type { LineId } from './voice.ts';

/** The scene in the bathroom. Seconds from its beginning, metres, and radians. */
export const GIFT = {
  /** He is still there, in the glass within the glass. A start, and they swing round to the glass on the wall: nobody. They look for him, and turn back slowly. */
  lower: 0.45, turn: 0.55, search: [1.7, 4.7], back: [5.2, 6.7],
  /** The mirror comes up, and he is right behind. What is in the glass stops doing what they do, and looks at him. */
  raise: 6.5, there: 6.9, aside: [8.5, 9.1],
  /** They do not look in the glass any more. They swing round again, and step back: nobody in the room, nobody on the wall. */
  drop: 10.35, plain: 10.45, round: 10.5, stepped: [10.5, 11.7],
  /** And when they have had time to see it, he leaps out of the glass on the wall, at them. From there on there is nothing else. */
  leap: [12.5, 12.82],
  /** How far over he goes, how far behind the glass his head is at first, and how near their eyes it gets. */
  lunge: { tilt: 1.22, from: 0.3, near: 0.24, rise: 0.12 },
  /** They turn round, and there is nobody and nothing. Then they hear him, back where they came from. */
  astray: [14.4, 16.2], hush: 17.2, heard: 17.45,
  /** He is there the other way up, and very near; and goes round to the way they are. */
  over: [19.9, 21.7], hang: 0.4, lit: [17.3, 17.75],
  /** How they swing round: how fast, and how much it goes past. */
  swing: { fast: 7.2, damp: 0.74 },
  /** What is said, and when. */
  says: [
    ['nobody', 2], ['dark', 14.1], ['listens', 17.2], ['who', 23], ['twice', 28.7], ['why', 34.1], ['called', 37.4], ['caller', 42.7], ['wants', 45.6], ['empty', 49.3], ['others', 52.3],
    ['card', 58.1], ['forgot', 61.2], ['other', 63.5], ['done', 74.1], ['give', 78.3], ['wake', 87.5],
  ] as readonly (readonly [LineId, number])[],
  /** Asked who he is, he bows. */
  bow: [25.7, 28.5],
  /** How he stands and moves his hands from each moment on, and what his face does. */
  acts: [
    [0, 'still', 'knowing'], [6.9, 'peering', 'curious'], [9.3, 'peering', 'knowing'], [12.4, 'lunging', 'lunging'], [13.5, 'hushing', 'curious'], [19.4, 'listening', 'curious'], [21.4, 'upright', 'knowing'], [25.4, 'still', 'warm'], [28.3, 'upright', 'knowing'],
    [28.8, 'two', 'playful'], [31.1, 'nobody', 'intent'], [33.6, 'waiting', 'curious'],
    [37.5, 'shrugging', 'knowing'], [39.2, 'calling', 'intent'], [42.2, 'listening', 'curious'],
    [45.4, 'telling', 'intent'], [46.9, 'pointing', 'grave'], [49, 'waiting', 'curious'],
    [52.2, 'me', 'sorry'], [53.8, 'nobody', 'grave'], [55.4, 'still', 'calm'],
    [56.5, 'covering', 'intent'], [57.6, 'offering', 'playful'], [59.7, 'holding', 'playful'], [60.9, 'waiting', 'curious'], [62.8, 'waiting', 'sorry'],
    [63.5, 'round', 'knowing'], [66.1, 'holding', 'intent'], [68.1, 'blowing', 'blow'], [70.6, 'proud', 'warm'],
    [76.5, 'proud', 'calm'], [78.1, 'taking', 'grave'], [80.4, 'giving', 'intent'], [82.1, 'giving', 'warm'], [83.7, 'upright', 'warm'], [88.6, 'closing', 'warm'],
  ] as readonly (readonly [number, PoseId, LookId])[],
  /** When he shuts his eyes for a moment. */
  blinks: [8.3, 20.9, 23.4, 25.1, 30.6, 34.3, 36.4, 40.9, 42.5, 44.6, 48.8, 51.2, 55.4, 57.8, 62.2, 65.1, 72.3, 77.8, 80.1, 82.9, 88.3],
  /** He shakes his head: nobody; no. */
  shakes: [[31.2, 33.1], [38.7, 39.7]],
  /** He comes nearer, to say what is not said aloud; and at the end, to shut their eyes. */
  nearer: [[45, 45.9], [49.2, 50.2]], last: 0.46,
  /** What the player's own face does in the mirrors: brows up, their inner ends, brows together, lips parted, their corners down; the eyes wide, and what is in the middle of them small. */
  feels: [
    [0, 0.5, 0.35, 0, 0.35, 0, 0.55, 0.5], [2, 0.2, 0.5, 0.35, 0, 0.35, 0.15, 0], [6.4, 0, 0.35, 0.45, 0, 0.3, 0, 0],
    [7.45, 0.75, 0.45, 0, 0.75, 0, 1, 1], [8.6, 0.55, 0.6, 0.1, 0.4, 0.25, 0.75, 0.9], [10.5, 0.5, 0.6, 0.1, 0.3, 0.2, 0.6, 0.6],
    [72.3, 0.1, 0.6, 0.55, 0.1, 0.4, 0.1, 0.2], [73.6, 0.6, 0.65, 0, 0.35, 0.15, 0.8, 0.7], [75.9, 0.25, 0.75, 0.35, 0.1, 0.5, 0.35, 0.3], [82.9, 0, 0.35, 0.25, 0, 0.2, 0.05, 0],
  ] as readonly (readonly [number, number, number, number, number, number, number, number])[],
  /** And when they blink: just before they see him, and once more, not believing it. */
  winks: [3.1, 5.6, 7.28, 9.35, 73.35, 75.8, 77.4, 83.5],
  /** His hand comes up with nothing in it, and then there is a card. */
  hand: [56.2, 57.4], card: [57.2, 58.2], lean: [57.1, 58.9],
  /** While he talks they look at his face, nearer and nearer. */
  talk: [17.5, 18.1], push: [28.7, 48], quiet: [55.9, 57.1], talking: [50, 34],
  /** Their eyes narrow on it: from when, until when, and to how many degrees from top to bottom. */
  gaze: [58.1, 60.1], blink: [71.1, 71.8], narrow: 27,
  /** He bends down to it to blow the ink off, and that they see. */
  blow: [68.1, 68.9], blown: [70, 70.9], puff: 44,
  /** And on what they have under one eye, and then on him. */
  peer: [72.9, 74.5], ease: [76.9, 77.6], closely: 30, face: [78.3, 80.7], unface: [82.8, 83.5], facing: 34,
  /** He turns it the other way up. The red goes black, and the ink runs down into a foot. */
  turned: [64.9, 66.6], ink: [66.2, 68.8],
  /** It leaves the paper, and goes for the player's face. The paper is good for nothing now. */
  blank: [69.2, 70.9], flight: [69.3, 72.1], ash: [70.6, 72.2], letGo: [71.4, 72.5],
  /** They look for it in the mirror: a drop under one eye, that runs, and draws itself in. */
  look: 72.3, mark: [73.1, 76.7],
  /** They look at him over it, and he says the last of it. The mirror comes up between them. It turns over and over, and is another one. */
  lowered: [77, 77.9], up: [82.9, 83.7], leave: 83.7, spin: [83.8, 86.4],
  /** Behind it he is nearer than he was. He puts a hand over their eyes. */
  again: [86.6, 87.4], cover: [90.2, 91.2],
  /** From there on it is in `waking`. */
  floor: 92.2,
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
