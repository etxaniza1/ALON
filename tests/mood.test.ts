import { describe, expect, it } from 'vitest';
import { FACES, SHAPES } from '../src/config/faces.ts';
import { Mood, type Feels } from '../src/player/mood.ts';

const calm: Feels = { hit: 1e3, left: 1, raised: false, cutting: false, running: false, speaking: false, looking: false };
const after = (seconds: number, f: Partial<Feels>, m = new Mood()): string => { let id = ''; for (let t = 0; t < seconds; t += 0.1) id = m.update(0.1, { ...calm, ...f }); return id; };

describe('what is on the face of the player', () => {
  it('is nothing in particular while nothing happens', () => expect(after(60, {})).toBe('plain'));
  it('is pain first, whatever they are doing', () => expect(after(0.5, { hit: 0.2, cutting: true, raised: true })).toBe('hurt'));
  it('goes with the hand', () => { expect(after(1, { raised: true })).toBe('set'); expect(after(1, { raised: true, cutting: true })).toBe('shouting'); });
  it('gets tired of running, and over it', () => { const m = new Mood(); expect(after(4, { running: true }, m)).toBe('plain'); expect(after(9, { running: true }, m)).toBe('tired'); expect(after(9, {}, m)).toBe('plain'); });
  it('changes in front of a glass', () => { const m = new Mood(), all = new Set<string>(); for (let t = 0; t < 60; t += 0.1) all.add(m.update(0.1, { ...calm, looking: true })); expect(all.size).toBeGreaterThan(4); });
  it('asks only for shapes that are listed', () => { const known = new Set(SHAPES.map(([n]) => n)); for (const f of Object.values(FACES)) for (const n of Object.keys(f)) expect(known.has(n)).toBe(true); });
});
