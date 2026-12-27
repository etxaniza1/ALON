/** What one of his hands does, from between his feet: outwards to its own side, up, and ahead. Metres. */
export interface HandPose {
  /** 1 if the arm is told where to go. If not, it does what the movement it is in does. */
  k: number;
  at: readonly [number, number, number];
  /** Which way the palm and the fingers point: outwards, up, ahead. */
  palm: readonly [number, number, number];
  fingers: readonly [number, number, number];
  /** To which side the elbow goes. */
  elbow: readonly [number, number, number];
  /** From the thumb to the little one: 0 straight, 1 closed. And how far apart they are. */
  curl: readonly [number, number, number, number, number, number?];
}
/** Radians, on top of whatever he is doing: his back, and his head over that. */
export interface Pose { lean: number; side: number; twist: number; nod: number; turn: number; tilt: number; shrug: number; /** Down and back on his knees, and one foot behind the other. */ sink: number; step: number; r: HandPose; l: HandPose }
/** 0 .. 1 mostly. His mouth was made wide open and all teeth: `narrow` makes it a mouth like any other, and `part` is how far open it is left. */
export interface Look { smile: number; crooked: number; brow: number; /** Of the upper lids, how low, and how much lower outside. Of the lower ones, how high. */ lid: number; droop: number; squint: number; /** One eye lower than the other. */ wry: number; narrow: number; part: number }

const DOWN: HandPose = { k: 0, at: [0.34, 1.0, 0.1], palm: [-1, 0, 0], fingers: [0, -1, 0.2], elbow: [0.55, -1, 0], curl: [0.2, 0.25, 0.3, 0.35, 0.4] };
const pose = (p: Partial<Omit<Pose, 'r' | 'l'>> & { r?: Partial<HandPose>; l?: Partial<HandPose> }): Pose => ({
  lean: 0, side: 0, twist: 0, nod: 0, turn: 0, tilt: 0, shrug: 0, sink: 0, step: 0, ...p,
  r: { ...DOWN, ...(p.r && { k: 1 }), ...p.r }, l: { ...DOWN, ...(p.l && { k: 1 }), ...p.l },
});
const look = (l: Partial<Look>): Look => ({ smile: 0.25, crooked: 0, brow: 0, lid: 0.2, droop: 0, squint: 0, wry: 0, narrow: 1, part: 0, ...l });

/** For a hand that lies on his own chest or waist: the elbow well out, and the forearm across. */
const ACROSS = [1, -0.35, -0.1] as const;
const OPEN = [0, 0.05, 0.08, 0.12, 0.2] as const, SOFT = [0.1, 0.2, 0.3, 0.4, 0.5] as const, TWO = [1, 0, 0, 1, 1, 0.16] as const, ONE = [0.8, 0, 1, 1, 1] as const, CLAW = [0.1, 0.28, 0.3, 0.3, 0.28, 0.2] as const;

