import { AT_GLASS, GLASS_ROUND, MOOD, type FaceId } from '../config/faces.ts';
import { clamp01 } from '../core/math.ts';

export interface Feels {
  /** Seconds since something last hit them, and how much they can still take, 0 .. 1. */
  hit: number;
  left: number;
  /** The finger is up, and it cuts. */
  raised: boolean;
  cutting: boolean;
  running: boolean;
  speaking: boolean;
  /** At themselves, in some glass. */
  looking: boolean;
}

/** What is on the player's face when no scene decides it. The first thing that is true wins. */
export class Mood {
  /** Out of breath, 0 .. 1. */
  private spent = 0;
  /** Seconds they have been looking at themselves. */
  private seen = 0;

  update(dt: number, f: Feels): FaceId {
    this.spent = clamp01(this.spent + (f.running ? dt / MOOD.breath : -dt / MOOD.rest));
    this.seen = f.looking ? this.seen + dt : 0;
    if (f.hit < MOOD.hurts) return 'hurt';
    if (f.cutting) return 'shouting';
    if (f.raised) return 'set';
    if (f.left < MOOD.weak || this.spent > MOOD.shows) return 'tired';
    if (f.speaking) return 'puzzled';
    const t = this.seen % GLASS_ROUND;
    return AT_GLASS.reduce((a, b) => (b[0] <= t ? b : a))[1];
  }
}
