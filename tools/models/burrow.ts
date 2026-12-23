import { SITE, burrowFloor, moundHeight } from '../../src/world/hills/site.ts';
import type { GlbNode } from './glb.ts';
import { emptyMesh, filterTriangles, merge, meshSdf, type Bounds, type Look, type Mesh } from './mesher.ts';
import {
  blend, both, box, cut, cylinder, cylinderZ, displace, ellipsoid, lathe, limb, move, segmentDistance,
  sphere, swept, torusY, torusZ, turnY, union, vault, type Sdf,
} from './sdf.ts';
import { C } from './palette.ts';

const F = SITE.floorY;
const LIVING = { x: 0, z: SITE.livingZ, r: 4.4, h: 3.1 };
export const KITCHEN = { x: 7.5, z: -1.6, r: 2.7, h: 2.6 };
export const BEDROOM = { x: -7.6, z: -2.4, r: 2.7, h: 2.6 };
const BATH = { x: -2.9, z: -7.6, r: 1.6, h: 2.35 };
/** Behind the small door. Nobody can stand up in it. */
const NOOK = { x: 0, z: -10.75, r: 1.15, h: 1.32 };
const DOOR_Z = SITE.doorZ;

// ---------------------------------------------------------------- the dug-out space itself

const room = (r: { x: number; z: number; r: number; h: number }): Sdf => (x, y, z) =>
  vault(Math.hypot(x - r.x, z - r.z), y - F, r.r, r.h, 2.6);

const passage = (ax: number, az: number, bx: number, bz: number, w: number, h: number, n = 2.8): Sdf => (x, y, z) =>
  vault(segmentDistance(x, z, ax, az, bx, bz), y - burrowFloor(z), w, h, n);

const entry: Sdf = (x, y, z) => Math.max(vault(x, y - burrowFloor(z), 0.98, 2.25, 2.6), 2.4 - z);

const rooms = blend(
  0.35,
  room(LIVING), room(KITCHEN), room(BEDROOM), room(BATH), entry,
  passage(3.6, -1.3, 5.6, -1.3, 0.95, 2.2),
  passage(-3.8, -1.7, -5.8, -1.7, 0.55, 2.02),
  passage(0, -4.4, 0, -8.1, 0.78, 2.12),
  passage(0, -7.5, -2.0, -7.5, 0.62, 2.02),
  passage(0, -8.2, 0, -10.0, 0.52, 1.18),
  room(NOOK),
);
/** From the lowest room towards the bend that leads out of this world. It stops where the hatch hangs. */
const stub: Sdf = (x, y, z) => Math.max(vault(segmentDistance(x, z, 0.5, -10.75, 2.4, -10.75), y - F, 0.64, 1.26, 2.8), x - 1.5);
/** Room in the walls for each door to stand open. */
const openings = union(
  swept([-0.72, 0, DOOR_Z - 0.06], [1, 0], 1.52, 0.73, 2.01),
  swept([-4.72, F, -1.7 + 0.54], [0, -1], 1.6, 0.54, 1.98),
  swept([-0.54, F, -9.6], [1, 0], 1.72, 0.56, 1.2),
  swept([1.48, F, -10.15], [0, -1], 1.45, 0.6, 1.2),
);
export const cavity: Sdf = (x, y, z) => Math.max(Math.min(rooms(x, y, z), stub(x, y, z), openings(x, y, z)), burrowFloor(z) - y);

const porch: Sdf = (x, y, z) => {
  const lip = 0.16 * Math.exp(-(((z - 9.28) / 0.2) ** 2));
  const arch = vault(x, y, 1.72 + lip, 2.78 + lip, 2.35);
  const ends = Math.max(z - 9.5, 4.7 - z, -0.7 - y);
  return Math.min(Math.max(arch + 0.12, ends + 0.12), 0) + Math.hypot(Math.max(arch + 0.12, 0), Math.max(ends + 0.12, 0)) - 0.12;
};

const shell = (): Mesh => {
  const solid: Sdf = (x, y, z) => {
    const c = cavity(x, y, z);
    return Math.max(-c, Math.min(Math.max(c - 0.3, z - 8.8), porch(x, y, z)));
  };
  const look: Look = { color: '#ffffff', pattern: 1 };
  const m = meshSdf(solid, [-11, F - 0.5, -12.6, 11, 3.4, 9.9], 0.1, look);
  return filterTriangles(m, (x, y, z) => {
    if (x > 1.47 && x < 1.6 && Math.abs(z + 10.75) < 0.66 && y < F + 1.28) return false;
    if (cavity(x, y, z) < 0.06) return true;
    return z > 5.2 && y > moundHeight(x, z) - 0.7 && y > -0.3;
  });
};

// ---------------------------------------------------------------- furniture

interface Piece { sdf: Sdf; bounds: Bounds; cell: number; look: Look }
const pieces: Piece[] = [];
const add = (sdf: Sdf, bounds: Bounds, cell: number, look: Look): void => { pieces.push({ sdf, bounds, cell, look }); };

/** Bounds around a point, for small things. */
export const around = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx): Bounds =>
  [x - rx, y - ry, z - rz, x + rx, y + ry, z + rz];

/** Place a shape modelled at the origin (its front facing +Z) at a point, turned by `a`. */
export const place = (s: Sdf, x: number, z: number, a: number, y: number = F): Sdf => move(turnY(s, a), x, y, z);

