import { emptyMesh, linear, merge, type Look, type Mesh } from './mesher.ts';

/**
 * Things with straight edges, made exactly: joinery, tin and tube. What is soft or grown is still
 * modelled as a distance field. Faces are divided only as far as the baked light needs.
 */
type P3 = readonly [number, number, number];

const quad = (m: Mesh, a: P3, b: P3, c: P3, d: P3, n: P3, col: readonly number[], misc: readonly number[], nu = 1, nv = 1): void => {
  const base = m.position.length / 3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv;
    for (let k = 0; k < 3; k++) m.position.push((a[k]! * (1 - u) + b[k]! * u) * (1 - v) + (d[k]! * (1 - u) + c[k]! * u) * v);
    m.normal.push(...n); m.color.push(...col); m.misc.push(...misc);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = base + j * (nu + 1) + i, r = nu + 1; m.index.push(o, o + 1, o + r + 1, o, o + r + 1, o + r); }
};
const lookOf = (l: Look): { col: readonly number[]; misc: readonly number[] } => ({ col: linear(l.color), misc: [l.lampGlow ?? 0, l.dayGlow ?? 0, (l.pattern ?? 0) / 255, l.gloss ?? 0] });
const unit = (v: P3): P3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** A block with its edges taken off. `step` is how far apart its vertices may be. */
export const brick = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: Look, bevel = 0.004, step = 0.4): Mesh => {
  const m = emptyMesh(), { col, misc } = lookOf(look), lo = [x0, y0, z0], hi = [x1, y1, z1], b = Math.min(bevel, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3);
  const at = (axis: number, s: number, inset: readonly number[]): number[] => [0, 1, 2].map((k) => (k === axis ? (s > 0 ? hi[k]! : lo[k]!) : inset[k]! > 0 ? hi[k]! - b : lo[k]! + b));
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, n = [0, 0, 0]; n[ax] = s;
    const corner = (cu: number, cv: number): P3 => { const i = [0, 0, 0]; i[u] = cu; i[v] = cv; return at(ax, s, i) as unknown as P3; };
    const q: [P3, P3, P3, P3] = s > 0 ? [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)] : [corner(-1, -1), corner(-1, 1), corner(1, 1), corner(1, -1)];
    const lu = hi[u]! - lo[u]!, lv = hi[v]! - lo[v]!, nu = Math.max(1, Math.ceil(lu / step)), nv = Math.max(1, Math.ceil(lv / step));
    quad(m, ...q, n as unknown as P3, col, misc, s > 0 ? nu : nv, s > 0 ? nv : nu);
  }
  if (b <= 0.0005) return m;
  // The bevels: one strip along each edge, and a small triangle at each corner.
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      const p = (end: number, onU: boolean): P3 => { const o = [0, 0, 0]; o[ax] = end > 0 ? hi[ax]! - b : lo[ax]! + b; o[u] = su > 0 ? hi[u]! - (onU ? 0 : b) : lo[u]! + (onU ? 0 : b); o[v] = sv > 0 ? hi[v]! - (onU ? b : 0) : lo[v]! + (onU ? b : 0); return o as unknown as P3; };
      const n = [0, 0, 0]; n[u] = su; n[v] = sv;
      const seg = Math.max(1, Math.ceil((hi[ax]! - lo[ax]!) / step)), flip = su * sv > 0;
      const q: [P3, P3, P3, P3] = flip ? [p(-1, true), p(-1, false), p(1, false), p(1, true)] : [p(-1, false), p(-1, true), p(1, true), p(1, false)];
      quad(m, ...q, unit(n as unknown as P3), col, misc, 1, seg);
    }
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const c = [sx > 0 ? x1 : x0, sy > 0 ? y1 : y0, sz > 0 ? z1 : z0], base = m.position.length / 3, n = unit([sx, sy, sz]);
    for (let k = 0; k < 3; k++) { m.position.push(...[0, 1, 2].map((i) => c[i]! - (i === k ? 0 : b * [sx, sy, sz][i]!))); m.normal.push(...n); m.color.push(...col); m.misc.push(...misc); }
    m.index.push(...(sx * sy * sz > 0 ? [base, base + 1, base + 2] : [base, base + 2, base + 1]));
  }
  return m;
};

/** A bent tube. */
export const pipe = (points: readonly P3[], r: number, look: Look, sides = 7): Mesh => {
  const m = emptyMesh(), { col, misc } = lookOf(look), dir = (i: number): P3 => { const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!; return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
  points.forEach((p, i) => {
    const d = dir(i), ref: P3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u = unit([d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]]), v: P3 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n: P3 = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]; m.position.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r); m.normal.push(...n); m.color.push(...col); m.misc.push(...misc); }
    if (i) for (let k = 0; k < sides; k++) { const a = (i - 1) * sides + k, b = (i - 1) * sides + ((k + 1) % sides); m.index.push(a, b, b + sides, a, b + sides, a + sides); }
  });
  for (const [i, s] of [[0, -1], [points.length - 1, 1]] as const) {
    const d = dir(i), base = m.position.length / 3, from = i * sides;
    for (let k = 0; k < sides; k++) { m.position.push(...m.position.slice((from + k) * 3, (from + k) * 3 + 3)); m.normal.push(d[0] * s, d[1] * s, d[2] * s); m.color.push(...col); m.misc.push(...misc); }
    for (let k = 1; k < sides - 1; k++) m.index.push(...(s > 0 ? [base, base + k, base + k + 1] : [base, base + k + 1, base + k]));
  }
  return m;
};

