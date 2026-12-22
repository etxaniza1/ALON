import type { Collider } from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { angleDelta, damp } from '../../core/math.ts';
import { pick, range, type Rng } from '../../core/rng.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createDollMaterial } from '../../rendering/dollMaterial.ts';
import { spotOf, type BurrowsZone } from '../../world/burrows/BurrowsZone.ts';
import { DENS_Y, NODES, inSight, nearestNode, route, type NodeId } from '../../world/burrows/layout.ts';
import { TV_LAYER } from '../../world/hills/Television.ts';
import type { Entity, Observer, Provocation } from '../Entity.ts';
import { Host, type ActId } from './Host.ts';

type State = 'absent' | 'show' | 'watching' | 'wall' | 'visit' | 'regard' | 'posing' | 'dancing' | 'leave' | 'close';
const PROGRAMME: readonly ActId[] = ['greet', 'dance', 'point', 'listen', 'clap', 'wait', 'dance', 'greet', 'bow'];
/** Places to stand very near a wall, and the wall. */
const WALLS: readonly { node: NodeId; x: number; z: number; yaw: number }[] = [
  { node: 'hub', x: 1.35, z: -13.2, yaw: 0.85 + Math.PI / 2 }, { node: 'kitchenN', x: 11.35, z: -8.4, yaw: -1.45 }, { node: 'parlourN', x: 2.2, z: -4.4, yaw: Math.PI - 0.45 }, { node: 'south', x: 0.35, z: 9.0, yaw: 0.1 }, { node: 'gardenE', x: 5.9, z: -21.2, yaw: 0.9 },
];

/**
 * The host of a programme that nobody remembers, because there was none. He goes on with it.
 *
 * - Alone, he does his acts for seats with nobody in them, sits in front of a set, or faces a wall.
 * - Being watched, he plays to whoever is watching. Sitting down for him is the safest thing to do.
 * - He visits. Unseen he comes nearer on tiptoe; seen, he is a man in a costume standing still.
 * - The better he knows the player, the less he bothers with the tiptoe.
 */
export class Happy implements Entity {
  readonly id = 'happy' as const;
  /** The one that only the televisions can see. */
  televised: Host | null = null;
  seen = false;
  /** Clock time of the last meeting. */
  lastMet = -1e4;
  /** How well he knows the player: meetings in this run, and whatever has stayed from earlier ones. */
  known = 0;
  /** He has come as near as he is going to. */
  onTouch: () => void = () => {};
  private host: Host | null = null;
  private state: State = 'absent';
  private readonly amount = { value: 1 };
  private readonly zone: BurrowsZone;
  private readonly rng: Rng;
  private readonly audio: AudioEngine;
  private readonly physics: PhysicsWorld;
  private body: Collider | null = null;
  private readonly eyes = new Vector3();
  private path: NodeId[] = [];
  private act = 0;
  private time = 0;
  private stateTime = 0;
  private watched = 0;
  private unwatched = 0;
  private patience = 0;
  private lit = 0;
  private erasedUntil = -1;
  private fading = false;
  private clock = 0;

  constructor(zone: BurrowsZone, rng: Rng, audio: AudioEngine, physics: PhysicsWorld) {
    this.zone = zone;
    this.rng = rng;
    this.audio = audio;
    this.physics = physics;
  }

  attach(assets: AssetLoader): void {
    const material = createDollMaterial(this.zone.light, this.amount);
    this.host = new Host(assets, material, this.amount);
    this.host.onStep = () => this.step();
    this.televised = new Host(assets, createDollMaterial(this.zone.light), { value: 1 }, TV_LAYER);
    this.zone.root.add(this.host.root, this.televised.root);
  }

  detach(): void {
    this.dismiss();
    this.host = this.televised = null;
  }

  get active(): boolean { return this.state !== 'absent'; }
  get doing(): string { return this.state; }
  get position(): Vector3 { return this.eyes; }
  get free(): boolean { return this.host !== null && !this.active && this.clock > this.erasedUntil; }

  shift(): void { /* The world under the ground does not repeat. */ }

  dismiss(): void {
    this.state = 'absent';
    this.fading = false;
    this.amount.value = 1;
    if (this.host) { this.host.root.visible = false; this.host.frozen = false; this.host.walk = 0; this.host.act = null; }
    if (this.televised) this.televised.root.visible = false;
    if (this.body) { this.physics.remove(this.body); this.body = null; }
  }

