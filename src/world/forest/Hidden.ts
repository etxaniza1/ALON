import type { Collider } from '@dimforge/rapier3d-compat';
import { BufferGeometry, Group, Mesh, PlaneGeometry, Sprite, SpriteMaterial, Vector3, type Material, type MeshLambertMaterial } from 'three';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { inWorld, type StringId } from '../../config/strings.ts';
import { damp } from '../../core/math.ts';
import type { Observer } from '../../entities/Entity.ts';
import { DRAWN, chalked, childs } from '../../rendering/crayon.ts';
import { createDrawn, createPainted, createSunSkin } from '../../rendering/forestMaterial.ts';
import { createWriting } from '../../rendering/messageMaterial.ts';
import { smear } from '../../rendering/smear.ts';
import { LAB_Y } from '../lab/layout.ts';
import { Shape, type V3 } from './growth.ts';
import { GROUND, HIDDEN, HOLE, PLACES, RING, SUITS, WATER, blazes, fromPlace, inHole, nearest, placeX, placeZ, ringAngle, swell, type Kind, type PlaceId, type Suit } from './layout.ts';
import { DEEP, DOOR, ROOM, TABLE, between, camp, chute, drape, facade, hatch, heads, leaf, loose, mound, passer, plank, rim, room, rung, shaft, sluice, wheel } from './pieces.ts';
import type { Places, PlaceServices } from './places.ts';
import type { Trail } from './Trail.ts';

const H = CONFIG.hidden, T = CONFIG.trail, ALL = 15, OUT = { bus: 'outdoor', group: 'effects' } as const;
/** What is said on coming upon some of it. */
export type Remark = 'woodFour' | 'woodDrawn' | 'woodFront' | 'woodBelow' | 'woodDeep';
/** The mounds, three by three: which of them is warm, and which somebody has already opened. */
const MOUNDS: readonly (readonly [number, number])[] = Array.from({ length: 9 }, (_, k) => [((k % 3) - 1) * 3.1 + 0.25 * Math.sin(k * 5), (Math.floor(k / 3) - 1) * 3.7 + 0.2 * Math.sin(k * 3)] as const);
const WARM = 5, EMPTY = 6;
/** Where each light is, in the measure of its place, and how it leans. */
const RAYS: Record<Suit, { at: V3; lean: V3 }> = {
  clubs: { at: [0.42, 3.62, 0.4], lean: [0.2, 0.4, 0.18] }, spades: { at: [MOUNDS[WARM]![0], 0.42, MOUNDS[WARM]![1] + 0.05], lean: [0.55, 0.3, 0.1] },
  diamonds: { at: [-1.6, 0.62, 0.36], lean: [0.1, 1, 0.3] }, hearts: { at: [0, TABLE.high + 0.46, TABLE.z], lean: [0.08, 0, 0.06] },
};
/** Which drawing is in which: the last of them is in the furthest. */
const IN: readonly number[] = [6, 0, 3, 1, 4, -1, -1, 2, 5];
const WHEEL: V3 = [9.2, 0, -5.8], EDGE = { x: 7.9, z: 5.5 } as const;
/** What is written, and on what. */
const PLANKS: readonly { id: PlaceId; says: StringId; at: readonly [number, number]; yaw: number; wide: number }[] = [
  { id: 'dial', says: 'fourSit', at: [1.9, 7.6], yaw: 0.25, wide: 2.1 },
  { id: 'hide', says: 'fourUp', at: [-3.4, 1.9], yaw: -1.2, wide: 1.2 },
  { id: 'mounds', says: 'fourRest', at: [-5.6, 5.4], yaw: -0.6, wide: 1.6 },
  { id: 'pond', says: 'fourUnder', at: [10.4, -3.9], yaw: 1.4, wide: 1.3 },
  { id: 'front', says: 'fourGlass', at: [-3.6, 4.4], yaw: -0.15, wide: 1.8 },
  { id: 'hole', says: 'fourCount', at: [9.6, 9.3], yaw: 0.8, wide: 1.5 },
];
interface Ray { suit: Suit; k: number; root: Group; mesh: Mesh; hot: { value: number }; halo: Sprite; from: Vector3; stone: Vector3; /** Seconds since it was pulled out, or null. */ flies: number | null; hum: Voice | null }
export interface HiddenServices extends PlaceServices { /** A trunk, as it is drawn from near. */ bark: (kind: Kind, form: number) => BufferGeometry; taken: () => string | null }

/**
 * Four who came through here each put out one of its lights and hid it, so that it would stay where it is. Whoever comes
 * upon them can put them back. Nothing says that they should.
 */
