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
  save: { trailInterval: 2, trailLimit: 1800, keepRuns: 6, keepPhotos: 24, autosave: 15 },
} as const;
