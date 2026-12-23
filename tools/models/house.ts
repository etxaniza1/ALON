import { HOUSE, PICTURES, ROOMS, STAIRS, WAYS_OUT, WINDOWS, rampHeight, type HouseRoom } from '../../src/world/hills/houseSite.ts';
import { around, chairShape, place } from './burrow.ts';
import type { GlbNode } from './glb.ts';
import { letter } from './landmarks.ts';
import { emptyMesh, filterTriangles, merge, meshSdf, type Bounds, type Look, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import { bloom, silhouette, smallChair } from './places.ts';
import {
  blend, both, box, cut, cylinder, cylinderZ, displace, ellipsoid, lathe, limb, move, sphere, swept, torusY, torusZ, union, vault, type Sdf,
} from './sdf.ts';

const { floor: F, ceiling: TOP, cellar: LOW, cellarTop, x: X, back: BACK, front: FRONT, ridge, slope, doorZ, doorHalf, doorHeight } = HOUSE;
const DEEP = Math.hypot(1, slope);

/** A box from one corner to the other. */
const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.006): Sdf =>
  box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, r);
const inRoom = (id: HouseRoom, y0: number, y1: number): Sdf => { const [x0, x1, z0, z1] = ROOMS[id]; return span(x0, x1, y0, y1, z0, z1); };

// ---------------------------------------------------------------- walls

const { door: DOOR, hatch: HATCH } = WAYS_OUT;
const ROOF_OUT = 0.45;

/** The hole a window makes, and what lies in it, turned to its wall. `d` is towards the outside. */
const inWall = (w: (typeof WINDOWS)[number], make: (along: number) => Sdf): { sdf: Sdf; bounds: Bounds } => {
  const s = make(0), out = w.side === 'front' ? FRONT : w.side === 'back' ? -BACK : X, y = (w.y0 + w.y1) / 2;
  const at: Sdf = w.side === 'front' ? (x, yy, z) => s(x - w.at, yy, z - out) : w.side === 'back' ? (x, yy, z) => s(-(x - w.at), yy, -z - out)
    : w.side === 'east' ? (x, yy, z) => s(-(z - w.at), yy, x - out) : (x, yy, z) => s(z - w.at, yy, -x - out);
  const n = w.half + 0.4, [cx, cz] = w.side === 'front' ? [w.at, FRONT] : w.side === 'back' ? [w.at, BACK] : w.side === 'east' ? [X, w.at] : [-X, w.at], flat = w.side === 'front' || w.side === 'back';
  return { sdf: at, bounds: around(cx, y, cz, flat ? n : 0.5, (w.y1 - w.y0) / 2 + 0.3, flat ? 0.5 : n) };
};

const below = union(
  inRoom('cellar', LOW, cellarTop),
  // From the foot of the stairs.
  span(4.32, 5.15, LOW, LOW + 2.02, -4.2, -3.4),
  (x, y, z) => Math.max(vault(z - DOOR.z, y - LOW, 0.95, 2.2, 2.8), DOOR.x - 0.12 - x, x - DOOR.x - 0.1),
  (x, y, z) => Math.max(vault(z - HATCH.z, y - LOW, 0.64, 1.26, 2.8), 5.1 - x, x - HATCH.x),
  swept([HATCH.x - 0.02, LOW, HATCH.z + 0.6], [0, -1], 1.45, 0.6, 1.2),
);
/** Nothing goes under the floor. */
const cellarRooms: Sdf = (x, y, z) => Math.max(below(x, y, z), LOW - y);
const well: Sdf = (x, y, z) => Math.max(inRoom('stairs', LOW - 0.02, TOP)(x, y, z), (x < 0.97 ? F : Math.max(LOW, rampHeight(x) - 0.3)) - y);
const cavity = union(
  inRoom('living', F, TOP), inRoom('kitchen', F, TOP), inRoom('hall', F, TOP), inRoom('bedroom', F, TOP), inRoom('bathroom', F, TOP), well, cellarRooms,
  span(1.1, 1.5, F, F + 2.15, 0.7, 2.5), span(-0.42, 0.52, F, F + 2.05, -0.6, -0.2),
  span(-0.9, -0.5, F, F + 2.02, -1.57, -0.73), span(0.6, 1, F, F + 2.02, -1.5, -0.7), span(0.6, 1, F, F + 2.02, -4.87, -4.03),
  span(-doorHalf - 0.02, doorHalf + 0.02, F, F + doorHeight + 0.02, 3.8, 4.4),
);
const holes = union(...WINDOWS.map((w) => inWall(w, () => span(-w.half, w.half, w.y0, w.y1, -0.6, 0.3)).sdf));
const body: Sdf = (x, y, z) => Math.max(Math.abs(x) - X, z - FRONT, BACK - z, -0.4 - y, (y - ridge + slope * Math.abs(x)) / DEEP);

const shell = (): Mesh => {
  const solid: Sdf = (x, y, z) => Math.max(-cavity(x, y, z), -holes(x, y, z), Math.min(body(x, y, z), Math.max(Math.min(cellarRooms(x, y, z), well(x, y, z)) - 0.3, y + 0.1)));
  const m = meshSdf(solid, [-5.65, LOW - 0.35, -5.45, 5.95, ridge + 0.2, 4.45], 0.1, { color: '#ffffff', pattern: 1 });
  return filterTriangles(m, (x, y, z) => {
    // Both ways out go on in another model.
    if (x < DOOR.x - 0.07 && y < cellarTop && Math.abs(z - DOOR.z) < 1.05) return false;
    if (x > HATCH.x - 0.05 && y < LOW + 1.4 && Math.abs(z - HATCH.z) < 0.7) return false;
    return y > -0.2 || cavity(x, y, z) < 0.06;
  });
};

