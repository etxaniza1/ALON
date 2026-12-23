import { END, GATE, LAMPS, LEGS, LEG_IDS, SHUT, TWICE, WINDOWS, at, wall, type LegId } from '../../src/world/corridor/layout.ts';
import type { BakeLight } from './bake.ts';
import { chairShape } from './burrow.ts';
import type { GlbNode } from './glb.ts';
import { ellipsoid, limb, make, metal, set, sheet, span, sphere } from './kit.ts';
import { emptyMesh, filterTriangles, merge, meshSdf, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import { blend, box, cut, cylinderZ, torusY, torusZ, union, type Sdf } from './sdf.ts';

/** Behind the blue door: the hall of the house going on for too long, and the school it ends in. */

// ---------------------------------------------------------------- walls

const { school } = LEGS, OUTER = school.from[0] - school.w;
const legs: Sdf[] = LEG_IDS.map((id) => {
  const { from: [ax, az], to: [bx, bz], w, h } = LEGS[id];
  // Where the way narrows or meets the blue door there is a wall; round a corner there is not.
  const flat = (x: number): number => (x === 0 || id === 'hall' || id === 'between' ? 0 : w), x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz);
  const along = z1 - z0 < 0.1, end = id === 'school' ? 0 : w;
  const lo = along ? x0 - (id === 'between' ? 0.6 : id === 'hall' ? 0.06 : w) : x0 - w, hi = along ? x1 + (id === 'sill' ? -0.15 : flat(x1)) : x1 + w;
  return box((lo + hi) / 2, h / 2 - 0.5, along ? az : (z0 - w + z1 + end) / 2, (hi - lo) / 2, h / 2 + 0.5, along ? w : (z1 + end - z0 + w) / 2, 0.004);
});
const mouth = box(0, GATE.h / 2 - 0.5, 0, 0.4, GATE.h / 2 + 0.52, GATE.half + 0.02, 0.004);
const holes = union(...WINDOWS.z.map((z) => box(OUTER - 0.1, (WINDOWS.y0 + WINDOWS.y1) / 2, z, 0.42, (WINDOWS.y1 - WINDOWS.y0) / 2, WINDOWS.half, 0.004)));
const open: Sdf = (x, y, z) => Math.max(Math.min(...legs.map((l) => l(x, y, z)), mouth(x, y, z), holes(x, y, z)), -y);
const isTwice = (x: number): boolean => x > LEGS.lead.to[0];

const CELL = 0.1;
/** The walls of one stretch, meshed on a grid that all of them share. */
const stretch = (x0: number, x1: number, z0: number, z1: number, h: number, keep: (x: number, z: number) => boolean): Mesh => {
  const round = (v: number, up: 0 | 1): number => (Math.floor(v / CELL) + up) * CELL;
  const m = meshSdf((x, y, z) => -open(x, y, z), [round(x0, 0), -0.3, round(z0, 0), round(x1, 1), h + 0.3, round(z1, 1)], CELL, { color: '#ffffff', pattern: 1 });
  return filterTriangles(m, (x, _y, z) => x < 0 && keep(x, z));
};
const shells = (): { twice: Mesh; rest: GlbNode[] } => {
  const { hall, between } = LEGS, mid = -45 + 1.6;
  return {
    twice: stretch(-7.6, 0.4, -1.2, 6.5, LEGS.sill.h, isTwice),
    rest: [
      { name: 'shell_hall', mesh: stretch(-26.3, -6.6, 4, 6.4, hall.h, (x) => !isTwice(x) && x > -25.95) },
      { name: 'shell_between', mesh: stretch(mid - 0.3, -25.6, 3.6, 6.8, between.h, (x) => x <= -25.95 && x > mid) },
      { name: 'shell_school', mesh: stretch(OUTER - 0.8, mid + 0.4, 3.2, 38, school.h, (x) => x <= mid) },
    ],
  };
};

// ---------------------------------------------------------------- what is in it, each at the origin facing +Z

const GLOW = '#ffe2b0', TUBE = '#e9f4f2', PAINT = '#8fa79a', PLATE = '#e8e4d8';
const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.006): Sdf => box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, r);

