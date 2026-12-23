import type { GlbNode } from './glb.ts';
import { emptyMesh, merge, meshSdf, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import { blend, box, cut, cylinder, cylinderZ, displace, ellipsoid, limb, sphere, torusZ, union, vault, type Sdf } from './sdf.ts';

/** Things standing about in The Hills. Each is modelled at the origin, in metres. */

const swing = (): GlbNode[] => {
  const frame = blend(0.05,
    limb(-1.9, 2.5, 0, 1.9, 2.5, 0, 0.055),
    limb(-1.9, 2.5, 0, -2.2, -0.3, 0.95, 0.05), limb(-1.9, 2.5, 0, -2.2, -0.3, -0.95, 0.05),
    limb(1.9, 2.5, 0, 2.2, -0.3, 0.95, 0.05), limb(1.9, 2.5, 0, 2.2, -0.3, -0.95, 0.05),
    sphere(-1.9, 2.5, 0, 0.13), sphere(1.9, 2.5, 0, 0.13));
  const seat = (x: number): Mesh => merge(
    meshSdf(union(limb(x - 0.24, 2.46, 0, x - 0.24, 0.52, 0, 0.013), limb(x + 0.24, 2.46, 0, x + 0.24, 0.52, 0, 0.013)), [x - 0.3, 0.45, -0.05, x + 0.3, 2.55, 0.05], 0.016, { color: '#aab0b8' }),
    meshSdf(box(x, 0.5, 0, 0.3, 0.035, 0.13, 0.03), [x - 0.35, 0.42, -0.2, x + 0.35, 0.58, 0.2], 0.022, { color: C.butter, gloss: 0.4 }),
  );
  return [
    { name: 'swing_frame', mesh: meshSdf(frame, [-2.5, -0.35, -1.2, 2.5, 2.8, 1.2], 0.04, { color: C.tomato, gloss: 0.4 }), error: 0.004 },
    { name: 'swing_seat_a', mesh: seat(-0.75), error: 0.002, pivot: [-0.75, 2.48, 0] },
    { name: 'swing_seat_b', mesh: seat(0.75), error: 0.002, pivot: [0.75, 2.48, 0] },
  ];
};

/** A slide that goes down into the ground instead of ending on it. */
const slide = (): GlbNode => {
  const chute: Sdf = (x, y, z) => {
    const t = Math.min(1, Math.max(0, (z + 0.6) / 5.2));
    const h = 2.6 - 3.3 * (t * t * (3 - 2 * t));
    const tray = Math.max(Math.abs(x) - 0.46, Math.abs(y - h - 0.12) - 0.2, -0.7 - z, z - 4.7);
    const hollow = Math.max(Math.abs(x) - 0.37, h - y);
    return Math.max(tray, -hollow) * 0.75;
  };
  const steps: Sdf[] = [];
  for (let i = 0; i < 8; i++) steps.push(limb(-0.34, 0.25 + i * 0.32, -1.92 + i * 0.16, 0.34, 0.25 + i * 0.32, -1.92 + i * 0.16, 0.035));
  const ladder = blend(0.04, ...steps,
    limb(-0.38, -0.3, -2.2, -0.38, 3.3, -0.62, 0.045), limb(0.38, -0.3, -2.2, 0.38, 3.3, -0.62, 0.045),
    limb(-0.38, 3.3, -0.62, -0.38, 2.7, 0.1, 0.045), limb(0.38, 3.3, -0.62, 0.38, 2.7, 0.1, 0.045),
    limb(-0.38, 2.55, -0.3, -0.5, -0.3, 0.1, 0.045), limb(0.38, 2.55, -0.3, 0.5, -0.3, 0.1, 0.045));
  const mouth = cut(cut(cylinder(0, 0.0, 3.95, 1.0, 0.16, 0.1), cylinder(0, 0.1, 3.95, 0.72, 0.4, 0)), box(0, 0.35, 2.9, 0.5, 0.5, 0.8, 0.02));
  return {
    name: 'slide', error: 0.004,
    mesh: merge(
      meshSdf(chute, [-0.6, -0.8, -0.9, 0.6, 3.2, 4.9], 0.04, { color: C.sky, gloss: 0.6 }),
      meshSdf(ladder, [-0.7, -0.35, -2.4, 0.7, 3.5, 0.3], 0.034, { color: C.butter }),
      meshSdf(mouth, [-1.2, -0.3, 2.8, 1.2, 0.3, 5.1], 0.05, { color: C.cream }),
      meshSdf(cylinder(0, 0.0, 3.95, 0.73, 0.015, 0.005), [-0.8, -0.06, 3.1, 0.8, 0.08, 4.8], 0.04, { color: '#07070a' }),
    ),
  };
};

/** A doorway with nothing on either side of it. */
const doorway = (): GlbNode => {
  const arch = (w: number, h: number): Sdf => (x, y) => vault(x, y, w, h, 2.6);
  const frame: Sdf = (x, y, z) => Math.max(arch(0.78, 2.2)(x, y, z), -arch(0.6, 2.02)(x, y, z), Math.abs(z) - 0.11, -0.3 - y);
  const leaf: Sdf = (x, y, z) => Math.max(arch(0.6, 2.02)(x, y, z), Math.abs(z) - 0.035, 0.02 - y);
  return {
    name: 'doorway', error: 0.003,
    mesh: merge(
      meshSdf(frame, [-0.9, -0.35, -0.2, 0.9, 2.35, 0.2], 0.034, { color: C.white }),
      meshSdf(leaf, [-0.7, -0.05, -0.1, 0.7, 2.15, 0.1], 0.03, { color: C.lilac, pattern: 8, gloss: 0.3 }),
      meshSdf(union(sphere(0.4, 1, 0.08, 0.05), sphere(0.4, 1, -0.08, 0.05), cylinderZ(0.4, 1, 0, 0.02, 0.08, 0)), [0.3, 0.9, -0.2, 0.5, 1.1, 0.2], 0.016, { color: C.butter, gloss: 0.9 }),
      meshSdf(cylinder(0, -0.02, 0, 1.05, 0.06, 0.04), [-1.15, -0.12, -1.15, 1.15, 0.1, 1.15], 0.045, { color: C.stone }),
    ),
  };
};

/** Trees as a child would insist they look. */
const tree = (name: string, h: number, r: number, squash: number, seed: number): GlbNode => {
  const bumps = (x: number, y: number, z: number): number =>
    -0.13 * Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7 + seed * 2) * Math.sin(z * 2.9 + seed * 3)
    - 0.045 * Math.sin(x * 9 + seed) * Math.sin(y * 8.3) * Math.sin(z * 9.7);
  const crown = displace(ellipsoid(0, h, 0, r, r * squash, r), bumps);
  return {
    name, error: 0.012,
    mesh: merge(
      meshSdf(crown, [-r * 1.2, h - r * squash * 1.2, -r * 1.2, r * 1.2, h + r * squash * 1.2, r * 1.2], 0.13, { color: C.leaf, pattern: 9 }),
      meshSdf(blend(0.25, limb(0, -0.5, 0, 0.05, h, 0, 0.21, 0.13), ellipsoid(0, -0.15, 0, 0.45, 0.3, 0.45)), [-0.6, -0.5, -0.6, 0.6, h - r * squash * 0.8, 0.6], 0.07, { color: C.white }),
    ),
  };
};

