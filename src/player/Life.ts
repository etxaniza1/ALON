import { LIFE as L } from '../config/life.ts';

/** How much the player can still take. It says what is left and when they have gone down; what comes of that is for whoever asks. */
export class Life {
  /** 1 is all of it, 0 is down. */
  left = 1;
  /** Seconds since they went down, or null while they are on their feet. */
  down: number | null = null;
  private since = 1e3;

  /** Something has hit them, for so much of it. False if it does not count. */
  take(how: number): boolean {
    if (this.down !== null || this.since < L.spared) return false;
    this.left = Math.max(0, this.left - how);
    this.since = 0;
    // A sliver that cannot be seen is nothing.
    if (this.left < 0.01) { this.left = 0; this.down = 0; }
    return true;
  }

  /** Seconds since they were last hit. */
  get ago(): number { return this.since; }

  /** True at the moment to put them back where they came in: nobody is looking. */
  update(dt: number): boolean {
    this.since += dt;
    if (this.down === null) {
      if (this.since > L.after) this.left = Math.min(1, this.left + L.heals * dt);
      return false;
    }
    const before = this.down;
    this.down += dt;
    if (this.down >= L.open[1]) this.fill();
    return before < L.shut && (this.down ?? L.shut) >= L.shut;
  }

  /** How open their eyes are, while they are down. */
  get lids(): number { const t = this.down; return t === null ? 1 : t < L.shut ? 1 - t / L.shut : Math.min(1, Math.max(0, (t - L.open[0]) / (L.open[1] - L.open[0]))); }

  /** As if nothing had happened. */
  fill(): void { this.left = 1; this.down = null; this.since = 1e3; }
}
