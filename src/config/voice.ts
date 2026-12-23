import type { StringId } from './strings.ts';

/**
 * What the player's own character says aloud, always in English, and its caption. Only questions and
 * what anybody would see: nothing here knows more than the player does.
 */
export const LINES = {
  where: { file: 'voice/where.mp3', caption: 'sayWhere' },
  remember: { file: 'voice/remember.mp3', caption: 'sayRemember' },
  one: { file: 'voice/one.mp3', caption: 'sayOne' },
  hello: { file: 'voice/hello.mp3', caption: 'sayHello' },
  me: { file: 'voice/me.mp3', caption: 'sayMe' },
  place: { file: 'voice/place.mp3', caption: 'sayPlace' },
} as const satisfies Record<string, { file: string; caption: StringId }>;
export type LineId = keyof typeof LINES;

export const VOICE = {
  /** They speak under their breath, out in the wind: that gives way a little meanwhile. */
  volume: 1.15, wind: 0.5,
  /** Seconds into waking up: sitting, with the hills in front; and on their feet, looking up from the letter. */
  waking: { where: 13.1, remember: 18.1 },
  /** After reading the letter, coming in, and finding out where the hall leads. */
  after: { one: 0.9, hello: 1.1, place: 2.4 },
  /** How long the glass has to be looked into, and from how near. */
  glass: { seconds: 0.9, near: 1.7 },
  /** Between one line and the next, how long a caption outlasts its line, and how long one lasts that cannot be heard. */
  gap: 0.7, linger: 0.7, silent: 2.6,
  /** Seconds that a translation of something written stays up. */
  translation: 4,
} as const;
