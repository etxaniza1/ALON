import type { BufferGeometry } from 'three';
import { Cast } from './Cast.ts';
import { Shape } from './forest/growth.ts';
import { BANK, PASS, bank, type End } from './passage.ts';

/** The passage of `passage.ts`, as it is built in both of its worlds. */
const sky = (x: number, y: number, z: number): number => {
  const { end, off } = PASS, one = (s: 1 | -1): number => { const u = x * s, v = z * s, along = Math.max(0, end - Math.max(0, u)) + Math.max(0, off - v) * (u < 1.5 ? 1 : 0); return 0.8 * Math.exp(-along / 6); };
  return Math.min(1, one(1) + one(-1)) * (1 - 0.06 * y);
};

/** What is poured: the way through, and the wall round the end that is open. The turned one is for the other world. */
export const buildPass = (end: End): { seen: BufferGeometry; points: Float32Array; corners: Uint32Array } => {
  const c = new Cast(), { end: E, off: O, half: W, h: H, stub, floor: F, thick: T } = PASS, step = 0.5;
  // Built with the open end to the west, and turned round if it has to be.
  c.first = ([x, y, z]) => sky(x, y, z);
  const A0 = -O - W, A1 = -O + W, C0 = O - W, C1 = O + W;
  c.flat(-E - 0.5, W, A0, A1, F, true, step); c.flat(-W, W, A1, C0, F, true, step); c.flat(-W, stub, C0, C1, F, true, step);
  c.flat(-E, W, A0, A1, H, false, step); c.flat(-W, W, A1, C0, H, false, step); c.flat(-W, stub, C0, C1, H, false, step);
  c.wall('x', A0, 1, -E, W, 0, H, step); c.wall('x', A1, -1, -E, -W, 0, H, step);
  c.wall('z', -W, 1, A1, C1, 0, H, step); c.wall('z', W, -1, A0, C0, 0, H, step);
  c.wall('x', C0, 1, W, stub, 0, H, step); c.wall('x', C1, -1, -W, stub, 0, H, step);
  c.wall('z', stub, -1, C0, C1, 0, H, step);
  // Round the open end, as high as what it holds back, in steps.
  c.first = (_, n) => (n[1] < -0.5 ? 0.45 : 1);
  const x0 = -E - T, x1 = -E + 0.05, over = (z: number): number => Math.max(0.3, bank(-E + 0.1, z, -1) + 0.28), lines = [...new Set([A0, A1, ...Array.from({ length: 25 }, (_, i) => i - 12)])].sort((a, b) => a - b);
  for (let i = 1; i < lines.length; i++) {
    const a = lines[i - 1]!, b = lines[i]!, low = (a + b) / 2 > A0 && (a + b) / 2 < A1 ? H : -0.4, p = over(a), q = over(b);
    c.face([x0, low, a], [x0, low, b], [x0, q, b], [x0, p, a]); c.face([x1, low, b], [x1, low, a], [x1, p, a], [x1, q, b]); c.face([x0, p, a], [x0, q, b], [x1, q, b], [x1, p, a]);
  }
  for (const [z, to] of [[-12, -1], [12, 1]] as const) c.wall('x', z, to, x0, x1, -0.4, over(z));
  c.block(x0 - 0.1, x0 + 0.02, H, H + 0.35, A0 - 0.35, A1 + 0.35);
  c.wall('x', A0, 1, x0, -E, 0, H); c.wall('x', A1, -1, x0, -E, 0, H); c.flat(x0, -E, A0, A1, H, false);
  const seen = c.done(), points = c.points;
  if (end > 0) { for (const a of [points, seen.attributes.position!.array, seen.attributes.normal!.array]) for (let i = 0; i < a.length; i += 3) { a[i] = -a[i]!; a[i + 2] = -a[i + 2]!; } }
  return { seen, points, corners: c.corners };
};

/** The earth over it. Nothing of it hangs over the open end. */
export const buildBank = (end: End): Shape => {
  const s = new Shape(), step = 0.9, X0 = -PASS.end - 0.15, X1 = BANK.x1 + BANK.slope + 0.3, Z = BANK.z + BANK.slope + 0.3, nx = Math.ceil((X1 - X0) / step), nz = Math.ceil((2 * Z) / step), e = 0.2;
  const high = (x: number, z: number): number => bank(-end * Math.max(x, -PASS.end), z, end) - 0.06;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = X0 + ((X1 - X0) * i) / nx, z = -Z + (2 * Z * j) / nz, dx = (high(x + e, z) - high(x - e, z)) / (2 * e), dz = (high(x, z + e) - high(x, z - e)) / (2 * e), l = Math.hypot(dx, 1, dz), k = -end;
    s.put([k * x, high(x, z), k * z], [(-dx * k) / l, 1 / l, (-dz * k) / l], 0, 0);
    if (i && j) { const o = j * (nx + 1) + i; s.quad(o - nx - 2, o - 1, o, o - nx - 1); }
  }
  return s;
};
