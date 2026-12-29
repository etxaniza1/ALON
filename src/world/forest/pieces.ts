import { BufferAttribute, type BufferGeometry } from 'three';
import { HOLE } from './layout.ts';
import { Shape, box, rock, tube, type V3 } from './growth.ts';

/** The shapes of what four people left in the wood, and of what they found there. Each stands on the origin of its place. */
const WOOD: V3 = [0.2, 0.155, 0.11], IRON: V3 = [0.13, 0.1, 0.085], PAINT: V3 = [0.5, 0.52, 0.5];

/** Of trunks and stones, as they are drawn: only what is between two heights. */
export const between = (g: BufferGeometry, low: number, high: number): Float32Array => {
  const p = g.attributes.position!, i = g.index!, out: number[] = [];
  for (let k = 0; k < i.count; k += 3) {
    const v = [i.getX(k), i.getX(k + 1), i.getX(k + 2)] as const, y = v.map((q) => p.getY(q));
    if (Math.max(...y) < low || Math.min(...y) > high) continue;
    for (const q of v) out.push(p.getX(q), p.getY(q), p.getZ(q));
  }
  return Float32Array.from(out);
};
const GRID = 8;
/** A mark that lies on whatever is there: `mark` is which of the four on their sheet. It faces `yaw`, about (x, y, z), and is looked for from so far out. */
export const drape = (s: Shape, tris: Float32Array, mark: number, [x, y, z]: V3, yaw: number, wide: number, from: number): boolean => {
  const n: V3 = [Math.sin(yaw), 0, Math.cos(yaw)], side: V3 = [n[2], 0, -n[0]], deep: (number | null)[] = [];
  const hit = (ox: number, oy: number, oz: number): number | null => {
    let best = Infinity;
    for (let k = 0; k < tris.length; k += 9) {
      // From (ox, oy, oz) straight against its face.
      const ax = tris[k]!, ay = tris[k + 1]!, az = tris[k + 2]!, ux = tris[k + 3]! - ax, uy = tris[k + 4]! - ay, uz = tris[k + 5]! - az, vx = tris[k + 6]! - ax, vy = tris[k + 7]! - ay, vz = tris[k + 8]! - az;
      const px = n[2] * vy, py = n[0] * vz - n[2] * vx, pz = -n[0] * vy, det = ux * px + uy * py + uz * pz;
      if (Math.abs(det) < 1e-9) continue;
      const tx = ox - ax, ty = oy - ay, tz = oz - az, a = (tx * px + ty * py + tz * pz) / det;
      if (a < 0 || a > 1) continue;
      const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, b = -(n[0] * qx + n[2] * qz) / det;
      if (b < 0 || a + b > 1) continue;
      const t = (vx * qx + vy * qy + vz * qz) / det;
      if (t > 0 && t < best) best = t;
    }
    return best < from + 0.6 ? best : null;
  };
  for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) { const u = (i / GRID - 0.5) * wide, v = (j / GRID - 0.5) * wide; deep.push(hit(x + n[0] * from + side[0] * u, y + v, z + n[2] * from + side[2] * u)); }
  const base = s.count, w = GRID + 1, ok = (q: number): boolean => deep[q] !== null;
  for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) { const u = (i / GRID - 0.5) * wide, v = (j / GRID - 0.5) * wide, d = from - (deep[j * w + i] ?? from) + 0.016; s.put([x + n[0] * d + side[0] * u, y + v, z + n[2] * d + side[2] * u], n, ((mark % 2) + i / GRID) / 2, (1 - Math.floor(mark / 2) + j / GRID) / 2); }
  let any = false;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const q = j * w + i; if (ok(q) && ok(q + 1) && ok(q + w) && ok(q + w + 1)) { const o = base + q; s.quad(o, o + 1, o + w + 1, o + w); any = true; } }
  return any;
};

