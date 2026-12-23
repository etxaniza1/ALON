import type { Collider } from '@dimforge/rapier3d-compat';
import { Color, Vector3, type Group, type Mesh } from 'three';
import type { StringId } from '../../config/strings.ts';
import type { Rng } from '../../core/rng.ts';
import type { Interactable } from '../../interactions/InteractionSystem.ts';
import { Station } from '../../interactions/Station.ts';
import { createToolMaterial } from '../../rendering/toolMaterial.ts';
import type { HorrorSight } from '../hills/places/sight.ts';
import type { CorridorServices } from './CorridorZone.ts';
import { BY_WINDOW, CORRIDOR_Y, DESKS, EMPTY, ROOM, inRoom, legAt } from './layout.ts';

/** 0 where it was found, 1 in the player's hands, 2 put down somewhere, 3 at the desk it belongs to. */
export type ChairState = 0 | 1 | 2 | 3;
export const OWN_DESK = 'own_desk';

/** Seconds: of sitting and facing the front before it rings, and after that until each thing happens. */
const TIMES = { sit: 2.6, first: 2.9, each: 0.14, quiet: 7.2 } as const;

/**
 * The room with a chair missing. Whoever brings it back and sits down on it, facing the front, has
 * made up the number: it rings, and behind them everybody else gets up. Then the last doors open.
 */
export class Classroom {
  /** Both hands take the chair, or let go of it. */
  onCarry: (chair: Mesh | null) => void = () => {};
  /** It has rung, and they have gone. */
  onOver: () => void = () => {};
  state: ChairState = 0;
  /** The bell has gone, and the room is as they left it. */
  over = false;
  readonly seat: Station;
  private readonly chair: Mesh;
  private readonly inHand: Mesh;
  private box: Collider | null = null;
  private solid: { tucked: Collider | null; drawn: Collider | null } = { tucked: null, drawn: null };
  private readonly tucked: Mesh;
  private readonly drawn: Mesh;
  private readonly take: Interactable;
  private readonly put: Interactable;
  private readonly eye = new Vector3();
  private readonly forward = new Vector3(0, 0, -1);
  private readonly s: CorridorServices;
  private readonly light: Color;
  private since = 0;
  private scraped = 0;
  private stood = false;
  private readonly lightAt: (p: Vector3, out: Color) => Color;
  private readonly addDrawn: () => Collider;
  private readonly addTucked: () => Collider;

  constructor(s: CorridorServices, root: Group, o: { tucked: Mesh; drawn: Mesh; addTucked(): Collider; addDrawn(): Collider; lightAt(p: Vector3, out: Color): Color }) {
    this.s = s;
    this.tucked = o.tucked;
    this.drawn = o.drawn;
    this.addTucked = o.addTucked;
    this.addDrawn = o.addDrawn;
    this.lightAt = o.lightAt;
    this.light = new Color(1, 1, 1);
    const mesh = s.assets.mesh('bag', 'school_chair');
    this.chair = mesh.clone();
    this.chair.material = createToolMaterial(this.light);
    this.inHand = mesh.clone();
    root.add(this.chair);
    const at = new Vector3();
    this.take = { position: at, size: 0.32, label: (): StringId | null => (this.state === 0 || this.state === 2 ? 'take' : null), use: () => this.lift() };
    // Aimed at nothing in particular: wherever they are looking, unless there is something else there.
    this.put = { position: new Vector3(), size: 0.2, label: (): StringId | null => (this.state === 1 ? 'put' : null), use: () => this.setDown() };
    const { x } = EMPTY, z = EMPTY.z + 0.5;
    this.seat = new Station(s.events, { id: OWN_DESK, label: 'sit', target: new Vector3(x, CORRIDOR_Y + 0.6, z), size: 0.34, yaw: 0, pitch: 0.02, exit: new Vector3(x - 0.85, CORRIDOR_Y, z + 0.1), eye: (out) => { out.set(x, CORRIDOR_Y + 1.2, z - 0.02); }, free: () => this.state === 3 });
    for (const i of [this.take, this.put, this.seat]) s.interactions.add(i);
    this.reset();
  }

  get carrying(): boolean { return this.state === 1; }

