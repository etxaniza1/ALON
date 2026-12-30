/** Tuning values. Nothing here should need code changes elsewhere to adjust. Metres and seconds. */
export const CONFIG = {
  player: {
    radius: 0.28,
    standHeight: 1.7,
    crouchHeight: 0.95,
    eyeDrop: 0.1,
    walk: 2.5,
    run: 5.4,
    crouch: 1.25,
    /** How quickly velocity reaches what was asked for, on the ground and in the air. */
    grip: 8.5,
    release: 7,
    airControl: 1.6,
    jumpSpeed: 4.3,
    gravity: 12.5,
    /** Air under the feet that still counts as standing: that left by the steepest stairs, and that opened in a step by whoever runs down them. */
    footing: 0.09,
    keepFooting: 0.18,
    /** How fast the feet find the floor when they stand still over it. */
    settle: 0.6,
    /** Metres between one foot and the other. They are those of the body's own movements, so that no foot slides. */
    stride: { stroll: 0.595, walk: 0.9, run: 1.62, crouch: 0.6 },
    /** Slower than walking: a thumb that barely pushes. */
    stroll: 1.19,
  },
  camera: { smoothing: 38, mouse: 0.0021, touch: 0.0052, /** Their eyes go after the one in the wood: how quickly, how long after they have looked elsewhere by hand, and not if it is further round than this. */ follows: { quick: 4.2, waits: 0.7, side: 2.6, far: 24 } },
  interaction: { reach: 2.3, cone: 0.9 },
  director: {
    /** Nothing at all happens before this much play time. */
    calmOpening: 100,
    /** Quiet guaranteed after each event, picked at random in this range. */
    quiet: [35, 85] as const,
    /** Extra quiet after something the player actually saw. */
    quietAfterWitness: 40,
    /** Chance per second that a permitted event is allowed to begin, once the quiet is over. */
    pressure: 0.06,
  },
  /** While that finger is up: whatever is thrown at the player goes back to whoever threw it. Metres, seconds and degrees. */
  rebound: {
    /** How near the thing gets, how far to one side of where they look it may come from, and how fast it has to be. */
    near: 1.15,
    side: 62,
    fast: 2.5,
    /** It leaves this many times as fast as it came, and never slower than so much. */
    harder: 1.2,
    least: 9,
    /** How near to the middle of whoever threw it is a hit. */
    hit: 0.6,
    /** How many things thrown there can be. Out of sight for so long, once there for so long, they are gone. */
    most: 5,
    fades: { unseen: 4, after: 12 },
  },
  /** Where four of them lived. Metres and seconds. */
  /** What there is to play on. */
  yard: {
    /** How far under the eyes of whoever sits on something that moves they are sitting. */
    seat: 0.72,
    /** Seats that hang: how far they go by themselves, and with somebody; how long one swing takes and how slowly it stops; how far under the bar the eyes are; and after how long there is company. */
    swing: { wide: 0.27, rider: 0.42, takes: 2.7, stops: 5, eye: 1.27, company: 7 },
    /** Metres a second, how high the eyes are, and in how long it is somebody else's turn. */
    slide: { speed: 2.7, eye: 0.72, next: 6 },
    seesaw: { wide: 0.31, eye: 0.78, quick: 1.9, waits: 3.4, takes: 7 },
    /** What goes round: how much faster with every push (radians a second), at most, how slowly it stops, and how long it has to be out of sight to be held. */
    round: { push: 1.3, most: 3, stops: 11, held: 2.2, least: 0.25 },
    horse: { wide: 0.2, takes: 0.55, stops: 1.6, rocks: 0.13 },
  },
  home: {
    /** Something of theirs, in one hand: how far off, to the left, under the eyes; how much smaller it looks there; how slowly it follows. */
    held: { far: 0.5, aside: 0.27, under: 0.23, each: 0.13, size: { diamonds: 0.3, clubs: 0.55, hearts: 0.5, spades: 0.55 }, lag: 11 },
    /** After it has been put back, how long until something answers. */
    answers: 1.6,
    /** What throws balls: how many, how often, how fast, how far under the eyes, and how many given back it takes. */
    pitcher: { balls: 8, every: 2.7, first: 1.6, speed: 6.5, under: 0.25, enough: 3 },
    /** Whoever plays against one only does it unseen, and needs a moment. How far off to one side (cosine) one has to look. */
    noughts: { thinks: 1.3, unseen: 0.35, wipes: 3 },
    /** The mirror over the basins: how long the tap has to run, and how long it takes to clear. */
    steam: { after: 2.5, comes: 7, goes: 45 },
    /** The kitchen: how far its shutter goes up, how far by itself, and how quickly. And how long after the fourth key there is a fifth. */
    shutter: { up: 0.8, alone: 0.3, quick: 2.6 },
    piano: 1.3,
    /** A machine that washes: how fast it turns, and for how long. */
    washer: { quick: 3.2, takes: 24 },
    /** Whoever is behind the door that does not open: how long they take to answer. */
    stall: 1.5,
    /** After being left open, how long until a cupboard in a tidy room is shut again. */
    tidy: 8,
    /** How long one has to have sat in the fifth chair. */
    fifth: 5,
  },
  /** What there is further down. Metres and seconds. */
  search: {
    /** How long each switch of the engine holds before it falls: the four with a sign. The one without never does. */
    holds: [4, 7, 9, 1.1],
    /** How many different ones have to fall before anything is said about it. */
    enough: 2,
    /** How long the engine takes to get going, and the light, by steps, to come: when, and how much of it there is then. */
    starts: 4.5,
    light: [[0.5, 0.3], [1.5, 0.62], [2.7, 1]],
    /** The great needle: how long it goes round before it stops at somebody, how slowly it follows them, and how far behind their back it really points. */
    finder: { sweeps: 5.2, follows: 2.2, behind: 0.9, /** For how long it has to be looked at, pointing. */ seen: 1.4 },
    /** How long the water takes to go down, each time. */
    sinks: 9,
    /**
     * Where nothing is heard. How long one has to sit still, and how long anybody is made to at the most; how far their eyes may move in a
     * second (radians) without it counting, and how much of it is lost when they do; how much light there is meanwhile.
     */
    hush: { still: 25, most: 80, moves: 0.12, loses: 7, dark: 0.24 },
    /** How long a card takes to turn; when the others do; how long they are left like that. */
    deal: { turns: 0.45, others: 1.1, apart: 0.22, stays: 3.2 },
    /** The lift: how long from one place to the next, and how long it waits where it stops. */
    lift: { each: 3.6, waits: 4 },
    /** How long somebody has to have been among the files, and how far from it, for one to be open. */
    stray: { after: 14, far: 3.5 },
  },
  /** Behind the last cell, where nothing moves while it is looked at. Metres and seconds. */
  trial: {
    /** How far from straight ahead something may be and still be seen (its cosine); and how near one gets to the door without a handle. */
    edge: 0.42, own: 2.1,
    /** How much light there is behind the glass before anybody sits down in front of it. */
    booth: { dim: 0.35 },
    /** How long what was let go has to be looked at before anything is said about it, until there is another one; and for how long it has to have been seen before it goes, or otherwise waits. */
    drop: { says: 3.4, next: 1.6, shown: 0.35, waits: 5 },
    /** The passage: from where on its end keeps away, how far it may be from where it was built, how near one has to back up to it, and after how many times something is said. */
    long: { from: -43, most: 3, near: 1.7, says: 2 },
    /** How long nobody has to have looked for one of the five to turn, and how long that takes. */
    stood: { waits: 0.7, turns: 0.6 },
    /** What was hung up to be a day: when the first comes on, the next, and when the house opens. */
    day: { first: 2, apart: 0.7, opens: 6 },
    /** The seat that hangs: how widely by itself and with somebody on it, how far under its bar the eyes are; how near the ball comes, and how fast. */
    lone: { wide: 0.32, sat: 0.24, eye: 1.18, near: 1.5, rolls: 1.3 },
  },
  /** What it was all built round. Seconds, from when somebody gets up on it: when the first of its lamps comes on and how long after it each of the others, when it opens, when each of the four round it goes, when it gives, and when there is light again. */
  rift: {
    portal: { first: 1.2, apart: 0.55, opens: 6.6, goes: [9.6, 10.7, 11.6, 12.3], shuts: 13.2, back: 19.6, /** How much faster it beats by then. */ races: 1.9 },
    /** The gates: how long one is looked at, how long they take up and down, when the dial finds a second one, for how long one has to look round, and after how long it lets them out in any case. */
    lock: { scans: 2.2, lifts: 2.4, drops: 0.5, second: 3.4, looks: 0.35, most: 34 },
  },
  /** Where they fought: which of the three throw in each round, how many each, how many it takes to stop one; seconds between them, before the first round and from one to the next, until the last has come down; how fast, and how far under the eyes. And after it: for how long it is dark, and when in that something has changed. */
  field: { rounds: [[1], [0, 2], [0, 1, 2]] as readonly (readonly number[])[], balls: 5, hits: 2, every: 2.1, apart: 0.8, first: 2.4, between: 2.6, waits: 2.2, speed: 10, under: 0.2, dark: 1, after: 2.6 },
  /** Where they learned: how long the empty picture stays, how long there is none, and how long the last one. */
  study: { blank: 2.6, dark: 1.8, now: 5 },
  /** The wood. How many trees can be walked into at once, and from how far. */
  forest: { posts: 170, solid: 26 },
  /** A bell. Seconds until it is first heard in the wood, and then between one time and the next, there and out on the plain. */
  chime: { first: 9, wood: 34, plain: 52, /** How loud, and from how near it is as loud as that. */ volume: 0.9, near: 24 },
  /** What leads to them. Metres and seconds: how near one gets before it goes out, how long until the next, how slowly that comes, and how much of the day is left after the last. */
  trail: { reach: 2.7, rest: 1.3, comes: 1.8, dusk: 0.42, size: 1.7, halo: 2.6, /** After which of them somebody is heard where the next will be, and nobody seen; and how much longer that takes to burn. */ dark: [3, 11, 15, 18], lingers: 2.2, /** Seconds before it burns: each of those steps. */ steps: [2.6, 1.95, 1.1], /** The stone in the middle: how near one gets to it, once all four are back, before it gives way to the rest; and how much each of the four counts for in how little is left of the day. */ hub: 6.5, weighs: 2 },
  /** The candles by the way. Metres and seconds: how near one passes for it to be lit, how long that takes, how much the next glimmers, from how far they and their light are seen, how high on a trunk, and how much of the trunk there is there. */
  lamps: { near: 4.2, comes: 1.4, faint: 0.55, reach: 60, seen: 95, glow: 0.62, shines: 0.75, sheds: 13, high: 2.42, bark: 0.86, /** From the light it is by, and from the stone in the middle. */ beside: 1.75, about: 8.3 },
  /** The sky over the light that burns: how near one is when it is as large as it gets, and how far when it is as small; how quickly there is less of it to each side and upwards, far off and near; how strong. */
  dawn: { near: 18, far: 130, narrow: [13, 5] as const, low: [1.9, 1.1] as const, bright: 1.15 },
  /** The four lights that were hidden. Metres and seconds. */
  hidden: {
    /** How fast one goes back to its stone, and how high over the wood. */
    flies: 26, high: 9,
    /** From how far off each is heard, wherever it is. */
    heard: 13,
    /** How long the water takes to go down, and in how many turns; how far. */
    drains: 3.6, turns: 3, low: 0.98,
    /** How long it takes to dig, and from how near a plank is read. */
    digs: 0.95, reads: 4.6,
    /** How far marks on trunks are drawn, and how large. */
    marks: 62, wide: 0.85,
    /** After something has gone over the edge: until it is heard to land, and until there is an answer. */
    lands: 6.4, answers: 10.5,
  },
  /** Who is in it. Metres and seconds. */
  stalker: {
    /**
     * What there is of it once it is angry, one after the other, and how many of its own it has to get back in each.
     * `worn`: how far its face has burnt out, `burn` how much still burns under it, `glow` what it gives, `day` how
     * much of the light is left and `air` what colour that leaves the sky, `tall` how much longer it is, `rate` how
     * much quicker, `side` how fast it goes from side to side. `twice`: how often it does the same again at once, `holds` how many seconds it keeps one back at
     * the most while they have their finger up, `bats` how often it sends back what comes back to it and `rallies` how
     * many times running, `fan` how often it throws three, `taunt` how often it does nothing for a while but show off. `leaps`: how often it goes over in one instead of
     * turning round, `flies` how often it throws while it does, `dodges` how often it gets out of the way of what comes
     * back, and `slips` how many times running. The one after that it gets. `quits`: how often it runs at whoever has had their finger up all
     * the time that it held one back, instead of throwing it. Never twice running.
     */
    each: 3,
    phases: [
      { worn: 0.34, burn: 0.7, glow: 0.52, day: 0.8, air: [0.95, 0.82, 0.64], tall: 1, rate: 1.05, side: 1.7, speed: 12, wait: [0.7, 1.5], twice: 0.2, holds: 2, bats: 0, rallies: 0, fan: 0, taunt: 0.3, leaps: 0.6, flies: 0.45, quits: 0.35, dodges: 0.7, slips: 1 },
      { worn: 0.66, burn: 1, glow: 0.5, day: 0.56, air: [0.72, 0.5, 0.31], tall: 1.06, rate: 1.2, side: 3.3, speed: 13.5, wait: [0.4, 1.1], twice: 0.35, holds: 3, bats: 0.5, rallies: 1, fan: 0.35, taunt: 0.2, leaps: 0.75, flies: 0.5, quits: 0.45, dodges: 0.8, slips: 1 },
      { worn: 1, burn: 0, glow: 0.5, day: 0.015, air: [0.0095, 0.0102, 0.0125], tall: 1.16, rate: 1.35, side: 3.4, speed: 14.5, wait: [0.3, 0.9], twice: 0.35, holds: 3, bats: 0.45, rallies: 1, fan: 0.3, taunt: 0, leaps: 0.25, flies: 0.45, quits: 0.25, dodges: 0.6, slips: 1 },
    ],
    /**
     * While it only wants company. From how far off it waves; how long into saying hello it gets up; how near it
     * comes to talk, and for how long it waits for room to throw anything; how fast it throws then, how many it wants to have caught, and how many it throws at the most; how near it sits down; from
     * how far off they are leaving, and for how long until that is a no. Then how long it hides its face, from when on
     * it is not that face any more, and how much of the light goes with it.
     */
    kind: { waves: 26, stands: 3.4, near: 6.4, bored: 7, speed: 6, plays: 2, tries: 5, by: 4.2, far: 15, leaves: 6, hides: 5.6, turns: 2.4, dims: 0.4, /** And how much is left while its fingers are in there; and from no further off than this is any of that worth doing for them. */ digs: 0.14, sees: 24, side: 1.15, /** From when on after it has shown its face its eyes open, and how long that takes. */ opens: 1.2, eyes: 2.4 },
    /** It does not keep still: for how long it goes one way, while it is glad and after, and how near it lets a tree get. */
    sways: { glad: [1.3, 2.6] as const, angry: [0.35, 1.15] as const, room: 0.55, /** How much of its speed it may go at, once it is angry, and how far over it leans, in radians. */ paces: [0.4, 1, 1, 1.3], lean: 0.2, /** Between how near and how far it keeps then, and how fast it comes to be there. */ near: [7.5, 9.2] as const, closes: 1.4 },
    /** Over to one side: how many metres each way of doing that takes it, no nearer than this to them, and how long before it is there it gets out of the way. */
    over: { leap: 3.2, dodge: 2.5, flies: 3.4, from: 4.5, before: 0.36 },
    /** It only shows off from so far away, and this often when it has just hurt them. */
    taunts: { from: 5, gloats: 0.6 },
    /** Where one comes down: how many can burn at once, how wide and tall, how long that takes and lasts, how often it hurts, and how far it gives light. */
    fires: { most: 5, wide: 0.95, tall: 1.5, takes: 0.5, lasts: 7, every: 0.7, reach: 2.6 },
    /**
     * The last of them puts everything out. How many seconds that takes, and how dark it is for whoever has asked for
     * less; how long it is nowhere, how long it is only two eyes once it has been seen and at the most, and how often it
     * then runs. Each so-manieth time (`close`) it is its face, `face_` metres away, stooping as it does so far into
     * looking about, for `stays` seconds. How bright that face is, what it throws, the smear round it and how far that
     * reaches, how far off it stands otherwise, and how long at the most one is in the air.
     */
    dark: { comes: 2.6, calm: 0.7, out: [1.5, 2.6] as const, looms: [0.45, 1.1] as const, waits: 4, runs: 0.25, close: [2, 5, 9], face_: [1.75, 2.1] as const, stoops: 4.68, stays: 0.95, face: 1.1, ray: 2.4, halo: 1.5, reach: 5, far: [6.5, 11] as const, flight: 2.6, /** And how long it goes on looking for somewhere to be. */ nowhere: 5 },
    /** How far it raises its head to them while it is down. The last of them moves so many times a second and no more, and is this much quicker while nobody looks. */
    lift: -1.1, still: 9, unseen: 1.7,
    /** How near one gets before it hears them. */
    wakes: 9.5,
    /** Once it is up, how long it is away for when it has lost them, and from how far off it comes back. */
    again: [16, 28] as const,
    near: 16,
    /** Where the tree is that it comes from behind, from its feet. */
    tree: { x: 0.33, z: 0.62 },
    /** How fast the light goes round, in radians a second. */
    swing: 0.9,
    /** Half as wide as it is between the trees. */
    wide: 0.55,
    /** It stops this far off to be heard. */
    roar: 13,
    /** From how near and how far it throws, when it lets go and from when on it can wait with it, how far under the eyes it aims, and how far to each side the others go. */
    throw: { near: 5, far: 22, at: 1.62, holds: 1.3, under: 0.25, apart: 2.1 },
    /** How long it runs after them, how near it has to get, when the hand comes down and how far it reaches. */
    charge: 4.5,
    reach: 2.3,
    swipe: { at: 0.74, reach: 2.9, /** How fast it comes after it, how long before that it has settled where, and how far to each side its hand gets. */ lunge: 4.2, sure: 0.26, wide: 1 },
    /** From the middle of a ray to its tip. */
    ray: 0.42,
    /** How many of its own it can take. */
    hits: 9,
    /** How much of their life each takes. */
    hurt: { ray: 0.26, hand: 0.3, fire: 0.08 },
  },
  /** The thread through the school: half as wide, the hoops, how fast it runs out and how fast it goes, how often it is pulled at and how fast that travels. */
  thread: { half: 0.011, hoop: 0.17, runs: 9, goes: 15, every: 3.4, quick: 7 },
  /** The three in the school. Metres and seconds. */
  hiding: {
    /** Seconds until the door is shut behind them, and until they have read what is on it. */
    shuts: 0.55,
    reads: 1.5,
    /** How long somebody has to have been in there before one of them comes to the door, and before the next one does. */
    before: [3.6, 6.4] as const,
    again: [15, 26] as const,
    /** How long it stands there. */
    peeps: 4.6,
    /** From how far off the singing is heard, how loud it is, how long between once and again, and how long it is quiet after somebody has come up. */
    heard: 19,
    hums: 0.75,
    pause: 14,
    quiet: 60,
  },
  trio: {
    /** Of their model. In a corridor three metres high they still have to stoop. */
    size: 0.82,
    /** How long somebody has to have been in the school before there is anybody in it, and again once they have been put down or have come back. */
    grace: 38,
    again: 22,
    /** How soon each comes for what it has not got, once somebody has it; and after the last of them how long until the others are about again. */
    comes: { ve: 2, oye: 3, habla: 3 },
    others: 16,
    /** How long the first of them waits to be seen across the yard before it is met some other way. */
    across: 13,
    /** Seconds that one of them draws back for when it is cut. */
    recoils: 2.2,
    /** How fast they go: one looking round, one feeling its way, that one when it has heard something, and running. Whoever runs from them gets away. */
    pace: { walk: 0.95, grope: 0.62, seek: 1.45, rush: 3.7, run: 4.35 },
    /** The one that sees: how far, how far to each side in radians, from how near all round, and how long until it has lost them. */
    sees: { far: 17, side: 0.95, near: 1.6, lose: 2.8, /** How long it points at them before it runs. */ points: 1.7 },
    /** The one that hears: from how far each thing. On another floor half as far. */
    hears: { crouch: 0.9, walk: 4.6, run: 11, land: 11, door: 13, voice: 22, /** How near it is before it knows that somebody is breathing there. */ breath: 1.45 },
    /** With its ear to them, how near it stands and for how long. */
    sniff: { near: 1.12, lasts: 3.4 },
    /** The one that talks: how long they stay somewhere before it begins, how often it says something, and how near one gets before it looks round. */
    talks: { after: 19, every: [4.2, 7.5] as const, near: 3 },
    /** How near for a blow, when each lands, how far it reaches, and what each does. */
    reach: 1.45,
    blow: { swipe: 0.74, grab: 0.62, far: 2.05 },
    hurt: { hand: 0.52, chair: 0.36 },
    /** Together: how many times it has to get back what it throws, and after how many of those one of the heads gives up. */
    hits: 6,
    each: 2,
    /** When it has a chair in its hand and when it lets go, how fast that goes in each part, and how long it waits. */
    throw: { takes: 0.66, at: 1.7, under: 0.3, speed: [10.5, 12, 13], wait: [[1.1, 2], [0.9, 1.6], [0.35, 0.9]] as const },
    /** How long it is dark while they do it, and how long they stay one with nobody there. */
    sewn: 4.2,
    parts: 14,
  },
  /** The glass above the basin, seen over the shoulder in the hand mirror, and who is in it. */
  twice: {
    /** How far from the glass its reflection still counts. */
    far: 3,
    /** What hides it: this far around the player's own head. */
    head: 0.13,
    /** He stands this far behind the player, and is this tall, horns included. */
    behind: 0.45,
    tall: 2.05,
    /** How much of the glass has to be seen for him to be made out, and to be in plain view. */
    some: 0.15,
    plain: 0.4,
    /** How long he lasts once he is in plain view, and at the most from when he could first be made out. */
    looked: 0.6,
    /** How far to one side he comes from, how long that takes, when his hand is up and when he blinks. He stoops, or his face would not be in the glass. */
    lurk: { aside: 0.34, comes: 0.55, greets: 0.4, blinks: 1.35, stoops: 0.2, light: 1.7 },
    /** The first time, how long before it is certain that he has been seen. */
    known: 0.45,
    glimpsed: 1.4,
    /** Out of sight for this long, he may be there again. */
    again: 90,
  },
  save: { trailInterval: 2, trailLimit: 1800, keepRuns: 6, keepPhotos: 24, autosave: 15, /** Seconds the card has to come back before they are told. */ lost: 4 },
} as const;
