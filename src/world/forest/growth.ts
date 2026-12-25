import { BufferAttribute, BufferGeometry } from 'three';
import { createRng, range } from '../../core/rng.ts';

/**
 * The shapes of what grows in the wood, made when it is first needed. A tree stands on the origin and is
 * about fifteen metres tall; whoever sets it down makes it wider or taller.
 */
class Shape {
  readonly p: number[] = []; readonly n: number[] = []; readonly uv: number[] = []; readonly i: number[] = [];
  get count(): number { return this.p.length / 3; }
  done(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2)); g.setIndex(this.i);
    return g;
  }
}
export const TALL = 15.5;
/** Where the lowest live boughs are. */
const CROWN = 7.2;
/** Radius of a trunk, for one that is `1` thick at the height of a chest. */
const girth = (y: number): number => 1.02 * (1 - y / (TALL + 1.4)) ** 0.8 + 0.75 * Math.exp(-Math.max(0, y) * 3.4) + 0.06;

/** `R` is how thick it is in metres. */
const trunk = (s: Shape, seed: number, sides: number, rings: number, R: number): ((y: number) => [number, number]) => {
  const rng = createRng(seed), a = rng() * 6.3, b = rng() * 6.3, bend = (y: number): [number, number] => [0.09 * Math.sin(y * 0.33 + a) * Math.min(1, y / 4), 0.09 * Math.sin(y * 0.27 + b) * Math.min(1, y / 4)], roots = 4 + Math.floor(rng() * 2), turn = rng() * 6.3;
  for (let j = 0; j <= rings; j++) {
    const k = j / rings, y = -0.25 + (TALL + 0.25) * k ** 1.7, [bx, bz] = bend(y);
    for (let i = 0; i <= sides; i++) {
      const u = i / sides, t = u * Math.PI * 2, foot = Math.exp(-Math.max(0, y) * 4), r = R * girth(y) * (1 + 0.24 * foot * Math.cos(t * roots + turn) + (sides > 8 ? 0.05 * Math.sin(t * 3 + y * 1.3) : 0));
      s.p.push(bx + Math.cos(t) * r, y, bz + Math.sin(t) * r); s.n.push(Math.cos(t), 0.05 + 0.5 * foot, Math.sin(t)); s.uv.push(u * 1.0, y / 3);
      if (i < sides && j < rings) { const o = j * (sides + 1) + i, w = sides + 1; s.i.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); }
    }
  }
  return bend;
};
/** What is left of the boughs that got no light: bare, broken, all of them at the height of a head and above. */
const stubs = (s: Shape, seed: number, bend: (y: number) => [number, number], count: number, R: number): void => {
  const rng = createRng(seed + 50);
  for (let k = 0; k < count; k++) {
    const y = range(rng, 1.9, CROWN + 0.6), t = rng() * 6.3, long = range(rng, 0.25, 0.7) + 0.9 * rng() ** 3, r0 = 0.02 + 0.012 * rng(), up = range(rng, -0.25, 0.25), [bx, bz] = bend(y), o = s.count, from = R * girth(y) * 0.8;
    for (const [d, r] of [[from, r0], [from + long, r0 * 0.35]] as const) for (let i = 0; i < 3; i++) {
      const q = (i / 3) * 6.283, side = Math.cos(q) * r, over = Math.sin(q) * r, droop = up * (d - from) - 0.12 * (d - from) ** 2;
      s.p.push(bx + Math.cos(t) * d - Math.sin(t) * side, y + droop + over, bz + Math.sin(t) * d + Math.cos(t) * side); s.n.push(-Math.sin(t) * Math.cos(q), Math.sin(q), Math.cos(t) * Math.cos(q)); s.uv.push(i / 3, d);
    }
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; s.i.push(o + i, o + j, o + 3 + i, o + j, o + 3 + j, o + 3 + i); }
  }
};
const boughs = (seed: number, whorls: number, each: number, wide: number, bent: number): BufferGeometry => {
  const s = new Shape(), rng = createRng(seed + 9);
  for (let w = 0; w < whorls; w++) {
    const k = w / (whorls - 1), y0 = CROWN + (TALL - CROWN + 0.2) * k;
    for (let b = 0; b < each; b++) {
      const t = ((b + 0.5 * (w % 2) + 0.35 * (rng() - 0.5)) / each) * 6.283, long = (2.7 * (1 - k) ** 0.62 * Math.min(1, 0.62 + k * 2.6) + 0.55) * range(rng, 0.82, 1.12), rise = range(rng, -0.12, 0.2) + 0.55 * k, half = long * wide * 0.5, tip = range(rng, -0.6, 0.6), y = y0 + range(rng, -0.22, 0.22), o = s.count, c = Math.cos(t), d = Math.sin(t);
      for (let i = 0; i <= bent; i++) {
        const u = i / bent, out = long * u, h = y + rise * out - 0.1 * out * out * (1 - k * 0.6);
        for (const e of [-1, 1]) {
          const flat = Math.cos(tip) * half * e, lean = Math.sin(tip) * half * e;
          s.p.push(c * out - d * flat, h + lean - 0.12 * half, d * out + c * flat);
          // Lit like the outside of the whole crown, not like a card.
          const nx = c * (0.3 + 0.6 * u) - d * 0.3 * e, nz = d * (0.3 + 0.6 * u) + c * 0.3 * e, l = Math.hypot(nx, 0.75, nz); s.n.push(nx / l, 0.75 / l, nz / l); s.uv.push(u, 0.5 + 0.47 * e);
        }
        if (i) { const q = o + i * 2; s.i.push(q - 2, q, q - 1, q - 1, q, q + 1); }
      }
    }
  }
  return s.done();
};
/** One of two, as it is from near, and what stands for it further off. `R`: how thick in metres. */
export const pine = (kind: 0 | 1, R: number): { trunk: BufferGeometry; crown: BufferGeometry } => {
  const s = new Shape(), bend = trunk(s, 11 + kind * 7, 14, 22, R);
  stubs(s, 3 + kind * 5, bend, 26, R);
  return { trunk: s.done(), crown: boughs(kind * 31, 19, 6, 0.62, 3) };
};
export const farPine = (R: number): { trunk: BufferGeometry; crown: BufferGeometry } => {
  const s = new Shape();
  trunk(s, 11, 6, 5, R);
  return { trunk: s.done(), crown: boughs(4, 9, 5, 0.8, 1) };
};
export const fern = (): BufferGeometry => {
  const s = new Shape(), rng = createRng(77), fronds = 8;
  for (let f = 0; f < fronds; f++) {
    const t = ((f + 0.6 * rng()) / fronds) * 6.283, long = range(rng, 0.7, 1.05), up = range(rng, 0.75, 1.15), half = 0.17 * long, c = Math.cos(t), d = Math.sin(t), o = s.count;
    for (let i = 0; i <= 4; i++) {
      const u = i / 4, a = up * (1 - u * 0.9), out = long * u * (0.55 + 0.4 * u), h = long * u * Math.sin(up) * (1.15 - 0.75 * u) + 0.02;
      for (const e of [-1, 1]) { s.p.push(c * out - d * half * e, h, d * out + c * half * e); const nx = -c * Math.sin(a) * 0.4, nz = -d * Math.sin(a) * 0.4, l = Math.hypot(nx, 1, nz); s.n.push(nx / l, 1 / l, nz / l); s.uv.push(0.5 + 0.48 * e, u); }
      if (i) { const q = o + i * 2; s.i.push(q - 2, q, q - 1, q - 1, q, q + 1); }
    }
  }
  return s.done();
};
