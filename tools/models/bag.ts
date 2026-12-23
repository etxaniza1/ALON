import type { GlbNode } from './glb.ts';
import { ellipsoid, limb, make, metal, sheet, sphere, lift } from './kit.ts';
import { emptyMesh, merge, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import { blend, box, cut, cylinder, cylinderZ, torusY, torusZ, union, type Sdf } from './sdf.ts';

/** Things that fit in a hand. Modelled at the origin, the working end towards -Z, in metres. */

const camera = (): Mesh => merge(make(0.0045, [-0.09, -0.065, -0.095, 0.09, 0.075, 0.06],
  [cut(blend(0.012, box(0, 0, 0, 0.074, 0.05, 0.036, 0.014), box(0, -0.034, -0.02, 0.07, 0.018, 0.045, 0.01), box(-0.045, 0.052, 0, 0.02, 0.012, 0.02, 0.006)), box(0, -0.034, -0.066, 0.05, 0.003, 0.02, 0.001)), { color: C.cream, gloss: 0.5 }],
  [cylinderZ(0.012, 0.004, -0.045, 0.034, 0.018, 0.006), { color: C.ink, gloss: 0.5 }], [cylinderZ(0.012, 0.004, -0.06, 0.024, 0.006, 0.003), { color: '#25405e', gloss: 1 }],
  [box(-0.045, 0.028, -0.037, 0.019, 0.013, 0.006, 0.004), { color: '#fdfbf2', gloss: 1 }], [sphere(0.055, 0.053, -0.005, 0.0105), { color: C.tomato, gloss: 0.8 }]),
make(0.0035, [-0.08, -0.03, -0.045, 0.08, -0.002, 0.045], ...[C.tomato, C.butter, C.mint].map((color, i): [Sdf, { color: string }] => [box(0, -0.006 - i * 0.0062, -0.034, 0.0746, 0.0026, 0.0045, 0.001), { color }])));

const binoculars = (): Mesh => {
  const barrel = (s: number): Sdf => blend(0.008, cylinderZ(s * 0.036, 0, -0.03, 0.03, 0.045, 0.006), cylinderZ(s * 0.031, 0, 0.045, 0.021, 0.035, 0.006));
  return make(0.0048, [-0.08, -0.045, -0.09, 0.08, 0.045, 0.095], [union(barrel(-1), barrel(1)), { color: C.mint, gloss: 0.5 }], [union(cylinderZ(0, 0.006, 0, 0.012, 0.04, 0.003), box(0, 0.004, -0.02, 0.02, 0.006, 0.012, 0.003)), { color: C.ink }],
    [union(cylinderZ(-0.036, 0, -0.07, 0.0255, 0.006, 0.002), cylinderZ(0.036, 0, -0.07, 0.0255, 0.006, 0.002)), { color: '#26405c', gloss: 1 }], [union(torusZ(-0.031, 0, 0.078, 0.02, 0.005), torusZ(0.031, 0, 0.078, 0.02, 0.005)), { color: C.ink }]);
};

const radio = (): Mesh => {
  const holes: Sdf[] = [];
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) if (Math.hypot(i, j) < 3.3) holes.push(cylinderZ(-0.032 + i * 0.0095, -0.002 + j * 0.0105, 0.036, 0.003, 0.01, 0));
  return merge(make(0.0042, [-0.1, -0.065, -0.05, 0.1, 0.1, 0.055],
    [cut(box(0, 0, 0, 0.086, 0.052, 0.03, 0.016), union(...holes)), { color: C.tomato, gloss: 0.5 }], [union(cylinderZ(0.05, 0.016, 0.033, 0.021, 0.006, 0.003), cylinderZ(0.05, -0.028, 0.033, 0.011, 0.007, 0.003)), { color: C.cream, gloss: 0.4 }],
    [box(0.051, 0.027, 0.041, 0.0018, 0.008, 0.002, 0.001), { color: C.ink }], [union(limb(-0.07, 0.05, 0, -0.06, 0.082, 0, 0.0055), limb(-0.06, 0.082, 0, 0.05, 0.082, 0, 0.0055), limb(0.05, 0.082, 0, 0.06, 0.05, 0, 0.0055)), { color: C.cream }]),
  make(0.0042, [0.05, 0.04, -0.04, 0.16, 0.3, 0.01], [union(limb(0.074, 0.045, -0.018, 0.13, 0.27, -0.026, 0.0035), sphere(0.13, 0.272, -0.026, 0.007)), { color: metal, gloss: 1 }]));
};

const torch = (): Mesh => make(0.0042, [-0.05, -0.05, -0.125, 0.05, 0.05, 0.11],
  [cut(blend(0.012, cylinderZ(0, 0, 0.02, 0.0195, 0.082, 0.006), cylinderZ(0, 0, -0.085, 0.037, 0.028, 0.006)), cylinderZ(0, 0, -0.115, 0.031, 0.022, 0.002)), { color: C.sky, gloss: 0.5 }], [cylinderZ(0, 0, -0.096, 0.031, 0.003, 0.001), { color: '#fff3cf', lampGlow: 1, gloss: 1 }],
  [box(0, 0.021, -0.012, 0.006, 0.005, 0.014, 0.003), { color: C.butter }], [union(torusZ(0, 0, 0.055, 0.0195, 0.003), torusZ(0, 0, 0.07, 0.0195, 0.003), torusZ(0, 0, 0.085, 0.0195, 0.003)), { color: C.ink }]);

