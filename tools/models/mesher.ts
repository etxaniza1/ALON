import type { Sdf } from './sdf.ts';

export interface Mesh {
  position: number[];
  normal: number[];
  /** Linear albedo, 0..1. */
  color: number[];
  /** x: lamp glow, y: daylight glow, z: surface pattern id / 255, w: gloss. */
  misc: number[];
  index: number[];
  uv?: number[];
}

export interface Look {
  color: string;
  lampGlow?: number;
  dayGlow?: number;
  pattern?: number;
  gloss?: number;
}

export type Bounds = [number, number, number, number, number, number];

export const emptyMesh = (): Mesh => ({ position: [], normal: [], color: [], misc: [], index: [] });

export const linear = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number): number => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)];
};

const EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7],
];

/** Solve a small symmetric system; null when it says nothing. */
const solve = (m: readonly number[], b: readonly number[]): [number, number, number] | null => {
  const [a, d, e, c, f, g] = m as [number, number, number, number, number, number];
  const A = c * g - f * f, B = e * f - d * g, C = d * f - c * e, det = a * A + d * B + e * C;
  if (Math.abs(det) < 1e-12) return null;
  const [x, y, z] = b as [number, number, number];
  return [(A * x + B * y + C * z) / det, (B * x + (a * g - e * e) * y + (d * e - a * f) * z) / det, (C * x + (d * e - a * f) * y + (a * c - d * d) * z) / det];
};

/** Normals further apart than this meet at an edge, and an edge is kept. */
const CREASE = 0.82;

/**
 * Dual contouring. One vertex per crossed cell, put where the planes of the surface around it meet:
 * a corner gets its corner and a rim a clean line, and where all is smooth it is a smooth cast.
 */
