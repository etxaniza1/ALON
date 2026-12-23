import { Group, Vector3, type MeshStandardMaterial } from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import { CLAY, CREATURES } from '../../config/creatures.ts';
import { angleDelta } from '../../core/math.ts';
import { pick, type Rng } from '../../core/rng.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createCreatureMaterial } from '../../rendering/creatureMaterial.ts';
import type { Entity, Observer, Provocation } from '../Entity.ts';
import { Creature } from '../creature/Creature.ts';

/** Somewhere the player has been, and how. `yaw` is the way they faced. */
/** `seat` is the height of what was sat on; without it they were standing. */
export interface Trace { x: number; y: number; z: number; yaw: number; seat: number | null }
/** From the eyes of somebody sitting down to what they sit on. */
const LAP = 0.76;

interface One { body: Creature; at: Trace; amount: { value: number }; box: Collider | null; fading: boolean; near: number; moved: boolean; head: Vector3; seen: boolean }

/**
 * The first people. Nobody showed them how to be one, so they learn it from whoever is about: they are
 * found where the player has been, some time after, sitting where the player sat or looking at what
 * the player looked at. They do not follow. They stay where they were left to dry.
 */
export class Clay implements Entity {
  readonly id = 'clay' as const;
  /** They are part of the place. Nothing else waits for them to go. */
  readonly still = true;
  readonly group = new Group();
  /** Where the player has rested, oldest first. */
  readonly traces: Trace[] = [];
  private readonly all: One[] = [];
  private readonly physics: PhysicsWorld;
  private readonly rng: Rng;
  private ready = false;
  private rested = 0;
  private wasOn: string | null = null;
  private readonly from = new Vector3();

  constructor(physics: PhysicsWorld, rng: Rng) { this.physics = physics; this.rng = rng; }

  attach(assets: AssetLoader, most: number = CLAY.most): void {
    for (let i = 0; i < most; i++) {
      const amount = { value: 1 }, body = new Creature(assets, 'clay', (m: MeshStandardMaterial) => createCreatureMaterial(m, amount, CREATURES.clay.wash));
      this.group.add(body.root);
      this.all.push({ body, amount, at: { x: 0, y: 0, z: 0, yaw: 0, seat: null }, box: null, fading: false, near: 0, moved: false, head: new Vector3(), seen: false });
    }
    this.ready = true;
  }

  get active(): boolean { return this.count > 0; }
  get count(): number { return this.all.filter((c) => c.body.root.visible).length; }
  get seen(): boolean { return this.all.some((c) => c.seen); }
  get full(): boolean { return !this.ready || this.count >= this.all.length; }

  /** Every frame, with where the player is in the hills, and where their eyes are if they are sitting. */
  follow(dt: number, feet: Vector3, yaw: number, still: boolean, seat: string | null, floor: number, eyes: Vector3): void {
    const moved = this.from.distanceToSquared(feet) > 1.2 ** 2 || seat !== this.wasOn;
    if (moved || !still) { this.rested = 0; this.wasOn = seat; this.from.copy(feet); return; }
    const before = this.rested;
    this.rested += dt;
    if (before >= CLAY.stay || this.rested < CLAY.stay) return;
    // Next to somewhere already remembered there is nothing new to learn.
    if (this.traces.some((t) => Math.hypot(t.x - feet.x, t.z - feet.z) < 6)) return;
    const at = seat ? eyes : feet;
    this.traces.push({ x: at.x, y: floor, z: at.z, yaw: yaw + Math.PI, seat: seat ? eyes.y - LAP : null });
    if (this.traces.length > 12) this.traces.shift();
  }

  /** One more of them, where the player was and is not. False when there is no such place yet. */
  learn(o: Observer): boolean {
    if (this.full) return false;
    const p = new Vector3();
    const free = this.traces.filter((t) => Math.hypot(t.x - o.eye.x, t.z - o.eye.z) > CLAY.nearest && !o.facing(p.set(t.x, t.y + 1.4, t.z)) && !this.all.some((c) => c.body.root.visible && Math.hypot(c.at.x - t.x, c.at.z - t.z) < 3));
    if (!free.length) return false;
    const t = pick(this.rng, free);
    this.traces.splice(this.traces.indexOf(t), 1);
    return this.put(t);
  }