  // -------------------------------------------------------------- arriving

  private arrive(state: State, x: number, z: number, yaw: number, y = 0): void {
    const h = this.host!;
    this.state = state;
    this.stateTime = this.time = this.watched = this.unwatched = this.lit = 0;
    this.seen = false;
    this.fading = false;
    this.amount.value = 1;
    h.root.position.set(x, y, z);
    h.root.rotation.y = yaw;
    h.root.visible = true;
    h.frozen = false;
    h.walk = h.gaze = h.gazeDown = h.seated = 0;
    h.theatre = Math.max(0, 1 - this.known * 0.2);
    h.perform(null);
    h.settle();
    h.update(0);
    this.body = this.physics.addCylinder(x, DENS_Y + y + 0.9, z, 0.9, 0.3);
    this.head();
  }

  private hidden(o: Observer, x: number, z: number, y = 1.5): boolean {
    this.eyes.set(x, DENS_Y + y, z);
    return Math.hypot(o.eye.x - x, o.eye.z - z) > 4 && !o.sees(this.eyes);
  }

  /** On the stage, whether or not there is anyone to see it. */
  perform(o: Observer): boolean {
    const { at, yaw } = spotOf('stage');
    if (!this.free || !this.hidden(o, at.x, at.z)) return false;
    this.arrive('show', at.x, at.z, yaw, 0.26);
    this.act = 0;
    this.patience = range(this.rng, 14, 26);
    return true;
  }

  /** In front of a set, with his back to the room. */
  watch(o: Observer): boolean {
    const { at, yaw } = spotOf('seat_sets');
    if (!this.free || !this.hidden(o, at.x, at.z, 1)) return false;
    this.arrive('watching', at.x + Math.sin(yaw) * 0.02, at.z + Math.cos(yaw) * 0.02, yaw);
    this.host!.seated = 1;
    this.host!.settle();
    return true;
  }

  face(o: Observer): boolean {
    if (!this.free) return false;
    const w = pick(this.rng, WALLS), d = Math.hypot(o.eye.x - w.x, o.eye.z - w.z);
    if (d > 24 || !this.hidden(o, w.x, w.z)) return false;
    this.arrive('wall', w.x, w.z, w.yaw);
    return true;
  }

  /** Setting out towards the player from somewhere out of sight. */
  visit(o: Observer): boolean {
    if (!this.free) return false;
    const mine = nearestNode(o.eye.x, o.eye.z), options = (Object.keys(NODES) as NodeId[]).filter((n) => { const d = Math.hypot(NODES[n][0] - o.eye.x, NODES[n][1] - o.eye.z); return d > 9 && d < 22 && this.hidden(o, NODES[n][0], NODES[n][1]) && route(n, mine).length > 2; });
    if (!options.length) return false;
    const [x, z] = NODES[pick(this.rng, options)];
    this.arrive('visit', x, z, Math.atan2(o.eye.x - x, o.eye.z - z));
    this.patience = range(this.rng, 2.4, 4.5);
    return true;
  }

  // -------------------------------------------------------------- being there

  private head(): void { const p = this.host!.root.position; this.eyes.set(p.x, DENS_Y + p.y + (this.host!.seated ? 1.45 : 1.7), p.z); }

  private step(): void {
    const p = this.host!.root.position;
    this.audio.play('step_squeak', { bus: 'indoor', position: { x: p.x, y: DENS_Y + 0.1, z: p.z }, volume: 0.35 + 0.25 * (1 - this.host!.theatre), near: 1.6, rate: range(this.rng, 0.92, 1.06), echo: 0.6 });
  }

  private go(state: State): void { this.state = state; this.stateTime = 0; }

  private leave(o: Observer): void {
    const h = this.host!, here = nearestNode(h.root.position.x, h.root.position.z);
    const away = (Object.keys(NODES) as NodeId[]).filter((n) => !inSight(o.eye.x, o.eye.z, NODES[n][0], NODES[n][1]) && Math.hypot(NODES[n][0] - o.eye.x, NODES[n][1] - o.eye.z) > 7);
    const near = away.sort((a, b) => route(here, a).length - route(here, b).length).slice(0, 3);
    this.path = near.length ? route(here, pick(this.rng, near)) : [here];
    h.frozen = false;
    h.seated = 0;
    h.gaze = h.gazeDown = 0;
    h.root.position.y = 0;
    h.perform(null);
    this.go('leave');
  }