/** A point on a circle around a room's centre, plus the turn that makes a piece there face the centre. */
const ring = (r: { x: number; z: number }, radius: number, degrees: number): { x: number; z: number; a: number } => {
  const t = (degrees * Math.PI) / 180;
  const x = r.x + Math.cos(t) * radius, z = r.z + Math.sin(t) * radius;
  return { x, z, a: Math.atan2(r.x - x, r.z - z) };
};

const sofa = (): void => {
  const mid = (225 * Math.PI) / 180, half = 0.47;
  const arc = (radius: number, y: number, hr: number, hy: number, round: number, spread = half): Sdf => (x, py, z) => {
    const dx = x - LIVING.x, dz = z - LIVING.z;
    let a = Math.atan2(dz, dx) - mid;
    while (a < -Math.PI) a += Math.PI * 2;
    const rad = Math.hypot(dx, dz);
    const qx = Math.abs(rad - radius) - hr + round, qy = Math.abs(py - F - y) - hy + round, qz = (Math.abs(a) - spread) * radius + round;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
  const b: Bounds = [-4.7, F - 0.05, -5.4, -0.7, F + 1.2, -1.3];
  add(blend(0.08, arc(3.32, 0.22, 0.46, 0.2, 0.12), arc(3.68, 0.55, 0.17, 0.38, 0.16)), b, 0.045, { color: C.tomato });
  // Three cushions, and the middle one is worn down.
  const cushion = (o: number, y: number): Sdf => {
    const a = mid + o;
    return ellipsoid(LIVING.x + Math.cos(a) * 3.2, F + y, LIVING.z + Math.sin(a) * 3.2, 0.47, 0.13, 0.47);
  };
  add(union(cushion(-0.31, 0.45), cushion(0, 0.41), cushion(0.31, 0.45)), b, 0.045, { color: C.coral });
};

const television = (): void => {
  const p = ring(LIVING, 3.3, 45);
  const at = (s: Sdf): Sdf => place(s, p.x, p.z, p.a);
  add(at(blend(0.05, box(0, 0.22, 0, 0.62, 0.2, 0.3, 0.1))), around(p.x, F + 0.22, p.z, 0.8, 0.3, 0.8), 0.035, { color: C.white });
  const face: Sdf = (x, y, _z) => ((Math.abs(x) / 0.38) ** 4 + (Math.abs(y - 0.86) / 0.29) ** 4) ** 0.25 * 0.3 - 0.3;
  const bodyShape = blend(0.1, ellipsoid(0, 0.86, -0.14, 0.56, 0.47, 0.34), box(0, 0.86, 0.1, 0.52, 0.42, 0.14, 0.13));
  add(at(cut(bodyShape, both(face, (_x, _y, z) => 0.17 - z), 0.03)), around(p.x, F + 0.86, p.z, 0.75, 0.55, 0.75), 0.028, { color: C.sky, gloss: 0.6 });
  // The black surround behind the glass; the picture itself is a separate node.
  add(at(both(face, box(0, 0.86, 0.13, 0.5, 0.4, 0.035, 0.02))), around(p.x, F + 0.86, p.z, 0.6, 0.45, 0.6), 0.02, { color: C.ink, gloss: 0.8 });
  add(at(union(sphere(-0.16, 0.49, 0.235, 0.035), sphere(0, 0.49, 0.24, 0.035), sphere(0.16, 0.49, 0.235, 0.035))),
    around(p.x, F + 0.49, p.z, 0.4, 0.08, 0.4), 0.014, { color: C.butter, gloss: 0.6 });
  const aerial = union(limb(0, 1.3, -0.1, -0.28, 1.72, -0.1, 0.014), limb(0, 1.3, -0.1, 0.28, 1.72, -0.1, 0.014),
    sphere(-0.28, 1.72, -0.1, 0.045), sphere(0.28, 1.72, -0.1, 0.045));
  add(at(aerial), around(p.x, F + 1.5, p.z, 0.45, 0.32, 0.45), 0.016, { color: C.white });
};

const tvScreen = (): Mesh => {
  const p = ring(LIVING, 3.3, 45);
  const m = emptyMesh();
  m.uv = [];
  const n = 14, c = Math.cos(p.a), s = Math.sin(p.a);
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / n, x = (u - 0.5) * 0.76, y = 0.86 + (v - 0.5) * 0.58;
      const z = 0.205 - 0.035 * ((u * 2 - 1) ** 2 + (v * 2 - 1) ** 2) * 0.5;
      m.position.push(p.x + c * x + s * z, F + y, p.z - s * x + c * z);
      m.normal.push(s, 0, c);
      m.color.push(1, 1, 1);
      m.misc.push(0, 0, 0, 0);
      m.uv.push(u, v);
      if (i < n && j < n) {
        const a = j * (n + 1) + i;
        m.index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
      }
    }
  return m;
};

