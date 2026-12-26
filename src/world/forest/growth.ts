import { BufferAttribute, BufferGeometry } from 'three';
import { createRng, range, type Rng } from '../../core/rng.ts';
import type { Kind } from './layout.ts';

/**
 * The shapes of what grows in the wood, made when it is first needed. Everything stands on the origin, at
 * its natural size; whoever sets it down makes it wider or taller.
 *
 * `shade` is how much of the light gets to a point: less inside a crown, and in the hollow of a trunk.
 */
export type V3 = readonly [number, number, number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Shape {
  readonly p: number[] = []; readonly n: number[] = []; readonly uv: number[] = []; readonly s: number[] = []; readonly i: number[] = [];
  /** For what has no picture: its colour, and how readily moss takes to it. */
  readonly tint: number[] = [];
  /** For what is so thin that it is only a ribbon, always turned to whoever looks: how far to one side of its middle, and `Until`. Its normal is the way it goes. */
  readonly rib: number[] = [];
  get count(): number { return this.p.length / 3; }
  put(p: V3, n: V3, u: number, v: number, shade = 1): number { this.p.push(...p); this.n.push(...n); this.uv.push(u, v); this.s.push(shade); return this.count - 1; }
  quad(a: number, b: number, c: number, d: number): void { this.i.push(a, b, c, a, c, d); }
  /** Everything put in since `from` is of this colour. */
  paint(from: number, r: number, g: number, b: number, moss = 0): void { while (this.tint.length < from * 4) this.tint.push(0.5, 0.5, 0.5, 0); for (let i = this.tint.length / 4; i < this.count; i++) this.tint.push(r, g, b, moss); }
  done(): BufferGeometry {
    const g = new BufferGeometry(), set = (name: string, a: number[], size: number): void => { g.setAttribute(name, new BufferAttribute(new Float32Array(a), size)); };
    set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.uv, 2);
    set('shade', this.s.length === this.count ? this.s : new Array<number>(this.count).fill(1), 1);
    if (this.tint.length) { this.paint(this.tint.length / 4, 0.5, 0.5, 0.5); set('tint', this.tint, 4); }
    if (this.rib.length) { while (this.rib.length < this.count * 2) this.rib.push(0, 0); set('rib', this.rib, 2); }
    g.setIndex(this.i);
    return g;
  }
}
/** From how far away something thin is nothing at all: never, further than what is drawn whole, or further than what is nearly so. */
export const UNTIL = { ever: 0, near: 1, middle: 2 } as const;
type Until = (typeof UNTIL)[keyof typeof UNTIL];
/** The same as a thin `tube` from every side, for a third of it. */
export const ribbon = (s: Shape, line: readonly V3[], r: readonly number[], until: Until, shade = 1): void => {
  const n = line.length, base = s.count, wide = Math.min(1, r[0]! * 4.2);
  let along = 0;
  while (s.rib.length < base * 2) s.rib.push(0, 0);
  for (let k = 0; k < n; k++) {
    const d = unit(add(line[Math.min(n - 1, k + 1)]!, line[Math.max(0, k - 1)]!, -1));
    if (k) along += Math.hypot(...add(line[k]!, line[k - 1]!, -1));
    for (const e of [-1, 1]) { s.put(line[k]!, d, 0.5 + 0.5 * e * wide, along / 3, shade); s.rib.push(e * r[k]!, until); }
    if (k) { const o = base + k * 2; s.quad(o - 2, o - 1, o + 1, o); }
  }
};
/** Bark all round a bent line. `r` is how thick it is at each point of it; `lump` makes it uneven. */
export const tube = (s: Shape, line: readonly V3[], r: readonly number[], sides: number, lump: (t: number, k: number) => number = () => 1, shade: (k: number, t: number) => number = () => 1): void => {
  const n = line.length, base = s.count, across = Math.max(1, Math.round((r[0]! * 6.283) / 1.5));
  let along = 0, side: V3 = Math.abs(line[1]![1] - line[0]![1]) > 0.9 * Math.hypot(...add(line[1]!, line[0]!, -1)) ? [1, 0, 0] : [0, 1, 0];
  for (let k = 0; k < n; k++) {
    const d = unit(add(line[Math.min(n - 1, k + 1)]!, line[Math.max(0, k - 1)]!, -1)), b = unit(cross(d, side));
    side = unit(cross(b, d));
    if (k) along += Math.hypot(...add(line[k]!, line[k - 1]!, -1));
    for (let i = 0; i <= sides; i++) {
      const t = (i / sides) * Math.PI * 2, out = add([side[0] * Math.cos(t), side[1] * Math.cos(t), side[2] * Math.cos(t)], b, Math.sin(t));
      s.put(add(line[k]!, out, r[k]! * lump(t, k)), out, (i / sides) * across, along / 3, shade(k, t));
    }
  }
  const w = sides + 1;
  for (let k = 0; k < n - 1; k++) for (let i = 0; i < sides; i++) { const o = base + k * w + i; s.quad(o, o + 1, o + w + 1, o + w); }
};

