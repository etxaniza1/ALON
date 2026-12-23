import type { Collider } from '@dimforge/rapier3d-compat';
import { Vector3, type MeshStandardMaterial } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { CREATURES } from '../../config/creatures.ts';
import { angleDelta, damp } from '../../core/math.ts';
import { pick, range, type Rng } from '../../core/rng.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createDenCreatureMaterial } from '../../rendering/creatureMaterial.ts';
import type { BurrowsZone } from '../../world/burrows/BurrowsZone.ts';
import { DENS_Y, NODES, inSight, nearestNode, route, type NodeId } from '../../world/burrows/layout.ts';
import type { Entity, Observer, Provocation } from '../Entity.ts';
import { Creature } from '../creature/Creature.ts';

type State = 'absent' | 'mending' | 'visit' | 'listening' | 'close' | 'leave';
/** From its feet to the wall it works on. */
const ARM = 0.92;

/**
 * It was made to put things right, and was never told when to stop. It works where nobody is, and
 * is heard far more than seen.
 *
 * - Looked at, it stops where it is, in the middle of a step, and waits to be left alone.
 * - It comes to see what has been touched. The nearest it gets is behind whoever touched it.
 * - The better it knows the player, the surer it is that they are one more thing that is not right.
 */
export class Mender implements Entity {
  readonly id = 'mender' as const;
  seen = false;
  /** Clock time of the last meeting. */
  lastMet = -1e4;
  /** Meetings in this run, and whatever has stayed from earlier ones. */
  known = 0;
  /** It has come as near as it is going to. */
  onTouch: () => void = () => {};
  private body: Creature | null = null;
  private state: State = 'absent';
  private readonly amount = { value: 1 };
  private readonly zone: BurrowsZone;
  private readonly rng: Rng;
  private readonly audio: AudioEngine;
  private readonly physics: PhysicsWorld;
  private box: Collider | null = null;
  private readonly head = new Vector3();
  private path: NodeId[] = [];
  private speed = 0;
  private stride = 0;
  private time = 0;
  private stateTime = 0;
  private watched = 0;
  private unwatched = 0;
  private patience = 0;
  private nextKnock = 0;
  private lit = 0;
  private fading = false;
  private erasedUntil = -1;
  private clock = 0;

  constructor(zone: BurrowsZone, rng: Rng, audio: AudioEngine, physics: PhysicsWorld) {
    this.zone = zone;
    this.rng = rng;
    this.audio = audio;
    this.physics = physics;
  }

  attach(assets: AssetLoader): void {
    this.body = new Creature(assets, 'mender', (m: MeshStandardMaterial) => createDenCreatureMaterial(m, this.zone.light, this.amount));
    this.zone.root.add(this.body.root);
  }

  detach(): void { this.dismiss(); this.body = null; }

  get active(): boolean { return this.state !== 'absent'; }
  get doing(): string { return this.state; }
  get position(): Vector3 { return this.head; }
  get free(): boolean { return this.body !== null && !this.active && this.clock > this.erasedUntil; }

  shift(): void { /* The world under the ground does not repeat. */ }

  dismiss(): void {
    this.state = 'absent';
    this.fading = false;
    this.amount.value = 1;
    if (this.body) this.body.root.visible = false;
    if (this.box) { this.physics.remove(this.box); this.box = null; }
  }

  // -------------------------------------------------------------- arriving

  private arrive(state: State, x: number, z: number, yaw: number): void {
    const b = this.body!;
    this.state = state;
    this.stateTime = this.time = this.watched = this.unwatched = this.lit = this.speed = 0;
    this.seen = this.fading = false;
    this.amount.value = 1;
    this.path = [];
    this.nextKnock = 1;
    b.place(x, 0, z, yaw);
    b.gaze = 0;
    b.play(state === 'mending' ? 'work' : 'walk', { fade: 0, from: this.rng() });
    b.settle();
    b.root.visible = true;
    this.box = this.physics.addCylinder(x, DENS_Y + 0.95, z, 0.95, 0.3);
    this.find();
  }

  private find(): void {
    const { position: p, rotation: r } = this.body!.root;
    this.head.set(p.x + Math.sin(r.y) * 0.2, DENS_Y + CREATURES.mender.height * 0.82, p.z + Math.cos(r.y) * 0.2);
  }

  private hidden(o: Observer, x: number, z: number): boolean {
    this.head.set(x, DENS_Y + 1.1, z);
    return Math.hypot(o.eye.x - x, o.eye.z - z) > 5 && !o.sees(this.head);
  }

