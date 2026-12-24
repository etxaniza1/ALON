import { crafted } from './crafted.ts';
import { set } from './kit.ts';
import { emptyMesh, merge, type Mesh } from './mesher.ts';
import { brick } from './solid.ts';

/**
 * What a school is full of, as tools/blender/school.py has made it. Each stands or hangs at the origin and
 * faces +Z; what hangs has its back at z = 0. Only what the shader draws on is made here.
 */
export const made = crafted('school.bin.gz');

export const chair = made('chair'), desk = made('desk'), bench = made('bench'), hooks = made('hooks'), radiator = made('radiator'), clock = made('school_clock'), extinguisher = made('extinguisher'), fountain = made('fountain'), bin = made('bin');
export const classDoor = made('class_door'), tubeLamp = made('tube_lamp'), board = made('board'), blackboard = made('blackboard'), teacherDesk = made('teacher_desk'), register = made('register'), speaker = made('speaker'), blind = made('blind');
export const telephone = made('telephone'), sideTable = made('side_table'), plant = made('plant');
/** A sheet and a pencil, left as they were. */
export const paper = (a = 0.1): Mesh => set(made('paper'), 0, 0, a);
/** Eight narrow doors. The `ajar` one stands a hand's breadth open, and there is nothing in it. */
export const lockers = (ajar?: 2 | 3 | 5): Mesh => made(ajar ? `lockers_${ajar}` : 'lockers');
export const satchel = (color: 'red' | 'blue' | 'olive'): Mesh => made(`satchel_${color}`);
export const shoes = (color: 'red' | 'blue' | 'grey'): Mesh => made(`shoes_${color}`);
export const shelves = (n: 1 | 2 | 4 | 5): Mesh => made(`shelves_${n}`);
/** The small ones of the hall come in three heights and two woods. */
export const frame = (kind: 'wide' | 'tall' | 'big' | `${'wood' | 'pale'}_${0 | 1 | 2}`): Mesh => made(`frame_${kind}`);
export const windowFrame = (where: 'corridor' | 'room' | 'yard' | 'class' | 'canteen' | 'hall'): Mesh => made(`window_${where}`);

/** A drawing, pinned by its top, its lower corners a little off the board. Where on it one is, the shader is told by its colour. */
const drawing = (x: number, y: number, a: number, id: number): Mesh => {
  const m = emptyMesh(), w = 0.125, h = 0.09, nu = 6, nv = 5, c = Math.cos(a), s = Math.sin(a);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, px = (u * 2 - 1) * w, py = (v * 2 - 1) * h, d = 1 - v, side = (u * 2 - 1) ** 2, lift = 0.012 + 0.012 * ((id * 7) % 5) / 4;
    m.position.push(x + px * c - py * s, y + px * s + py * c, 0.0155 + lift * d * d * (0.4 + 0.6 * side)); m.normal.push(0, 0.25 * d * (0.4 + 0.6 * side), 1); m.color.push(u, v, 0); m.misc.push(0, 0, (30 + id) / 255, 0);
    if (i < nu && j < nv) { const k = j * (nu + 1) + i; m.index.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
  }
  return m;
};
/** Patterns from 30 on are children's drawings: the same hill and the same house, every one of them. */
export const drawings = merge(made('drawings_board'), ...Array.from({ length: 10 }, (_, i) => drawing(-0.58 + (i % 5) * 0.29, i < 5 ? 0.22 : -0.22, Math.sin(i * 7.1) * 0.07, i)));

/** A strip of carpet, its fringe towards both ends. */
export const runner = (l: number, w: number): Mesh => merge(brick(-w, w, 0, 0.008, -l, l, { color: '#8a3b34', pattern: 23 }, 0.003, 0.2), set(made('fringe'), 0, l), set(made('fringe'), 0, -l, Math.PI));
