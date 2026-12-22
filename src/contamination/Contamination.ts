import { range, type Rng } from '../core/rng.ts';

/** Things from one place that can take hold in another. Future zones add theirs here. */
export const TRACE_IDS = ['melody', 'chairs', 'flowers', 'door', 'applause', 'dolls'] as const;
export type TraceId = (typeof TRACE_IDS)[number];
export type Traces = Record<TraceId, number>;

const MOST = 6;
export const noTraces = (): Traces => ({ melody: 0, chairs: 0, flowers: 0, door: 0, applause: 0, dolls: 0 });

/**
 * What the player has been in contact with, and how far it has spread. It never announces itself:
 * the world reads the levels and changes where nobody is looking. Levels outlive the run.
 */
export class Contamination {
  readonly levels: Traces = noTraces();
  private readonly rng: Rng;
  private readonly keep: (t: Traces) => void;
  private readonly touched = new Set<TraceId>();
  private untilSpread = 0;

  constructor(rng: Rng, keep: (t: Traces) => void) {
    this.rng = rng;
    this.keep = keep;
  }

  get total(): number { return TRACE_IDS.reduce((n, id) => n + this.levels[id], 0); }

  /** A new run: whatever had already taken hold may have grown in the meantime. */
  begin(stored: Partial<Traces>): void {
    this.touched.clear();
    this.untilSpread = range(this.rng, 200, 420);
    for (const id of TRACE_IDS) {
      const level = stored[id] ?? 0;
      this.levels[id] = Math.min(MOST, level > 0 && this.rng() < 0.6 ? level + 1 : level);
    }
    this.keep({ ...this.levels });
  }

  /** Continue a run exactly as it was. */
  resume(stored: Partial<Traces>): void {
    this.touched.clear();
    this.untilSpread = range(this.rng, 120, 300);
    for (const id of TRACE_IDS) {
      this.levels[id] = stored[id] ?? 0;
      if (this.levels[id] > 0) this.touched.add(id);
    }
  }

  /** Contact. Counts once per run. */
  touch(id: TraceId): void {
    if (this.touched.has(id)) return;
    this.touched.add(id);
    this.grow(id);
  }

  private grow(id: TraceId): void {
    if (this.levels[id] >= MOST) return;
    this.levels[id]++;
    this.keep({ ...this.levels });
  }

  /** Every few minutes, one of the things already present goes a little further. */
  update(dt: number): void {
    this.untilSpread -= dt;
    if (this.untilSpread > 0) return;
    this.untilSpread = range(this.rng, 240, 520);
    const present = TRACE_IDS.filter((id) => this.levels[id] > 0);
    const id = present[Math.floor(this.rng() * present.length)];
    if (id) this.grow(id);
  }
}