const roof = (): Mesh => {
  const under: Sdf = (x, y) => (y - ridge + slope * Math.abs(x)) / DEEP;
  const slab: Sdf = (x, y, z) => Math.max(-under(x, y, z) - 0.02, under(x, y, z) - 0.15, Math.abs(x) - X - ROOF_OUT, z - FRONT - ROOF_OUT, BACK - ROOF_OUT - z);
  return meshSdf(slab, [-6, 2.4, -5.8, 6, 7.2, 4.8], 0.1, { color: '#9c4636', pattern: 13 });
};

/** Treads, drawn only: what is walked on is a slope through the middle of them. */
const stairs = (): Mesh => {
  const { from, to, steps } = STAIRS, run = (to - from) / steps, rise = (F - LOW) / steps, [, , z0, z1] = ROOMS.stairs;
  const treads = Array.from({ length: steps - 1 }, (_, i) => {
    const x = 1 + i * run, y = F - (i + 1) * rise;
    return union(span(x - 0.03, x + run + 0.02, y - 0.045, y, z0 - 0.02, z1 + 0.02, 0.012), span(x + run - 0.03, x + run, y - rise, y - 0.03, z0 - 0.02, z1 + 0.02));
  });
  return meshSdf(union(...treads), [0.9, LOW - 0.1, z0 - 0.05, to + 0.4, F + 0.05, z1 + 0.05], 0.045, { color: C.wood, pattern: 8 });
};

const quad = (...p: [number, number, number][]): Mesh => {
  const m = emptyMesh();
  for (const v of p) { m.position.push(...v); m.normal.push(0, 1, 0); m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 0); }
  m.index.push(0, 1, 2, 0, 2, 3);
  return m;
};
const ramp = (): Mesh => { const { from, to } = STAIRS, [, , z0, z1] = ROOMS.stairs; return quad([from, F, z0], [from, F, z1], [to + 0.1, LOW, z1], [to + 0.1, LOW, z0]); };
/** Nobody climbs out of a window. */
const panes = (): Mesh => merge(...WINDOWS.map((w) => {
  const a = w.at - w.half - 0.05, b = w.at + w.half + 0.05, { y0, y1 } = w;
  if (w.side === 'front' || w.side === 'back') { const z = w.side === 'front' ? FRONT - 0.12 : BACK + 0.12; return quad([a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]); }
  const x = w.side === 'east' ? X - 0.12 : -X + 0.12;
  return quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
}));

// ---------------------------------------------------------------- what is in it

interface Piece { sdf: Sdf; bounds: Bounds; cell: number; look: Look }
let pieces: Piece[] = [];
const add = (sdf: Sdf, bounds: Bounds, cell: number, look: Look): void => { pieces.push({ sdf, bounds, cell, look }); };
const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: Look, r = 0.015, cell = 0.05): void =>
  add(span(x0, x1, y0, y1, z0, z1, r), [x0 - 0.06, y0 - 0.06, z0 - 0.06, x1 + 0.06, y1 + 0.06, z1 + 0.06], cell, look);
const gather = (): Mesh => { const m = merge(...pieces.map((p) => meshSdf(p.sdf, p.bounds, p.cell, p.look))); pieces = []; return m; };

const STEEL = '#c9ced6', GLOW = '#ffe2b0';
const TV = { x: -3.3, z: 0.12 }, SOFA = { x: -3.3, z: 2.85 }, LAMP = { x: -4.72, z: 3.5 }, CLOCK = { x: -1.45, z: -0.06 };
const TABLE = { x: 2.95, z: 2.55 }, tableTop = F + 0.74, FRIDGE = { x: 1.95, z: 0.08 };
const BED = { x: -4.5, z: -3.78 }, NIGHT = { x: -3.55, z: -4.62 };

