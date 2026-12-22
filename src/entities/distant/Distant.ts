import { Vector3 } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { damp } from '../../core/math.ts';
import { range, type Rng } from '../../core/rng.ts';
import type { Entity, Observer, Provocation } from '../Entity.ts';
import { Figure } from './Figure.ts';
import { findVantage, type Ground, type Spot } from './vantage.ts';

const HEIGHT = 3.3;
type State = 'absent' | 'watching' | 'leaving';

/**
 * It stands on a hill and looks at you.
 *
 * - It arrives and disappears only where it is not being looked at.
 * - Looked at for long enough, it starts copying small things: a tilted head, a raised arm.
 * - After being looked away from, it may be somewhere else, or nowhere.
 * - Walked towards, it turns round and goes over the hill. It can never be reached.
 */
export class Distant implements Entity {
  readonly id = 'distant' as const;
  readonly figure: Figure;
  /** True from the first moment the player had it in clear view. */
  seen = false;
  private state: State = 'absent';
  private readonly ground: Ground;
  private readonly events: EventBus;
  private readonly rng: Rng;
  private readonly head = new Vector3();
  private stare = 0;
  private away = 0;
  private life = 0;
  private moves = 0;
  private going = 0;
  private sinceRoute = 0;
  private readonly heading = new Vector3();

  constructor(assets: AssetLoader, ground: Ground, events: EventBus, rng: Rng) {
    this.figure = new Figure(assets);
    this.ground = ground;
    this.events = events;
    this.rng = rng;
  }

  get active(): boolean { return this.state !== 'absent'; }
  get position(): Vector3 { return this.figure.root.position; }

  /** Try to turn up somewhere the player is not looking. Returns false when the land offers no place. */
  appear(o: Observer, min = 78, max = 175): boolean {
    const spot = this.find(o, min, max);
    if (!spot) return false;
    this.state = 'watching';
    this.seen = false;
    this.stare = this.away = 0;
    this.life = range(this.rng, 55, 130);
    this.moves = this.rng() < 0.6 ? 1 : 2;
    this.figure.wave = this.figure.walk = 0;
    this.figure.headTilt = 0;
    this.settle(spot, o);
    this.figure.root.visible = true;
    return true;
  }

  private find(o: Observer, min: number, max: number): Spot | null {
    const p = new Vector3();
    return findVantage(this.ground, this.rng, {
      eye: o.eye, min, max, height: HEIGHT,
      // Never on camera, and never by the house: that ground belongs to the player for now.
      reject: (x, y, z) => Math.hypot(x, z) < 42 || o.facing(p.set(x, y + 2, z)),
    });
  }

  private settle(spot: Spot, o: Observer): void {
    this.figure.place(spot.x, spot.y - 0.03, spot.z, Math.atan2(o.eye.x - spot.x, o.eye.z - spot.z) + range(this.rng, -0.25, 0.25));
    this.figure.headTurn = 0;
  }

  update(dt: number, o: Observer): void {
    if (this.state === 'absent') return;
    const f = this.figure, p = this.position;
    this.head.set(p.x, p.y + 2.7, p.z);
    const visible = !o.indoors && o.sees(this.head), distance = this.head.distanceTo(o.eye);
    if (visible) {
      this.stare += dt;
      this.away = 0;
      if (!this.seen && this.stare > 0.5) { this.seen = true; this.events.emit('entity:seen', { id: this.id }); }
    } else this.away += dt;
    this.life -= dt;

    if (this.state === 'watching') {
      f.walk = damp(f.walk, 0, 3, dt);
      f.lookAt(o.eye.x, o.eye.z, dt);
      const studied = this.seen ? this.stare : 0;
      f.headTilt = damp(f.headTilt, studied > 7 ? 0.42 : 0, 0.35, dt);
      f.wave = damp(f.wave, studied > 15 ? 1 : 0, 0.28, dt);
      if (distance < 52) this.leave(o);
      else if (!o.facing(this.head)) {
        if (this.life < 0 || o.indoors) this.dismiss();
        else if (this.seen && this.away > 3.5) this.reconsider(o);
      }
    } else {
      // Going: unhurried, away from the player and down the far side of something.
      f.walk = damp(f.walk, 1, 2, dt);
      this.sinceRoute += dt;
      if (this.sinceRoute > 1.5) this.chooseWayOut(o);
      // Followed for long, it gets further ahead, until there is a hill between them.
      this.going = Math.min(20, this.going + dt);
      const speed = distance < 45 + this.going * 3 ? 6.5 + this.going * 0.22 : 2.6;
      p.x += this.heading.x * speed * dt * f.walk;
      p.z += this.heading.z * speed * dt * f.walk;
      p.y = this.ground.height(p.x, p.z) - 0.03;
      const yaw = Math.atan2(this.heading.x, this.heading.z);
      f.root.rotation.y += Math.atan2(Math.sin(yaw - f.root.rotation.y), Math.cos(yaw - f.root.rotation.y)) * Math.min(1, dt * 1.6);
      f.headTurn = damp(f.headTurn, 0, 1, dt);
      f.headTilt = damp(f.headTilt, 0, 1, dt);
      f.wave = damp(f.wave, 0, 1.5, dt);
      if (!visible && this.away > 0.6) this.dismiss();
    }
    f.update(dt);
  }

  /** Of the ways that lead away from the player, take the one that is soonest out of sight. */
  private chooseWayOut(o: Observer): void {
    this.sinceRoute = 0;
    const p = this.position, e = o.eye, g = this.ground, base = Math.atan2(p.x - e.x, p.z - e.z);
    let best = Infinity;
    for (let i = -5; i <= 5; i++) {
      const a = base + i * 0.24, dx = Math.sin(a), dz = Math.cos(a);
      let d = 6;
      while (d < 160 && g.clearLine(e.x, e.y, e.z, p.x + dx * d, g.height(p.x + dx * d, p.z + dz * d) + 2.7, p.z + dz * d)) d += 6;
      const cost = d + Math.abs(i) * 5;
      if (cost < best) { best = cost; this.heading.set(dx, 0, dz); }
    }
  }

  private leave(o: Observer): void {
    this.state = 'leaving';
    this.away = this.going = 0;
    this.chooseWayOut(o);
    if (!o.facing(this.head)) this.dismiss();
  }

  /** The player looked away. It uses that. */
  private reconsider(o: Observer): void {
    this.away = 0;
    if (this.moves-- <= 0) { if (this.rng() < 0.5) this.dismiss(); return; }
    const roll = this.rng();
    if (roll < 0.4) this.dismiss();
    else if (roll < 0.85) {
      const d = this.position.distanceTo(o.eye), spot = this.find(o, Math.max(60, d * 0.62), Math.max(84, d * 0.9));
      if (spot) { this.stare = 0; this.figure.wave = 0; this.settle(spot, o); }
    } else this.figure.wave = 1;
  }

  /** It has no interest in pictures of itself, and some in music. */
  react(to: Provocation, o: Observer): boolean {
    if (this.state !== 'watching') return false;
    const inView = o.sees(this.head);
    if (to === 'music') { if (o.indoors) return false; this.life = Math.max(this.life, 25); this.figure.headTilt = damp(this.figure.headTilt, 0.5, 1.2, 0.25); return true; }
    if (!inView) return false;
    if (to === 'photograph') this.leave(o);
    else if (to === 'erase') this.dismiss();
    else return false;
    return true;
  }

  shift(dx: number, dz: number): void {
    this.position.x += dx;
    this.position.z += dz;
  }

  dismiss(): void {
    this.state = 'absent';
    this.figure.root.visible = false;
  }
}