export const POSES = {
  still: pose({}),
  /** In over their shoulder, from one side; and there, a hand up, with the fingers saying hello. */
  leaning: pose({ lean: 0.1, side: 0.3, tilt: 0.42, turn: -0.1, shrug: 0.12 }),
  greeting: pose({ lean: 0.16, side: 0.1, tilt: -0.24, shrug: 0.1, l: { at: [0.17, 1.58, 0.4], palm: [-0.15, 0, 1], fingers: [0.12, 1, 0.05], curl: [0.05, 0.05, 0.05, 0.05, 0.05, 0.12] } }),
  /** The bow. First up, with one hand drawn high and wide; then down over one knee, that hand to his waist and the other out behind him; and from there he looks up. */
  gathering: pose({ lean: -0.16, nod: -0.16, twist: -0.12, tilt: -0.06, step: 0.35, r: { at: [0.5, 1.72, 0.3], palm: [-0.1, 0.35, 0.95], fingers: [0.55, 0.85, 0.05], curl: OPEN }, l: { at: [0.42, 1.12, 0.22], palm: [0, 0.6, 0.8], fingers: [0.9, -0.1, 0.4], curl: SOFT } }),
  bowing: pose({ lean: 0.62, nod: 0.5, twist: 0.1, sink: 1, step: 1, r: { at: [0.03, 1.0, 0.28], palm: [0, 0.35, -0.9], fingers: [-0.97, -0.15, 0.12], curl: SOFT, elbow: [1, -0.1, -0.1] }, l: { at: [0.62, 1.3, -0.08], palm: [0.05, 0.45, 0.88], fingers: [0.97, 0.14, -0.15], curl: OPEN, elbow: [0, -0.45, -1] } }),
  lookingup: pose({ lean: 0.5, nod: -0.9, tilt: 0.22, twist: 0.1, sink: 0.9, step: 1, r: { at: [0.03, 1.04, 0.28], palm: [0, 0.35, -0.9], fingers: [-0.97, -0.15, 0.12], curl: SOFT, elbow: [1, -0.1, -0.1] }, l: { at: [0.62, 1.37, -0.05], palm: [0.05, 0.45, 0.88], fingers: [0.97, 0.14, -0.15], curl: OPEN, elbow: [0, -0.45, -1] } }),
  /** Too near, and curious about them. */
  peering: pose({ lean: 0.2, side: 0.05, tilt: 0.34, nod: -0.05, shrug: 0.1 }),
  upright: pose({ lean: -0.05, tilt: -0.08, shrug: -0.05 }),
  /** Out of the glass, all of him behind his hands. */
  lunging: pose({ nod: -0.3, lean: -0.1, r: { at: [0.25, 2.14, 0.3], palm: [-0.2, 1, 0.1], fingers: [0.35, 0.25, -1], curl: CLAW }, l: { at: [0.2, 2.2, 0.36], palm: [-0.2, 1, 0.1], fingers: [0.35, 0.25, -1], curl: CLAW } }),
  /** Just after: the thumb off the middle finger, up beside his face. */
  snapping: pose({ lean: 0.04, side: -0.04, tilt: 0.16, twist: 0.06, r: { at: [0.29, 1.56, 0.32], palm: [-0.75, 0.1, 0.65], fingers: [0.05, 1, 0.12], curl: ONE } }),
  /** A finger on his lips. */
  hushing: pose({ lean: 0.08, nod: 0.06, tilt: 0.1, r: { at: [-0.02, 1.525, 0.43], palm: [-0.85, 0, -0.5], fingers: [-0.02, 1, 0.05], curl: ONE } }),
  /** Two fingers: twice. */
  two: pose({ side: -0.05, twist: 0.1, tilt: 0.14, r: { at: [0.23, 1.55, 0.36], palm: [0.1, 0, 1], fingers: [0.1, 1, 0.1], curl: TWO } }),
  /** An open hand passed over everybody, palm down: nobody. */
  nobody: pose({ lean: 0.12, twist: -0.14, nod: 0.1, tilt: -0.1, r: { at: [0.31, 1.33, 0.42], palm: [0, -1, 0.2], fingers: [0.45, 0.05, 0.9], curl: OPEN } }),
  /** Waiting for them to say something. */
  listening: pose({ lean: 0.08, side: 0.08, tilt: 0.3, turn: 0.12, l: { at: [0.1, 1.27, 0.25], palm: [-0.5, 0.2, -0.85], fingers: [-0.95, 0.12, 0.15], curl: SOFT, elbow: ACROSS } }),
  /** A hand on his chest: he was. */
  me: pose({ lean: -0.06, nod: 0.12, tilt: 0.1, shrug: 0.12, r: { at: [0.12, 1.33, 0.32], palm: [-0.15, 0, -1], fingers: [-0.95, 0.18, 0.08], curl: SOFT, elbow: ACROSS } }),
  /** A hand by his mouth, as one calls somebody who is far away. */
  calling: pose({ lean: 0.06, twist: 0.12, tilt: -0.12, nod: -0.06, l: { at: [0.2, 1.5, 0.27], palm: [-0.75, 0, 0.6], fingers: [-0.1, 1, 0.12], curl: SOFT } }),
  /** And the same hand, to tell them something that nobody else should hear. */
  telling: pose({ lean: 0.2, side: 0.06, twist: 0.08, tilt: 0.16, nod: -0.06, l: { at: [0.19, 1.5, 0.3], palm: [-0.9, 0, 0.25], fingers: [-0.05, 1, 0.1], curl: OPEN } }),
  /** They have it. */
  pointing: pose({ lean: 0.14, nod: 0.04, tilt: -0.08, r: { at: [0.17, 1.36, 0.5], palm: [-0.55, -0.8, 0], fingers: [-0.12, 0.06, 1], curl: ONE } }),
  /** Past them, to where they were looking. */
  yonder: pose({ lean: 0.1, twist: -0.22, turn: 0.22, tilt: -0.1, l: { at: [0.33, 1.4, 0.34], palm: [-0.3, 0.75, 0.6], fingers: [0.8, 0.25, 0.4], curl: SOFT } }),
  shrugging: pose({ shrug: 0.3, tilt: 0.2, nod: 0.05, r: { at: [0.4, 1.2, 0.3], palm: [0, 1, 0.3], fingers: [0.8, 0.1, 0.6], curl: OPEN }, l: { at: [0.4, 1.2, 0.3], palm: [0, 1, 0.3], fingers: [0.8, 0.1, 0.6], curl: OPEN } }),
  /** One hand over the other, with nothing in either. */
  covering: pose({ lean: 0.06, nod: 0.14, tilt: -0.1, l: { at: [-0.02, 1.4, 0.52], palm: [0, 0, -1], fingers: [-0.88, 0.42, 0.1], curl: OPEN } }),
  offering: pose({ lean: 0.08, side: -0.06, twist: 0.12, tilt: 0.18, l: { at: [0.42, 1.28, 0.3], palm: [-0.35, 0.75, 0.5], fingers: [0.75, 0.1, 0.55], curl: SOFT } }),
  /** That hand has done its part, and only hangs there. */
  holding: pose({ lean: 0.08, side: -0.06, twist: 0.12, tilt: 0.1 }),
  waiting: pose({ lean: 0.03, side: 0.05, tilt: 0.26, twist: 0.06 }),
  /** His head goes over with the card: the other way up. */
  round: pose({ lean: 0.12, nod: 0.06, tilt: -0.24 }),
  /** Down to the card, to blow on it. */
  blowing: pose({ lean: 0.22, side: -0.12, nod: 0, turn: -0.1, tilt: -0.1 }),
  proud: pose({ lean: -0.08, tilt: 0.14, twist: -0.06, r: { at: [0.1, 1.2, 0.24], palm: [0, 0.4, -0.9], fingers: [-0.9, 0.1, 0.2], curl: SOFT, elbow: ACROSS }, l: { at: [0.06, 1.17, 0.27], palm: [0, 0.4, -0.9], fingers: [-0.9, 0.1, 0.2], curl: SOFT, elbow: ACROSS } }),
  /** What they are shown, gathered in; and given back. */
  taking: pose({ lean: -0.04, nod: 0.1, shrug: 0.08, tilt: -0.12, r: { at: [0.14, 1.36, 0.27], palm: [-0.4, 0.3, -0.9], fingers: [-0.85, 0.45, 0.15], curl: SOFT, elbow: ACROSS }, l: { at: [0.14, 1.32, 0.29], palm: [-0.4, 0.3, -0.9], fingers: [-0.85, 0.45, 0.15], curl: SOFT, elbow: ACROSS } }),
  giving: pose({ lean: 0.16, nod: -0.02, tilt: 0.08, twist: 0.16, r: { at: [0.2, 1.47, 0.58], palm: [0, 0.1, 1], fingers: [0.15, 1, 0], curl: OPEN }, l: { at: [0.32, 1.12, 0.22], palm: [-0.2, 0.7, 0.5], fingers: [0.5, 0, 0.9], curl: SOFT } }),
  /** An open hand that comes down over their eyes. */
  closing: pose({ lean: 0.12, nod: 0.05, tilt: 0.1, r: { at: [-0.02, 1.53, 0.62], palm: [0, -0.15, 1], fingers: [-0.1, 1, 0.15], curl: OPEN } }),
} as const satisfies Record<string, Pose>;
export type PoseId = keyof typeof POSES;

