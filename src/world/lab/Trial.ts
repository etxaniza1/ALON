import type { Collider } from '@dimforge/rapier3d-compat';
import { Vector3, type Mesh } from 'three';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { damp, smoothstep } from '../../core/math.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createCellGlass } from '../../rendering/paneMaterial.ts';
import type { Loose, Thrower } from '../Thrown.ts';
import { CELL, CELLS, DOWN, LAB_Y, PORT, cellAt } from './layout.ts';

const T = CONFIG.trial, FLOOR = LAB_Y + DOWN, X = CELLS.spades.x;

export interface TrialParts { pane: Mesh; port: Mesh; slide: Mesh; slideGlass: Mesh; gun: Mesh; stand: Mesh; after: readonly Mesh[]; /** What the machine takes up on the floor. */ addGun(): Collider }
export interface TrialServices { physics: PhysicsWorld; audio: AudioEngine; toss(what: Loose, from: Vector3, to: Vector3, speed: number, by: Thrower): void }

/**
 * The last cell. It shuts behind whoever goes in, and the machine in front of it throws things at them,
 * as it must have at the others. What is given back to it breaks the glass, and it breaks outwards.
 * Nobody is hurt, and nobody has to be able to do it: what misses them does the same in the end.
 */
export class Trial implements Thrower {
  state: 'open' | 'shut' | 'over' = 'open';
  /** Until then it does not mind who comes in. */
  armed = false;
  /** How many times the glass has given: at 3 there is no more glass. */
  readonly cracks = { value: 0 };
  /** Seconds since it shut, or since it broke. */
  since = 0;
  /** Just inside the glass, where the barrel ends. */
  readonly position = new Vector3(X + PORT.x, FLOOR + PORT.y, CELL.glass - 0.16);
  onOver: () => void = () => {};
  /** One has hit the player. */
  onHit: () => void = () => {};
  private within = 0;
  private missed = 0;
  private wait = 0;
  private ticks = 0;
  /** 1 while the door stands open. */
  private ajar = 1;
  private solid: { pane: Collider | null; door: Collider | null; gun: Collider | null } = { pane: null, door: null, gun: null };
  private readonly closed: number;
  private readonly player = new Vector3();
  private readonly way = new Vector3();
  private readonly from = new Vector3();
  private readonly p: TrialParts;
  private readonly s: TrialServices;

  constructor(p: TrialParts, s: TrialServices) {
    this.p = p;
    this.s = s;
    this.closed = p.slide.position.x;
    p.gun.rotation.order = 'YXZ';
    p.pane.material = p.slideGlass.material = createCellGlass(this.position, this.cracks);
    p.pane.renderOrder = p.slideGlass.renderOrder = 2;
    this.reset();
  }

  /** It is over already: nothing of it is told again. */
  finish(): void { this.reset(); this.state = 'over'; this.since = 1e3; this.cracks.value = 3; this.settle(); }
  reset(): void { this.state = 'open'; this.cracks.value = 0; this.since = this.within = this.missed = this.ticks = 0; this.ajar = 1; this.settle(); }

  /** Everything where it belongs, as things stand. */
  private settle(): void {
    const { p, solid, s: { physics } } = this, whole = this.state !== 'over';
    for (const m of [p.pane, p.port, p.slide, p.slideGlass]) m.visible = whole;
    for (const m of p.after) m.visible = !whole;
    const set = (key: keyof typeof solid, want: boolean, add: () => Collider): void => { const c = solid[key]; if (want && !c) solid[key] = add(); else if (!want && c) { physics.remove(c); solid[key] = null; } };
    set('pane', whole, () => physics.addBox(X - 0.535, FLOOR + 1.35, CELL.glass, 0.955, 1.35, 0.03));
    set('door', this.state === 'shut', () => physics.addBox(X + 0.98, FLOOR + 1.35, CELL.glass + 0.03, 0.55, 1.35, 0.05));
    set('gun', whole, p.addGun);
    this.fall(whole ? 0 : 1);
    this.slide();
  }
  private slide(): void { this.p.slide.position.x = this.p.slideGlass.position.x = this.closed - this.ajar * 1.03; }
  /** Over backwards, both parts of it about the same foot. */
  private fall(k: number): void {
    const { gun, stand } = this.p, a = k * 1.4, z = CELL.glass + 0.62;
    stand.rotation.x = a;
    // The stand turns about its foot, and what it holds is carried along.
    const y = PORT.y, dz = -0.62;
    gun.position.set(X + PORT.x, DOWN + 0.09 * k + y * Math.cos(a) - dz * Math.sin(a), z + y * Math.sin(a) + dz * Math.cos(a));
    stand.position.y = DOWN + 0.09 * k;
    if (k > 0) gun.rotation.set(a, 0, 0);
  }

