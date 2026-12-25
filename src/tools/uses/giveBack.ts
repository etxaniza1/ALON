import type { ShaderMaterial } from 'three';
import { CONFIG } from '../../config/gameConfig.ts';
import { comfort } from '../../config/comfort.ts';
import { clamp01, damp, smoothstep } from '../../core/math.ts';
import type { Voice } from '../../audio/AudioEngine.ts';
import { Ray } from '../../rendering/Ray.ts';
import type { Returned } from '../../world/returns.ts';
import type { Kit } from '../Tool.ts';
import type { Behind } from './behind.ts';

const T = CONFIG.giveBack;

/** Held down, the mirror takes in what it reflects. Let go, it gives it back the other way. */
export class GiveBack {
  /** What is being taken in, and how much of it is in there: at 1 it is all inside, and stays. */
  target: Returned | null = null;
  pull = 0;
  readonly ray = new Ray();
  private flash = 0;
  private since = 1e3;
  private long = false;
  private voice: Voice | null = null;
  private readonly kit: Kit;
  private readonly behind: Behind;

  constructor(kit: Kit, behind: Behind) { this.kit = kit; this.behind = behind; }

  /** How far it is turned towards whatever is in front of them, 0 to 1. */
  get thrust(): number { const lasts = this.long ? T.ray.lasts + 0.3 : T.turned; return smoothstep(0, 0.09, this.since) * (1 - smoothstep(lasts, lasts + 0.35, this.since)); }
  get full(): boolean { return this.pull >= 1; }

  /** The plainest thing in the glass, or whatever is already on its way in while it can still be seen. */
  private seek(): Returned | null {
    const { behind, target, kit } = this, eye = kit.rig.camera.position, zone = kit.world.current;
    let best: Returned | null = null, least = Infinity;
    for (const r of zone.returns(eye)) {
      const sun = r.what === 'sun', far = r.at.distanceTo(eye), off = behind.off(r.at);
      if (off > (sun ? T.sun : T.aim) * (target?.what === r.what ? 1.3 : 1) || (!sun && far > (r.what === 'lamp' ? T.lamp : T.near))) continue;
      // Things have a body of their own, which is not in their way.
      if (!(sun ? kit.physics.clear(eye, r.at) : zone.clear(eye, r.at) || kit.physics.clear(eye, r.at, 0.3))) continue;
      const cost = off + (sun ? -1 : far * 0.04);
      if (cost < least) { least = cost; best = r; }
    }
    return best;
  }

  /** `holding`: the button is down and the glass is up. */
  take(dt: number, holding: boolean): void {
    if (this.full) return;
    const found = holding ? this.seek() : null;
    if (found && (!this.target || found.what === this.target.what)) {
      if (!this.target) this.voice = this.kit.audio.play('intake', { bus: 'player', group: 'effects', volume: 0.5, echo: 0.3, rate: 0.95 / T.take });
      this.target = found;
      this.pull = clamp01(this.pull + dt / T.take);
      return;
    }
    this.pull = Math.max(0, this.pull - T.lose * dt);
    if (this.target && this.voice) { this.voice.stop(0.15); this.voice = null; }
    if (this.pull <= 0) this.target = null;
  }

  /** The button has been let go. Whether there was anything to give. */
  release(): boolean {
    const { target, kit } = this;
    if (!this.full || !target) return false;
    this.long = target.what === 'sun' || target.what === 'lamp';
    if (target.what === 'sun' || target.what === 'lamp') this.ray.fire(target.what === 'sun'); else kit.toss(target.what);
    kit.audio.play('giveback', { bus: 'player', group: 'effects', volume: 0.75, echo: 0.5, rate: target.what === 'sun' ? 0.85 : 1 });
    this.flash = comfort.noFlashes ? 0.15 : 0.8;
    this.pull = this.since = 0;
    this.target = null;
    this.voice = null;
    return true;
  }

  show(dt: number, glass: ShaderMaterial): void {
    const u = glass.uniforms;
    this.since += dt;
    this.flash = damp(this.flash, 0, 7, dt);
    u.uPull!.value = this.pull;
    u.uFull!.value = damp(u.uFull!.value as number, this.full ? 1 : 0, 14, dt);
    u.uFlash!.value = this.flash;
    const { camera: { position: eye }, forward } = this.kit.rig;
    if (this.ray.on) this.ray.update(dt, eye, forward, this.kit.physics.towards(eye, forward, T.ray.reach));
  }

  /** Whatever was in there is lost. */
  drop(): void { this.voice?.stop(0.1); this.voice = null; this.since = 1e3; this.pull = this.flash = 0; this.target = null; this.ray.stop(); }
}