  /** At work somewhere, near enough to be heard. */
  mend(o: Observer): boolean {
    if (!this.free) return false;
    const near = (Object.keys(NODES) as NodeId[]).filter((n) => { const [x, z] = NODES[n], d = Math.hypot(o.eye.x - x, o.eye.z - z); return d > 6 && d < 24; });
    for (let i = 0; i < 40 && near.length; i++) {
      const [x, z] = NODES[pick(this.rng, near)], yaw = range(this.rng, -Math.PI, Math.PI), dx = Math.sin(yaw), dz = Math.cos(yaw);
      const wall = (y: number, turn = 0): number => this.physics.ahead(x, DENS_Y + y, z, Math.sin(yaw + turn), Math.cos(yaw + turn), 7) ?? 9;
      // A bare stretch of wall: as far off at the knees as at the head, and to either side. Not a way through.
      const all = [wall(0.35), wall(1.1), wall(1.8), wall(1.1, -0.38), wall(1.1, 0.38)], close = Math.min(...all);
      if (close < 0.85 || close > 6.5 || Math.max(...all) - close > 0.6) continue;
      // Its hands are about as high as a chest; its feet need less room than that.
      const step = Math.min(all[1]!, all[2]! + 0.25, all[0]! + 0.4) - ARM, at = [x + dx * step, z + dz * step] as const;
      if (!this.hidden(o, ...at)) continue;
      this.arrive('mending', ...at, yaw);
      return true;
    }
    return false;
  }

  /** On its way to the player from somewhere out of sight. */
  visit(o: Observer): boolean {
    if (!this.free) return false;
    const mine = nearestNode(o.eye.x, o.eye.z);
    const options = (Object.keys(NODES) as NodeId[]).filter((n) => { const d = Math.hypot(NODES[n][0] - o.eye.x, NODES[n][1] - o.eye.z); return d > 9 && d < 22 && this.hidden(o, NODES[n][0], NODES[n][1]) && route(n, mine).length > 2; });
    if (!options.length) return false;
    const [x, z] = NODES[pick(this.rng, options)];
    this.arrive('visit', x, z, Math.atan2(o.eye.x - x, o.eye.z - z));
    this.patience = range(this.rng, 5, 8);
    return true;
  }

  // -------------------------------------------------------------- being there

  private sound(id: 'knock' | 'cloth' | 'step_carpet' | 'rub', volume: number, rate: number): void {
    this.audio.play(id, { bus: 'indoor', position: { x: this.head.x, y: DENS_Y + 0.3, z: this.head.z }, volume, near: 1.8, rate, echo: 0.7 });
  }

  private go(state: State): void { this.state = state; this.stateTime = 0; }

  private leave(o: Observer): void {
    const { position: p } = this.body!.root, here = nearestNode(p.x, p.z);
    const away = (Object.keys(NODES) as NodeId[]).filter((n) => !inSight(o.eye.x, o.eye.z, NODES[n][0], NODES[n][1]) && Math.hypot(NODES[n][0] - o.eye.x, NODES[n][1] - o.eye.z) > 7);
    const near = away.sort((a, b) => route(here, a).length - route(here, b).length).slice(0, 3);
    this.body!.play('walk', { fade: 0.6 });
    this.path = near.length ? route(here, pick(this.rng, near)) : [here];
    this.go('leave');
  }

