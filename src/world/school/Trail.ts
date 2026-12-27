import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type Color, type Object3D } from 'three';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { inWorld, type StringId } from '../../config/strings.ts';
import type { LineId } from '../../config/voice.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { damp } from '../../core/math.ts';
import type { Observer } from '../../entities/Entity.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { Station } from '../../interactions/Station.ts';
import { createMessageMaterial, createWriting } from '../../rendering/messageMaterial.ts';
import { CAME, HIDE, HIDES, NEST, WENT, from, type Hide, type Print } from './hides.ts';
import { ABOVE, SCHOOL_Y, UP, areaAt } from './layout.ts';

export interface TrailServices { audio: AudioEngine; events: EventBus; interactions: InteractionSystem }
/** One of them, with somebody in it. */
export interface Shelter { index: number; /** Their eyes, their feet, and where one stands to be at the door. */ eye: Vector3; feet: Vector3; door: { x: number; z: number; y: number }; yaw: number }

const H = CONFIG.hiding;
/** What is written inside each, in the order one is likely to come to them. */
const INSIDE: readonly StringId[] = ['trailLooks', 'trailVoice', 'trailUp', 'trailCoats', 'trailHundred'];
export const hideId = (i: number): string => `hide:${i}`;

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
/** The sole of a left foot, toes up. */
const foot = (): CanvasTexture => canvas(128, 256, (g) => {
  g.filter = 'blur(2px)';
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath(); g.moveTo(62, 244); g.bezierCurveTo(30, 244, 30, 196, 42, 160); g.bezierCurveTo(50, 132, 22, 104, 30, 78); g.bezierCurveTo(40, 54, 92, 50, 100, 82); g.bezierCurveTo(106, 112, 84, 130, 86, 162); g.bezierCurveTo(92, 206, 92, 244, 62, 244); g.fill();
  for (const [x, y, r] of [[92, 38, 13], [70, 30, 9], [52, 34, 8], [37, 43, 7], [25, 56, 6]] as const) { g.beginPath(); g.ellipse(x, y, r * 0.86, r * 1.1, 0, 0, 7); g.fill(); }
});
const glow = (): CanvasTexture => canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,110,0.85)'); r.addColorStop(0.3, 'rgba(255,165,85,0.36)'); r.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

const prints = (all: readonly Print[]): BufferGeometry => {
  const g = new BufferGeometry(), p: number[] = [], n: number[] = [], uv: number[] = [], index: number[] = [];
  for (const [i, { x, z, y, yaw, left }] of all.entries()) {
    const a = yaw + (left ? 0.1 : -0.1), s = Math.sin(a), c = Math.cos(a);
    // Seen from above, left is on the left of the way one goes.
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const dx = -u * 0.068, dz = v * 0.136; p.push(x + dx * c + dz * s, y + 0.006, z - dx * s + dz * c); n.push(0, 1, 0); uv.push(((left ? u : -u) + 1) / 2, (v + 1) / 2); }
    const k = i * 4; index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(index);
  g.computeBoundingSphere();
  return g;
};

/**
 * Somebody was here before, and hid from the same three. They are never seen, and nothing says who it was: there are
 * the cupboards they got into, what they wrote inside them, where they slept, and, once nobody is after anybody any
 * more, which way they went.
 */
export class Trail {
  readonly root = new Group();
  readonly shelters: readonly Shelter[];
  /** Something has been read. */
  onRead: (words: StringId, index: number) => void = () => {};
  /** They have come to where somebody was lying until just now. */
  onWarm: () => void = () => {};
  private readonly s: TrailServices;
  private readonly stations = new Map<string, Station>();
  private readonly doors: { node: Object3D; amount: number; goal: number; wait: number }[] = [];
  private readonly lit: Object3D[] = [];
  private readonly out: Object3D[] = [];
  private readonly low = new Group();
  private readonly high = new Group();
  private readonly after: Object3D[] = [];
  private readonly read = new Set<StringId>();
  private readonly at = new Vector3();
  private inside: number | null = null;
  private since = 0;
  /** Whether they have gone for good, and whether anybody has found that out. */
  private gone = false;
  private warm = false;
  private humming: { voice: Voice; left: number } | null = null;
  private pause = 4;