/** Turned on a lathe about Y: radius and height, from the bottom up on the outside. */
export const spin = (profile: readonly (readonly [number, number])[], look: Look, n = 20): Mesh => {
  const m = emptyMesh(), { col, misc } = lookOf(look);
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1]!, [r1, y1] = profile[i]!, l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l, base = m.position.length / 3;
    for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const [r, y] of [[r0, y0], [r1, y1]] as const) { m.position.push(c * r, y, s * r); m.normal.push(c * nr, ny, s * nr); m.color.push(...col); m.misc.push(...misc); } }
    for (let k = 0; k < n; k++) { const a = base + k * 2; m.index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
  return m;
};

/** The same, lying along Z, with its bottom towards the wall. */
export const facing = (m: Mesh): Mesh => ({ ...m, position: m.position.map((_, i, p) => (i % 3 === 0 ? p[i]! : i % 3 === 1 ? -p[i + 1]! : p[i - 1]!)), normal: m.normal.map((_, i, p) => (i % 3 === 0 ? p[i]! : i % 3 === 1 ? -p[i + 1]! : p[i - 1]!)) });
export const shift = (m: Mesh, x: number, y: number, z: number): Mesh => ({ ...m, position: m.position.map((v, i) => v + (i % 3 === 0 ? x : i % 3 === 1 ? y : z)) });
/** Turned about X, about Z. */
export const pitch = (m: Mesh, a: number): Mesh => { const c = Math.cos(a), s = Math.sin(a), t = (p: number[]): number[] => p.map((v, i) => (i % 3 === 0 ? v : i % 3 === 1 ? v * c - p[i + 1]! * s : p[i - 1]! * s + v * c)); return { ...m, position: t(m.position), normal: t(m.normal) }; };
export const roll = (m: Mesh, a: number): Mesh => { const c = Math.cos(a), s = Math.sin(a), t = (p: number[]): number[] => p.map((v, i) => (i % 3 === 2 ? v : i % 3 === 0 ? v * c - p[i + 1]! * s : p[i - 1]! * s + v * c)); return { ...m, position: t(m.position), normal: t(m.normal) }; };

/** Four strips round an opening `w` by `h` (its middle at the origin), `t` wide, from `z0` to `z1`. */
export const surround = (w: number, h: number, t: number, z0: number, z1: number, look: Look, bevel = 0.004): Mesh => merge(
  brick(-w - t, w + t, h, h + t, z0, z1, look, bevel), brick(-w - t, w + t, -h - t, -h, z0, z1, look, bevel), brick(-w - t, -w, -h, h, z0, z1, look, bevel), brick(w, w + t, -h, h, z0, z1, look, bevel));

export interface Hole { a0: number; a1: number; y0: number; y1: number }
/**
 * A wall seen from one side: along x or z between `a0` and `a1`, at `c` on the other axis, facing
 * `side`, with holes in it. Floors and ceilings are `sheetY`.
 */
export const wallFace = (axis: 'x' | 'z', c: number, side: 1 | -1, a0: number, a1: number, y0: number, y1: number, look: Look, holes: readonly Hole[] = [], step = 0.3): Mesh => {
  const cuts = (lo: number, hi: number, more: number[]): number[] => {
    const all = [...new Set([lo, hi, ...more.filter((v) => v > lo && v < hi)].map((v) => +v.toFixed(5)))].sort((p, q) => p - q), out = [all[0]!];
    for (let i = 1; i < all.length; i++) { const n = Math.max(1, Math.ceil((all[i]! - all[i - 1]!) / step)); for (let k = 1; k <= n; k++) out.push(all[i - 1]! + ((all[i]! - all[i - 1]!) * k) / n); }
    return out;
  };
  const A = cuts(a0, a1, holes.flatMap((h) => [h.a0, h.a1])), Y = cuts(y0, y1, holes.flatMap((h) => [h.y0, h.y1])), m = emptyMesh(), { col, misc } = lookOf(look), n: P3 = axis === 'x' ? [0, 0, side] : [side, 0, 0], ids = new Map<number, number>();
  const id = (i: number, j: number): number => { const k = j * A.length + i; let v = ids.get(k); if (v === undefined) { ids.set(k, (v = m.position.length / 3)); m.position.push(...(axis === 'x' ? [A[i]!, Y[j]!, c] : [c, Y[j]!, A[i]!])); m.normal.push(...n); m.color.push(...col); m.misc.push(...misc); } return v; };
  const ccw = (axis === 'x') === (side > 0);
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < A.length - 1; i++) {
    const u = (A[i]! + A[i + 1]!) / 2, v = (Y[j]! + Y[j + 1]!) / 2;
    if (holes.some((h) => u > h.a0 && u < h.a1 && v > h.y0 && v < h.y1)) continue;
    const p = id(i, j), q = id(i + 1, j), r = id(i + 1, j + 1), s = id(i, j + 1);
    m.index.push(...(ccw ? [p, q, r, p, r, s] : [p, r, q, p, s, r]));
  }
  return m;
};
export const sheetY = (x0: number, x1: number, z0: number, z1: number, y: number, side: 1 | -1, look: Look, step = 0.3): Mesh => {
  const m = emptyMesh(), { col, misc } = lookOf(look);
  const q: [P3, P3, P3, P3] = side > 0 ? [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]] : [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  quad(m, ...q, [0, side, 0], col, misc, Math.max(1, Math.ceil((x1 - x0) / step)), Math.max(1, Math.ceil((z1 - z0) / step)));
  return m;
};
