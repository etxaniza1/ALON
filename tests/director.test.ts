import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config/gameConfig.ts';
import { createRng } from '../src/core/rng.ts';
import { Director } from '../src/horror/Director.ts';
import type { HorrorContext, HorrorEvent } from '../src/horror/types.ts';

const context = (seed: number): HorrorContext => ({ time: 0, rng: createRng(seed), memory: { runs: 0, witnessed: {} } }) as unknown as HorrorContext;

const event = (id: string, o: Partial<HorrorEvent> & { lasts?: number; seen?: boolean } = {}): HorrorEvent => ({
  id, limit: o.limit ?? 99, cooldown: o.cooldown ?? 0, weight: o.weight ?? (() => 1),
  begin: () => { let t = 0; return { witnessed: o.seen ?? false, update: (dt) => (t += dt) > (o.lasts ?? 5), abort: () => {} }; },
});

const play = (d: Director, c: HorrorContext, seconds: number): void => {
  for (let i = 0; i < seconds * 10; i++) { c.time += 0.1; d.update(0.1, c); }
};

const log = (pool: HorrorEvent[], seed: number, seconds: number): { id: string; start: number; end: number }[] => {
  const out: { id: string; start: number; end: number }[] = [], c = context(seed);
  const d = new Director(pool, { started: (id) => out.push({ id, start: c.time, end: Infinity }), ended: () => { out[out.length - 1]!.end = c.time; } });
  play(d, c, seconds);
  return out;
};

describe('the director', () => {
  it('leaves the first minutes alone', () => {
    for (let seed = 1; seed < 30; seed++) expect(log([event('a')], seed, 900)[0]!.start).toBeGreaterThan(CONFIG.director.calmOpening);
  });

  it('keeps events apart, and further apart after one was seen', () => {
    for (const seen of [false, true])
      for (let seed = 1; seed < 20; seed++) {
        const l = log([event('a', { seen }), event('b', { seen })], seed, 3000);
        expect(l.length).toBeGreaterThan(5);
        for (let i = 1; i < l.length; i++)
          expect(l[i]!.start - l[i - 1]!.end).toBeGreaterThanOrEqual(CONFIG.director.quiet[0] + (seen ? CONFIG.director.quietAfterWitness : 0) - 0.2);
      }
  });

  it('respects limits, cooldowns and conditions', () => {
    const l = log([event('once', { limit: 1 }), event('slow', { cooldown: 700 }), event('never', { weight: () => 0 })], 4, 6000);
    expect(l.filter((e) => e.id === 'once')).toHaveLength(1);
    expect(l.some((e) => e.id === 'never')).toBe(false);
    const slow = l.filter((e) => e.id === 'slow');
    for (let i = 1; i < slow.length; i++) expect(slow[i]!.start - slow[i - 1]!.end).toBeGreaterThanOrEqual(699);
  });

  it('remembers across a save', () => {
    const c = context(3), hooks = { started: () => {}, ended: () => {} };
    const a = new Director([event('once', { limit: 1 })], hooks);
    c.time = 400;
    expect(a.force('once', c)).toBe(true);
    play(a, c, 20);
    const b = new Director([event('once', { limit: 1 })], hooks);
    b.restore(structuredClone(a.save()));
    expect(b.count('once')).toBe(1);
    expect(b.weigh(c)[0]!.weight).toBe(0);
  });
});
