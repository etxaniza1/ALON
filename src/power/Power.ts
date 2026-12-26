import type { AudioEngine } from '../audio/AudioEngine.ts';
import { comfort } from '../config/comfort.ts';
import { POWER as P } from '../config/power.ts';
import { clamp01, damp, smoothstep } from '../core/math.ts';
import type { HandInk } from '../rendering/handInk.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Toolbox } from '../tools/Toolbox.ts';
import { Vector3 } from 'three';
import { Wheel } from './Wheel.ts';

/**
 * What the player can do since they have that mark: the first finger goes up, cards come out of it and
 * stand in a wheel, and whatever is thrown at it goes back. It lasts a few seconds. No blow stops at it.
 */
export class Power {
  /** They have it. */
  owned = false;
  private readonly s: { renderer: Renderer; audio: AudioEngine; tools: Toolbox };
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
  get guards(): boolean { return this.up && this.time > P.ready; }

  /** The finger up, or down again. */
  press(): void {
    if (this.up) { this.fold(); return; }
    if (this.owned && this.s.tools.idle) this.raise();
  }

  /** `led`: until told otherwise, whoever has it. */
  raise(led = false): void {
    if (this.up) return;
    this.led = led;
    this.s.tools.hold(null);
    this.up = true;
    this.time = this.gone = 0;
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

  private play(id: 'cloth' | 'paper' | 'giveback' | 'bell', volume: number, rate = 1): void { this.s.audio.play(id, { bus: 'player', group: 'effects', volume, rate, echo: id === 'giveback' ? 0.5 : 0.2 }); }

  update(dt: number): void {
    const { tools, renderer } = this.s;
    if (!this.up && this.hand < 0.02 && this.gone >= 1) { if (this.hand !== 0) this.drop(); return; }
    // Whatever was in the hand goes away first.
    if (this.up && (this.led || tools.free)) {
      const before = this.time, t = (this.time += dt);
      if (before <= P.first && t > P.first) { this.play('paper', 0.5, 1.3); this.play('bell', 0.16, 1.4); }
      if (before <= P.first + 0.15 && t > P.first + 0.15) this.play('paper', 0.35, 1.7);
      if (t > this.until && !this.led) this.fold();
    }
    if (!this.up) { this.gone = Math.min(1, this.gone + dt / P.folds); this.time += dt; }
    // The hand waits for the last of them.
    this.hand = damp(this.hand, (this.up && this.time > 0) || this.gone < 0.8 ? 1 : 0, P.raise, dt);
    tools.point = this.hand < 0.02 && !this.up ? 0 : this.hand;
    if (this.ink) this.ink.power.value = this.up ? smoothstep(...P.ink, this.time) : clamp01(1 - (this.gone - 0.4) / 0.6);
    this.wheel.update(dt, this.time, this.up ? 0 : this.gone, tools.fingertip(this.tip), renderer.camera.aspect);
  }
}
