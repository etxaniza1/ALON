import { metal, set } from './kit.ts';
import { merge, type Look, type Mesh } from './mesher.ts';
import { C } from './palette.ts';
import { brick, facing, pipe, pitch, roll, shift, spin, surround } from './solid.ts';

/** What a school is full of. Each stands or hangs at the origin and faces +Z; what hangs has its back at z = 0. */

const tin: Look = { color: '#aeb6b4', gloss: 0.8 }, steel: Look = { color: metal, gloss: 1 }, ply: Look = { color: '#d3a063', pattern: 6, gloss: 0.4 }, wood: Look = { color: C.wood, pattern: 6, gloss: 0.3 }, dark: Look = { color: C.ink, gloss: 0.4 };
const PAPER: Look = { color: '#f1ecdd' }, CREAM: Look = { color: '#e8e4d8', gloss: 0.4 };
export const LEGS_BLUE: Look = { color: '#4f6d78', gloss: 0.5 };

/** Bent tube and two bent boards. */
export const chair = merge(
  ...[-1, 1].flatMap((s) => [
    pipe([[s * 0.17, 0.44, 0.17], [s * 0.18, 0.4, 0.185], [s * 0.2, 0.01, 0.21]], 0.0115, LEGS_BLUE, 6),
    pipe([[s * 0.17, 0.44, 0.17], [s * 0.17, 0.435, -0.12], [s * 0.172, 0.46, -0.17], [s * 0.172, 0.85, -0.235]], 0.0115, LEGS_BLUE, 6),
    pipe([[s * 0.17, 0.43, -0.13], [s * 0.18, 0.38, -0.16], [s * 0.2, 0.01, -0.22]], 0.0115, LEGS_BLUE, 6),
    spin([[0.016, 0], [0.016, 0.03], [0, 0.03]], dark, 8),
  ].map((m, i) => (i === 3 ? shift(m, s * 0.2, 0, 0.21) : m))),
  brick(-0.195, 0.195, 0.448, 0.462, -0.17, 0.2, ply, 0.005, 0.2), shift(pitch(brick(-0.195, 0.195, 0.0, 0.018, 0, 0.04, ply, 0.005), 0.5), 0, 0.44, 0.195),
  shift(pitch(brick(-0.19, 0.19, -0.1, 0.1, -0.007, 0.007, ply, 0.005, 0.2), -0.17), 0, 0.755, -0.205));

/** One person's desk. They sit on its -Z side. */
export const desk = merge(
  brick(-0.33, 0.33, 0.735, 0.757, -0.24, 0.24, { color: '#dcb27a', pattern: 6, gloss: 0.5 }, 0.005, 0.22), brick(-0.29, 0.29, 0.62, 0.628, -0.2, 0.18, tin, 0.002),
  brick(-0.29, 0.29, 0.62, 0.735, 0.175, 0.182, tin, 0.002),
  ...[-1, 1].flatMap((s) => [
    pipe([[s * 0.29, 0.725, -0.19], [s * 0.29, 0.725, 0.19]], 0.012, LEGS_BLUE, 6), pipe([[s * 0.29, 0.73, 0.18], [s * 0.3, 0.01, 0.2]], 0.012, LEGS_BLUE, 6), pipe([[s * 0.29, 0.73, -0.18], [s * 0.3, 0.01, -0.2]], 0.012, LEGS_BLUE, 6),
    pipe([[s * 0.3, 0.12, 0.19], [s * 0.3, 0.12, -0.19]], 0.009, LEGS_BLUE, 6)]));
/** A sheet and a pencil, left as they were. */
export const paper = (a = 0.1): Mesh => merge(set(brick(-0.075, 0.075, 0.757, 0.7585, -0.105, 0.105, PAPER, 0), 0, 0, a), set(pipe([[0, 0.762, -0.08], [0, 0.762, 0.08]], 0.004, { color: C.butter }, 6), 0.13, -0.03, 0.4 + a));

const casing = (half: number, h: number, look: Look): Mesh => merge(
  brick(-half - 0.09, -half, 0, h + 0.09, 0, 0.035, look, 0.008), brick(half, half + 0.09, 0, h + 0.09, 0, 0.035, look, 0.008), brick(-half, half, h, h + 0.09, 0, 0.035, look, 0.008));
