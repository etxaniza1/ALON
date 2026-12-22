import { TUNNEL, tunnelMound } from '../../src/world/hills/places/layout.ts';
import { chairShape, leaf } from './burrow.ts';
import type { GlbNode } from './glb.ts';
import { emptyMesh, merge, meshSdf, type Look, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import {
  blend, both, box, cut, cylinder, cylinderZ, displace, ellipsoid, lathe, limb, move, sphere, torusY, torusZ, union, vault, type Sdf,
} from './sdf.ts';

/** The places of The Hills. Modelled at the origin, standing on y = 0, in metres. */

const METAL = '#c9ced6';
const cylinderX = (cx: number, cy: number, cz: number, r: number, hx: number, round = 0.02): Sdf => {
  const c = cylinderZ(0, 0, 0, r, hx, round);
  return (x, y, z) => c(z - cz, y - cy, x - cx);
};

const bigTree = (): GlbNode[] => {
  const crown = displace(blend(1.4,
    ellipsoid(0, 13, 0, 7.2, 4.8, 6.8), ellipsoid(5, 11.4, 1, 4.4, 3, 4.2), ellipsoid(-5, 11.8, -1, 4.8, 3.2, 4.5),
    ellipsoid(0.5, 12, 5, 4.6, 3, 4), ellipsoid(-1, 12, -5, 4.4, 2.8, 4), ellipsoid(-0.5, 16, 0, 4.8, 3.2, 4.8)),
  (x, y, z) => -0.4 * Math.sin(x * 1.1 + 1) * Math.sin(y * 1.2) * Math.sin(z * 1.05 + 2) - 0.13 * Math.sin(x * 3.3) * Math.sin(y * 3.1 + 1) * Math.sin(z * 3.5));
  const roots: Sdf[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3 * Math.sin(i * 4);
    roots.push(limb(Math.cos(a) * 0.5, 0.7, Math.sin(a) * 0.5, Math.cos(a) * 2.5, -0.25, Math.sin(a) * 2.5, 0.5, 0.16));
  }
  const trunk = blend(0.7, limb(0, -0.8, 0, 0.3, 10, 0, 1.15, 0.75), limb(0.2, 5, 0, 6.3, 6.4, 0.6, 0.42, 0.2), limb(0.2, 6.6, 0, -4, 9.6, -1, 0.5, 0.25), ...roots);
  const swing = merge(
    meshSdf(union(limb(4.38, 6.02, 0.45, 4.38, 0.56, 0.45, 0.016), limb(5.02, 6.02, 0.45, 5.02, 0.56, 0.45, 0.016)), [4.3, 0.5, 0.38, 5.1, 6.1, 0.52], 0.024, { color: C.butter }),
    meshSdf(box(4.7, 0.55, 0.45, 0.42, 0.035, 0.15, 0.03), [4.2, 0.45, 0.2, 5.2, 0.65, 0.7], 0.025, { color: C.wood }),
  );
  return [
    { name: 'tree_trunk', error: 0.02, mesh: meshSdf(trunk, [-5, -0.8, -3, 7, 11, 3], 0.13, { color: C.white }) },
    { name: 'tree_crown', error: 0.04, mesh: meshSdf(crown, [-11, 7, -10.5, 11, 20.5, 10.5], 0.3, { color: C.leaf, pattern: 9 }) },
    { name: 'tree_swing', error: 0.003, mesh: swing, pivot: [4.7, 6, 0.45] },
  ];
};

const park = (): GlbNode[] => {
  const bars: Sdf[] = [];
  for (let i = 0; i < 4; i++) {
    const c = Math.cos(i * 1.571), s = Math.sin(i * 1.571);
    bars.push(limb(c * 0.3, 0.98, s * 0.3, c * 1.05, 0.98, s * 1.05, 0.026), limb(c * 1.05, 0.98, s * 1.05, c * 1.15, 0.3, s * 1.15, 0.026));
  }
  return [
    { name: 'roundabout', error: 0.004, mesh: merge(
      meshSdf(cylinder(0, 0.24, 0, 1.35, 0.07, 0.05), [-1.5, 0.1, -1.5, 1.5, 0.4, 1.5], 0.045, { color: C.pink, gloss: 0.3 }),
      meshSdf(blend(0.05, ...bars, limb(0, -0.3, 0, 0, 1.0, 0, 0.09)), [-1.3, -0.3, -1.3, 1.3, 1.15, 1.3], 0.035, { color: C.mint, gloss: 0.4 })) },
    { name: 'seesaw', error: 0.004, mesh: merge(
      meshSdf(both((x, y, z) => box(0, 0, 0, 1.9, 0.045, 0.13, 0.04)(x * 0.98 - (y - 0.55) * 0.2, (y - 0.55) * 0.98 + x * 0.2, z), () => -9), [-2.1, -0.1, -0.3, 2.1, 1.2, 0.3], 0.035, { color: C.sky, gloss: 0.4 }),
      meshSdf(blend(0.05, limb(-0.4, -0.2, 0, 0, 0.5, 0, 0.06), limb(0.4, -0.2, 0, 0, 0.5, 0, 0.06), limb(0, 0.5, -0.2, 0, 0.5, 0.2, 0.05)), [-0.6, -0.2, -0.3, 0.6, 0.6, 0.3], 0.035, { color: C.butter })) },
  ];
};

const busStop = (): GlbNode => {
  const holes = union(cylinderX(0, 1.35, -0.5, 0.36, 3, 0));
  const walls = cut(union(box(0, 1.22, -1.2, 1.95, 1.17, 0.07, 0.05), box(-1.9, 1.22, -0.5, 0.07, 1.17, 0.74, 0.05), box(1.9, 1.22, -0.5, 0.07, 1.17, 0.74, 0.05)), holes, 0.03);
  return {
    name: 'bus_stop', error: 0.004,
    mesh: merge(
      meshSdf(box(0, 0, 0, 3.6, 0.1, 2.1, 0.06), [-3.7, -0.15, -2.2, 3.7, 0.15, 2.2], 0.06, { color: C.stone, pattern: 11 }),
      meshSdf(walls, [-2.1, 0, -1.4, 2.1, 2.5, 0.4], 0.045, { color: C.mint }),
      meshSdf(both(ellipsoid(0, 2.34, -0.45, 2.35, 0.55, 1.25), (_x, y) => 2.32 - y), [-2.5, 2.25, -1.8, 2.5, 3, 0.9], 0.05, { color: C.tomato, gloss: 0.4 }),
      meshSdf(blend(0.03, box(0, 0.5, -0.82, 1.35, 0.04, 0.22, 0.035), box(-1, 0.28, -0.85, 0.05, 0.24, 0.17, 0.03), box(1, 0.28, -0.85, 0.05, 0.24, 0.17, 0.03)), [-1.5, 0, -1.15, 1.5, 0.6, -0.5], 0.032, { color: C.wood }),
      meshSdf(limb(2.7, 0, 0.9, 2.7, 2.75, 0.9, 0.04), [2.6, 0, 0.8, 2.8, 2.85, 1], 0.026, { color: METAL, gloss: 0.6 }),
      meshSdf(cylinderZ(2.7, 2.5, 0.95, 0.36, 0.03, 0.02), [2.2, 2, 0.85, 3.2, 3, 1.05], 0.026, { color: C.sky, gloss: 0.4 }),
      // A sign with nothing on it.
      meshSdf(cylinderZ(2.7, 2.5, 0.975, 0.28, 0.025, 0.01), [2.3, 2.1, 0.9, 3.1, 2.9, 1.05], 0.022, { color: C.white, gloss: 0.4 }),
    ),
  };
};

const YELLOW = { hx: 3.4, hz: 2.9, top: 2.75 };
const yellowHouse = (): GlbNode[] => {
  const { hx, hz, top } = YELLOW;
  const doorway: Sdf = (x, y, z) => Math.max(vault(x, y - 0.06, 0.56, 2.05, 2.6), Math.abs(z - hz) - 0.7, 0.06 - y);
  const windows = union(cylinderZ(-2.1, 1.5, hz, 0.5, 0.7, 0), cylinderZ(2.1, 1.5, hz, 0.5, 0.7, 0), cylinderX(-hx, 1.5, 0, 0.5, 0.7, 0));
  const gaps = union(doorway, windows);
  const inner = box(0, top / 2 + 0.03, 0, hx, top / 2, hz, 0.25);
  const walls = cut(cut(box(0, 1.25, 0, hx + 0.26, 1.6, hz + 0.26, 0.4), inner), gaps, 0.04);
  const lining = cut(cut((x, y, z) => inner(x, y, z) - 0.004, (x, y, z) => inner(x, y, z) + 0.05), gaps);
  const b: [number, number, number, number, number, number] = [-3.8, -0.4, -3.3, 3.8, 2.95, 3.3];
  const rims = union(torusZ(-2.1, 1.5, hz + 0.27, 0.53, 0.07), torusZ(2.1, 1.5, hz + 0.27, 0.53, 0.07));
  const frame: Sdf = (x, y, z) => Math.max(vault(x, y - 0.06, 0.7, 2.2, 2.6), -vault(x, y - 0.06, 0.56, 2.05, 2.6), Math.abs(z - hz - 0.25) - 0.06, -y);
  const T = { x: -1.7, z: 0.6 };
  const door = (color: string): Mesh => merge(
    meshSdf(move(leaf(0.55, 2.03, 0.035), 0, 0.06, hz + 0.1), [-0.7, 0, hz - 0.05, 0.7, 2.2, hz + 0.25], 0.024, { color, pattern: 8, gloss: 0.4 }),
    meshSdf(union(sphere(0.38, 1, hz + 0.18, 0.045), sphere(0.38, 1, hz + 0.02, 0.045)), [0.3, 0.9, hz - 0.05, 0.46, 1.1, hz + 0.25], 0.016, { color: C.butter, gloss: 0.9 }));
  const frames: Sdf[] = [-0.55, 0.35, 1.25].map((x) => cut(box(x, 1.55, -hz + 0.07, 0.34, 0.27, 0.03, 0.02), box(x, 1.55, -hz + 0.12, 0.28, 0.21, 0.05, 0.005)));
  const W = { x: -2.2, z: -2.42 };
  const furniture = merge(
    meshSdf(blend(0.06, cylinder(T.x, 0.74, T.z, 0.52, 0.03, 0.028), lathe(T.x, T.z, 0, 0.72, (h) => 0.26 - 0.2 * Math.sin(Math.min(1, h * 1.2) * 1.571))), [-2.4, 0, -0.1, -1, 0.85, 1.3], 0.032, { color: C.white, gloss: 0.4 }),
    meshSdf(move(chairShape, T.x, 0.06, T.z - 0.78), [-2, 0.02, -0.55, -1.4, 1.12, 0.15], 0.022, { color: C.sky }),
    meshSdf(cut(box(W.x, 1.06, W.z, 0.6, 1.02, 0.36, 0.08), box(W.x, 1.06, W.z + 0.12, 0.53, 0.94, 0.4, 0.03)), [-2.95, 0, -2.9, -1.5, 2.2, -1.95], 0.034, { color: C.lilac }),
    // Something small to hang in it: a rail, and one hanger.
    meshSdf(union(limb(W.x - 0.52, 1.75, W.z, W.x + 0.52, 1.75, W.z, 0.014), limb(W.x + 0.1, 1.68, W.z - 0.02, W.x - 0.02, 1.58, W.z - 0.15, 0.01), limb(W.x + 0.1, 1.68, W.z - 0.02, W.x + 0.2, 1.58, W.z + 0.12, 0.01)), [-2.8, 1.5, -2.65, -1.6, 1.8, -2.2], 0.014, { color: METAL, gloss: 0.8 }),
    meshSdf(blend(0.05, box(2.45, 0.24, 0.4, 0.62, 0.15, 1.15, 0.1), box(2.45, 0.42, -0.78, 0.62, 0.38, 0.06, 0.05)), [1.7, 0, -1, 3.2, 0.9, 1.7], 0.04, { color: C.wood }),
    meshSdf(displace(box(2.45, 0.42, 0.55, 0.64, 0.09, 0.95, 0.08), (x, _y, z) => -0.008 * Math.sin(x * 19 + z * 7)), [1.7, 0.25, -0.5, 3.2, 0.6, 1.6], 0.035, { color: C.mint }),
    meshSdf(ellipsoid(2.45, 0.47, -0.52, 0.4, 0.1, 0.2), [2, 0.33, -0.8, 2.9, 0.6, -0.25], 0.032, { color: C.white }),
    meshSdf(union(...frames), [-1, 1.2, -hz, 1.7, 1.9, -hz + 0.14], 0.018, { color: C.wood }),
    meshSdf(blend(0.04, cylinder(2.5, 0.09, -2.2, 0.2, 0.03, 0.025), limb(2.5, 0.06, -2.2, 2.5, 1.35, -2.2, 0.022)), [2.2, 0, -2.5, 2.8, 1.4, -1.9], 0.024, { color: C.white }),
  );
  return [
    { name: 'yellow_walls', error: 0.006, mesh: merge(
      meshSdf(walls, b, 0.065, { color: C.butter }), meshSdf(both(lining, (_x, y) => 0.09 - y), b, 0.045, { color: C.pink }),
      meshSdf(box(0, 0, 0, hx, 0.06, hz + 0.2, 0.01), [-3.5, -0.1, -3.2, 3.5, 0.1, 3.2], 0.06, { color: C.wood, pattern: 12 }),
      meshSdf(both(ellipsoid(0, 2.55, 0, 4.4, 1.75, 3.9), (_x, y) => 2.84 - y), [-4.4, 2.7, -4, 4.4, 4.4, 4], 0.09, { color: C.tomato, gloss: 0.3 }),
      meshSdf(frame, [-0.8, 0, hz + 0.1, 0.8, 2.35, hz + 0.4], 0.028, { color: C.white }),
      meshSdf(rims, [-2.8, 0.8, hz + 0.1, 2.8, 2.2, hz + 0.4], 0.032, { color: C.white })) },
    { name: 'yellow_furniture', error: 0.003, mesh: furniture },
    { name: 'yellow_door_a', error: 0.002, mesh: door(C.sky), pivot: [-0.55, 0.06, hz + 0.1] },
    { name: 'yellow_door_b', error: 0.002, mesh: door(C.tomato), pivot: [-0.55, 0.06, hz + 0.1] },
    { name: 'wardrobe_door', error: 0.002, pivot: [W.x - 0.57, 0.06, W.z + 0.38], mesh: merge(
      meshSdf(box(W.x, 1.06, W.z + 0.38, 0.57, 0.97, 0.025, 0.02), [-2.85, 0, -2.15, -1.55, 2.1, -1.95], 0.026, { color: C.lilac, pattern: 8 }),
      meshSdf(sphere(W.x + 0.42, 1.05, W.z + 0.43, 0.035), [-1.9, 0.95, -2.05, -1.65, 1.15, -1.9], 0.014, { color: C.butter, gloss: 0.9 })) },
    { name: 'yellow_lamp', error: 0.003, mesh: meshSdf(ellipsoid(2.5, 1.48, -2.2, 0.23, 0.19, 0.23), [2.2, 1.2, -2.5, 2.8, 1.75, -1.9], 0.03, { color: '#ffe2b0' }) },
  ];
};

const tunnel = (): GlbNode => {
  const T = TUNNEL;
  const bore: Sdf = (x, y) => vault(x, y, T.inner, T.innerTop, 2.6);
  const outer: Sdf = (x, y) => vault(x, y, T.outer, T.outerTop, 2.6);
  // Half way along, a mouth in the west wall. Something hangs in it that is not concrete.
  const mouth: Sdf = (x, y, z) => Math.max(vault(z, y, 1.02, 2.28, 2.8), x + 1.2);
  const pipe: Sdf = (x, y, z) => Math.max(outer(x, y, z), -bore(x, y, z), -mouth(x, y, z), Math.abs(z) - T.half, -0.4 - y);
  const plate = (s: number): Sdf => (x, y, z) => Math.max(vault(x, y, 8.6, 6.7, 2.4), -bore(x, y, z), Math.abs(z - s * 10.75) - 0.3, -0.6 - y);
  const cap: Sdf = (x, y, z) => Math.max((y - tunnelMound(x, 0) - 0.04) * 0.8, Math.abs(x) - T.cap, Math.abs(z) - 10.6, (x < 0 && Math.abs(z) < 1.5 ? 2.7 : 2.2) - y, -outer(x, y, z) - 0.05);
  const concrete: Look = { color: '#c9c4b6', pattern: 11 };
  return {
    name: 'tunnel', error: 0.012,
    mesh: merge(
      meshSdf(pipe, [-3.1, -0.4, -11.2, 3.1, 3.9, 11.2], 0.14, concrete),
      meshSdf(box(0, -0.05, 0, 1.95, 0.1, 11.2, 0.02), [-2.1, -0.2, -11.4, 2.1, 0.15, 11.4], 0.1, concrete),
      meshSdf(plate(1), [-8.8, -0.6, 10.3, 8.8, 6.9, 11.2], 0.085, concrete), meshSdf(plate(-1), [-8.8, -0.6, -11.2, 8.8, 6.9, -10.3], 0.085, concrete),
      meshSdf(cap, [-4.4, 2, -10.8, 4.4, 6.5, 10.8], 0.2, { color: C.leaf, pattern: 10 }),
    ),
  };
};

const TURNS = 3.25, DECK = 7.2;
const tower = (): GlbNode[] => {
  const steps: Sdf[] = [];
  const n = 52;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TURNS * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), y = ((i + 0.5) / n) * DECK;
    const tread = box(1.02, 0, 0, 0.76, 0.04, 0.24, 0.03);
    steps.push((x, py, z) => tread(c * x + s * z, py - y, -s * x + c * z));
  }
  // Only the nearest few treads matter at any height.
  const stairs: Sdf = (x, y, z) => {
    const i = Math.floor((y / DECK) * n);
    let d = 1;
    for (let k = Math.max(0, i - 4); k <= Math.min(n - 1, i + 4); k++) d = Math.min(d, steps[k]!(x, y, z));
    return d;
  };
  const legs: Sdf[] = [], posts: Sdf[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.0472 + 0.9, c = Math.cos(a), s = Math.sin(a);
    legs.push(limb(c * 3.1, -0.6, s * 3.1, c * 2.6, DECK, s * 2.6, 0.11));
    posts.push(limb(c * 2.72, DECK, s * 2.72, c * 2.72, DECK + 2.5, s * 2.72, 0.05));
  }
  // The deck opens over the whole of the stairs: the last tread is level with its edge.
  const well: Sdf = (x, y, z) => Math.max(Math.hypot(x, z) - 1.86, Math.abs(y - DECK) - 0.5);
  const deck = cut(cylinder(0, DECK - 0.07, 0, 2.95, 0.08, 0.04), well);
  const ramp = emptyMesh();
  const m = 130;
  for (let i = 0; i <= m; i++) {
    const a = (i / m) * TURNS * Math.PI * 2, y = (i / m) * DECK + 0.02;
    for (const r of [0.42, 1.84]) {
      ramp.position.push(Math.cos(a) * r, y, Math.sin(a) * r); ramp.normal.push(0, 1, 0); ramp.color.push(1, 1, 1); ramp.misc.push(0, 0, 0, 0);
    }
    if (i < m) { const k = i * 2; ramp.index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const B = { x: -2.3, z: 0.9 };
  return [
    { name: 'tower', error: 0.005, mesh: merge(
      meshSdf(deck, [-3.1, DECK - 0.25, -3.1, 3.1, DECK + 0.1, 3.1], 0.06, { color: C.wood, pattern: 12 }),
      meshSdf(union(...legs, limb(0, -0.5, 0, 0, DECK, 0, 0.16)), [-3.4, -0.6, -3.4, 3.4, DECK + 0.05, 3.4], 0.085, { color: C.white }),
      meshSdf(union(torusY(0, DECK + 1.0, 0, 2.72, 0.045), torusY(0, DECK + 0.55, 0, 2.72, 0.035), ...posts), [-2.9, DECK - 0.05, -2.9, 2.9, DECK + 2.6, 2.9], 0.05, { color: C.tomato, gloss: 0.4 })) },
    { name: 'tower_stairs', error: 0.004, mesh: merge(
      meshSdf(stairs, [-1.9, 0, -1.9, 1.9, DECK + 0.1, 1.9], 0.045, { color: C.wood }),
      meshSdf(both(ellipsoid(0, DECK + 2.4, 0, 3.3, 1.3, 3.3), (_x, y) => DECK + 2.42 - y), [-3.4, DECK + 2.3, -3.4, 3.4, DECK + 3.9, 3.4], 0.08, { color: C.sky, gloss: 0.3 }),
      meshSdf(blend(0.03, limb(B.x, DECK, B.z, B.x, DECK + 1.2, B.z, 0.05), sphere(B.x, DECK + 1.22, B.z, 0.08)), [B.x - 0.2, DECK, B.z - 0.2, B.x + 0.2, DECK + 1.35, B.z + 0.2], 0.028, { color: C.butter }),
      meshSdf(union(limb(B.x - 0.2, DECK + 1.36, B.z - 0.01, B.x + 0.14, DECK + 1.36, B.z - 0.13, 0.07, 0.05), limb(B.x - 0.14, DECK + 1.36, B.z + 0.15, B.x + 0.2, DECK + 1.36, B.z + 0.03, 0.07, 0.05)), [B.x - 0.35, DECK + 1.2, B.z - 0.3, B.x + 0.35, DECK + 1.5, B.z + 0.3], 0.02, { color: C.ink, gloss: 0.8 })) },
    { name: 'tower_ramp', mesh: ramp },
  ];
};

const curvedScreen = (w: number, h: number, y0: number, z0: number): Mesh => {
  const m = emptyMesh(), n = 12;
  m.uv = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = i / n, v = j / n;
    m.position.push((u - 0.5) * w, y0 + (v - 0.5) * h, z0 - 0.018 * ((u * 2 - 1) ** 2 + (v * 2 - 1) ** 2));
    m.normal.push(0, 0, 1); m.color.push(1, 1, 1); m.misc.push(0, 0, 0, 0); m.uv.push(u, v);
    if (i < n && j < n) { const a = j * (n + 1) + i; m.index.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); }
  }
  return m;
};