const musicBox = (): GlbNode[] => [
  { name: 'music', error: 0.0003, mesh: make(0.0045, [-0.075, -0.045, -0.075, 0.075, 0.09, 0.075], [cylinder(0, -0.006, 0, 0.06, 0.032, 0.007), { color: C.lilac, pattern: 5, gloss: 0.5 }], [union(cylinder(0, 0.028, 0, 0.0625, 0.006, 0.004), torusY(0, -0.034, 0, 0.058, 0.006)), { color: C.butter, gloss: 0.7 }],
    // A hill, a house, and room for one figure that has come off.
    [ellipsoid(0, 0.032, 0, 0.044, 0.016, 0.044), { color: C.leaf }], [blend(0.004, ellipsoid(0.016, 0.052, 0, 0.012, 0.014, 0.012)), { color: C.cream }], [cylinder(-0.018, 0.05, 0.008, 0.003, 0.004, 0.001), { color: metal, gloss: 1 }]) },
  { name: 'music_crank', pivot: [0.06, -0.006, 0], error: 0.0002, mesh: make(0.0032, [0.05, -0.02, -0.012, 0.11, 0.045, 0.012], [union(limb(0.056, -0.006, 0, 0.078, -0.006, 0, 0.0038), limb(0.078, -0.006, 0, 0.078, 0.024, 0, 0.0038)), { color: metal, gloss: 1 }], [limb(0.079, 0.025, 0, 0.097, 0.025, 0, 0.0068), { color: C.tomato, gloss: 0.7 }]) },
];

const disc = (r: number, n = 40): Mesh => {
  const m = emptyMesh();
  m.uv = [];
  const point = (x: number, y: number): void => { m.position.push(x * r, y * r, 0); m.normal.push(0, 0, 1); m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 1); m.uv!.push(0.5 + x / 2, 0.5 + y / 2); };
  point(0, 0);
  for (let i = 0; i < n; i++) { point(Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2)); m.index.push(0, i + 1, ((i + 1) % n) + 1); }
  return m;
};
const mirror = (): GlbNode[] => [
  { name: 'mirror', error: 0.0003, mesh: make(0.0034, [-0.095, -0.21, -0.02, 0.095, 0.095, 0.02], [cut(blend(0.012, cylinderZ(0, 0, 0, 0.086, 0.009, 0.006), limb(0, -0.08, 0, 0, -0.185, 0, 0.011, 0.014), sphere(0, -0.19, 0, 0.016)), cylinderZ(0, 0, 0.0105, 0.077, 0.0075, 0.001)), { color: C.pink, gloss: 0.7 }]) },
  { name: 'mirror_glass', mesh: lift(disc(0.075), 0, 0.0065) },
];

const eraser = (): Mesh => make(0.0042, [-0.05, -0.03, -0.07, 0.05, 0.035, 0.07],
  // Used at one corner only, by someone pressing hard.
  [cut(box(0, 0, 0, 0.032, 0.016, 0.055, 0.009), (x, y, z) => 0.049 - (x * 0.45 + y * 0.35 - z * 0.82), 0.006), { color: '#f4b8b4' }], [box(0, 0, 0.022, 0.0345, 0.0182, 0.03, 0.004), { color: C.sky, pattern: 5 }]);

/** The key of the blue door: old, plain, and longer than it needs to be. Its bow towards +Z. */
const key = (): Mesh => make(0.0022, [-0.03, -0.012, -0.055, 0.03, 0.012, 0.05],
  [union((x, y, z) => Math.hypot(Math.hypot(x, z - 0.03) - 0.0135, y) - 0.0036, limb(0, 0, 0.017, 0, 0, -0.045, 0.0032), cylinderZ(0, 0, 0.013, 0.0052, 0.002, 0.001), cut(box(0.009, 0, -0.037, 0.009, 0.0022, 0.0075, 0.0008), box(0.013, 0, -0.037, 0.003, 0.01, 0.0018, 0.0004))), { color: '#d9a93a', gloss: 1 }]);

const print = (): GlbNode[] => [
  { name: 'print', mesh: make(0.004, [-0.055, -0.07, -0.012, 0.055, 0.07, 0.012], [box(0, 0, 0, 0.046, 0.056, 0.0035, 0.002), { color: '#f8f5ec' }]) },
  { name: 'print_picture', mesh: lift(sheet(0.078, 0.078), 0.01, 0.0042) },
];

export const buildBag = (): GlbNode[] => [
  { name: 'camera', error: 0.0003, mesh: camera() }, { name: 'binoculars', error: 0.0003, mesh: binoculars() }, { name: 'radio', error: 0.0003, mesh: radio() }, { name: 'torch', error: 0.0003, mesh: torch() },
  ...musicBox(), ...mirror(), { name: 'eraser', error: 0.0003, mesh: eraser() }, ...print(), { name: 'key', error: 0.0002, mesh: key() },
];
