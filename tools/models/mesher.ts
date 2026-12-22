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

/**
 * Naive surface nets, followed by projecting every vertex onto the true surface.
 * The projection is what removes the voxel look and lets a coarse grid read as a smooth cast.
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
  const e = cell * 0.05;

  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let a = 0; a < nx - 1; a++) {
        const v: number[] = [];
        for (let c = 0; c < 8; c++) v.push(field[at(a + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!);
        let inside = 0;
        for (const s of v) if (s < 0) inside++;
        if (inside === 0 || inside === 8) continue;
        let px = 0, py = 0, pz = 0, n = 0;
        for (const [p, q] of EDGES) {
          const vp = v[p]!, vq = v[q]!;
          if (vp < 0 === vq < 0) continue;
          const t = vp / (vp - vq);
          px += (p & 1) + ((q & 1) - (p & 1)) * t;
          py += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t;
          pz += (p >> 2) + ((q >> 2) - (p >> 2)) * t;
          n++;
        }
        let x = x0 + (a + px / n) * cell, y = y0 + (j + py / n) * cell, z = z0 + (k + pz / n) * cell;
        const ox = x, oy = y, oz = z;
        let gx = 0, gy = 0, gz = 0;
        for (let it = 0; it < 4; it++) {
          gx = (sdf(x + e, y, z) - sdf(x - e, y, z)) / (2 * e);
          gy = (sdf(x, y + e, z) - sdf(x, y - e, z)) / (2 * e);
          gz = (sdf(x, y, z + e) - sdf(x, y, z - e)) / (2 * e);
          const gg = gx * gx + gy * gy + gz * gz;
          if (gg < 1e-8 || it === 3) break;
          const d = sdf(x, y, z) / gg;
          x -= gx * d; y -= gy * d; z -= gz * d;
          const m = Math.hypot(x - ox, y - oy, z - oz);
          if (m > cell * 0.6) {
            const s = (cell * 0.6) / m;
            x = ox + (x - ox) * s; y = oy + (y - oy) * s; z = oz + (z - oz) * s;
          }
        }
        const gl = Math.hypot(gx, gy, gz) || 1;
        ids[at(a, j, k)] = mesh.position.length / 3;
        mesh.position.push(x, y, z);
        mesh.normal.push(gx / gl, gy / gl, gz / gl);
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
  return mesh;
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
