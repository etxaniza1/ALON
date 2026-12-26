import { BufferAttribute, BufferGeometry } from 'three';

type P = readonly [number, number, number];
export interface Hole { a0: number; a1: number; y0: number; y1: number }

/**
 * Flat things built while the game runs: concrete and plaster. Every point carries a colour (`_tint`, as a
 * root) and four numbers for whatever draws it (`_misc`), as in the model files.
 */
export class Cast {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly t: number[] = [];
  private readonly m: number[] = [];
  private readonly i: number[] = [];
  tint: P = [0.63, 0.63, 0.59];
  /** The first of the four numbers, for each point. */
  first: (p: P, n: P) => number = () => 0;
  /** What it is, for the shader, and which one of them. */
  kind = 0;
  one = 0;

  /** Four corners, seen from the side they go round anticlockwise on. */
  face(a: P, b: P, c: P, d: P, step = Infinity): void {
    const len = (p: P, q: P): number => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), nu = Math.max(1, Math.ceil(Math.max(len(a, b), len(d, c)) / step)), nv = Math.max(1, Math.ceil(Math.max(len(a, d), len(b, c)) / step)), base = this.p.length / 3;
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const, k = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]] as const, l = Math.hypot(...k) || 1, n: P = [k[0] / l, k[1] / l, k[2] / l];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, at = (o: 0 | 1 | 2): number => (a[o] * (1 - u) + b[o] * u) * (1 - v) + (d[o] * (1 - u) + c[o] * u) * v, p: P = [at(0), at(1), at(2)];
      this.p.push(...p); this.n.push(...n); this.t.push(...this.tint); this.m.push(this.first(p, n), u, this.kind, this.one);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = base + j * (nu + 1) + i, r = nu + 1; this.i.push(o, o + 1, o + r + 1, o, o + r + 1, o + r); }
  }
  /** Lying down: seen from above, or from below. */
  flat(x0: number, x1: number, z0: number, z1: number, y: number, up = true, step?: number): void { if (up) this.face([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], step); else this.face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], step); }
  /** Standing up, along x or along z at `c` of the other, seen from the side of `to`. */
  wall(along: 'x' | 'z', c: number, to: 1 | -1, a0: number, a1: number, y0: number, y1: number, step?: number): void {
    const p = (a: number, y: number): P => (along === 'x' ? [a, y, c] : [c, y, a]), [lo, hi] = (along === 'x') === to > 0 ? [a0, a1] : [a1, a0];
    this.face(p(lo, y0), p(hi, y0), p(hi, y1), p(lo, y1), step);
  }
  /** The same with holes through it, and the sides of them, `deep` into the wall. */
  pierced(along: 'x' | 'z', c: number, to: 1 | -1, a0: number, a1: number, y0: number, y1: number, holes: readonly Hole[], deep = 0): void {
    const cuts = (lo: number, hi: number, more: number[]): number[] => [...new Set([lo, hi, ...more.filter((v) => v > lo && v < hi)])].sort((p, q) => p - q), A = cuts(a0, a1, holes.flatMap((h) => [h.a0, h.a1])), Y = cuts(y0, y1, holes.flatMap((h) => [h.y0, h.y1]));
    for (let i = 1; i < A.length; i++) for (let j = 1; j < Y.length; j++) {
      const u = (A[i - 1]! + A[i]!) / 2, v = (Y[j - 1]! + Y[j]!) / 2;
      if (!holes.some((h) => u > h.a0 && u < h.a1 && v > h.y0 && v < h.y1)) this.wall(along, c, to, A[i - 1]!, A[i]!, Y[j - 1]!, Y[j]!);
    }
    if (!deep) return;
    const inner = c - to * deep, lo = Math.min(c, inner), hi = Math.max(c, inner), side = along === 'x' ? 'z' : 'x';
    for (const h of holes) {
      this.wall(side, h.a0, 1, lo, hi, h.y0, h.y1); this.wall(side, h.a1, -1, lo, hi, h.y0, h.y1);
      const [x0, x1, z0, z1] = along === 'x' ? [h.a0, h.a1, lo, hi] : [lo, hi, h.a0, h.a1];
      this.flat(x0, x1, z0, z1, h.y0); this.flat(x0, x1, z0, z1, h.y1, false);
    }
  }
  block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void {
    this.wall('x', z0, -1, x0, x1, y0, y1); this.wall('x', z1, 1, x0, x1, y0, y1); this.wall('z', x0, -1, z0, z1, y0, y1); this.wall('z', x1, 1, z0, z1, y0, y1);
    this.flat(x0, x1, z0, z1, y1); this.flat(x0, x1, z0, z1, y0, false);
  }
  get points(): Float32Array { return new Float32Array(this.p); }
  get corners(): Uint32Array { return new Uint32Array(this.i); }
  done(): BufferGeometry {
    const g = new BufferGeometry(), set = (name: string, a: number[], size: number): void => { g.setAttribute(name, new BufferAttribute(new Float32Array(a), size)); };
    set('position', this.p, 3); set('normal', this.n, 3); set('_tint', this.t, 3); set('_misc', this.m, 4);
    g.setIndex(this.i);
    return g;
  }
}
