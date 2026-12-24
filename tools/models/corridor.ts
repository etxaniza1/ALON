import { CORNER, DESKS, DRAWN, EMPTY, END, GATE, LAMPS, LEGS, LEG_IDS, ROOM, ROOM_WINDOWS, SHUT, TUCKED, TWICE, WINDOWS, at, wall, type LegId } from '../../src/world/corridor/layout.ts';
import type { BakeLight } from './bake.ts';
import { crafted } from './crafted.ts';
import type { GlbNode } from './glb.ts';
import { Lot, boxed, set, sheet } from './kit.ts';
import { emptyMesh, filterTriangles, merge, meshSdf, type Mesh } from './mesher.ts';
import * as T from './schoolThings.ts';
import { box, union, type Sdf } from './sdf.ts';
import { brick, sheetY, wallFace } from './solid.ts';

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
/** The hole the last doors stand in. */
const way = box(END.x, (END.h + 0.6) / 2 - 0.5, END.z, END.half + 0.09, (END.h + 0.6) / 2 + 0.5, 0.4, 0.004);
const doorway = box(ROOM.x0, ROOM.door.h / 2 - 0.475, ROOM.door.z, 0.5, ROOM.door.h / 2 + 0.525, ROOM.door.half + 0.05, 0.004);
const open: Sdf = (x, y, z) => Math.max(Math.min(...legs.map((l) => l(x, y, z)), mouth(x, y, z), holes(x, y, z), doorway(x, y, z), way(x, y, z)), -y);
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
      { name: 'shell_school', mesh: stretch(OUTER - 0.8, mid + 0.4, 3.2, 38, school.h, (x, z) => x <= mid && z < END.z + 0.12) },
    ],
  };
};

// ---------------------------------------------------------------- what is in it, each at the origin facing +Z

const made = crafted('house.bin.gz');
/** How far a surface may be moved to save triangles, in metres. */
const FAIR = 0.0009;

const dome = made('dome');

/** The doors of the house, all the same one. */
const homeDoor = made('home_door');
/** The one from the house, or another like it. */
export const coat = made('coat_hung');
/** Two leaves full of light. What is behind the glass cannot be made out. Each is hung at x = 0 and goes towards `s`. */
const GLASS = { color: '#fff6e2', dayGlow: 1, pattern: 12 };
const lastLeaf = (s: 1 | -1): Mesh => {
  const w = END.half - 0.006, x0 = s * 0.12, x1 = s * (w - 0.12);
  return merge(T.made(s > 0 ? 'last_a' : 'last_b'), brick(Math.min(x0, x1), Math.max(x0, x1), 1.01, END.h - 0.14, -0.004, 0.004, GLASS, 0));
};
const lastFrame = (): Mesh => merge(T.made('last_frame'), brick(-END.half, END.half, END.h + 0.09, END.h + 0.53, -0.004, 0.004, GLASS, 0));

// ---------------------------------------------------------------- where it all goes

