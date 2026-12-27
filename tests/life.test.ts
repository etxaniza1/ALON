import { describe, expect, it } from 'vitest';
import { LIFE } from '../src/config/life.ts';
import { Life } from '../src/player/Life.ts';

const run = (l: Life, seconds: number): number => { let back = 0; for (let t = 0; t < seconds; t += 1 / 60) if (l.update(1 / 60)) back++; return back; };

describe('what the player can take', () => {
  it('goes with every blow, and two at once are one', () => {
    const l = new Life();
    expect(l.take(0.3)).toBe(true);
    expect(l.take(0.3)).toBe(false);
    run(l, LIFE.spared + 0.1);
    expect(l.take(0.3)).toBe(true);
    expect(l.left).toBeCloseTo(0.4);
  });
  it('comes back, but not at once', () => {
    const l = new Life();
    l.take(0.5);
    run(l, LIFE.after - 0.5);
    expect(l.left).toBe(0.5);
    run(l, 0.5 / LIFE.heals + 2);
    expect(l.left).toBe(1);
  });
  it('when there is none they are put back once, whole', () => {
    const l = new Life();
    l.take(2);
    expect(l.down).toBe(0);
    expect(l.take(1)).toBe(false);
    expect(run(l, LIFE.open[1] + 0.2)).toBe(1);
    expect([l.left, l.down]).toEqual([1, null]);
  });
});