/** A plank on a post, for writing on. */
export const plank = (wide: number): BufferGeometry => {
  const s = new Shape();
  box(s, [0, 0.62, -0.05], [0.045, 0.78, 0.035], WOOD, 0.5, 0.02);
  for (const [y, lean, more] of [[1.36, 0.012, 0.02], [1.13, -0.008, -0.03]] as const) box(s, [more, y, 0], [wide / 2 + 0.08, 0.108, 0.016], WOOD, 0.25, lean);
  return s.done();
};
export const rung = (): BufferGeometry => { const s = new Shape(), from = s.count; tube(s, [[0, 0, -0.27], [0, 0, 0], [0, 0, 0.27]], [0.024, 0.024, 0.024], 7); s.paint(from, ...WOOD, 0.05); return s.done(); };
/** What is left of a night out by the tower: stones round nothing, and a pole across two forks. */
export const camp = (): BufferGeometry => {
  const s = new Shape();
  for (let k = 0; k < 8; k++) { const a = k * 0.785; rock(s, [Math.cos(a) * 0.46, 0.02, Math.sin(a) * 0.46], [0.14, 0.12, 0.13], 201 + k, 8, 0.36); }
  const from = s.count;
  for (let k = 0; k < 5; k++) { const a = k * 1.3; tube(s, [[Math.cos(a) * 0.32, 0.03, Math.sin(a) * 0.32], [0, 0.06, 0], [-Math.cos(a + 0.3) * 0.26, 0.05, -Math.sin(a + 0.3) * 0.26]], [0.035, 0.04, 0.02], 6); }
  s.paint(from, 0.03, 0.028, 0.026);
  // Four to sit on.
  for (let k = 0; k < 4; k++) { const a = 0.5 + k * 1.571, c = Math.cos(a) * 1.35, d = Math.sin(a) * 1.35, o = s.count; tube(s, [[c - d * 0.3, 0.12, d + c * 0.3], [c, 0.12, d], [c + d * 0.3, 0.12, d - c * 0.3]], [0.13, 0.14, 0.13], 9); s.paint(o, ...WOOD, 0.6); }
  return s.done();
};

const EARTH: V3 = [0.13, 0.08, 0.045];
/** Somebody is meant to be under it, going by its shape. `open`: it has been dug up. */
export const mound = (k: number, open: boolean): BufferGeometry => {
  const s = new Shape();
  if (!open) { rock(s, [0, 0.02, 0], [0.5, 0.27, 0.86], 301 + k, 16, 0.3); s.tint.length = 0; s.paint(0, ...EARTH, 0.55); } else {
    rock(s, [0.78, 0.02, 0.1], [0.42, 0.34, 0.8], 321 + k, 14, 0.3); s.tint.length = 0; s.paint(0, ...EARTH, 0.05);
    // As dark as it is deep.
    const o = s.count, n = 18;
    s.put([0, 0.03, 0], [0, 1, 0], 0, 0, 0.5);
    for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, l = 1 + 0.08 * Math.sin(3 * a + k); s.put([Math.cos(a) * 0.42 * l, 0.035, Math.sin(a) * 0.74 * l], [0, 1, 0], 0, 0, 0.6); }
    for (let i = 0; i < n; i++) s.i.push(o, o + 2 + i, o + 1 + i);
    s.paint(o, 0.024, 0.017, 0.012);
    for (let i = 0; i < 11; i++) { const a = i * 0.571; rock(s, [Math.cos(a) * 0.46, 0.02, Math.sin(a) * 0.8], [0.09, 0.06, 0.1], 341 + i + k, 7, 0.3); }
  }
  return s.done();
};
/** What each has at its head: a stone that nobody has written on. */
export const heads = (at: readonly (readonly [number, number])[]): BufferGeometry => { const s = new Shape(); at.forEach(([x, z], k) => rock(s, [x, 0.12, z - 1.05], [0.2, 0.34 + 0.05 * (k % 3), 0.09], 361 + k, 10, 0.4)); return s.done(); };

