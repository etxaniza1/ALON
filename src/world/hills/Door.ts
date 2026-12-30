import type { RigidBody } from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3, type Object3D } from 'three';
import type { AudioEngine, Bus } from '../../audio/AudioEngine.ts';
import type { StringId } from '../../config/strings.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { clamp } from '../../core/math.ts';
import type { Interactable } from '../../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';

export interface DoorOptions {
  id: string;
  /** Direction from hinge to handle when shut, and the angle that opens it when nobody is pushing. */
  along: { x: number; z: number };
  swing: number;
  width: number;
  height: number;
  bus: Bus;
  /** Half the thickness of the leaf, for one that opens inside a frame. */
  leaf?: number;
  /** How far it goes when it opens against the sense of `swing`, and with it, where that is not the same both ways; and how far from the middle of the wall its face is: it comes out that far on its hinges, and can lie back against it. */
  to?: readonly [number, number];
  out?: number;
  /** How generously it can be aimed at. */
  size?: number;
}

/** What keeps a door shut: what can be done about it, and whether that opened it. */
export interface Lock { label(): StringId | null; use(): boolean }

/** Half thickness of the collider: thicker than it looks, so that nobody runs through it. */
const THICK = 0.1;
const UP = new Vector3(0, 1, 0);

/**
 * A leaf on a hinge that opens both ways: always away from whoever opens it. It never pushes the
 * player: it waits for them to get out of the way.
 */
export class Door implements Interactable {
  readonly position = new Vector3();
  readonly size: number;
  /** 0 shut, 1 fully open. */
  amount = 0;
  lock: Lock | null = null;
  private target = 0;
  /** The angle that opens it this time. */
  private swing: number;
  private readonly player = new Vector3();
  /** Seconds left of somebody trying the handle. */
  private rattling = 0;
  private readonly body: RigidBody;
  private readonly q = new Quaternion();
  private readonly base = new Vector3();
  private readonly rest: Vector3;
  private readonly node: Object3D;
  private readonly physics: PhysicsWorld;
  private readonly audio: AudioEngine;
  private readonly events: EventBus;
  private readonly o: DoorOptions;

  constructor(node: Object3D, physics: PhysicsWorld, audio: AudioEngine, events: EventBus, o: DoorOptions) {
    this.node = node;
    this.rest = node.position.clone();
    this.physics = physics;
    this.audio = audio;
    this.events = events;
    this.o = o;
    this.swing = o.swing;
    this.size = o.size ?? 0.55;
    node.getWorldPosition(this.base);
    const { along, width, height } = o;
    this.body = physics.addHingedBox(this.base, [(along.x * width) / 2, height / 2, (along.z * width) / 2],
      [Math.max(THICK, (Math.abs(along.x) * width) / 2), height / 2, Math.max(THICK, (Math.abs(along.z) * width) / 2)]);
    this.place();
  }

  get isOpen(): boolean { return this.target > 0.5; }

  /** What to give `set` to have it as it is now: below 0 when it is open the other way. */
  get state(): number { return this.isOpen ? Math.sign(this.swing * this.o.swing) : 0; }

  label(): StringId | null { return this.lock ? this.lock.label() : this.isOpen ? 'close' : 'open'; }

  use(): void {
    if (!this.lock || this.lock.use()) this.move(!this.isOpen, true);
    else this.rattling = 0.45;
  }

  move(open: boolean, byPlayer: boolean, audible = true): void {
    if (open === this.isOpen) return;
    this.target = open ? 1 : 0;
    // Which way is only decided with the leaf in its frame.
    if (open && this.amount < 0.02) this.swing = byPlayer ? this.away(this.player) : this.angle(1);
    if (audible) this.audio.play(open ? 'door_open' : 'door_close', { bus: this.o.bus, position: this.position, near: 2.2, volume: byPlayer ? 0.7 : 0.9, echo: 0.5 });
    this.events.emit('door:moved', { id: this.o.id, open, byPlayer });
  }

  /** The angle that opens it towards the side where `p` is not. */
  private away(p: Vector3): number {
    const { along, swing } = this.o, side = (p.x - this.base.x) * along.z - (p.z - this.base.z) * along.x;
    return this.angle(side > 0 === swing > 0 ? -1 : 1);
  }

  /** How far it goes with the sense of `swing`, or against it. */
  private angle(sense: 1 | -1): number { const { swing, to } = this.o; return sense * Math.sign(swing) * (to ? to[sense > 0 ? 1 : 0] : Math.abs(swing)); }

  /** Put it somewhere at once, unseen. Below 0, open the other way from usual. */
  set(amount: number): void {
    this.swing = this.angle(amount < 0 ? -1 : 1);
    this.amount = clamp(Math.abs(amount), 0, 1);
    this.target = this.amount;
    this.place();
  }

  private tip(amount: number): [number, number] {
    const a = amount * this.swing, { along, width } = this.o;
    return [this.base.x + (along.x * Math.cos(a) + along.z * Math.sin(a)) * width, this.base.z + (along.z * Math.cos(a) - along.x * Math.sin(a)) * width];
  }

  private blocks(amount: number, p: Vector3): boolean {
    if (p.y > this.base.y + this.o.height || p.y < this.base.y - 1.8) return false;
    const [tx, tz] = this.tip(amount), dx = tx - this.base.x, dz = tz - this.base.z;
    const t = clamp(((p.x - this.base.x) * dx + (p.z - this.base.z) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(p.x - this.base.x - dx * t, p.z - this.base.z - dz * t) < 0.4;
  }

  update(dt: number, player: Vector3): void {
    this.player.copy(player);
    if (this.rattling > 0) {
      this.rattling = Math.max(0, this.rattling - dt);
      this.node.rotation.y = Math.sin(this.rattling * 60) * 0.012 * Math.min(1, this.rattling * 8);
    }
    if (this.amount !== this.target) {
      const gap = this.target - this.amount;
      const speed = 0.35 + 1.0 * Math.min(1, Math.abs(gap) * 3);
      const next = Math.abs(gap) < speed * dt ? this.target : this.amount + Math.sign(gap) * speed * dt;
      if (!this.blocks(next, player) || this.blocks(this.amount, player)) {
        this.amount = next;
        this.place();
      }
    }
  }

  dispose(): void { this.physics.removeBody(this.body); }

  private place(): void {
    this.q.setFromAxisAngle(UP, this.amount * this.swing);
    this.node.quaternion.copy(this.q);
    if (this.o.leaf) {
      // It turns about the corner of the leaf that is on the side it opens to, as on a real hinge, and stays out of its frame.
      const { along, leaf, out = 0 } = this.o, { swing } = this, k = Math.sign(swing) * leaf, a = this.amount * swing, px = along.z * k, pz = -along.x * k, far = (out / leaf) * Math.sin(Math.min(1, Math.abs(a) / 1.4) * Math.PI / 2);
      this.node.position.set(this.rest.x + px * (1 + far) - (px * Math.cos(a) + pz * Math.sin(a)), this.rest.y, this.rest.z + pz * (1 + far) - (pz * Math.cos(a) - px * Math.sin(a)));
    }
    this.physics.rotate(this.body, this.q);
    // Wide open it is out of the way. Nobody is ever caught between it and a wall.
    this.physics.solid(this.body, this.amount < 1);
    // Aim for the handle side of the leaf, wherever it is now.
    const [x, z] = this.tip(this.amount);
    this.position.set(this.base.x + (x - this.base.x) * 0.62, this.base.y + Math.min(1.05, this.o.height * 0.55), this.base.z + (z - this.base.z) * 0.62);
  }
}