export class Hidden {
  readonly root = new Group();
  /** One for each that has been pulled out, whether or not it has got to its stone. */
  private freed = 0;
  /** Of the ladder: 1 and 2, on them; 4 and 8, where they belong. */
  private rungs = 0;
  private turns = 0;
  private dug = 0;
  private pushed = 0;
  onSay: (what: Remark) => void = () => {};
  onRead: (words: StringId) => void = () => {};
  /** Something has changed that ought to be kept. */
  onKeep: () => void = () => {};
  /** They have gone over the edge. */
  onFall: () => void = () => {};
  /** Set each frame: how much light there is out there. */
  readonly day = { value: 1 };
  /** How far the water has gone down, in metres. */
  readonly low: { value: number };
  private readonly s: HiddenServices;
  private readonly places: Places;
  private readonly trail: Trail;
  private readonly rays: Ray[] = [];
  private readonly marks: { mesh: Mesh; x: number; z: number }[] = [];
  private readonly planks: { says: StringId; at: Vector3; read: boolean }[] = [];
  private readonly shut: Mesh[] = [];
  private readonly open: Mesh[] = [];
  private readonly sheets: (Mesh | null)[] = [];
  private readonly drawings: HTMLCanvasElement[] = [];
  private digging: { k: number; t: number } | null = null;
  private readonly rung: { lies: Mesh; set: Mesh }[] = [];
  private readonly wheel = new Group();
  private turning = 0;
  private readonly inside = new Group();
  private readonly walls: Collider[] = [];
  private readonly leaf = new Group();
  private across: Collider | null = null;
  /** The door: how far it stands open, inwards or out, and how far it is to. */
  private ajar = { is: 0, to: 0, fast: 5 };
  /** Whether they went in by the door, for otherwise there is nothing there; and where they were. */
  private through = false;
  private was = 1;
  private readonly rock = new Group();
  private readonly passer: Mesh;
  private rolls: number | null = null;
  private fell = false;
  /** What is still to be heard, and in how long. */
  private readonly due: { t: number; go: () => void }[] = [];
  private readonly p = new Vector3();
  private readonly v = new Vector3();
  private steps = 0;

  constructor(s: HiddenServices, places: Places, trail: Trail, like: Mesh, solid: Material, low: { value: number }) {
    this.s = s; this.places = places; this.trail = trail; this.low = low;
    const chalk = createDrawn(chalked()), put = (id: PlaceId, g: BufferGeometry, m: Material, [x, y, z]: V3 = [0, 0, 0], yaw = 0, shadow = true): Mesh => { const mesh = new Mesh(g, m); mesh.position.set(x, y, z); mesh.rotation.y = yaw; mesh.castShadow = shadow; mesh.receiveShadow = true; places.groups[id].add(mesh); return mesh; };
    this.passer = new Mesh(passer(), createPainted(this.day));
    this.stones(like, chalk);
    this.blaze(chalk);
    for (const [k, { id, says, at: [x, z], yaw, wide }] of PLANKS.entries()) {
      const y = this.rise(id, x, z);
      put(id, plank(wide), solid, [x, y, z], yaw);
      const words = put(id, new PlaneGeometry(wide, wide / 4), createDrawn(createWriting(inWorld(says), 61 + k * 5)), [x + Math.sin(yaw) * 0.022, y + 1.245, z + Math.cos(yaw) * 0.022], yaw, false);
      // Two rows, one on each board.
      words.scale.y = Math.min(1, 0.42 / (wide / 4));
      this.planks.push({ says, at: places.point(id, [x, y + 1.25, z]), read: false });
    }
    this.tower(put, solid);
    this.graves(put, solid);
    this.bottom(put, solid, chalk);
    this.house(put, solid);
    this.edge(put, solid);
    this.show(true);
  }

  /** How much higher the ground is there than in the middle of that place. */
  private rise(id: PlaceId, x: number, z: number): number {
    const c = Math.cos(PLACES[id].yaw), d = Math.sin(PLACES[id].yaw), px = placeX(id), pz = placeZ(id);
    return swell(px + x * c + z * d, pz - x * d + z * c) - swell(px, pz);
  }
  private has(bit: number): boolean { return (this.freed & (1 << bit)) !== 0; }
  private sound(id: Parameters<AudioEngine['play']>[0], at: Vector3 | { x: number; y: number; z: number }, o: Parameters<AudioEngine['play']>[1] = {}): void { this.s.audio.play(id, { ...OUT, position: at, ...o }); }
  private later(t: number, go: () => void): void { this.due.push({ t, go }); }
  /** Something that can be done there. */
  private does(at: Vector3, size: number, label: () => StringId | null, use: () => void): void { this.s.interactions.add({ position: at, size, label, use }); }

