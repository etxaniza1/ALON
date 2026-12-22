import { CONFIG } from '../config/gameConfig.ts';
import type { SaveSystem } from './SaveSystem.ts';

/** Samples where the player walks, a few numbers every couple of seconds. */
export class TrailRecorder {
  private samples: number[] = [];
  private since = 0;
  private readonly save: SaveSystem;

  constructor(save: SaveSystem) {
    this.save = save;
  }

  async resume(runId: number): Promise<void> {
    const old = await this.save.trail(runId);
    this.samples = old ? Array.from(old.samples) : [];
  }

  reset(): void {
    this.samples = [];
    this.since = 0;
  }

  update(dt: number, x: number, y: number, z: number, yaw: number): void {
    this.since += dt;
    if (this.since < CONFIG.save.trailInterval) return;
    this.since = 0;
    this.samples.push(x, y, z, yaw);
    if (this.samples.length > CONFIG.save.trailLimit * 4) this.samples.splice(0, 4);
  }

  store(runId: number, zone: string): void {
    if (runId && this.samples.length)
      this.save.saveTrail({ runId, zone, interval: CONFIG.save.trailInterval, samples: new Float32Array(this.samples) });
  }
}
