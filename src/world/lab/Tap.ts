import { CylinderGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';

/** Water that runs until somebody shuts it off: what is seen of it, and what is heard. */
export class Tap {
  readonly mesh: Mesh;
  running = false;
  private readonly audio: AudioEngine;
  private readonly at: Vector3;
  private voice: Voice | null = null;

  /** `at`: where it comes out, in the world; `long`: how far it falls. The mesh is for whoever has its origin at `origin` over that. */
  constructor(audio: AudioEngine, at: Vector3, long: number, origin: number) {
    this.audio = audio;
    this.at = at;
    this.mesh = new Mesh(new CylinderGeometry(0.0055, 0.0035, long, 7).translate(0, -long / 2, 0), new MeshBasicMaterial({ color: 0x9fb4b4, transparent: true, opacity: 0.5, depthWrite: false }));
    this.mesh.position.set(at.x, at.y - origin, at.z);
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }
  turn(on: boolean, audible = true): void {
    if (on === this.running) return;
    this.running = this.mesh.visible = on;
    const place = { bus: 'indoor', group: 'effects', position: this.at } as const;
    if (audible) this.audio.play('valve', { ...place, volume: 0.3, rate: 1.8, near: 1, echo: 0.4 });
    this.voice?.stop(0.25);
    this.voice = on ? this.audio.play('pour', { ...place, loop: true, volume: 0.28, rate: 1.7, near: 1.1, echo: 0.3 }) : null;
  }
}
