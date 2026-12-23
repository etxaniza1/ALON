import { describe, expect, it } from 'vitest';
import type { Grip } from '../src/player/arm.ts';
import { BURDEN, GRIPS } from '../src/tools/catalogue.ts';

const all: [string, Grip][] = [...Object.entries(GRIPS), ['chair, right', BURDEN.right], ['chair, left', BURDEN.left]];

describe('how the hands hold', () => {
  it.each(all)('%s: every finger bends as a finger can', (_, g) => {
    expect(g.bends).toHaveLength(4);
    for (const [knuckle, middle, end] of g.bends as readonly [number, number, number][]) {
      expect(knuckle).toBeGreaterThan(-0.3);
      expect(knuckle).toBeLessThan(1.55);
      expect(middle).toBeGreaterThanOrEqual(0);
      expect(middle).toBeLessThan(1.85);
      // Nobody can bend the end joint without the middle one.
      expect(end / middle).toBeGreaterThan(0.5);
      expect(end / middle).toBeLessThan(0.75);
    }
  });
  it.each(all)('%s: neighbouring fingers go together', (_, g) => {
    const total = g.bends!.map((b) => b[0]! + b[1]!);
    for (let i = 1; i < 4; i++) expect(Math.abs(total[i]! - total[i - 1]!)).toBeLessThan(0.75);
  });
  it.each(all)('%s: the thumb stays within what it can do', (_, g) => {
    const [across, close, knuckle, end] = g.thumb as readonly [number, number, number, number];
    expect(Math.abs(across + 0.45)).toBeLessThanOrEqual(0.76);
    expect(Math.abs(close)).toBeLessThanOrEqual(0.5);
    expect(knuckle).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThanOrEqual(-0.15);
    expect(Math.max(knuckle, end)).toBeLessThan(1.2);
  });
});