const living = (): void => {
  const tv = (s: Sdf): Sdf => move(s, TV.x, F, TV.z);
  add(tv(box(0, 0.21, -0.04, 0.72, 0.21, 0.28, 0.03)), around(TV.x, F + 0.2, TV.z, 0.8, 0.3, 0.4), 0.035, { color: C.wood });
  const face: Sdf = (x, y) => ((Math.abs(x) / 0.38) ** 4 + (Math.abs(y - 0.86) / 0.29) ** 4) ** 0.25 * 0.3 - 0.3;
  add(tv(cut(blend(0.08, box(0, 0.86, -0.12, 0.42, 0.34, 0.24, 0.12), box(0, 0.86, 0.1, 0.54, 0.43, 0.14, 0.07)), both(face, (_x, _y, z) => 0.17 - z), 0.03)),
    around(TV.x, F + 0.86, TV.z, 0.62, 0.52, 0.46), 0.028, { color: C.cream, gloss: 0.5 });
  add(tv(both(face, box(0, 0.86, 0.13, 0.5, 0.4, 0.035, 0.02))), around(TV.x, F + 0.86, TV.z + 0.1, 0.5, 0.4, 0.15), 0.02, { color: C.ink, gloss: 0.8 });
  add(tv(union(sphere(0.45, 0.72, 0.235, 0.028), sphere(0.45, 0.62, 0.235, 0.028))), around(TV.x + 0.45, F + 0.67, TV.z + 0.235, 0.06, 0.12, 0.06), 0.012, { color: C.ink, gloss: 0.6 });
  add(tv(union(limb(0, 1.28, -0.1, -0.24, 1.7, -0.14, 0.011), limb(0, 1.28, -0.1, 0.24, 1.7, -0.14, 0.011))), around(TV.x, F + 1.5, TV.z - 0.1, 0.36, 0.3, 0.12), 0.015, { color: STEEL });

  // With its back to the window. The middle cushion is worn down.
  const sofa = (s: Sdf): Sdf => place(s, SOFA.x, SOFA.z, Math.PI, F), sb = around(SOFA.x, F + 0.45, SOFA.z, 1.25, 0.6, 0.6);
  add(sofa(union(box(0, 0.2, 0, 1.08, 0.14, 0.42, 0.06), box(0, 0.5, -0.34, 1.08, 0.36, 0.14, 0.1), box(-1.04, 0.36, 0, 0.13, 0.29, 0.44, 0.09), box(1.04, 0.36, 0, 0.13, 0.29, 0.44, 0.09))), sb, 0.045, { color: C.tomato });
  const cushion = (x: number, y: number): Sdf => box(x, y, 0.08, 0.295, 0.085, 0.36, 0.07);
  add(sofa(union(cushion(-0.6, 0.41), cushion(0, 0.37), cushion(0.6, 0.41))), sb, 0.04, { color: C.coral });

  add(span(-4.6, -2, F - 0.02, F + 0.018, 0.85, 2.3, 0.012), [-4.7, F - 0.06, 0.75, -1.9, F + 0.06, 2.4], 0.04, { color: C.butter, pattern: 2 });
  const t = { x: -3.3, z: 1.62 };
  add(union(box(t.x, F + 0.37, t.z, 0.5, 0.022, 0.28, 0.015), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => limb(t.x + a * 0.42, F + 0.36, t.z + b * 0.2, t.x + a * 0.45, F, t.z + b * 0.23, 0.02)))),
    around(t.x, F + 0.2, t.z, 0.56, 0.25, 0.34), 0.026, { color: C.wood });
  add(cut(lathe(t.x + 0.22, t.z, F + 0.39, F + 0.51, (h) => 0.03 + 0.008 * h), cylinder(t.x + 0.22, F + 0.49, t.z, 0.027, 0.06, 0.005)), around(t.x + 0.22, F + 0.45, t.z, 0.05, 0.08), 0.007, { color: C.sky, gloss: 0.9 });

  add(blend(0.03, cylinder(LAMP.x, F + 0.02, LAMP.z, 0.16, 0.02, 0.015), limb(LAMP.x, F, LAMP.z, LAMP.x, F + 1.4, LAMP.z, 0.016)), around(LAMP.x, F + 0.7, LAMP.z, 0.2, 0.75), 0.022, { color: STEEL, gloss: 0.6 });
  add(cut(lathe(LAMP.x, LAMP.z, F + 1.32, F + 1.62, (h) => 0.24 - 0.09 * h), cylinder(LAMP.x, F + 1.3, LAMP.z, 0.12, 0.25, 0.01)), around(LAMP.x, F + 1.47, LAMP.z, 0.28, 0.2), 0.022, { color: GLOW, lampGlow: 0.9 });

  // By the door. The coat is far too small for whoever uses the sofa.
  const k = { x: 0.88, z: 3.64 };
  add(blend(0.04, lathe(k.x, k.z, F - 0.04, F + 0.05, () => 0.17), limb(k.x, F, k.z, k.x, F + 1.65, k.z, 0.022), limb(k.x, F + 1.5, k.z, k.x - 0.17, F + 1.6, k.z, 0.016), limb(k.x, F + 1.5, k.z, k.x + 0.17, F + 1.6, k.z, 0.016)),
    around(k.x, F + 0.85, k.z, 0.26, 0.92), 0.022, { color: C.wood });
  add(place(blend(0.09, (x, y, z) => ellipsoid(0, 0.72, 0, 0.19 + 0.16 * Math.max(0, 1.1 - y), 0.42, 0.11)(x, y, z), limb(-0.13, 1.02, 0, -0.25, 0.62, 0.03, 0.065, 0.055),
    limb(0.13, 1.02, 0, 0.24, 0.6, 0.03, 0.065, 0.055), ellipsoid(0, 1.15, -0.04, 0.12, 0.15, 0.1)), k.x, k.z - 0.16, Math.PI, F + 0.1), around(k.x, F + 0.9, k.z - 0.14, 0.42, 0.6, 0.3), 0.026, { color: C.butter, gloss: 0.5 });

  // A low bookcase with a few toys left on it, and a clock with hands but no numerals.
  const q = CLOCK, c = (s: Sdf): Sdf => move(s, q.x, F, q.z);
  add(c(cut(box(0, 0.4, 0, 0.6, 0.4, 0.2, 0.02), union(box(-0.29, 0.42, 0.12, 0.26, 0.3, 0.24, 0.01), box(0.29, 0.42, 0.12, 0.26, 0.3, 0.24, 0.01)))), around(q.x, F + 0.4, q.z, 0.68, 0.48, 0.28), 0.035, { color: C.white });
  ([[-0.42, 0.205, C.tomato], [-0.22, 0.205, C.sky], [-0.33, 0.375, C.butter]] as const).forEach(([dx, dy, color]) => add(c(box(dx, dy, 0.05, 0.08, 0.08, 0.08, 0.012)), around(q.x + dx, F + dy, q.z + 0.05, 0.12), 0.02, { color }));
  add(c(union(torusY(0.3, 0.165, 0.05, 0.11, 0.04), torusY(0.3, 0.24, 0.05, 0.085, 0.036), torusY(0.3, 0.305, 0.05, 0.06, 0.032), sphere(0.3, 0.37, 0.05, 0.045))), around(q.x + 0.3, F + 0.26, q.z + 0.05, 0.18, 0.18), 0.018, { color: C.lilac });
  add(c(blend(0.05, ellipsoid(0.15, 1.02, -0.03, 0.22, 0.23, 0.08), box(0.15, 0.825, -0.03, 0.24, 0.03, 0.09, 0.02))), around(q.x + 0.15, F + 1.02, q.z, 0.3, 0.3, 0.16), 0.022, { color: C.wood });
  add(c(cylinderZ(0.15, 1.04, 0.045, 0.155, 0.012, 0.008)), around(q.x + 0.15, F + 1.04, q.z + 0.05, 0.2, 0.2, 0.05), 0.014, { color: C.white });
  add(c(union(limb(0.15, 1.04, 0.063, 0.15, 1.155, 0.063, 0.007), limb(0.15, 1.04, 0.063, 0.22, 0.99, 0.063, 0.009))), around(q.x + 0.17, F + 1.07, q.z + 0.06, 0.1, 0.12, 0.03), 0.007, { color: C.ink });
};