const dome = make(0.024, span(0.2, -0.12, 0.06, 0.2), [ellipsoid(0, 0, 0, 0.16, 0.07, 0.16), { color: GLOW, lampGlow: 0.9 }], [torusY(0, 0, 0, 0.16, 0.014), { color: C.white }]);
/** Two tubes under a tin roof, along X. */
const tube = merge(
  make(0.024, [-0.72, -0.12, -0.16, 0.72, 0.03, 0.16], [box(0, -0.025, 0, 0.68, 0.03, 0.12, 0.008), { color: '#d5dbd8' }], [union(slab(-0.68, -0.64, -0.1, 0, -0.1, 0.1), slab(0.64, 0.68, -0.1, 0, -0.1, 0.1)), { color: C.ink }]),
  make(0.015, [-0.68, -0.12, -0.1, 0.68, -0.03, 0.1], [union(limb(-0.64, -0.078, -0.05, 0.64, -0.078, -0.05, 0.016), limb(-0.64, -0.078, 0.05, 0.64, -0.078, 0.05, 0.016)), { color: TUBE, lampGlow: 1 }]));

/** Round a door, standing out from the wall behind it. */
const casing = (half: number, h: number, color: string): Mesh => make(0.032, span(half + 0.16, -0.05, h + 0.16, 0.1), [cut(slab(-half - 0.08, half + 0.08, -0.02, h + 0.08, -0.05, 0.035), slab(-half, half, -0.2, h, -1, 1)), { color, gloss: 0.3 }]);
const knob = (x: number): Mesh => make(0.014, [x - 0.06, 0.92, 0, x + 0.06, 1.08, 0.12], [union(sphere(x, 1, 0.075, 0.032), limb(x, 1, 0, x, 1, 0.07, 0.012)), { color: C.butter, gloss: 0.9 }]);
const panels = (w: number, h: number): Sdf => cut(slab(-w, w, 0.012, h, -0.03, 0.016), union(slab(-w + 0.13, w - 0.13, 0.16, h * 0.42, 0.004, 0.04, 0.003), slab(-w + 0.13, w - 0.13, h * 0.5, h - 0.14, 0.004, 0.04, 0.003)));
/** The doors of the house, all the same one. */
const homeDoor = merge(casing(0.41, 2.01, C.white), make(0.026, span(0.45, -0.02, 2.05, 0.08), [panels(0.405, 2), { color: C.white, gloss: 0.3 }]), knob(0.31));
/** The doors of the school: a pane too high to look through, and a plate nobody has written on. */
const classDoor = merge(casing(0.46, 2.08, '#6f7f77'),
  make(0.026, span(0.5, -0.02, 2.12, 0.08), [cut(slab(-0.455, 0.455, 0.012, 2.07, -0.03, 0.016), slab(-0.17, 0.17, 1.52, 1.84, -0.004, 0.1, 0.003)), { color: PAINT, gloss: 0.35 }], [slab(-0.4, 0.4, 0.03, 0.27, 0.01, 0.022, 0.003), { color: metal, gloss: 0.8 }]),
  make(0.02, span(0.23, 1.46, 1.9, 0.03), [slab(-0.19, 0.19, 1.5, 1.86, -0.02, 0.004, 0.002), { color: '#1d272b', gloss: 1, pattern: 13 }]),
  make(0.014, [-0.45, 0.9, 0, -0.2, 1.1, 0.1], [union(limb(-0.36, 1, 0, -0.36, 1, 0.055, 0.011), limb(-0.36, 1, 0.055, -0.25, 1, 0.055, 0.011)), { color: metal, gloss: 1 }]),
  make(0.018, [-0.2, 2.2, -0.02, 0.2, 2.42, 0.05], [slab(-0.15, 0.15, 2.25, 2.36, -0.01, 0.018, 0.004), { color: PLATE, gloss: 0.4 }]));

/** A frame with nothing in it but the card behind the picture. */
const frame = (w: number, h: number, color: string): Mesh => merge(
  make(0.02, span(w + 0.07, -h - 0.07, h + 0.07, 0.05), [cut(box(0, 0, 0.01, w + 0.035, h + 0.035, 0.022, 0.006), box(0, 0, 0.03, w, h, 0.03, 0.002)), { color }], [box(0, 0, 0, w + 0.01, h + 0.01, 0.006, 0.002), { color: '#cfc6b0', pattern: 9 }]));