/** What holds the water back: a wheel on a post, and the boards it moves. */
export const sluice = (): BufferGeometry => {
  const s = new Shape();
  for (const x of [-0.42, 0.42]) box(s, [x, 0.55, 0], [0.07, 0.75, 0.07], WOOD, 0.5);
  box(s, [0, 1.18, 0], [0.52, 0.07, 0.08], WOOD, 0.4);
  for (let k = 0; k < 4; k++) box(s, [0, 0.12 + k * 0.17, -0.06], [0.36, 0.08, 0.02], WOOD, 0.8);
  box(s, [0, 0.95, 0.02], [0.03, 0.3, 0.03], IRON, 0);
  return s.done();
};
/** About the way it faces, z. */
export const wheel = (): BufferGeometry => {
  const s = new Shape(), ring: V3[] = Array.from({ length: 25 }, (_, k) => [0.27 * Math.cos((k / 24) * 6.283), 0.27 * Math.sin((k / 24) * 6.283), 0] as const);
  tube(s, ring, ring.map(() => 0.021), 8);
  for (let k = 0; k < 5; k++) { const a = k * 1.2566; tube(s, [[0, 0, 0], [0.13 * Math.cos(a), 0.13 * Math.sin(a), 0], [0.27 * Math.cos(a), 0.27 * Math.sin(a), 0]], [0.018, 0.014, 0.014], 6); }
  tube(s, [[0, 0, -0.16], [0, 0, 0], [0, 0, 0.05]], [0.03, 0.03, 0.034], 8);
  s.tint.length = 0; s.paint(0, ...IRON);
  return s.done();
};
/** A lid of iron at the bottom of the pond, as if there were something under it. */
export const hatch = (): BufferGeometry => {
  const s = new Shape();
  box(s, [0, 0.03, 0], [0.86, 0.07, 0.86], [0.2, 0.19, 0.17], 0.5); box(s, [0, 0.12, 0], [0.7, 0.03, 0.7], IRON, 0.1);
  for (const [x, z] of [[-0.52, -0.52], [0.52, -0.52], [-0.52, 0.52], [0.52, 0.52]] as const) box(s, [x, 0.16, z], [0.05, 0.03, 0.05], [0.09, 0.07, 0.06], 0);
  for (const x of [-0.42, 0.42]) box(s, [x, 0.16, -0.7], [0.11, 0.035, 0.1], IRON, 0);
  const from = s.count, ring: V3[] = Array.from({ length: 17 }, (_, k) => [0.15 * Math.cos((k / 16) * 6.283), 0.16 + 0.11 * Math.abs(Math.sin((k / 32) * 6.283)), 0.36 + 0.15 * Math.sin((k / 16) * 6.283)] as const);
  tube(s, ring, ring.map(() => 0.017), 6); s.paint(from, ...IRON);
  return s.done();
};