/** A place laid at the table, `dz` from its middle. */
const setting = (dz: number): Mesh[] => {
  const { x } = TABLE, z = TABLE.z + dz, y = tableTop;
  return [
    meshSdf(lathe(x, z, y + 0.002, y + 0.022, (t) => 0.07 + 0.05 * t, 0.004), around(x, y + 0.012, z, 0.15, 0.03), 0.01, { color: C.white, gloss: 0.8 }),
    meshSdf(blend(0.01, cut(lathe(x + 0.19, z, y, y + 0.085, () => 0.038), cylinder(x + 0.19, y + 0.07, z, 0.032, 0.06, 0.003)), torusZ(x + 0.24, y + 0.045, z, 0.022, 0.007)), around(x + 0.2, y + 0.045, z, 0.08), 0.007, { color: C.tomato, gloss: 0.7 }),
    meshSdf(limb(x - 0.17, y + 0.008, z - 0.07, x - 0.17, y + 0.008, z + 0.08, 0.007), around(x - 0.17, y, z, 0.02, 0.03, 0.1), 0.006, { color: STEEL, gloss: 1 }),
  ];
};

const kitchen = (): void => {
  // Along the back wall and round the corner under the window.
  const run = union(span(2.45, 5.15, F, F + 0.86, -0.3, 0.3, 0.02), span(4.55, 5.15, F, F + 0.86, -0.3, 3.1, 0.02)), kb: Bounds = [2.35, F - 0.05, -0.36, 5.2, F + 1, 3.2];
  const seams = union(...[3.05, 3.65, 4.25].map((x) => span(x - 0.008, x + 0.008, F + 0.1, F + 0.82, 0.28, 0.4)), ...[0.95, 1.5, 2.1, 2.6].map((z) => span(4.4, 4.57, F + 0.1, F + 0.82, z - 0.008, z + 0.008)), span(2.4, 5.2, F - 0.1, F + 0.09, 0.24, 0.4), span(4.4, 4.61, F - 0.1, F + 0.09, -0.3, 3.2));
  add(cut(run, seams), kb, 0.045, { color: C.mint });
  add(cut(union(span(2.42, 5.15, F + 0.86, F + 0.9, -0.3, 0.33, 0.01), span(4.52, 5.15, F + 0.86, F + 0.9, -0.3, 3.13, 0.01)), box(4.84, F + 0.86, 1.8, 0.2, 0.12, 0.3, 0.04)), kb, 0.03, { color: C.white, gloss: 0.6 });
  add(cut(box(4.84, F + 0.83, 1.8, 0.22, 0.09, 0.32, 0.04), box(4.84, F + 0.87, 1.8, 0.2, 0.11, 0.3, 0.05)), around(4.84, F + 0.83, 1.8, 0.28, 0.14, 0.38), 0.024, { color: STEEL, gloss: 0.9 });
  add(blend(0.03, limb(5.06, F + 0.88, 1.8, 5.06, F + 1.13, 1.8, 0.016), limb(5.06, F + 1.13, 1.8, 4.88, F + 1.1, 1.8, 0.014)), around(5, F + 1, 1.8, 0.18, 0.2, 0.06), 0.014, { color: STEEL, gloss: 1 });
  add(union(...[3.32, 3.62].flatMap((x) => [torusY(x, F + 0.91, 0.02, 0.09, 0.014)])), around(3.47, F + 0.91, 0.02, 0.32, 0.05, 0.14), 0.012, { color: C.ink });
  add(blend(0.03, lathe(3.62, 0.02, F + 0.925, F + 1.08, (t) => 0.11 - 0.05 * t * t), sphere(3.62, F + 1.11, 0.02, 0.022), limb(3.7, F + 0.99, 0.02, 3.79, F + 1.06, 0.02, 0.018, 0.012)), around(3.64, F + 1.02, 0.02, 0.2, 0.14), 0.014, { color: C.butter, gloss: 0.8 });
  block(2.9, 4.6, F + 1.5, F + 2.15, -0.3, 0.02, { color: C.mint }, 0.02);
  add(cut(box(FRIDGE.x, F + 0.8, FRIDGE.z, 0.34, 0.8, 0.34, 0.09), box(FRIDGE.x, F + 1.08, FRIDGE.z + 0.34, 0.5, 0.01, 0.05, 0.004)), around(FRIDGE.x, F + 0.8, FRIDGE.z, 0.42, 0.88), 0.04, { color: C.pink, gloss: 0.7 });
  add(union(limb(FRIDGE.x + 0.25, F + 1.16, 0.45, FRIDGE.x + 0.25, F + 1.36, 0.45, 0.014), limb(FRIDGE.x + 0.25, F + 0.72, 0.45, FRIDGE.x + 0.25, F + 0.98, 0.45, 0.014)), around(FRIDGE.x + 0.25, F + 1.04, 0.45, 0.05, 0.4), 0.014, { color: STEEL, gloss: 1 });

  add(union(box(TABLE.x, tableTop - 0.02, TABLE.z, 0.62, 0.02, 0.48, 0.015), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(TABLE.x + a * 0.55, F + 0.35, TABLE.z + b * 0.41, 0.03, 0.36, 0.03, 0.008)))), around(TABLE.x, F + 0.38, TABLE.z, 0.7, 0.44, 0.56), 0.03, { color: C.white, gloss: 0.3 });
  add(place(chairShape, TABLE.x, TABLE.z + 0.72, Math.PI, F), around(TABLE.x, F + 0.5, TABLE.z + 0.72, 0.3, 0.55), 0.021, { color: C.wood });
  add(limb(TABLE.x, F + 1.95, TABLE.z, TABLE.x, TOP, TABLE.z, 0.01), around(TABLE.x, F + 2.25, TABLE.z, 0.05, 0.4), 0.013, { color: C.ink });
  add(cut(lathe(TABLE.x, TABLE.z, F + 1.72, F + 1.97, (t) => 0.25 * Math.sqrt(1 - t * t * 0.9)), ellipsoid(TABLE.x, F + 1.7, TABLE.z, 0.21, 0.2, 0.21)), around(TABLE.x, F + 1.84, TABLE.z, 0.32, 0.2), 0.024, { color: C.tomato, gloss: 0.5 });
  add(sphere(TABLE.x, F + 1.76, TABLE.z, 0.07), around(TABLE.x, F + 1.76, TABLE.z, 0.1), 0.02, { color: GLOW, lampGlow: 1 });
};