/** Cork, and papers pinned to it, all blank. One has been torn off. */
const board = merge(make(0.03, span(0.85, -0.55, 0.55, 0.05), [box(0, 0, 0, 0.78, 0.48, 0.014, 0.004), { color: '#b08a58', pattern: 6 }], [cut(box(0, 0, 0.006, 0.82, 0.52, 0.022, 0.006), box(0, 0, 0, 0.78, 0.48, 0.1, 0.002)), { color: C.wood }]),
  ...([[-0.52, 0.12, 0.05], [-0.2, 0.2, -0.04], [0.16, 0.08, 0.03], [0.5, 0.18, -0.07], [-0.38, -0.28, 0.02], [0.3, -0.27, 0.06]] as const).map(([x, y, a], i) => {
    const c = Math.cos(a), s = Math.sin(a), h = i === 3 ? 0.05 : 0.145;
    return make(0.018, [x - 0.17, y - 0.2, 0, x + 0.17, y + 0.2, 0.04], [(px, py, pz) => box(0, 0, 0.018, 0.1, h, 0.003, 0.001)((px - x) * c + (py - y) * s, (py - y) * c - (px - x) * s, pz), { color: '#f1ecdd' }], [sphere(x, y + h - 0.02, 0.024, 0.01), { color: C.tomato, gloss: 0.7 }]);
  }));
const hooks = merge(make(0.026, span(1.15, 1.18, 1.34, 0.05), [slab(-1.1, 1.1, 1.22, 1.3, -0.01, 0.02), { color: C.wood, pattern: 6 }]),
  ...Array.from({ length: 8 }, (_, i) => { const x = -0.96 + i * 0.274; return make(0.012, [x - 0.03, 1.16, 0, x + 0.03, 1.32, 0.12], [union(limb(x, 1.25, 0.01, x, 1.23, 0.07, 0.008), limb(x, 1.23, 0.07, x, 1.27, 0.088, 0.008)), { color: metal, gloss: 1 }]); }));
/** The one from the house, or another like it. */
const coat = make(0.024, [-0.36, 0.45, -0.05, 0.36, 1.3, 0.3], [blend(0.09, (x, y, z) => ellipsoid(0, 0.86, 0.11, 0.17 + 0.14 * Math.max(0, 1.2 - y), 0.38, 0.08)(x, y, z), limb(-0.12, 1.12, 0.1, -0.22, 0.76, 0.12, 0.058, 0.05), limb(0.12, 1.12, 0.1, 0.21, 0.74, 0.12, 0.058, 0.05), ellipsoid(0, 1.2, 0.07, 0.1, 0.1, 0.07)), { color: C.butter, gloss: 0.5 }]);
const bench = make(0.032, span(1.15, -0.02, 0.5, 0.24), [union(box(0, 0.42, 0, 1.08, 0.022, 0.17, 0.012), ...[-0.85, 0.85].map((x) => cut(box(x, 0.2, 0, 0.025, 0.21, 0.14, 0.008), box(x, 0.14, 0, 0.1, 0.13, 0.08, 0.01)))), { color: C.wood, pattern: 6, gloss: 0.3 }]);
const lockers = make(0.03, span(1.42, -0.02, 1.8, 0.25), [cut(slab(-1.36, 1.36, 0, 1.75, -0.2, 0.18, 0.01), union(...Array.from({ length: 7 }, (_, i) => slab(-1.026 + i * 0.342 - 0.006, -1.026 + i * 0.342 + 0.006, 0.06, 1.72, 0.165, 0.3, 0.001)), ...Array.from({ length: 8 }, (_, i) => union(...[0, 1, 2].map((k) => slab(-1.197 + i * 0.342 - 0.07, -1.197 + i * 0.342 + 0.07, 1.5 + k * 0.045, 1.515 + k * 0.045, 0.165, 0.3, 0.001)))))), { color: '#7d98a6', gloss: 0.4 }]);
const radiator = make(0.024, span(0.85, 0.08, 0.86, 0.14), [union(...Array.from({ length: 15 }, (_, i) => box(-0.7 + i * 0.1, 0.46, 0, 0.036, 0.32, 0.05, 0.03)), limb(-0.75, 0.22, 0, 0.75, 0.22, 0, 0.026), limb(-0.75, 0.7, 0, 0.75, 0.7, 0, 0.026)), { color: '#dcd8c8', gloss: 0.4 }]);
const pane = (): Mesh => {
  const { half: w, y0, y1 } = WINDOWS, y = (y0 + y1) / 2;
  return make(0.03, [-w - 0.16, y0 - 0.16, -0.36, w + 0.16, y1 + 0.14, 0.12], [union(
    cut(slab(-w - 0.08, w + 0.08, y0 - 0.02, y1 + 0.08, -0.03, 0.025), slab(-w, w, y0, y1, -1, 1)), cut(slab(-w - 0.02, w + 0.02, y0 - 0.02, y1 + 0.02, -0.27, -0.21), slab(-w + 0.05, w - 0.05, y0 + 0.05, y1 - 0.05, -1, 1)),
    slab(-0.025, 0.025, y0, y1, -0.26, -0.215), slab(-w, w, y + 0.18, y + 0.215, -0.26, -0.215), slab(-w - 0.12, w + 0.12, y0 - 0.05, y0 + 0.005, -0.22, 0.09)), { color: '#eceade', gloss: 0.3 }]);
};
const clock = merge(make(0.016, span(0.22, -0.22, 0.22, 0.08), [cylinderZ(0, 0, 0, 0.17, 0.02, 0.01), { color: C.white, gloss: 0.4 }], [torusZ(0, 0, 0.015, 0.175, 0.016), { color: C.ink, gloss: 0.5 }]),
  make(0.008, span(0.16, -0.16, 0.16, 0.05), [union(limb(0, 0, 0.028, 0, 0.12, 0.028, 0.006), limb(0, 0, 0.028, 0.07, -0.05, 0.028, 0.008)), { color: C.ink }]));

