import { emptyMesh, merge, type Look, type Mesh } from './mesher.ts';
import { brick, pipe, roll, shift, spin } from './solid.ts';

/** What there is in the room where they learnt to sew, each at the origin and facing +Z. */

const iron: Look = { color: '#1b1a1c', gloss: 0.6 }, steel: Look = { color: '#8d8c88', gloss: 0.6 }, gilt: Look = { color: '#8a6f35', gloss: 0.4 }, board: Look = { color: '#7a5534', pattern: 16, gloss: 0.3 }, linen: Look = { color: '#a89878', pattern: 17 }, black: Look = { color: '#0d0c0d', gloss: 0.1 };
const aside = (m: Mesh): Mesh => roll(m, -Math.PI / 2);

/** An old one, worked by hand: its wheel on the right, and black thread on it. */
export const machine: Mesh = merge(
  brick(-0.21, 0.21, 0, 0.035, -0.095, 0.095, board, 0.006, 0.2), brick(-0.195, 0.195, 0.035, 0.05, -0.08, 0.08, iron, 0.004, 0.2),
  brick(0.10, 0.165, 0.05, 0.22, -0.032, 0.032, iron, 0.014, 0.12), brick(-0.165, 0.15, 0.185, 0.245, -0.027, 0.027, iron, 0.018, 0.12), brick(-0.178, -0.128, 0.115, 0.25, -0.025, 0.025, iron, 0.012, 0.12), brick(-0.13, 0.095, 0.206, 0.224, -0.0285, 0.0285, gilt, 0.002, 0.2),
  pipe([[-0.153, 0.053, 0], [-0.153, 0.12, 0]], 0.0028, steel, 5), pipe([[-0.14, 0.24, -0.012], [-0.14, 0.28, -0.012]], 0.003, steel, 5), brick(-0.165, -0.141, 0.052, 0.058, -0.02, 0.022, steel, 0.001, 0.2),
  shift(aside(spin([[0, 0], [0.062, 0], [0.068, 0.006], [0.068, 0.018], [0.062, 0.024], [0, 0.024]], iron, 22)), 0.17, 0.205, 0), pipe([[0.194, 0.24, 0], [0.235, 0.24, 0]], 0.008, board, 8),
  shift(spin([[0, 0], [0.013, 0], [0.013, 0.003], [0.010, 0.004], [0.010, 0.032], [0.013, 0.033], [0.013, 0.036], [0, 0.036]], black, 12), 0.05, 0.245, 0),
  pipe([[0.05, 0.27, 0.01], [-0.06, 0.262, 0.012], [-0.14, 0.255, 0.028], [-0.152, 0.17, 0.028], [-0.153, 0.075, 0.004]], 0.0009, black, 4),
);

/** A body to try things on, without arms, legs or a head. One has been opened down the front and sewn up again. */
export const dummy = (k: number): Mesh => {
  const body = spin([[0, 0.80], [0.128, 0.80], [0.150, 0.86], [0.152, 0.92], [0.118, 1.04], [0.112, 1.09], [0.132, 1.20], [0.150, 1.30], [0.146, 1.37], [0.110, 1.43], [0.052, 1.465], [0.047, 1.52], [0, 1.52]], linen, 26);
  const wide = (m: Mesh): Mesh => ({ ...m, position: m.position.map((v, i) => (i % 3 === 0 ? v * 1.24 : i % 3 === 2 ? v * 0.86 : v)) });
  const seam: Mesh[] = [];
  if (k === 1) for (let i = 0; i < 17; i++) { const y = 0.9 + i * 0.03, z = 0.86 * (y < 1.065 ? 0.152 - (y - 0.92) * 0.27 : 0.112 + (y - 1.09) * 0.18) + 0.003, l = 0.016 + 0.006 * Math.sin(i * 7); seam.push(pipe([[-l, y - 0.006, z - 0.002], [0, y, z + 0.002], [l, y + 0.008, z - 0.002]], 0.0017, black, 4)); }
  return merge(wide(body), spin([[0, 1.52], [0.05, 1.52], [0.05, 1.535], [0.016, 1.545], [0.016, 1.57], [0, 1.58]], board, 14), ...seam, pipe([[0, 0.1, 0], [0, 0.82, 0]], 0.014, steel, 8), ...[0, 2.1, 4.2].map((a) => pipe([[0, 0.16, 0], [Math.sin(a) * 0.12, 0.09, Math.cos(a) * 0.12], [Math.sin(a) * 0.24, 0.012, Math.cos(a) * 0.24]], 0.011, iron, 7)));
};

/** Black, lying on the floor from one of these places to the next, never quite straight. */
export const thread = (at: readonly (readonly [number, number, number])[]): Mesh => {
  const out: [number, number, number][] = [];
  at.forEach((q, i) => {
    const p = at[i - 1];
    if (p) { const l = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.round(l / 0.14)), sx = (q[2] - p[2]) / (l || 1), sz = -(q[0] - p[0]) / (l || 1); for (let k = 1; k < n; k++) { const t = k / n, x = p[0] + (q[0] - p[0]) * t, z = p[2] + (q[2] - p[2]) * t, w = l < 0.5 ? 0 : Math.sin(Math.PI * t) * (0.05 * Math.sin(x * 5.1 + z * 3.7) + 0.09 * Math.sin(x * 1.3 - z * 1.9)); out.push([x + sx * w, p[1] + (q[1] - p[1]) * t + 0.006, z + sz * w]); } }
    out.push([q[0], q[1] + 0.006, q[2]]);
  });
  return out.length < 2 ? emptyMesh() : pipe(out, 0.0035, black, 4);
};
