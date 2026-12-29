import { Mesh, Vector3 } from 'three';
import type { AudioEngine, Voice } from '../../../audio/AudioEngine.ts';
import { HINTS } from '../../../config/hills.ts';
import type { StringId } from '../../../config/strings.ts';
import type { Interactable } from '../../../interactions/InteractionSystem.ts';

const { cord, speaks, over } = HINTS.phone;

/** On one of the posts, out in the grass. Nobody who picks it up is told anything. */
export class Phone implements Interactable {
  readonly size = 0.24;
  readonly position: Vector3;
  /** It has rung so many times now and nobody has answered; null when it is not ringing. */
  private bell: Voice | null = null;
  /** For how long it has been at their ear, and whether there is somebody: 0 nobody, 1 and 2 what is heard. */
  private held: number | null = null;
  private who = 0;
  private said = 0;
  private line: Voice | null = null;
  private readonly handset: Mesh;
  private readonly audio: AudioEngine;

  constructor(handset: Mesh, position: Vector3, audio: AudioEngine) {
    this.handset = handset;
    this.position = position;
    this.audio = audio;
  }

  get answered(): boolean { return this.held !== null; }
  label(): StringId { return this.held === null ? 'pickUp' : 'hangUp'; }

  /** Once. Whoever rings it asks again for each. `who` they are going to hear if they come now. */
  ring(who: number): void {
    if (this.held !== null) return;
    this.who = who;
    this.bell = this.audio.play('phone', { bus: 'outdoor', position: this.position, near: 15, volume: 0.85, echo: 0.25 });
  }
  /** They have given up. */
  quiet(): void { this.bell?.stop(0.04); this.bell = null; if (this.held === null) this.who = 0; }

  use(): void {
    if (this.held !== null) { this.hang(); return; }
    this.held = 0;
    this.said = 0;
    this.bell?.stop(0.03);
    this.bell = null;
    this.handset.visible = false;
    this.audio.play('switch', { bus: 'player', group: 'effects', volume: 0.6, rate: 0.8 });
    this.line = this.audio.play('wire', { bus: 'player', group: 'effects', loop: true, volume: 0.16, echo: 0 });
  }

  hang(): void {
    if (this.held === null) return;
    this.held = null;
    this.who = 0;
    this.line?.stop(0.04);
    this.line = null;
    this.handset.visible = true;
    this.audio.play('switch', { bus: 'outdoor', position: this.position, volume: 0.6, rate: 0.9 });
  }

  reset(): void { this.quiet(); this.hang(); }

  update(dt: number, player: Vector3): void {
    if (this.held === null) return;
    // It is on a cord.
    if (Math.hypot(player.x - this.position.x, player.z - this.position.z) > cord) { this.hang(); return; }
    this.held += dt;
    const ear = { bus: 'player', group: 'effects', echo: 0, lowpass: 2300 } as const;
    if (this.who === 1 && this.said === 0 && this.held > speaks) { this.said = 1; this.audio.play('word', { ...ear, volume: 0.75 }); }
    // The second time somebody is walking through grass, and stops.
    if (this.who === 2 && this.said < 8 && this.held > speaks - 0.7 + this.said * 0.58) { this.said++; this.audio.play('step_grass', { ...ear, volume: 0.62 - 0.03 * this.said }); }
    if (this.who > 0 && this.held > over) { this.who = 0; this.audio.play('switch', { ...ear, volume: 0.5, rate: 1.2 }); this.line?.setVolume(0.07, 0.3); }
  }
}
