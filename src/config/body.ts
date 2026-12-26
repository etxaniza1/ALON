/** The back of the right hand, in metres from the wrist: to its outer side, and towards the fingers. From the first finger to the last. */
export const HAND = {
  knuckles: [[-0.0315, 0.0655], [-0.0102, 0.069], [0.0132, 0.066], [0.034, 0.06]],
  middle: [0.0005, 0.034],
  /** That mark from its middle to its top, and how far round the middle it is drawn. */
  mark: 0.0088, ring: 0.0125,
  /** The first finger, from the end of that mark to its tip. */
  finger: { from: [-0.0322, 0.0755], long: 0.074 },
} as const;

/** How the player's body moves with them. Metres, seconds and radians. */
export const BODY = {
  /** Before anything has moved, too: the height of the brows. */
  brow: 1.5395,
  /** Between one blink and the next, at the least and at the most, and how long it takes. */
  blink: { least: 2.2, most: 5.5, takes: 0.2 },
  /** Eyes are never quite still: how much they move, of all they can, and for how long they look at one place. */
  darts: { by: 0.3, least: 0.5, most: 2.4 },
  /** The body stands this much behind the eyes, so that looking down shows a chest and not its inside. */
  behind: 0.08,
  /** And this much more with the chin on the chest, or one would look down one's own collar. */
  stoop: 0.19,
  /** How far in front of the feet the eyes are in each movement of the model. */
  eyes: { Reposo: 0.05, Andar: 0.07, Trotar: 0.095, Correr: 0.125, Agachado: 0.36, Agachado_andar: 0.39, Saltar_aire: 0.1, Saltar_caer: 0.12, Sentado: -0.28 },
  /** Standing, the feet stay where they are until the eyes have turned this far. */
  twist: 0.85,
  /** The legs turn towards where they are going, up to here; the chest goes on facing ahead. */
  sideways: 1.35,
  /** Share of a turn that each part of the back takes. */
  back: { Columna: 0.4, Pecho: 0.4, Cuello: 0.2 },
  /** Height of the seat the sitting movement was made for. */
  seat: 0.45,
  /** While waking up: seconds of the opening, and of the movement of getting up. */
  waking: [[0, 0], [10.4, 3.9], [12.9, 6], [14.3, 7.4], [16.6, 9.9], [20.2, 11.6]],
} as const;
