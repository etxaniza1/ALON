import { BufferAttribute, Group, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { damp, smoothstep } from '../../core/math.ts';
import { createRng, range } from '../../core/rng.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { Station, type StationOptions } from '../../interactions/Station.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { LAB_Y } from '../lab/layout.ts';
import { Shape, bent, box, cut, elder, grow, mushrooms, rock, tube, type V3 } from './growth.ts';
import { PASS } from '../passage.ts';
import { buildBank, buildPass } from '../underpass.ts';
import { GROUND, HIDDEN, PLACES, PLACE_IDS, RING, SOLID, SUITS, TRACK, WATER, nearest, placeX, placeZ, ringAngle, swell, woodAt, type PlaceId } from './layout.ts';

export interface PlaceSkins { bark: Material; solid: Material; water: Material; /** A small chair, as there is one in the cellar. */ chair: Mesh; /** Of the way under the bank: what is poured, the earth over it, and what is left of the road. */ concrete: Material; earth: Material; asphalt: Material }
export interface PlaceServices { audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem }
interface Solid { c: Collider; x: number; y: number; z: number }
const WOOD: V3 = [0.2, 0.155, 0.11];
/** How far in the bars are, from the middle of the way under the bank. */
const BARS = -PASS.end + 0.7;

/** Leaves and trunks here are drawn one at a time, by what draws them by the hundred: each has a tone all over. */
const toned = (g: BufferGeometry, tone: number): BufferGeometry => g.setAttribute('tone', new BufferAttribute(new Float32Array(g.attributes.position!.count).fill(tone), 1));

/**
 * The places in the wood that are like no other. Each stands wherever the nearest of it is, since the wood
 * is the same again: what can be sat on and what is in the way goes with it.
 */
export class Places {
  readonly root = new Group();
  readonly stations = new Map<string, Station>();
  /** The stones about the dial, and what is over the bottom of the pond. */
  dial: BufferGeometry | null = null;
  water: Mesh | null = null;
  /** Points that go with a place, for whatever is done there. */
  private readonly points: { v: Vector3; id: PlaceId; at: V3 }[] = [];
  private readonly s: PlaceServices;
  /** Each on the ground in the middle of it. */
  readonly groups = {} as Record<PlaceId, Group>;
  private readonly solid = {} as Record<PlaceId, Solid[]>;
  /** What is sat on, in the measure of its place: where, how high the eyes, and which way one gets off it. */
  private readonly seats: { st: Station; id: PlaceId; at: V3; yaw: number }[] = [];
  private readonly swing = new Group();
  /** How far it swings, and where in its swing it is. */
  private sway = { much: 0, t: 0, met: false };
  private readonly p = new Vector3();

  constructor(s: PlaceServices, skins: PlaceSkins) {
    this.s = s;
    for (const id of PLACE_IDS) { const g = (this.groups[id] = new Group()); g.rotation.y = PLACES[id].yaw; this.solid[id] = []; this.root.add(g); }
    const add = (id: PlaceId, g: BufferGeometry, m: Material, solid = false, shadow = true): Mesh => {
      const mesh = new Mesh(m === skins.solid || m === skins.water ? g : toned(g, 0.45), m);
      mesh.castShadow = shadow; mesh.receiveShadow = true;
      this.groups[id].add(mesh);
      if (solid) this.block(id, g);
      return mesh;
    };

    const old = elder();
    add('elder', old, skins.bark, true);
    skins.chair.position.set(0.98, 0.02, 0); skins.chair.rotation.y = Math.PI / 2; skins.chair.scale.setScalar(0.72); skins.chair.castShadow = skins.chair.receiveShadow = true;
    this.groups.elder.add(skins.chair);

    this.pond(add, skins);

    // A stone, and stones all round it for its shadow to go over.
    const dial = new Shape();
    rock(dial, [0, 0.9, 0], [0.42, 2.1, 0.3], 3, 14, 0.4);
    const taken = SUITS.map((suit) => HIDDEN[suit].stone);
    for (let k = 0; k < 12; k++) { const a = ringAngle(k), tall = taken.includes(k); rock(dial, [Math.cos(a) * RING, tall ? 0.3 : 0.05, Math.sin(a) * RING], tall ? [0.56, 1.2, 0.5] : [0.32, 0.3, 0.26], 11 + k, tall ? 14 : 9, 0.38); }
    const ring_ = dial.done();
    add('dial', ring_, skins.solid, true);
    this.dial = ring_;

    this.felled(add, skins);
    this.hang(add, skins);

    const ring = new Shape(), tops = new Shape(), lump = (k: number) => (t: number): number => 1 + 0.06 * Math.sin(3 * t + k);
    const round = (x: number, z: number, r: number, h: number, k: number): void => { tube(ring, [[x, -0.2, z], [x, 0.06, z], [x, h * 0.6, z], [x, h, z]], [r * 1.5, r * 1.25, r * 1.03, r], 14, (t, i) => lump(k)(t) * (i < 2 ? 1 + 0.14 * Math.cos(5 * t + k) : 1)); cut(tops, [x, h, z], [0, 1, 0], r, 14, (t) => lump(k)(-t)); };
    round(0, 0, 0.85, 0.62, 9);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283; round(Math.cos(a) * 2.5, Math.sin(a) * 2.5, 0.27 + 0.03 * (k % 3), 0.44 + 0.03 * (k % 2), k); }
    add('stumps', ring.done(), skins.bark, true); add('stumps', tops.done(), skins.solid, true);
    const caps = add('stumps', mushrooms(true), skins.solid);
    caps.position.set(0.2, 0.62, -0.1);
    this.sit('stumps', 'wood_stump', [2.5, 0.44, 0], -Math.PI / 2, 0.5);

    const pile = new Shape();
    SOLID.boulders.forEach(([x, z, r], k) => rock(pile, [x, 0.25 * r, z], [r * 1.08, r * [1.05, 0.85, 0.75, 0.9][k]!, r * 0.98], 31 + k * 3, 22, 0.36 + 0.03 * k));
    for (let k = 0; k < 9; k++) { const a = k * 2.4, d = 4.4 + (k % 4) * 0.8; rock(pile, [Math.cos(a) * d, 0, Math.sin(a) * d], [0.4 + 0.12 * (k % 3), 0.35, 0.4], 51 + k, 9, 0.38); }
    add('boulders', pile.done(), skins.solid, true);

    this.watch(add, skins);
    this.blast(add, skins);
    this.bank(skins);
    this.settle(0, 0, true);
  }

  /** Where that is, from now on: in the measure of its place. */
  point(id: PlaceId, at: V3): Vector3 { const v = new Vector3(); this.points.push({ v, id, at }); this.locate(id); return v; }
  /** Something else that is in the way there. */
  put(id: PlaceId, c: Collider, x: number, y: number, z: number): void { const o = { c, x, y, z }; this.solid[id].push(o); this.stand(id, o); }
  /** What is in the way goes where its place is. What is added later than the rest, at once: nothing moves it until the wood starts over. */
  private stand(id: PlaceId, o: Solid): void {
    const { x, y, z } = this.groups[id].position, c = Math.cos(PLACES[id].yaw), s = Math.sin(PLACES[id].yaw);
    this.s.physics.move(o.c, x + o.x * c + o.z * s, LAB_Y + y + o.y, z - o.x * s + o.z * c);
  }
  private locate(id: PlaceId): void {
    const { x, y, z } = this.groups[id].position, c = Math.cos(PLACES[id].yaw), s = Math.sin(PLACES[id].yaw);
    for (const { v, id: own, at } of this.points) if (own === id) v.set(x + at[0] * c + at[2] * s, LAB_Y + y + at[1], z - at[0] * s + at[2] * c);
  }
  block(id: PlaceId, g: BufferGeometry): void {
    const from = g.attributes.position!.array, yaw = PLACES[id].yaw, c = Math.cos(yaw), s = Math.sin(yaw), p = new Float32Array(from.length);
    for (let i = 0; i < p.length; i += 3) { const x = from[i]!, z = from[i + 2]!; p[i] = x * c + z * s; p[i + 1] = from[i + 1]!; p[i + 2] = -x * s + z * c; }
    this.put(id, this.s.physics.addMesh(p, Uint32Array.from(g.index!.array)), 0, 0, 0);
  }
  sit(id: PlaceId, name: string, at: V3, yaw: number, size: number, eye?: (out: Vector3) => void, more: Partial<StationOptions> = {}, out = yaw): Station {
    const target = new Vector3(), st = new Station(this.s.events, { id: name, label: 'sit', target, size, exit: new Vector3(), yaw: yaw + PLACES[id].yaw, eye: eye ?? ((out) => { out.copy(target); out.y += 0.74; }), ...more });
    const seat = { st, id, at, yaw: out };
    this.seats.push(seat);
    this.place(seat);
    this.stations.set(name, st);
    this.s.interactions.add(st);
    return st;
  }

  private pond(add: (id: PlaceId, g: BufferGeometry, m: Material, solid?: boolean, shadow?: boolean) => Mesh, skins: PlaceSkins): void {
    const s = new Shape(), n = 40, R = WATER.r + 2.5, stones = new Shape();
    // How deep it is under each point: at its edge there is less and less of it.
    for (let j = 0; j <= 14; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.283, d = R * (j / 14) ** 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d;
      s.put([x, 0, z], [0, 1, 0], WATER.deep - WATER.under - (swell(placeX('pond') + x, placeZ('pond') + z) - swell(placeX('pond'), placeZ('pond'))), 0);
      if (i && j) { const o = j * (n + 1) + i; s.quad(o - n - 2, o - n - 1, o, o - 1); }
    }
    const water = (this.water = add('pond', s.done(), skins.water, false, false));
    water.position.y = WATER.deep - WATER.under;
    water.renderOrder = 1;
    // As far as the middle, and no further.
    for (let k = 0; k < 7; k++) { const x = 8.6 - k * 1.22, z = 0.35 * Math.sin(k * 2.1), y = WATER.deep - WATER.under; rock(stones, [x, y - 0.42, z], [0.5, 0.52, 0.44], 71 + k, 10, 0.34); }
    for (let k = 0; k < 12; k++) { const a = 0.6 + k * 1.9, d = WATER.r - 0.4 + (k % 3) * 0.7; rock(stones, [Math.cos(a) * d, WATER.deep * 0.72, Math.sin(a) * d], [0.35 + 0.14 * (k % 3), 0.28, 0.4], 91 + k, 9, 0.36); }
    add('pond', stones.done(), skins.solid, true);
  }

  private felled(add: (id: PlaceId, g: BufferGeometry, m: Material, solid?: boolean, shadow?: boolean) => Mesh, skins: PlaceSkins): void {
    const rng = createRng(733), s = new Shape(), earth = new Shape(), line: V3[] = [], r: number[] = [];
    for (let k = 0; k <= 14; k++) { const x = -9 + (k / 14) * 16.4; line.push([x, 0.62 + 0.012 * (x + 9), 0.22 * Math.sin(x * 0.35)]); r.push(0.62 + 0.4 * (k / 14) + (k > 12 ? 0.25 * (k - 12) : 0)); }
    tube(s, line, r, 18, (t, k) => 1 + 0.06 * Math.sin(3 * t + k * 0.5) + 0.05 * Math.sin(7 * t - k));
    for (let k = 0; k < 9; k++) { const at = line[1 + (k % 6)]!, a = -0.3 + (k % 5) * 0.75, q = bent(rng, at, [-0.7, Math.sin(a) + 0.35, Math.cos(a) * (k % 2 ? 1 : -1)], range(rng, 1.4, 4.2), range(rng, 0.14, 0.28), 0.04, 5, 0.6, 0.02); tube(s, q.line, q.r, 7); }
    // What was under it, standing up.
    for (let k = 0; k < 17; k++) { const a = (k / 17) * 6.283 + rng() * 0.3, q = bent(rng, [7.3, 0.85 + Math.sin(a) * 0.5, Math.cos(a) * 0.5], [range(rng, 0, 0.5), Math.sin(a), Math.cos(a)], range(rng, 1.2, 2.6), range(rng, 0.12, 0.26), 0.02, 5, 0.75, 0); tube(s, q.line.map((p) => [p[0], Math.max(-0.1, p[1]), p[2]] as V3), q.r, 6); }
    add('fallen', s.done(), skins.bark, true);
    rock(earth, [7.45, 0.8, 0], [0.42, 1.55, 1.6], 5, 16); earth.tint.length = 0; earth.paint(0, 0.09, 0.062, 0.042, 0.3);
    cut(earth, line[0]!, [-1, 0, 0], 0.62, 14);
    add('fallen', earth.done(), skins.solid, true);
  }

  /** An oak with one long bough, and what somebody hung from it. */
  private hang(add: (id: PlaceId, g: BufferGeometry, m: Material, solid?: boolean, shadow?: boolean) => Mesh, skins: PlaceSkins): void {
    const old = grow('oak', 1, 0), s = new Shape(), rng = createRng(77);
    add('swing', old.trunk, skins.bark);
    const line: V3[] = [[0.1, 3.5, 0], [1.2, 3.75, 0.04], [2.4, 3.85, -0.03], [3.6, 3.86, 0], [4.8, 4, 0.12], [6, 4.4, 0.05]];
    tube(s, line, [0.27, 0.23, 0.2, 0.17, 0.12, 0.05], 10);
    for (let k = 0; k < 5; k++) { const q = bent(rng, line[3 + (k % 3)]!, [0.6, 0.6, k % 2 ? 1 : -1], 1.4, 0.05, 0.015, 3, 0.6, 0.05); tube(s, q.line, q.r, 5); }
    add('swing', s.done(), skins.bark);
    const seat = new Shape();
    for (const z of [-0.27, 0.27]) { const from = seat.count; tube(seat, [[0, 0.1, z], [0, -1.6, z], [0, -3.3, z]], [0.014, 0.014, 0.014], 5); seat.paint(from, 0.3, 0.24, 0.15); }
    box(seat, [0, -3.32, 0], [0.11, 0.018, 0.33], WOOD, 0.2);
    const mesh = new Mesh(seat.done(), skins.solid);
    mesh.castShadow = mesh.receiveShadow = true;
    this.swing.add(mesh);
    this.swing.position.set(3.1, 3.72, 0);
    this.groups.swing.add(this.swing);
    this.sit('swing', 'wood_swing', [3.1, 0.42, 0], -Math.PI / 2, 0.45, (out) => { out.set(0, -2.56, 0).applyAxisAngle(this.p.set(0, 0, 1), this.swing.rotation.z).add(this.swing.position); this.groups.swing.localToWorld(out); });
    this.solid.swing.push({ c: this.s.physics.addCylinder(0, 0, 0, 3, 0.62), x: 0, y: 2.6, z: 0 });
  }

  /** A seat over a ladder, higher than anybody's head. */
  private watch(add: (id: PlaceId, g: BufferGeometry, m: Material, solid?: boolean, shadow?: boolean) => Mesh, skins: PlaceSkins): void {
    const s = new Shape(), pole = (x: number, z: number, y0: number, y1: number, x1 = x, z1 = z, r = 0.055): void => { const from = s.count; tube(s, [[x, y0, z], [(x + x1) / 2, (y0 + y1) / 2, (z + z1) / 2], [x1, y1, z1]], [r, r, r * 0.9], 7); s.paint(from, ...WOOD, 0.35); };
    for (const x of [-1, 1]) for (const z of [-1, 1]) pole(x * 0.95, z * 0.95, -0.2, 5.1, x * 0.6, z * 0.6, 0.075);
    pole(-0.9, -0.88, 0.5, 2.9, 0.75, -0.76); pole(0.9, 0.88, 0.5, 2.9, -0.75, 0.76); pole(-0.88, 0.9, 0.5, 2.9, -0.76, -0.75);
    for (let k = 0; k < 7; k++) box(s, [-0.66 + k * 0.22, 3.1, 0], [0.095, 0.02, 0.8], WOOD, 0.5);
    box(s, [-0.35, 3.52, 0], [0.16, 0.022, 0.62], WOOD, 0.2);
    for (const [y, h] of [[3.75, 0.07], [4, 0.07]] as const) { box(s, [0.68, y, 0], [0.014, h, 0.7], WOOD, 0.2); for (const z of [-0.69, 0.69]) box(s, [0, y, z], [0.68, h, 0.014], WOOD, 0.2); }
    for (let k = 0; k < 6; k++) box(s, [-0.85 + k * 0.34, 5.2 - k * 0.045, 0], [0.18, 0.014, 0.95], WOOD, 0.8, -0.13);
    // The ladder. Two of its rungs are missing.
    for (const z of [-0.24, 0.24]) pole(-1.75, z, -0.1, 3.5, -0.75, z, 0.035);
    for (let k = 1; k < 10; k++) if (k !== 3 && k !== 4) { const u = k / 10, from = s.count, x = -1.75 + u, y = 3.5 * u; tube(s, [[x, y, -0.27], [x, y, 0], [x, y, 0.27]], [0.022, 0.022, 0.022], 6); s.paint(from, ...WOOD, 0.1); }
    add('hide', s.done(), skins.solid);
    for (const x of [-1, 1]) for (const z of [-1, 1]) this.solid.hide.push({ c: this.s.physics.addCylinder(0, 0, 0, 1.6, 0.1), x: x * 0.85, y: 1.4, z: z * 0.85 });
    this.solid.hide.push({ c: this.s.physics.addBox(0, 0, 0, 0.32, 1.7, 0.3, PLACES.hide.yaw), x: -1.35, y: 1.6, z: 0 });
  }

  /** Trunks that lie away from the middle, all of them, and what is left standing of a few. */
  private blast(add: (id: PlaceId, g: BufferGeometry, m: Material, solid?: boolean, shadow?: boolean) => Mesh, skins: PlaceSkins): void {
    const rng = createRng(911), s = new Shape();
    for (const [x, z, r] of SOLID.burnt) {
      // Broken off, with a point on the side that held longest.
      const h = range(rng, 2.6, 5.4), line: V3[] = [], thick: number[] = [], l = Math.hypot(x, z);
      for (let k = 0; k <= 7; k++) { const u = k / 7; line.push([x + (x / l) * 0.5 * u * u, -0.2 + h * u, z + (z / l) * 0.5 * u * u]); thick.push(r * (k ? 1.05 - 0.35 * u : 1.5) * (k > 5 ? (7.15 - k) * 0.55 : 1)); }
      tube(s, line, thick, 16, (t, k) => 1 + 0.08 * Math.sin(5 * t + r * 40) + (k > 4 ? 0.3 * Math.sin(3 * t + r * 70) : 0));
    }
    for (let n = 0; n < 11; n++) {
      const a = ((n + 0.35 * rng()) / 11) * 6.283, from = range(rng, 8.4, 11), long = range(rng, 5, 9), r = range(rng, 0.16, 0.34), c = Math.cos(a), d = Math.sin(a), line: V3[] = [], thick: number[] = [];
      // Room to get in between them, from where one is led.
      if (Math.abs(Math.atan2(Math.sin(a - 0.947), Math.cos(a - 0.947))) < 0.4) continue;
      for (let k = 0; k <= 8; k++) { const u = k / 8, out = from + long * u, bow = 0.25 * Math.sin(u * 3 + n), x = c * out - d * bow, z = d * out + c * bow; line.push([x, swell(placeX('burnt') + x, placeZ('burnt') + z) - swell(placeX('burnt'), placeZ('burnt')) + r * 0.55, z]); thick.push(r * (1 - 0.6 * u) * (k ? 1 : 0.55)); }
      tube(s, line, thick, 12, (t, k) => 1 + 0.07 * Math.sin(4 * t + k));
      for (let k = 0; k < 4; k++) { const q = bent(rng, line[3 + k]!, [c + range(rng, -0.6, 0.6), range(rng, 0.5, 1.3), d + range(rng, -0.6, 0.6)], range(rng, 0.5, 1.6), r * 0.32, 0.012, 4, 0.5, 0); tube(s, q.line, q.r, 6); }
    }
    add('burnt', s.done(), skins.bark, true);
  }

  /** Somebody made a way through under a bank, and put bars across it. */
  private bank(skins: PlaceSkins): void {
    const g = this.groups.way, { seen, points, corners } = buildPass(-1), earth = buildBank(-1).done(), n = earth.attributes.position!.count, kind = new Float32Array(n * 4), { oak, birch, damp } = woodAt(placeX('way'), placeZ('way'));
    for (let i = 0; i < n; i++) kind.set([oak, birch, damp * 0.6, 0], i * 4);
    earth.setAttribute('kind', new BufferAttribute(kind, 4));
    const { from, to, half } = TRACK, road = new Shape();
    for (const [x, z, u, v] of [[from, -half, 0, 0], [from, half, 0, 1], [to, half, 1, 1], [to, -half, 1, 0]] as const) road.put([x, 0.012, z - PASS.off], [0, 1, 0], u, v);
    road.quad(0, 1, 2, 3);
    for (const [geometry, material, shadow] of [[seen, skins.concrete, true], [earth, skins.earth, true], [road.done(), skins.asphalt, false]] as const) { const m = new Mesh(geometry, material); m.castShadow = shadow; m.receiveShadow = true; g.add(m); }
    this.block('way', earth);
    this.solid.way.push({ c: this.s.physics.addMesh(points, corners), x: 0, y: 0, z: 0 });
    // The bars, as they are shut: from one side of the way to the other, a little way in.
    const s = new Shape(), W = PASS.half - 0.03, bar = (a: V3, b: V3, r: number): void => { tube(s, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], [r, r, r], 6); };
    for (let k = 0; k <= 14; k++) bar([0, 0.1, k * (2 * W / 14)], [0, PASS.h - 0.12, k * (2 * W / 14)], k % 14 ? 0.011 : 0.022);
    for (const y of [0.14, 1.15, PASS.h - 0.16]) box(s, [0, y, W], [0.012, 0.022, W], [0.2, 0.12, 0.08], 0);
    box(s, [0, 1.15, 2 * W - 0.09], [0.03, 0.09, 0.07], [0.12, 0.1, 0.09], 0);
    s.tint.length = 0; s.paint(0, 0.15, 0.092, 0.062, 0);
    const leaf = new Mesh(s.done(), skins.solid);
    leaf.castShadow = leaf.receiveShadow = true;
    this.bars.add(leaf);
    this.bars.position.set(BARS, 0, -PASS.off - W);
    g.add(this.bars);
    this.across = { c: this.s.physics.addBox(0, 0, 0, 0.06, PASS.h / 2, PASS.half), x: BARS, y: PASS.h / 2, z: -PASS.off };
    this.solid.way.push(this.across);
    this.s.interactions.add({
      position: this.handle, size: 0.5, label: () => (this.open ? null : 'attempt'),
      use: () => { this.s.audio.play('locked', { bus: 'outdoor', group: 'effects', position: this.handle, volume: 0.9, near: 2, echo: 0.5, rate: 0.75 }); this.s.events.emit('door:tried', { id: 'wood:way' }); },
    });
  }
  private readonly bars = new Group();
  private readonly handle = new Vector3();
  private across: Solid | null = null;
  private open = false;
  get way(): boolean { return this.open; }
  /** Nobody is ever there when it is opened. It is found like that, back against the wall. */
  unbar(open: boolean): void {
    this.open = open;
    this.bars.rotation.y = open ? Math.PI / 2 - 0.05 : 0;
    this.across?.c.setEnabled(!open);
  }

  /** Each to the nearest there is of it. */
  settle(x: number, z: number, all = false): void {
    for (const id of PLACE_IDS) {
      const g = this.groups[id], px = nearest(placeX(id), x), pz = nearest(placeZ(id), z);
      if (!all && g.position.x === px && g.position.z === pz) continue;
      const y = GROUND + swell(px, pz);
      g.position.set(px, y, pz);
      for (const o of this.solid[id]) this.stand(id, o);
      this.locate(id);
      if (id === 'way') this.handle.set(px + BARS, LAB_Y + y + 1.15, pz - PASS.off + 0.9);
      for (const q of this.seats) if (q.id === id) this.place(q);
    }
  }
  private place({ st, id, at, yaw }: { st: Station; id: PlaceId; at: V3; yaw: number }): void {
    const { x, y, z } = this.groups[id].position, own = PLACES[id].yaw, c = Math.cos(own), s = Math.sin(own), way = yaw + own;
    st.position.set(x + at[0] * c + at[2] * s, LAB_Y + y + at[1], z - at[0] * s + at[2] * c);
    const ex = st.position.x - Math.sin(way) * 0.75, ez = st.position.z - Math.cos(way) * 0.75;
    st.o.exit.set(ex, LAB_Y + GROUND + swell(ex, ez), ez);
  }
  /** Whoever comes near the swing finds it moving. It stops by itself, and does not begin again until they have been away. */
  update(dt: number, player: Vector3, taken: string | null): void {
    const { sway } = this, g = this.groups.swing.position, d = Math.hypot(player.x - g.x, player.z - g.z);
    if (d > 45) sway.met = false;
    else if (d < 24 && !sway.met) { sway.met = true; sway.much = 0.3; }
    sway.much = damp(sway.much, taken === 'wood_swing' ? 0.1 : 0, taken === 'wood_swing' ? 0.5 : 0.055, dt);
    const before = sway.t;
    sway.t += dt * 1.72;
    this.swing.rotation.z = sway.much * Math.sin(sway.t);
    if (Math.floor(before / Math.PI) !== Math.floor(sway.t / Math.PI) && sway.much > 0.03 && d < 30) this.s.audio.play('rub', { bus: 'outdoor', group: 'effects', position: this.groups.swing.localToWorld(this.p.set(3.1, 3.7, 0)), volume: smoothstep(0.02, 0.3, sway.much) * 0.8, rate: 0.55, near: 3, echo: 0.3 });
  }
}