/** Two leaves full of light. What is behind the glass cannot be made out. */
const gateway = (): Mesh => {
  const { half: w, h } = END, leaf = (s: 1 | -1): Mesh => {
    const x0 = s < 0 ? -w : 0.006, x1 = s < 0 ? -0.006 : w, g0 = x0 + 0.13, g1 = x1 - 0.13, hx = s * 0.1;
    return merge(make(0.028, [x0 - 0.05, -0.02, -0.08, x1 + 0.05, h + 0.05, 0.1], [cut(slab(x0, x1, 0.012, h, -0.03, 0.03), union(slab(g0, g1, 1.0, h - 0.16, -1, 1), slab(g0, g1, 0.3, 0.86, 0.018, 1))), { color: '#5f7a86', gloss: 0.4 }], [slab(x0 + 0.03, x1 - 0.03, 0.03, 0.24, 0.02, 0.036, 0.003), { color: metal, gloss: 0.8 }]),
      make(0.04, [g0 - 0.06, 0.94, -0.05, g1 + 0.06, h - 0.1, 0.05], [slab(g0 - 0.01, g1 + 0.01, 0.99, h - 0.15, -0.012, 0.006, 0.002), { color: '#fff6e2', dayGlow: 1, pattern: 12 }]),
      make(0.014, [hx - 0.05, 0.85, 0.02, hx + 0.05, 1.4, 0.13], [union(limb(hx, 0.92, 0.09, hx, 1.3, 0.09, 0.014), limb(hx, 0.96, 0.02, hx, 0.96, 0.09, 0.011), limb(hx, 1.26, 0.02, hx, 1.26, 0.09, 0.011)), { color: metal, gloss: 1 }]));
  };
  const jamb = make(0.034, [-w - 0.2, -0.05, -0.1, w + 0.2, h + 0.75, 0.14], [cut(slab(-w - 0.1, w + 0.1, -0.02, h + 0.62, -0.09, 0.07), union(slab(-w, w, -0.2, h + 0.004, -1, 1), slab(-w, w, h + 0.1, h + 0.52, -1, 1))), { color: '#50646e', gloss: 0.4 }]);
  return merge(leaf(-1), leaf(1), jamb, make(0.05, [-w - 0.05, h + 0.05, -0.05, w + 0.05, h + 0.6, 0.05], [slab(-w - 0.01, w + 0.01, h + 0.08, h + 0.54, -0.012, 0.006, 0.002), { color: '#fff6e2', dayGlow: 1, pattern: 12 }]));
};