const lever = (x: number, s: 1 | -1): Mesh => merge(shift(brick(-0.02, 0.02, -0.075, 0.075, 0, 0.008, steel, 0.003), x, 1.02, 0.012), pipe([[x, 1.05, 0.01], [x, 1.05, 0.055], [x + s * 0.02, 1.05, 0.064], [x + s * 0.115, 1.05, 0.064]], 0.009, steel, 8));
const RAIL: Look = { color: '#6f7f77', gloss: 0.35 };
/** The leaf of a door with a pane in it, hinged on neither side yet: `half` wide each way. */
export const classLeaf = (half: number, h: number, color: string, plate = true): Mesh => {
  const look: Look = { color, gloss: 0.4 };
  return merge(brick(-half, half, 0.01, 1.42, -0.02, 0.012, look, 0.004), brick(-half, half, 1.9, h, -0.02, 0.012, look, 0.004), brick(-half, -0.2, 1.42, 1.9, -0.02, 0.012, look, 0.004), brick(0.2, half, 1.42, 1.9, -0.02, 0.012, look, 0.004),
    shift(surround(0.2, 0.24, 0.022, 0.006, 0.02, RAIL), 0, 1.66, 0), brick(-0.2, 0.2, 1.42, 1.9, -0.012, -0.004, { color: '#1d272b', gloss: 1, pattern: 13 }, 0),
    ...(plate ? [brick(-half + 0.06, half - 0.06, 0.03, 0.27, 0.012, 0.016, steel, 0.002)] : []));
};
/** Shut, with a name plate beside it that has been left blank. */
export const classDoor = merge(casing(0.46, 2.08, RAIL), classLeaf(0.455, 2.075, '#8fa79a'), lever(-0.38, 1),
  shift(merge(brick(-0.11, 0.11, -0.05, 0.05, 0, 0.012, CREAM, 0.003), brick(-0.12, 0.12, -0.06, 0.06, 0, 0.006, dark, 0.002)), 0.76, 1.62, 0), brick(-0.15, 0.15, 2.23, 2.35, 0, 0.014, CREAM, 0.004));
export const opened = (half: number, h: number): Mesh => casing(half, h, RAIL);

export const tubeLamp = merge(brick(-0.7, 0.7, -0.05, 0, -0.07, 0.07, CREAM, 0.008), ...[-1, 1].map((s) => pitch(brick(-0.7, 0.7, -0.008, 0, 0.0, 0.11, { color: '#d5dbd8', gloss: 0.5 }, 0.002), s * 0.5)).map((m, i) => (i ? shift(m, 0, -0.03, 0.065) : shift(set(m, 0, 0, Math.PI), 0, -0.03, -0.065))),
  ...[-0.045, 0.045].map((z) => pipe([[-0.64, -0.085, z], [0.64, -0.085, z]], 0.014, { color: '#e9f4f2', lampGlow: 1 }, 8)), ...[-0.66, 0.66].map((x) => brick(x - 0.014, x + 0.014, -0.11, -0.04, -0.07, 0.07, dark, 0.003)));

export const frame = (w: number, h: number, color: string): Mesh => merge(surround(w, h, 0.03, 0, 0.026, { color, gloss: 0.4, pattern: 6 }, 0.006), brick(-w + 0.045, w - 0.045, -h + 0.045, h - 0.045, 0.002, 0.012, { color: '#cfc6b0', pattern: 9 }, 0, 0.09), surround(w - 0.045, h - 0.045, 0.043, 0.002, 0.0125, { color: '#efe9da' }, 0));

/** The shader draws on it: corners say where they are by their colour. */
const drawn = (m: Mesh): Mesh => ({ ...m, color: m.color.map((_, i) => (i % 3 === 2 ? 0 : m.position[i]! > 0 ? 1 : 0)) });
/** Paper on cork. Patterns from 30 on are children's drawings: the same hill and the same house, every one of them. */
const sheet = (x: number, y: number, a: number, w: number, h: number, look: Look, curl = 0.1): Mesh => shift(roll(merge(pitch((look.pattern ?? 0) >= 30 ? drawn(brick(-w, w, -h, h, 0, 0.002, look, 0)) : brick(-w, w, -h, h, 0, 0.002, look, 0), curl * 0.3), shift(facing(spin([[0, 0], [0.009, 0], [0.006, 0.012], [0, 0.014]], { color: C.tomato, gloss: 0.7 }, 8)), 0, h - 0.018, 0.004)), a), x, y, 0.017);
const cork = merge(brick(-0.78, 0.78, -0.48, 0.48, 0, 0.014, { color: '#b08a58', pattern: 9 }, 0, 0.3), surround(0.78, 0.48, 0.035, 0, 0.026, wood));
export const board = merge(cork, ...([[-0.52, 0.12, 0.05], [-0.2, 0.2, -0.04], [0.16, 0.08, 0.03], [-0.38, -0.28, 0.02], [0.3, -0.27, 0.06]] as const).map(([x, y, a]) => sheet(x, y, a, 0.1, 0.145, PAPER)), sheet(0.5, 0.28, -0.07, 0.1, 0.03, PAPER));
export const drawings = merge(cork, ...Array.from({ length: 10 }, (_, i) => sheet(-0.58 + (i % 5) * 0.29, i < 5 ? 0.22 : -0.22, Math.sin(i * 7.1) * 0.07, 0.125, 0.09, { color: '#f4efe0', pattern: 30 + i })));

