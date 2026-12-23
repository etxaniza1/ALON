import { BENDS, JOINS, PANTRY_SHIFT, ROOMS, WAYS, alongPath, type DenId } from '../../src/world/burrows/layout.ts';
import { chairShape, leaf } from './burrow.ts';
import type { GlbNode } from './glb.ts';
import { ellipsoid, limb, lift, make, metal, set, sheet, span, sphere } from './kit.ts';
import { filterTriangles, merge, meshSdf, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import { blend, both, box, cut, cylinder, cylinderZ, displace, lathe, swept, torusY, torusZ, union, vault, type Sdf } from './sdf.ts';

/** The Burrows: rooms dug one into another, and everything that somebody has put in them. */

// ---------------------------------------------------------------- what is dug

interface Dug { sdf: Sdf; box: [number, number, number, number]; h: number }
const DUG: Dug[] = [];
for (const r of Object.values(ROOMS)) DUG.push({ sdf: (x, y, z) => vault(Math.hypot(x - r.x, z - r.z), y, r.r, r.h, 2.7), box: [r.x - r.r, r.z - r.r, r.x + r.r, r.z + r.r], h: r.h });
const way = (path: readonly (readonly [number, number])[], w: number, h: number): void => {
  const xs = path.map((p) => p[0]), zs = path.map((p) => p[1]);
  const legs = path.slice(1).map((p, i) => [path[i]!, p] as const);
  // Corners are worn round: two legs near each other are one wider space.
  const along = (x: number, z: number): number => legs.map((l) => alongPath(l, x, z)).reduce((a, b) => Math.max(0, Math.min(a, b) - Math.max(0, 0.7 - Math.abs(a - b)) ** 2 / 2.8));
  DUG.push({ sdf: (x, y, z) => vault(along(x, z), y, w, h, 2.8), box: [Math.min(...xs) - w, Math.min(...zs) - w, Math.max(...xs) + w, Math.max(...zs) + w], h });
};
for (const w of [...Object.values(WAYS), ...Object.values(JOINS)]) way(w.path, w.w, w.h);
for (const b of Object.values(BENDS)) way(b.points, b.w, b.h);
way(BENDS.pantry.points.map(([x, z]) => [x + PANTRY_SHIFT[0], z + PANTRY_SHIFT[1]] as const), BENDS.pantry.w, BENDS.pantry.h);
/** The cupboard as it usually is: a niche in front of the bend. */
DUG.push({ sdf: box(16.2, 1, -1.5, 0.55, 1.08, 0.8, 0.06), box: [15.6, -2.4, 16.8, -0.6], h: 2.2 });

/** Room in the walls for each door to stand open. */
const OPENINGS: Dug[] = [
  { sdf: swept([10.75, 0, 14.36], [0, -1], 1.5, 0.86, 2.1), box: [8.8, 12.4, 11.1, 14.7], h: 2.2 },
  { sdf: swept([-22.42, 0, 2.05], [0, -1], 1.45, 0.6, 1.2), box: [-22.7, 0.6, -21, 2.4], h: 1.3 },
  ...[[0, 0], PANTRY_SHIFT].map(([dx, dz]) => ({ sdf: swept([15.98 + dx!, 0, -2.18 + dz!], [0, 1], 1.55, 0.68, 1.98), box: [15.7 + dx!, -2.5 + dz!, 17.6 + dx!, -0.6 + dz!] as Dug['box'], h: 2.1 })),
];

const inBend = (x: number, z: number): 'tunnel' | 'crawl' | null => (x > 3.6 && z > 7.3 && z < 20 ? 'tunnel' : x < -18.4 && z > -4 ? 'crawl' : null);

const CELL = 0.1, CHUNK = 80;
const shells = (): { name: string; mesh: Mesh }[] => {
  const out: { name: string; mesh: Mesh }[] = [], x0 = Math.min(...DUG.map((d) => d.box[0])), z0 = Math.min(...DUG.map((d) => d.box[1])), x1 = Math.max(...DUG.map((d) => d.box[2])), z1 = Math.max(...DUG.map((d) => d.box[3]));
  const bends: Record<'tunnel' | 'crawl', Mesh[]> = { tunnel: [], crawl: [] };
  for (let i = Math.floor(x0 / CELL / CHUNK); i * CHUNK * CELL < x1; i++)
    for (let k = Math.floor(z0 / CELL / CHUNK); k * CHUNK * CELL < z1; k++) {
      const lx = i * CHUNK * CELL, lz = k * CHUNK * CELL, hx = lx + CHUNK * CELL, hz = lz + CHUNK * CELL;
      const near = DUG.filter((d) => d.box[0] < hx + 0.8 && d.box[2] > lx - 0.8 && d.box[1] < hz + 0.8 && d.box[3] > lz - 0.8);
      if (!near.length) continue;
      const doors = OPENINGS.filter((d) => d.box[0] < hx + 0.8 && d.box[2] > lx - 0.8 && d.box[1] < hz + 0.8 && d.box[3] > lz - 0.8).map((d) => d.sdf), open = union(blend(0.3, ...near.map((d) => d.sdf)), ...doors), top = Math.max(...near.map((d) => d.h)) + 0.4;
      const solid: Sdf = (x, y, z) => -Math.max(open(x, y, z), -y, x - 11.06 + (z > 10 && z < 20 ? 0 : -1e3), -22.5 - x - (z > -4 && z < 6 ? 0 : 1e3));
      const m = meshSdf(solid, [lx - CELL, -0.3, lz - CELL, hx - 1e-6, top, hz - 1e-6], CELL, { color: '#ffffff', pattern: 1 });
      if (!m.index.length) continue;
      const rest = filterTriangles(m, (x, _y, z) => inBend(x, z) === null);
      if (rest.index.length) out.push({ name: `shell_${out.length}`, mesh: rest });
      for (const b of ['tunnel', 'crawl'] as const) {
        const part = filterTriangles(m, (x, _y, z) => inBend(x, z) === b && !(b === 'tunnel' && x > 11.0) && !(b === 'crawl' && x < -22.46));
        if (part.index.length) bends[b].push(part);
      }
    }
  return [...out, { name: 'bend_tunnel', mesh: merge(...bends.tunnel) }, { name: 'bend_crawl', mesh: merge(...bends.crawl) }];
};

// ---------------------------------------------------------------- furniture, each at the origin facing +Z

const lampGlow = '#ffe2b0';
const dome = make(0.03, span(0.28, -0.14, 0.12, 0.28), [ellipsoid(0, 0, 0, 0.23, 0.1, 0.23), { color: lampGlow, lampGlow: 1 }], [torusY(0, 0.03, 0, 0.23, 0.035), { color: C.white }]);
const standing = merge(
  make(0.024, span(0.26, -0.06, 1.45, 0.26), [blend(0.04, cylinder(0, 0.03, 0, 0.19, 0.03, 0.025), limb(0, 0, 0, 0, 1.35, 0, 0.024)), { color: C.white }]),
  make(0.03, span(0.28, 1.25, 1.7, 0.28), [ellipsoid(0, 1.46, 0, 0.23, 0.18, 0.23), { color: lampGlow, lampGlow: 1 }]));
const arch = (w: number, h: number, color: string): Mesh => {
  const band: Sdf = (x, y, z) => {
    const r = 0.06, a = Math.max(-vault(x, y, w - 0.07, h - 0.06, 2.8), vault(x, y, w + 0.17, h + 0.17, 2.8)) + r, d = Math.abs(z) - 0.11 + r, l = -0.05 - y + r;
    return Math.hypot(Math.max(a, 0), Math.max(d, 0), Math.max(l, 0)) + Math.min(Math.max(a, d, l), 0) - r;
  };
  return make(0.035, span(w + 0.25, -0.1, h + 0.25, 0.16), [band, { color, gloss: 0.3 }], [box(0, 0, 0, w + 0.05, 0.022, 0.1, 0.02), { color: C.wood }]);
};
const window_ = merge(
  make(0.032, span(0.75, -0.75, 0.75, 0.3), [union(torusZ(0, 0, 0.04, 0.6, 0.085), cut(cylinderZ(0, 0, -0.1, 0.64, 0.14, 0.03), cylinderZ(0, 0, 0.05, 0.56, 0.2, 0.01))), { color: C.white, gloss: 0.3 }],
    [cylinderZ(0, 0, -0.04, 0.57, 0.03, 0.01), { color: '#ffffff', dayGlow: 0.9, pattern: 3 }]),
  make(0.02, span(0.62, -0.62, 0.62, 0.08), [union(limb(0, -0.56, 0.03, 0, 0.56, 0.03, 0.024), limb(-0.56, 0, 0.03, 0.56, 0, 0.03, 0.024)), { color: C.white }]));
const rug = (r: number, color: string): Mesh => make(0.028, span(r + 0.1, -0.06, 0.08, r + 0.1), [cylinder(0, 0.0, 0, r, 0.035, 0.02), { color, pattern: 2 }]);

/** A television with its feet on the ground. `k` scales it. The picture is a separate sheet. */
const setBody = (color: string): Mesh => {
  const face: Sdf = (x, y) => ((Math.abs(x) / 0.38) ** 4 + (Math.abs(y - 0.5) / 0.29) ** 4) ** 0.25 * 0.3 - 0.3;
  const shape = blend(0.1, ellipsoid(0, 0.5, -0.14, 0.54, 0.45, 0.33), box(0, 0.5, 0.1, 0.52, 0.42, 0.14, 0.13));
  return merge(
    make(0.032, span(0.6, 0, 1, 0.52), [cut(shape, both(face, (_x, _y, z) => 0.17 - z), 0.03), { color, gloss: 0.6 }], [both(face, box(0, 0.5, 0.13, 0.5, 0.4, 0.035, 0.02)), { color: C.ink, gloss: 0.8 }]),
    make(0.018, [-0.35, 0, -0.3, 0.35, 0.2, 0.35], [union(sphere(-0.16, 0.13, 0.235, 0.035), sphere(0, 0.13, 0.24, 0.035), sphere(0.16, 0.13, 0.235, 0.035)), { color: C.butter, gloss: 0.6 }]),
    make(0.02, [-0.4, 0.8, -0.2, 0.4, 1.45, 0], [union(limb(0, 0.92, -0.1, -0.28, 1.36, -0.1, 0.016), limb(0, 0.92, -0.1, 0.28, 1.36, -0.1, 0.016), sphere(-0.28, 1.36, -0.1, 0.04), sphere(0.28, 1.36, -0.1, 0.04)), { color: C.white }]));
};
const picture = lift(sheet(0.76, 0.58, 0.035), 0.5, 0.205);
const plinth = (color: string, h: number, w = 0.62): Mesh => make(0.035, span(w + 0.1, -0.05, h + 0.05, 0.42), [box(0, h / 2, 0, w, h / 2, 0.34, 0.09), { color }]);

const armchair = (color: string, trim: string): Mesh => merge(
  make(0.035, span(0.62, -0.05, 1.15, 0.6), [cut(blend(0.12, box(0, 0.26, 0, 0.46, 0.25, 0.42, 0.14), ellipsoid(0, 0.62, -0.28, 0.44, 0.46, 0.2), ellipsoid(-0.42, 0.44, 0.02, 0.15, 0.24, 0.4), ellipsoid(0.42, 0.44, 0.02, 0.15, 0.24, 0.4)), (_x, y) => y - 0.005), { color }],
    [ellipsoid(0, 0.5, 0.06, 0.31, 0.1, 0.33), { color: trim }]));
const pouffe = (color: string): Mesh => make(0.03, span(0.36, -0.03, 0.45, 0.36), [cut(ellipsoid(0, 0.2, 0, 0.32, 0.2, 0.32), (_x, y) => y - 0.0), { color, pattern: 5 }]);
const chair = (color: string): Mesh => make(0.021, span(0.28, 0, 1.02, 0.28), [chairShape, { color }]);
const tallChair = (color: string): Mesh => {
  // Someone needed to sit much higher than the rest.
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => limb(a! * 0.16, 1.32, b! * 0.15, a! * 0.27, 0.02, b! * 0.3, 0.026));
  return make(0.024, span(0.4, 0, 2.05, 0.42), [blend(0.04, box(0, 1.34, 0, 0.21, 0.035, 0.2, 0.03), ...legs, limb(-0.2, 0.55, 0.23, 0.2, 0.55, 0.23, 0.022),
    both(cut(cylinderZ(0, 1.66, -0.2, 0.24, 0.025, 0.02), cylinderZ(0, 1.66, -0.2, 0.13, 0.2, 0)), (_x, y) => 1.35 - y), limb(-0.15, 1.34, -0.18, -0.17, 1.58, -0.2, 0.022), limb(0.15, 1.34, -0.18, 0.17, 1.58, -0.2, 0.022)), { color }]);
};
const roundTable = (r: number, h: number, color: string): Mesh => make(0.024, span(r + 0.08, -0.05, h + 0.05, r + 0.08),
  [blend(0.08, cylinder(0, h - 0.03, 0, r, 0.032, 0.03), lathe(0, 0, -0.06, h - 0.04, (t) => r * 0.48 - r * 0.36 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5))), { color, gloss: 0.4 }]);