export const LIGHTS: BakeLight[] = [];
const buildSets = (): { twice: Mesh; rest: GlbNode[]; solids: GlbNode[] } => {
  const rooms = Object.fromEntries(LEG_IDS.map((id) => [id, new Lot()])) as Record<LegId, Lot>;
  const of = (s: number): Lot => rooms[LEG_IDS.filter((id) => s >= LEGS[id].s).pop()!];
  const hang = (m: Mesh, s: number, side: 1 | -1, y = 0, off = 0, solid = y < 2.1): void => { const w = wall(s, side, off); of(s).add(m, w.x, w.z, w.yaw, y, solid); };

  for (const { s, tube: school_ } of LAMPS) {
    const { x, z, dx, dz, leg } = at(s);
    of(s).add(school_ ? T.tubeLamp : dome, x, z, school_ ? Math.atan2(-dz, dx) : 0, leg.h - (school_ ? 0 : 0.01), false);
    LIGHTS.push({ p: [x, leg.h - (school_ ? 0.24 : 0.22), z], r: school_ ? 0.3 : 0.12, power: school_ ? 2.1 : 1.05, channel: school_ ? 1 : 0, down: false });
  }
  for (const d of SHUT) hang(d.school ? T.classDoor : homeDoor, d.s, d.side);
  // The photographs of the hall, again and again, without the photographs.
  for (const [s, side] of [[12.9, -1], [15.3, -1], [15.9, 1], [19.5, 1], [20, -1], [22.9, -1], [23.6, 1], [27, 1], [27.6, -1], [30, -1]] as const) hang(T.frame(`${s > 20 ? 'pale' : 'wood'}_${(Math.round(s * 10) % 3) as 0 | 1 | 2}`), s, side, 1.5);
  // Bigger, and too high, as in a school.
  for (const [s, side] of [[32.8, 1], [36.4, 1], [41, 1]] as const) hang(T.frame('wide'), s, side, 1.72);
  // What a hall has in it.
  const flat = (m: Mesh, s: number, aside = 0, y = 0, turn = 0): void => { const { x, z, dx, dz } = at(s); of(s).add(m, x - dz * aside, z + dx * aside, Math.atan2(dx, dz) + turn, y, false); };
  flat(T.runner(2.6, 0.42), 17); flat(T.runner(2.6, 0.42), 24.4);
  hang(T.sideTable, 20.2, -1); hang(T.telephone, 20.05, -1, 0.745, 0.15);
  hang(T.plant, 30.6, 1, 0, 0.22);
  // And then a school, a piece at a time.
  hang(T.radiator, 34.6, 1, 0, 0.09); hang(T.extinguisher, 35.35, -1, 0, 0.1);
  hang(T.board, 36.8, -1, 1.55); hang(T.drawings, 71, -1, 1.5); hang(T.drawings, 65.2, 1, 1.5);
  hang(T.lockers(5), 46.2, 1, 0, 0.21); hang(T.fountain, 45.4, -1);
  hang(T.hooks, 40.4, -1); hang(T.bench, 40.4, -1, 0, 0.24);
  for (const s of [59, 65]) { hang(T.hooks, s, -1); hang(T.bench, s, -1, 0, 0.24); }
  hang(coat, 64.72, -1, 0.33); hang(coat, 58.05, -1, 0.33);
  hang(T.satchel('red'), 58.5, -1, 0.445, 0.25); hang(T.satchel('blue'), 65.75, -1, 0.445, 0.25); hang(T.satchel('olive'), 39.75, -1, 0.445, 0.25);
  // Under the benches, their shoes. All of them point at the wall but one pair.
  for (const [s, c, turn] of [[58.3, 'red', 1], [58.7, 'blue', 1], [59.4, 'grey', 1], [64.4, 'grey', 1], [64.9, 'red', 0], [65.6, 'blue', 1], [39.9, 'grey', 1], [40.8, 'blue', 1]] as const) { const w = wall(s, -1, 0.24); of(s).add(T.shoes(c), w.x, w.z, w.yaw + (turn ? Math.PI : 0) + Math.sin(s * 9) * 0.12, 0, false); }
  hang(T.lockers(), 52.8, -1, 0, 0.21); hang(T.lockers(2), 77.2, -1, 0, 0.21); hang(T.extinguisher, 69.8, -1, 0, 0.1); hang(T.bin, 72.6, -1, 0, 0.22); hang(T.fountain, 78.4, 1);
  for (const z of WINDOWS.z) {
    rooms.school.add(T.windowFrame('corridor'), OUTER, z, Math.PI / 2).add(T.radiator, OUTER + 0.11, z, Math.PI / 2).add(paneSheet(), OUTER - 0.29, z, Math.PI / 2, 0, false);
    for (const dz of [-0.45, 0.45]) LIGHTS.push({ p: [OUTER - 0.02, 1.75, z + dz], r: 0.4, power: 3.4, channel: 2, down: false });
  }
  // A hair further back than the leaves themselves: whoever jumps at them is not to be caught on it.
  const { half: gap, h: top } = END;
  for (const [x0, x1, y0] of [[-gap - 0.1, -gap, 0], [gap, gap + 0.1, 0], [-gap - 0.1, gap + 0.1, top]] as const) rooms.school.solid.push(set(boxed(brick(x0, x1, y0, top + 0.62, -0.09, 0.09, GLASS, 0)), END.x, END.z));
  rooms.school.add(lastFrame(), END.x, END.z, 0, 0, false).add(T.clock, END.x + LEGS.school.w, END.z - 1.7, -Math.PI / 2, 2.25, false).add(T.speaker, OUTER, 24.5, Math.PI / 2, 2.6, false);
  for (const dx of [-0.5, 0.5]) LIGHTS.push({ p: [END.x + dx, 1.6, END.z - 0.45], r: 0.3, power: 2.6, channel: 3, down: false });
  // What reaches the other side of them, from the room there.
  for (const dx of [-0.6, 0.6]) LIGHTS.push({ p: [END.x + dx, 1.5, END.z + 1.1], r: 0.3, power: 1.5, channel: 3, down: false });
  // Where the hall stops being one.
  rooms.between.add(T.made('hall_casing'), -25.975, 5.2, -Math.PI / 2, 0, 'exact');
  rooms.sill.add(T.made('gate_casing'), 0, 0, Math.PI / 2, 0, 'exact');
  const inside = classroom(), rest = LEG_IDS.filter((id) => !TWICE.includes(id));
  return {
    twice: merge(...TWICE.flatMap((id) => rooms[id].seen)),
    rest: [...rest.flatMap((id) => rooms[id].split((_, z) => `set_${id === 'school' && z < CORNER ? 'corner' : id}`, FAIR)), ...inside.nodes],
    solids: [{ name: 'set', mesh: merge(...rest.flatMap((id) => rooms[id].solid)) }, ...inside.solids],
  };
};
/** The one that can be gone into. */
const classroom = (): { nodes: GlbNode[]; solids: GlbNode[] } => {
  const { x0, x1, z0, z1, h, door } = ROOM, look = { color: '#ffffff', pattern: 1 }, { half, y0, y1, z: windows } = ROOM_WINDOWS;
  const shell = merge(sheetY(x0, x1, z0, z1, 0, 1, look), sheetY(x0, x1, z0, z1, h, -1, look), wallFace('x', z0, 1, x0, x1, 0, h, look), wallFace('x', z1, -1, x0, x1, 0, h, look),
    wallFace('z', x0, 1, z0, z1, 0, h, look, [{ a0: door.z - door.half, a1: door.z + door.half, y0: 0, y1: door.h }]), wallFace('z', x1, -1, z0, z1, 0, h, look, windows.map((z) => ({ a0: z - half, a1: z + half, y0, y1 }))));
  const things = new Lot();
  for (const [i, d] of DESKS.entries()) { const turn = Math.sin(i * 5.3) * 0.03; things.add(T.desk, d.x, d.z, Math.PI + turn); if (i % 3 !== 1) things.add(T.paper(Math.sin(i * 3.1) * 0.25), d.x + 0.03, d.z + 0.02, Math.PI, 0, false); }
  // The frame goes right through the wall, and the leaf stands back against it, inside.
  things.add(T.made('lining_room'), x0, door.z, Math.PI / 2, 0, 'exact').add(T.made('leaf_room_l'), x0 + 0.1, door.z + door.half * 2 + 0.1, Math.PI / 2 + 0.06);
  windows.forEach((z, i) => {
    things.add(T.windowFrame('room'), x1, z, -Math.PI / 2);
    const own = Math.abs(z - EMPTY.z) < 1.2;
    things.add(paneSheet(half, y0, y1), x1 + 0.27, z, -Math.PI / 2, 0, false);
    if (!own) things.add(T.blind, x1 + 0.09, z, -Math.PI / 2, 0, false);
    LIGHTS.push({ p: [x1 - 0.02, 1.75, z], r: 0.5, power: own ? 12 : 5, channel: 2, down: false });
    if (i % 2) things.add(T.radiator, x1 - 0.11, z, -Math.PI / 2);
  });
  things.add(T.blackboard, (x0 + x1) / 2 + 0.2, z0, 0).add(T.speaker, (x0 + x1) / 2 + 0.2, z0, 0, 2.62).add(T.clock, x1 - 1.1, z0, 0, 2.5).add(T.teacherDesk, x1 - 2.2, z0 + 1.15, 0).add(T.register, x1 - 2.2, z0 + 1.1, 0.08).add(T.bin, x0 + 0.35, z0 + 0.35).add(T.shelves(1), x0 + 1.2, z1, Math.PI).add(T.shelves(2), x0 + 2.45, z1, Math.PI).add(T.drawings, x1 - 2.6, z1, Math.PI, 1.55).add(T.frame('tall'), x0, 21.4, Math.PI / 2, 1.75);
  for (const [x, z] of [[-41, 18.6], [-37.6, 18.6], [-41, 22], [-37.6, 22]] as const) { things.add(T.tubeLamp, x, z, 0, h, false); LIGHTS.push({ p: [x, h - 0.24, z], r: 0.3, power: 5.5, channel: 1, down: false }); }
  const seats = (off: number, turned: number): Lot => { const lot = new Lot(); DESKS.filter((d) => d !== EMPTY).forEach((d, i) => lot.add(T.chair, d.x + Math.sin(i * 2.7) * 0.02 * (1 + turned * 3), d.z + off + Math.sin(i * 4.1) * 0.03, Math.PI + Math.sin(i * 1.9) * (0.03 + turned * 0.3))); return lot; }, tucked = seats(TUCKED, 0), drawn = seats(DRAWN, 1);
  return { nodes: [{ name: 'room_shell', mesh: shell, error: 0.004, lockBorder: true }, { name: 'room_set', mesh: merge(...things.seen), error: FAIR }, { name: 'chairs_tucked', mesh: merge(...tucked.seen), error: FAIR }, { name: 'chairs_drawn', mesh: merge(...drawn.seen), error: FAIR }],
    solids: [{ name: 'room_set', mesh: merge(...things.solid) }, { name: 'chairs_tucked', mesh: merge(...tucked.solid) }, { name: 'chairs_drawn', mesh: merge(...drawn.solid) }] };
};
/** What can be seen of the outside is worked out by the shader, for whoever stands wherever they stand. */
export const paneSheet = (half: number = WINDOWS.half, y0: number = WINDOWS.y0, y1: number = WINDOWS.y1): Mesh => {
  const m = sheet(half * 2 + 0.1, y1 - y0 + 0.1, 0, 1), out = { ...emptyMesh(), position: m.position.map((v, i) => (i % 3 === 1 ? v + (y0 + y1) / 2 : v)), normal: m.normal, color: m.color, index: m.index };
  for (let i = 0; i < m.position.length / 3; i++) out.misc.push(0, 1, 3 / 255, 0);
  return out;
};