export const meshSdf = (sdf: Sdf, bounds: Bounds, cell: number, look: Look): Mesh => {
  const [x0, y0, z0, x1, y1, z1] = bounds;
  const nx = Math.ceil((x1 - x0) / cell) + 1;
  const ny = Math.ceil((y1 - y0) / cell) + 1;
  const nz = Math.ceil((z1 - z0) / cell) + 1;
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let a = 0; a < nx; a++, i++) field[i] = sdf(x0 + a * cell, y0 + j * cell, z0 + k * cell);

  const mesh = emptyMesh();
  const ids = new Int32Array(nx * ny * nz).fill(-1);
  const at = (a: number, j: number, k: number): number => a + nx * (j + ny * k);
  const [r, g, b] = linear(look.color);
  const e = cell * 0.02;
  const gradient = (x: number, y: number, z: number): [number, number, number, number] => {
    const gx = (sdf(x + e, y, z) - sdf(x - e, y, z)) / (2 * e), gy = (sdf(x, y + e, z) - sdf(x, y - e, z)) / (2 * e), gz = (sdf(x, y, z + e) - sdf(x, y, z - e)) / (2 * e);
    const l = Math.hypot(gx, gy, gz) || 1;
    return [gx / l, gy / l, gz / l, l];
  };
  // Where each grid edge is crossed, and which way the surface faces there. Shared by four cells.
  const crossings = new Map<number, readonly number[]>();
  const crossing = (a: number, j: number, k: number, axis: 0 | 1 | 2, vp: number, vq: number): readonly number[] => {
    const key = at(a, j, k) * 3 + axis, known = crossings.get(key);
    if (known) return known;
    const p = [x0 + a * cell, y0 + j * cell, z0 + k * cell] as [number, number, number], start = p[axis];
    let lo = 0, hi = 1, flo = vp, fhi = vq, t = vp / (vp - vq);
    for (let it = 0; it < 7; it++) {
      p[axis] = start + t * cell;
      const f = sdf(p[0], p[1], p[2]);
      if (Math.abs(f) < cell * 1e-4) break;
      if (f < 0 === flo < 0) { lo = t; flo = f; } else { hi = t; fhi = f; }
      t = it % 2 ? (lo + hi) / 2 : lo + (hi - lo) * Math.min(0.95, Math.max(0.05, flo / (flo - fhi)));
    }
    p[axis] = start + t * cell;
    const n = gradient(p[0], p[1], p[2]), out = [p[0], p[1], p[2], n[0], n[1], n[2]];
    crossings.set(key, out);
    return out;
  };
  const sharp: boolean[] = [];

  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let a = 0; a < nx - 1; a++) {
        const v: number[] = [];
        for (let c = 0; c < 8; c++) v.push(field[at(a + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!);
        let inside = 0;
        for (const s of v) if (s < 0) inside++;
        if (inside === 0 || inside === 8) continue;
        const hits: (readonly number[])[] = [];
        EDGES.forEach(([p, q], n) => {
          const vp = v[p]!, vq = v[q]!;
          if (vp < 0 !== vq < 0) hits.push(crossing(a + (p & 1), j + ((p >> 1) & 1), k + (p >> 2), (n >> 2) as 0 | 1 | 2, vp, vq));
        });
        let mx = 0, my = 0, mz = 0, sx = 0, sy = 0, sz = 0;
        for (const h of hits) { mx += h[0]!; my += h[1]!; mz += h[2]!; sx += h[3]!; sy += h[4]!; sz += h[5]!; }
        mx /= hits.length; my /= hits.length; mz /= hits.length;
        let spread = 1;
        for (const h of hits) for (const o of hits) spread = Math.min(spread, h[3]! * o[3]! + h[4]! * o[4]! + h[5]! * o[5]!);
        const edge = spread < CREASE, soft = 0.03, m = [soft, 0, 0, soft, 0, soft], rhs = [0, 0, 0];
        for (const [px, py, pz, hx, hy, hz] of hits as (readonly [number, number, number, number, number, number])[]) {
          m[0]! += hx * hx; m[1]! += hx * hy; m[2]! += hx * hz; m[3]! += hy * hy; m[4]! += hy * hz; m[5]! += hz * hz;
          const d = hx * (px - mx) + hy * (py - my) + hz * (pz - mz);
          rhs[0]! += hx * d; rhs[1]! += hy * d; rhs[2]! += hz * d;
        }
        const off = solve(m, rhs) ?? [0, 0, 0], lx = x0 + a * cell, ly = y0 + j * cell, lz = z0 + k * cell, slack = cell * 0.05;
        const into = (value: number, low: number): number => Math.min(low + cell + slack, Math.max(low - slack, value));
        let x = into(mx + off[0], lx), y = into(my + off[1], ly), z = into(mz + off[2], lz);
        let n = gradient(x, y, z);
        if (!edge) {
          for (let it = 0; it < 2; it++) {
            const d = Math.max(-cell * 0.4, Math.min(cell * 0.4, sdf(x, y, z) / n[3]));
            x -= n[0] * d; y -= n[1] * d; z -= n[2] * d;
            n = gradient(x, y, z);
          }
          if (n[0] * sx + n[1] * sy + n[2] * sz < 0) { const l = Math.hypot(sx, sy, sz) || 1; n = [sx / l, sy / l, sz / l, 1]; }
        } else { const l = Math.hypot(sx, sy, sz) || 1; n = [sx / l, sy / l, sz / l, 1]; }
        ids[at(a, j, k)] = mesh.position.length / 3;
        sharp.push(edge);
        mesh.position.push(x, y, z);
        mesh.normal.push(n[0], n[1], n[2]);
        mesh.color.push(r, g, b);
        mesh.misc.push(look.lampGlow ?? 0, look.dayGlow ?? 0, (look.pattern ?? 0) / 255, look.gloss ?? 0);
      }

  const quad = (p: number, q: number, s: number, t: number, flip: boolean): void => {
    if (p < 0 || q < 0 || s < 0 || t < 0) return;
    if (flip) mesh.index.push(p, s, q, p, t, s);
    else mesh.index.push(p, q, s, p, s, t);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let a = 1; a < nx - 1; a++) {
        const f = field[at(a, j, k)]! < 0;
        if (f !== field[at(a + 1, j, k)]! < 0)
          quad(ids[at(a, j - 1, k - 1)]!, ids[at(a, j, k - 1)]!, ids[at(a, j, k)]!, ids[at(a, j - 1, k)]!, !f);
        if (f !== field[at(a, j + 1, k)]! < 0)
          quad(ids[at(a - 1, j, k - 1)]!, ids[at(a - 1, j, k)]!, ids[at(a, j, k)]!, ids[at(a, j, k - 1)]!, !f);
        if (f !== field[at(a, j, k + 1)]! < 0)
          quad(ids[at(a - 1, j - 1, k)]!, ids[at(a, j - 1, k)]!, ids[at(a, j, k)]!, ids[at(a - 1, j, k)]!, !f);
      }
  return crease(mesh, sharp, gradient);
};

/** Along an edge each side is lit as itself: its vertices are given once for every side that meets there. */
const crease = (m: Mesh, sharp: readonly boolean[], gradient: (x: number, y: number, z: number) => readonly number[]): Mesh => {
  const { position: p, normal, color, misc, index } = m, sides = new Map<number, { id: number; n: [number, number, number] }[]>();
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t]!, index[t + 1]!, index[t + 2]!];
    if (!tri.some((i) => sharp[i])) continue;
    const c = [0, 1, 2].map((k) => (p[tri[0]! * 3 + k]! + p[tri[1]! * 3 + k]! + p[tri[2]! * 3 + k]!) / 3) as [number, number, number];
    tri.forEach((i, corner) => {
      if (!sharp[i]) return;
      const at = [0, 1, 2].map((k) => p[i * 3 + k]! + (c[k]! - p[i * 3 + k]!) * 0.6) as [number, number, number], g = gradient(...at);
      const list = sides.get(i) ?? [];
      sides.set(i, list);
      let side = list.find((s) => { const l = Math.hypot(...s.n) || 1; return (s.n[0] * g[0]! + s.n[1] * g[1]! + s.n[2] * g[2]!) / l > CREASE; });
      if (!side) {
        side = { id: list.length ? p.length / 3 : i, n: [0, 0, 0] };
        if (list.length) {
          p.push(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!);
          normal.push(0, 0, 0);
          color.push(color[i * 3]!, color[i * 3 + 1]!, color[i * 3 + 2]!);
          misc.push(misc[i * 4]!, misc[i * 4 + 1]!, misc[i * 4 + 2]!, misc[i * 4 + 3]!);
        }
        list.push(side);
      }
      side.n[0] += g[0]!; side.n[1] += g[1]!; side.n[2] += g[2]!;
      index[t + corner] = side.id;
    });
  }
  for (const list of sides.values()) for (const { id, n } of list) {
    const l = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) normal[id * 3 + k] = n[k]! / l;
  }
  return m;
};