export const hooks = merge(brick(-1.1, 1.1, 1.52, 1.61, 0, 0.022, wood, 0.006), brick(-1.1, 1.1, 1.72, 1.735, 0, 0.2, wood, 0.004), ...[-0.9, 0, 0.9].map((x) => brick(x - 0.01, x + 0.01, 1.6, 1.72, 0.02, 0.16, steel, 0.002)),
  ...Array.from({ length: 8 }, (_, i) => { const x = -0.96 + i * 0.274; return merge(pipe([[x, 1.57, 0.02], [x, 1.55, 0.07], [x, 1.575, 0.088]], 0.007, steel, 6), pipe([[x, 1.545, 0.02], [x, 1.52, 0.045], [x, 1.535, 0.058]], 0.006, steel, 6)); }));
export const bench = merge(...[-0.105, 0, 0.105].map((z) => brick(-1.08, 1.08, 0.42, 0.445, z - 0.045, z + 0.045, wood, 0.008, 0.3)), ...[-0.9, 0, 0.9].flatMap((x) => [pipe([[x, 0.01, 0.13], [x, 0.41, 0.12], [x, 0.41, -0.12], [x, 0.01, -0.13]], 0.014, LEGS_BLUE, 6)]), pipe([[-0.9, 0.14, -0.13], [0.9, 0.14, -0.13]], 0.01, LEGS_BLUE, 6));

const LOCKER: Look = { color: '#7d98a6', gloss: 0.45 };
/** Eight narrow doors. The `ajar` one stands a hand's breadth open, and there is nothing in it. */
export const lockers = (ajar = -1): Mesh => {
  const w = 0.342, parts: Mesh[] = [brick(-1.38, 1.38, 0, 0.09, -0.2, 0.15, { color: '#4d5c63' }, 0.004), brick(-1.38, 1.38, 1.76, 1.8, -0.2, 0.19, LOCKER, 0.006), brick(-1.38, 1.38, 0.09, 1.76, -0.2, -0.18, LOCKER, 0)];
  for (let i = 0; i <= 8; i++) { const x = -1.368 + i * w; parts.push(brick(x - 0.008, x + 0.008, 0.09, 1.76, -0.18, 0.165, LOCKER, 0, 0.3)); }
  for (let i = 0; i < 8; i++) {
    const x0 = -1.368 + i * w + 0.012, door = merge(brick(0, w - 0.024, 0.1, 1.75, 0, 0.018, LOCKER, 0.004, 0.3), ...[0, 1, 2, 3].map((k) => brick(0.08, w - 0.104, 1.5 + k * 0.04, 1.512 + k * 0.04, 0.018, 0.022, { color: '#33424a' }, 0)), brick(0.1, w - 0.124, 1.34, 1.4, 0.018, 0.021, CREAM, 0.001), brick(w - 0.07, w - 0.05, 0.9, 1.0, 0.018, 0.034, steel, 0.003));
    parts.push(set(door, x0, 0.168, i === ajar ? -0.62 : 0));
  }
  return merge(...parts);
};
const IVORY: Look = { color: '#dcd8c8', gloss: 0.5 };
export const radiator = merge(...Array.from({ length: 14 }, (_, i) => { const x = -0.71 + i * 0.109; return merge(brick(x - 0.042, x + 0.042, 0.13, 0.77, 0.035, 0.06, IVORY, 0.012, 0.3), brick(x - 0.03, x + 0.03, 0.15, 0.75, -0.05, -0.03, IVORY, 0.008, 0.3)); }), brick(-0.76, 0.76, 0.17, 0.22, -0.04, 0.05, IVORY, 0.01), brick(-0.76, 0.76, 0.68, 0.73, -0.04, 0.05, IVORY, 0.01),
  pipe([[-0.76, 0.2, 0], [-0.86, 0.2, 0], [-0.88, 0.18, 0], [-0.88, -0.01, 0]], 0.014, IVORY, 6), shift(roll(spin([[0, 0], [0.028, 0], [0.03, 0.05], [0, 0.055]], dark, 10), Math.PI / 2), -0.76, 0.2, 0), ...[-0.6, 0.6].map((x) => brick(x - 0.02, x + 0.02, 0, 0.14, -0.02, 0.02, IVORY, 0.004)));