const bedroom = (): void => {
  const { x, z } = BED, bb = around(x, F + 0.45, z, 0.62, 0.6, 1.15);
  add(union(box(x, F + 0.26, z, 0.5, 0.07, 1.02, 0.02), box(x, F + 0.5, z - 1.04, 0.52, 0.5, 0.035, 0.02), box(x, F + 0.33, z + 1.04, 0.52, 0.33, 0.035, 0.02)), bb, 0.035, { color: C.wood });
  // The blanket is raised along the middle, as if someone small were under it. There is nobody.
  add(displace(box(x, F + 0.42, z + 0.18, 0.52, 0.1, 0.82, 0.08), (px, _y, pz) => -0.1 * Math.exp(-(((px - x) / 0.2) ** 2) - ((pz - z - 0.2) / 0.5) ** 2) - 0.006 * Math.sin(px * 19 + pz * 7)), bb, 0.035, { color: C.lilac, pattern: 4 });
  add(ellipsoid(x, F + 0.47, z - 0.78, 0.35, 0.1, 0.19), bb, 0.035, { color: C.white });
  block(NIGHT.x - 0.22, NIGHT.x + 0.22, F, F + 0.48, NIGHT.z - 0.2, NIGHT.z + 0.2, { color: C.white }, 0.02, 0.035);
  add(sphere(NIGHT.x, F + 0.32, NIGHT.z + 0.215, 0.02), around(NIGHT.x, F + 0.32, NIGHT.z + 0.215, 0.04), 0.01, { color: C.wood });
  add(lathe(NIGHT.x - 0.08, NIGHT.z - 0.06, F + 0.48, F + 0.6, (h) => 0.06 - 0.035 * h), around(NIGHT.x - 0.08, F + 0.54, NIGHT.z - 0.06, 0.1), 0.016, { color: C.wood });
  add(cut(lathe(NIGHT.x - 0.08, NIGHT.z - 0.06, F + 0.6, F + 0.78, (h) => 0.12 - 0.05 * h), cylinder(NIGHT.x - 0.08, F + 0.58, NIGHT.z - 0.06, 0.05, 0.12, 0.01)), around(NIGHT.x - 0.08, F + 0.69, NIGHT.z - 0.06, 0.15), 0.018, { color: GLOW, lampGlow: 0.9 });
  // A chair placed to watch the bed.
  add(place(chairShape, -2.55, -3.1, Math.atan2(x + 2.55, z + 3.1), F), around(-2.55, F + 0.5, -3.1, 0.35, 0.55), 0.021, { color: C.sky });
  add(union(box(-1.35, F + 0.2, -4.6, 0.42, 0.2, 0.25, 0.03), box(-1.35, F + 0.425, -4.6, 0.44, 0.03, 0.27, 0.02)), around(-1.35, F + 0.25, -4.6, 0.55, 0.32, 0.36), 0.032, { color: C.butter });
  add(sphere(-1.3, F + 0.61, -4.6, 0.155), around(-1.3, F + 0.61, -4.6, 0.2), 0.026, { color: C.tomato, pattern: 5, gloss: 0.4 });
};