/** The blue door, as the others of the house are made, and round the hole of its key a plate. */
const gate = (): Mesh => {
  const w = GATE.half - 0.004, h = GATE.h, both = (z: Sdf): Sdf => (x, y, d) => z(x, y, Math.abs(d));
  return merge(
    make(0.026, span(w + 0.05, -0.02, h + 0.05, 0.1), [cut(slab(-w, w, 0.012, h - 0.008, -0.026, 0.026), both(union(slab(-w + 0.13, w - 0.13, 0.16, h * 0.42, 0.014, 0.1, 0.003), slab(-w + 0.13, w - 0.13, h * 0.5, h - 0.14, 0.014, 0.1, 0.003)))), { color: '#3f78b5', gloss: 0.35 }]),
    make(0.014, span(w + 0.05, 0.78, 1.12, 0.12), [both(union(sphere(-w + 0.08, 1.02, 0.08, 0.033), limb(-w + 0.08, 1.02, 0, -w + 0.08, 1.02, 0.08, 0.013))), { color: C.butter, gloss: 0.9 }], [both(slab(-w + 0.05, -w + 0.11, 0.83, 0.95, 0.02, 0.031, 0.004)), { color: C.butter, gloss: 0.9 }]),
    make(0.007, span(w + 0.02, 0.84, 0.94, 0.05), [both(union(cylinderZ(-w + 0.08, 0.905, 0.03, 0.009, 0.0035, 0.001), slab(-w + 0.076, -w + 0.084, 0.865, 0.905, 0.027, 0.0335, 0.001))), { color: C.ink }]));
};

// ---------------------------------------------------------------- where it all goes