export const LOOKS = {
  calm: look({ smile: 0.25, lid: 0.3 }),
  curious: look({ smile: 0.1, brow: 0.9, lid: 0, wry: 0.35 }),
  knowing: look({ smile: 0.5, crooked: 0.9, lid: 0.5, squint: 0.15, wry: 0.15 }),
  playful: look({ smile: 0.9, crooked: 0.3, brow: 0.4, lid: 0.12, squint: 0.35 }),
  /** The eyes smile more than the mouth. */
  warm: look({ smile: 0.8, lid: 0.25, squint: 0.6, droop: 0.15 }),
  sorry: look({ smile: -0.3, brow: 0.5, lid: 0.3, droop: 0.55 }),
  grave: look({ smile: -0.25, brow: -0.5, lid: 0.45, droop: -0.1 }),
  intent: look({ smile: 0, brow: -0.2, lid: 0.35, squint: 0.45 }),
  /** All eyes. */
  lunging: look({ smile: 0.15, brow: 0.9, lid: -0.3, squint: -0.2 }),
  /** Lips drawn together, and hardly apart. */
  blow: look({ smile: 0, narrow: 1.55, part: 0.07, brow: 0.6, lid: 0.35 }),
} as const satisfies Record<string, Look>;
export type LookId = keyof typeof LOOKS;