const fence = (): GlbNode => {
  const parts: Sdf[] = [box(0, 0.32, -0.04, 2.0, 0.04, 0.02, 0.015), box(0, 0.72, -0.04, 2.0, 0.04, 0.02, 0.015)];
  for (let i = 0; i < 9; i++) {
    const x = -1.8 + i * 0.45, h = 0.98 + 0.03 * Math.sin(i * 5.1);
    parts.push(blend(0.03, box(x, h / 2 - 0.15, 0, 0.085, h / 2 + 0.15, 0.022, 0.02), sphere(x, h, 0, 0.075)));
  }
  return { name: 'fence', error: 0.003, mesh: meshSdf(union(...parts), [-2.1, -0.35, -0.12, 2.1, 1.15, 0.12], 0.034, { color: C.white }) };
};

/** The letter: a sheet that has been folded once and has started to curl. */
export const letter = (): GlbNode => {
  const m = emptyMesh();
  m.uv = [];
  const nx = 12, nz = 16, w = 0.21, l = 0.29;
  const height = (u: number, v: number): number =>
    0.012 + 0.022 * Math.abs(v - 0.5) + 0.03 * Math.max(0, u + (1 - v) - 1.45) + 0.004 * Math.sin(u * 5);
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / nz, e = 0.01;
      const hx = (height(u + e, v) - height(u - e, v)) / (2 * e * w), hz = (height(u, v + e) - height(u, v - e)) / (2 * e * l);
      const k = Math.hypot(hx, 1, hz);
      m.position.push((u - 0.5) * w, height(u, v), (v - 0.5) * l);
      m.normal.push(-hx / k, 1 / k, -hz / k);
      m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 0); m.uv.push(u, 1 - v);
      if (i < nx && j < nz) { const a = j * (nx + 1) + i; m.index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    }
  return { name: 'letter', mesh: m };
};

export const buildLandmarks = (): GlbNode[] => [
  ...swing(), slide(), doorway(), fence(), letter(),
  tree('tree_a', 4.6, 1.9, 0.95, 1.3), tree('tree_b', 3.4, 1.35, 1.25, 4.1), tree('tree_c', 5.6, 1.55, 1.4, 7.7),
  { name: 'ring', error: 0.01, mesh: meshSdf(torusZ(0, 1.1, 0, 2.6, 0.42), [-3.2, -2.1, -0.6, 3.2, 4.3, 0.6], 0.11, { color: C.pink, gloss: 0.4 }) },
];
