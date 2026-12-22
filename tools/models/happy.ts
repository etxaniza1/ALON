import type { GlbNode } from './glb.ts';
import { ellipsoid, limb, make, sphere } from './kit.ts';
import { C } from './palette.ts';
import { blend, box, cut, displace, torusY, union, type Sdf } from './sdf.ts';

/**
 * The host of a programme. Two metres of felt and foam, in pieces that turn about the joints a
 * person would have. He faces +Z with his arms hanging.
 */
const SKIN = '#f3d3b0', SUIT = C.butter, LEGS = C.sky, GLOVE = '#f7f3ea';

const smile = ((): Sdf => {
  const parts: Sdf[] = [];
  for (let i = 0; i < 12; i++) {
    const a = -1.02 + (i / 12) * 2.04, b = -1.02 + ((i + 1) / 12) * 2.04, p = (t: number): [number, number, number] => {
      const x = Math.sin(t) * 0.205, y = 1.755 - Math.cos(t) * 0.145;
      return [x, y, Math.sqrt(Math.max(0, 0.335 ** 2 - x * x - ((y - 1.76) * 1.05) ** 2)) - 0.002];
    };
    parts.push(limb(...p(a), ...p(b), 0.011));
  }
  return union(...parts);
})();

export const buildHappy = (): GlbNode[] => {
  const head = make(0.016, [-0.42, 1.38, -0.4, 0.42, 2.24, 0.44],
    [cut(blend(0.05, ellipsoid(0, 1.76, 0, 0.335, 0.318, 0.33), sphere(-0.335, 1.75, -0.02, 0.06), sphere(0.335, 1.75, -0.02, 0.06), ellipsoid(0, 1.735, 0.335, 0.035, 0.03, 0.03)), (x, y, z) => smile(x, y, z) - 0.006, 0.015), { color: SKIN }],
    // A curl, combed once.
    [blend(0.03, limb(0, 2.05, 0, 0.01, 2.13, 0.03, 0.028, 0.024), limb(0.01, 2.13, 0.03, 0.08, 2.17, 0.05, 0.024, 0.02), limb(0.08, 2.17, 0.05, 0.12, 2.12, 0.06, 0.02, 0.016)), { color: C.lilac, gloss: 0.3 }]);
  const face = make(0.0095, [-0.3, 1.5, 0.1, 0.3, 1.95, 0.4],
    [smile, { color: '#5a1410' }],
    [union(ellipsoid(-0.215, 1.69, 0.235, 0.055, 0.045, 0.03), ellipsoid(0.215, 1.69, 0.235, 0.055, 0.045, 0.03)), { color: C.coral }],
    [union(ellipsoid(-0.115, 1.83, 0.292, 0.078, 0.092, 0.035), ellipsoid(0.115, 1.83, 0.292, 0.078, 0.092, 0.035)), { color: '#fbf9f2', gloss: 1 }],
    // Straight ahead, always. The left one a little less so.
    [union(ellipsoid(-0.108, 1.828, 0.32, 0.041, 0.048, 0.0145), ellipsoid(0.112, 1.832, 0.32, 0.041, 0.048, 0.0145)), { color: '#0d0b10', gloss: 1 }]);
  const ruff = displace(torusY(0, 1.445, 0, 0.185, 0.055), (x, _y, z) => 0.022 * Math.sin(Math.atan2(z, x) * 11));
  const torso = make(0.02, [-0.42, 0.72, -0.36, 0.42, 1.56, 0.4],
    [blend(0.09, ellipsoid(0, 1.05, 0.01, 0.325, 0.31, 0.27), ellipsoid(0, 1.3, 0, 0.255, 0.19, 0.19), sphere(-0.24, 1.35, 0, 0.09), sphere(0.24, 1.35, 0, 0.09)), { color: SUIT, pattern: 7 }],
    [ruff, { color: GLOVE }], [union(ellipsoid(0, 1.24, 0.215, 0.036, 0.036, 0.026), ellipsoid(0, 1.1, 0.272, 0.036, 0.036, 0.026), ellipsoid(0, 0.96, 0.278, 0.036, 0.036, 0.026)), { color: C.tomato, gloss: 0.6 }],
    [blend(0.02, ellipsoid(-0.08, 1.4, 0.24, 0.085, 0.052, 0.032), ellipsoid(0.08, 1.4, 0.24, 0.085, 0.052, 0.032), sphere(0, 1.4, 0.252, 0.034)), { color: C.tomato }]);
  const nodes: GlbNode[] = [{ name: 'head', mesh: { ...head, position: [...head.position], index: [...head.index] }, pivot: [0, 1.47, 0], error: 0.0012 }, { name: 'face', mesh: face, pivot: [0, 1.47, 0], error: 0.0006 }, { name: 'torso', mesh: torso, pivot: [0, 0.95, 0], error: 0.0015 }];
  const fingers = (s: number): Sdf => blend(0.022, ellipsoid(s * 0.5, 0.74, 0.02, 0.05, 0.068, 0.06), limb(s * 0.49, 0.7, 0.05, s * 0.49, 0.625, 0.055, 0.021), limb(s * 0.5, 0.7, 0.01, s * 0.5, 0.612, 0.01, 0.022), limb(s * 0.49, 0.7, -0.03, s * 0.49, 0.63, -0.035, 0.021), limb(s * 0.47, 0.75, 0.06, s * 0.44, 0.69, 0.095, 0.021));
  for (const [side, s] of [['l', -1], ['r', 1]] as const) {
    const around = (x0: number, x1: number, y0: number, y1: number, z: number): [number, number, number, number, number, number] => [Math.min(s * x0, s * x1), y0, -z, Math.max(s * x0, s * x1), y1, z];
    nodes.push(
      { name: `arm_${side}`, pivot: [s * 0.28, 1.36, 0], error: 0.0015, mesh: make(0.018, around(0.15, 0.62, 0.95, 1.5, 0.16), [blend(0.03, limb(s * 0.28, 1.36, 0, s * 0.44, 1.06, 0, 0.088, 0.08)), { color: SUIT, pattern: 7 }]) },
      { name: `fore_${side}`, pivot: [s * 0.44, 1.06, 0], error: 0.0012, mesh: make(0.0145, around(0.32, 0.62, 0.56, 1.18, 0.16),
        [limb(s * 0.44, 1.06, 0, s * 0.49, 0.84, 0.01, 0.079, 0.068), { color: SUIT, pattern: 7 }], [blend(0.01, fingers(s), torusY(s * 0.493, 0.815, 0.012, 0.055, 0.02)), { color: GLOVE }]) },
      { name: `leg_${side}`, pivot: [s * 0.13, 0.86, 0], error: 0.0015, mesh: make(0.019, around(0, 0.29, 0.34, 1.0, 0.19), [limb(s * 0.13, 0.86, 0, s * 0.145, 0.46, 0, 0.13, 0.098), { color: LEGS, pattern: 8 }]) },
      { name: `shin_${side}`, pivot: [s * 0.145, 0.46, 0], error: 0.0015, mesh: make(0.018, around(0, 0.31, -0.03, 0.6, 0.38),
        [limb(s * 0.145, 0.46, 0, s * 0.15, 0.15, 0, 0.097, 0.088), { color: LEGS, pattern: 8 }],
        [blend(0.05, ellipsoid(s * 0.155, 0.075, 0.12, 0.105, 0.078, 0.2), ellipsoid(s * 0.15, 0.1, -0.03, 0.09, 0.1, 0.1), box(s * 0.153, 0.016, 0.07, 0.1, 0.016, 0.2, 0.014)), { color: C.tomato, gloss: 0.7 }]) },
    );
  }
  return nodes;
};

