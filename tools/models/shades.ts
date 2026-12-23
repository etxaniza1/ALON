import type { GlbNode } from './glb.ts';
import { ellipsoid, limb, make } from './kit.ts';
import { C } from './palette.ts';
import { blend } from './sdf.ts';

/** Somebody small, all in one colour, as if cut out of the picture. One sits, one stands. */
export const buildShades = (): GlbNode[] => [
  { name: 'shade_sit', error: 0.003, mesh: make(0.03, [-0.32, -0.02, -0.28, 0.32, 1.25, 0.55],
    [blend(0.06, ellipsoid(0, 1.0, 0, 0.17, 0.18, 0.17), limb(0, 0.86, 0, 0, 0.76, 0, 0.055), ellipsoid(0, 0.62, 0, 0.17, 0.22, 0.12), limb(-0.09, 0.5, 0, -0.1, 0.49, 0.34, 0.07, 0.055), limb(0.09, 0.5, 0, 0.1, 0.49, 0.34, 0.07, 0.055), limb(-0.1, 0.49, 0.34, -0.1, 0.12, 0.36, 0.052, 0.045), limb(0.1, 0.49, 0.34, 0.1, 0.12, 0.36, 0.052, 0.045),
      limb(-0.16, 0.74, 0, -0.14, 0.52, 0.22, 0.045, 0.04), limb(0.16, 0.74, 0, 0.14, 0.52, 0.22, 0.045, 0.04)), { color: C.ink }]) },
  { name: 'shade_stand', error: 0.003, mesh: make(0.03, [-0.32, -0.05, -0.25, 0.32, 1.4, 0.25],
    [blend(0.06, ellipsoid(0, 1.14, 0, 0.17, 0.18, 0.17), limb(0, 1.0, 0, 0, 0.9, 0, 0.055), ellipsoid(0, 0.74, 0, 0.165, 0.26, 0.12), limb(-0.09, 0.55, 0, -0.1, 0.04, 0, 0.07, 0.05), limb(0.09, 0.55, 0, 0.1, 0.04, 0, 0.07, 0.05), limb(-0.16, 0.88, 0, -0.21, 0.5, 0.02, 0.045, 0.038), limb(0.16, 0.88, 0, 0.21, 0.5, 0.02, 0.045, 0.038)), { color: C.ink }]) },
];
