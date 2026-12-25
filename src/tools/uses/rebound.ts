import type { ShaderMaterial } from 'three';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { damp, smoothstep } from '../../core/math.ts';
import type { Kit } from '../Tool.ts';

const T = CONFIG.rebound;

/** What the glass of the changed mirror does when something thrown at the player meets it: a push, a flash and a sound. */
export class Rebound {
  private flash = 0;
  private since = 1e3;
  private readonly kit: Kit;

  constructor(kit: Kit) { this.kit = kit; }

  /** How far it is pushed out towards whatever came, 0 to 1. */
  get thrust(): number { return smoothstep(0, 0.07, this.since) * (1 - smoothstep(T.pushed, T.pushed + 0.35, this.since)); }

  meet(): void {
    this.kit.audio.play('giveback', { bus: 'player', group: 'effects', volume: 0.75, echo: 0.5 });
    this.flash = comfort.noFlashes ? 0.12 : 0.7;
    this.since = 0;
  }

  show(dt: number, glass: ShaderMaterial): void {
    this.since += dt;
    this.flash = damp(this.flash, 0, 7, dt);
    glass.uniforms.uFlash!.value = this.flash;
    glass.uniforms.uStruck!.value = Math.exp(-this.since * 5);
  }

  drop(): void { this.since = 1e3; this.flash = 0; }
}