  /** Walk the path a little further. True on arrival. */
  private walk(dt: number, speed: number): boolean {
    const { position: p, rotation: r } = this.body!.root, next = this.path[0];
    if (!next) { this.speed = damp(this.speed, 0, 8, dt); return true; }
    const [x, z] = NODES[next], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.25) { this.path.shift(); return this.path.length === 0; }
    this.speed = damp(this.speed, speed, 4, dt);
    r.y += angleDelta(r.y, Math.atan2(dx, dz)) * (1 - Math.exp(-4 * dt));
    const k = Math.min(d, this.speed * dt) / d;
    p.x += dx * k;
    p.z += dz * k;
    // Bare feet, set down softly.
    this.stride += this.speed * dt;
    if (this.stride > 0.62) { this.stride = 0; this.sound('step_carpet', 0.32, range(this.rng, 1.1, 1.25)); }
    return false;
  }

  update(dt: number, o: Observer): void {
    const b = this.body;
    if (!b || this.state === 'absent') return;
    if (this.fading) {
      this.amount.value -= dt / 1.4;
      if (this.amount.value <= 0) this.dismiss();
      return;
    }
    const p = b.root.position, far = Math.hypot(o.eye.x - p.x, o.eye.z - p.z);
    this.time += dt;
    this.stateTime += dt;
    this.find();
    const watching = o.sees(this.head);
    if (watching) { this.watched += dt; this.unwatched = 0; if (this.watched > 0.25 && !this.seen) { this.seen = true; this.known++; this.lastMet = this.clock; } }
    else { this.unwatched += dt; this.watched = 0; }
    this.lit = Math.max(0, this.lit - dt);

    switch (this.state) {
      case 'mending': this.updateMending(dt, o, far, watching); break;
      case 'visit': this.updateVisit(dt, o, far, watching); break;
      case 'listening':
        this.speed = 0;
        b.lookAt(o.eye.x, o.eye.z, 1.2);
        if (this.lit <= 0 && this.stateTime > 3) this.leave(o);
        break;
      case 'close':
        this.speed = 0;
        b.lookAt(o.eye.x, o.eye.z, 1.2);
        if (this.stateTime > this.patience) { this.leave(o); this.onTouch(); }
        break;
      default: {
        b.gaze = 0;
        const there = this.walk(dt, 1.25);
        if ((this.unwatched > 1.2 && this.stateTime > 1.5) || (there && !watching) || this.stateTime > 40) { if (this.seen) this.lastMet = this.clock; this.dismiss(); return; }
      }
    }
    if (!this.active) return;
    // Its feet go as fast as the floor does. At work it moves only while nobody looks.
    b.pace = this.state === 'mending' ? (watching ? 0 : 1) : this.state === 'close' ? 1 : this.speed / CREATURES.mender.pace;
    b.update(dt);
    if (this.box) this.physics.move(this.box, p.x, DENS_Y + 0.95, p.z);
  }

  private updateMending(dt: number, o: Observer, far: number, watching: boolean): void {
    const b = this.body!;
    this.speed = 0;
    if (watching) {
      // It has stopped. It would rather go on when there is nobody.
      if (this.watched > 2.5) b.lookAt(o.eye.x, o.eye.z, 1.2);
      if (this.watched > 9 || far < 2.4) this.leave(o);
      return;
    }
    b.gaze = 0;
    if ((this.nextKnock -= dt) < 0) {
      const small = this.rng() < 0.7;
      this.sound(small ? 'knock' : 'rub', small ? 0.3 : 0.45, small ? range(this.rng, 1.5, 1.9) : range(this.rng, 0.7, 0.9));
      this.nextKnock = this.rng() < 0.6 ? range(this.rng, 0.35, 0.7) : range(this.rng, 2.5, 6);
    }
    if ((this.seen && this.unwatched > 6) || this.time > 100) this.dismiss();
  }

  private updateVisit(dt: number, o: Observer, far: number, watching: boolean): void {
    const b = this.body!, p = b.root.position;
    if (watching && far < 14) {
      // Caught with one foot in the air.
      this.speed = 0;
      if (this.watched > 1.6) b.lookAt(o.eye.x, o.eye.z, 1.2);
      if (this.watched > this.patience) {
        if (this.known >= 3 && far < 3.2 && this.rng() < 0.5) { this.patience = 3.2; this.go('close'); b.play('reach', { once: true, fade: 0.7 }); } else this.leave(o);
      }
      return;
    }
    if (far < 2.3 && inSight(p.x, p.z, o.eye.x, o.eye.z)) {
      // Behind the player. It can wait there for a long time.
      this.speed = damp(this.speed, 0, 8, dt);
      b.lookAt(o.eye.x, o.eye.z, 1.2);
      if (this.stateTime > 25) this.leave(o);
      return;
    }
    if (this.lit > 0) { this.speed = 0; return; }
    if (!this.path.length || this.time % 1 < dt) {
      this.path = route(nearestNode(p.x, p.z), nearestNode(o.eye.x, o.eye.z));
      // Do not go back to a point already passed.
      if (this.path.length > 1) { const [ax, az] = NODES[this.path[0]!], [bx, bz] = NODES[this.path[1]!]; if (Math.hypot(p.x - bx, p.z - bz) < Math.hypot(ax - bx, az - bz)) this.path.shift(); }
    }
    b.gaze = 0;
    if (!this.walk(dt, 0.95)) this.stateTime = 0;
    if (this.time > 100) this.leave(o);
  }

  // -------------------------------------------------------------- what can be done to it

  react(to: Provocation, o: Observer): boolean {
    if (!this.body || !this.active || this.fading) return false;
    const far = this.head.distanceTo(o.eye);
    if (to === 'music') {
      if (far > 16 || this.state === 'leave') return false;
      if (this.state !== 'listening') this.go('listening');
      this.lit = 0.6;
      return true;
    }
    if (!o.sees(this.head) || far > (to === 'erase' ? 7 : 14)) return false;
    if (to === 'photograph') this.leave(o);
    else if (to === 'light') this.lit = 0.5;
    else {
      this.fading = true;
      this.erasedUntil = this.clock + range(this.rng, 90, 170);
    }
    return true;
  }

  /** The clock of the run, kept even when it is not there. */
  tick(now: number): void { this.clock = now; }
}