const bathroom = (): void => {
  add(cut(box(4.77, F + 0.29, -2.1, 0.36, 0.29, 0.85, 0.1), box(4.77, F + 0.42, -2.1, 0.29, 0.3, 0.77, 0.12), 0.03), around(4.77, F + 0.3, -2.1, 0.44, 0.36, 0.95), 0.032, { color: C.white, gloss: 0.9 });
  add(blend(0.03, limb(4.77, F + 0.55, -1.31, 4.77, F + 0.78, -1.31, 0.016), limb(4.77, F + 0.78, -1.31, 4.77, F + 0.75, -1.5, 0.014)), around(4.77, F + 0.67, -1.4, 0.06, 0.18, 0.18), 0.014, { color: STEEL, gloss: 1 });
  const s = { x: 2.9, z: -3.45 };
  add(blend(0.04, cut(box(s.x, F + 0.8, s.z, 0.28, 0.09, 0.22, 0.06), ellipsoid(s.x, F + 0.93, s.z + 0.03, 0.21, 0.14, 0.15)), lathe(s.x, s.z - 0.06, F - 0.04, F + 0.76, (t) => 0.12 - 0.05 * t)), around(s.x, F + 0.45, s.z, 0.36, 0.55, 0.3), 0.026, { color: C.pink, gloss: 0.8 });
  // The mirror shows nothing.
  add(box(s.x, F + 1.45, -3.685, 0.25, 0.32, 0.012, 0.004), around(s.x, F + 1.45, -3.685, 0.32, 0.38, 0.05), 0.018, { color: '#aab4bd', gloss: 1 });
  add(cut(box(s.x, F + 1.45, -3.68, 0.29, 0.36, 0.022, 0.01), box(s.x, F + 1.45, -3.68, 0.245, 0.315, 0.1, 0.004)), around(s.x, F + 1.45, -3.68, 0.34, 0.42, 0.06), 0.018, { color: C.wood });
  const t = { x: 1.55, z: -3.3 };
  add(blend(0.06, cut(ellipsoid(t.x, F + 0.36, t.z + 0.05, 0.2, 0.13, 0.26), ellipsoid(t.x, F + 0.46, t.z + 0.08, 0.14, 0.12, 0.18)), lathe(t.x, t.z, F - 0.04, F + 0.32, (h) => 0.15 - 0.03 * h), box(t.x, F + 0.57, t.z - 0.27, 0.21, 0.2, 0.09, 0.03)), around(t.x, F + 0.4, t.z, 0.32, 0.45, 0.42), 0.026, { color: C.pink, gloss: 0.8 });
  // Its door stands open against the wall, and has for a long time.
  block(1.02, 1.82, F + 0.015, F + 2, -0.6, -0.555, { color: C.white, pattern: 8 }, 0.01, 0.04);
};

const SMALL = { x: 0.8, hinge: -4.85, w: 0.8, h: 2 };
const cellar = (): void => {
  // One bulb on a wire.
  add(limb(2.7, LOW + 1.95, -1.3, 2.7, cellarTop, -1.3, 0.008), around(2.7, LOW + 2.1, -1.3, 0.04, 0.2), 0.012, { color: C.ink });
  add(blend(0.02, sphere(2.7, LOW + 1.86, -1.3, 0.05), cylinder(2.7, LOW + 1.94, -1.3, 0.022, 0.035, 0.006)), around(2.7, LOW + 1.9, -1.3, 0.08, 0.1), 0.014, { color: GLOW, lampGlow: 1 });
  const y = LOW, shelf = [0.35, 0.8, 1.25];
  add(union(...shelf.map((h) => span(2, 4.1, y + h - 0.02, y + h + 0.02, 0.62, 1, 0.006)), ...[2.02, 4.08].flatMap((x) => [0.65, 0.95].map((z) => span(x - 0.025, x + 0.025, y, y + 1.5, z - 0.025, z + 0.025)))), [1.9, y - 0.05, 0.55, 4.2, y + 1.55, 1.05], 0.035, { color: C.wood, pattern: 8 });
  const jar = (x: number, h: number, r: number, color: string): void => {
    add(blend(0.02, lathe(x, 0.8, y + h + 0.02, y + h + 0.2, (t) => r * (1 - 0.25 * Math.max(0, t - 0.8) * 5)), cylinder(x, y + h + 0.215, 0.8, r * 0.8, 0.014, 0.006)), around(x, y + h + 0.12, 0.8, r + 0.04, 0.14), 0.016, { color, gloss: 0.8 });
  };
  [2.2, 2.42, 2.68].forEach((x, i) => jar(x, 0.8, 0.065 + 0.01 * (i % 2), i === 1 ? C.coral : '#8aa38f'));
  [3.5, 3.75].forEach((x) => jar(x, 1.25, 0.06, '#b58d4a'));
  block(3.2, 3.75, y + 0.37, y + 0.66, 0.66, 0.96, { color: C.stone }, 0.01, 0.04);
  // Boiler.
  add(union(lathe(4.75, 0.55, y - 0.02, y + 1.35, () => 0.3, 0.05), limb(4.75, y + 1.3, 0.55, 4.75, cellarTop, 0.55, 0.05)), around(4.75, y + 1.1, 0.55, 0.38, 1.18), 0.04, { color: C.white, gloss: 0.4 });
  // One chair, small, turned to face the door. It is a door like any other.
  const size = 0.6, small: Sdf = (x, yy, z) => chairShape(x / size, yy / size, z / size) * size;
  add(place(small, 1.75, -0.25, Math.atan2(DOOR.x - 1.75, DOOR.z + 0.25), y), around(1.75, y + 0.3, -0.25, 0.24, 0.34), 0.014, { color: C.sky });
  // The frame of the hatch covers the seam between this house and the passage behind it.
  const ring = (inner: number, x0: number, x1: number): Sdf => (x, yy, z) => Math.max(vault(z - HATCH.z, yy - y, 0.76, 1.37, 2.8), -vault(z - HATCH.z, yy - y, inner, inner + 0.6, 2.8), x0 - x, x - x1, y - 0.03 - yy);
  const h = HATCH.x;
  add(union(ring(0.62, h - 0.14, h + 0.08), ring(0.565, h - 0.14, h - 0.05), box(h - 0.03, y - 0.02, HATCH.z, 0.11, 0.035, 0.66, 0.012)), [h - 0.2, y - 0.08, HATCH.z - 0.82, h + 0.14, y + 1.43, HATCH.z + 0.82], 0.03, { color: C.white });
};