export const merge = (...meshes: Mesh[]): Mesh => {
  const out = emptyMesh();
  for (const m of meshes) {
    const base = out.position.length / 3;
    for (const v of m.position) out.position.push(v);
    for (const v of m.normal) out.normal.push(v);
    for (const v of m.color) out.color.push(v);
    for (const v of m.misc) out.misc.push(v);
    for (const i of m.index) out.index.push(i + base);
  }
  return out;
};

/** Keep only the triangles that pass, and drop the vertices nobody uses any more. */
export const filterTriangles = (m: Mesh, keep: (x: number, y: number, z: number) => boolean): Mesh => {
  const out = emptyMesh();
  const remap = new Map<number, number>();
  const use = (i: number): number => {
    let j = remap.get(i);
    if (j === undefined) {
      j = out.position.length / 3;
      remap.set(i, j);
      for (let c = 0; c < 3; c++) {
        out.position.push(m.position[i * 3 + c]!);
        out.normal.push(m.normal[i * 3 + c]!);
        out.color.push(m.color[i * 3 + c]!);
      }
      for (let c = 0; c < 4; c++) out.misc.push(m.misc[i * 4 + c]!);
    }
    return j;
  };
  for (let t = 0; t < m.index.length; t += 3) {
    const i = [m.index[t]!, m.index[t + 1]!, m.index[t + 2]!];
    const c = [0, 1, 2].map((k) => (m.position[i[0]! * 3 + k]! + m.position[i[1]! * 3 + k]! + m.position[i[2]! * 3 + k]!) / 3);
    if (keep(c[0]!, c[1]!, c[2]!)) out.index.push(use(i[0]!), use(i[1]!), use(i[2]!));
  }
  return out;
};