/** 0: as it is from near. 1: from a stone's throw. 2: as good as any, from far away. */
export type Detail = 0 | 1 | 2;
export interface Grown { trunk: BufferGeometry; crown: BufferGeometry | null }

// ------------------------------------------------------------------ those that branch

interface Limb { line: V3[]; r: number[]; level: number }
interface Habit {
  seed: number; /** Where the crown is and how wide, to know what is inside it. */ middle: V3; wide: number; high: number;
  limbs: Limb[]; /** Where leaves are, and which way that bough was going. */ tips: { at: V3; way: V3 }[];
}
const bent = (rng: Rng, from: V3, way: V3, long: number, r0: number, r1: number, steps: number, twist: number, lift: number): { line: V3[]; r: number[]; end: V3 } => {
  const line: V3[] = [from], r = [r0];
  let d = unit(way);
  for (let k = 1; k <= steps; k++) {
    d = unit([d[0] + (rng() - 0.5) * twist, d[1] + (rng() - 0.5) * twist * 0.7 + lift, d[2] + (rng() - 0.5) * twist]);
    line.push(add(line[k - 1]!, d, long / steps)); r.push(r0 + (r1 - r0) * (k / steps));
  }
  return { line, r, end: d };
};
/** Some way off a direction, turned `about` it. */
const off = (d: V3, angle: number, about: number): V3 => { const a = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(d, a), c = Math.cos(angle), s = Math.sin(angle); return unit([d[0] * c + (a[0] * Math.cos(about) + b[0] * Math.sin(about)) * s, d[1] * c + (a[1] * Math.cos(about) + b[1] * Math.sin(about)) * s, d[2] * c + (a[2] * Math.cos(about) + b[2] * Math.sin(about)) * s]); };

/** The same way, with half as many corners again between each two. */
const eased = (line: readonly V3[], r: readonly number[]): [V3[], number[]] => {
  const out: V3[] = [], thick: number[] = [], n = line.length - 1;
  for (let k = 0; k < n; k++) {
    const a = line[Math.max(0, k - 1)]!, b = line[k]!, c = line[k + 1]!, d = line[Math.min(n, k + 2)]!;
    out.push(b, [0, 1, 2].map((i) => (9 * (b[i]! + c[i]!) - a[i]! - d[i]!) / 16) as unknown as V3); thick.push(r[k]!, (r[k]! + r[k + 1]!) / 2);
  }
  return [[...out, line[n]!], [...thick, r[n]!]];
};
/** One limb: it starts inside whatever it grows out of, and where nothing goes on from its end it comes to a point. */
const arm = (s: Shape, l: Limb, all: ReadonlySet<V3>, line: readonly V3[], r: readonly number[], sides: number, lump: (t: number, k: number) => number, shade: number, until: Until | null = null): void => {
  const from = add(line[0]!, unit(add(line[1]!, line[0]!, -1)), -0.9 * r[0]!), end = all.has(l.line[l.line.length - 1]!) ? 1 : 0.2, way = [from, ...line.slice(1)], thick = r.map((q, k) => (k === r.length - 1 ? q * end : q));
  if (until !== null) ribbon(s, way, thick, until, shade); else if (sides > 6) tube(s, ...eased(way, thick), sides, lump, () => shade); else tube(s, way, thick, sides, lump, () => shade);
};
/** The thinnest of it, which leaves would hide. */
const twigs = (s: Shape, rng: Rng, h: Habit, each: number, long: number, thick: number): void => {
  for (const { at, way } of h.tips) for (let k = 0; k < each; k++) {
    const d = off(way, range(rng, 0.3, 0.9), rng() * 6.283), q = bent(rng, at, d, long * range(rng, 0.6, 1.3), thick, thick * 0.25, 2, 0.5, 0.08);
    ribbon(s, q.line, q.r, UNTIL.near, 0.8);
  }
};