export const clock = merge(facing(spin([[0.175, 0], [0.18, 0.035], [0.165, 0.045], [0.16, 0.03]], { color: C.ink, gloss: 0.6 }, 32)), facing(spin([[0.162, 0.03], [0, 0.03]], { color: C.white, gloss: 0.3 }, 32)),
  ...Array.from({ length: 12 }, (_, i) => roll(brick(-0.004, 0.004, i % 3 ? 0.13 : 0.118, 0.148, 0.03, 0.032, dark, 0), (i * Math.PI) / 6)), roll(brick(-0.004, 0.004, -0.02, 0.125, 0.034, 0.037, dark, 0), 0), roll(brick(-0.006, 0.006, -0.02, 0.08, 0.037, 0.04, dark, 0), -2.2));

/** A round red one, on its hook. */
export const extinguisher = merge(spin([[0, 0.45], [0.075, 0.45], [0.08, 0.47], [0.08, 0.86], [0.06, 0.93], [0.024, 0.955], [0.024, 0.99], [0, 0.99]], { color: '#b5382b', gloss: 0.8 }, 20), brick(-0.05, 0.05, 0.6, 0.76, 0.079, 0.082, CREAM, 0), brick(-0.014, 0.014, 0.985, 1.02, -0.03, 0.09, dark, 0.003), pipe([[0.02, 0.98, 0], [0.09, 0.96, 0.02], [0.1, 0.8, 0.03], [0.095, 0.62, 0.03]], 0.009, dark, 6), brick(-0.1, 0.1, 1.2, 1.4, -0.09, -0.084, { color: '#b5382b' }, 0));
/** Water used to come out of it. */
export const fountain = merge(brick(-0.24, 0.24, 0.62, 0.9, 0, 0.32, { color: '#e4e6e2', gloss: 0.9 }, 0.02), brick(-0.19, 0.19, 0.9, 0.905, 0.04, 0.28, { color: '#b9c0be', gloss: 1 }, 0), brick(-0.24, 0.24, 0.9, 1.18, 0, 0.022, { color: '#e4e6e2', gloss: 0.9 }, 0.006), pipe([[-0.12, 0.9, 0.08], [-0.12, 0.99, 0.08], [-0.12, 1.02, 0.11], [-0.12, 1.0, 0.15]], 0.011, steel, 8), pipe([[0.05, 0.62, 0.12], [0.05, 0.4, 0.12], [0.05, 0.36, 0.06], [0.05, 0.36, 0]], 0.02, steel, 8));
export const bin = merge(spin([[0, 0.01], [0.12, 0.01], [0.15, 0.36], [0.155, 0.37], [0.145, 0.37], [0.115, 0.03], [0, 0.03]], { color: '#5b7a74', gloss: 0.3 }, 18));
/** A satchel, with its flap down. */
export const satchel = (color: string): Mesh => merge(brick(-0.17, 0.17, 0, 0.25, -0.05, 0.05, { color, gloss: 0.35 }, 0.02), shift(brick(-0.175, 0.175, -0.17, 0.01, 0, 0.012, { color, gloss: 0.5 }, 0.006), 0, 0.25, 0.05), ...[-0.09, 0.09].map((x) => merge(brick(x - 0.012, x + 0.012, 0.04, 0.2, 0.062, 0.067, { color: '#4a3324' }, 0.002), brick(x - 0.017, x + 0.017, 0.07, 0.1, 0.066, 0.072, steel, 0.002))), pipe([[-0.06, 0.25, 0], [-0.05, 0.3, 0], [0.05, 0.3, 0], [0.06, 0.25, 0]], 0.009, { color: '#4a3324' }, 6));
/** Indoor shoes, side by side. */
export const shoes = (color: string): Mesh => merge(...[-0.06, 0.06].map((x) => shift(merge(brick(-0.04, 0.04, 0, 0.016, -0.11, 0.12, CREAM, 0.006), brick(-0.038, 0.038, 0.016, 0.05, 0.02, 0.115, { color }, 0.016), brick(-0.038, 0.038, 0.016, 0.07, -0.108, -0.09, { color }, 0.006), brick(-0.038, -0.03, 0.016, 0.06, -0.1, 0.03, { color }, 0.003), brick(0.03, 0.038, 0.016, 0.06, -0.1, 0.03, { color }, 0.003)), x, 0, 0)));