  // ------------------------------------------------------------------ the stones, and the lights

  private stones(like: Mesh, chalk: Material): void {
    const { places } = this, dial = places.dial!, top = (x: number, z: number, r: number): number => { const p = dial.attributes.position!; let y = 0; for (let k = 0; k < p.count; k++) if (Math.hypot(p.getX(k) - x, p.getZ(k) - z) < r) y = Math.max(y, p.getY(k)); return y; };
    const tris = between(dial, 0.3, 1.9), marks = new Shape(), skin = like.material as MeshLambertMaterial, p = like.geometry.attributes.position!, tip = new Vector3(), v = new Vector3();
    for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).lengthSq() > tip.lengthSq()) tip.copy(v);
    tip.normalize();
    this.trail.top = top(0, 0, 0.8);
    SUITS.forEach((suit, k) => {
      const { stone, place } = HIDDEN[suit], a = ringAngle(stone), x = Math.cos(a) * RING, z = Math.sin(a) * RING, high = top(x, z, 0.75), out = Math.atan2(x, z);
      // One for whoever is among them, and one for whoever comes.
      for (const yaw of [out, out + Math.PI]) drape(marks, tris, k, [x, high * 0.62, z], yaw, 0.56, 1.3);
      const hot = { value: 0 }, mesh = new Mesh(like.geometry, createSunSkin(skin, hot, false)), root = new Group(), halo = new Sprite(new SpriteMaterial({ map: smear(), depthWrite: false, fog: false, toneMapped: false }));
      mesh.quaternion.setFromUnitVectors(tip, v.set(0, -1, 0)); mesh.scale.setScalar(T.size * 0.86); mesh.castShadow = true;
      root.add(mesh); this.root.add(root, halo);
      halo.visible = false;
      const ray: Ray = { suit, k, root, mesh, hot, halo, from: places.point(place, RAYS[suit].at), stone: places.point('dial', [x, high + 0.36, z]), flies: null, hum: null };
      this.rays.push(ray);
      this.does(ray.from, 0.4, () => (this.has(k) || !this.bare(suit) ? null : 'pull'), () => this.pull(ray));
    });
    const m = new Mesh(marks.done(), chalk); m.receiveShadow = true; places.groups.dial.add(m);
  }
  /** Can one get at it? */
  private bare(suit: Suit): boolean {
    switch (suit) {
      case 'clubs': return this.s.taken() === 'wood_tower';
      case 'spades': return (this.dug & (1 << WARM)) !== 0;
      case 'diamonds': return this.low.value > H.low * 0.9;
      case 'hearts': return this.through;
    }
  }
  private pull(ray: Ray): void {
    this.freed |= 1 << ray.k;
    ray.flies = 0;
    this.sound('splinter', ray.from, { volume: 0.9, near: 4, echo: 0.3 });
    this.sound('breath', ray.from, { volume: 1, rate: 1.25, near: 5, echo: 0.4 });
    const { places } = this;
    if (ray.suit === 'clubs') this.circle();
    if (ray.suit === 'diamonds') { const at = ray.from; [2.6, 3.3, 4].forEach((t, n) => this.later(t, () => this.sound('knock', at, { volume: 1, rate: 0.55 - 0.02 * n, near: 7, lowpass: 420, echo: 0.8 }))); this.later(6, () => this.onSay('woodBelow')); }
    if (ray.suit === 'hearts') {
      const at = places.point('front', [0, 1.1, 0]);
      this.later(0.55, () => { if (this.ajar.is === 0) return; this.ajar.to = 0; this.ajar.fast = 22; this.sound('door_close', at, { volume: 1, rate: 0.72, near: 6, echo: 0.5 }); });
      [3.8, 4.5, 5.2].forEach((t) => this.later(t, () => { if (this.through && this.ajar.is === 0) this.sound('knock', at, { volume: 0.7, rate: 0.9, near: 3, lowpass: 1400, echo: 0.4 }); }));
    }
    this.onKeep();
  }
  /** Down there somebody goes round it, and does not look up. */
  private circle(): void {
    const g = this.places.groups.hide;
    for (let n = 0; n < 17; n++) this.later(4 + n * 0.62, () => { const a = 1.2 + n * 0.42, x = g.position.x + Math.cos(a) * 2.9, z = g.position.z + Math.sin(a) * 2.9; this.sound('step_grass', { x, y: LAB_Y + GROUND + swell(x, z), z }, { volume: 1, near: 5, rate: 0.78 }); });
    this.later(16.4, () => this.sound('step_wood', this.v.set(g.position.x, g.position.y + LAB_Y + 0.7, g.position.z), { volume: 0.9, near: 4, rate: 0.7, echo: 0.2 }));
    this.later(18.6, () => { if (this.s.taken() === 'wood_tower') this.sound('step_wood', this.v.set(g.position.x, g.position.y + LAB_Y + 1.1, g.position.z), { volume: 1, near: 4, rate: 0.64, echo: 0.2 }); });
  }

  // ------------------------------------------------------------------ marks on trunks

  private blaze(chalk: Material): void {
    const tris = new Map<string, Float32Array>();
    for (const suit of SUITS) for (const { tree: t, y, yaw } of blazes(suit)) {
      const key = `${t.kind}${t.form}`, own = tris.get(key) ?? tris.set(key, between(this.s.bark(t.kind, t.form), 0.6, 3.6)).get(key)!, at = new Float32Array(own.length), s = new Shape(), c = Math.cos(t.yaw), d = Math.sin(t.yaw);
      // As it stands there: wider or taller, and turned.
      for (let k = 0; k < own.length; k += 3) { const x = own[k]! * t.wide, z = own[k + 2]! * t.wide; at[k] = x * c + z * d; at[k + 1] = own[k + 1]! * t.tall; at[k + 2] = z * c - x * d; }
      if (!drape(s, at, SUITS.indexOf(suit), [0, y, 0], yaw, Math.min(H.wide, t.r * 1.9), t.r * 2 + 1)) continue;
      const mesh = new Mesh(s.done(), chalk);
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.marks.push({ mesh, x: t.x, z: t.z });
    }
  }
  /** Every one of them where the nearest there is of it is. */
  settle(x: number, z: number): void {
    for (const m of this.marks) {
      const px = nearest(m.x, x), pz = nearest(m.z, z);
      m.mesh.visible = Math.hypot(px - x, pz - z) < H.marks;
      m.mesh.position.set(px, LAB_Y + GROUND + swell(px, pz), pz);
    }
  }
  /** For the checks. */
  get marked(): number { return this.marks.length; }

  // ------------------------------------------------------------------ clubs: up the tower

  private tower(put: Put, solid: Material): void {
    const { places } = this, last = blazes('clubs').at(-1)!.tree, c = Math.cos(PLACES.hide.yaw), d = Math.sin(PLACES.hide.yaw);
    put('hide', camp(), solid, [3.2, this.rise('hide', 3.2, 2.6), 2.6]);
    // One by where they sat; one that somebody let go of by the last trunk they marked.
    const dx = last.x - placeX('hide'), dz = last.z - placeZ('hide'), out = Math.hypot(dx, dz), k = 1 + (last.r + 0.75) / out, lx = (dx * c - dz * d) * k, lz = (dx * d + dz * c) * k;
    for (const [n, [x, z, yaw]] of ([[2.2, 3.5, 0.7], [lx, lz, 2]] as const).entries()) {
      const y = this.rise('hide', x, z) + 0.07, u = (3 + n) / 10, lies = put('hide', rung(), solid, [x, y, z], yaw);
      this.rung.push({ lies, set: put('hide', rung(), solid, [-1.75 + u, 3.5 * u, 0]) });
      const at = places.point('hide', [x, y, z]);
      this.does(at, 0.4, () => (this.rungs & (5 << n) ? null : 'take'), () => { this.rungs |= 1 << n; this.sound('knock', at, { volume: 0.5, rate: 1.5, near: 2 }); this.changed(); });
    }
    const at = places.point('hide', [-1.62, 1.35, 0]);
    this.does(at, 0.5, () => (this.whole ? null : this.rungs & 3 ? 'put' : 'attempt'), () => {
      if (!(this.rungs & 3)) { this.sound('step_wood', at, { volume: 0.8, rate: 0.7, near: 3 }); this.sound('rub', at, { volume: 0.7, rate: 0.6, near: 3 }); return; }
      for (const n of [0, 1]) if (this.rungs & (1 << n)) this.rungs = (this.rungs & ~(1 << n)) | (4 << n);
      this.sound('knock', at, { volume: 0.9, rate: 1.15, near: 3 });
      this.changed();
    });
    const eye = places.point('hide', [-0.22, 4.38, 0]);
    places.sit('hide', 'wood_tower', [-1.75, 1.3, 0], -Math.PI / 2, 0.55, (o) => { o.copy(eye); }, { label: 'climb', leave: 'down', within: true, free: () => this.whole }, Math.PI / 2);
  }
  private get whole(): boolean { return (this.rungs & 12) === 12; }

  // ------------------------------------------------------------------ spades: with the rest

  private graves(put: Put, solid: Material): void {
    const { places } = this, id = 'mounds' as const;
    put(id, heads(MOUNDS), solid);
    for (let k = 0; k < DRAWN; k++) this.drawings.push(null as never);
    MOUNDS.forEach(([x, z], k) => {
      const yaw = 0.12 * Math.sin(k * 7);
      this.shut.push(put(id, mound(k, false), solid, [x, 0, z], yaw)); this.open.push(put(id, mound(k, true), solid, [x, 0, z], yaw));
      const which = IN[k]!;
      if (which >= 0) { const { canvas, map } = childs(which); this.drawings[which] = canvas; const m = put(id, new PlaneGeometry(0.42, 0.42), createDrawn(map, true), [x, 0.075, z + 0.1], 0, false); m.rotation.set(-Math.PI / 2 + 0.1, 0, 0.4 * Math.sin(k * 3)); this.sheets.push(m); } else this.sheets.push(null);
      const at = places.point(id, [x, 0.2, z]);
      this.does(at, 0.55, () => (this.digging ? null : !(this.dug & (1 << k)) ? 'dig' : which >= 0 ? 'look' : null), () => {
        if (this.dug & (1 << k)) { this.s.events.emit('picture:looked', { index: which }); return; }
        this.digging = { k, t: 0 };
        for (const t of [0, 0.32, 0.62]) this.later(t, () => this.sound('step_sand', at, { volume: 1, rate: 0.8 + 0.1 * Math.sin(t * 40), near: 3 }));
      });
    });
  }
  picture(index: number): HTMLCanvasElement | null { return this.drawings[index] ?? null; }

  // ------------------------------------------------------------------ diamonds: under the water

  private bottom(put: Put, solid: Material, chalk: Material): void {
    const { places } = this, id = 'pond' as const, [wx, , wz] = WHEEL, y = this.rise(id, wx, wz), yaw = Math.atan2(wx, wz);
    put(id, sluice(), solid, [wx, y, wz], yaw);
    const turns = new Mesh(wheel(), solid); turns.castShadow = turns.receiveShadow = true;
    this.wheel.add(turns); this.wheel.position.set(wx + Math.sin(yaw) * 0.24, y + 1.18, wz + Math.cos(yaw) * 0.24); this.wheel.rotation.y = yaw;
    places.groups[id].add(this.wheel);
    const at = places.point(id, [wx, y + 1.18, wz]);
    this.does(at, 0.45, () => (this.turns < H.turns && this.turning <= 0 ? 'turn' : null), () => {
      this.turns++; this.turning = H.drains;
      this.sound('scrape', at, { volume: 0.9, rate: 0.55, near: 4, echo: 0.3 }); this.later(1.1, () => this.sound('scrape', at, { volume: 0.7, rate: 0.48, near: 4, echo: 0.3 }));
      for (let t = 0.3; t < H.drains + 1; t += 0.36) this.later(t, () => this.sound('step_water', at, { volume: 0.55, rate: 0.6 + 0.1 * Math.sin(t * 9), near: 6, lowpass: 1500 }));
      this.onKeep();
    });
    const b = this.rise(id, -1.6, 0) + 0.02, lid = put(id, hatch(), solid, [-1.6, b, 0]), mark = new Shape();
    lid.updateMatrix();
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) mark.put([-1.6 + (u - 0.5) * 0.6, b + 0.158, -(v - 0.5) * 0.6 - 0.16], [0, 1, 0], u / 2, v / 2);
    mark.quad(0, 1, 2, 3);
    put(id, mark.done(), chalk, [0, 0, 0], 0, false);
    const ring = places.point(id, [-1.6, b + 0.2, 0.36]);
    // It does not open. Whoever is under it is not asked.
    this.does(ring, 0.4, () => (this.has(2) && this.low.value > H.low * 0.9 ? 'attempt' : null), () => { this.sound('locked', ring, { volume: 1, rate: 0.6, near: 3, echo: 0.6 }); this.s.events.emit('door:tried', { id: 'wood:hatch' }); });
  }

  // ------------------------------------------------------------------ hearts: a house, from the front

  private house(put: Put, solid: Material): void {
    const { places, s } = this, id = 'front' as const, yaw = PLACES.front.yaw, wall = (x: number, y: number, z: number, a: number, b: number, c: number, mine = false): Collider => { const q = s.physics.addBox(0, 0, 0, a, b, c, yaw); places.put(id, q, x, y, z); if (mine) this.walls.push(q); return q; };
    put(id, facade(), solid);
    const long = (5 - DOOR.half - 0.06) / 2;
    for (const e of [-1, 1]) wall(e * (5 - long), 1.6, 0, long, 1.6, 0.07);
    const { half, deep, high } = ROOM;
    for (const e of [-1, 1]) wall(e * (half + 0.1), high / 2, -deep / 2, 0.1, high / 2, deep / 2, true);
    wall(0, high / 2, -deep - 0.1, half, high / 2, 0.1, true); wall(0, TABLE.high / 2, TABLE.z, 1.12, TABLE.high / 2, 0.42, true); wall(1.25, 0.4, -3.55, 0.24, 0.6, 0.2, true);
    this.inside.add(new Mesh(room(), createPainted()));
    places.groups[id].add(this.inside);
    const l = new Mesh(leaf(), solid); l.castShadow = l.receiveShadow = true;
    this.leaf.add(l); this.leaf.position.set(-DOOR.half, 0.02, 0);
    places.groups[id].add(this.leaf);
    this.across = wall(0, 1, 0, DOOR.half, 1.05, 0.04);
    const at = places.point(id, [0.2, 1.05, 0]);
    this.does(at, 0.5, () => (this.ajar.is !== this.ajar.to ? null : this.ajar.is === 0 ? 'open' : 'close'), () => {
      const { ajar } = this, open = ajar.is === 0;
      // Away from whoever opens it.
      ajar.to = open ? (this.was > 0 ? 1.75 : -1.75) : 0; ajar.fast = 3.4;
      this.sound(open ? 'door_open' : 'door_close', at, { volume: 0.8, near: 3, echo: 0.3 });
      s.events.emit('door:moved', { id: 'wood:front', open, byPlayer: true });
    });
  }
  /** Shut up in there, nothing of the wood gets in. */
  within(p: Vector3): boolean { return this.through && fromPlace('front', p.x, p.z) < 6; }

  // ------------------------------------------------------------------ where there is no ground

  private edge(put: Put, solid: Material): void {
    const id = 'hole' as const, { places } = this;
    put(id, shaft(), createPainted(this.day), [0, 0, 0], 0, false).receiveShadow = false;
    places.block(id, chute());
    this.passer.position.y = -DEEP + 9; this.passer.visible = false;
    places.groups[id].add(this.passer);
    const m = new Mesh(loose(), solid); m.castShadow = m.receiveShadow = true;
    this.rock.add(m); places.groups[id].add(this.rock);
    const c = (this.stone = this.s.physics.addCylinder(0, 0, 0, 0.5, 0.55)); places.put(id, c, EDGE.x, 0.35, EDGE.z);
    const at = places.point(id, [EDGE.x, 0.4, EDGE.z]);
    this.does(at, 0.7, () => (this.pushed ? null : 'push'), () => {
      this.pushed = 1; this.rolls = 0; c.setEnabled(false);
      this.sound('scrape', at, { volume: 1, rate: 0.45, near: 5, echo: 0.3 });
      const deep = { x: places.groups.hole.position.x, y: LAB_Y + GROUND - 24, z: places.groups.hole.position.z }, { lands, answers } = H;
      this.later(1.3 + lands, () => this.sound('far_thud', deep, { volume: 1, rate: 0.5, near: 26, echo: 1 }));
      [0, 0.8, 1.6].forEach((t) => this.later(1.3 + answers + t, () => this.sound('knock', deep, { volume: 1, rate: 0.4, near: 30, lowpass: 700, echo: 1 })));
      this.later(1.3 + answers + 3.4, () => { if (!comfort.calm) { this.passes = 0; this.sound('far_call', deep, { volume: 0.7, rate: 0.35, near: 26, lowpass: 500, echo: 1 }); } });
      this.changed();
    });
  }
  private stone!: Collider;
  private passes: number | null = null;

  // ------------------------------------------------------------------ all of it

  /** What has been put back burns on its stone, until all four do and somebody comes. */
  get back(): number { return this.rays.reduce((n, r) => n + (this.has(r.k) && r.flies === null ? 1 : 0), 0); }
  get done(): boolean { return this.back === SUITS.length; }
  private changed(): void { this.show(); this.onKeep(); }
  /** As it now is. `all`: at once, whatever was going on. */
  private show(all = false): void {
    this.rung.forEach(({ lies, set }, n) => { lies.visible = !(this.rungs & (5 << n)); set.visible = (this.rungs & (4 << n)) !== 0; });
    MOUNDS.forEach((_, k) => { const open = (this.dug & (1 << k)) !== 0; this.shut[k]!.visible = !open; this.open[k]!.visible = open; const m = this.sheets[k]; if (m) m.visible = open; });
    if (!all) return;
    this.due.length = 0; this.digging = null; this.turning = 0; this.passes = this.rolls = null; this.passer.visible = false; this.through = false; this.fell = false;
    this.low.value = (H.low * this.turns) / H.turns; this.wheel.children[0]!.rotation.z = this.turns * 2.2;
    this.ajar.is = this.ajar.to = 0; this.swing();
    this.rock.visible = !this.pushed; this.rock.position.set(EDGE.x, 0.36, EDGE.z); this.rock.rotation.set(0, 0, 0); this.stone.setEnabled(!this.pushed);
    for (const r of this.rays) { r.flies = null; r.hum?.stop(0.2); r.hum = null; }
  }
  save(into: Record<string, number>): void { Object.assign(into, { 'forest:freed': this.freed, 'forest:rungs': this.rungs, 'forest:turns': this.turns, 'forest:dug': this.dug, 'forest:pushed': this.pushed }); }
  /** `past`: whoever is further on than that has done all of it, whenever that was. */
  restore(from: Readonly<Record<string, number>>, past: boolean): void {
    const n = (key: string, most: number): number => Math.min(most, Math.max(0, Math.floor(from[`forest:${key}`] ?? 0)));
    this.freed = past ? ALL : n('freed', ALL); this.rungs = n('rungs', 15); this.turns = n('turns', H.turns); this.dug = n('dug', 511) | (1 << EMPTY); this.pushed = n('pushed', 1);
    if (this.has(0)) this.rungs = 12;
    if (this.has(1)) this.dug |= 1 << WARM;
    if (this.has(2)) this.turns = H.turns;
    this.show(true);
  }
  hush(): void { for (const r of this.rays) { r.hum?.stop(0.3); r.hum = null; } this.due.length = 0; this.trail.carried = null; for (const r of this.rays) r.flies = null; this.through = false; }
  private swing(): void { this.leaf.rotation.y = this.ajar.is; this.across?.setEnabled(Math.abs(this.ajar.is) < 0.25); }

  update(dt: number, player: Vector3, o: Observer): void {
    for (let i = this.due.length - 1; i >= 0; i--) if ((this.due[i]!.t -= dt) <= 0) this.due.splice(i, 1)[0]!.go();
    this.lights(dt, player);
    this.read(player, o);
    if (this.digging && (this.digging.t += dt) > H.digs) {
      const { k } = this.digging;
      this.digging = null; this.dug |= 1 << k;
      this.changed();
      if (IN[k]! >= 0) { this.s.events.emit('picture:looked', { index: IN[k]! }); if (IN.filter((q, i) => q >= 0 && this.dug & (1 << i)).length === 2) this.onSay('woodDrawn'); }
    }
    this.turning = Math.max(0, this.turning - dt);
    const low = (H.low * (this.turns - this.turning / H.drains)) / H.turns;
    if (this.turning > 0 || this.low.value !== low) { this.low.value = low; this.wheel.children[0]!.rotation.z = (this.turns - this.turning / H.drains) * 2.2; }
    const { water } = this.places;
    if (water) { water.position.y = WATER.deep - WATER.under - this.low.value; water.visible = this.low.value < H.low * 0.97; }
    this.indoors(dt, player, o);
    this.depths(dt, player);
  }

  private lights(dt: number, player: Vector3): void {
    this.steps += dt;
    let flying: Ray | null = null;
    for (const r of this.rays) {
      const { root, hot, halo, from, stone } = r, free = this.has(r.k), at = root.position, lean = RAYS[r.suit].lean;
      let how = 0;
      if (!free) { at.copy(from); root.rotation.set(...(lean as [number, number, number])); root.visible = r.suit !== 'spades' || (this.dug & (1 << WARM)) !== 0; if (r.suit === 'hearts') root.visible = this.inside.visible; } else {
        root.visible = true;
        if (r.flies !== null) {
          r.flies += dt;
          const u = Math.min(1, Math.max(0, r.flies - 0.5) / Math.max(2.2, from.distanceTo(stone) / H.flies));
          at.lerpVectors(from, stone, u); at.y += H.high * Math.sin(Math.PI * u) ** 0.7; root.rotation.set(lean[0] * (1 - u) + 7 * u, lean[1], lean[2] * (1 - u));
          how = 1.4; flying = r;
          if (u >= 1) { r.flies = null; this.sound('far_thud', stone, { volume: 1, rate: 1.1, near: 22, echo: 0.7 }); this.onKeep(); }
        } else { at.copy(stone); root.rotation.set(0.1 * Math.sin(r.k * 4), r.k, 0.12 * Math.cos(r.k * 3)); }
        // Once the way goes on they go out, one after another.
        if (r.flies === null) how = this.trail.left > r.k * 0.55 ? 0 : 1;
      }
      const burn = how * (0.92 + 0.08 * Math.sin(this.steps * 7.1 + r.k * 2) * Math.sin(this.steps * 3.3 + r.k));
      // In the ground it is not quite out.
      hot.value = damp(hot.value, free ? 1.4 * burn : 0.16 + 0.07 * Math.sin(this.steps * 2.2 + r.k), 9, dt);
      halo.visible = how > 0 && hot.value > 0.05;
      halo.position.copy(at); halo.position.y += 0.2; halo.scale.setScalar(Math.max(r.flies !== null ? 3.4 : 1.7, at.distanceTo(player) * (r.flies !== null ? 0.16 : 0.07))); halo.material.opacity = Math.min(1, hot.value / 1.4);
      const near = free ? r.flies !== null : from.distanceTo(player) < H.heard && r.suit !== 'diamonds';
      if (near) r.hum ??= this.s.audio.play('hum', { ...OUT, position: at, volume: 0, rate: 0.55, loop: true, near: r.flies !== null ? 9 : 1.6, echo: 0.2 }); else if (r.hum) { r.hum.stop(0.4); r.hum = null; }
      r.hum?.setPosition(at.x, at.y, at.z);
      r.hum?.setVolume(r.flies !== null ? 0.8 : 0.32, 0.2);
    }
    this.trail.carried = flying ? flying.root.position : null;
  }

  private read(player: Vector3, o: Observer): void {
    for (const p of this.planks) if (!p.read && p.at.distanceTo(player) < H.reads && o.sees(p.at)) { p.read = true; this.onRead(p.says); if (p.says === 'fourSit') this.onSay('woodFour'); }
  }

  /** Where they are from the front of the house: x along it, z out of it. */
  private indoors(dt: number, player: Vector3, o: Observer): void {
    const { ajar } = this, g = this.places.groups.front, c = Math.cos(PLACES.front.yaw), d = Math.sin(PLACES.front.yaw), dx = player.x - g.position.x, dz = player.z - g.position.z, x = dx * c - dz * d, z = dx * d + dz * c;
    if (ajar.is !== ajar.to) { const step = ajar.fast * dt, off = ajar.to - ajar.is; ajar.is = Math.abs(off) <= step ? ajar.to : ajar.is + Math.sign(off) * step; this.swing(); }
    const before = this.was;
    this.was = z;
    if (z > 0) this.through = false;
    else if (before > 0 && Math.abs(x) < DOOR.half + 0.2 && before - z < 1) this.through = true;
    else if (Math.abs(x) > ROOM.half + 0.3 || z < -ROOM.deep - 0.4) this.through = false;
    // Past the ends of it one would see that there is something behind. There is nothing behind.
    const there = this.through || (z > 0 && z < 60 && Math.abs(x) < 4.7 + 0.5 * z);
    if (this.inside.visible !== there) { this.inside.visible = there; for (const w of this.walls) w.setEnabled(there); }
    if (!this.through && z < -1.4 && z > -9 && Math.abs(x) < 4.5 && o.sees(this.p.copy(g.position).setY(g.position.y + LAB_Y + 1.5))) this.onSay('woodFront');
  }

  private depths(dt: number, player: Vector3): void {
    const g = this.places.groups.hole.position, { rock, passer: big } = this, d = Math.hypot(player.x - g.x, player.z - g.z);
    if (this.rolls !== null) {
      const t = (this.rolls += dt), out = Math.hypot(EDGE.x, EDGE.z), go = Math.min(1, t / 1.3) ** 1.7 * (out - rim(0.6) + 1.1) + Math.max(0, t - 1.3) * 1.6, f = Math.max(0, t - 1.1);
      rock.position.set((EDGE.x * (out - go)) / out, 0.36 - 4.9 * f * f, (EDGE.z * (out - go)) / out); rock.rotation.set(-go * 1.1, 0, go * 1.3);
      if (rock.position.y < -DEEP) { this.rolls = null; rock.visible = false; }
    }
    if (this.passes !== null) {
      const u = (this.passes += dt) / 14;
      big.visible = u < 1; big.position.x = -34 + 68 * u; big.position.z = 2 - 4 * u; big.rotation.y = 0.12 * Math.sin(u * 9);
      if (u >= 1) this.passes = null;
    }
    if (d < HOLE.r + 2.4) this.onSay('woodDeep');
    const down = inHole(player.x, player.z, HOLE.r + 2) && player.y < LAB_Y + g.y - 17;
    if (down && !this.fell) this.onFall();
    this.fell = down;
  }
}
type Put = (id: PlaceId, g: BufferGeometry, m: Material, at?: V3, yaw?: number, shadow?: boolean) => Mesh;
