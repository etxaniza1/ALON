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
  camera: { smoothing: 38, mouse: 0.0021, touch: 0.0052 },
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
  /** The sun through the windows of the house. Angles in degrees, times in seconds. */
  windowSun: {
    /** From the middle of its face to the rim, and to the tips of the rays. */
    disc: 4,
    rays: 5.95,
    /** How high it looks in: never lower or higher than this. */
    low: 5.3,
    high: 14,
    /** What the frame hides of the opening, in metres. */
    frame: 0.06,
    /** An empty window is on the screen for this long before anybody looks in. */
    settle: 2.2,
    /** It comes from a side at least this far from where the player is looking, or from either after staring this long. */
    blind: 15,
    stare: 5,
    /** How long it takes to lean in, how far past the edge its middle gets, and how far its head is tilted. */
    slide: 0.4,
    lean: 1.6,
    tilt: 13,
    /**
     * Seconds of seeing all of it straight ahead that turn it into the sun. Less of it, or further from the middle
     * of the view, counts for less: at `sharp` degrees about a third, and never under `dull` while it is on the screen.
     */
    seen: 0.09,
    sharp: 14,
    dull: 0.04,
    /** Out of that room for this long, it goes. */
    left: 3,
    /** Once it has been seen, it stays away for something in this range. */
    again: [40, 90] as const,
  },
  /** What the changed mirror can do: held down it takes in what it reflects, let go it gives it back. Seconds, metres and kilograms. */
  giveBack: {
    /** Let go before this, it is only raised or lowered. */
    tap: 0.25,
    /** To take something in, and how fast it slips out again if it is lost sight of. */
    take: 0.85,
    lose: 2.2,
    /** How far from the middle of the glass a thing may be, 1 being the rim, and the sun, which nobody aims at easily. */
    aim: 1.05,
    sun: 1.7,
    /** How far away things and lamps still count. */
    near: 9,
    lamp: 14,
    /** The ray: how long it lasts, how long it takes to go, and how bright what it falls on is, by the sun and by a lamp. */
    ray: { lasts: 1.1, goes: 0.9, sun: 7, lamp: 2, reach: 26 },
    /** It is turned round to give, for this long. */
    turned: 0.55,
    /** Things: how fast they leave, how much of that is upwards, how fast they turn, and how many there can be. */
    throw: { speed: 8.5, up: 1.7, spin: 5, most: 5 },
    /** A copy does not last: out of sight for so long, once it has been there for so long. */
    fades: { unseen: 4, after: 12 },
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
    /** The first time, how long before it is certain that he has been seen. */
    known: 0.45,
    glimpsed: 1.4,
    /** Out of sight for this long, he may be there again. */
    again: 90,
  },
  save: { trailInterval: 2, trailLimit: 1800, keepRuns: 6, keepPhotos: 24, autosave: 15 },
} as const;