/** Smaller ones out of a limb, over and over, until they are thin enough for leaves. */
const fork = (rng: Rng, h: Habit, l: Limb, long: number, count: number, twist: number, lift: number, last: number): void => {
  const n = l.line.length - 1;
  for (let c = 0; c < count; c++) {
    const k = c === 0 ? n : Math.max(1, Math.round(n * range(rng, 0.42, 0.95))), at = l.line[k]!, d = unit(add(at, l.line[k - 1]!, -1)), r0 = l.r[k]! * (c === 0 ? 0.95 : 0.62);
    const q = bent(rng, at, off(d, c === 0 ? range(rng, 0.1, 0.4) : range(rng, 0.6, 1.15), rng() * 6.283), long * range(rng, 0.75, 1.2), r0, r0 * 0.45, l.level > 1 ? 2 : 4, twist, lift), next: Limb = { ...q, level: l.level + 1 };
    h.limbs.push(next);
    if (next.level < last) fork(rng, h, next, long * 0.56, count, twist, lift * 0.6, last);
    if (next.level >= last - 1) for (let i = 1; i < q.line.length; i++) h.tips.push({ at: q.line[i]!, way: q.end });
  }
};
const oak = (form: number): Habit => {
  const rng = createRng(101 + form * 17), limbs: Limb[] = [], o = [
    { long: 3.4, r: 0.95, top: 0.8, twist: 0.3, lean: 0.12, limbs: 5, out: [0.75, 1.25], reach: 5, thick: 0.46, lift: 0.06, middle: [0, 8.2, 0], wide: 8.6, high: 5.4 },
    { long: 8.5, r: 0.5, top: 0.32, twist: 0.2, lean: 0.05, limbs: 6, out: [0.5, 1.1], reach: 3.9, thick: 0.25, lift: 0.1, middle: [0, 12.2, 0], wide: 5.8, high: 6 },
    { long: 3, r: 0.6, top: 0.5, twist: 0.75, lean: 0.55, limbs: 4, out: [0.7, 1.4], reach: 4, thick: 0.34, lift: 0.02, middle: [1.6, 5.6, 0], wide: 6.6, high: 3.6 },
  ][form]!, h: Habit = { seed: form, middle: o.middle as unknown as V3, wide: o.wide, high: o.high, limbs, tips: [] };
  const t = bent(rng, [0, -0.35, 0], [o.lean, 1, 0], o.long + 0.35, o.r, o.top, form === 1 ? 10 : 7, o.twist, 0.08), trunk: Limb = { ...t, level: 0 };
  limbs.push(trunk);
  for (let k = 0; k < o.limbs; k++) {
    const n = t.line.length - 1, from = form === 1 ? Math.max(5, n - (k % 5)) : n - (k > 2 ? 1 : 0), a = (k / o.limbs) * 6.283 + rng() * 0.7;
    const q = bent(rng, t.line[from]!, off(t.end, range(rng, o.out[0]!, o.out[1]!), a), o.reach * range(rng, 0.8, 1.2), o.thick * range(rng, 0.8, 1.15), o.thick * 0.42, 5, o.twist * 1.6 + 0.2, o.lift), l: Limb = { ...q, level: 1 };
    limbs.push(l);
    fork(rng, h, l, o.reach * 0.6, 3, 0.75, 0.05, 3);
  }
  // What holds it, on its way down into the ground.
  if (form !== 1) for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + rng() * 0.6, long = o.r * range(rng, 1.5, 2.6); limbs.push({ ...bent(rng, [Math.cos(a) * o.r * 0.6, 0.34, Math.sin(a) * o.r * 0.6], [Math.cos(a), -0.2, Math.sin(a)], long + 0.4, o.r * 0.3, o.r * 0.07, 4, 0.5, -0.07), level: 1 }); }
  return h;
};
const birch = (form: number): Habit => {
  const rng = createRng(211 + form * 13), h: Habit = { seed: 40 + form, middle: [0.2, 10, 0], wide: 2.7, high: 6, limbs: [], tips: [] }, t = bent(rng, [0, -0.25, 0], [form ? 0.16 : 0.03, 1, 0.04], 14.5, 0.145, 0.018, 12, 0.13, 0.05);
  h.limbs.push({ ...t, level: 0 });
  for (let k = 0; k < 26; k++) {
    const u = k / 25, n = 3.6 + u * 8, i = Math.floor(n), at = add(t.line[i]!, add(t.line[Math.min(12, i + 1)]!, t.line[i]!, -1), n - i), a = k * 2.4 + rng(), long = (2.5 * (1 - u) ** 0.7 + 0.6) * range(rng, 0.8, 1.15);
    const q = bent(rng, at, [Math.cos(a), 1.15, Math.sin(a)], long, 0.045 * (1 - u * 0.7), 0.008, 4, 0.2, -0.3);
    h.limbs.push({ ...q, level: 2 });
    for (let j = 1; j < 5; j++) h.tips.push({ at: q.line[j]!, way: q.end });
  }
  return h;
};
const hazel = (): Habit => {
  const rng = createRng(307), h: Habit = { seed: 50, middle: [0, 3, 0], wide: 2.7, high: 2.6, limbs: [], tips: [] };
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * 6.283 + rng(), lean = range(rng, 0.12, 0.6), q = bent(rng, [Math.cos(a) * 0.22, -0.15, Math.sin(a) * 0.22], [Math.cos(a) * lean, 1, Math.sin(a) * lean], range(rng, 3.2, 5), 0.05, 0.012, 6, 0.24, -0.05);
    h.limbs.push({ ...q, level: 1 });
    for (let j = 2; j < 7; j++) h.tips.push({ at: q.line[j]!, way: q.end });
  }
  return h;
};
const dead = (form: number): Habit => {
  const rng = createRng(401 + form * 29), h: Habit = { seed: 60, middle: [0, 5, 0], wide: 3, high: 5, limbs: [], tips: [] }, t = bent(rng, [0, -0.3, 0], [form ? 0.22 : 0.05, 1, 0], form ? 6.5 : 10.5, form ? 0.27 : 0.33, form ? 0.17 : 0.1, 8, form ? 0.3 : 0.18, 0.05);
  h.limbs.push({ ...t, level: 0 });
  for (let k = 0; k < (form ? 5 : 9); k++) { const at = t.line[3 + (k % 5)]!, a = k * 2.2 + rng(), q = bent(rng, at, [Math.cos(a), range(rng, -0.1, 0.8), Math.sin(a)], range(rng, 1, 3.2), 0.1, 0.03, 4, 0.8, 0.03), l: Limb = { ...q, level: 1 }; h.limbs.push(l); if (k % 2 === 0) fork(rng, h, l, 1.2, 2, 0.9, 0, 2); }
  // Where it broke off.
  const top = t.line[8]!;
  for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283, r = t.r[8]! * 0.6; h.limbs.push({ line: [add(top, [Math.cos(a) * r, -0.15, Math.sin(a) * r]), add(top, [Math.cos(a) * r * 1.3, range(rng, 0.2, 0.7), Math.sin(a) * r * 1.3])], r: [r * 0.6, 0.01], level: 2 }); }
  h.tips = [];
  return h;
};
/** Leaves, as cards that each have a bough's end on them. They are lit like the outside of the whole crown. */
const cards = (s: Shape, rng: Rng, at: V3, way: V3, size: number, middle: V3, wide: number, high: number): void => {
  const out = [(at[0] - middle[0]) / wide, (at[1] - middle[1]) / high, (at[2] - middle[2]) / wide] as const, deep = Math.min(1, Math.hypot(...out)), n = unit([out[0], out[1] * 0.7 + 0.55, out[2]]);
  const up = unit([n[0] + (rng() - 0.5) * 1.6, n[1] + (rng() - 0.5) * 1.2 + 0.3, n[2] + (rng() - 0.5) * 1.6]), a = unit(cross(up, unit(add(way, [rng() - 0.5, 0, rng() - 0.5])))), b = cross(up, a), half = size / 2, o = s.count, turn = rng() < 0.5 ? 1 : -1;
  const shade = (0.3 + 0.7 * deep ** 1.6) * (0.62 + 0.38 * Math.max(0, Math.min(1, out[1] * 0.5 + 0.5)));
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) s.put(add(add(at, a, x * half), b, y * half), unit(add(n, add([0, 0, 0], a, x * 0.35))), 0.5 + 0.49 * x * turn, 0.5 + 0.49 * y, shade);
  s.quad(o, o + 1, o + 2, o + 3);
};
const habits = new Map<string, Habit>();
const branching = (kind: 'oak' | 'birch' | 'hazel' | 'dead', form: number, detail: Detail): Grown => {
  const key = kind + form, h = habits.get(key) ?? (kind === 'oak' ? oak(form) : kind === 'birch' ? birch(form) : kind === 'hazel' ? hazel() : dead(form)), s = new Shape(), rng = createRng(h.seed * 31 + 5), big = kind === 'oak' ? 1 : 0;
  habits.set(key, h);
  const starts = new Set(h.limbs.map((l) => l.line[0]!));
  for (const l of h.limbs) {
    // What holds an oak at its foot is only seen from near. The rest thins out on its way, so that none of it is missed when it goes.
    if (detail > 0 && l.line[0]![1] < 0.5 && l.level > 0 && kind === 'oak') continue;
    if (detail === 2 && l.level > 2) continue;
    const sides = [[big ? 24 : 12, big ? 10 : 7, 5, 4], [big ? 9 : 6, 5, 3, 3], [big ? 6 : 4, 3, 3, 3]][detail]![Math.min(3, l.level)]!, thin = l.level > 0 && l.r[0]! < [0.045, 0.13, 0.5][detail]!;
    const few = detail === 2 && l.line.length > (l.level ? 5 : 4), line = few ? l.line.filter((_, k) => k % (l.level ? 2 : 3) === 0 || k === l.line.length - 1) : l.line, r = few ? l.r.filter((_, k) => k % (l.level ? 2 : 3) === 0 || k === l.r.length - 1) : l.r, foot = kind === 'oak' ? 0.55 : 0.4, a = rng() * 6, c = rng() * 6;
    if (l.level > 0) arm(s, l, starts, line, r, sides, () => 1, 0.75, thin ? (l.level > 2 ? UNTIL.middle : UNTIL.ever) : null);
    else tube(s, line, r, sides, (t, k) => { const y = line[k]![1], low = Math.exp(-Math.max(0, y) * 1.7); return 1 + foot * low * (1 + 0.45 * Math.cos(t * 5 + a)) + (big && detail < 2 ? 0.07 * Math.sin(3 * t + c + y * 0.9) + 0.06 * Math.sin(5 * t - y * 1.7 + a) + 0.09 * Math.max(0, Math.sin(t * 2 + y * 2.3 + c)) ** 4 : 0); });
  }
  if (kind !== 'dead' && !detail) twigs(s, rng, h, 2, kind === 'oak' ? 1.1 : 0.7, kind === 'oak' ? 0.022 : 0.011);
  return { trunk: s.done(), crown: null };
};
/** The oldest of them, with room inside for one. The hollow looks along x. */
export const elder = (): BufferGeometry => {
  const s = new Shape(), rng = createRng(911), h: Habit = { seed: 9, middle: [0, 13, 0], wide: 14, high: 8.5, limbs: [], tips: [] }, line: V3[] = [], r: number[] = [], ys = [-0.4, 0, 0.3, 0.7, 1.1, 1.5, 1.9, 2.2, 2.45, 2.7, 3.2, 4, 5, 6, 6.8];
  for (const y of ys) { line.push([0.12 * Math.sin(y * 0.6), y, 0.18 * Math.sin(y * 0.45 + 1)]); r.push(2.15 - 0.1 * y + 0.9 * Math.exp(-Math.max(0, y) * 1.5) + (y > 5.5 ? 0.25 : 0)); }
  const inside = (t: number, y: number): number => { const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))), arch = 0.47 * Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / 2.6) ** 3)); return arch > 0.05 ? 1 - Math.min(1, Math.max(0, (a - arch) / 0.09)) : 0; };
  tube(s, line, r, 52, (t, k) => { const y = ys[k]!, deep = inside(t, y), skin = 1 + 0.3 * Math.exp(-Math.max(0, y) * 1.4) * Math.cos(6 * t + 2.6) + 0.06 * Math.sin(4 * t + y) + 0.05 * Math.sin(9 * t - y * 1.3) + 0.16 * Math.max(0, Math.sin(2 * t + y * 1.1 + 2)) ** 5; return skin * (1 - deep) + (0.55 / r[k]!) * deep; }, (k, t) => 1 - 0.88 * inside(t, ys[k]! - 0.25));
  const trunk_ = s.done();
  trunk_.computeVertexNormals();
  const b = new Shape();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.283 + rng() * 0.5, q = bent(rng, [Math.cos(a) * 0.9, 5.4 + (k % 3) * 0.6, Math.sin(a) * 0.9], [Math.cos(a), range(rng, 0.15, 0.9), Math.sin(a)], range(rng, 7, 9.5), range(rng, 0.6, 0.95), 0.32, 7, 0.55, 0.03), l: Limb = { ...q, level: 1 };
    h.limbs.push(l);
    fork(rng, h, l, 4.6, 3, 0.8, 0.04, 3);
  }
  for (let k = 0; k < 9; k++) { const a = 0.75 + (k / 9) * 5.2; h.limbs.push({ ...bent(rng, [Math.cos(a) * 1.7, 0.35, Math.sin(a) * 1.7], [Math.cos(a), -0.12, Math.sin(a)], range(rng, 3.2, 5.6), 0.5, 0.09, 6, 0.6, -0.045), level: 1 }); }
  const starts = new Set(h.limbs.map((l) => l.line[0]!));
  for (const l of h.limbs) arm(b, l, starts, l.line, l.r, [16, 11, 6, 4][l.level]!, (t, k) => 1 + 0.08 * Math.sin(3 * t + k), 0.8);
  twigs(b, rng, h, 3, 1.3, 0.025);
  return joined([trunk_, b.done()]);
};
/** Several of them as one. */
const joined = (all: BufferGeometry[]): BufferGeometry => {
  const g = new BufferGeometry(), index: number[] = [];
  let base = 0;
  for (const o of all) { for (const i of o.index!.array) index.push(i + base); base += o.attributes.position!.count; }
  for (const name of new Set(all.flatMap((o) => Object.keys(o.attributes)))) { const size = all.find((o) => o.attributes[name])!.attributes[name]!.itemSize, out = new Float32Array(base * size); let at = 0; for (const o of all) { if (o.attributes[name]) out.set(o.attributes[name]!.array as Float32Array, at); at += o.attributes.position!.count * size; } g.setAttribute(name, new BufferAttribute(out, size)); }
  g.setIndex(index);
  return g;
};
export { bent, joined };