  put(t: Trace): boolean {
    const c = this.all.find((one) => !one.body.root.visible);
    if (!c) return false;
    c.at = { ...t };
    c.amount.value = 1;
    c.fading = c.moved = c.seen = false;
    c.near = 0;
    c.body.place(t.x, t.y - 0.02, t.z, t.yaw);
    c.body.gaze = 0;
    c.body.gazeRate = 0.35;
    c.body.play(t.seat !== null ? 'sit' : 'stand', { fade: 0, from: this.rng() });
    c.body.settle();
    if (t.seat !== null) c.body.sit(t.x, t.seat, t.z);
    c.body.root.visible = true;
    c.head.set(t.x, t.y + (t.seat !== null ? 1.3 : 1.75), t.z);
    c.box = this.physics.addCylinder(t.x, t.y + 0.9, t.z, 0.9, 0.27);
    return true;
  }

  save(changes: Record<string, number>): void {
    let n = 0;
    for (const c of this.all) if (c.body.root.visible) { const { x, y, z, yaw, seat } = c.at; Object.assign(changes, { [`clay:${n}:x`]: x, [`clay:${n}:y`]: y, [`clay:${n}:z`]: z, [`clay:${n}:yaw`]: yaw, [`clay:${n}:seat`]: seat ?? 0 }); n++; }
    changes.clay = n;
  }

  /** Also remembered until the bodies have arrived, if the game was opened faster than that. */
  restore(changes: Readonly<Record<string, number>>): void {
    this.dismiss();
    const read = (): void => { for (let i = 0; i < (changes.clay ?? 0); i++) { const v = (k: string): number => changes[`clay:${i}:${k}`] ?? 0; this.put({ x: v('x'), y: v('y'), z: v('z'), yaw: v('yaw'), seat: v('seat') || null }); } };
    if (this.ready) read(); else this.later = read;
  }
  /** What was asked for before there was anybody to do it. */
  later: (() => void) | null = null;

  update(dt: number, o: Observer): void {
    for (const c of this.all) {
      const { body, head } = c;
      if (!body.root.visible) continue;
      if (c.fading) { c.amount.value -= dt / 1.4; if (c.amount.value <= 0) this.remove(c); continue; }
      const far = head.distanceTo(o.eye);
      // Nobody will notice, and there are many bones.
      if (far > 90) continue;
      const seen = o.sees(head);
      if (seen && far < 40) c.seen = true;
      c.near = far < 5 && seen ? c.near + dt : 0;
      const side = Math.abs(angleDelta(body.root.rotation.y, Math.atan2(o.eye.x - head.x, o.eye.z - head.z)));
      if (!c.moved && c.at.seat === null && c.near > 5) { c.moved = true; body.play('hands', { once: true, fade: 1.6 }); }
      // It turns its face only once somebody has gone past, and only as far as a neck goes.
      if (far < 12 && !seen && side < 2.2) body.lookAt(o.eye.x, o.eye.z, 1.05);
      body.update(dt);
    }
  }

  react(to: Provocation, o: Observer): boolean {
    const c = this.all.filter((one) => one.body.root.visible && !one.fading).sort((a, b) => a.head.distanceToSquared(o.eye) - b.head.distanceToSquared(o.eye))[0];
    if (!c) return false;
    const far = c.head.distanceTo(o.eye);
    if (to === 'music') { if (far > 14) return false; c.body.lookAt(o.eye.x, o.eye.z, 1.05); return true; }
    if (far > (to === 'erase' ? 7 : 14) || !o.sees(c.head)) return false;
    // Somebody lifted something to their face at it. It lifts a hand.
    if (to === 'photograph') { if (c.at.seat !== null) return false; c.moved = true; c.body.play('wave', { once: true, fade: 1.2 }); } else if (to === 'erase') c.fading = true;
    else return false;
    return true;
  }

  private remove(c: One): void {
    c.body.root.visible = false;
    c.fading = false;
    if (c.box) { this.physics.remove(c.box); c.box = null; }
  }

  /** They stand on the land, and the land does not move. */
  shift(): void { /* Nothing to do. */ }
  dismiss(): void { this.later = null; for (const c of this.all) this.remove(c); }
  forget(): void { this.dismiss(); this.traces.length = 0; this.rested = 0; }
}
