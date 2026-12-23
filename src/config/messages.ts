import type { StringId } from './strings.ts';

/**
 * What somebody has written, and where. Nobody is ever seen writing, and nothing says who it is.
 *
 * `how` is what it takes to read it: `plain` eyes, the light of the `torch`, or a `lens` (film, the
 * binoculars, the pocket mirror). `from` is a point in the room and `yaw` the way to the wall from
 * there: whatever is met first is what it is written on. `y` is above the floor.
 */
export interface MessageSpec {
  zone: 'hills' | 'burrows';
  how: 'plain' | 'torch' | 'lens';
  /** What it says at first, and once it has been read and left alone. A number is that many strokes, crossed in fives. */
  says: StringId | 'count';
  then?: StringId;
  from: readonly [number, number];
  floor: 'house' | 'cellar' | 'dens';
  yaw: number; y: number; width: number;
  ink?: 'chalk' | 'pencil';
  /** Written for the mirror, back to front. */
  mirrored?: boolean;
  /** Only there after somebody has been in this place, and left it. */
  after?: string;
}

const N = Math.PI, E = Math.PI / 2, S = 0, W = -E;

export const MESSAGES = {
  hall: { zone: 'hills', how: 'torch', says: 'msgCount', then: 'msgWrong', from: [0, -2.8], floor: 'house', yaw: E, y: 1.42, width: 1.1, ink: 'pencil' },
  stairs: { zone: 'hills', how: 'torch', says: 'msgNobody', then: 'msgTold', from: [2.9, -4.4], floor: 'house', yaw: N, y: 0.3, width: 1.7, ink: 'pencil' },
  cellar: { zone: 'hills', how: 'plain', says: 'count', from: [2.2, -2], floor: 'cellar', yaw: N, y: 1.3, width: 0.8, ink: 'chalk' },
  bedroom: { zone: 'hills', how: 'lens', says: 'msgNotHere', from: [-2, -3.2], floor: 'house', yaw: E, y: 1.45, width: 1.7, ink: 'pencil' },
  bathroom: { zone: 'hills', how: 'lens', says: 'msgBefore', from: [2.5, -2.7], floor: 'house', yaw: W, y: 1.6, width: 1.4, ink: 'pencil', mirrored: true },
  /** On the front of the house, for whoever looks at it from the hill with good lenses. */
  front: { zone: 'hills', how: 'lens', says: 'msgSmall', from: [0, 9], floor: 'house', yaw: N, y: 3.55, width: 3.4, ink: 'pencil' },
  hub: { zone: 'burrows', how: 'plain', says: 'msgQuiet', from: [0, -12], floor: 'dens', yaw: E * 0.35, y: 1.35, width: 0.9, ink: 'pencil', after: 'den:studio' },
  beds: { zone: 'burrows', how: 'torch', says: 'msgSlept', then: 'msgTold', from: [-12.6, -1], floor: 'dens', yaw: N * 0.86, y: 1.5, width: 1.7, ink: 'pencil' },
  portraits: { zone: 'burrows', how: 'lens', says: 'msgYou', from: [21, -20], floor: 'dens', yaw: Math.atan2(2.9, -1.1), y: 2.05, width: 1.2 },
  studio: { zone: 'burrows', how: 'lens', says: 'msgOnly', then: 'msgTwo', from: [-19.5, -25.5], floor: 'dens', yaw: E * 0.72, y: 1.7, width: 2.6 },
  bare: { zone: 'burrows', how: 'torch', says: 'msgUnfinished', then: 'msgNever', from: [13.8, -32], floor: 'dens', yaw: N, y: 1.95, width: 1.8, ink: 'pencil' },
  vast: { zone: 'burrows', how: 'torch', says: 'msgWake', from: [5.2, 70], floor: 'dens', yaw: S, y: 2.1, width: 2.8, ink: 'pencil' },
} as const satisfies Record<string, MessageSpec>;
export type MessageId = keyof typeof MESSAGES;

/** How near one has to be to have read it (times its width), how long it is left before it changes, and before a rubbed out one is answered. */
export const READING = { near: 4.5, changes: 70, away: 11, answer: 45 } as const;