  /** Walk the path a little further. True on arrival. */
  private walk(dt: number, speed: number): boolean {
    const h = this.host!, p = h.root.position, next = this.path[0];
    if (!next) { h.walk = damp(h.walk, 0, 8, dt); return true; }
    const [x, z] = NODES[next], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.25) { this.path.shift(); return this.path.length === 0; }
    h.walk = damp(h.walk, speed, 4, dt);
    this.turn(Math.atan2(dx, dz), 5, dt);
    const k = Math.min(d, h.walk * dt) / d;
    p.x += dx * k;
    p.z += dz * k;
    return false;
  }

  private turn(yaw: number, rate: number, dt: number): void { const r = this.host!.root.rotation; r.y += angleDelta(r.y, yaw) * (1 - Math.exp(-rate * dt)); }

  update(dt: number, o: Observer): void {
    const h = this.host;
    if (!h) return;
    const p = h.root.position, dx = o.eye.x - p.x, dz = o.eye.z - p.z, far = Math.hypot(dx, dz);
    this.time += dt;
    this.stateTime += dt;
    if (this.fading) {
      this.amount.value -= dt / 1.4;
      if (this.amount.value <= 0) this.dismiss();
      return;
    }
    this.head();
    const watching = o.sees(this.eyes);
    if (watching) { this.watched += dt; this.unwatched = 0; if (this.watched > 0.25 && !this.seen) { this.seen = true; this.known++; this.lastMet = this.clock; } }
    else this.unwatched += dt;
    this.lit = Math.max(0, this.lit - dt);

    switch (this.state) {
      case 'show': this.updateShow(o, far, watching); break;
      case 'watching': this.updateWatching(o, far, watching); break;
      case 'wall': this.updateWall(o, far, watching); break;
      case 'visit': this.updateVisit(dt, o, far, watching); break;
      case 'regard':
        h.look(o.eye.x, o.eye.z, 2.4);
        if (this.stateTime > 1.1) h.frozen = false;
        if (this.stateTime > this.patience) this.decide(o, far);
        break;
      case 'posing':
        h.look(o.eye.x, o.eye.z);
        this.turn(Math.atan2(dx, dz), 4, dt);
        if (this.stateTime > 6.5) this.leave(o);
        break;
      case 'dancing':
        h.look(o.eye.x, o.eye.z, 0.9);
        if (h.done) h.perform('dance');
        if (this.lit <= 0) { h.perform('bow'); this.go('regard'); this.patience = 4.2; }
        break;
      case 'close':
        h.look(o.eye.x, o.eye.z);
        h.gazeDown = damp(h.gazeDown, 0.14, 2, dt);
        if (this.stateTime > this.patience) { this.leave(o); this.onTouch(); }
        break;
      case 'leave': {
        const there = this.walk(dt, 1.3);
        if ((this.unwatched > 1.2 && this.stateTime > 1.5) || (there && !watching) || this.stateTime > 40) { this.lastMet = this.seen ? this.clock : this.lastMet; this.dismiss(); return; }
        break;
      }
      default:
    }
    if (this.state === 'absent') return;
    h.update(this.state === 'dancing' ? dt * 0.62 : dt);
    if (this.body) this.physics.move(this.body, p.x, DENS_Y + p.y + 0.9, p.z);
  }

  private regard(patience: number): void { this.host!.frozen = true; this.patience = patience; this.go('regard'); }

  private updateShow(o: Observer, far: number, watching: boolean): void {
    const h = this.host!;
    if (h.done) {
      const act = PROGRAMME[this.act++];
      if (!act) { this.applaud(); this.leave(o); return; }
      h.perform(act);
    }
    // Somebody sitting down is an audience, and is played to. Somebody wandering about is an interruption.
    const seated = this.zone.seated?.startsWith('audience') ?? false;
    if (seated) { h.look(o.eye.x, o.eye.z, 0.8); return; }
    h.gaze = 0;
    if (watching && (far < 4 || this.watched > this.patience)) this.regard(range(this.rng, 3, 5));
    if (this.time > 95 && !watching) this.dismiss();
  }

  private applaud(): void {
    const { at } = spotOf('audience_1_0');
    this.audio.play('applause', { bus: 'indoor', position: at, near: 4, volume: 0.6, echo: 0.8 });
  }

  private updateWatching(o: Observer, far: number, watching: boolean): void {
    const h = this.host!;
    if (watching && far < 3.1 && this.stateTime > 1) {
      // A neck does not do this. Then the sets go off, one and all.
      h.look(o.eye.x, o.eye.z, 2.75);
      this.stateTime = 1.01;
      if (this.watched > 2.6) for (const t of this.zone.screens.slice(1)) t.set(false, false);
      if (this.watched > 9) this.leave(o);
    }
    if ((this.seen && this.unwatched > 2.2) || this.time > 160) this.dismiss();
  }

  private updateWall(o: Observer, far: number, watching: boolean): void {
    const h = this.host!;
    if (watching && far < 3.4 && h.done && this.watched > 2 && this.watched < 7) h.perform('clap');
    if (far < 1.7 && watching) { h.perform(null); h.look(o.eye.x, o.eye.z, 2.9); if (this.watched > 8) this.leave(o); }
    else if (h.done) h.gaze = 0;
    if ((this.seen && this.unwatched > 3) || (!this.seen && this.time > 120)) this.dismiss();
  }

  private updateVisit(dt: number, o: Observer, far: number, watching: boolean): void {
    const h = this.host!;
    if (watching && far < 14) {
      // Caught with one foot in the air.
      if (!h.frozen) { h.frozen = true; this.go('visit'); this.watched = 0; }
      h.look(o.eye.x, o.eye.z);
      if (this.stateTime > this.patience) {
        h.walk = 0;
        h.frozen = false;
        this.patience = range(this.rng, 3.5, 6);
        h.perform(pick(this.rng, ['greet', 'bow', 'listen', 'wait'] as const));
        this.go('regard');
      }
      return;
    }
    h.frozen = false;
    if (far < 2.1 && inSight(h.root.position.x, h.root.position.z, o.eye.x, o.eye.z)) {
      // Behind the player. He can wait there for a long time.
      h.walk = damp(h.walk, 0, 8, dt);
      h.look(o.eye.x, o.eye.z);
      if (this.stateTime > 25) this.leave(o);
      return;
    }
    if (this.lit > 0) { h.walk = damp(h.walk, 0, 8, dt); return; }
    if (!this.path.length || this.time % 1 < dt) {
      const from = nearestNode(h.root.position.x, h.root.position.z), to = nearestNode(o.eye.x, o.eye.z);
      this.path = route(from, to);
      // Do not go back to a point already passed.
      if (this.path.length > 1) { const [ax, az] = NODES[this.path[0]!], [bx, bz] = NODES[this.path[1]!]; if (Math.hypot(h.root.position.x - bx, h.root.position.z - bz) < Math.hypot(ax - bx, az - bz)) this.path.shift(); }
    }
    this.stateTime = this.walk(dt, 0.75 + 0.35 * (1 - h.theatre)) ? this.stateTime : 0;
    if (this.time > 100) this.leave(o);
  }

  /** The act is over and the player is still there. */
  private decide(o: Observer, far: number): void {
    const h = this.host!, bold = this.known >= 2 && far < 3.2 && h.root.position.y < 0.1;
    if (bold && this.rng() < 0.55) { this.patience = 1.5; h.perform(null); this.go('close'); return; }
    this.leave(o);
  }

  // -------------------------------------------------------------- what can be done to him

  react(to: Provocation, o: Observer): boolean {
    const h = this.host;
    if (!h || !this.active || this.fading) return false;
    const far = this.eyes.distanceTo(o.eye), inView = o.sees(this.eyes);
    if (to === 'music') {
      if (far > 16 || this.state === 'watching' || this.state === 'leave') return false;
      if (this.state !== 'dancing') { h.frozen = false; h.walk = 0; h.perform('dance'); this.go('dancing'); }
      this.lit = 0.6;
      return true;
    }
    if (!inView || far > (to === 'erase' ? 7 : 14)) return false;
    if (to === 'photograph') {
      // Nobody has asked for his picture in a long time.
      h.frozen = false; h.walk = 0; h.seated = 0; h.perform('greet');
      this.go('posing');
    } else if (to === 'light') {
      this.lit = 0.5;
      if (this.state === 'visit' || this.state === 'regard') { h.look(o.eye.x, o.eye.z); h.gaze = h.gaze > 0 ? h.gaze - 1.5 : h.gaze + 1.5; }
    } else {
      this.fading = true;
      this.erasedUntil = this.clock + range(this.rng, 90, 170);
    }
    return true;
  }

  /** The clock of the run, kept even when he is not there. */
  tick(now: number): void { this.clock = now; }
}