const plate = make(0.012, span(0.15, -0.01, 0.05, 0.15), [lathe(0, 0, 0.002, 0.022, (t) => 0.07 + 0.05 * t, 0.004), { color: C.white, gloss: 0.8 }]);
const cup = (color: string): Mesh => make(0.009, [-0.06, 0, -0.06, 0.08, 0.1, 0.06], [blend(0.01, cut(lathe(0, 0, 0, 0.085, () => 0.038), cylinder(0, 0.07, 0, 0.031, 0.06, 0.003)), torusZ(0.05, 0.045, 0, 0.022, 0.008)), { color, gloss: 0.7 }]);

const bed = (color: string, long = 1, look = 4): Mesh => {
  const L = 0.86 * long;
  return merge(make(0.045, span(0.62, -0.05, 1, L + 0.15), [blend(0.05, box(0, 0.2, 0, 0.5, 0.16, L, 0.1), box(0, 0.44, -L, 0.5, 0.42, 0.06, 0.05), box(0, 0.3, L, 0.5, 0.28, 0.06, 0.05)), { color: C.white }],
    [displace(box(0, 0.41, 0.18, 0.52, 0.1, L - 0.2, 0.09), (x, _y, z) => -0.012 * Math.sin(x * 17 + z * 6)), { color, pattern: look }], [ellipsoid(0, 0.46, -L + 0.27, 0.33, 0.11, 0.18), { color: C.white }]));
};
const bedLamp = make(0.024, span(0.2, -0.03, 0.72, 0.2), [blend(0.04, cylinder(0, 0.4, 0, 0.17, 0.03, 0.025), lathe(0, 0, -0.05, 0.38, (t) => 0.14 - 0.07 * Math.sin(t * Math.PI))), { color: C.white }],
  [ellipsoid(0, 0.55, 0, 0.12, 0.12, 0.12), { color: lampGlow, lampGlow: 0.9 }]);

const block = (color: string, s = 0.09): Mesh => make(0.022, span(s + 0.03, -0.02, s * 2 + 0.03, s + 0.03), [box(0, s, 0, s, s, s, 0.02), { color, gloss: 0.3 }]);
const ball = (color: string, r: number): Mesh => make(r / 6, span(r * 1.1, 0, r * 2.1, r * 1.1), [sphere(0, r, 0, r), { color, pattern: 5, gloss: 0.4 }]);
const rings = merge(...[C.lilac, C.tomato, C.butter, C.sky].map((color, i) => make(0.018, span(0.2, 0, 0.42, 0.2), [torusY(0, 0.05 + i * 0.085, 0, 0.13 - i * 0.025, 0.044), { color, gloss: 0.4 }])));
const CLAY = '#c9b6a0';
/**
 * Small people of raw clay, sitting, as somebody would make them who had never seen one: no face, only
 * where the thumbs were. `lacks` leaves something out.
 */
const person = (lacks: 'nothing' | 'arm' | 'head' = 'nothing'): Mesh => {
  const parts: Sdf[] = [ellipsoid(0, 0.105, 0, 0.066, 0.1, 0.055), limb(-0.03, 0.045, 0.01, -0.052, 0.03, 0.105, 0.025), limb(0.03, 0.045, 0.01, 0.047, 0.028, 0.115, 0.024),
    ellipsoid(-0.054, 0.045, 0.118, 0.021, 0.03, 0.017), ellipsoid(0.049, 0.043, 0.128, 0.021, 0.03, 0.017), limb(-0.052, 0.168, 0, -0.07, 0.085, 0.052, 0.0165)];
  if (lacks !== 'arm') parts.push(limb(0.052, 0.168, 0, 0.074, 0.08, 0.045, 0.0165));
  if (lacks !== 'head') parts.push(limb(0, 0.18, 0, 0, 0.225, 0.004, 0.022), ellipsoid(0, 0.262, 0.006, 0.047, 0.058, 0.05));
  const eyes = union(ellipsoid(-0.018, 0.27, 0.06, 0.012, 0.016, 0.017), ellipsoid(0.02, 0.267, 0.06, 0.013, 0.015, 0.017));
  const body = cut(blend(0.022, ...parts), union(eyes, sphere(0.02, 0.14, 0.066, 0.017), sphere(-0.03, 0.11, 0.066, 0.015)), 0.008);
  // Pressed together by hand.
  return make(0.0085, span(0.13, 0, 0.35, 0.16), [displace(body, (x, y, z) => 0.0016 * Math.sin(x * 71 + y * 53) * Math.sin(z * 67 - y * 41)), { color: CLAY }]);
};
export const doll = person();
const dolls = [doll, person('arm'), doll, person('head')];