/** The front of a classroom. */
export const blackboard = merge(brick(-1.8, 1.8, 0.9, 2.1, 0, 0.018, { color: '#24423a', pattern: 21, gloss: 0.15 }, 0, 0.25), shift(surround(1.8, 0.6, 0.045, 0, 0.034, wood, 0.006), 0, 1.5, 0), brick(-1.8, 1.8, 0.83, 0.845, 0, 0.09, wood, 0.004), ...[[-1.2, 0.05], [-1.1, 0.03], [0.4, 0.06]].map(([x, l]) => pipe([[x!, 0.852, 0.05], [x! + l!, 0.852, 0.055]], 0.006, { color: C.white }, 6)), brick(0.9, 1.05, 0.845, 0.885, 0.02, 0.075, { color: '#6d5a48' }, 0.006));
export const teacherDesk = merge(brick(-0.75, 0.75, 0.74, 0.77, -0.36, 0.36, wood, 0.008, 0.3), brick(-0.7, 0.7, 0.2, 0.74, -0.32, -0.3, wood, 0.004, 0.3), brick(-0.7, -0.68, 0.02, 0.74, -0.32, 0.32, wood, 0.004, 0.3), brick(0.32, 0.7, 0.1, 0.74, -0.3, 0.32, wood, 0.006, 0.3), ...[0.18, 0.39, 0.6].map((y) => merge(brick(0.34, 0.68, y - 0.07, y + 0.1, 0.32, 0.332, wood, 0.004), pipe([[0.46, y + 0.02, 0.332], [0.46, y + 0.02, 0.35], [0.56, y + 0.02, 0.35], [0.56, y + 0.02, 0.332]], 0.006, steel, 6))));
/** A long, thin book, open. Its lines have been filled in as far as half way down. */
export const register = merge(...[-1, 1].map((s) => shift(roll(brick(-0.11, 0.11, 0, 0.008, -0.16, 0.16, { color: '#f1ecdd', pattern: 22 }, 0), s * 0.05), s * 0.112, 0.776, 0)), brick(-0.235, 0.235, 0.77, 0.775, -0.17, 0.17, { color: '#7c2f28' }, 0.002));
/** Whoever speaks out of it. */
export const speaker = merge(brick(-0.16, 0.16, -0.11, 0.11, 0, 0.11, wood, 0.01), brick(-0.13, 0.13, -0.08, 0.08, 0.11, 0.113, { color: '#3b3a36' }, 0), ...Array.from({ length: 7 }, (_, i) => brick(-0.13, 0.13, -0.068 + i * 0.022, -0.062 + i * 0.022, 0.112, 0.118, wood, 0.001)));
export const shelves = (seed: number): Mesh => { const n = 3; return merge(brick(-0.6, -0.57, 0, 1.5, 0, 0.3, wood, 0.004, 0.3), brick(0.57, 0.6, 0, 1.5, 0, 0.3, wood, 0.004, 0.3), brick(-0.57, 0.57, 0, 1.5, 0, 0.012, wood, 0, 0.3), ...Array.from({ length: n + 1 }, (_, i) => brick(-0.57, 0.57, 0.06 + i * 0.46, 0.085 + i * 0.46, 0.012, 0.29, wood, 0.003, 0.3)),
  ...Array.from({ length: n * 16 }, (_, k) => { const i = Math.floor(k / 16), j = k % 16, r = Math.abs(Math.sin(k * 12.9 + seed * 7.3) * 43758.5) % 1; if (r < 0.22) return brick(0, 0.001, 0, 0.001, 0, 0.001, wood, 0); const x = -0.54 + j * 0.067, h = 0.24 + r * 0.1; return brick(x, x + 0.045 + r * 0.015, 0.085 + i * 0.46, 0.085 + i * 0.46 + h, 0.06, 0.24, { color: ['#8a4a3c', '#46636e', '#b4935a', '#5d6f52', '#cfc6b0'][Math.floor(r * 50) % 5]! }, 0.003); })); };