  private sound(id: 'bus_doors' | 'servo' | 'tick' | 'shot' | 'glass_crack' | 'glass_break' | 'clatter' | 'knock', volume: number, rate = 1): void { this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: this.position, volume, rate, near: 2.5, echo: 0.55 }); }

  /** One came back to it. */
  struck(): void { this.crack(); }
  /** One did not. */
  landed(_: Loose, at: Vector3): void {
    if (this.state !== 'shut') return;
    if (Math.hypot(at.x - this.player.x, at.z - this.player.z) < 0.6 && at.y < this.player.y + 1.9) this.onHit();
    // It goes on from there, round the walls, until it finds something thinner.
    if (++this.missed % T.astray === 0) this.crack();
  }
  private crack(): void {
    if (this.state !== 'shut') return;
    this.cracks.value++;
    if (this.cracks.value < 3) { this.sound('glass_crack', 1, 1.05 - 0.1 * this.cracks.value); return; }
    this.sound('glass_break', 1);
    this.state = 'over';
    this.since = 0;
    this.settle();
    this.fall(0);
    this.onOver();
  }

  update(dt: number, feet: Vector3, eye: Vector3): void {
    this.player.copy(feet);
    this.since += dt;
    if (this.state === 'open') {
      this.within = this.armed && cellAt(feet.x, feet.z) === 'spades' && feet.z < T.deep ? this.within + dt : 0;
      if (this.within < T.within) return;
      this.state = 'shut';
      this.since = this.ticks = 0;
      this.wait = T.first;
      this.settle();
      this.sound('bus_doors', 0.9, 1.1);
      return;
    }
    if (this.state === 'over') {
      if (this.since < 2) { const before = this.since - dt; this.fall(smoothstep(0.1, 0.85, this.since) ** 2); if (before < 0.8 && this.since >= 0.8) { this.sound('clatter', 1, 0.6); this.sound('knock', 0.8, 0.6); } }
      return;
    }
    this.ajar = Math.max(0, this.ajar - dt / T.shuts);
    this.slide();
    // It looks at them all the time, a little late.
    const { gun } = this.p, awake = this.since > T.first - 1.6;
    this.way.copy(eye).sub(this.position);
    const level = Math.max(0.2, Math.hypot(this.way.x, this.way.z)), clamp = (v: number, k: number): number => Math.max(-k, Math.min(k, v));
    if (awake) {
      gun.rotation.y = damp(gun.rotation.y, clamp(Math.atan2(-this.way.x, -this.way.z), 1.1), 5, dt);
      gun.rotation.x = damp(gun.rotation.x, clamp(Math.atan2(this.way.y - T.under, level), 0.6), 5, dt);
    }
    const before = this.wait;
    this.wait -= dt;
    if (before > 1.5 && this.wait <= 1.5) this.sound('servo', 0.5);
    // Three times, and then.
    if (this.wait < 0.9 - 0.3 * this.ticks && this.ticks < 3) { this.ticks++; this.sound('tick', 0.9, 1.7); }
    if (this.wait > 0) return;
    this.wait = T.every;
    this.ticks = 0;
    this.sound('shot', 1);
    this.from.copy(this.position).addScaledVector(this.way.normalize(), 0.12);
    this.s.toss('steel_ball', this.from, eye.clone().setY(eye.y - T.under), T.speed, this);
  }

}
