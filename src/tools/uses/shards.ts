import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three';
import { createRng, range } from '../../core/rng.ts';

/** The glass of the changed mirror: how much of its frame it fills, and how far from the middle of the hand it reaches. */
const FILLS = 0.875, SIZE = 0.112, DOWN = -0.0145, FACE = 0.0068;
export const REACH = 0.095;
const PIECES = 13, GAP = 0.0011, RIM = 0.0016;

type P = readonly [number, number];

/** Half of the glass, from below and round to the top, as curves: where each goes by and where it ends. The same as the frame's, in tools/blender/bag.py. */
const HALF: readonly (readonly [number, number, number, number])[] = [[0.4, -0.66, 0.62, -0.5], [0.46, -0.06, 0.84, 0.22], [0.7, 0.66, 0.32, 0.42], [0.2, 0.72, 0, 1]];

/** The outline of a cap with three points, in units of `SIZE`, against the clock. */
const outline = (n = 12): P[] => {
  const half: P[] = [];
  let [x, y] = [0, -0.64];
  for (const [cx, cy, tx, ty] of HALF) {
    for (let i = 0; i < n; i++) { const k = i / n, u = 1 - k; half.push([u * u * x + 2 * u * k * cx + k * k * tx, u * u * y + 2 * u * k * cy + k * k * ty]); }
    [x, y] = [tx, ty];
  }
  return [...half, [0, 1] as P, ...half.slice(1).reverse().map(([a, b]): P => [-a, b])].map(([a, b]): P => [a * FILLS * SIZE, (b + 0.1) * FILLS * SIZE + DOWN]);
};

/** What is left of a shape on this side of a line, `off` along `n` from the origin. */
const cut = (shape: readonly P[], nx: number, ny: number, off: number): P[] => {
  const out: P[] = [], side = (p: P): number => p[0] * nx + p[1] * ny - off;
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length]!, da = side(a), db = side(b);
    if (da <= 0) out.push(a);
    if (da * db < 0) { const k = da / (da - db); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
  });
  return out;
};

/** Broken glass in the shape of that cap: every piece with a ground rim, and in `shard` its middle and how it drifts. */
export const shards = (): BufferGeometry => {
  const rng = createRng(1847), whole = outline(), seeds: P[] = [];
  while (seeds.length < PIECES) {
    const p: P = [range(rng, -0.07, 0.07), range(rng, -0.07, 0.085)], room = 0.024;
    if (Math.hypot(p[0] * 1.1, p[1] + 0.012) < 0.082 && seeds.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > room)) seeds.push(p);
  }
  const position: number[] = [], normal: number[] = [], uv: number[] = [], shard: number[] = [], index: number[] = [];
  for (const s of seeds) {
    let piece: P[] = whole;
    for (const o of seeds) {
      if (o === s) continue;
      const dx = o[0] - s[0], dy = o[1] - s[1], l = Math.hypot(dx, dy), nx = dx / l, ny = dy / l;
      piece = cut(piece, nx, ny, ((s[0] + o[0]) / 2) * nx + ((s[1] + o[1]) / 2) * ny - GAP / 2);
    }
    piece = piece.filter((p, i) => { const q = piece[(i + 1) % piece.length]!; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5; });
    if (piece.length < 3) continue;
    const mx = piece.reduce((a, p) => a + p[0], 0) / piece.length, my = piece.reduce((a, p) => a + p[1], 0) / piece.length, turn = rng(), first = position.length / 3;
    const point = (p: P, rim: number): void => { position.push(p[0], p[1], FACE - rim * 0.0009); normal.push(0, 0, 1); uv.push(rim, 0); shard.push(mx, my, 0.05 + turn * 0.95); };
    const inner = piece.map((p): P => { const d = Math.hypot(p[0] - mx, p[1] - my) || 1, k = Math.max(0.2, 1 - RIM / d); return [mx + (p[0] - mx) * k, my + (p[1] - my) * k]; });
    for (const p of piece) point(p, 1);
    for (const p of inner) point(p, 0);
    const n = piece.length;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(first + i, first + j, first + n + j, first + i, first + n + j, first + n + i); }
    for (const [a, b, c] of ShapeUtils.triangulateShape(inner.map((p) => new Vector2(...p)), []) as [number, number, number][]) index.push(first + n + a, first + n + b, first + n + c);
  }
  const g = new BufferGeometry();
  for (const [name, data, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['shard', shard, 3]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
  g.setIndex(index);
  return g;
};
