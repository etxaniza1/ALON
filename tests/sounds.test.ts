import { describe, expect, it } from 'vitest';
import { SOUND_IDS, synthesise } from '../src/audio/library.ts';

/** We cannot listen here, but we can make sure nothing is silent, broken, clipped or clicking. */
describe('sound library', () => {
  it.each(SOUND_IDS)('%s is clean', (id) => {
    const loops = ['wind', 'hum', 'room', 'tv', 'bus_engine', 'pour', 'turbine', 'wire'].includes(id);
    for (const s of synthesise(id, 24000)) {
      let peak = 0, sum = 0, bad = 0;
      for (const v of s) { if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      expect(bad).toBe(0);
      expect(peak).toBeGreaterThan(0.1);
      expect(peak).toBeLessThanOrEqual(1);
      expect(Math.sqrt(sum / s.length)).toBeGreaterThan(0.004);
      if (loops) {
        let step = 0;
        for (let i = 1; i < s.length; i++) step = Math.max(step, Math.abs(s[i]! - s[i - 1]!));
        expect(Math.abs(s[0]! - s[s.length - 1]!)).toBeLessThanOrEqual(step * 1.05);
      } else expect(Math.abs(s[s.length - 1]!)).toBeLessThan(0.02);
    }
  });
});