// ------------------------------------------------------------------ those that have needles

const TALL = 15.5;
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
  // Near by they hang to both sides of their middle, so that from no side are they flat.
  const s = new Shape(), rng = createRng(seed + 9), over = bent > 1 ? [-1, 0, 1] : [-1, 1], n = over.length;
  for (let w = 0; w < whorls; w++) {
    const k = w / (whorls - 1), y0 = CROWN + (TALL - CROWN + 0.2) * k;
    for (let b = 0; b < each; b++) {
      const t = ((b + 0.5 * (w % 2) + 0.35 * (rng() - 0.5)) / each) * 6.283, long = (2.7 * (1 - k) ** 0.62 * Math.min(1, 0.62 + k * 2.6) + 0.55) * range(rng, 0.82, 1.12), rise = range(rng, -0.12, 0.2) + 0.55 * k, half = long * wide * 0.5, tip = range(rng, -0.6, 0.6), y = y0 + range(rng, -0.22, 0.22), o = s.count, c = Math.cos(t), d = Math.sin(t);
      for (let i = 0; i <= bent; i++) {
        const u = i / bent, out = long * u, h = y + rise * out - 0.1 * out * out * (1 - k * 0.6);
        for (const e of over) {
          const flat = Math.cos(tip) * half * e, lean = Math.sin(tip) * half * e;
          s.p.push(c * out - d * flat, h + lean - (n > 2 ? 0.5 * Math.abs(e) - 0.12 : 0.12) * half, d * out + c * flat);
          // Lit like the outside of the whole crown, not like a card.
          const nx = c * (0.3 + 0.6 * u) - d * 0.3 * e, nz = d * (0.3 + 0.6 * u) + c * 0.3 * e, l = Math.hypot(nx, 0.75, nz); s.n.push(nx / l, 0.75 / l, nz / l); s.uv.push(u, 0.5 + 0.47 * e); s.s.push((0.2 + 0.75 * Math.min(1, Math.max(0, u * 1.1 - 0.1))) * (0.55 + 0.45 * Math.min(1, Math.max(0, (h - 7) / 6))));
        }
        if (i) for (let j = 0; j < n - 1; j++) { const q = o + i * n + j; s.i.push(q - n, q, q - n + 1, q - n + 1, q, q + 1); }
      }
    }
  }
  return s.done();
};
/** A young one, or one with room: green down to the ground. */
const fir = (detail: Detail): Grown => {
  const s = new Shape(), c = new Shape(), rng = createRng(501), tall = 9.5, [whorls, each, bends] = ([[17, 7, 3], [10, 5, 1], [6, 4, 1]] as const)[detail], over = detail ? [-1, 1] : [-1, 0, 1], n = over.length;
  tube(s, [[0, -0.2, 0], [0.03, tall * 0.4, 0], [0, tall, 0]], [0.17, 0.1, 0.012], detail ? 4 : 7);
  for (let w = 0; w < whorls; w++) for (let b = 0; b < each; b++) {
    const k = w / (whorls - 1), t = ((b + 0.5 * (w % 2) + 0.4 * (rng() - 0.5)) / each) * 6.283, long = (2.5 * (1 - k) ** 0.85 + 0.35) * range(rng, 0.85, 1.12), half = long * (detail === 2 ? 0.55 : 0.34), y = 0.45 + (tall - 0.5) * k, x = Math.cos(t), z = Math.sin(t), o = c.count, drop = 0.42 - 0.6 * k, roll = detail ? 0 : range(rng, -0.35, 0.35);
    for (let i = 0; i <= bends; i++) { const u = i / bends, out = long * u; for (const e of over) c.put([x * out - z * half * e, y - drop * out + 0.07 * out * out + (roll * e - (n > 2 ? 0.55 * Math.abs(e) - 0.12 : 0.1)) * half, z * out + x * half * e], unit([x * (0.35 + u * 0.6) - z * 0.25 * e, 0.75, z * (0.35 + u * 0.6) + x * 0.25 * e]), u, 0.5 + 0.47 * e, (0.22 + 0.73 * u) * (0.55 + 0.45 * k)); if (i) for (let j = 0; j < n - 1; j++) { const q = o + i * n + j; c.quad(q - n, q, q + 1, q - n + 1); } }
  }
  return { trunk: s.done(), crown: c.done() };
};
const pine = (form: number, detail: Detail): Grown => {
  const s = new Shape(), R = 0.24;
  if (detail === 2) { trunk(s, 11, 5, 4, R); return { trunk: s.done(), crown: boughs(4, 8, 4, 0.9, 1) }; }
  const bend = trunk(s, 11 + form * 7, detail ? 7 : 14, detail ? 9 : 22, R);
  stubs(s, 3 + form * 5, bend, detail ? 9 : 26, R);
  return { trunk: s.done(), crown: detail ? boughs(form * 31, 12, 5, 0.75, 1) : boughs(form * 31, 19, 6, 0.62, 3) };
};
export const grow = (kind: Kind, form: number, detail: Detail): Grown => (kind === 'pine' ? pine(form, detail) : kind === 'fir' ? fir(detail) : branching(kind, form, detail));

