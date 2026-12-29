import { smoothstep } from '../../../core/math.ts';
import { AREAS, CELLS, SUITS, type Suit } from '../../lab/layout.ts';
import { START, WORLD_SIZE } from '../HeightField.ts';
import { HOUSE, WAY_ON } from '../houseSite.ts';

/** Where the few things stand that are to be found round the house. Pure data and functions. */

/** Posts with a wire, from one end of the world to the other. The first is the one by the house. */
export const SPACING = 64;
export const POSTS = WORLD_SIZE / SPACING;
export const POST = { height: 7.6, arm: 0.62, /** Where the wires hang, from the ground. */ wire: 7.28, /** And where the plate is. */ plate: 1.75 } as const;
export const postAt = (i: number): { x: number; z: number } => ({ x: 8.5 + ((i + POSTS / 2) % POSTS - POSTS / 2) * SPACING, z: -13 + (i === 0 ? 0 : 2.2 * Math.sin(i * 2.4)) });
/** The wire comes down to the house here. */
export const EAVES = { x: 4.6, y: HOUSE.eaves - 0.25, z: HOUSE.back } as const;
/** On this one there is something to pick up. */
export const PHONE = { post: 1, y: 1.42 } as const;

/** By the way from where they wake up to the house, facing whoever comes. */
export const SIGN = { x: -1.5, z: 92, half: 0.95, y0: 0.95, y1: 2.05 } as const;

/** Where the television has always been looking from. */
export const CHAIR = { x: 10, z: 32.2, seat: 0.45 } as const;

/** Stakes round where somebody was lying, and a string. It is open where they went. */
export const STAKES = { x: START.x, z: START.z, r: 3.3, n: 8, h: 0.62, /** Half as wide as the way out, in radians. */ open: 0.85 } as const;
export const stakeAt = (i: number): { x: number; z: number; a: number } => {
  // From one side of the way out, round by the back, to the other. The house is that way.
  const out = Math.atan2(-STAKES.x, -STAKES.z), a = out + STAKES.open + ((Math.PI * 2 - STAKES.open * 2) * i) / (STAKES.n - 1), r = STAKES.r + 0.22 * Math.sin(i * 4.1);
  return { x: STAKES.x + Math.sin(a) * r, z: STAKES.z + Math.cos(a) * r, a };
};
/** The one with the label. */
export const LABELLED = 4;

/** Each comes up from one of the rooms under there, right over it. */
export const VENTS: readonly { suit: Suit; x: number; z: number }[] = SUITS.map((suit) => ({ suit, x: WAY_ON.x + CELLS[suit].x, z: WAY_ON.z + (AREAS[suit].z0 + AREAS[suit].z1) / 2 }));
/** Out of this one somebody came. */
export const OPENED: Suit = 'spades';

/** What it does to the grass: x = how bare, y = how much of the soil shows. */
export const worn = (x: number, z: number): [number, number] => {
  let bare = 0, earth = 0;
  const disc = (cx: number, cz: number, r: number, soft: number, e: number): void => { const k = 1 - smoothstep(r, r + soft, Math.hypot(x - cx, z - cz)); bare = Math.max(bare, k); earth = Math.max(earth, k * e); };
  disc(CHAIR.x, CHAIR.z + 0.1, 0.7, 1.1, 0.8);
  for (const v of VENTS) disc(v.x, v.z, v.suit === OPENED ? 1.1 : 0.6, 0.8, v.suit === OPENED ? 1 : 0.4);
  for (let i = -3; i <= 3; i++) { const p = postAt((i + POSTS) % POSTS); disc(p.x, p.z, 0.3, 0.7, 0.6); }
  return [bare, earth];
};