export const LIGHTS: BakeLight[] = [];
const buildSets = (): { twice: Mesh; rest: GlbNode[] } => {
  const rooms = Object.fromEntries(LEG_IDS.map((id) => [id, [] as Mesh[]])) as Record<LegId, Mesh[]>;
  const of = (s: number): LegId => LEG_IDS.filter((id) => s >= LEGS[id].s).pop()!;
  const put = (s: number, m: Mesh): void => { rooms[of(s)].push(m); };
  const hang = (m: Mesh, s: number, side: 1 | -1, y = 0, off = 0): void => { const w = wall(s, side, off); put(s, set(m, w.x, w.z, w.yaw, y)); };

  for (const { s, tube: school_ } of LAMPS) {
    const { x, z, dx, dz, leg } = at(s);
    put(s, set(school_ ? tube : dome, x, z, school_ ? Math.atan2(-dz, dx) : 0, leg.h - (school_ ? 0 : 0.01)));
    LIGHTS.push({ p: [x, leg.h - (school_ ? 0.24 : 0.22), z], r: school_ ? 0.3 : 0.12, power: school_ ? 2.1 : 1.05, channel: school_ ? 1 : 0, down: false });
  }
  for (const d of SHUT) hang(d.school ? classDoor : homeDoor, d.s, d.side);
  // The photographs of the hall, again and again, without the photographs.
  for (const [s, side] of [[12.9, -1], [15.3, -1], [15.9, 1], [19.5, 1], [20, -1], [22.9, -1], [23.6, 1], [27, 1], [27.6, -1], [30, -1]] as const) hang(frame(0.26, 0.195, s > 20 ? '#9b7a55' : C.wood), s, side, 1.5);
  // Bigger, and too high, as in a school.
  for (const [s, side] of [[32.8, 1], [36.4, 1], [40.8, 1]] as const) hang(frame(0.42, 0.3, '#5d4c3a'), s, side, 1.72);
  hang(board, 36.8, -1, 1.55); hang(board, 71, -1, 1.55);
  hang(lockers, 46.2, 1, 0, 0.21);
  hang(hooks, 40.4, -1); hang(bench, 40.4, -1, 0, 0.24);
  for (const s of [59, 65]) { hang(hooks, s, -1); hang(bench, s, -1, 0, 0.24); }
  hang(coat, 64.72, -1);
  for (const z of WINDOWS.z) {
    rooms.school.push(set(pane(), OUTER, z, Math.PI / 2), set(radiator, OUTER + 0.12, z, Math.PI / 2));
    rooms.school.push(set({ ...paneSheet() }, OUTER - 0.29, z, Math.PI / 2));
    for (const dz of [-0.45, 0.45]) LIGHTS.push({ p: [OUTER - 0.02, 1.75, z + dz], r: 0.4, power: 3.4, channel: 2, down: false });
  }
  // Somebody has been looking out.
  rooms.school.push(set(make(0.021, span(0.28, 0, 1.02, 0.28), [chairShape, { color: C.wood }]), -45.25, 22.3, -Math.PI / 2 - 0.12));
  rooms.school.push(set(gateway(), END.x, END.z - 0.09, Math.PI), set(clock, END.x + LEGS.school.w - 0.03, END.z - 1.7, -Math.PI / 2, 2.25));
  for (const dx of [-0.5, 0.5]) LIGHTS.push({ p: [END.x + dx, 1.6, END.z - 0.45], r: 0.3, power: 2.6, channel: 3, down: false });
  // Where the hall stops being one.
  const { w, h } = LEGS.hall;
  rooms.between.push(set(make(0.034, span(w + 0.2, -0.05, h + 0.2, 0.16), [cut(slab(-w - 0.11, w + 0.11, -0.02, h + 0.11, -0.05, 0.1), slab(-w + 0.02, w - 0.02, -0.2, h - 0.02, -1, 1)), { color: C.white, gloss: 0.3 }]), -26, 5.2, -Math.PI / 2));
  const deep = make(0.032, span(GATE.half + 0.16, -0.06, GATE.h + 0.16, 0.24), [cut(slab(-GATE.half - 0.075, GATE.half + 0.075, -0.05, GATE.h + 0.075, -0.18, 0.18), slab(-GATE.half, GATE.half, -0.2, GATE.h, -1, 1)), { color: C.white, gloss: 0.3 }], [box(0, 0, 0, GATE.half + 0.04, 0.012, 0.17, 0.006), { color: C.wood, pattern: 6 }]);
  rooms.sill.push(set(deep, 0, 0, Math.PI / 2));
  return {
    twice: merge(...TWICE.flatMap((id) => rooms[id])),
    rest: LEG_IDS.filter((id) => !TWICE.includes(id)).map((id) => ({ name: `set_${id}`, mesh: merge(...rooms[id]), error: 0.003 })),
  };
};
/** What can be seen of the outside is worked out by the shader, for whoever stands wherever they stand. */
const paneSheet = (): Mesh => {
  const { half, y0, y1 } = WINDOWS, m = sheet(half * 2 + 0.1, y1 - y0 + 0.1, 0, 1), out = { ...emptyMesh(), position: m.position.map((v, i) => (i % 3 === 1 ? v + (y0 + y1) / 2 : v)), normal: m.normal, color: m.color, index: m.index };
  for (let i = 0; i < m.position.length / 3; i++) out.misc.push(0, 1, 3 / 255, 0);
  return out;
};

export interface CorridorParts { shells: GlbNode[]; sets: GlbNode[]; twice: GlbNode[]; gate: GlbNode; lights: BakeLight[] }

export const buildCorridor = (): CorridorParts => {
  const walls = shells(), things = buildSets(), rigid = { error: 0.012, lockBorder: true };
  // For the face of the blue door that is only seen from the cellar.
  LIGHTS.push({ p: [1.5, 1.6, 0.4], r: 0.1, power: 0.7, channel: 0, down: false });
  return {
    shells: walls.rest.map((n) => ({ ...n, ...rigid })), sets: things.rest,
    twice: [{ name: 'twice_shell', mesh: walls.twice, ...rigid }, { name: 'twice_set', mesh: things.twice, error: 0.003 }],
    gate: { name: 'gate', mesh: set(gate(), 0, 0, Math.PI / 2), pivot: [0, 0, -GATE.half], error: 0.002 },
    lights: LIGHTS,
  };
};