const shelf = (w: number, rows: number, color: string): Mesh => {
  const H = rows * 0.46 + 0.1, holes: Sdf[] = [];
  for (let i = 0; i < rows; i++) holes.push(box(0, 0.3 + i * 0.46, 0.12, w - 0.07, 0.19, 0.26, 0.05));
  return make(0.035, span(w + 0.05, -0.03, H + 0.08, 0.3), [cut(box(0, H / 2, 0, w, H / 2, 0.22, 0.08), union(...holes), 0.02), { color }]);
};
const books = (n: number, seed: number): Mesh => {
  const cs = [C.tomato, C.sky, C.butter, C.mint, C.lilac, C.pink, C.coral];
  return merge(...Array.from({ length: n }, (_, i) => {
    const hh = 0.12 + 0.04 * Math.abs(Math.sin(i * 7.1 + seed));
    return set(make(0.02, span(0.04, -0.01, 0.35, 0.12), [box(0, hh, 0, 0.022, hh, 0.09, 0.01), { color: cs[(i * 3 + seed) % cs.length]! }]), (i - n / 2) * 0.052, 0);
  }));
};
const flower = (color: string, h: number): Mesh => {
  const p: Sdf[] = [];
  for (let i = 0; i < 6; i++) p.push(ellipsoid(Math.cos(i * 1.047) * 0.055, h, Math.sin(i * 1.047) * 0.055, 0.042, 0.018, 0.042));
  return make(0.014, span(0.14, -0.02, h + 0.06, 0.14), [blend(0.02, ...p), { color, gloss: 0.4 }], [sphere(0, h + 0.012, 0, 0.032), { color: C.butter, gloss: 0.4 }],
    [union(limb(0, 0, 0, 0, h, 0, 0.012), ellipsoid(0.05, h * 0.45, 0, 0.055, 0.014, 0.024)), { color: C.leaf, gloss: 0.5 }]);
};
const plasticTree = merge(
  make(0.05, span(0.9, -0.05, 3.1, 0.6), [blend(0.2, lathe(0, 0, -0.1, 2.6, (t) => 0.2 - 0.07 * t + 0.16 * (1 - t) ** 6), limb(0, 1.7, 0, 0.75, 2.5, 0.1, 0.07)), { color: C.wood, pattern: 8 }]),
  make(0.085, span(1.7, 1.9, 4.6, 1.5), [blend(0.12, sphere(0, 3.35, 0, 1.02), sphere(0.85, 2.85, 0.1, 0.62), sphere(-0.78, 3.0, -0.1, 0.66), sphere(0.1, 2.9, 0.72, 0.55)), { color: C.leaf, pattern: 9 }]));
const fence = (n: number): Mesh => merge(...Array.from({ length: n }, (_, i) => set(make(0.022, span(0.07, -0.03, 0.62, 0.04), [blend(0.01, box(0, 0.26, 0, 0.045, 0.27, 0.014, 0.012), cylinderZ(0, 0.53, 0, 0.045, 0.014, 0.01)), { color: C.white }]), (i - (n - 1) / 2) * 0.16, 0)),
  make(0.02, span(n * 0.08 + 0.05, 0.1, 0.45, 0.06), [union(box(0, 0.2, -0.02, n * 0.08, 0.025, 0.014, 0.01), box(0, 0.4, -0.02, n * 0.08, 0.025, 0.014, 0.01)), { color: C.white }]));
const bench = (w: number, color: string): Mesh => make(0.03, span(w + 0.05, -0.03, 0.95, 0.35), [blend(0.05, box(0, 0.44, 0, w, 0.04, 0.2, 0.035), box(0, 0.76, -0.2, w, 0.14, 0.03, 0.03),
  ...[-1, 1].flatMap((s) => [limb(s * (w - 0.15), 0.42, 0.12, s * (w - 0.12), 0, 0.16, 0.03), limb(s * (w - 0.15), 0.42, -0.14, s * (w - 0.12), 0, -0.2, 0.03), limb(s * (w - 0.15), 0.42, -0.18, s * (w - 0.15), 0.8, -0.22, 0.026)])), { color, gloss: 0.3 }]);

const frame = (w: number, h: number, color: string): Mesh => make(0.022, span(w / 2 + 0.1, -h / 2 - 0.1, h / 2 + 0.1, 0.07),
  [cut(box(0, 0, 0, w / 2 + 0.06, h / 2 + 0.06, 0.035, 0.025), box(0, 0, 0.05, w / 2, h / 2, 0.04, 0.005)), { color, gloss: 0.4 }]);

const tvCamera = merge(
  make(0.028, span(0.55, -0.02, 1.2, 0.55), [blend(0.05, ...[0, 2.094, 4.189].map((a) => limb(0, 1.0, 0, Math.sin(a) * 0.45, 0.03, Math.cos(a) * 0.45, 0.026)), limb(0, 0.4, 0, 0, 1.15, 0, 0.05)), { color: '#8f98a3', gloss: 0.5 }]),
  make(0.026, [-0.3, 1.1, -0.45, 0.3, 1.85, 0.55], [blend(0.04, box(0, 1.4, 0, 0.17, 0.19, 0.3, 0.06), cylinderZ(0, 1.38, 0.38, 0.105, 0.12, 0.02), box(0, 1.65, -0.08, 0.06, 0.06, 0.16, 0.03)), { color: C.mint, gloss: 0.4 }],
    [cylinderZ(0, 1.38, 0.5, 0.085, 0.012, 0.005), { color: C.ink, gloss: 1 }], [sphere(0.1, 1.62, 0.24, 0.026), { color: '#ff5038', lampGlow: 0.35 }]));
const spot = make(0.026, span(0.22, -0.3, 0.3, 0.32), [cut(blend(0.03, cylinderZ(0, 0, 0, 0.14, 0.17, 0.03), torusZ(0, 0, 0, 0.17, 0.02)), cylinderZ(0, 0, 0.14, 0.115, 0.1, 0.01)), { color: C.ink }], [cylinderZ(0, 0, 0.06, 0.112, 0.02, 0.01), { color: '#fff0d0', lampGlow: 0.02, dayGlow: 0 }]);
/** Hills, sawn out of board. Somebody painted them from memory. */
const flat = (w: number, h: number, phase: number, color: string): Mesh => {
  const s: Sdf = (x, y, z) => Math.max(y - h * (0.72 + 0.2 * Math.sin(x * 1.3 + phase) + 0.08 * Math.sin(x * 3.1 + phase * 2)), Math.abs(x) - w, Math.abs(z) - 0.03, -y);
  return make(0.05, span(w + 0.1, -0.02, h * 1.1, 0.08), [s, { color, pattern: 6 }]);
};
const cutoutHouse = make(0.03, span(1, -0.02, 1.7, 0.07), [cut((x, y, z) => Math.max(vault(x, y, 0.85, 1.55, 2.2), Math.abs(z) - 0.03, -y), union(cylinderZ(-0.42, 0.85, 0, 0.17, 0.2, 0), cylinderZ(0.42, 0.85, 0, 0.17, 0.2, 0))), { color: C.cream }],
  [(x, y, z) => Math.max(vault(x, y, 0.24, 0.8, 2.6), Math.abs(z - 0.03) - 0.02, -y), { color: C.tomato }]);
