import type { BufferGeometry } from 'three';
import { HOLE } from './layout.ts';
import { Shape, type V3 } from './growth.ts';

/** What follows the ground, or whatever stands there. All that has a shape of its own was made in Blender: tools/blender/wood, and `Made`. */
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

/** Half as wide as the way in is, and how high that is. */
export const DOOR = { half: 0.46, high: 2.1 } as const;
/** The room that is behind the door, from inside. */
export const ROOM = { half: 1.95, deep: 4.3, high: 2.55 } as const;
/** Where the table is, and how high. */
export const TABLE = { z: -2.75, high: 0.74 } as const;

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
/** What keeps whoever falls away from its sides. */
export const chute = (): BufferGeometry => { const s = new Shape(); for (let i = 0; i <= 32; i++) { const a = (i / 32) * 6.283185, c = Math.cos(a) * HOLE.r, d = Math.sin(a) * HOLE.r; s.put([c, -0.9, d], [-c, 0, -d], 0, 0); s.put([c, -60, d], [-c, 0, -d], 0, 0); if (i) { const o = i * 2; s.quad(o - 2, o, o + 1, o - 1); } } return s.done(); };
