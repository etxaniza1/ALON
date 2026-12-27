import type { AudioEngine } from '../audio/AudioEngine.ts';
import { comfort } from '../config/comfort.ts';
import { CUT as C, POWER as P } from '../config/power.ts';
import { clamp01, damp, lerp, smoothstep } from '../core/math.ts';
import type { HandInk } from '../rendering/handInk.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Toolbox } from '../tools/Toolbox.ts';
import { Euler, Quaternion, Vector3 } from 'three';
import type { Near } from '../world/Near.ts';
import { Wheel, type Horn } from './Wheel.ts';

/**
 * What the player can do since they have that mark: the first finger goes up, cards come out of it and
 * stand in a wheel, and whatever is thrown at it goes back. It lasts a few seconds. No blow stops at it.
 */
export class Power {
  /** They have it; and they have been told what else it is good for. */
  owned = false;
  cuts = false;
  /** Every one of them that is let go, and whether anybody was there. */
  onCut: (bit: boolean) => void = () => {};
  private readonly s: { renderer: Renderer; audio: AudioEngine; tools: Toolbox; /** Who is about, and whether there is nothing in between. */ about(): readonly Near[]; clear(from: Vector3, to: Vector3): boolean; shake(how: number): void };
  private readonly wheel: Wheel;
  private ink: HandInk | null = null;
  private up = false;
  private until = 0;
  /** Since the hand was free to go up, and 0 .. 1 of it going back. */
  private time = 0;
  private gone = 1;
  private hand = 0;
  /** A scene decides, and not they. */
  private led = false;
  private readonly tip = new Vector3();
  /** Seconds into a cut, or -1; which way it goes; how many there have been in a row; another one asked for; and how long it still sticks. */
  private slash = -1;
  private side = 1;
  private row = 0;
  private asked = false;
  private stuck = 0;
  /** The hand is where it was told to be a frame ago. */
  private lag = 0;
  private readonly horn: Horn = { k: 0, tip: new Vector3(), turn: new Quaternion(), trail: 0, side: 1, was: (ago, tip, turn) => this.stood(ago, tip, turn) };
  private readonly e = new Euler();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  /** From the middle of the hand to the end of the finger, as the hand is turned. */
  private readonly beyond = new Vector3();
  private readonly undone = new Quaternion();

  constructor(s: Power['s']) {
    this.s = s;
    this.wheel = new Wheel(s.tools.around);
    s.renderer.near.add(this.wheel.group);
  }

  /** From now on there is a hand to do it with. */
  handOver(ink: HandInk): void {
    this.ink = ink;
    this.wheel.group.visible = true;
    this.s.renderer.warmNear();
    this.wheel.group.visible = false;
  }

  /** On its way up or up. */
  get busy(): boolean { return this.up; }
  /** The wheel is there, and gives things back. */
  get guards(): boolean { return this.up && this.time > P.ready && this.slash < 0; }
  get cutting(): boolean { return this.slash >= 0; }

  /** The finger up, or down again. */
  press(): void {
    if (this.up) { this.fold(); return; }
    if (this.owned && this.s.tools.idle) this.raise();
  }

  /** Up with it; and if it is up already, across. Whoever has not been told how only folds it again. */
  strike(): void {
    if (!this.up || !this.cuts) { this.press(); return; }
    this.cut();
  }

  /** Once across. In the middle of one, the next. */
  cut(): void {
    if (!this.up) return;
    if (this.time < P.ready || (this.slash >= 0 && this.slash < C.next)) { this.asked = true; return; }
    this.asked = false;
    this.row = this.slash >= 0 ? this.row + 1 : 0;
    this.side = this.row % 2 ? -1 : 1;
    this.slash = this.row ? 0.03 : 0;
    this.until = Math.max(this.until, this.time + P.more);
    this.play('paper', 0.45, 1.5);
  }

  /** How far across it is, 0 to 1, so long into it. */
  private across(t: number): number { const k = clamp01((t - C.drawn) / (C.done - C.drawn)), s = k * k * (3 - 2 * k), over = clamp01((t - C.done) / (C.held - C.done)); return (this.side > 0 ? 1 : -1) * (s * 1.0 + 0.04 * Math.sin(Math.PI * over) - 0.5) + 0.5; }

  /** Where the hand is and how it is turned, so far across. */
  private hold(s: number, at: Vector3, turn: Quaternion): void {
    const [p, q, r] = C.path, i = 1 - s;
    at.set(0, 0, 0).addScaledVector(this.b.set(...p), i * i).addScaledVector(this.b.set(...q), 2 * i * s).addScaledVector(this.b.set(...r), s * s);
    turn.setFromEuler(this.e.set(C.tip, 0, lerp(C.round[0], C.round[1], s)));
  }
  private stood(ago: number, tip: Vector3, turn: Quaternion): void {
    this.hold(this.across(Math.max(C.drawn, this.slash - ago - this.lag)), tip, turn);
    const narrow = Math.min(1, this.s.renderer.camera.aspect * 0.95);
    tip.x *= narrow;
    tip.z -= (1 - narrow) * 0.13;
    tip.add(this.b.copy(this.beyond).applyQuaternion(turn));
  }