const livingRoom = (): void => {
  sofa();
  television();
  add(cylinder(LIVING.x, F - 0.02, LIVING.z, 1.9, 0.045, 0.025), [-2, F - 0.09, LIVING.z - 2, 2, F + 0.06, LIVING.z + 2], 0.032,
    { color: C.butter, pattern: 2 });
  // Low table with a glass that has been standing there for a while.
  const t = { x: -1.25, z: LIVING.z - 1.25 };
  add(blend(0.06, cylinder(t.x, F + 0.36, t.z, 0.5, 0.04, 0.035), lathe(t.x, t.z, F - 0.06, F + 0.35, (h) => 0.24 - 0.14 * Math.sin(h * Math.PI))),
    around(t.x, F + 0.2, t.z, 0.6, 0.27), 0.03, { color: C.white, gloss: 0.35 });
  add(cut(lathe(t.x + 0.12, t.z, F + 0.4, F + 0.52, (h) => 0.03 + 0.008 * h), cylinder(t.x + 0.12, F + 0.5, t.z, 0.027, 0.06, 0.005)),
    around(t.x + 0.12, F + 0.46, t.z, 0.05, 0.08), 0.007, { color: C.sky, gloss: 0.9 });
  // Standing lamp, by the way in.
  const l = ring(LIVING, 3.35, 150);
  add(blend(0.04, cylinder(l.x, F + 0.03, l.z, 0.19, 0.03, 0.025), limb(l.x, F, l.z, l.x, F + 1.35, l.z, 0.022)),
    around(l.x, F + 0.7, l.z, 0.24, 0.75), 0.024, { color: C.white });
  add(ellipsoid(l.x, F + 1.45, l.z, 0.23, 0.19, 0.23), around(l.x, F + 1.45, l.z, 0.28), 0.03, { color: '#ffe2b0', lampGlow: 1 });
  // A coat stand. The coat is far too small for whoever uses the sofa.
  const k = ring(LIVING, 3.5, 118);
  add(blend(0.05, lathe(k.x, k.z, F - 0.06, F + 0.08, () => 0.2), limb(k.x, F, k.z, k.x, F + 1.6, k.z, 0.026), sphere(k.x, F + 1.64, k.z, 0.055),
    limb(k.x, F + 1.42, k.z, k.x - 0.16, F + 1.52, k.z - 0.05, 0.02), limb(k.x, F + 1.42, k.z, k.x + 0.16, F + 1.52, k.z - 0.05, 0.02)),
  around(k.x, F + 0.85, k.z, 0.26, 0.9), 0.024, { color: C.wood });
  const coat = place(blend(0.09,
    (x, y, z) => ellipsoid(0, 0.72, 0, 0.19 + 0.16 * Math.max(0, 1.1 - y), 0.42, 0.11)(x, y, z),
    limb(-0.13, 1.02, 0, -0.25, 0.62, 0.03, 0.065, 0.055), limb(0.13, 1.02, 0, 0.24, 0.6, 0.03, 0.065, 0.055),
    ellipsoid(0, 1.15, -0.04, 0.12, 0.15, 0.1)), k.x + 0.03, k.z - 0.16, Math.PI);
  add(coat, around(k.x, F + 0.8, k.z - 0.14, 0.45, 0.6, 0.35), 0.026, { color: C.butter, gloss: 0.55 });
  // Toy cabinet with a clock on it.
  const q = ring(LIVING, 3.45, 315);
  const c = (s: Sdf): Sdf => place(s, q.x, q.z, q.a);
  add(c(cut(box(0, 0.42, 0, 0.7, 0.4, 0.24, 0.1), union(box(-0.33, 0.42, 0.2, 0.27, 0.27, 0.3, 0.08), box(0.33, 0.42, 0.2, 0.27, 0.27, 0.3, 0.08)), 0.03)),
    around(q.x, F + 0.42, q.z, 0.8, 0.48), 0.034, { color: C.mint });
  add(c(box(-0.4, 0.23, 0.05, 0.085, 0.085, 0.085, 0.02)), around(q.x, F + 0.24, q.z, 0.7, 0.13), 0.02, { color: C.tomato });
  add(c(box(-0.21, 0.23, 0.08, 0.085, 0.085, 0.085, 0.02)), around(q.x, F + 0.24, q.z, 0.7, 0.13), 0.02, { color: C.sky });
  add(c(box(-0.31, 0.4, 0.06, 0.085, 0.085, 0.085, 0.02)), around(q.x, F + 0.41, q.z, 0.7, 0.13), 0.02, { color: C.butter });
  add(c(union(torusY(0.33, 0.2, 0.06, 0.13, 0.045), torusY(0.33, 0.28, 0.06, 0.1, 0.04))), around(q.x, F + 0.23, q.z, 0.8, 0.13), 0.02, { color: C.lilac });
  add(c(union(torusY(0.33, 0.35, 0.06, 0.07, 0.035), sphere(0.33, 0.42, 0.06, 0.05))), around(q.x, F + 0.38, q.z, 0.8, 0.13), 0.018, { color: C.pink });
  add(c(blend(0.06, ellipsoid(0.1, 1.05, 0, 0.24, 0.26, 0.09), box(0.1, 0.85, 0, 0.26, 0.04, 0.1, 0.03))), around(q.x, F + 1.05, q.z, 0.45, 0.32), 0.024, { color: C.wood });
  add(c(cylinderZ(0.1, 1.07, 0.085, 0.165, 0.012, 0.008)), around(q.x, F + 1.07, q.z, 0.45, 0.2), 0.014, { color: C.white });
  // It has hands but no numerals.
  add(c(union(limb(0.1, 1.07, 0.105, 0.1, 1.19, 0.105, 0.008), limb(0.1, 1.07, 0.105, 0.17, 1.02, 0.105, 0.01))),
    around(q.x, F + 1.09, q.z, 0.45, 0.13), 0.007, { color: C.ink });
  // Skylight.
  const top = F + LIVING.h;
  add(torusY(0, top - 0.03, LIVING.z, 0.78, 0.09), around(0, top - 0.03, LIVING.z, 0.95, 0.14), 0.035, { color: C.white });
  add(ellipsoid(0, top + 0.02, LIVING.z, 0.76, 0.09, 0.76), around(0, top, LIVING.z, 0.85, 0.14), 0.05, { color: '#dff0ff', dayGlow: 1 });
};