/** Somebody small, all in one colour, as if cut out of the picture. One sits, one stands. */
export const buildShades = (): GlbNode[] => [
  { name: 'shade_sit', error: 0.003, mesh: make(0.03, [-0.32, -0.02, -0.28, 0.32, 1.25, 0.55],
    [blend(0.06, ellipsoid(0, 1.0, 0, 0.17, 0.18, 0.17), limb(0, 0.86, 0, 0, 0.76, 0, 0.055), ellipsoid(0, 0.62, 0, 0.17, 0.22, 0.12), limb(-0.09, 0.5, 0, -0.1, 0.49, 0.34, 0.07, 0.055), limb(0.09, 0.5, 0, 0.1, 0.49, 0.34, 0.07, 0.055), limb(-0.1, 0.49, 0.34, -0.1, 0.12, 0.36, 0.052, 0.045), limb(0.1, 0.49, 0.34, 0.1, 0.12, 0.36, 0.052, 0.045),
      limb(-0.16, 0.74, 0, -0.14, 0.52, 0.22, 0.045, 0.04), limb(0.16, 0.74, 0, 0.14, 0.52, 0.22, 0.045, 0.04)), { color: C.ink }]) },
  { name: 'shade_stand', error: 0.003, mesh: make(0.03, [-0.32, -0.05, -0.25, 0.32, 1.4, 0.25],
    [blend(0.06, ellipsoid(0, 1.14, 0, 0.17, 0.18, 0.17), limb(0, 1.0, 0, 0, 0.9, 0, 0.055), ellipsoid(0, 0.74, 0, 0.165, 0.26, 0.12), limb(-0.09, 0.55, 0, -0.1, 0.04, 0, 0.07, 0.05), limb(0.09, 0.55, 0, 0.1, 0.04, 0, 0.07, 0.05), limb(-0.16, 0.88, 0, -0.21, 0.5, 0.02, 0.045, 0.038), limb(0.16, 0.88, 0, 0.21, 0.5, 0.02, 0.045, 0.038)), { color: C.ink }]) },
];