const lamps = (): void => {
  const dome = (x: number, y: number, z: number): void => add(ellipsoid(x, y, z, 0.16, 0.07, 0.16), around(x, y, z, 0.2, 0.1), 0.024, { color: GLOW, lampGlow: 0.9 });
  dome(0.05, TOP - 0.01, -2.4);
  dome(2.7, TOP - 0.01, -2.1);
  dome(3.1, TOP - 0.01, -4.42);
  const { x, y, z: along, half: [w, h] } = PICTURES;
  for (const z of along) add(cut(box(x + 0.01, y, z, 0.022, h + 0.035, w + 0.035, 0.006), box(x + 0.02, y, z, 0.05, h, w, 0.002)), around(x, y, z, 0.06, h + 0.08, w + 0.08), 0.02, { color: C.wood });
};

/** Frames of the windows and doors, the step, the chimney: what the house shows of itself. */
const fittings = (): void => {
  for (const w of WINDOWS) {
    const { half: h, y0, y1 } = w, y = (y0 + y1) / 2;
    const { sdf, bounds } = inWall(w, () => union(
      // Casing outside, the frame in the hole, its cross, and a sill on either side.
      cut(span(-h - 0.09, h + 0.09, y0 - 0.09, y1 + 0.09, -0.02, 0.035), span(-h + 0.01, h - 0.01, y0 + 0.01, y1 - 0.01, -1, 1)),
      cut(span(-h - 0.02, h + 0.02, y0 - 0.02, y1 + 0.02, -0.15, -0.09), span(-h + 0.05, h - 0.05, y0 + 0.05, y1 - 0.05, -1, 1)),
      span(-0.02, 0.02, y0, y1, -0.14, -0.1), span(-h, h, y - 0.02, y + 0.02, -0.14, -0.1),
      span(-h - 0.13, h + 0.13, y0 - 0.11, y0 - 0.05, -0.02, 0.1), span(-h + 0.004, h - 0.004, y0 - 0.045, y0 + 0.035, -0.36, -0.16),
    ));
    add(sdf, bounds, 0.032, { color: C.white, gloss: 0.25 });
    // Curtains, inside, drawn back. They stop above the sill, or its ends would be baked in the dark.
    if (h > 0.4) add(displace(inWall(w, () => union(span(-h - 0.12, -h + 0.16, y0 + 0.07, y1 + 0.12, -0.4, -0.34, 0.025), span(h - 0.16, h + 0.12, y0 + 0.07, y1 + 0.12, -0.4, -0.34, 0.025))).sdf, (px, _y, pz) => 0.018 * Math.sin((px + pz) * 44)), bounds, 0.03, { color: w.side === 'west' && w.at < 0 || w.side === 'back' ? C.lilac : C.cream });
  }
  const jamb = (w: number, h: number, out: number, deep: number): Sdf => (x, y, z) => cut(span(-w - out, w + out, F - 0.05, F + h + out, -deep, deep), span(-w, w, F - 0.2, F + h, -1, 1))(x, y, z);
  add(move(jamb(doorHalf, doorHeight, 0.1, 0.15), 0, 0, FRONT - 0.11), [-0.75, F - 0.12, FRONT - 0.35, 0.75, F + 2.3, FRONT + 0.15], 0.032, { color: C.white, gloss: 0.3 });
  const inner = (x: number, z: number, w: number, h: number, turned: boolean, thick = 0.13): void => {
    const s = jamb(w, h, 0.07, thick);
    add(turned ? (px, y, pz) => s(pz - z, y, px - x) : move(s, x, 0, z), around(x, F + h / 2, z, turned ? thick + 0.06 : w + 0.15, h / 2 + 0.2, turned ? w + 0.15 : thick + 0.06), 0.032, { color: C.white, gloss: 0.3 });
  };
  inner(0.05, -0.4, 0.46, 2.04, false);
  inner(-0.7, -1.15, 0.41, 2.01, true); inner(0.8, -1.1, 0.39, 2.01, true); inner(0.8, -4.45, 0.41, 2.01, true);
  inner(1.3, 1.6, 0.89, 2.14, true);
  // The step.
  add(span(-0.85, 0.85, -0.12, 0.1, FRONT - 0.02, FRONT + 0.75, 0.025), [-0.95, -0.2, FRONT - 0.1, 0.95, 0.18, FRONT + 0.85], 0.045, { color: C.stone, pattern: 6 });
  // Chimney, and a round pane high up in the front.
  add(cut(union(span(2.9, 3.5, 3.6, 6.2, -1.8, -1.2, 0.02), span(2.84, 3.56, 6.1, 6.25, -1.86, -1.14, 0.02)), span(3.05, 3.35, 5.9, 7, -1.65, -1.35)), [2.75, 3.5, -1.95, 3.65, 6.35, -1.05], 0.05, { color: '#a5523e', pattern: 15 });
  add(torusZ(0, 5.35, FRONT, 0.34, 0.055), around(0, 5.35, FRONT, 0.42, 0.42, 0.1), 0.026, { color: C.white, gloss: 0.3 });
  add(cylinderZ(0, 5.35, FRONT, 0.33, 0.015, 0.005), around(0, 5.35, FRONT, 0.36, 0.36, 0.05), 0.03, { color: '#26323f', gloss: 1, pattern: 7 });
};

// ---------------------------------------------------------------- doors, screen

const panel = (w: number, h: number, t: number): Sdf => cut(span(0.005, w - 0.005, 0.012, h - 0.01, -t, t, 0.008), union(...[1, -1].flatMap((s) => [
  span(0.13, w - 0.13, 0.16, h * 0.42, s * t - 0.012, s * t + 0.012, 0.004), span(0.13, w - 0.13, h * 0.5, h - 0.14, s * t - 0.012, s * t + 0.012, 0.004)])));
