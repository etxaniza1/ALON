import { emptyMesh, merge, meshSdf, type Bounds, type Look, type Mesh } from './mesher.ts';
import type { GlbNode } from './glb.ts';
import { ellipsoid, limb, sphere, type Sdf } from './sdf.ts';

/** Helpers for modelling a thing once at the origin and setting it down in several places. */

export const metal = '#c9ced6';

export const make = (cell: number, bounds: Bounds, ...parts: [Sdf, Look][]): Mesh =>
  merge(...parts.map(([s, look]) => meshSdf(s, bounds, cell, look)));

/** A copy of a mesh, turned about Y, scaled and set down. */
export const set = (m: Mesh, x: number, z: number, yaw = 0, y = 0, k = 1): Mesh => {
  const out = emptyMesh(), c = Math.cos(yaw), s = Math.sin(yaw);
  for (let i = 0; i < m.position.length; i += 3) {
    const px = m.position[i]! * k, py = m.position[i + 1]! * k, pz = m.position[i + 2]! * k;
    out.position.push(x + c * px + s * pz, y + py, z - s * px + c * pz);
    const nx = m.normal[i]!, ny = m.normal[i + 1]!, nz = m.normal[i + 2]!;
    out.normal.push(c * nx + s * nz, ny, -s * nx + c * nz);
  }
  out.color = m.color.slice();
  out.misc = m.misc.slice();
  out.index = m.index.slice();
  if (m.uv) out.uv = m.uv.slice();
  return out;
};

/** The same shape in another colour. */
export const paint = (m: Mesh, from: Mesh): Mesh => ({ ...m, color: from.color, misc: from.misc });

/** A flat sheet facing +Z with texture coordinates, slightly bowed if asked. */
export const sheet = (w: number, h: number, bow = 0, n = bow ? 10 : 1): Mesh => {
  const m = emptyMesh();
  m.uv = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / n;
      m.position.push((u - 0.5) * w, (v - 0.5) * h, -bow * ((u * 2 - 1) ** 2 + (v * 2 - 1) ** 2) * 0.5);
      m.normal.push(0, 0, 1);
      m.color.push(1, 1, 1);
      m.misc.push(0, 0, 0, 0);
      m.uv.push(u, v);
      if (i < n && j < n) { const a = j * (n + 1) + i; m.index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); }
    }
  return m;
};

export const lift = (m: Mesh, dy: number, dz = 0): Mesh => ({ ...m, position: m.position.map((v, i) => (i % 3 === 1 ? v + dy : i % 3 === 2 ? v + dz : v)) });

/** Bounds around the origin. */
export const span = (x: number, y0: number, y1: number, z: number): Bounds => [-x, y0, -z, x, y1, z];

export { ellipsoid, limb, sphere };

/** The box round a thing, for walking into: near enough, and hardly any triangles. */
export const boxed = (m: Mesh): Mesh => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], out = emptyMesh();
  m.position.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3]!, v); hi[i % 3] = Math.max(hi[i % 3]!, v); });
  for (let i = 0; i < 8; i++) { out.position.push(i & 1 ? hi[0]! : lo[0]!, i & 2 ? hi[1]! : lo[1]!, i & 4 ? hi[2]! : lo[2]!); out.normal.push(0, 1, 0); out.color.push(1, 1, 1); out.misc.push(0, 0, 0, 0); }
  out.index.push(0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6, 0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5, 2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4);
  return out;
};
/** The grain of wood lies along one of the axes of the place it is in: 16 is x, and 20 is z. A quarter turn exchanges them. */
const quarter = (m: Mesh, yaw: number): Mesh => (Math.abs(Math.sin(yaw)) < 0.71 ? m : { ...m, misc: m.misc.map((v, i) => (i % 4 !== 2 ? v : Math.round(v * 255) === 16 ? 20 / 255 : Math.round(v * 255) === 20 ? 16 / 255 : v)) });
/** Things set down somewhere, and the boxes that stand for them. */
export class Lot {
  readonly seen: Mesh[] = [];
  readonly solid: Mesh[] = [];
  /** `solid` false for what is walked over, or hangs too high to matter; `exact` for what is walked through. */
  add(m: Mesh, x = 0, z = 0, yaw = 0, y = 0, solid: boolean | 'exact' = true): this {
    this.seen.push(set(quarter(m, yaw), x, z, yaw, y));
    if (solid) this.solid.push(set(solid === 'exact' ? m : boxed(m), x, z, yaw, y));
    return this;
  }
  /** What is seen of it in as many pieces as places it stands in, so that only those need drawing that are in view. */
  split(name: (x: number, z: number) => string, error: number): GlbNode[] {
    const by = new Map<string, Mesh[]>();
    for (const m of this.seen) {
      let x = 0, z = 0;
      for (let i = 0; i < m.position.length; i += 3) { x += m.position[i]!; z += m.position[i + 2]!; }
      const n = name((x * 3) / m.position.length, (z * 3) / m.position.length);
      by.set(n, [...(by.get(n) ?? []), m]);
    }
    return [...by].map(([n, all]) => ({ name: n, mesh: merge(...all), error }));
  }
}
