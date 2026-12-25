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
  /** The sun through the windows of the house. Angles in degrees. */
  windowSun: {
    /** From the middle of its face to the rim, and to the tips of the rays. */
    disc: 4,
    rays: 5.95,
    /** Where it hangs: never lower or higher than this. */
    low: 5.3,
    high: 28,
    /** Beside the bar in the middle of the window, as a share of half its width; and how far its frame comes down. */
    aside: 0.45,
    frame: 0.06,
    /** How long the face lasts once it is looked at, and at the most while it is only somewhere on the screen. */
    looked: 0.13,
    glimpsed: 0.55,
    /** Looked at: this near the middle of the view. */
    gaze: 20,
    /** Out of sight for this long, it has a face again. */
    again: 45,
  },
  /** The glass above the basin, seen over the shoulder in the hand mirror, and who is in it. */
  twice: {
    /** How far from the glass they may stand, with their back to it, and how far to one side. */
    near: 0.45,
    far: 2.15,
    aside: 1.1,
    /** Where the hand mirror looks back from: this far ahead, and past their head by this much. */
    ahead: 0.9,
    past: 0.38,
    fov: 41,
    /** He stands this far beyond them, seen from the glass, and is this tall, horns included. */
    beyond: 0.55,
    tall: 2.05,
    /** How long he lasts once he is in plain view, and at the most from when he could first be made out. */
    looked: 0.6,
    glimpsed: 1.4,
    /** Out of sight for this long, he may be there again. */
    again: 90,
  },
  save: { trailInterval: 2, trailLimit: 1800, keepRuns: 6, keepPhotos: 24, autosave: 15 },
} as const;