  constructor(s: TrailServices, node: (name: string) => Object3D) {
    this.s = s;
    this.root.add(this.low, this.high);
    this.shelters = HIDES.map((h, index) => { const e = from(h, HIDE.eye.z), d = from(h, HIDE.near), y = SCHOOL_Y + h.y; return { index, eye: new Vector3(e.x, y + HIDE.eye.y, e.z), feet: new Vector3(e.x, y, e.z), door: { x: d.x, z: d.z, y: h.y }, yaw: h.yaw }; });
    HIDES.forEach((h, i) => this.cupboard(h, i, node(`hide_${i}${h.y ? '_above' : ''}`)));
    this.lit.push(node('lamp_on_store'));
    this.out.push(node('lamp_off_store'));
    const step = foot(), dust = (all: readonly Print[]): Mesh => { const m = new Mesh(prints(all), createMessageMaterial(step, 'pencil', false)); m.renderOrder = 1; return m; };
    const over = (all: readonly Print[], up: boolean): Print[] => all.filter((p) => p.y > 0 === up);
    this.low.add(dust(over(CAME, false))); this.high.add(dust(over(CAME, true)));
    for (const [g, up] of [[this.low, false], [this.high, true]] as const) { const m = dust(over(WENT, up)); g.add(m); this.after.push(m); }
    this.nest(node);
  }

  // -------------------------------------------------------------- what there is