/** Half as wide as the way in is, and how high that is. */
export const DOOR = { half: 0.46, high: 2.1 } as const;
/** The room that is behind the door, from inside. */
export const ROOM = { half: 1.95, deep: 4.3, high: 2.55 } as const;
const HALF = 5, WALL = 3.1, TOP = 5.3;
/** Of a house, what can be seen from the road: boards, two windows and a third over the door, all of them nailed up; and what keeps it standing. */
export const facade = (): BufferGeometry => {
  const s = new Shape();
  for (let y = 0.13; y < TOP - 0.1; y += 0.25) {
    const wide = y < WALL ? HALF : HALF * (1 - (y - WALL) / (TOP - WALL)) + 0.1, tone = 0.95 + 0.05 * Math.sin(y * 37), c: V3 = [PAINT[0] * tone, PAINT[1] * tone, PAINT[2] * tone];
    if (y < DOOR.high + 0.1) for (const e of [-1, 1]) box(s, [e * (wide + DOOR.half + 0.06) / 2, y, 0], [(wide - DOOR.half - 0.06) / 2, 0.128, 0.035], c, 0.35, 0);
    else box(s, [0, y, 0], [wide, 0.128, 0.035], c, 0.3);
    // The shadow that each leaves on the one under it.
    for (const e of y < DOOR.high + 0.1 ? [-1, 1] : [0]) box(s, [e * (wide + DOOR.half + 0.06) / 2, y - 0.122, 0], [e ? (wide - DOOR.half - 0.06) / 2 : wide, 0.011, 0.038], [0.12, 0.125, 0.125], 0);
  }
  const trim: V3 = [0.62, 0.6, 0.54], frame = (x: number, y: number, a: number, b: number): void => {
    box(s, [x, y, 0.04], [a, b, 0.012], [0.03, 0.03, 0.032], 0);
    for (const e of [-1, 1]) { box(s, [x + e * a, y, 0.05], [0.055, b + 0.05, 0.03], trim, 0.1); box(s, [x, y + e * b, 0.05], [a + 0.09, 0.055, 0.035], trim, 0.1); }
    [-0.62, -0.05, 0.55].forEach((u, k) => box(s, [x, y + u * b, 0.085], [a + 0.13, 0.095, 0.012], WOOD, 0.1, [0.09, -0.06, 0.04][k]! * (x < 0 ? 1 : -1)));
  };
  frame(-2.75, 1.55, 0.52, 0.66); frame(2.75, 1.55, 0.52, 0.66); frame(0, 3.55, 0.4, 0.42);
  for (const e of [-1, 1]) { box(s, [e * (DOOR.half + 0.06), DOOR.high / 2, 0], [0.06, DOOR.high / 2, 0.07], trim, 0.1); box(s, [e * HALF, WALL / 2, 0.01], [0.07, WALL / 2, 0.05], trim, 0.3); }
  box(s, [0, DOOR.high + 0.06, 0], [DOOR.half + 0.12, 0.06, 0.07], trim, 0.1);
  box(s, [0, 0.035, 0.42], [0.8, 0.05, 0.38], [0.34, 0.33, 0.3], 0.5);
  const lean = Math.atan2(TOP - WALL, HALF);
  for (const e of [-1, 1]) box(s, [e * HALF / 2, (WALL + TOP) / 2 + 0.05, 0.05], [Math.hypot(HALF, TOP - WALL) / 2 + 0.15, 0.09, 0.12], [0.2, 0.19, 0.19], 0.5, -e * lean);
  const from = s.count;
  for (const x of [-4.5, -2.7, 2.7, 4.5]) { tube(s, [[x, 2.7, -0.03], [x, 1.35, -1.1], [x, -0.1, -2.25]], [0.05, 0.05, 0.055], 6); tube(s, [[x, 0.9, -0.03], [x, 0.85, -0.8], [x, 0.8, -1.55]], [0.035, 0.035, 0.035], 5); }
  s.paint(from, ...WOOD, 0.4);
  return s.done();
};
/** What opens. Its hinge is the origin, and it goes along x. */
export const leaf = (): BufferGeometry => {
  const s = new Shape(), w = DOOR.half, h = DOOR.high / 2, c: V3 = [0.27, 0.08, 0.06];
  box(s, [w, h, 0], [w - 0.008, h - 0.012, 0.022], c, 0);
  for (const y of [0.55, 1.5]) for (const e of [-1, 1]) for (const z of [-0.026, 0.026]) box(s, [w + e * 0.2, y, z], [0.15, y > 1 ? 0.4 : 0.32, 0.006], [0.22, 0.065, 0.05], 0);
  for (const z of [-0.055, 0.055]) { const o = s.count; tube(s, [[2 * w - 0.09, 1.02, 0], [2 * w - 0.09, 1.02, z], [2 * w - 0.09, 1.02, z * 1.5]], [0.012, 0.024, 0.018], 8); s.paint(o, 0.4, 0.3, 0.12); }
  return s.done();
};