const ladder = make(0.024, span(0.4, -0.02, 2.3, 0.2), [union(limb(-0.25, 0, 0, -0.2, 2.2, 0, 0.026), limb(0.25, 0, 0, 0.2, 2.2, 0, 0.026), ...[0.3, 0.65, 1, 1.35, 1.7, 2.02].map((y) => limb(-0.24, y, 0, 0.24, y, 0, 0.018))), { color: C.wood }]);
const tin = (color: string): Mesh => make(0.02, span(0.17, -0.01, 0.3, 0.17), [cut(cylinder(0, 0.13, 0, 0.13, 0.13, 0.01), cylinder(0, 0.24, 0, 0.115, 0.08, 0.005)), { color: metal, gloss: 0.6 }], [cylinder(0, 0.165, 0, 0.116, 0.012, 0.004), { color, gloss: 0.7 }]);

/** Curved sofa around a centre: an arc of `spread` radians, facing inwards, its middle at -Z. */
const curvedSofa = (radius: number, spread: number, color: string, trim: string): Mesh => {
  const arc = (rad: number, y: number, hr: number, hy: number, round: number, half: number): Sdf => (x, py, z) => {
    const a = Math.atan2(x, -z), r = Math.hypot(x, z), qx = Math.abs(r - rad) - hr + round, qy = Math.abs(py - y) - hy + round, qz = (Math.abs(a) - half) * rad + round;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
  const cushions: Sdf[] = [], n = Math.round((spread * radius) / 0.5);
  for (let i = 0; i < n; i++) { const a = -spread + ((i + 0.5) / n) * spread * 2; cushions.push(ellipsoid(Math.sin(a) * (radius - 0.12), 0.45, -Math.cos(a) * (radius - 0.12), 0.46, 0.13, 0.46)); }
  const X = Math.sin(Math.min(spread, 1.57)) * (radius + 0.6);
  return make(0.05, [-X, -0.05, -radius - 0.7, X, 1.2, -Math.cos(spread) * radius + 0.6], [blend(0.08, arc(radius, 0.22, 0.46, 0.2, 0.12, spread), arc(radius + 0.36, 0.55, 0.17, 0.38, 0.16, spread)), { color }], [union(...cushions), { color: trim }]);
};

const pantryDoor = (): Mesh => merge(
  make(0.022, [-0.75, -0.02, -0.12, 0.75, 2.1, 0.14], [leaf(0.68, 1.98, 0.035), { color: C.mint, pattern: 8, gloss: 0.4 }], [union(sphere(0.45, 0.98, 0.085, 0.05), limb(0.45, 0.98, -0.08, 0.45, 0.98, 0.08, 0.018), sphere(0.45, 0.98, -0.085, 0.05)), { color: C.butter, gloss: 0.9 }]));
/** Shelves with jars, and the board behind them. */
const pantryBack = merge(
  make(0.03, span(0.82, -0.02, 2.12, 0.3), [union(box(0, 1.05, -0.16, 0.8, 1.06, 0.035, 0.02), ...[0.5, 0.95, 1.4].map((y) => box(0, y, 0, 0.78, 0.02, 0.17, 0.015))), { color: C.cream }]),
  ...[[-0.5, 0.52, C.tomato], [-0.2, 0.52, C.butter], [0.3, 0.52, C.mint], [-0.4, 0.97, C.pink], [0.1, 0.97, C.sky], [0.45, 0.97, C.butter], [-0.1, 1.42, C.coral], [0.35, 1.42, C.lilac]].map(([x, y, color]) =>
    set(make(0.016, span(0.1, -0.01, 0.24, 0.1), [cylinder(0, 0.085, 0, 0.072, 0.085, 0.02), { color: color as string, gloss: 0.8 }], [cylinder(0, 0.185, 0, 0.066, 0.02, 0.01), { color: C.white }]), x as number, 0.02, 0, y as number)));

// ---------------------------------------------------------------- setting it all down

/** A point on a circle around a room, and the turn that faces its middle. Degrees from +X towards +Z. */
const around = (id: DenId, radius: number, degrees: number): [number, number, number] => {
  const r = ROOMS[id], t = (degrees * Math.PI) / 180, x = r.x + Math.cos(t) * radius, z = r.z + Math.sin(t) * radius;
  return [x, z, Math.atan2(r.x - x, r.z - z)];
};
const rooms: Record<string, Mesh[]> = {};
const put = (id: string, m: Mesh): void => { (rooms[id] ??= []).push(m); };
const extras: GlbNode[] = [];
const anchors: Record<string, [number, number, number, number]> = {};
const anchor = (name: string, x: number, y: number, z: number, yaw = 0): void => { anchors[name] = [x, y, z, yaw].map((v) => Math.round(v * 1000) / 1000) as [number, number, number, number]; };
export interface DenLight { p: [number, number, number]; power: number; r: number; channel: number }
export const DEN_LIGHTS: DenLight[] = [];
const light = (x: number, y: number, z: number, power: number, r = 0.18, channel = 0): void => { DEN_LIGHTS.push({ p: [x, y, z], power, r, channel }); };

/** Something that may not be where it was. It stands on its own point, so that it can be put elsewhere. */
const loose = (name: string, m: Mesh, x: number, z: number, yaw: number): void => { extras.push({ name, mesh: set(m, x, z, yaw), pivot: [x, 0, z], error: 0.003 }); };
const ceiling = (id: DenId, dx: number, dz: number, power: number, k = 1): void => {
  const r = ROOMS[id], d = Math.hypot(dx, dz), y = r.h * (1 - (d / r.r) ** 2.7) ** (1 / 2.7) - 0.02;
  put(id, set(dome, r.x + dx, r.z + dz, 0, y, k));
  light(r.x + dx, y - 0.3 * k, r.z + dz, power, 0.17 * k);
};
const lampAt = (id: string, x: number, z: number, power: number): void => { put(id, set(standing, x, z)); light(x, 1.52, z, power, 0.24); };
const windowAt = (id: DenId, degrees: number, y = 1.5): void => {
  const r = ROOMS[id], reach = r.r * (1 - (y / r.h) ** 2.7) ** (1 / 2.7) - 0.05, [x, z, a] = around(id, reach, degrees);
  put(id, set(window_, x, z, a, y));
  light(x + Math.sin(a) * 0.4, y, z + Math.cos(a) * 0.4, 1.3, 0.35, 2);
};
const television = (name: string, room: string, x: number, z: number, yaw: number, y: number, k: number, color: string, power: number): void => {
  put(room, set(setBody(color), x, z, yaw, y, k));
  extras.push({ name: `screen_${name}`, mesh: set(picture, x, z, yaw, y, k) });
  const f = 0.5 * k;
  anchor(`screen_${name}`, x + Math.sin(yaw) * 0.2 * k, y + f, z + Math.cos(yaw) * 0.2 * k, yaw);
  light(x + Math.sin(yaw) * 0.55 * k, y + f, z + Math.cos(yaw) * 0.55 * k, power, 0.25 * k, 1);
};
const arches = (): void => {
  // One across every mouth, standing where the way meets the room.
  const colours = [C.coral, C.mint, C.butter, C.sky, C.lilac, C.pink];
  let n = 0;
  for (const w of [...Object.values(WAYS), JOINS.entry, JOINS.tall]) {
    const ends: [readonly [number, number], readonly [number, number]][] = [[w.path[0]!, w.path[1]!], [w.path.at(-1)!, w.path.at(-2)!]];
    for (const [end, inner] of ends) {
      const room = (Object.keys(ROOMS) as DenId[]).find((id) => Math.hypot(end[0] - ROOMS[id].x, end[1] - ROOMS[id].z) < ROOMS[id].r);
      if (!room) continue;
      const r = ROOMS[room], dx = inner[0] - end[0], dz = inner[1] - end[1], l = Math.hypot(dx, dz);
      let t = 0;
      while (Math.hypot(end[0] + (dx / l) * t - r.x, end[1] + (dz / l) * t - r.z) < r.r + 0.06) t += 0.02;
      put('ways', set(arch(w.w, w.h, colours[n++ % colours.length]!), end[0] + (dx / l) * t, end[1] + (dz / l) * t, Math.atan2(dx, dz)));
    }
  }
};

const parlour = (): void => {
  const R = ROOMS.parlour;
  put('parlour', set(curvedSofa(3.9, 0.5, C.tomato, C.coral), 0, 0, (-135 * Math.PI) / 180 + Math.PI));
  put('parlour', set(rug(2.3, C.butter), 0, 0.2));
  put('parlour', set(roundTable(0.62, 0.42, C.white), -0.7, -0.6));
  put('parlour', set(cup(C.sky), -0.9, -0.55, 0.4, 0.42)); put('parlour', set(cup(C.tomato), -0.45, -0.75, 2, 0.42)); put('parlour', set(plate, -0.65, -0.35, 0, 0.42));
  const [tx, tz, ta] = around('parlour', 4.3, 225);
  put('parlour', set(plinth(C.white, 0.42, 0.75), tx, tz, ta));
  television('parlour', 'parlour', tx, tz, ta, 0.42, 1.25, C.sky, 2);
  put('parlour', set(armchair(C.mint, C.white), 2.7, -2.4, -0.85));
  anchor('seat_armchair', 2.72, 0.56, -2.42, -0.85);
  const [bx, bz, ba] = around('parlour', 4.72, 148);
  put('parlour', set(shelf(0.75, 3, C.lilac), bx, bz, ba));
  for (let i = 0; i < 3; i++) put('parlour', set(books(8 + i * 2, i * 5 + 1), bx + Math.sin(ba) * 0.05 - Math.cos(ba) * (0.1 - i * 0.1), bz + Math.cos(ba) * 0.05 + Math.sin(ba) * (0.1 - i * 0.1), ba, 0.12 + i * 0.46));
  const [lx, lz] = around('parlour', 4.5, 120);
  lampAt('parlour', lx, lz, 2.4);
  ceiling('parlour', 0, 0, 7, 1.7);
  loose('pouffe_a', pouffe(C.sky), 1.6, 1.3, 0); loose('pouffe_b', pouffe(C.pink), 0.3, 1.9, 0); put('parlour', set(ball(C.tomato, 0.17), -2.9, 2.6));
  put('parlour', set(block(C.butter), 2.0, -0.5, 0.4)); put('parlour', set(block(C.sky), 2.2, -0.35, 1)); put('parlour', set(block(C.tomato), 2.1, -0.43, 0.7, 0.18));
  windowAt('parlour', 60, 1.6); windowAt('parlour', 25, 1.6); windowAt('parlour', 205, 1.6);
  anchor('seat_parlour', R.x + Math.cos((45 * Math.PI) / 180) * 3.75, 0.52, R.z + Math.sin((45 * Math.PI) / 180) * 3.75, (-135 * Math.PI) / 180);
};

const kitchen = (): void => {
  const K = ROOMS.kitchen, arcPart = (r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, round: number): Sdf => (x, y, z) => {
    const rad = Math.hypot(x, z), a = (Math.atan2(z, x) * 180) / Math.PI, qx = Math.abs(rad - (r0 + r1) / 2) - (r1 - r0) / 2 + round, qy = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + round, qz = (Math.abs(a - (a0 + a1) / 2) - (a1 - a0) / 2) * (Math.PI / 180) * rad + round;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
  const sink: [number, number] = [Math.cos(1.0) * 3.25, Math.sin(1.0) * 3.25];
  put('kitchen', set(make(0.032, [-1.2, -0.05, 1, 3.9, 1, 3.9], [arcPart(2.95, 3.72, 0, 0.86, 22, 100, 0.07), { color: C.mint }], [cut(arcPart(2.88, 3.72, 0.86, 0.93, 21, 101, 0.03), ellipsoid(sink[0], 0.95, sink[1], 0.3, 0.13, 0.3)), { color: C.white, gloss: 0.6 }]), K.x, K.z));
  // The taps come out of the ceiling. The sink is where they would reach if anybody were tall enough.
  for (const [dx, dz, l] of [[0, 0, 1.15], [0.28, -0.15, 0.7], [-0.25, 0.1, 0.85]] as const)
    put('kitchen', set(make(0.02, span(0.2, -1.3, 0.3, 0.2), [blend(0.03, limb(0, 0.25, 0, 0, -l, 0, 0.03), limb(0, -l, 0, 0, -l - 0.1, 0.09, 0.028), torusY(0, -l + 0.2, 0, 0.07, 0.016)), { color: metal, gloss: 1 }]), K.x + sink[0] * 0.8 + dx, K.z + sink[1] * 0.8 + dz, 0.5, 2.55));
  const [fx, fz, fa] = around('kitchen', 3.15, -30);
  put('kitchen', set(make(0.045, span(0.62, -0.05, 2.15, 0.5), [cut(box(0, 1.05, 0, 0.55, 1.05, 0.42, 0.2), union(box(0, 1.5, 0.43, 0.7, 0.012, 0.05, 0.005), box(0, 0.36, 0.43, 0.17, 0.3, 0.02, 0.01))), { color: C.pink, gloss: 0.7 }]), fx, fz, fa));
  // A door in the door, for someone else.
  put('kitchen', set(make(0.014, [-0.2, 0, 0.38, 0.2, 0.75, 0.5], [box(0, 0.35, 0.425, 0.15, 0.28, 0.02, 0.02), { color: C.coral, gloss: 0.6 }], [union(sphere(0.1, 0.35, 0.455, 0.018), limb(-0.35, 1.1, 0.45, -0.35, 1.42, 0.45, 0.02)), { color: metal, gloss: 1 }]), fx, fz, fa));
  const tx = K.x - 0.1, tz = K.z - 0.3;
  put('kitchen', set(roundTable(1.0, 0.74, C.white), tx, tz));
  // Laid for five. One of them is much larger.
  const cs = [C.tomato, C.sky, C.butter, C.lilac];
  [0.3, 1.45, 2.7, 4.0].forEach((a, i) => {
    put('kitchen', set(plate, tx + Math.sin(a) * 0.72, tz + Math.cos(a) * 0.72, a, 0.74));
    put('kitchen', set(cup(cs[i]!), tx + Math.sin(a + 0.28) * 0.66, tz + Math.cos(a + 0.28) * 0.66, a, 0.74));
    put('kitchen', set(chair(cs[i]!), tx + Math.sin(a) * 1.28, tz + Math.cos(a) * 1.28, a + Math.PI));
  });
  loose('tall_chair', tallChair(C.wood), tx + Math.sin(5.25) * 1.5, tz + Math.cos(5.25) * 1.5, 5.25 + Math.PI);
  put('kitchen', set(plate, tx + Math.sin(5.25) * 0.6, tz + Math.cos(5.25) * 0.6, 0, 0.74, 2.1));
  put('kitchen', set(cup(C.pink), tx + Math.sin(4.75) * 0.7, tz + Math.cos(4.75) * 0.7, 0.4, 0.74, 3));
  const cake: Sdf = cut(union(cylinder(0, 0.09, 0, 0.21, 0.09, 0.03), cylinder(0, 0.23, 0, 0.14, 0.06, 0.03)), both((x, _y, z) => -Math.sin(0.45) * z - Math.cos(0.45) * x, (x, _y, z) => -x * 0 - z), 0);
  put('kitchen', set(make(0.018, span(0.25, -0.01, 0.4, 0.25), [cake, { color: C.pink, gloss: 0.4 }], [union(torusY(0, 0.18, 0, 0.18, 0.026), torusY(0, 0.29, 0, 0.115, 0.022)), { color: C.white, gloss: 0.5 }], [sphere(0, 0.32, 0, 0.034), { color: C.tomato, gloss: 0.9 }]), tx, tz, 0.4, 0.74));
  // Lamps in a bunch, each on its own length of wire.
  ([[0, 0, 1.95, C.tomato], [0.45, 0.2, 2.2, C.butter], [-0.35, 0.35, 2.1, C.sky], [0.05, -0.5, 2.3, C.mint]] as const).forEach(([dx, dz, y, color], i) => {
    put('kitchen', set(make(0.024, span(0.3, -0.12, 1.3, 0.3), [cut(lathe(0, 0, -0.08, 0.16, (t) => 0.24 * Math.sqrt(1 - t * t * 0.9)), ellipsoid(0, -0.1, 0, 0.2, 0.18, 0.2)), { color, gloss: 0.5 }], [limb(0, 0.12, 0, 0, 1.2, 0, 0.014), { color: C.ink }], [sphere(0, -0.03, 0, 0.07), { color: lampGlow, lampGlow: 1 }]), tx + dx, tz + dz, i, y));
    light(tx + dx, y - 0.14, tz + dz, 1.5, 0.1);
  });
  ceiling('kitchen', 0, 2, 1.6);
  windowAt('kitchen', 55, 1.72);
  put('kitchen', set(arch(0.78, 2.02, C.butter), 15.98, -1.5, Math.PI / 2));
  anchor('table', tx, 0.9, tz);
};

const beds = (): void => {
  const B = ROOMS.beds, spots: [number, string, number, number][] = [[-62, C.tomato, 1, 4], [-112, C.butter, 1, 5], [138, C.sky, 1, 4], [92, C.lilac, 1.32, 4], [46, C.mint, 1, 5]];
  for (const [a, color, long, look] of spots) { const [x, z, yaw] = around('beds', 3.35 - 0.86 * (long - 1), a); put('beds', set(bed(color, long, look), x, z, yaw)); }
  const [ex, ez, ea] = around('beds', 0.35, 200);
  extras.push({ name: 'bed_extra', mesh: set(bed(C.coral, 1, 4), ex, ez, ea), error: 0.003 });
  anchor('bed_extra', ex, 0.3, ez, ea);
  for (const a of [-87, 116, 69]) { const [x, z] = around('beds', 3.7, a); put('beds', set(bedLamp, x, z)); light(x, 0.72, z, 0.95, 0.13); }
  put('beds', set(rug(1.5, C.lilac), B.x, B.z));
  // A mobile: hills, a cloud, a sun, and one shape that is not anything.
  const arm = make(0.02, span(0.75, -0.8, 0.5, 0.75), [union(limb(-0.6, 0, 0, 0.6, 0, 0, 0.014), limb(0, 0, -0.6, 0, 0, 0.6, 0.014), limb(0, 0, 0, 0, 0.5, 0, 0.013), ...[[-0.6, 0], [0.6, 0], [0, -0.6], [0, 0.6]].map(([x, z]) => limb(x!, 0, z!, x!, -0.4, z!, 0.011))), { color: C.white }],
    [sphere(-0.6, -0.5, 0, 0.11), { color: C.butter }], [blend(0.05, sphere(0.55, -0.5, 0, 0.08), sphere(0.66, -0.49, 0, 0.07), sphere(0.6, -0.44, 0, 0.07)), { color: C.white }], [ellipsoid(0, -0.5, -0.6, 0.15, 0.09, 0.05), { color: C.leaf }],
    [blend(0.06, ellipsoid(0, -0.55, 0.6, 0.05, 0.15, 0.04), sphere(0.03, -0.38, 0.6, 0.045)), { color: C.ink }]);
  extras.push({ name: 'mobile', mesh: set(arm, B.x, B.z, 0, 2.4), error: 0.002, pivot: [B.x, 2.4, B.z] });
  windowAt('beds', 160, 1.55); windowAt('beds', -30, 1.55);
  put('beds', set(doll, ...around('beds', 2.9, 92), 0.56));
  const [sx, sz, sa] = around('beds', 3.55, 138);
  anchor('seat_bed', sx + Math.sin(sa) * 0.75, 0.52, sz + Math.cos(sa) * 0.75, sa);
};

const hub = (): void => {
  const H = ROOMS.hub;
  put('hub', set(rug(1.2, C.sky), H.x, H.z));
  // Pegs, with coats for people of one size.
  for (const [a, color] of [[42, C.butter], [138, C.tomato], [152, C.sky]] as const) {
    const [x, z, yaw] = around('hub', 2.12, a);
    put('hub', set(make(0.026, span(0.34, -0.7, 0.25, 0.2), [blend(0.09, (px, y, pz) => ellipsoid(0, -0.28, 0.06, 0.18 + 0.14 * Math.max(0, -y), 0.34, 0.09)(px, y, pz), limb(-0.11, -0.04, 0.05, -0.2, -0.36, 0.07, 0.055, 0.05), limb(0.11, -0.04, 0.05, 0.2, -0.36, 0.07, 0.055, 0.05)), { color, gloss: 0.4 }], [union(limb(0, 0.08, -0.12, 0, 0.1, 0.05, 0.024), sphere(0, 0.1, 0.06, 0.036)), { color: C.wood }]), x, z, yaw, 1.15));
  }
  ceiling('hub', 0, 0, 3);
};

const sets = (): void => {
  const T = ROOMS.sets, wall: [number, number, number, string][] = [[-1.55, 0, 1, C.tomato], [-0.45, 0, 1.15, C.mint], [0.8, 0, 1.05, C.butter], [-1.1, 1.02, 0.85, C.sky], [0.05, 1.16, 0.95, C.lilac], [1.05, 1.06, 0.8, C.pink]];
  const yaw = Math.PI / 2 - 0.35, bx = T.x - 2.35, bz = T.z + 0.85;
  put('sets', set(plinth(C.white, 0.3, 2.0), bx, bz, yaw));
  wall.forEach(([dx, dy, k, color], i) => television(`wall${i}`, 'sets', bx + Math.cos(yaw) * dx, bz - Math.sin(yaw) * dx, yaw + (i % 2 ? 0.06 : -0.05), 0.3 + dy, k, color, 0.5));
  const ax = T.x + 0.55, az = T.z - 0.25;
  put('sets', set(armchair(C.coral, C.butter), ax, az, yaw + Math.PI));
  anchor('seat_sets', ax, 0.56, az, yaw + Math.PI);
  put('sets', set(rug(1.4, C.mint), T.x - 0.3, T.z));
  put('sets', set(pouffe(C.lilac), T.x - 0.2, T.z + 1.35)); put('sets', set(cup(C.butter), T.x + 0.95, T.z - 1.15, 1, 0.0));
  ceiling('sets', 0.9, 1.6, 1.0, 0.9);
};

const shop = (): void => {
  const colours = [C.sky, C.coral, C.butter];
  const kept: Mesh[] = [], turned: Mesh[] = [];
  [-100, -60, -20].forEach((a, i) => {
    const [x, z, yaw] = around('shop', 3.55, a), c = Math.cos(yaw), s = Math.sin(yaw);
    put('shop', set(shelf(1.05, 4, colours[i]!), x, z, yaw));
    for (let row = 0; row < 4; row++)
      for (let k = 0; k < 5; k++) {
        const o = (k - 2) * 0.38, px = x + c * o + s * 0.07, pz = z - s * o + c * 0.07, y = 0.115 + row * 0.46, v = (i * 7 + row * 5 + k * 3) % 11;
        // The third shelf holds only one kind of thing.
        if (row === 2) { const d = dolls[(i * 5 + k) % 7] ?? doll; kept.push(set(d, px, pz, yaw, y)); turned.push(set(d, px, pz, Math.atan2(7 - px, -13.3 - pz), y)); }
        else if (v < 3) put('shop', set(block([C.tomato, C.sky, C.mint][v]!, 0.085), px, pz, yaw + v, y));
        else if (v < 6) put('shop', set(ball([C.butter, C.pink, C.sky][v - 3]!, 0.12), px, pz, v, y));
        else if (v < 8) put('shop', set(rings, px, pz, yaw, y, 0.8));
        else if (v === 9) put('shop', set(doll, px, pz, yaw + 0.5, y));
      }
  });
  extras.push({ name: 'dolls', mesh: merge(...kept), error: 0.0028 }, { name: 'dolls_turned', mesh: merge(...turned), error: 0.0028 });
  const S = ROOMS.shop, [cx, cz, ca] = around('shop', 1.7, 95);
  put('shop', set(make(0.045, span(1.15, -0.04, 1.05, 0.45), [box(0, 0.44, 0, 1.0, 0.44, 0.32, 0.16), { color: C.tomato, pattern: 5 }], [box(0, 0.91, 0, 1.06, 0.035, 0.37, 0.03), { color: C.white, gloss: 0.5 }]), cx, cz, ca + Math.PI));
  put('shop', set(make(0.022, span(0.3, -0.01, 0.55, 0.28), [cut(blend(0.05, box(0, 0.14, 0, 0.22, 0.14, 0.19, 0.05), box(0, 0.34, -0.08, 0.2, 0.12, 0.08, 0.05)), box(0, 0.36, 0.02, 0.15, 0.06, 0.03, 0.01)), { color: C.lilac, gloss: 0.6 }], [union(...[-0.12, 0, 0.12].flatMap((x) => [0.15, 0.22].map((y) => sphere(x, y, 0.19, 0.03)))), { color: C.white, gloss: 0.6 }]), cx - 0.35, cz, ca + Math.PI, 0.945));
  anchor('counter', cx + 0.35, 0.95, cz, ca);
  put('shop', set(ball(C.sky, 0.34), S.x - 2.6, S.z + 1.9)); put('shop', set(ball(C.tomato, 0.22), S.x - 2.0, S.z + 2.4));
  ceiling('shop', -0.4, 0.2, 4.6, 1.3);
};

const garden = (): void => {
  const G = ROOMS.garden;
  put('garden', set(plasticTree, G.x - 2.4, G.z - 2.6, 0.6));
  put('garden', set(bench(0.85, C.butter), G.x + 2.9, G.z - 3.4, -0.7));
  anchor('seat_garden', G.x + 2.9, 0.5, G.z - 3.4, -0.7);
  const cs = [C.tomato, C.white, C.lilac, C.pink, C.coral];
  // Rows. Somebody has been keeping them at the same height.
  for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) { const [x, z] = around('garden', 5.3 + k * 0.34, 18 + i * 7.5); put('garden', set(flower(cs[(i + k * 2) % 5]!, 0.34), x, z, i + k)); }
  for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) { const [x, z] = around('garden', 5.2 + k * 0.36, 214 + i * 7); put('garden', set(flower(cs[(i * 2 + k) % 5]!, 0.34), x, z, i)); }
  for (const a of [28, 52, 72, 222, 246]) { const [x, z, yaw] = around('garden', 4.75, a); put('garden', set(fence(9), x, z, yaw)); }
  // The sun: a lamp the size of a table.
  put('garden', set(dome, G.x + 1.2, G.z + 0.6, 0, G.h - 0.12, 3.6));
  light(G.x + 1.2, G.h - 1, G.z + 0.6, 26, 0.6);
  put('garden', set(make(0.03, span(0.4, -0.03, 0.5, 0.3), [blend(0.05, cut(lathe(0, 0, 0, 0.3, (t) => 0.13 + 0.02 * t), cylinder(0, 0.25, 0, 0.12, 0.12, 0.01)), limb(0.1, 0.1, 0, 0.3, 0.33, 0, 0.026), ), { color: C.sky, gloss: 0.5 }], [torusZ(-0.12, 0.22, 0, 0.11, 0.016), { color: C.sky, gloss: 0.5 }]), G.x + 4.1, G.z + 1.1, 0.8));
  put('garden', set(ball(C.butter, 0.2), G.x - 1.2, G.z + 2.6));
};

