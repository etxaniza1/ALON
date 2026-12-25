import type { StringId } from './strings.ts';

/**
 * What the player's own character says aloud, always in English, and its caption. Only questions and
 * what anybody would see: nothing here knows more than the player does. The lines with `him` are said
 * by somebody else: the one in the bathroom, or the one in the wood, which says what it has seen and never
 * who. `near`: from how far off it is heard as if it were beside them. `inside`: it comes from nowhere.
 */
export interface Line { file: string; caption: StringId; him?: true; near?: number; inside?: true }
export const LINES = {
  where: { file: 'voice/where.mp3', caption: 'sayWhere' },
  remember: { file: 'voice/remember.mp3', caption: 'sayRemember' },
  one: { file: 'voice/one.mp3', caption: 'sayOne' },
  hello: { file: 'voice/hello.mp3', caption: 'sayHello' },
  me: { file: 'voice/me.mp3', caption: 'sayMe' },
  place: { file: 'voice/place.mp3', caption: 'sayPlace' },
  nobody: { file: 'voice/gift_nobody.mp3', caption: 'sayNobody' },
  who: { file: 'voice/gift_who.mp3', caption: 'sayWho' },
  twice: { file: 'voice/gift_twice.mp3', caption: 'sayTwice', him: true },
  there: { file: 'voice/gift_there.mp3', caption: 'sayThere' },
  wrong: { file: 'voice/gift_wrong.mp3', caption: 'sayWrong', him: true },
  card: { file: 'voice/gift_card.mp3', caption: 'sayCard', him: true },
  forgot: { file: 'voice/gift_forgot.mp3', caption: 'sayForgot' },
  other: { file: 'voice/gift_other.mp3', caption: 'sayOther', him: true },
  done: { file: 'voice/gift_done.mp3', caption: 'sayDone' },
  give: { file: 'voice/gift_give.mp3', caption: 'sayGive', him: true },
  sunOh: { file: 'voice/sun_oh.mp3', caption: 'saySunOh', him: true, near: 8 },
  sunDrew: { file: 'voice/sun_drew.mp3', caption: 'saySunDrew', him: true, near: 8 },
  sunGoing: { file: 'voice/sun_going.mp3', caption: 'saySunGoing', him: true, near: 8 },
  sunCatch: { file: 'voice/sun_catch.mp3', caption: 'saySunCatch', him: true, near: 8 },
  sunBack: { file: 'voice/sun_back.mp3', caption: 'saySunBack', him: true, near: 8 },
  sunThree: { file: 'voice/sun_three.mp3', caption: 'saySunThree', him: true, near: 8 },
  sunTold: { file: 'voice/sun_told.mp3', caption: 'saySunTold', him: true, near: 8 },
  sunName: { file: 'voice/sun_name.mp3', caption: 'saySunName', him: true, near: 8 },
  sunAgain: { file: 'voice/sun_again.mp3', caption: 'saySunAgain', him: true, near: 8 },
  sunWindows: { file: 'voice/sun_windows.mp3', caption: 'saySunWindows', him: true, near: 8 },
  sunOne: { file: 'voice/sun_one.mp3', caption: 'saySunOne', him: true, near: 8 },
  sunGrow: { file: 'voice/sun_grow.mp3', caption: 'saySunGrow', him: true, near: 8 },
  sunQuiet: { file: 'voice/sun_quiet.mp3', caption: 'saySunQuiet', him: true, near: 8 },
  sunAnswer: { file: 'voice/sun_answer.mp3', caption: 'saySunAnswer', him: true, near: 8 },
  sunWhat: { file: 'voice/sun_what.mp3', caption: 'saySunWhat' },
  sunThem: { file: 'voice/sun_them.mp3', caption: 'saySunThem' },
  sunWho: { file: 'voice/sun_who.mp3', caption: 'saySunWho' },
  sunHe: { file: 'voice/sun_he.mp3', caption: 'saySunHe' },
  sunPresent: { file: 'voice/sun_present.mp3', caption: 'saySunPresent', him: true, inside: true },
} as const satisfies Record<string, Line>;
export type LineId = keyof typeof LINES;

export const VOICE = {
  /** They speak under their breath, out in the wind: that gives way a little meanwhile. */
  volume: 1.15, wind: 0.5, him: 1.25,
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