/** Coloured where it stands, by a lamp or by the sky over it: `light` says how much gets to a point that looks that way. */
const painted = (s: Shape, light: (p: V3, n: V3) => V3, fade: (y: number) => number = () => 0): BufferGeometry => {
  const g = s.done(), n = s.count, c = new Float32Array(n * 3), f = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p: V3 = [s.p[i * 3]!, s.p[i * 3 + 1]!, s.p[i * 3 + 2]!], l = light(p, [s.n[i * 3]!, s.n[i * 3 + 1]!, s.n[i * 3 + 2]!]);
    for (let k = 0; k < 3; k++) c[i * 3 + k] = Math.min(1.4, s.tint[i * 4 + k]! * l[k]!);
    f[i] = fade(p[1]);
  }
  g.setAttribute('color', new BufferAttribute(c, 3)); g.setAttribute('fade', new BufferAttribute(f, 1));
  return g;
};
/** A flat thing in small squares, so that light can fall off along it. */
const sheet = (s: Shape, o: V3, u: V3, v: V3, n: V3, a: number, b: number, colour: (i: number, j: number) => V3): void => {
  for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) {
    const at = (x: number, y: number): V3 => [0, 1, 2].map((k) => o[k]! + (u[k]! * x) / a + (v[k]! * y) / b) as unknown as V3, from = s.count;
    s.put(at(i, j), n, 0, 0); s.put(at(i + 1, j), n, 0, 0); s.put(at(i + 1, j + 1), n, 0, 0); s.put(at(i, j + 1), n, 0, 0); s.quad(from, from + 1, from + 2, from + 3); s.paint(from, ...colour(i, j));
  }
};
/** Where the light in the room comes from. */
export const LAMP: V3 = [1.25, 1.32, -3.55];
/** Where the table is, and how high. */
export const TABLE = { z: -2.75, high: 0.74 } as const;
/** A room laid for two, and no window in it. */
export const room = (): BufferGeometry => {
  const s = new Shape(), { half: X, deep: Z, high: Y } = ROOM, paper = (i: number): V3 => (i % 2 ? [0.46, 0.4, 0.28] : [0.42, 0.36, 0.25]);
  sheet(s, [-X, 0.02, 0], [2 * X, 0, 0], [0, 0, -Z], [0, 1, 0], 26, 20, (i) => (i % 2 ? [0.3, 0.19, 0.1] : [0.26, 0.165, 0.09]));
  sheet(s, [-X, Y, 0], [2 * X, 0, 0], [0, 0, -Z], [0, -1, 0], 14, 14, () => [0.5, 0.48, 0.42]);
  sheet(s, [-X, 0, -Z], [2 * X, 0, 0], [0, Y, 0], [0, 0, 1], 26, 14, paper);
  sheet(s, [-X, 0, 0], [0, 0, -Z], [0, Y, 0], [1, 0, 0], 28, 14, paper); sheet(s, [X, 0, 0], [0, 0, -Z], [0, Y, 0], [-1, 0, 0], 28, 14, paper);
  for (const e of [-1, 1]) sheet(s, [e * DOOR.half, 0, -0.045], [e * (X - DOOR.half), 0, 0], [0, Y, 0], [0, 0, -1], 10, 14, paper);
  sheet(s, [-DOOR.half, DOOR.high, -0.045], [2 * DOOR.half, 0, 0], [0, Y - DOOR.high, 0], [0, 0, -1], 5, 3, paper);
  // Paler, where something used to hang.
  for (const [z, y, w, h] of [[-1.3, 1.55, 0.5, 0.62], [-2.3, 1.62, 0.42, 0.42], [-3.2, 1.5, 0.36, 0.5]] as const) sheet(s, [-X + 0.006, y - h / 2, z + w / 2], [0, 0, -w], [0, h, 0], [1, 0, 0], 4, 4, () => [0.6, 0.54, 0.41]);
  sheet(s, [-1.15, 0.032, -1.75], [2.3, 0, 0], [0, 0, -2], [0, 1, 0], 16, 14, (i, j) => (i === 0 || j === 0 || i === 15 || j === 13 ? [0.5, 0.42, 0.28] : (i + j) % 2 ? [0.32, 0.07, 0.055] : [0.4, 0.1, 0.07]));
  const T = TABLE, wood: V3 = [0.34, 0.2, 0.1];
  sheet(s, [-0.62, T.high, T.z + 0.42], [1.24, 0, 0], [0, 0, -0.84], [0, 1, 0], 10, 8, () => [0.66, 0.62, 0.52]);
  box(s, [0, T.high - 0.045, T.z], [0.62, 0.04, 0.42], [0.6, 0.56, 0.47], 0);
  for (const x of [-0.54, 0.54]) for (const z of [-0.34, 0.34]) box(s, [x, 0.35, T.z + z], [0.03, 0.35, 0.03], wood, 0);
  for (const e of [-1, 1]) {
    const x = e * 0.95;
    box(s, [x, 0.44, T.z], [0.21, 0.02, 0.2], wood, 0); box(s, [x + e * 0.2, 0.72, T.z], [0.016, 0.28, 0.19], wood, 0);
    for (const a of [-0.17, 0.17]) for (const b of [-0.17, 0.17]) box(s, [x + a, 0.22, T.z + b], [0.018, 0.22, 0.018], wood, 0);
    // A plate each, and a cup.
    const o = s.count, n = 20, px = e * 0.38; s.put([px, T.high + 0.012, T.z], [0, 1, 0], 0, 0); for (let k = 0; k <= n; k++) s.put([px + 0.115 * Math.cos((k / n) * 6.283), T.high + 0.02, T.z + 0.115 * Math.sin((k / n) * 6.283)], [0, 1, 0], 0, 0); for (let k = 0; k < n; k++) s.i.push(o, o + 2 + k, o + 1 + k); s.paint(o, 0.8, 0.8, 0.78);
    const c = s.count; tube(s, [[px, T.high, T.z - 0.24], [px, T.high + 0.05, T.z - 0.24], [px, T.high + 0.09, T.z - 0.24]], [0.03, 0.038, 0.04], 10); s.paint(c, 0.7, 0.7, 0.68);
  }
  // The lamp, on something low.
  box(s, [LAMP[0], 0.4, LAMP[2]], [0.24, 0.4, 0.2], wood, 0);
  const o = s.count; tube(s, [[LAMP[0], 0.8, LAMP[2]], [LAMP[0], 0.95, LAMP[2]], [LAMP[0], 1.2, LAMP[2]]], [0.07, 0.02, 0.014], 10); s.paint(o, 0.3, 0.22, 0.1);
  const shade = s.count; tube(s, [[LAMP[0], 1.16, LAMP[2]], [LAMP[0], 1.28, LAMP[2]], [LAMP[0], 1.42, LAMP[2]]], [0.19, 0.155, 0.11], 18); s.paint(shade, 3, 2.1, 1.1);
  const end = s.count, bright = new Set<number>(); for (let k = shade; k < end; k++) bright.add(k);
  let at = -1;
  return painted(s, (p, n) => {
    at++;
    if (bright.has(at)) return [0.42, 0.42, 0.42];
    const d: V3 = [LAMP[0] - p[0], LAMP[1] - p[1], LAMP[2] - p[2]], l = Math.hypot(...d), on = Math.max(0, (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) / l);
    // Corners are darker, and so is what is under the table.
    const edge = Math.min(1, 0.45 + 0.9 * Math.min(X - Math.abs(p[0]) + 0.12, Y - p[1] + 0.12, p[2] + Z + 0.12, p[1] + 0.12)), under = Math.abs(p[0]) < 0.7 && Math.abs(p[2] - T.z) < 0.5 && p[1] < T.high - 0.08 ? 0.35 : 1, k = (0.16 + (1.5 * (0.25 + 0.75 * on)) / (0.6 + l * l * 0.55)) * edge * under;
    return [k * 1.05, k * 0.82, k * 0.52];
  });
};