export const FRAMES = 9;
const portraits = (): void => {
  const P = ROOMS.portraits, cs = [C.wood, C.butter, C.white, C.tomato];
  // Clear of the two ways in.
  const at = [-75, -48, -21, 6, 33, 60, 168, 195, 262];
  at.forEach((a, i) => {
    const w = i % 3 === 1 ? 0.62 : 0.5, h = i % 3 === 1 ? 0.8 : 0.66, y = 1.5 + (i % 2) * 0.06, reach = P.r * (1 - (1.9 / P.h) ** 2.7) ** (1 / 2.7) - 0.06, [x, z, yaw] = around('portraits', reach, a);
    put('portraits', set(frame(w, h, cs[i % 4]!), x, z, yaw, y));
    extras.push({ name: `portrait_${i}`, mesh: set(lift(sheet(w, h), 0, 0.014), x, z, yaw, y) });
    anchor(`portrait_${i}`, x, y, z, yaw);
  });
  put('portraits', set(rug(1.5, C.pink), P.x, P.z));
  put('portraits', set(bench(0.7, C.wood), P.x, P.z, -Math.PI / 2 - 0.35));
  anchor('seat_portraits', P.x, 0.5, P.z, -Math.PI / 2 - 0.35);
  ceiling('portraits', 0, 0, 2.6, 1.2);
};