const paintedWindow = (r: { x: number; z: number; r: number }, degrees: number): void => {
  const p = ring(r, r.r - 0.6, degrees);
  const at = (s: Sdf): Sdf => place(s, p.x, p.z, p.a, F + 1.45);
  add(at(cut(cylinderZ(0, 0, -0.28, 0.47, 0.3, 0.03), cylinderZ(0, 0, 0.1, 0.42, 0.13, 0.01))), around(p.x, F + 1.45, p.z, 0.75), 0.03, { color: C.white });
  add(at(torusZ(0, 0, 0.02, 0.44, 0.065)), around(p.x, F + 1.45, p.z, 0.6), 0.03, { color: C.white });
  add(at(cylinderZ(0, 0, -0.03, 0.43, 0.03, 0.01)), around(p.x, F + 1.45, p.z, 0.5), 0.025, { color: '#ffffff', dayGlow: 0.8, pattern: 3 });
  add(at(union(limb(0, -0.42, 0.02, 0, 0.42, 0.02, 0.02), limb(-0.42, 0, 0.02, 0.42, 0, 0.02, 0.02))), around(p.x, F + 1.45, p.z, 0.5), 0.018, { color: C.white });
};

/** A stool-like chair with a rounded back, facing +Z. */
export const chairShape = blend(0.04,
  box(0, 0.44, 0, 0.21, 0.035, 0.2, 0.03),
  limb(-0.16, 0.42, 0.15, -0.19, 0.02, 0.18, 0.024), limb(0.16, 0.42, 0.15, 0.19, 0.02, 0.18, 0.024),
  limb(-0.16, 0.42, -0.15, -0.19, 0.02, -0.2, 0.024), limb(0.16, 0.42, -0.15, 0.19, 0.02, -0.2, 0.024),
  both(cut(cylinderZ(0, 0.74, -0.21, 0.24, 0.025, 0.02), cylinderZ(0, 0.74, -0.21, 0.13, 0.2, 0)), (_x, y) => 0.45 - y),
  limb(-0.15, 0.44, -0.18, -0.17, 0.66, -0.21, 0.022), limb(0.15, 0.44, -0.18, 0.17, 0.66, -0.21, 0.022));

const TABLE = { x: KITCHEN.x - 0.35, z: KITCHEN.z + 0.75 };
const tableTop = F + 0.74;

const settingShapes = (dz: number): [Sdf, Bounds, number, Look][] => {
  const x = TABLE.x, z = TABLE.z + dz;
  return [
    [lathe(x, z, tableTop + 0.002, tableTop + 0.022, (t) => 0.07 + 0.05 * t, 0.004), around(x, tableTop + 0.012, z, 0.15, 0.03), 0.01, { color: C.white, gloss: 0.8 }],
    [blend(0.01, cut(lathe(x + 0.19, z, tableTop, tableTop + 0.085, () => 0.038), cylinder(x + 0.19, tableTop + 0.07, z, 0.032, 0.06, 0.003)),
      torusZ(x + 0.24, tableTop + 0.045, z, 0.022, 0.007)), around(x + 0.2, tableTop + 0.045, z, 0.08), 0.007, { color: C.tomato, gloss: 0.7 }],
    [limb(x - 0.17, tableTop + 0.008, z - 0.07, x - 0.17, tableTop + 0.008, z + 0.08, 0.007), around(x - 0.17, tableTop, z, 0.02, 0.03, 0.1), 0.006, { color: '#c9ced6', gloss: 1 }],
  ];
};