// ------------------------------------------------------------------ and what is under them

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
/** Pictures standing up across each other: which half of the sheet, how wide and how high. */
const tuft = (half: 0 | 0.5, wide: number, high: number, planes: number, seed: number): BufferGeometry => {
  const s = new Shape(), rng = createRng(seed);
  for (let k = 0; k < planes; k++) {
    const a = ((k + rng() * 0.5) / planes) * Math.PI, c = Math.cos(a) * wide * 0.5, d = Math.sin(a) * wide * 0.5, x = (rng() - 0.5) * wide * 0.3, z = (rng() - 0.5) * wide * 0.3, o = s.count, lean = (rng() - 0.5) * 0.3;
    for (const [e, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) s.put([x + c * e - d * lean * y, y * high - 0.03, z + d * e + c * lean * y], unit([-d * 0.3, 1, c * 0.3]), half + 0.25 + 0.245 * e, 0.004 + 0.99 * y, 0.45 + 0.55 * y);
    s.quad(o, o + 1, o + 2, o + 3);
  }
  return s.done();
};
export const grass = (): BufferGeometry => tuft(0, 0.95, 0.6, 3, 3);
export const reeds = (): BufferGeometry => tuft(0.5, 1.3, 1.9, 3, 9);
export const bramble = (): BufferGeometry => {
  const s = new Shape(), rng = createRng(83);
  for (let k = 0; k < 20; k++) { const a = rng() * 6.283, d = 0.95 * rng() ** 0.6, y = 0.12 + 0.75 * rng() * (1 - d * 0.55); cards(s, rng, [Math.cos(a) * d, y, Math.sin(a) * d], [Math.cos(a), 0.3, Math.sin(a)], range(rng, 0.65, 0.95), [0, 0.1, 0], 1.25, 1); }
  return s.done();
};

const hash = (x: number, y: number, z: number): number => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
const lumpy = (x: number, y: number, z: number): number => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number): number => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), l = (a: number, b: number, t: number): number => a + (b - a) * t; return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w); };
/** A stone, half in the ground. */
export const rock = (s: Shape, at: V3, size: V3, seed: number, around = 12, tone = 0.42): void => {
  const from = s.count, up = Math.max(3, Math.round(around * 0.55)), pts: V3[] = [];
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) {
    const a = ((i % around) / around) * 6.283, b = (j / up) * 2.3, d: V3 = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    // Flat faces and worn edges: cut by a few planes, all of them its own.
    let far = 1.25 + 0.5 * (lumpy(d[0] * 1.6 + seed, d[1] * 1.6 + 7, d[2] * 1.6) - 0.5);
    for (let k = 0; k < 9; k++) { const c = hash(seed, k, 1) * 6.283, e = Math.acos(2 * hash(seed, k, 2) - 1), n: V3 = [Math.sin(e) * Math.cos(c), Math.cos(e), Math.sin(e) * Math.sin(c)], q = dot(n, d); if (q > 0.05) far = Math.min(far, (0.8 + 0.2 * hash(seed, k, 3)) / q); }
    far += 0.07 * (lumpy(d[0] * 5 + seed, d[1] * 5, d[2] * 5) - 0.5);
    pts.push([at[0] + d[0] * far * size[0], at[1] + d[1] * far * size[1], at[2] + d[2] * far * size[2]]);
  }
  const w = around + 1, P = (i: number, j: number): V3 => pts[Math.min(up, Math.max(0, j)) * w + ((i + around) % around)]!;
  for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) { const n = j === 0 ? ([0, 1, 0] as V3) : unit(cross(add(P(i + 1, j), P(i - 1, j), -1), add(P(i, j + 1), P(i, j - 1), -1))), p = pts[j * w + i]!; s.put(p, n, i / around, j / up, 0.55 + 0.45 * Math.min(1, Math.max(0, (p[1] - at[1] + 0.15 * size[1]) / size[1] / 0.5))); }
  for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) { const o = from + j * w + i; s.quad(o, o + 1, o + w + 1, o + w); }
  s.paint(from, tone * 0.62, tone * 0.6, tone * 0.55, 1);
};
export const stone = (seed: number): BufferGeometry => { const s = new Shape(); rock(s, [0, 0, 0], [0.5, 0.36, 0.42], seed, 13); return s.done(); };
/** The sawn or broken end of something, with its rings. */
export const cut = (s: Shape, at: V3, way: V3, r: number, sides: number, lump: (t: number) => number = () => 1): void => {
  const from = s.count, a = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(way, a), rings = 5;
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) { const t = (i / sides) * 6.283, q = (r * j) / rings; s.put(add(add(at, a, Math.cos(t) * q * lump(t)), b, Math.sin(t) * q * lump(t)), way, 0, 0, 0.8 + 0.2 * (j % 2)); }
  const w = sides + 1;
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) { const o = from + j * w + i; s.quad(o, o + w, o + w + 1, o + 1); }
  s.paint(from, 0.42, 0.31, 0.2, 0.55);
};
/** What is left of one that was cut down: its bark, and what the saw left. */
export const stump = (): { bark: BufferGeometry; top: BufferGeometry } => {
  const s = new Shape(), t = new Shape(), lump = (a: number): number => 1 + 0.06 * Math.sin(3 * a + 1);
  tube(s, [[0, -0.2, 0], [0, 0.05, 0], [0, 0.25, 0], [0, 0.46, 0]], [0.52, 0.42, 0.34, 0.32], 12, (a, k) => lump(a) * (k < 2 ? 1 + 0.16 * Math.cos(5 * a) : 1));
  cut(t, [0, 0.46, 0], [0, 1, 0], 0.32, 12, lump);
  return { bark: s.done(), top: t.done() };
};
/** A bough or a thin trunk on the ground, along x. */
export const log = (): { bark: BufferGeometry; top: BufferGeometry } => {
  const s = new Shape(), t = new Shape(), rng = createRng(91), q = bent(rng, [-2.1, 0.1, 0], [1, 0, 0], 4.2, 0.17, 0.11, 7, 0.16, 0), line = q.line.map((p) => [p[0], 0.11, p[2]] as const);
  tube(s, line, q.r, 9);
  for (let k = 0; k < 4; k++) { const a = rng() * 3.14, b = bent(rng, line[2 + k]!, [0.5, Math.sin(a), Math.cos(a)], range(rng, 0.25, 0.8), 0.04, 0.012, 2, 0.5, 0); tube(s, b.line, b.r, 4); }
  cut(t, line[0]!, [-1, 0, 0], 0.17, 9); cut(t, line[7]!, [1, 0, 0], 0.11, 9);
  return { bark: s.done(), top: t.done() };
};
/** A few of them together. `red` ones have their white spots. */
export const mushrooms = (red: boolean): BufferGeometry => {
  const s = new Shape(), rng = createRng(red ? 61 : 67);
  for (let k = 0; k < (red ? 3 : 7); k++) {
    const x = (rng() - 0.5) * 0.42, z = (rng() - 0.5) * 0.42, h = (red ? 0.15 : 0.08) * range(rng, 0.6, 1.25), R = h * (red ? 0.62 : 0.55), from = s.count, prof: [number, number][] = [[0.17 * R, -0.03], [0.13 * R, h * 0.75], [R, h * 0.78], [R * 0.9, h * 0.95], [R * 0.55, h * 1.17], [0.001, h * 1.26]];
    for (let j = 0; j < prof.length; j++) for (let i = 0; i <= 8; i++) { const a = (i / 8) * 6.283, [r, y] = prof[j]!, up = j < 2 ? 0 : j === 2 ? -0.3 : 0.2 + (j - 3) * 0.4; s.put([x + Math.cos(a) * r, y, z + Math.sin(a) * r], unit([Math.cos(a) * (1 - Math.abs(up) * 0.6), up, Math.sin(a) * (1 - Math.abs(up) * 0.6)]), 0, 0, j === 1 ? 0.5 : 1); }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < 8; i++) { const o = from + j * 9 + i; s.quad(o, o + 9, o + 10, o + 1); }
    for (let v = from; v < s.count; v++) { const j = Math.floor((v - from) / 9), spot = red && j > 2 && j < 5 && (v * 7) % 3 === 0; const c: V3 = j < 2 || spot ? [0.72, 0.68, 0.58] : red ? [0.5, 0.05, 0.03] : [0.4, 0.25, 0.12]; s.paint(v, c[0], c[1], c[2]); s.tint.length = (v + 1) * 4; }
  }
  return s.done();
};
/** Planks and posts. */
export const box = (s: Shape, at: V3, half: V3, tone: V3, moss: number, lean = 0): void => {
  const from = s.count, c = Math.cos(lean), d = Math.sin(lean);
  for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]] as const) {
    const o = s.count, turn = (p: V3): V3 => [p[0] * c - p[1] * d, p[0] * d + p[1] * c, p[2]];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) s.put(add(at, turn([0, 1, 2].map((k) => (n[k]! + u[k]! * a + v[k]! * b) * half[k]!) as unknown as V3)), turn(n), 0, 0, n[1] < 0 ? 0.5 : 1);
    s.quad(o, o + 1, o + 2, o + 3);
  }
  s.paint(from, ...tone, moss);
};
