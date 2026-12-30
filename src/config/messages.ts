import type { StringId } from './strings.ts';

/**
 * What somebody has written, and where. Nobody is ever seen writing, and nothing says who it is.
 *
 * `how` is what it takes to read it: `plain` eyes, the light of the `torch`, or a `lens` (film, the
 * binoculars, the pocket mirror). `from` is a point in the room and `yaw` the way to the wall from
 * there: whatever is met first is what it is written on. `y` is above the floor.
 */
export interface MessageSpec {
  zone: 'hills' | 'lab' | 'forest' | 'corridor' | 'school';
  how: 'plain' | 'torch' | 'lens';
  /** What it says at first, and once it has been read and left alone. A number is that many strokes, crossed in fives. */
  says: StringId | 'count';
  then?: StringId;
  from: readonly [number, number];
  floor: 'house' | 'sign' | 'upper' | 'cellar' | 'lab' | 'hollow' | 'corridor' | 'school' | 'storey';
  yaw: number; y: number; width: number;
  ink?: 'chalk' | 'pencil';
  /** Written for the mirror, back to front. */
  mirrored?: boolean;
  /** Only there after somebody has been in this place, and left it. */
  after?: string;
}

const N = Math.PI, E = Math.PI / 2, W = -E;

/** Those of the house are for the mirror, which is the one thing to be found in it: back to front, so that it puts them right. */
export const MESSAGES = {
  hall: { zone: 'hills', how: 'lens', says: 'msgCount', then: 'msgWrong', from: [0, -2.8], floor: 'house', yaw: E, y: 1.42, width: 1.1, ink: 'pencil', mirrored: true },
  stairs: { zone: 'hills', how: 'lens', says: 'msgNobody', then: 'msgTold', from: [2, -4.4], floor: 'house', yaw: N, y: 0.7, width: 1.5, ink: 'pencil', mirrored: true },
  cellar: { zone: 'hills', how: 'plain', says: 'count', from: [2.2, -2], floor: 'cellar', yaw: N, y: 1.3, width: 0.8, ink: 'chalk' },
  bedroom: { zone: 'hills', how: 'lens', says: 'msgNotHere', from: [-2, -3.2], floor: 'upper', yaw: E, y: 1.45, width: 1.7, ink: 'pencil', mirrored: true },
  bathroom: { zone: 'hills', how: 'lens', says: 'msgBefore', from: [2.5, -2.7], floor: 'upper', yaw: W, y: 1.6, width: 1.4, ink: 'pencil', mirrored: true },
  /** On the front of the house, for whoever turns their back on it. */
  front: { zone: 'hills', how: 'lens', says: 'msgSmall', from: [0, 9], floor: 'house', yaw: N, y: 3.55, width: 3.4, ink: 'pencil', mirrored: true },
  /** By the blue door, for whoever has tried it. */
  under: { zone: 'hills', how: 'plain', says: 'msgUnder', from: [2, -2.35], floor: 'cellar', yaw: W, y: 1.35, width: 0.95, ink: 'chalk' },
  // Under the cellar. In the room of the first, and in that of the last, for whoever holds a mirror up in there.
  eye: { zone: 'lab', how: 'plain', says: 'msgEye', from: [5.2, 29.6], floor: 'hollow', yaw: W, y: 1.5, width: 0.95, ink: 'pencil' },
  back: { zone: 'lab', how: 'lens', says: 'msgBack', from: [23.7, 28.4], floor: 'hollow', yaw: N, y: 2.38, width: 1.5, ink: 'pencil', mirrored: true },
  /** On the way out, before the stairs. */
  stop: { zone: 'lab', how: 'plain', says: 'msgStop', then: 'msgStopped', from: [-39.6, 4], floor: 'lab', yaw: 0, y: 1.42, width: 1, ink: 'chalk' },
  // What came before: the hall that turns into a school, and the school. Put away.
  photo: { zone: 'corridor', how: 'lens', says: 'msgYou', from: [-12.5, 5.2], floor: 'corridor', yaw: N, y: 1.5, width: 1.1, ink: 'pencil' },
  quiet: { zone: 'corridor', how: 'torch', says: 'msgQuiet', then: 'msgTold', from: [-20.1, 5.2], floor: 'corridor', yaw: N, y: 1.5, width: 0.95, ink: 'pencil' },
  corner: { zone: 'corridor', how: 'torch', says: 'msgTurn', from: [-44, 5.2], floor: 'corridor', yaw: W, y: 1.75, width: 1.5, ink: 'pencil' },
  first: { zone: 'corridor', how: 'lens', says: 'msgOnly', then: 'msgTwo', from: [-45, 32], floor: 'corridor', yaw: E, y: 1.8, width: 2.2 },
  last: { zone: 'corridor', how: 'plain', says: 'msgNever', from: [-45, 34.5], floor: 'corridor', yaw: W, y: 1.5, width: 1, ink: 'pencil', after: 'corridor:school' },
  /** On the board, for the whole class. */
  board: { zone: 'corridor', how: 'plain', says: 'msgMissing', then: 'msgSit', from: [-39, 18], floor: 'corridor', yaw: N, y: 1.55, width: 2.4 },
  late: { zone: 'corridor', how: 'torch', says: 'msgLate', from: [-42.4, 19.4], floor: 'corridor', yaw: W, y: 1.5, width: 0.9, ink: 'pencil' },
  // In the school.
  way: { zone: 'school', how: 'plain', says: 'msgWay', from: [-49, 38.7], floor: 'school', yaw: W, y: 1.5, width: 1, ink: 'pencil' },
  hill: { zone: 'school', how: 'plain', says: 'msgHill', from: [-45, 47.2], floor: 'school', yaw: 0, y: 0.62, width: 1.05, ink: 'pencil' },
  pegs: { zone: 'school', how: 'torch', says: 'msgFewer', from: [-55, 52.1], floor: 'school', yaw: W, y: 1.95, width: 1.1, ink: 'pencil' },
  yours: { zone: 'school', how: 'torch', says: 'msgYours', from: [-46.4, 74.6], floor: 'school', yaw: 0, y: 0.92, width: 0.9, ink: 'pencil' },
  /** High up, for whoever is on the stage. */
  looking: { zone: 'school', how: 'lens', says: 'msgLooking', then: 'msgTold', from: [-31, 55.8], floor: 'school', yaw: W, y: 3.7, width: 3.2, ink: 'pencil' },
  /** Where somebody has slept, for whoever looks at it the other way round. */
  mine: { zone: 'school', how: 'lens', says: 'msgMine', from: [-41.4, 43.2], floor: 'storey', yaw: E, y: 1.62, width: 1.5, ink: 'chalk', mirrored: true },
  /** Out on the lawn, behind what is written on boards, for whoever goes round it. */
  sign: { zone: 'hills', how: 'plain', says: 'msgSign', from: [-1.5, 90], floor: 'sign', yaw: 0, y: 1.52, width: 1.3, ink: 'chalk' },
} as const satisfies Record<string, MessageSpec>;
export type MessageId = keyof typeof MESSAGES;

/** How near one has to be to have read it (times its width), how long it is left before it changes, and before a rubbed out one is answered. */
export const READING = { near: 4.5, changes: 70, away: 11, answer: 45 } as const;
