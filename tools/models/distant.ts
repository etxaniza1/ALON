import type { GlbNode } from './glb.ts';
import { merge, meshSdf, type Mesh } from './mesher.ts';
import { blend, cut, displace, ellipsoid, limb, type Sdf } from './sdf.ts';

/**
 * The far figure: 3.3 m tall. Built to be read at two hundred metres, against the sky, as "a person"
 * for about one second. The proportions then stop agreeing: arms to the shins, a neck that goes on,
 * a coat with no opening, and a face that was left before anyone decided what goes on it.
 */
const COAT = '#2f3448', SKIN = '#d8cfc2', LEG = '#23232f';

const coat: Sdf = displace(
  (x, y, z) => {
    const t = Math.min(1, Math.max(0, (y - 0.75) / 1.75));
    const flare = 0.2 + 0.2 * (1 - t) ** 1.7;
    const body = ellipsoid(0, y, 0, flare, 1, flare * 0.72)(x, y, z);
    const ends = Math.max(0.75 - y, y - 2.52);
    const trunk = Math.max(body * 0.9, ends);
    const shoulders = blend(0.12, limb(-0.23, 2.42, 0, 0.23, 2.42, 0, 0.1), limb(0, 2.4, 0, 0, 2.72, 0.02, 0.1, 0.065))(x, y, z);
    const k = 0.16, h = Math.max(k - Math.abs(trunk - shoulders), 0) / k;
    return Math.min(trunk, shoulders) - h * h * k * 0.25;
  },
  // Cloth folds that deepen towards the hem.
  (x, y, z) => 0.022 * Math.max(0, 1.9 - y) * Math.sin(Math.atan2(z, x) * 9 + y * 1.5),
);

const head = (): Mesh => {
  const skull = blend(0.09, ellipsoid(0, 3.05, 0, 0.155, 0.235, 0.17), limb(0, 2.68, 0, 0, 2.95, 0, 0.058, 0.07));
  const sockets = blend(0.03, ellipsoid(-0.062, 3.08, 0.17, 0.034, 0.05, 0.045), ellipsoid(0.066, 3.07, 0.17, 0.034, 0.05, 0.045));
  return merge(
    meshSdf(cut(skull, sockets, 0.04), [-0.25, 2.6, -0.25, 0.25, 3.35, 0.25], 0.02, { color: SKIN }),
    meshSdf(sockets, [-0.12, 2.98, 0.08, 0.12, 3.16, 0.15], 0.01, { color: '#4a4344' }),
  );
};

const arm = (s: number): Mesh => merge(
  meshSdf(blend(0.05, limb(0.3 * s, 2.4, 0, 0.37 * s, 1.65, 0.01, 0.078, 0.06), limb(0.37 * s, 1.65, 0.01, 0.36 * s, 0.95, 0.06, 0.06, 0.068)),
    [Math.min(0.2 * s, 0.5 * s), 0.85, -0.12, Math.max(0.2 * s, 0.5 * s), 2.52, 0.18], 0.028, { color: COAT }),
  // Mittens rather than hands: the fingers were never separated.
  meshSdf(blend(0.05, limb(0.36 * s, 0.95, 0.06, 0.355 * s, 0.82, 0.07, 0.036), ellipsoid(0.355 * s, 0.68, 0.08, 0.036, 0.14, 0.06), limb(0.355 * s, 0.75, 0.1, 0.33 * s, 0.64, 0.15, 0.021)),
    [Math.min(0.25 * s, 0.45 * s), 0.5, -0.02, Math.max(0.25 * s, 0.45 * s), 1.0, 0.2], 0.018, { color: SKIN }),
);

const leg = (s: number): Mesh =>
  meshSdf(blend(0.06, limb(0.1 * s, 1.0, 0, 0.1 * s, 0.1, 0, 0.066, 0.05), ellipsoid(0.1 * s, 0.05, 0.06, 0.07, 0.055, 0.15)),
    [0.1 * s - 0.12, -0.02, -0.14, 0.1 * s + 0.12, 1.1, 0.26], 0.026, { color: LEG });

export const buildDistant = (): GlbNode[] => [
  { name: 'body', mesh: meshSdf(coat, [-0.6, 0.65, -0.5, 0.6, 2.9, 0.5], 0.034, { color: COAT }), error: 0.003 },
  { name: 'head', mesh: head(), error: 0.0015, pivot: [0, 2.74, 0] },
  { name: 'arm_l', mesh: arm(-1), error: 0.002, pivot: [-0.3, 2.4, 0] },
  { name: 'arm_r', mesh: arm(1), error: 0.002, pivot: [0.3, 2.4, 0] },
  { name: 'leg_l', mesh: leg(-1), error: 0.002, pivot: [-0.1, 0.95, 0] },
  { name: 'leg_r', mesh: leg(1), error: 0.002, pivot: [0.1, 0.95, 0] },
];
