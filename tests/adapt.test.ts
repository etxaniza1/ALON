import { expect, test } from 'vitest';
import { Renderer } from '../src/rendering/Renderer.ts';

const scaleAfter = (...runs: [frames: number, dt: number][]): number => {
  const r = Object.assign(Object.create(Renderer.prototype), { scale: 1, slow: 0, fast: 0, resize: () => {} });
  for (const [n, dt] of runs) for (let i = 0; i < n; i++) r.adapt(dt);
  return r.scale;
};

test('a covered window does not lower the resolution', () => expect(scaleAfter([30, 1])).toBe(1));
test('slow frames do', () => expect(scaleAfter([120, 1 / 20])).toBeLessThan(0.8));
test('and it recovers when there is room', () => expect(scaleAfter([40, 1 / 20], [6000, 1 / 60])).toBe(1));
