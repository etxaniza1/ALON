import type { MeshStandardMaterial } from 'three';
import { Vector3 } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import { CREATURES } from '../../config/creatures.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { angleDelta, damp } from '../../core/math.ts';
import { range, type Rng } from '../../core/rng.ts';
import { createCreatureMaterial } from '../../rendering/creatureMaterial.ts';
import type { Entity, Observer, Provocation } from '../Entity.ts';
import { Creature } from '../creature/Creature.ts';
import { findVantage, type Ground, type Spot } from './vantage.ts';

export interface Habits {
  /** How far off it may be found, and how near anyone gets before it goes. */
  min: number; max: number; shy: number;
  /** Seconds it stays when nobody bothers it. */
  stay: readonly [number, number];
  /** Metres per second at its ease, and when followed. */
  stroll: number; hurry: number;
  /** Seconds between one thing and the next, and what it does then: walk a little, or a clip. */
  rest: readonly [number, number];
  does: readonly string[];
  /** The clip for doing nothing, or null to stand in the middle of a step. */
  idle: string | null;
  /** How far round the head goes to look at somebody. */
  look: number;
}

type State = 'absent' | 'about' | 'leaving';

/**
 * Something that lives in the hills and is seen from far away.
 *
 * - It arrives and disappears only where it is not being looked at.
 * - It has its own things to do. Being watched does not change them much.
 * - Walked towards, it goes over the hill, unhurried. It can never be reached.
 */
export class Wanderer implements Entity {
  readonly id: 'animal' | 'namer';
  seen = false;
  /** It has just begun something: `clip`, or a walk. */
  onAct: (what: string) => void = () => {};
  private body: Creature | null = null;
  private state: State = 'absent';
  private readonly habits: Habits;
  private readonly ground: Ground;
  private readonly events: EventBus;
  private readonly rng: Rng;
  private readonly nowhere = new Vector3();
  private readonly head = new Vector3();
  private readonly heading = new Vector3();
  private readonly amount = { value: 1 };
  private fading = false;
  private stare = 0;
  private away = 0;
  private life = 0;
  private next = 0;
  private strolling = 0;
  private speed = 0;
  private going = 0;
  private sinceRoute = 0;
  private breath = 0;

  constructor(id: 'animal' | 'namer', habits: Habits, ground: Ground, events: EventBus, rng: Rng) {
    this.id = id;
    this.habits = habits;
    this.ground = ground;
    this.events = events;
    this.rng = rng;
  }

  /** The body arrives later than the rest of the game. Until then nobody is met. */
  attach(assets: AssetLoader): Creature {
    this.body = new Creature(assets, this.id, (m: MeshStandardMaterial) => createCreatureMaterial(m, this.amount));
    return this.body;
  }

  get creature(): Creature | null { return this.body; }
  get active(): boolean { return this.state !== 'absent'; }
  get position(): Vector3 { return this.body?.root.position ?? this.nowhere; }
  private get height(): number { return CREATURES[this.id].height; }

  /** Try to turn up somewhere the player is not looking. False when the land offers no place. */
  appear(o: Observer, min = this.habits.min, max = this.habits.max): boolean {
    const b = this.body, spot = b && this.find(o, min, max);
    if (!b || !spot) return false;
    this.state = 'about';
    this.seen = this.fading = false;
    this.amount.value = 1;
    this.stare = this.away = this.speed = this.strolling = 0;
    this.life = range(this.rng, ...this.habits.stay);
    this.next = range(this.rng, 3, this.habits.rest[1]);
    // Seldom towards whoever is there: it was here for some other reason.
    b.place(spot.x, spot.y - 0.03, spot.z, Math.atan2(spot.x - o.eye.x, spot.z - o.eye.z) + range(this.rng, -1.9, 1.9));
    b.gaze = 0;
    this.stand(0);
    b.settle();
    b.root.visible = true;
    return true;
  }

  private find(o: Observer, min: number, max: number): Spot | null {
    const p = new Vector3();
    return findVantage(this.ground, this.rng, {
      eye: o.eye, min, max, height: this.height,
      // Never on camera, and never by the house: that ground belongs to the player for now.
      reject: (x, y, z) => Math.hypot(x, z) < 42 || o.facing(p.set(x, y + 2, z)),
    });
  }

  private stand(fade = 1.2): void {
    const { idle } = this.habits;
    if (idle) this.body!.play(idle, { fade, from: fade ? 0 : this.rng() });
    else this.body!.play('walk', { fade });
  }