export interface CorridorParts { shells: GlbNode[]; sets: GlbNode[]; moving: GlbNode[]; solids: GlbNode[]; twice: GlbNode[]; gate: GlbNode; lights: BakeLight[] }

export const buildCorridor = (): CorridorParts => {
  const walls = shells(), things = buildSets(), rigid = { error: 0.012, lockBorder: true };
  // For the face of the blue door that is only seen from the cellar.
  LIGHTS.push({ p: [1.5, 1.6, 0.4], r: 0.1, power: 0.7, channel: 0, down: false });
  return {
    shells: walls.rest.map((n) => ({ ...n, ...rigid })), solids: things.solids, sets: things.rest.filter((n) => n.name !== 'chairs_drawn'),
    // Whatever does not stay where it is only receives light.
    moving: [...things.rest.filter((n) => n.name === 'chairs_drawn'), ...([-1, 1] as const).map((s) => ({ name: s < 0 ? 'last_right' : 'last_left', mesh: set(lastLeaf(s), END.x - s * END.half, END.z), pivot: [END.x - s * END.half, 0, END.z] as [number, number, number], error: FAIR })),],
    twice: [{ name: 'twice_shell', mesh: walls.twice, ...rigid }, { name: 'twice_set', mesh: things.twice, error: FAIR }],
    gate: { name: 'gate', mesh: set(T.made('gate'), 0, 0, Math.PI / 2), pivot: [0, 0, -GATE.half], error: FAIR },
    lights: LIGHTS,
  };
};