const studio = (): void => {
  const S = ROOMS.studio, sx = S.x - 3.3;
  put('studio', set(make(0.06, [-2.4, -0.05, -3.8, 2.4, 0.4, 3.8], [box(0, 0.12, 0, 2.2, 0.14, 3.6, 0.05), { color: C.wood, pattern: 8 }]), sx, S.z));
  // Built to be seen from one side only.
  const east = Math.PI / 2;
  put('studio', set(flat(3.1, 2.6, 0.4, '#4f9d46'), sx - 1.55, S.z, east, 0.26)); put('studio', set(flat(2.9, 1.6, 2.2, '#7cc05a'), sx - 1.15, S.z + 0.2, east, 0.26));
  put('studio', set(cutoutHouse, sx - 0.85, S.z - 1.5, east, 0.26));
  put('studio', set(make(0.04, span(0.5, -0.5, 0.5, 0.06), [cylinderZ(0, 0, 0, 0.45, 0.03, 0.02), { color: C.butter }]), sx - 1.75, S.z + 1.7, east, 3.0));
  put('studio', set(make(0.03, span(0.05, 0, 3, 0.05), [limb(0, 0.0, 0, 0, 2.7, 0, 0.025), { color: C.ink }]), sx - 1.8, S.z + 1.7, 0, 0.26));
  put('studio', set(pouffe(C.tomato), sx + 0.9, S.z + 1.6, 0, 0.26)); put('studio', set(block(C.sky, 0.2), sx + 0.6, S.z - 2.2, 0.4, 0.26)); put('studio', set(block(C.butter, 0.16), sx + 0.65, S.z - 2.15, 0.9, 0.66));
  put('studio', set(tvCamera, S.x + 0.4, S.z - 2.5, -east - 0.35)); put('studio', set(tvCamera, S.x + 0.2, S.z + 2.7, -east + 0.4));
  // Seats for an audience.
  for (let row = 0; row < 3; row++) {
    const x = S.x + 2.6 + row * 1.15;
    for (const s of [-1, 1]) { put('studio', set(bench(1.05, [C.coral, C.butter, C.mint][row]!), x, S.z + s * 2.35, -east, row * 0.0)); anchor(`audience_${row}_${s < 0 ? 0 : 1}`, x, 0.5, S.z + s * 2.35, -east); }
  }
  put('studio', set(make(0.03, span(3.4, -0.06, 0.06, 0.06), [union(limb(-3.2, 0, 0, 3.2, 0, 0, 0.045)), { color: C.ink }]), S.x - 0.9, S.z, east, 3.75));
  put('studio', set(make(0.03, span(0.06, 0, 1.5, 0.06), [limb(0, 0, 0, 0, 1.4, 0, 0.02), { color: C.ink }]), S.x - 0.9, S.z + 2, 0, 3.75)); put('studio', set(make(0.03, span(0.06, 0, 1.5, 0.06), [limb(0, 0, 0, 0, 1.4, 0, 0.02), { color: C.ink }]), S.x - 0.9, S.z - 2, 0, 3.75));
  for (const o of [-2.4, -0.8, 0.8, 2.4]) {
    const tilted: Mesh = { ...spot, position: spot.position.slice(), normal: spot.normal.slice() }, c = Math.cos(0.85), s = Math.sin(0.85);
    for (const a of [tilted.position, tilted.normal]) for (let i = 0; i < a.length; i += 3) { const y = a[i + 1]!, z = a[i + 2]!; a[i + 1] = c * y - s * z; a[i + 2] = s * y + c * z; }
    put('studio', set(tilted, S.x - 0.95, S.z + o, -east, 3.52));
    light(S.x - 1.5, 3.2, S.z + o * 0.85, 7, 0.14, 3);
  }
  // Over the way out: a red lamp in a box.
  put('studio', set(make(0.024, span(0.45, -0.16, 0.16, 0.14), [cut(box(0, 0, 0, 0.4, 0.13, 0.09, 0.04), box(0, 0, 0.1, 0.34, 0.08, 0.03, 0.01)), { color: C.ink }]), -12.95, S.z, -east, 2.85));
  extras.push({ name: 'on_air', mesh: set(make(0.02, span(0.36, -0.1, 0.1, 0.1), [box(0, 0, 0.055, 0.33, 0.075, 0.02, 0.015), { color: '#ff4a30', gloss: 0.4 }]), -12.95, S.z, -east, 2.85) });
  // A switch with a long handle.
  const [wx, wz, wa] = around('studio', 6.62, 62);
  put('studio', set(make(0.02, span(0.2, -0.28, 0.28, 0.12), [box(0, 0, 0, 0.13, 0.2, 0.05, 0.03), { color: C.butter, gloss: 0.4 }]), wx, wz, wa, 1.25));
  extras.push({ name: 'lever', mesh: set(make(0.014, span(0.06, -0.04, 0.24, 0.1), [union(limb(0, 0, 0.05, 0, 0.18, 0.07, 0.015), sphere(0, 0.19, 0.07, 0.034)), { color: C.tomato, gloss: 0.7 }]), wx, wz, wa, 1.25), pivot: [wx, 1.25, wz] });
  anchor('lever', wx, 1.3, wz, wa);
  ceiling('studio', 3.4, 0, 1.5);
  anchor('stage', sx + 0.7, 0.26, S.z, east);
};