/** Slats, let down. The light comes through between them. */
export const blind = (half: number, y0: number, y1: number): Mesh => merge(brick(-half, half, y1 - 0.05, y1, -0.03, 0.03, CREAM, 0.004), brick(-half, half, y0 - 0.01, y0 + 0.015, -0.02, 0.02, CREAM, 0.003), ...Array.from({ length: Math.floor((y1 - y0 - 0.07) / 0.045) }, (_, i) => shift(pitch(brick(-half, half, -0.001, 0.001, -0.024, 0.024, { color: '#efe9d8', gloss: 0.3, dayGlow: 0.35 }, 0, 0.5), 0.75), 0, y0 + 0.04 + i * 0.045, 0)));
/** The frame of a window, two panes over two, `deep` in its wall. */
export const windowFrame = (half: number, y0: number, y1: number, deep: number, across = true): Mesh => {
  const w: Look = { color: '#eceade', gloss: 0.4 }, y = (y0 + y1) / 2, h = (y1 - y0) / 2;
  return merge(shift(surround(half, h, 0.07, 0, 0.022, w, 0.006), 0, y, 0), shift(surround(half - 0.05, h - 0.05, 0.05, -deep, -deep + 0.05, w), 0, y, 0), brick(-0.022, 0.022, y0 + 0.05, y1 - 0.05, -deep, -deep + 0.045, w, 0.004),
    ...(across ? [brick(-half + 0.05, half - 0.05, y + h * 0.35, y + h * 0.35 + 0.035, -deep, -deep + 0.045, w, 0.004)] : []), brick(-half - 0.12, half + 0.12, y0 - 0.045, y0, -deep, 0.09, w, 0.01, 0.3),
    // The sides of the hole itself.
    brick(-half - 0.001, -half, y0, y1, -deep, 0, w, 0, 0.2), brick(half, half + 0.001, y0, y1, -deep, 0, w, 0, 0.2), brick(-half, half, y1, y1 + 0.001, -deep, 0, w, 0, 0.3));
};
/** A corded telephone, off its hook. */
export const telephone = merge(brick(-0.1, 0.1, 0, 0.05, -0.08, 0.09, dark, 0.014), shift(pitch(brick(-0.09, 0.09, 0, 0.05, -0.06, 0.06, dark, 0.014), 0.45), 0, 0.04, 0), shift(facing(spin([[0, 0], [0.055, 0], [0.055, 0.008], [0.02, 0.01], [0, 0.01]], CREAM, 20)), 0, 0.09, 0.055) , set(merge(brick(-0.1, 0.1, 0.012, 0.034, -0.014, 0.014, dark, 0.008), ...[-0.1, 0.1].map((x) => shift(spin([[0, 0], [0.028, 0], [0.03, 0.03], [0, 0.034]], dark, 14), x, 0, 0))), 0.24, 0.05, 0.7), pipe([[0.05, 0.02, -0.07], [0.12, 0.006, -0.1], [0.2, 0.006, -0.06], [0.24, 0.006, 0.0]], 0.005, dark, 5));
/** A narrow table against a wall. */
export const sideTable = merge(brick(-0.42, 0.42, 0.72, 0.745, 0, 0.3, wood, 0.008, 0.3), brick(-0.39, 0.39, 0.62, 0.72, 0.02, 0.28, wood, 0.004), ...[-0.37, 0.37].flatMap((x) => [0.04, 0.26].map((z) => brick(x - 0.018, x + 0.018, 0, 0.62, z - 0.018, z + 0.018, wood, 0.004))));
export const pot = (): Mesh => merge(spin([[0, 0], [0.12, 0], [0.16, 0.26], [0.175, 0.26], [0.175, 0.3], [0.155, 0.3], [0.15, 0.27], [0, 0.27]], { color: '#b06a48', gloss: 0.2 }, 20), ...Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, r = 0.1 + 0.02 * (i % 3), h = 0.5 + 0.12 * (i % 4); return pipe([[0, 0.26, 0], [Math.cos(a) * r * 0.7, 0.26 + h * 0.6, Math.sin(a) * r * 0.7], [Math.cos(a) * r * 2.1, 0.26 + h * 0.75, Math.sin(a) * r * 2.1]], 0.008, { color: '#5b6b34' }, 5); }));
/** A strip of carpet, its fringe towards both ends. */
export const runner = (l: number, w: number): Mesh => merge(brick(-w, w, 0.0, 0.008, -l, l, { color: '#8a3b34', pattern: 23 }, 0.002, 0.3), ...[-1, 1].map((s) => brick(-w, w, 0, 0.004, s * l - (s < 0 ? 0.04 : 0), s * l + (s > 0 ? 0.04 : 0), { color: '#d9c79c' }, 0)));
