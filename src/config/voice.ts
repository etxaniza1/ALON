import type { StringId } from './strings.ts';

/**
 * What the player's own character says aloud, always in English, and its caption. Only questions and
 * what anybody would see: nothing here knows more than the player does. The lines with `him` are said
 * by somebody else: the one in the bathroom, the one in the school that only has other people's words, or the one in the wood, which says what it has seen and never
 * who. `near`: from how far off it is heard as if it were beside them.
 */
export interface Line { file: string; caption: StringId; him?: true; near?: number }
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
  dark: { file: 'voice/gift_dark.mp3', caption: 'sayDark' },
  listens: { file: 'voice/gift_listens.mp3', caption: 'sayListens', him: true },
  why: { file: 'voice/gift_why.mp3', caption: 'sayWhy' },
  called: { file: 'voice/gift_called.mp3', caption: 'sayCalled', him: true },
  caller: { file: 'voice/gift_caller.mp3', caption: 'sayCaller' },
  wants: { file: 'voice/gift_wants.mp3', caption: 'sayWants', him: true },
  empty: { file: 'voice/gift_empty.mp3', caption: 'sayEmpty' },
  others: { file: 'voice/gift_others.mp3', caption: 'sayOthers', him: true },
  card: { file: 'voice/gift_card.mp3', caption: 'sayCard', him: true },
  forgot: { file: 'voice/gift_forgot.mp3', caption: 'sayForgot' },
  other: { file: 'voice/gift_other.mp3', caption: 'sayOther', him: true },
  done: { file: 'voice/gift_done.mp3', caption: 'sayDone' },
  give: { file: 'voice/gift_give.mp3', caption: 'sayGive', him: true },
  wake: { file: 'voice/gift_wake.mp3', caption: 'sayWake', him: true },
  again: { file: 'voice/gift_again.mp3', caption: 'sayAgain' },
  things: { file: 'voice/gift_things.mp3', caption: 'sayThings', him: true },
  closer: { file: 'voice/gift_closer.mp3', caption: 'sayCloser', him: true },
  sharp: { file: 'voice/gift_sharp.mp3', caption: 'saySharp', him: true },
  sunOh: { file: 'voice/sun_oh.mp3', caption: 'saySunOh', him: true, near: 8 },
  sunDrew: { file: 'voice/sun_drew.mp3', caption: 'saySunDrew', him: true, near: 8 },
  sunGoing: { file: 'voice/sun_going.mp3', caption: 'saySunGoing', him: true, near: 8 },
  sunCatch: { file: 'voice/sun_catch.mp3', caption: 'saySunCatch', him: true, near: 8 },
  sunBack: { file: 'voice/sun_back.mp3', caption: 'saySunBack', him: true, near: 8 },
  sunFour: { file: 'voice/sun_four.mp3', caption: 'saySunFour', him: true, near: 8 },
  sunRan: { file: 'voice/sun_ran.mp3', caption: 'saySunRan', him: true, near: 8 },
  sunName: { file: 'voice/sun_name.mp3', caption: 'saySunName', him: true, near: 8 },
  sunAgain: { file: 'voice/sun_again.mp3', caption: 'saySunAgain', him: true, near: 8 },
  sunWindow: { file: 'voice/sun_window.mp3', caption: 'saySunWindow', him: true, near: 8 },
  sunMyself: { file: 'voice/sun_myself.mp3', caption: 'saySunMyself', him: true, near: 8 },
  sunSmile: { file: 'voice/sun_smile.mp3', caption: 'saySunSmile', him: true, near: 8 },
  sunQuiet: { file: 'voice/sun_quiet.mp3', caption: 'saySunQuiet', him: true, near: 8 },
  sunOnly: { file: 'voice/sun_only.mp3', caption: 'saySunOnly', him: true, near: 8 },
  sunHello: { file: 'voice/sun_hello.mp3', caption: 'saySunHello', him: true, near: 8 },
  sunPlay: { file: 'voice/sun_play.mp3', caption: 'saySunPlay', him: true, near: 8 },
  sunThink: { file: 'voice/sun_think.mp3', caption: 'saySunThink', him: true, near: 8 },
  sunGive: { file: 'voice/sun_give.mp3', caption: 'saySunGive', him: true, near: 8 },
  sunMore: { file: 'voice/sun_more.mp3', caption: 'saySunMore', him: true, near: 8 },
  sunStay: { file: 'voice/sun_stay.mp3', caption: 'saySunStay', him: true, near: 8 },
  sunFriends: { file: 'voice/sun_friends.mp3', caption: 'saySunFriends', him: true, near: 8 },
  sunSmall: { file: 'voice/sun_small.mp3', caption: 'saySunSmall', him: true, near: 8 },
  sunWhere: { file: 'voice/sun_where.mp3', caption: 'saySunWhere', him: true, near: 8 },
  sunNicely: { file: 'voice/sun_nicely.mp3', caption: 'saySunNicely', him: true, near: 8 },
  sunLeave: { file: 'voice/sun_leave.mp3', caption: 'saySunLeave', him: true, near: 8 },
  sunKeep: { file: 'voice/sun_keep.mp3', caption: 'saySunKeep', him: true, near: 8 },
  sunYou: { file: 'voice/sun_you.mp3', caption: 'saySunYou' },
  sunGood: { file: 'voice/sun_good.mp3', caption: 'saySunGood' },
  sunMustgo: { file: 'voice/sun_mustgo.mp3', caption: 'saySunMustgo' },
  sunCrying: { file: 'voice/sun_crying.mp3', caption: 'saySunCrying' },
  sunWere: { file: 'voice/sun_were.mp3', caption: 'saySunWere' },
  sunThem: { file: 'voice/sun_them.mp3', caption: 'saySunThem' },
  sunWho: { file: 'voice/sun_who.mp3', caption: 'saySunWho' },
  trioZen: { file: 'voice/trio_zen.mp3', caption: 'sayTrioZen', him: true },
  trailThere: { file: 'voice/trail_there.mp3', caption: 'sayTrailThere', him: true },
  trailAlways: { file: 'voice/trail_always.mp3', caption: 'sayTrailAlways', him: true },
  trailShh: { file: 'voice/trail_shh.mp3', caption: 'sayTrailShh', him: true },
  trailCount: { file: 'voice/trail_count.mp3', caption: 'sayTrailCount', him: true },
  trailHum: { file: 'voice/trail_hum.mp3', caption: 'sayTrailHum', him: true },
  trailWho: { file: 'voice/trail_who.mp3', caption: 'sayTrailWho' },
  trailWarm: { file: 'voice/trail_warm.mp3', caption: 'sayTrailWarm' },
  threadLeft: { file: 'voice/thread_left.mp3', caption: 'sayThreadLeft' },
  threadEye: { file: 'voice/thread_eye.mp3', caption: 'sayThreadEye' },
  threadEar: { file: 'voice/thread_ear.mp3', caption: 'sayThreadEar' },
  threadMouth: { file: 'voice/thread_mouth.mp3', caption: 'sayThreadMouth' },
  threadChair: { file: 'voice/thread_chair.mp3', caption: 'sayThreadChair' },
  woodFour: { file: 'voice/wood_four.mp3', caption: 'sayWoodFour' },
  woodDrawn: { file: 'voice/wood_drawn.mp3', caption: 'sayWoodDrawn' },
  woodFront: { file: 'voice/wood_front.mp3', caption: 'sayWoodFront' },
  woodBelow: { file: 'voice/wood_below.mp3', caption: 'sayWoodBelow' },
  woodDeep: { file: 'voice/wood_deep.mp3', caption: 'sayWoodDeep' },
  labPoints: { file: 'voice/lab_points.mp3', caption: 'sayLabPoints' },
  labSame: { file: 'voice/lab_same.mp3', caption: 'sayLabSame' },
  labNever: { file: 'voice/lab_never.mp3', caption: 'sayLabNever' },
  trioLaugh: { file: 'voice/trio_laugh.mp3', caption: 'sayTrioLaugh', him: true },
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