/** How far from the middle its edge is. */
export const rim = (a: number): number => HOLE.r - 0.35 + 0.3 * Math.sin(3 * a + 1) + 0.16 * Math.sin(7 * a);
/** The ground from the edge out to the squares it is part of. */
export const lip = (): { geometry: BufferGeometry; at: [number, number][] } => {
  const s = new Shape(), n = 64, H = HOLE.half, at: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 6.283185, c = Math.cos(a), d = Math.sin(a), far = H / Math.max(Math.abs(c), Math.abs(d)), r = rim(a);
    for (const [q, y] of [[r - 0.12, -0.42], [r, -0.12], [Math.min(far - 0.05, r + 0.45), 0], [far, 0]] as const) { s.put([c * q, y, d * q], y < -0.3 ? [-c * 0.8, 0.6, -d * 0.8] : [0, 1, 0], 0, 0); at.push([c * q, d * q]); }
    if (i) for (let k = 0; k < 3; k++) { const o = i * 4 + k; s.quad(o - 4, o, o + 1, o - 3); }
  }
  return { geometry: s.done(), at };
};
/** As far down as there is anything of it to be seen. */
export const DEEP = 44;
/** What the ground is made of, layer under layer, and what is stuck in some of them. */
export const shaft = (): BufferGeometry => {
  const s = new Shape(), n = 64, rows = 58, layer = (y: number): V3 => {
    const k = Math.floor(-y * 0.55 + 0.35 * Math.sin(y * 1.7)), q = Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1;
    if (y > -0.7) return [0.075, 0.05, 0.034];
    return k % 5 === 3 ? [0.4, 0.38, 0.33] : [0.16 + 0.14 * q, 0.13 + 0.12 * q, 0.1 + 0.1 * q];
  };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
    const a = (i / n) * 6.283185, y = -0.36 - (DEEP * (j / rows) ** 1.25), ledge = 0.35 * Math.sin(y * 2.3 + 0.6 * Math.sin(3 * a)) + 0.22 * Math.sin(y * 5.1 + a * 4) + 0.16 * Math.sin(11 * a + y), r = rim(a) - 0.12 + Math.min(1, -y * 0.5) * (0.75 + ledge) - y * 0.05, o = s.count;
    s.put([Math.cos(a) * r, y, Math.sin(a) * r], [-Math.cos(a), 0.2, -Math.sin(a)], 0, 0); const [c, d, e] = layer(y + 0.25 * Math.sin(2 * a)); s.paint(o, c * (0.85 + 0.3 * ledge), d * (0.85 + 0.3 * ledge), e * (0.85 + 0.3 * ledge));
    if (i && j) { const w = n + 1; s.quad(o - w - 1, o - w, o, o - 1); }
  }
  const end = s.count; s.put([0, -DEEP, 0], [0, 1, 0], 0, 0); for (let i = 0; i <= n; i++) s.put([Math.cos((i / n) * 6.283185) * 12, -DEEP, Math.sin((i / n) * 6.283185) * 12], [0, 1, 0], 0, 0);
  for (let i = 0; i < n; i++) s.i.push(end, end + 2 + i, end + 1 + i);
  s.paint(end, 0.5, 0.5, 0.5);
  /** Built against the wall there, as if that were straight. */
  const stuck = (a: number, y: number, make: (t: Shape) => void): void => {
    const t = new Shape(); make(t);
    const from = s.count, r = rim(a) + 0.7 - y * 0.05, c = Math.cos(a), d = Math.sin(a);
    // Its own z looks at the middle.
    for (let k = 0; k < t.count; k++) { const x = t.p[k * 3]!, h = t.p[k * 3 + 1]!, z = r - t.p[k * 3 + 2]!, u = t.n[k * 3]!, w = -t.n[k * 3 + 2]!; s.put([c * z - d * x, y + h, d * z + c * x], [c * w - d * u, t.n[k * 3 + 1]!, d * w + c * u], 0, 0); }
    for (const i of t.i) s.i.push(i + from);
    for (let k = 0; k < t.count; k++) s.paint(from + k, t.tint[k * 4]!, t.tint[k * 4 + 1]!, t.tint[k * 4 + 2]!);
  };
  stuck(3.5, -6.6, (t) => { box(t, [0, 1, 0.1], [0.45, 1, 0.12], [0.1, 0.2, 0.36], 0); for (const e of [-1, 1]) box(t, [e * 0.5, 1.02, 0.12], [0.06, 1.05, 0.16], [0.5, 0.48, 0.42], 0); box(t, [0, 2.08, 0.12], [0.56, 0.06, 0.16], [0.5, 0.48, 0.42], 0); box(t, [0.33, 1, 0.25], [0.03, 0.03, 0.03], [0.5, 0.36, 0.1], 0); });
  stuck(4.7, -10.8, (t) => { for (let k = 0; k < 7; k++) box(t, [-1.2 + k * 0.4, k * 0.26, 0.4], [0.2, 0.05, 0.7], [0.34, 0.31, 0.27], 0); });
  stuck(2.5, -13.5, (t) => { box(t, [0, 0, 0.1], [0.75, 0.6, 0.1], [0.72, 0.62, 0.36], 0); for (const [x, y, a, b] of [[0, 0.62, 0.85, 0.06], [0, -0.62, 0.85, 0.06], [-0.78, 0, 0.06, 0.62], [0.78, 0, 0.06, 0.62], [0, 0, 0.03, 0.6], [0, 0, 0.75, 0.03]] as const) box(t, [x, y, 0.2], [a, b, 0.05], [0.42, 0.4, 0.36], 0); });
  stuck(5.6, -16.5, (t) => { box(t, [0, 0, 0.6], [0.7, 0.05, 0.5], [0.3, 0.2, 0.12], 0, 0.3); box(t, [0.5, 0.4, 0.6], [0.05, 0.5, 0.5], [0.3, 0.2, 0.12], 0, 0.3); });
  return painted(s, (p) => { const k = Math.max(0.3, 1.15 * Math.exp(p[1] / 15)), side = 0.85 + 0.25 * Math.sin(Math.atan2(p[2], p[0]) + 0.6); return [k * side, k * side * 0.98, k * side * 0.95]; }, (y) => Math.min(1, Math.max(0, (-y - 7) / (DEEP - 14))) ** 1.15);
};
/** What keeps whoever falls away from its sides. */
export const chute = (): BufferGeometry => { const s = new Shape(); for (let i = 0; i <= 32; i++) { const a = (i / 32) * 6.283185, c = Math.cos(a) * HOLE.r, d = Math.sin(a) * HOLE.r; s.put([c, -0.9, d], [-c, 0, -d], 0, 0); s.put([c, -60, d], [-c, 0, -d], 0, 0); if (i) { const o = i * 2; s.quad(o - 2, o, o + 1, o - 1); } } return s.done(); };
/** Something large, seen through the mist. It has no shape that one could name. */
export const passer = (): BufferGeometry => {
  const s = new Shape(), line: V3[] = [], r: number[] = [];
  // Longer than the hole is wide: nobody sees both ends of it.
  for (let k = 0; k <= 36; k++) { const u = k / 36; line.push([-20 + 40 * u, 0.9 * Math.sin(u * 6), 1.8 * Math.sin(u * 5)]); r.push(0.15 + 3.3 * Math.sin(Math.PI * u ** 0.6) ** 0.7); }
  tube(s, line, r, 22, (t, k) => 1 + 0.07 * Math.sin(3 * t + k * 0.9) + 0.05 * Math.sin(k * 1.9));
  s.paint(0, 0.02, 0.02, 0.025);
  return painted(s, () => [1, 1, 1], () => 0.72);
};
/** One that is lying near the edge, and not very fast. */
export const loose = (): BufferGeometry => { const s = new Shape(); rock(s, [0, 0, 0], [0.62, 0.56, 0.6], 407, 16, 0.4); return s.done(); };