const fieldTv = (): GlbNode[] => {
  const face: Sdf = (x, y) => ((Math.abs(x + 0.08) / 0.36) ** 4 + (Math.abs(y - 0.62) / 0.28) ** 4) ** 0.25 * 0.28 - 0.28;
  const shellShape = cut(blend(0.08, box(0, 0.62, 0, 0.6, 0.4, 0.26, 0.1), ellipsoid(0, 0.62, -0.22, 0.42, 0.3, 0.26)), both(face, (_x, _y, z) => 0.17 - z), 0.02);
  const legs = [[-0.45, 0.16], [0.45, 0.16], [-0.4, -0.18], [0.4, -0.18]].map(([x, z]) => limb(x! * 0.85, 0.28, z!, x! * 1.1, -0.15, z! * 1.35, 0.034, 0.022));
  return [
    { name: 'field_tv', error: 0.003, mesh: merge(
      meshSdf(shellShape, [-0.75, 0.1, -0.6, 0.75, 1.1, 0.4], 0.028, { color: C.coral, gloss: 0.5 }),
      meshSdf(both(face, box(0, 0.62, 0.17, 0.5, 0.4, 0.03, 0.02)), [-0.55, 0.25, 0.1, 0.45, 1, 0.25], 0.02, { color: C.ink, gloss: 0.8 }),
      meshSdf(union(...legs), [-0.6, -0.15, -0.35, 0.6, 0.4, 0.35], 0.022, { color: C.wood }),
      meshSdf(union(sphere(0.46, 0.82, 0.26, 0.05), sphere(0.46, 0.65, 0.26, 0.05)), [0.38, 0.55, 0.18, 0.54, 0.9, 0.34], 0.016, { color: C.white, gloss: 0.6 }),
      meshSdf(union(limb(0, 1, -0.05, -0.3, 1.5, -0.1, 0.012), limb(0, 1, -0.05, 0.42, 1.32, -0.1, 0.012), sphere(0, 1.01, -0.05, 0.05)), [-0.4, 0.95, -0.2, 0.5, 1.55, 0.05], 0.015, { color: METAL, gloss: 0.8 })) },
    { name: 'field_tv_screen', mesh: (() => { const m = curvedScreen(0.7, 0.54, 0.62, 0.232); for (let i = 0; i < m.position.length; i += 3) m.position[i]! -= 0.08; return m; })() },
  ];
};