const kitchen = (): void => {
  const arc = (r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, round: number): Sdf => (x, y, z) => {
    const dx = x - KITCHEN.x, dz = z - KITCHEN.z, rad = Math.hypot(dx, dz);
    const a = (Math.atan2(dz, dx) * 180) / Math.PI;
    const qx = Math.abs(rad - (r0 + r1) / 2) - (r1 - r0) / 2 + round;
    const qy = Math.abs(y - F - (y0 + y1) / 2) - (y1 - y0) / 2 + round;
    const qz = (Math.abs(a - (a0 + a1) / 2) - (a1 - a0) / 2) * (Math.PI / 180) * rad + round;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
  const b: Bounds = [KITCHEN.x - 1.2, F - 0.05, KITCHEN.z - 2.8, KITCHEN.x + 2.8, F + 1.0, KITCHEN.z + 1.0];
  add(arc(1.98, 2.62, 0, 0.86, -100, 12, 0.07), b, 0.045, { color: C.mint });
  const basin = ring(KITCHEN, 2.24, -48);
  add(cut(arc(1.92, 2.62, 0.86, 0.93, -101, 13, 0.03), ellipsoid(basin.x, F + 0.95, basin.z, 0.25, 0.12, 0.25)), b, 0.03, { color: C.white, gloss: 0.6 });
  add(place(blend(0.03, limb(0, 0.9, -0.29, 0, 1.17, -0.29, 0.02), limb(0, 1.17, -0.29, 0, 1.14, -0.08, 0.018)), basin.x, basin.z, basin.a),
    around(basin.x, F + 1.05, basin.z, 0.4, 0.22), 0.016, { color: '#c9ced6', gloss: 1 });
  const stove = ring(KITCHEN, 2.24, -12);
  add(union(torusY(stove.x, F + 0.94, stove.z - 0.15, 0.09, 0.016), torusY(stove.x, F + 0.94, stove.z + 0.15, 0.09, 0.016)),
    around(stove.x, F + 0.94, stove.z, 0.3, 0.05), 0.012, { color: C.ink });
  add(blend(0.03, lathe(stove.x, stove.z - 0.15, F + 0.95, F + 1.11, (t) => 0.11 - 0.05 * t * t), sphere(stove.x, F + 1.14, stove.z - 0.15, 0.022),
    limb(stove.x - 0.08, F + 1.02, stove.z - 0.15, stove.x - 0.17, F + 1.09, stove.z - 0.15, 0.018, 0.012)), around(stove.x, F + 1.05, stove.z - 0.15, 0.2, 0.14), 0.014,
  { color: C.butter, gloss: 0.8 });
  const fr = ring(KITCHEN, 2.12, 42);
  add(place(cut(box(0, 0.78, 0, 0.34, 0.77, 0.32, 0.16), box(0, 1.02, 0.33, 0.5, 0.012, 0.05, 0.005)), fr.x, fr.z, fr.a), around(fr.x, F + 0.78, fr.z, 0.55, 0.85), 0.04,
    { color: C.pink, gloss: 0.7 });
  add(place(union(limb(-0.22, 1.12, 0.35, -0.22, 1.34, 0.35, 0.018), limb(-0.22, 0.68, 0.35, -0.22, 0.92, 0.35, 0.018)), fr.x, fr.z, fr.a),
    around(fr.x, F + 1.0, fr.z, 0.55, 0.42), 0.016, { color: '#c9ced6', gloss: 1 });
  add(blend(0.08, cylinder(TABLE.x, tableTop - 0.03, TABLE.z, 0.56, 0.03, 0.028), lathe(TABLE.x, TABLE.z, F - 0.06, tableTop - 0.04, (h) => 0.27 - 0.21 * Math.sin(Math.min(1, h * 1.2) * Math.PI * 0.5))),
    around(TABLE.x, F + 0.38, TABLE.z, 0.65, 0.42), 0.032, { color: C.white, gloss: 0.4 });
  add(place(chairShape, TABLE.x, TABLE.z + 0.72, Math.PI), around(TABLE.x, F + 0.5, TABLE.z + 0.72, 0.3, 0.55), 0.021, { color: C.wood });
  for (const [s, bb, cell, look] of settingShapes(0.33)) add(s, bb, cell, look);
  const top = F + KITCHEN.h;
  add(union(limb(TABLE.x, F + 1.95, TABLE.z, TABLE.x, top, TABLE.z, 0.012)), around(TABLE.x, F + 2.2, TABLE.z, 0.06, 0.45), 0.014, { color: C.ink });
  add(cut(lathe(TABLE.x, TABLE.z, F + 1.72, F + 1.97, (t) => 0.27 * Math.sqrt(1 - t * t * 0.9)), ellipsoid(TABLE.x, F + 1.7, TABLE.z, 0.23, 0.2, 0.23)),
    around(TABLE.x, F + 1.84, TABLE.z, 0.33, 0.2), 0.024, { color: C.tomato, gloss: 0.5 });
  add(sphere(TABLE.x, F + 1.76, TABLE.z, 0.075), around(TABLE.x, F + 1.76, TABLE.z, 0.1), 0.02, { color: '#ffe2b0', lampGlow: 1 });
  paintedWindow(KITCHEN, -48);
};

const bedroom = (): void => {
  const bx = BEDROOM.x - 1.25, bz = BEDROOM.z;
  const bb = around(bx, F + 0.4, bz, 0.75, 0.6, 1.25);
  add(blend(0.05, box(bx, F + 0.2, bz, 0.52, 0.16, 1.02, 0.1), box(bx, F + 0.45, bz - 1.03, 0.52, 0.42, 0.06, 0.05), box(bx, F + 0.32, bz + 1.03, 0.52, 0.28, 0.06, 0.05)),
    bb, 0.04, { color: C.wood });
  // The blanket is raised along the middle, as if someone small were under it. There is nobody.
  const blanket = displace(box(bx, F + 0.42, bz + 0.18, 0.54, 0.1, 0.8, 0.09), (x, _y, z) =>
    -0.1 * Math.exp(-(((x - bx) / 0.2) ** 2) - (((z - bz - 0.2) / 0.5) ** 2)) - 0.008 * Math.sin(x * 19 + z * 7));
  add(blanket, bb, 0.04, { color: C.lilac, pattern: 4 });
  add(ellipsoid(bx, F + 0.47, bz - 0.74, 0.35, 0.11, 0.2), bb, 0.035, { color: C.white });
  const n = { x: BEDROOM.x - 0.95, z: BEDROOM.z + 1.75 };
  add(blend(0.04, cylinder(n.x, F + 0.42, n.z, 0.24, 0.03, 0.025), lathe(n.x, n.z, F - 0.06, F + 0.4, (t) => 0.17 - 0.1 * Math.sin(t * Math.PI))), around(n.x, F + 0.22, n.z, 0.3), 0.026, { color: C.white });
  add(blend(0.03, lathe(n.x, n.z, F + 0.45, F + 0.55, () => 0.055), ellipsoid(n.x, F + 0.65, n.z, 0.13, 0.12, 0.13)), around(n.x, F + 0.6, n.z, 0.18, 0.2), 0.022, { color: '#ffe2b0', lampGlow: 0.9 });
  // A chair placed to watch the bed.
  const w = { x: BEDROOM.x + 0.95, z: BEDROOM.z + 1.35 };
  add(place(chairShape, w.x, w.z, Math.atan2(bx - w.x, bz - w.z)), around(w.x, F + 0.5, w.z, 0.35, 0.55), 0.021, { color: C.sky });
  const t = { x: BEDROOM.x + 0.6, z: BEDROOM.z - 1.75 };
  add(place(blend(0.03, box(0, 0.2, 0, 0.42, 0.2, 0.25, 0.06), box(0, 0.42, -0.02, 0.44, 0.045, 0.27, 0.04)), t.x, t.z, 0.2), around(t.x, F + 0.25, t.z, 0.55, 0.3), 0.032, { color: C.butter });
  add(sphere(t.x + 0.05, F + 0.62, t.z, 0.16), around(t.x + 0.05, F + 0.62, t.z, 0.2), 0.03, { color: C.tomato, pattern: 5, gloss: 0.4 });
  paintedWindow(BEDROOM, 180);
};

const bathroom = (): void => {
  const x = BATH.x, z = BATH.z;
  add(cut(ellipsoid(x - 0.82, F + 0.32, z, 0.5, 0.4, 0.95), union(ellipsoid(x - 0.82, F + 0.62, z, 0.42, 0.5, 0.86), (_x, y) => F + 0.58 - y), 0.05),
    around(x - 0.82, F + 0.3, z, 0.6, 0.4, 1.05), 0.032, { color: C.white, gloss: 0.9 });
  add(blend(0.05, cut(ellipsoid(x + 0.35, F + 0.8, z - 1.0, 0.27, 0.13, 0.22), ellipsoid(x + 0.35, F + 0.92, z - 0.96, 0.2, 0.13, 0.15)), lathe(x + 0.35, z - 1.04, F - 0.06, F + 0.75, (t) => 0.13 - 0.06 * t)),
    around(x + 0.35, F + 0.45, z - 1.0, 0.35, 0.55), 0.026, { color: C.pink, gloss: 0.8 });
  // The mirror shows nothing.
  add(cylinderZ(x + 0.35, F + 1.36, z - 1.3, 0.23, 0.2, 0.01), around(x + 0.35, F + 1.36, z - 1.3, 0.3), 0.018, { color: '#aab4bd', gloss: 1 });
  add(torusZ(x + 0.35, F + 1.36, z - 1.1, 0.24, 0.032), around(x + 0.35, F + 1.36, z - 1.1, 0.32), 0.018, { color: C.butter, gloss: 0.5 });
  add(blend(0.06, cut(ellipsoid(x + 0.2, F + 0.36, z + 0.98, 0.21, 0.13, 0.26), ellipsoid(x + 0.2, F + 0.46, z + 0.95, 0.14, 0.12, 0.18)), lathe(x + 0.2, z + 1.02, F - 0.06, F + 0.32, (t) => 0.15 - 0.03 * t),
    box(x + 0.2, F + 0.56, z + 1.24, 0.21, 0.2, 0.08, 0.05)), around(x + 0.2, F + 0.4, z + 1.05, 0.32, 0.45, 0.42), 0.026, { color: C.pink, gloss: 0.8 });
  const dome = (cx: number, cz: number, h: number): void =>
    add(ellipsoid(cx, F + h, cz, 0.17, 0.08, 0.17), around(cx, F + h, cz, 0.22, 0.12), 0.024, { color: '#ffe2b0', lampGlow: 0.9 });
  dome(x, z, BATH.h - 0.02);
  dome(0, -6.6, 2.1);
  dome(NOOK.x, NOOK.z, NOOK.h - 0.01);
};

const outside = (): void => {
  const stone = displace(cylinder(0, -0.05, 9.75, 2.0, 0.12, 0.05), (x, _y, z) => 0.012 * Math.sin(Math.atan2(z - 9.75, x) * 5));
  add(both(stone, (_x, _y, z) => 9.2 - z), [-2.3, -0.3, 9.1, 2.3, 0.1, 12], 0.05, { color: C.stone, pattern: 6 });
  // Door surround, painted.
  const frame: Sdf = (x, y, z) => {
    const r = 0.05;
    const band = Math.max(-vault(x, y, 0.72, 2.0, 2.6), vault(x, y, 1.06, 2.32, 2.6)) + r;
    const deep = Math.abs(z - DOOR_Z - 0.07) - 0.09 + r, low = -0.08 - y + r;
    return Math.hypot(Math.max(band, 0), Math.max(deep, 0), Math.max(low, 0)) + Math.min(Math.max(band, deep, low), 0) - r;
  };
  add(frame, [-1.15, -0.15, 8.1, 1.15, 2.45, 8.7], 0.026, { color: C.white, gloss: 0.3 });
  // Two round windows. From a distance they do something to the front of the hill.
  for (const s of [-1, 1]) {
    const x = 4.5 * s, y = 1.45, z = 8.5;
    add(cut(cylinderZ(x, y, z - 1.3, 0.86, 1.5, 0.14), cylinderZ(x, y, z + 0.2, 0.62, 0.25, 0.03), 0.04), around(x, y, z - 1, 1.0, 1.0, 1.9), 0.05, { color: C.cream });
    add(torusZ(x, y, z + 0.17, 0.68, 0.085), around(x, y, z + 0.17, 0.85, 0.85, 0.14), 0.034, { color: C.tomato, gloss: 0.4 });
    add(cylinderZ(x, y, z - 0.02, 0.64, 0.03, 0.01), around(x, y, z - 0.02, 0.7, 0.7, 0.08), 0.03, { color: '#26323f', gloss: 1, pattern: 7 });
    add(union(limb(x, y - 0.62, z + 0.05, x, y + 0.62, z + 0.05, 0.03), limb(x - 0.62, y, z + 0.05, x + 0.62, y, z + 0.05, 0.03)), around(x, y, z + 0.05, 0.7, 0.7, 0.08), 0.025, { color: C.white });
  }
  // Chimney and the skylight's glass.
  const cy = moundHeight(4.6, -3.2);
  add(cut(lathe(4.6, -3.2, cy - 0.8, cy + 1.25, (t) => 0.42 - 0.1 * t + 0.12 * Math.exp(-(((t - 0.97) / 0.06) ** 2)), 0.06), cylinder(4.6, cy + 1.2, -3.2, 0.2, 0.4, 0.01)),
    around(4.6, cy + 0.2, -3.2, 0.6, 1.2), 0.045, { color: C.cream });
  const sy = moundHeight(0, LIVING.z);
  add(torusY(0, sy + 0.02, LIVING.z, 0.86, 0.13), around(0, sy, LIVING.z, 1.05, 0.2), 0.04, { color: C.white });
  add(ellipsoid(0, sy, LIVING.z, 0.84, 0.5, 0.84), around(0, sy + 0.2, LIVING.z, 0.9, 0.5), 0.06, { color: '#9fd0f2', gloss: 1 });
};

// ---------------------------------------------------------------- moving parts

export const leaf = (w: number, h: number, thick: number): Sdf => (x, y, z) =>
  Math.hypot(Math.max(vault(x, y, w, h, 2.6) + 0.02, 0), Math.max(Math.abs(z) - thick + 0.02, 0), Math.max(0.032 - y, 0))
    + Math.min(Math.max(vault(x, y, w, h, 2.6) + 0.02, Math.abs(z) - thick + 0.02, 0.032 - y), 0) - 0.02;

const frontDoor = (): Mesh => {
  const at = (s: Sdf): Sdf => move(s, 0, 0, DOOR_Z - 0.06);
  const b: Bounds = [-0.85, -0.05, DOOR_Z - 0.25, 0.85, 2.15, DOOR_Z + 0.15];
  return merge(
    meshSdf(at(cut(leaf(0.73, 2.01, 0.035), cylinderZ(0, 1.45, 0, 0.2, 0.2, 0))), b, 0.022, { color: C.tomato, gloss: 0.5, pattern: 8 }),
    meshSdf(at(torusZ(0, 1.45, 0, 0.215, 0.045)), b, 0.022, { color: C.butter, gloss: 0.6 }),
    meshSdf(at(cylinderZ(0, 1.45, 0, 0.2, 0.012, 0.005)), b, 0.022, { color: '#7f9db0', gloss: 1 }),
    meshSdf(at(union(sphere(0.5, 0.98, 0.09, 0.055), sphere(0.5, 0.98, -0.09, 0.055), limb(0.5, 0.98, -0.09, 0.5, 0.98, 0.09, 0.02))), b, 0.018, { color: C.butter, gloss: 0.9 }),
  );
};

const BED_DOOR = { x: -4.72, z: -1.7 };
const bedroomDoor = (): Mesh => {
  const at = (s: Sdf): Sdf => place(s, BED_DOOR.x, BED_DOOR.z, Math.PI / 2);
  const b = around(BED_DOOR.x, F + 1, BED_DOOR.z, 0.2, 1.15, 0.7);
  return merge(
    meshSdf(at(leaf(0.54, 1.98, 0.03)), b, 0.022, { color: C.lilac, pattern: 8, gloss: 0.3 }),
    meshSdf(at(union(sphere(0.37, 0.95, 0.08, 0.045), sphere(0.37, 0.95, -0.08, 0.045), limb(0.37, 0.95, -0.08, 0.37, 0.95, 0.08, 0.016))), b, 0.016, { color: C.butter, gloss: 0.9 }),
  );
};

/** The door at the end of the hall. */
const SMALL_DOOR_Z = -9.6;
const smallDoor = (): Mesh => {
  const at = (s: Sdf): Sdf => place(s, 0, SMALL_DOOR_Z, 0);
  const b = around(0, F + 0.6, SMALL_DOOR_Z, 0.65, 0.7, 0.25);
  return merge(
    meshSdf(at(leaf(0.56, 1.2, 0.04)), b, 0.022, { color: C.sky, pattern: 8, gloss: 0.3 }),
    meshSdf(at(union(sphere(0.34, 0.57, 0.08, 0.04), sphere(0.34, 0.57, -0.08, 0.04), limb(0.34, 0.57, -0.08, 0.34, 0.57, 0.08, 0.015))), b, 0.014, { color: C.butter, gloss: 0.9 }),
  );
};

/** One chair, the size of the door, turned to face it. */
const nook = (): void => {
  const size = 0.6, z = NOOK.z - 0.55;
  const small: Sdf = (x, y, dz) => chairShape(x / size, y / size, dz / size) * size;
  add(place(small, NOOK.x, z, 0), around(NOOK.x, F + 0.3, z, 0.2, 0.34), 0.014, { color: C.sky });
  // The frame of the hatch covers the seam between this house and the passage behind it.
  const ring = (inner: number, x0: number, x1: number): Sdf => (x, y, z) => Math.max(
    vault(z - NOOK.z, y - F, 0.76, 1.37, 2.8), -vault(z - NOOK.z, y - F, inner, inner + 0.6, 2.8), x0 - x, x - x1, F - 0.03 - y);
  add(union(ring(0.62, 1.34, 1.56), ring(0.565, 1.34, 1.43), box(1.45, F - 0.02, NOOK.z, 0.11, 0.035, 0.66, 0.012)),
    [1.28, F - 0.08, NOOK.z - 0.82, 1.62, F + 1.43, NOOK.z + 0.82], 0.03, { color: C.white });
};

const secondPlace = (): Mesh => merge(
  meshSdf(place(chairShape, TABLE.x, TABLE.z - 0.72, 0), around(TABLE.x, F + 0.5, TABLE.z - 0.72, 0.3, 0.55), 0.021, { color: C.wood }),
  ...settingShapes(-0.33).map(([s, b, c, l]) => meshSdf(s, b, c, l)),
);

export interface BurrowParts { nodes: GlbNode[]; anchors: Record<string, [number, number, number]> }

export const buildBurrow = (): BurrowParts => {
  livingRoom(); kitchen(); bedroom(); bathroom(); nook();
  const inside = merge(...pieces.map((p) => meshSdf(p.sdf, p.bounds, p.cell, p.look)));
  pieces.length = 0;
  outside();
  const fittings = merge(...pieces.map((p) => meshSdf(p.sdf, p.bounds, p.cell, p.look)));
  const tv = ring(LIVING, 3.3, 45), clock = ring(LIVING, 3.45, 315), fridge = ring(KITCHEN, 2.12, 42);
  return {
    nodes: [
      { name: 'shell', mesh: shell(), error: 0.012 },
      { name: 'furniture', mesh: inside, error: 0.0025 },
      { name: 'fittings', mesh: fittings, error: 0.005 },
      { name: 'front_door', mesh: frontDoor(), error: 0.002, pivot: [-0.72, 0, DOOR_Z - 0.06] },
      { name: 'bedroom_door', mesh: bedroomDoor(), error: 0.002, pivot: [BED_DOOR.x, F, BED_DOOR.z + 0.54] },
      { name: 'small_door', mesh: smallDoor(), error: 0.002, pivot: [-0.54, F, SMALL_DOOR_Z] },
      { name: 'second_place', mesh: secondPlace(), error: 0.002 },
      { name: 'tv_screen', mesh: tvScreen() },
    ],
    anchors: {
      tv: [tv.x, F + 0.86, tv.z], clock: [clock.x, F + 1.05, clock.z], fridge: [fridge.x, F + 0.7, fridge.z],
      table: [TABLE.x, tableTop, TABLE.z],
    },
  };
};

/** Light sources for the baker, in burrow space. */
export const LAMPS: { p: [number, number, number]; power: number; r: number }[] = [
  { p: [ring(LIVING, 3.35, 150).x, F + 1.5, ring(LIVING, 3.35, 150).z], power: 2.6, r: 0.24 },
  { p: [TABLE.x, F + 1.66, TABLE.z], power: 1.9, r: 0.1 },
  { p: [BEDROOM.x - 0.95, F + 0.72, BEDROOM.z + 1.75], power: 1.3, r: 0.15 },
  { p: [BATH.x, F + BATH.h - 0.18, BATH.z], power: 1.5, r: 0.15 },
  { p: [0, F + 1.95, -6.6], power: 1.0, r: 0.15 },
  { p: [NOOK.x, F + NOOK.h - 0.17, NOOK.z], power: 0.22, r: 0.12 },
];
export const SKYLIGHT = { p: [0, F + LIVING.h - 0.12, LIVING.z] as [number, number, number], r: 0.7, power: 23 };
export const TV_LIGHT = { p: [ring(LIVING, 2.95, 45).x, F + 0.86, ring(LIVING, 2.95, 45).z] as [number, number, number], power: 1.6, r: 0.25 };
export const WINDOWS: { p: [number, number, number]; power: number; r: number }[] = [
  { p: [ring(KITCHEN, 2.25, -48).x, F + 1.45, ring(KITCHEN, 2.25, -48).z], power: 1.4, r: 0.35 },
  { p: [ring(BEDROOM, 2.25, 180).x, F + 1.45, ring(BEDROOM, 2.25, 180).z], power: 1.4, r: 0.35 },
];
