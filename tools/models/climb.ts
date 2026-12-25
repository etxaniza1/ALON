import { DOWN } from '../../src/world/lab/layout.ts';
import { CLIMB, GROUND, LANDING } from '../../src/world/forest/layout.ts';
import type { GlbNode } from './glb.ts';
import { emptyMesh, linear, type Mesh } from './mesher.ts';

/**
 * The stairs from the laboratory up into the wood. They are lit as they are seen, by whatever light there is
 * outside, so what is worked out here is only how much of the sky gets to each point of them: it goes where
 * other things keep how much they shine.
 */
type P = readonly [number, number, number];
const { first: F, landing: L, steps, rise, going, open, top, thick, over } = CLIMB;
const HIGH = 2.5, ROOF = LANDING + HIGH, RIM = GROUND + over, TINT = linear('#a3a196');

const sky = ([x, y, z]: P): number => {
  if (z >= open - 0.01) return Math.max(0.35, 1 - 0.17 * Math.max(0, GROUND + 0.1 - y));
  const inner = Math.hypot(Math.max(0, open - z), Math.max(0, ROOF - 0.9 - y) * 0.35), along = Math.max(0, x - L.x1);
  return 0.62 * Math.exp(-inner / 1.7) * Math.exp(-along / 1.35) * (along > 0 ? 0.85 : 1) + 0.012;
};

export const buildClimb = (): GlbNode[] => {
  const m: Mesh = emptyMesh();
  /** Four corners, seen from the side they go round anticlockwise on. */
  const face = (a: P, b: P, c: P, d: P, step = 0.3): void => {
    const len = (p: P, q: P): number => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), nu = Math.max(1, Math.ceil(Math.max(len(a, b), len(d, c)) / step)), nv = Math.max(1, Math.ceil(Math.max(len(a, d), len(b, c)) / step)), base = m.position.length / 3;
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const, n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]] as const, l = Math.hypot(...n);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = [0, 1, 2].map((k) => (a[k]! * (1 - u) + b[k]! * u) * (1 - v) + (d[k]! * (1 - u) + c[k]! * u) * v) as unknown as P;
      m.position.push(...p); m.normal.push(n[0] / l, n[1] / l, n[2] / l); m.color.push(...TINT);
      // The roof ends where the open begins: what belongs under it is asked for from just under it.
      m.misc.push(sky(n[1] < -0.5 && p[2] >= open - 0.01 ? [p[0], p[1], open - 0.02] : p), 0, 0, 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = base + j * (nu + 1) + i, r = nu + 1; m.index.push(o, o + 1, o + r + 1, o, o + r + 1, o + r); }
  };
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, up = true): void => (up ? face([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]) : face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]));
  const wallZ = (z: number, x0: number, x1: number, y0: number, y1: number, to: 1 | -1): void => (to > 0 ? face([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]) : face([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]));
  const wallX = (x: number, z0: number, z1: number, y0: number, y1: number, to: 1 | -1): void => (to > 0 ? face([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]) : face([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]));

  // Out of the laboratory, and up the first of it.
  const from = -43, end = L.x1;
  flat(F.x, from, F.z0, F.z1, DOWN);
  for (let i = 0; i < steps; i++) { const x = F.x - i * going, y = DOWN + i * rise; wallX(x, F.z0, F.z1, y, y + rise, 1); if (i < steps - 1) flat(x - going, x, F.z0, F.z1, y + rise); }
  wallZ(F.z0, end, from, DOWN, ROOF, 1);
  wallZ(F.z1, end, from, DOWN, ROOF, -1);
  flat(F.x, from, F.z0, F.z1, DOWN + HIGH, false);
  face([end, ROOF, F.z0], [F.x, DOWN + HIGH, F.z0], [F.x, DOWN + HIGH, F.z1], [end, ROOF, F.z1]);
  // The landing.
  flat(L.x0, end, L.z0, L.z1, LANDING);
  flat(end, end + going, L.z0, L.z1, LANDING);
  flat(L.x0, end, L.z0, open, ROOF, false);
  wallZ(L.z0, L.x0, end, LANDING, ROOF, 1);
  wallX(L.x0, L.z0, open, LANDING, ROOF, 1);
  wallX(L.x1, F.z1, open, LANDING, ROOF, -1);
  // And up into the open, between two walls.
  for (let i = 0; i < steps; i++) { const z = L.z1 + i * going, y = LANDING + i * rise; wallZ(z, L.x0, L.x1, y, y + rise, -1); if (i < steps - 1) flat(L.x0, L.x1, z, z + going, y + rise); }
  flat(L.x0, L.x1, top - going, top, GROUND);
  wallX(L.x0, open, top, LANDING, RIM, 1);
  wallX(L.x1, open, top, LANDING, RIM, -1);
  wallZ(open, L.x0 - thick, L.x1 + thick, ROOF, RIM, 1);
  const X0 = L.x0 - thick, X1 = L.x1 + thick, Z0 = open - thick, low = GROUND - 0.5;
  wallX(X0, Z0, top, low, RIM, -1); wallX(X1, Z0, top, low, RIM, 1); wallZ(Z0, X0, X1, low, RIM, -1);
  wallZ(top, X0, L.x0, low, RIM, 1); wallZ(top, L.x1, X1, low, RIM, 1);
  flat(X0, L.x0, Z0, top, RIM); flat(L.x1, X1, Z0, top, RIM); flat(L.x0, L.x1, Z0, open, RIM);

  return [{ name: 'climb', mesh: m }, { name: 'collider_climb', mesh: m, error: 0.002, positionOnly: true }];
};