const whiteDoor = (): GlbNode[] => {
  const arch = (w: number, h: number): Sdf => (x, y) => vault(x, y, w, h, 2.6);
  return [
    { name: 'white_frame', error: 0.003, mesh: merge(
      meshSdf((x, y, z) => Math.max(arch(0.8, 2.24)(x, y, z), -arch(0.6, 2.04)(x, y, z), Math.abs(z) - 0.12, -0.3 - y), [-0.95, -0.35, -0.2, 0.95, 2.4, 0.2], 0.034, { color: C.white, gloss: 0.3 }),
      meshSdf(cylinder(0, -0.02, 0, 1.1, 0.06, 0.04), [-1.2, -0.12, -1.2, 1.2, 0.1, 1.2], 0.045, { color: C.stone })) },
    { name: 'white_leaf', error: 0.002, pivot: [-0.59, 0, 0], mesh: merge(
      meshSdf(leaf(0.59, 2.02, 0.035), [-0.7, -0.05, -0.1, 0.7, 2.15, 0.1], 0.026, { color: '#fffdf6', gloss: 0.4 }),
      meshSdf(union(sphere(0.42, 1, 0.08, 0.05), sphere(0.42, 1, -0.08, 0.05), cylinderZ(0.42, 1, 0, 0.02, 0.08, 0)), [0.3, 0.9, -0.2, 0.52, 1.1, 0.2], 0.016, { color: C.butter, gloss: 0.9 })) },
  ];
};