  private write(words: StringId, width: number, seed: number, ink: 'chalk' | 'pencil' = 'chalk'): Mesh { const m = new Mesh(new PlaneGeometry(width, width / 4), createMessageMaterial(createWriting(inWorld(words), seed), ink, false)); m.name = words; m.renderOrder = 1; return m; }
  private cupboard(h: Hide, i: number, door: Object3D): void {
    const { shelters, s } = this, feet = from(h, HIDE.out), { eye } = shelters[i]!;
    const station = new Station(s.events, { id: hideId(i), label: 'hide', leave: 'comeOut', within: true, target: new Vector3(from(h, HIDE.deep).x, SCHOOL_Y + h.y + 1.2, from(h, HIDE.deep).z), size: 0.55, exit: new Vector3(feet.x, SCHOOL_Y + h.y, feet.z), yaw: h.yaw + Math.PI, pitch: -0.12, eye: (out) => { out.copy(eye); } });
    this.stations.set(hideId(i), station);
    s.interactions.add(station);
    this.doors.push({ node: door, amount: 0, goal: 0, wait: 0 });
    // On it, from outside, only that; and inside, for whoever is in it. Both go with the door, whose hinge is at its side.
    const mark = this.write('trailHeart', 1.3, 5 + i), says = this.write(INSIDE[i]!, 0.7, 11 + i * 3), local = (m: Mesh, side: number, y: number, out: number, yaw: number): void => { const p = from({ x: 0, z: 0, yaw: h.yaw, y: 0 }, out, side + HIDE.leaf); m.position.set(p.x, y, p.z); m.rotation.y = h.yaw + yaw; door.add(m); };
    local(mark, 0, 1.2, HIDE.thick / 2 + 0.003, 0);
    local(says, 0, 1.3, -HIDE.thick / 2 - 0.004, Math.PI);
  }
  private nest(node: (name: string) => Object3D): void {
    const { high } = this, wall = this.write('trailLight', 1.35, 31), late = this.write('trailSoWasI', 1.15, 37), z = ABOVE.store.z1 - 0.012, x = ABOVE.store.x1 - 0.012;
    wall.position.set(-41.4, UP + 1.52, z); wall.rotation.y = Math.PI;
    late.position.set(-41.5, UP + 0.92, z); late.rotation.y = Math.PI;
    high.add(wall, late);
    this.after.push(late);
    const light = new MeshBasicMaterial({ map: glow(), transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), { x: lx, z: lz } = NEST.lamp;
    const shine = (size: number, px: number, py: number, pz: number, rx: number, ry: number): void => { const m = new Mesh(new PlaneGeometry(size, size), light); m.position.set(px, UP + py, pz); m.rotation.set(rx, ry, 0); high.add(m); this.lit.push(m); };
    shine(2.6, lx - 0.2, 0.008, lz + 0.1, -Math.PI / 2, 0);
    shine(2.1, x, 0.35, lz + 0.1, 0, -Math.PI / 2);
    // The heart that nobody sees until they turn to go, on the way in.
    const heart = this.write('trailHeart', 1.7, 71, 'pencil'); heart.position.set(0.04, 1.52, -0.45); heart.rotation.y = Math.PI / 2;
    const leaf = node('main_left'); leaf.add(heart);
    this.after.push(heart);
  }
  station(id: string): Station | null { return this.stations.get(id) ?? null; }
  lightAt(p: Vector3, out: Color): void { if (this.gone || p.y < SCHOOL_Y + 4) return; const k = 0.7 * Math.max(0, 1 - Math.hypot(p.x - NEST.lamp.x, p.z - NEST.lamp.z) / 3); out.r += k; out.g += k * 0.66; out.b += k * 0.36; }

  // -------------------------------------------------------------- every frame

  /** Which of them somebody is in, if any. */
  within(station: string | null): Shelter | null { return this.shelters.find((q) => hideId(q.index) === station) ?? null; }
  /** Whoever is in one is not any more, and not because they wanted to. */
  open(i: number): void { const d = this.doors[i]!; d.goal = 1; d.wait = 1.4; d.amount = Math.max(d.amount, 0.5); this.sound('door_open', i, 1, 1.5); }

  /** `over`: there is nobody left to hide from. `busy`: somebody is after them now. */
  update(dt: number, player: Vector3, station: string | null, o: Observer, over: boolean, busy: boolean): void {
    if (over !== this.gone) this.leave(over);
    const now = this.within(station)?.index ?? null;
    if (now !== this.inside) {
      const which = now ?? this.inside!;
      this.inside = now; this.since = 0;
      const d = this.doors[which]!;
      if (d.goal === 0) { d.goal = 1; d.wait = H.shuts; this.sound('door_open', which, 0.45, 1.35); }
    }
    this.since += dt;
    this.doors.forEach((d, i) => {
      if (d.goal === 1 && (d.wait -= dt) <= 0) { d.goal = 0; this.sound('door_close', i, 0.5, 1.4); }
      if (d.amount !== d.goal) { d.amount = Math.abs(d.goal - d.amount) < 0.01 ? d.goal : damp(d.amount, d.goal, 9, dt); d.node.rotation.y = -1.75 * d.amount; }
    });
    const up = player.y - SCHOOL_Y > 3.9;
    this.low.visible = !up; this.high.visible = up;
    if (now !== null) { if (this.since > H.reads) this.found(INSIDE[now]!, now); return; }
    const near = up && areaAt(player.x, player.z, 0, player.y - SCHOOL_Y) === 'store', d = Math.hypot(player.x - NEST.x, player.z - NEST.z);
    if (near && d < 2.6) {
      if (o.sees(this.at.set(-41.4, SCHOOL_Y + UP + 1.52, ABOVE.store.z1 - 0.1))) this.found('trailLight', HIDES.length);
      if (this.gone && o.sees(this.at.set(-41.5, SCHOOL_Y + UP + 0.92, ABOVE.store.z1 - 0.1))) this.found('trailSoWasI', HIDES.length + 1);
      if (this.gone && !this.warm) { this.warm = true; this.onWarm(); }
    }
    this.hum(dt, player, near, busy);
  }
  private found(words: StringId, index: number): void { if (this.read.has(words)) return; this.read.add(words); this.onRead(words, index); }
  /** Somebody up there is singing under their breath. It stops as soon as there is anybody to hear it. */
  private hum(dt: number, player: Vector3, near: boolean, busy: boolean): void {
    const h = this.humming, far = Math.hypot(player.x - NEST.x, player.z - NEST.z) + Math.abs(player.y - SCHOOL_Y - UP) * 1.6;
    if (h) { h.left -= dt; if (near || this.gone || h.left <= 0) { h.voice.stop(near ? 0.06 : 0.6); this.humming = null; this.pause = near ? H.quiet : H.pause; } return; }
    this.pause -= dt;
    if (this.gone || near || busy || this.pause > 0 || far > H.heard || !areaAt(player.x, player.z, 0, player.y - SCHOOL_Y)) return;
    const id: LineId = 'trailHum';
    this.humming = { voice: this.s.audio.play(id, { bus: 'indoor', group: 'voice', position: { x: NEST.x, y: SCHOOL_Y + UP + 0.9, z: NEST.z }, volume: H.hums, near: 3, lowpass: 2400, echo: 0.7 }), left: this.s.audio.length(id) || 6 };
  }
  private sound(id: 'door_open' | 'door_close', i: number, volume: number, rate: number): void { const { eye } = this.shelters[i]!; this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x: eye.x, y: eye.y - 0.3, z: eye.z }, volume, rate, near: 1.6, echo: 0.45 }); }
  private leave(gone: boolean): void { this.gone = gone; for (const m of this.lit) m.visible = !gone; for (const m of this.out) m.visible = gone; for (const m of this.after) m.visible = gone; }
  /** What of the school is only there before, or only after. */
  shows(m: Object3D): boolean { return this.gone ? !this.lit.includes(m) : !this.out.includes(m); }

  hush(): void { this.humming?.voice.stop(0.3); this.humming = null; this.inside = null; for (const d of this.doors) { d.amount = d.goal = d.wait = 0; d.node.rotation.y = 0; } }
  reset(): void { this.hush(); this.read.clear(); this.warm = false; this.pause = 4; this.leave(false); }
  save(into: Record<string, number>): void { into['school:trail'] = [...INSIDE, 'trailLight' as const, 'trailSoWasI' as const].reduce((n, w, i) => n + (this.read.has(w) ? 2 ** i : 0), 0) + (this.warm ? 256 : 0); }
  restore(from_: Readonly<Record<string, number>>, over: boolean): void { this.reset(); const n = from_['school:trail'] ?? 0; [...INSIDE, 'trailLight' as const, 'trailSoWasI' as const].forEach((w, i) => { if (n & (2 ** i)) this.read.add(w); }); this.warm = (n & 256) !== 0; this.leave(over); }
}