  /** Whoever is within reach, in front of them. */
  private bite(): void {
    const { camera } = this.s.renderer, eye = camera.position, ahead = camera.getWorldDirection(this.a), way = this.b;
    let bit = false, met = false;
    for (const one of this.s.about()) {
      way.copy(one.at).sub(eye);
      // Taller than they are, or shorter: what counts is how far off they stand.
      way.y = Math.sign(way.y) * Math.max(0, Math.abs(way.y) - 1.1);
      const far = way.length();
      if (far - one.r > C.reach || (far > one.r && (way.x * ahead.x + way.z * ahead.z) / (Math.hypot(way.x, way.z) * Math.hypot(ahead.x, ahead.z) || 1) < C.wide) || !this.s.clear(eye, one.at)) continue;
      met = true;
      if (one.cut(1 + C.row * Math.min(2, this.row), eye)) bit = true;
    }
    if (met) this.sting(bit);
    this.onCut(bit);
  }
  /** It has gone through something, or only against it. */
  sting(bit: boolean): void {
    this.stuck = C.sticks;
    this.s.shake(bit ? 5 : 2.5);
    this.wheel.flare(comfort.noFlashes ? 0.3 : bit ? 1.6 : 0.5);
    if (bit) { this.play('giveback', 0.7, 0.8); this.play('splinter', 0.6, 1.25); } else this.play('clatter', 0.6, 1.5);
  }

  private slashing(dt: number): void {
    const { tools } = this.s, { cut } = tools, { horn } = this;
    if (this.slash >= 0) {
      const slower = this.stuck > 0 ? C.slow : 1, before = this.slash, t = (this.slash += (this.lag = dt * slower));
      this.stuck -= dt;
      if (before < C.drawn && t >= C.drawn) { this.play('cloth', 0.7, 1.75); this.play('paper', 0.5, 2); }
      if (before < C.bites && t >= C.bites) this.bite();
      if (this.asked && t >= C.next) this.cut();
      else if (t >= C.again) { this.slash = -1; this.row = 0; }
    } else if (this.asked && this.up && this.time >= P.ready) this.cut();
    const t = this.slash, on = t < 0 ? 0 : (this.row ? 1 : smoothstep(0, C.drawn, t)) * (1 - smoothstep(C.held, C.again, t));
    cut.k = horn.k = on;
    if (t >= 0) this.hold(this.across(t), cut.at, cut.turn);
    horn.side = this.side;
    horn.trail = t < 0 ? 0 : smoothstep(C.drawn, C.drawn + 0.05, t) * (1 - smoothstep(C.done, C.done + 0.13, t));
  }

  /** `led`: until told otherwise, whoever has it. */
  raise(led = false): void {
    if (this.up) return;
    this.led = led;
    this.s.tools.hold(null);
    this.up = true;
    this.time = this.gone = 0;
    this.slash = -1;
    this.asked = false;
    this.until = P.lasts;
    this.wheel.clear();
    this.play('cloth', 0.3, 1.25);
  }

  fold(): void {
    if (!this.up) return;
    this.up = this.led = false;
    if (this.time > P.first) { this.play('paper', 0.3, 0.85); this.play('cloth', 0.2, 1.1); }
  }

  /** At once, and with nothing to be seen of it. */
  drop(): void {
    this.up = this.led = false;
    this.gone = 1;
    this.slash = -1;
    this.asked = false;
    this.horn.k = this.horn.trail = this.s.tools.cut.k = 0;
    this.time = this.hand = this.s.tools.point = 0;
    this.wheel.clear();
    if (this.ink) this.ink.power.value = 0;
  }

  /** Something thrown at them has met it. */
  meet(): void {
    this.play('giveback', 0.75);
    this.play('paper', 0.55, 1.5);
    this.wheel.strike(comfort.noFlashes ? 0.25 : 1);
    this.until = Math.max(this.until, this.time + P.more);
  }

  private play(id: 'cloth' | 'paper' | 'giveback' | 'bell' | 'splinter' | 'clatter', volume: number, rate = 1): void { this.s.audio.play(id, { bus: 'player', group: 'effects', volume, rate, echo: id === 'giveback' ? 0.5 : 0.2 }); }

  update(dt: number): void {
    const { tools, renderer } = this.s;
    if (!this.up && this.hand < 0.02 && this.gone >= 1) { if (this.hand !== 0) this.drop(); return; }
    // Whatever was in the hand goes away first.
    if (this.up && (this.led || tools.free)) {
      const before = this.time, t = (this.time += dt);
      if (before <= P.first && t > P.first) { this.play('paper', 0.5, 1.3); this.play('bell', 0.16, 1.4); }
      if (before <= P.first + 0.15 && t > P.first + 0.15) this.play('paper', 0.35, 1.7);
      if (t > this.until && !this.led && this.slash < 0) this.fold();
    }
    if (!this.up) { this.gone = Math.min(1, this.gone + dt / P.folds); this.time += dt; }
    // The hand waits for the last of them.
    this.hand = damp(this.hand, (this.up && this.time > 0) || this.gone < 0.8 ? 1 : 0, P.raise, dt);
    tools.point = this.hand < 0.02 && !this.up ? 0 : this.hand;
    if (this.ink) this.ink.power.value = this.up ? smoothstep(...P.ink, this.time) : clamp01(1 - (this.gone - 0.4) / 0.6);
    this.slashing(this.up ? dt : 0);
    if (!this.up) { this.slash = -1; this.horn.k = this.horn.trail = tools.cut.k = 0; }
    const tip = tools.fingertip(this.tip);
    if (this.slash < 0) this.beyond.copy(tip).sub(tools.palmAt).applyQuaternion(this.undone.copy(tools.pointing).invert());
    this.horn.tip.copy(tip);
    this.horn.turn.copy(tools.pointing);
    this.wheel.update(dt, this.time, this.up ? 0 : this.gone, tip, renderer.camera.aspect, this.horn);
  }
}