/** One flower. There are two hundred and twenty-four of them, all this one. */
const bloom = (): GlbNode => {
  const petals: Sdf[] = [];
  for (let i = 0; i < 6; i++) { const a = i * 1.0472; petals.push(ellipsoid(Math.cos(a) * 0.1, 0.62 + Math.sin(a) * 0.1, 0.02, 0.07, 0.07, 0.016)); }
  return { name: 'bloom', error: 0.006, mesh: merge(
    meshSdf(union(limb(0, -0.1, 0, 0, 0.6, 0, 0.019), ellipsoid(0.07, 0.2, 0, 0.075, 0.02, 0.028)), [-0.05, -0.1, -0.05, 0.17, 0.62, 0.05], 0.017, { color: C.leaf }),
    meshSdf(union(...petals), [-0.2, 0.42, -0.02, 0.2, 0.82, 0.06], 0.022, { color: C.pink }),
    meshSdf(sphere(0, 0.62, 0.035, 0.05), [-0.07, 0.55, -0.03, 0.07, 0.69, 0.1], 0.02, { color: C.butter })) };
};

/** Only ever seen as a shadow on the grass. */
const silhouette = (): GlbNode => ({ name: 'silhouette', error: 0.008, mesh: meshSdf(blend(0.08,
  ellipsoid(0, 1.55, 0, 0.115, 0.15, 0.125), limb(0, 1.4, 0, 0, 1.3, 0, 0.06), ellipsoid(0, 1.1, 0, 0.2, 0.32, 0.13), ellipsoid(0, 0.86, 0, 0.17, 0.14, 0.13),
  limb(-0.2, 1.3, 0, -0.27, 0.78, 0.04, 0.055, 0.04), limb(0.2, 1.3, 0, 0.27, 0.78, 0.04, 0.055, 0.04),
  limb(-0.09, 0.85, 0, -0.1, 0.04, 0, 0.085, 0.055), limb(0.09, 0.85, 0, 0.1, 0.04, 0, 0.085, 0.055)), [-0.4, -0.05, -0.25, 0.4, 1.75, 0.25], 0.045, { color: C.ink }) });

