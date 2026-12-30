/**
 * How everybody in the game is drawn: light in two flat tones with a hard edge between them, and a
 * black line round each shape. Colours are linear.
 */
export type Rgb = readonly [number, number, number];
export interface CelLook {
  /** What its own colour is multiplied by: on something that is almost black, two tones would not be told apart. */
  lift: Rgb;
  /** What is left of that away from the light, under a roof. */
  shade: Rgb;
  /** The light along its edges. */
  rim: Rgb;
  /** How much of the detail of its painting is left out: levels of its texture. */
  flat: number;
  /** 1 for hair, whose light is a broken ring; 0 for the rest. */
  hair?: 1;
  /** What that ring is made of. */
  ring?: Rgb;
}
/** The line: how wide in a picture 900 points high, how wide at the most in metres, and how far behind the shape, so that only its edges show. */
export interface InkLook { wide: number; most: number; behind: number; colour: Rgb }

const BLACK: Rgb = [0.0028, 0.0024, 0.004];
/** On skin, the darkest of its own colour. */
const WARM: Rgb = [0.0091, 0.0027, 0.0027];

export const CEL = {
  skin: { lift: [1, 1, 1], shade: [0.6, 0.42, 0.47], rim: [0.061, 0.019, 0.01], flat: 0 },
  eyes: { lift: [1, 1, 1], shade: [1, 1, 1], rim: [0, 0, 0], flat: 0 },
  hair: { lift: [0.94, 0.95, 0.86], shade: [0.26, 0.26, 0.29], rim: [0.0086, 0.0086, 0.0103], flat: 0, hair: 1, ring: [0.03, 0.03, 0.034] },
  cloth: { lift: [1.9, 1.9, 2.0], shade: [0.42, 0.41, 0.5], rim: [0.048, 0.048, 0.08], flat: 1 },
  jester: { lift: [0.72, 0.72, 0.68], shade: [0.34, 0.33, 0.39], rim: [0.07, 0.069, 0.082], flat: 0 },
  teeth: { lift: [1, 1, 1], shade: [1, 1, 1], rim: [0, 0, 0], flat: 0 },
  trio: { lift: [1, 1, 1], shade: [0.36, 0.34, 0.42], rim: [0.05, 0.05, 0.06], flat: 1.5 },
} as const satisfies Record<string, CelLook>;

export const INK = {
  head: { wide: 2.6, most: 0.004, behind: 0.0016, colour: WARM },
  hands: { wide: 2.5, most: 0.0036, behind: 0.0006, colour: WARM },
  hair: { wide: 2.9, most: 0.0042, behind: 0.001, colour: BLACK },
  cloth: { wide: 3.2, most: 0.005, behind: 0.0006, colour: BLACK },
  jester: { wide: 3.6, most: 0.005, behind: 0.0006, colour: BLACK },
  trio: { wide: 3.4, most: 0.007, behind: 0.0006, colour: BLACK },
  sun: { wide: 3.6, most: 0.011, behind: 0.0006, colour: BLACK },
} as const satisfies Record<string, InkLook>;