const bare = (): void => {
  const U = ROOMS.bare, raw = '#e9e7e2';
  // Begun and left: some have no detail yet, some are only as deep as their front.
  put('bare', set(make(0.16, span(0.9, -0.2, 1.1, 0.7), [blend(0.05, box(0, 0.26, 0, 0.72, 0.26, 0.45, 0.02), box(0, 0.65, -0.35, 0.72, 0.35, 0.12, 0.02)), { color: raw }]), U.x - 1.9, U.z - 1.7, 0.7));
  put('bare', set(make(0.022, span(0.28, 0, 1.02, 0.28), [both(chairShape, (x, y) => 0.74 * x + y * 0.6 - 0.42), { color: raw }]), U.x - 0.3, U.z - 2.4, 0.3));
  put('bare', set(make(0.03, [-0.8, 0, -0.1, 0.8, 0.95, 0.2], [both(roundTableShape, (_x, _y, z) => -z), { color: raw }]), U.x + 1.4, U.z - 2.6, 0));
  put('bare', set(make(0.035, span(0.95, 0, 2.3, 0.12), [(x, y, z) => { const r = Math.max(-vault(x, y, 0.62, 1.95, 2.6), vault(x, y, 0.8, 2.12, 2.6)); return Math.max(r, Math.abs(z) - 0.06, -y); }, { color: C.wood }]), U.x - 2.6, U.z + 0.9, 1.2));
  put('bare', set(ladder, U.x + 0.4, U.z + 2.55, Math.PI + 0.1));
  put('bare', set(tin(C.sky), U.x + 1.1, U.z + 1.9)); put('bare', set(tin(C.butter), U.x + 1.45, U.z + 1.6)); put('bare', set(tin(C.coral), U.x + 0.95, U.z + 1.45));
  put('bare', set(make(0.02, span(0.08, -0.55, 0.05, 0.08), [union(limb(0, 0.1, 0, 0, -0.42, 0, 0.013), cylinder(0, -0.45, 0, 0.026, 0.03, 0.01)), { color: C.ink }], [sphere(0, -0.51, 0, 0.042), { color: '#77736a', gloss: 0.9 }]), U.x, U.z, 0, U.h));
  put('bare', set(roundTable(0.42, 0.7, raw), U.x - 0.2, U.z + 0.2));
  light(U.x + 1, 2.7, U.z - 0.5, 0.22, 0.3);
  anchor('trestle', U.x - 0.2, 0.7, U.z + 0.2);
};
const roundTableShape: Sdf = blend(0.08, cylinder(0, 0.71, 0, 0.65, 0.032, 0.03), lathe(0, 0, -0.06, 0.7, (t) => 0.31 - 0.23 * Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5)));

