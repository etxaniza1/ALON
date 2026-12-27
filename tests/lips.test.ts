import { describe, expect, it } from 'vitest';
import { LIPS, lipsAt, type Lips } from '../src/config/lips.ts';
import type { LineId } from '../src/config/voice.ts';

const at = (id: LineId, t: number): Lips => lipsAt(id, t, [0, 0, 0, 0, 0]);

describe('lips', () => {
  it.each(Object.keys(LIPS) as LineId[])('%s: each shape after the one before, and shut when the words are over', (id) => {
    const keys = LIPS[id];
    keys.slice(1).forEach(([t], i) => expect(t).toBeGreaterThan(keys[i]![0]));
    expect(keys.at(-1)![1]).toBe('-');
    expect(at(id, keys.at(-1)![0] + 0.1)).toEqual([0, 0, 0, 0, 0]);
  });
  it('goes from one shape to the next without a jump', () => {
    for (const id of Object.keys(LIPS) as LineId[]) for (let t = 0; t < 5; t += 1 / 60) {
      const a = at(id, t), b = at(id, t + 1 / 60);
      a.forEach((v, k) => expect(Math.abs(v - b[k]!)).toBeLessThan(0.25));
    }
  });
  it('is shut between "Who?" and "Who called me?"', () => expect(at('caller', 0.6)).toEqual([0, 0, 0, 0, 0]));
});