const knob = (x: number, y: number, t: number): Sdf => union(sphere(x, y, t + 0.05, 0.034), sphere(x, y, -t - 0.05, 0.034), limb(x, y, -t - 0.05, x, y, t + 0.05, 0.013));

/** A leaf that hangs from a hinge and reaches along +X, or along `dz` when turned. */
const door = (x: number, z: number, dz: 0 | 1 | -1, w: number, h: number, color: string): Mesh => {
  const t = 0.024, turn = (s: Sdf): Sdf => (dz === 0 ? move(s, x, F, z) : (px, y, pz) => s((pz - z) * dz, y - F, px - x));
  const b: Bounds = dz === 0 ? [x - 0.05, F - 0.03, z - 0.13, x + w + 0.05, F + h + 0.05, z + 0.13] : [x - 0.13, F - 0.03, Math.min(z, z + dz * w) - 0.05, x + 0.13, F + h + 0.05, Math.max(z, z + dz * w) + 0.05];
  return merge(meshSdf(turn(panel(w, h, t)), b, 0.026, { color, gloss: 0.3 }), meshSdf(turn(knob(w - 0.09, 1, t)), b, 0.018, { color: C.butter, gloss: 0.9 }));
};

const screen = (): Mesh => {
  const m = emptyMesh(), n = 14;
  m.uv = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / n;
      m.position.push(TV.x + (u - 0.5) * 0.76, F + 0.86 + (v - 0.5) * 0.58, TV.z + 0.205 - 0.0175 * ((u * 2 - 1) ** 2 + (v * 2 - 1) ** 2));
      m.normal.push(0, 0, 1); m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 0); m.uv.push(u, v);
      if (i < n && j < n) { const a = j * (n + 1) + i; m.index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); }
    }
  return m;
};

export const HOUSE_LAMPS: { p: [number, number, number]; power: number; r: number }[] = [
  { p: [LAMP.x, F + 1.3, LAMP.z], power: 1.5, r: 0.14 },
  { p: [TABLE.x, F + 1.62, TABLE.z], power: 1.5, r: 0.1 },
  { p: [NIGHT.x - 0.08, F + 0.88, NIGHT.z - 0.04], power: 0.9, r: 0.1 },
  { p: [0.05, TOP - 0.22, -2.4], power: 1.2, r: 0.14 },
  { p: [2.7, TOP - 0.22, -2.1], power: 1.3, r: 0.14 },
  { p: [3.1, TOP - 0.22, -4.42], power: 0.55, r: 0.14 },
  { p: [2.7, LOW + 1.78, -1.3], power: 1.3, r: 0.05 },
];
export const HOUSE_TV = { p: [TV.x, F + 0.86, TV.z + 0.5] as [number, number, number], power: 1.6, r: 0.25 };

export interface HouseParts { nodes: GlbNode[]; statics: number; colliders: GlbNode[]; anchors: Record<string, [number, number, number]> }

export const buildHouse = (): HouseParts => {
  living(); kitchen(); bedroom(); bathroom(); cellar(); lamps();
  const inside = gather();
  fittings();
  const trim = gather(), walls = shell(), top = roof(), steps = stairs();
  const nodes: GlbNode[] = [
    { name: 'shell', mesh: walls, error: 0.004 }, { name: 'roof', mesh: top, error: 0.004 }, { name: 'fittings', mesh: trim, error: 0.003 },
    { name: 'furniture', mesh: inside, error: 0.0025 }, { name: 'steps', mesh: steps, error: 0.002 },
    { name: 'front_door', mesh: door(-doorHalf, doorZ, 0, 1, doorHeight, C.sky), error: 0.002, pivot: [-doorHalf, F, doorZ] },
    { name: 'bedroom_door', mesh: door(-0.7, -0.75, -1, 0.8, 2, C.white), error: 0.002, pivot: [-0.7, F, -0.75] },
    { name: 'small_door', mesh: door(SMALL.x, SMALL.hinge, 1, SMALL.w, SMALL.h, C.white), error: 0.002, pivot: [SMALL.x, F, SMALL.hinge] },
    { name: 'second_place', mesh: merge(meshSdf(place(chairShape, TABLE.x, TABLE.z - 0.72, 0, F), around(TABLE.x, F + 0.5, TABLE.z - 0.72, 0.3, 0.55), 0.021, { color: C.wood }), ...setting(-0.28)), error: 0.002 },
    { name: 'tv_screen', mesh: screen() },
  ];
  nodes[3]!.mesh = merge(inside, ...setting(0.28));
  const solid = (name: string, mesh: Mesh, error: number): GlbNode => ({ name: `collider_${name}`, mesh, error, positionOnly: true });
  return {
    nodes, statics: 5,
    colliders: [solid('shell', walls, 0.02), solid('fittings', trim, 0.03), solid('furniture', nodes[3]!.mesh, 0.03), solid('ramp', ramp(), 0), solid('panes', panes(), 0)],
    anchors: { tv: [TV.x, F + 0.86, TV.z + 0.2], clock: [CLOCK.x + 0.15, F + 1.04, CLOCK.z], fridge: [FRIDGE.x, F + 0.7, FRIDGE.z], table: [TABLE.x, tableTop, TABLE.z], sofa: [SOFA.x, F + 0.46, SOFA.z - 0.05], note: [NIGHT.x + 0.08, F + 0.485, NIGHT.z + 0.06] },
  };
};
/** Small things that go with it: what lies in the grass, and what finds its way from here to other places. */
export const buildMeadow = (): GlbNode[] => [letter(), silhouette(), smallChair(), bloom()];