  update(dt: number, o: Observer): void {
    const b = this.body;
    if (!b || this.state === 'absent') return;
    const p = b.root.position, h = this.habits;
    if (this.fading) {
      this.amount.value -= dt / 1.4;
      if (this.amount.value <= 0) this.dismiss();
      return;
    }
    this.head.set(p.x, p.y + this.height * 0.85, p.z);
    const visible = !o.indoors && o.sees(this.head), distance = this.head.distanceTo(o.eye);
    if (visible) {
      this.stare += dt;
      this.away = 0;
      if (!this.seen && this.stare > 0.5) { this.seen = true; this.events.emit('entity:seen', { id: this.id }); }
    } else this.away += dt;
    this.life -= dt;

    let want = 0;
    if (this.state === 'about') {
      if (this.strolling > 0) {
        this.strolling -= dt;
        want = h.stroll;
        if (this.strolling <= 0) this.stand();
      } else if ((this.next -= dt) < 0) this.act();
      // It takes a while to notice, and does not make much of it.
      if (this.stare > 6 && distance < 130) b.lookAt(o.eye.x, o.eye.z, h.look); else b.gaze = 0;
      if (distance < h.shy) this.leave(o);
      else if (!o.facing(this.head) && (this.life < 0 || o.indoors)) { this.dismiss(); return; }
    } else {
      this.sinceRoute += dt;
      if (this.sinceRoute > 1.5) this.chooseWayOut(o);
      // Followed for long, it gets further ahead, until there is a hill between them.
      this.going = Math.min(20, this.going + dt);
      want = distance < h.shy + this.going * 3 ? h.hurry + this.going * 0.22 : h.stroll * 1.6;
      if (!visible && this.away > 0.6) { this.dismiss(); return; }
      // Open country all the way: it goes out like something remembered, a long way off.
      if (this.going >= 20 && distance > 130) this.fading = true;
    }
    this.speed = damp(this.speed, want, 1.6, dt);
    if (this.speed > 0.02) {
      p.x += this.heading.x * this.speed * dt;
      p.z += this.heading.z * this.speed * dt;
      p.y = this.ground.height(p.x, p.z) - 0.03;
      b.root.rotation.y += angleDelta(b.root.rotation.y, Math.atan2(this.heading.x, this.heading.z)) * Math.min(1, dt * 1.6);
    }
    // The feet go as fast as the ground does, so that they never slide.
    const walking = want > 0 || h.idle === null;
    b.pace = walking ? this.speed / CREATURES[this.id].pace : 1;
    // Standing still, it breathes, and looks about without hurry.
    if (h.idle === null) {
      this.breath += dt;
      const calm = 1 - Math.min(1, this.speed), swell = 0.006 * Math.sin(this.breath * 1.5);
      b.root.scale.set(1 + swell, 1 + swell * 0.7, 1);
      if (this.state === 'about' && this.stare <= 6) b.gaze = 0.55 * calm * Math.sin(this.breath * 0.21) * Math.sin(this.breath * 0.083 + 1);
    }
    b.update(dt);
  }

  private act(): void {
    const what = this.habits.does[Math.floor(this.rng() * this.habits.does.length)]!;
    this.next = range(this.rng, ...this.habits.rest);
    if (what === 'walk') {
      this.strolling = range(this.rng, 4, 11);
      const yaw = this.body!.root.rotation.y + range(this.rng, -0.7, 0.7);
      this.heading.set(Math.sin(yaw), 0, Math.cos(yaw));
      this.body!.play('walk');
    } else {
      this.body!.play(what, { once: true });
      this.next += 9;
    }
    this.onAct(what);
  }

  /** Of the ways that lead away from the player, take the one that is soonest out of sight. */
  private chooseWayOut(o: Observer): void {
    this.sinceRoute = 0;
    const p = this.position, e = o.eye, g = this.ground, base = Math.atan2(p.x - e.x, p.z - e.z), top = this.height * 0.85;
    let best = Infinity;
    for (let i = -5; i <= 5; i++) {
      const a = base + i * 0.24, dx = Math.sin(a), dz = Math.cos(a);
      let d = 6;
      while (d < 160 && g.clearLine(e.x, e.y, e.z, p.x + dx * d, g.height(p.x + dx * d, p.z + dz * d) + top, p.z + dz * d)) d += 6;
      const cost = d + Math.abs(i) * 5;
      if (cost < best) { best = cost; this.heading.set(dx, 0, dz); }
    }
  }

  private leave(o: Observer): void {
    if (!o.facing(this.head)) { this.dismiss(); return; }
    this.state = 'leaving';
    this.away = this.going = this.strolling = 0;
    this.body!.gaze = 0;
    this.body!.play('walk');
    this.chooseWayOut(o);
  }

  react(to: Provocation, o: Observer): boolean {
    const b = this.body;
    if (!b || this.state !== 'about' || this.fading) return false;
    // It has never heard that before. It stays to hear the rest.
    if (to === 'music') { if (o.indoors) return false; this.life = Math.max(this.life, 25); this.stare = Math.max(this.stare, 6.1); return true; }
    if (!o.sees(this.head)) return false;
    if (to === 'photograph') this.stare = Math.max(this.stare, 6.1);
    else if (to === 'erase') this.fading = true;
    else return false;
    return true;
  }

  shift(dx: number, dz: number): void { this.position.x += dx; this.position.z += dz; }

  dismiss(): void {
    this.state = 'absent';
    this.fading = false;
    if (this.body) this.body.root.visible = false;
  }
}

export const HABITS = {
  /** Every beast at once, from before they were told apart. It grazes, and is no trouble. */
  animal: { min: 95, max: 210, shy: 46, stay: [80, 170], stroll: 1.5, hurry: 6, rest: [7, 18], does: ['walk'], idle: null, look: 1 },
  /** It stands before a thing, and lifts a hand, and does not have the word. */
  namer: { min: 60, max: 140, shy: 30, stay: [45, 100], stroll: 1.2, hurry: 4.6, rest: [3, 9], does: ['point', 'point', 'walk'], idle: 'stand', look: 0.7 },
} as const satisfies Record<string, Habits>;