const vast = (): void => {
  const V = ROOMS.vast, k = 4.4;
  // Where a chair of this size would be, there is somebody of this size. It is not part of the furniture.
  put('vast', set(roundTable(0.75, 0.86, C.white), V.x + 1.4, V.z - 3.6, 0, 0, k));
  put('vast', set(ball(C.sky, 0.3), V.x - 4.6, V.z + 4.2, 1, 0, k));
  put('vast', set(block(C.butter, 0.18), V.x + 0.6, V.z + 5.6, 0.5, 0, k)); put('vast', set(block(C.lilac, 0.18), V.x + 2.9, V.z + 5.2, 0.1, 0, k));
  put('vast', set(rug(1.2, C.mint), V.x - 0.6, V.z + 0.6, 0, 0, k * 0.9));
  put('vast', set(dome, V.x + 1.4, V.z - 1.6, 0, V.h - 0.15, 2.6));
  light(V.x + 1.4, V.h - 0.9, V.z - 1.6, 40, 0.5);
  put('vast', set(doll, V.x + 1.4, V.z - 3.6, 0.4, 0.86 * k, k));
};

/** Pieces that stand on both sides of a bend, or move. In the space of The Burrows. */
const joined = (): GlbNode[] => {
  const gate = merge(
    make(0.022, [-0.95, -0.02, -0.12, 0.95, 2.25, 0.14], [cut(leaf(0.86, 2.1, 0.04), cylinderZ(0, 1.5, 0, 0.17, 0.2, 0)), { color: C.sky, pattern: 8, gloss: 0.4 }], [torusZ(0, 1.5, 0, 0.18, 0.045), { color: C.white, gloss: 0.4 }], [cylinderZ(0, 1.5, 0, 0.17, 0.012, 0.005), { color: '#3b4a5a', gloss: 1 }],
      [union(sphere(0.6, 1.0, 0.095, 0.055), limb(0.6, 1.0, -0.09, 0.6, 1.0, 0.09, 0.02), sphere(0.6, 1.0, -0.095, 0.055)), { color: C.butter, gloss: 0.9 }]));
  // Only one of its faces has a handle, and it is not the one in the house.
  const hatch = make(0.02, [-0.68, -0.02, -0.1, 0.68, 1.3, 0.12], [leaf(0.6, 1.2, 0.035), { color: C.cream, pattern: 8, gloss: 0.2 }], [union(sphere(0.38, 0.6, 0.075, 0.036), limb(0.38, 0.6, 0, 0.38, 0.6, 0.07, 0.014)), { color: C.butter, gloss: 0.9 }]);
  // Towards +X in the tunnel's frame is the tunnel itself; the leaf hangs at its mouth.
  return [
    { name: 'gate', mesh: set(gate, 10.75, 13.5, Math.PI / 2), pivot: [10.75, 0, 13.5 + 0.86], error: 0.002 },
    { name: 'gate_frame', mesh: set(arch(0.92, 2.14, C.butter), 11.04, 13.5, Math.PI / 2), error: 0.003 },
    { name: 'bend_lamp', mesh: set(dome, 6.5, 11.2, 0, BENDS.tunnel.h, 0.62), error: 0.001 },
    { name: 'hatch', mesh: set(hatch, -22.42, 1.45, Math.PI / 2), pivot: [-22.42, 0, 1.45 + 0.6], error: 0.002 },
  ];
};

export interface DenParts { shells: GlbNode[]; furniture: GlbNode[]; extras: GlbNode[]; bends: GlbNode[]; joined: GlbNode[]; anchors: typeof anchors }

export const buildDens = (): DenParts => {
  arches(); parlour(); kitchen(); beds(); hub(); sets(); shop(); garden(); portraits(); studio(); bare(); vast();
  // Small lamps along the ways, so that no bend is black and none is bright.
  for (const [x, z] of [[2, 8.5], [0, -7.6], [11.4, -7.7], [16, -17.1], [17.9, -26.1], [8.3, -29.6], [-13.3, -18.7], [-10, -25.6], [-6.9, -0.6], [6.9, -0.8], [0, -16.2], [-4.4, -12.9], [4.4, -12.9]] as const) {
    const w = [...Object.values(WAYS), JOINS.entry, BENDS.tunnel].map((v) => ({ d: alongPath('path' in v ? v.path : v.points, x, z), h: v.h })).sort((a, b) => a.d - b.d)[0]!;
    put('ways', set(dome, x, z, 0, w.h, 0.62)); light(x, w.h - 0.2, z, 0.9, 0.1);
  }
  light(6.5, 2, 11.2, 0.9, 0.1); light(11.9, 1.9, 13.5, 0.9, 0.2);
  // For the face of the hatch that is only ever seen from the house.
  light(-23.7, 0.95, 1.45, 0.4, 0.1);
  light(-20.7, 1.1, 0.3, 0.12, 0.08); light(18.6, 2, 0.6, 0.5, 0.08); light(18.6, 2, 68.6, 0.5, 0.08);
  put('ways', set(dome, 18.6, 0.6, 0, 2.15, 0.5)); put('ways', set(dome, 18.6, 68.6, 0, 2.15, 0.5));
  extras.push({ name: 'pantry_door', mesh: set(pantryDoor(), 15.98, -1.5, -Math.PI / 2), pivot: [15.98, 0, -1.5 - 0.68], error: 0.002 });
  extras.push({ name: 'pantry_back', mesh: set(pantryBack, 16.55, -1.5, -Math.PI / 2), error: 0.003 });
  const all = shells();
  return {
    shells: all.filter((s) => s.name.startsWith('shell')).map((s) => ({ ...s, error: 0.012, lockBorder: true })),
    bends: all.filter((s) => s.name.startsWith('bend')).map((s) => ({ ...s, error: 0.012, lockBorder: true })),
    furniture: Object.entries(rooms).map(([id, m]) => ({ name: `set_${id}`, mesh: merge(...m), error: id === 'ways' ? 0.005 : 0.003 })),
    extras, joined: joined(), anchors,
  };
};