/** Head and shoulders, in units of half a head. It is placed very far away. */
const giant = (): GlbNode => ({ name: 'giant', error: 0.01, mesh: meshSdf(cut(blend(0.5,
  ellipsoid(0, 0, 0, 0.95, 1.2, 0.95), limb(0, -0.9, 0, 0, -2.6, -0.1, 0.4, 0.55), ellipsoid(0, -3.5, -0.2, 2.7, 0.95, 1), limb(-2.3, -3.6, -0.2, -2.9, -6, 0, 0.6, 0.5), limb(2.3, -3.6, -0.2, 2.9, -6, 0, 0.6, 0.5)),
union(ellipsoid(-0.34, 0.1, 0.95, 0.17, 0.24, 0.3), ellipsoid(0.34, 0.1, 0.95, 0.17, 0.24, 0.3)), 0.2), [-3.8, -6.2, -1.6, 3.8, 1.5, 1.6], 0.12, { color: C.sky }) });

const size = 0.72;
const smallChair = (): GlbNode => ({ name: 'chair', error: 0.003, mesh: meshSdf((x, y, z) => chairShape(x / size, y / size, z / size) * size, [-0.25, -0.02, -0.25, 0.25, 0.78, 0.25], 0.018, { color: C.sky, gloss: 0.3 }) });

export const buildPlaces = (): GlbNode[] => [
  ...bigTree(), ...park(), busStop(), ...yellowHouse(), tunnel(), ...tower(), ...fieldTv(), ...whiteDoor(), bloom(), silhouette(), giant(), smallChair(),
];