  private sound(id: 'scrape' | 'cloth', volume: number, at: Vector3 = this.chair.position): void {
    this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x: at.x, y: CORRIDOR_Y + 0.1, z: at.z }, volume, near: 1.6, echo: 0.5 });
  }

  private stand(x: number, z: number, yaw: number, state: ChairState): void {
    if (this.state === 1) this.onCarry(null);
    this.state = state;
    this.chair.visible = true;
    this.chair.position.set(x, 0, z);
    this.chair.rotation.y = yaw;
    this.take.position.set(x, CORRIDOR_Y + 0.6, z);
    this.lightAt(this.take.position, this.light);
    if (this.box) this.s.physics.remove(this.box);
    this.box = null;
  }

  private lift(): void {
    this.sound('scrape', 0.35);
    this.state = 1;
    this.chair.visible = false;
    if (this.box) this.s.physics.remove(this.box);
    this.box = null;
    this.onCarry(this.inHand);
  }

  /** At its desk if they are at it, or else in front of them. */
  setDown(): void {
    if (this.state !== 1) return;
    const { eye, forward } = this, l = Math.hypot(forward.x, forward.z) || 1, dx = forward.x / l, dz = forward.z / l, free = (x: number, z: number): boolean => inRoom(x, z, -0.3) || legAt(x, z, -0.3) !== null;
    const x = eye.x + dx * 0.75, z = eye.z + dz * 0.75;
    if (Math.min(Math.hypot(eye.x - EMPTY.x, eye.z - EMPTY.z - 0.5), Math.hypot(x - EMPTY.x, z - EMPTY.z - 0.5)) < 1.15) this.stand(EMPTY.x, EMPTY.z + 0.5, Math.PI, 3);
    else if (free(x, z)) this.stand(x, z, Math.atan2(dx, dz), 2);
    else this.stand(eye.x, eye.z, Math.atan2(dx, dz), 2);
    this.sound('scrape', 0.45);
  }

  /** Back by the window, if it is not where it belongs. */
  home(): void { if (this.state !== 3) this.stand(BY_WINDOW.x, BY_WINDOW.z, BY_WINDOW.yaw, 0); }

  reset(): void {
    this.state = this.state === 1 ? 1 : 0;
    this.home();
    this.since = this.scraped = 0;
    this.over = false;
    this.rise(false);
  }

  /** Every other chair, pushed in or pulled out. */
  private rise(up: boolean): void {
    this.stood = up;
    this.tucked.visible = !up;
    this.drawn.visible = up;
    const { solid, s } = this;
    if (up && !solid.drawn) { solid.drawn = this.addDrawn(); if (solid.tucked) s.physics.remove(solid.tucked); solid.tucked = null; }
    if (!up && !solid.tucked) { solid.tucked = this.addTucked(); if (solid.drawn) s.physics.remove(solid.drawn); solid.drawn = null; }
  }

  /** `station` is where the player is sitting. */
  update(dt: number, player: Vector3, station: string | null, sight: HorrorSight & { forward: Vector3 }, rng: Rng): void {
    this.eye.copy(sight.eye);
    this.forward.copy(sight.forward);
    this.put.position.copy(sight.eye).addScaledVector(sight.forward, 1.9);
    const c = this.chair.position;
    if (!this.box && this.state !== 1 && this.state !== 3 && Math.hypot(player.x - c.x, player.z - c.z) > 0.75) this.box = this.s.physics.addBox(c.x, CORRIDOR_Y + 0.43, c.z, 0.2, 0.43, 0.2, this.chair.rotation.y);
    if (this.over) return;
    // Until it rings, whoever looks away or gets up has to begin again.
    if (this.since < TIMES.sit && !(station === OWN_DESK && sight.forward.z < -0.6)) { this.since = 0; return; }
    const before = this.since, now = (this.since += dt), { audio } = this.s, front = { x: (ROOM.x0 + ROOM.x1) / 2, y: CORRIDOR_Y + 2.6, z: ROOM.z0 + 0.2 };
    if (now < TIMES.sit) return;
    if (before < TIMES.sit) audio.play('chime', { bus: 'indoor', group: 'effects', position: front, volume: 0.9, near: 4, echo: 0.6 });
    // One after another, behind them.
    const t = now - TIMES.sit - TIMES.first;
    while (this.scraped < 16 && t > this.scraped * TIMES.each * (0.7 + 0.03 * this.scraped)) {
      const d = DESKS[4 + Math.floor(rng() * (DESKS.length - 4))]!;
      this.sound('scrape', 0.5 + rng() * 0.4, this.eye.clone().set(d.x, 0, d.z));
      this.scraped++;
    }
    if (t > 1.2 && !this.stood && !DESKS.some((d) => d !== EMPTY && sight.facing(this.probe.set(d.x, CORRIDOR_Y + 0.6, d.z + 0.5)))) this.rise(true);
    if (t > TIMES.quiet - TIMES.first && this.stood) { this.over = true; this.onOver(); }
  }
  private readonly probe = new Vector3();

  save(into: Record<string, number>): void {
    const { state, chair: { position: p, rotation: r } } = this;
    into['room:chair'] = state === 1 ? 0 : state;
    if (state === 2) Object.assign(into, { 'room:x': p.x, 'room:z': p.z, 'room:yaw': r.y });
    into['room:over'] = this.over ? 1 : 0;
  }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    const state = from['room:chair'] ?? 0;
    if (state === 3) this.stand(EMPTY.x, EMPTY.z + 0.5, Math.PI, 3);
    else if (state === 2) this.stand(from['room:x'] ?? BY_WINDOW.x, from['room:z'] ?? BY_WINDOW.z, from['room:yaw'] ?? 0, 2);
    if (from['room:over'] === 1) { this.over = true; this.rise(true); }
  }
}
