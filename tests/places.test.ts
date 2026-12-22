import { beforeAll, describe, expect, it } from 'vitest';
import { Contamination, TRACE_IDS, type Traces } from '../src/contamination/Contamination.ts';
import { createRng } from '../src/core/rng.ts';
import { HeightField, START } from '../src/world/hills/HeightField.ts';
import { chooseDestination, destination, weighDestinations, type DestinationId } from '../src/world/hills/places/destinations.ts';
import { PLACES, PLACE_IDS, soil } from '../src/world/hills/places/layout.ts';

let field: HeightField;
beforeAll(() => { field = HeightField.generate(); });

describe('the places', () => {
  it('stand clear of each other, none more than a short walk from the next', () => {
    const spots = [...PLACE_IDS.map((id) => PLACES[id]), { x: 0, z: 0 }];
    spots.forEach((a, i) => {
      const d = spots.filter((_, j) => j !== i).map((b) => Math.hypot(a.x - b.x, a.z - b.z));
      expect(Math.min(...d)).toBeGreaterThan(24);
      expect(Math.min(...d)).toBeLessThan(125);
    });
  });

  it('keep the hollow with the chairs out of sight from where the player wakes up', () => {
    const { x, z } = PLACES.circle;
    expect(field.clearLine(START.x, field.height(START.x, START.z) + 1.6, START.z, x, field.height(x, z) + 1, z)).toBe(false);
  });

  it('leave the lawn alone away from them', () => {
    expect(soil(0, 60)).toEqual([0, 0]);
    expect(soil(PLACES.pond.x, PLACES.pond.z)[1]).toBe(1);
  });
});

describe('the white door', () => {
  it('never leads to a place that makes no sense yet', () => {
    const w = weighDestinations({ crossings: 0, contamination: 0, visited: new Set(), runs: 0 });
    expect([w.living, w.yellow, w.far]).toEqual([0, 0, 0]);
  });

  it('always leads somewhere, and to many places over time', () => {
    const rng = createRng(4), seen = new Set<DestinationId>();
    for (let i = 0; i < 300; i++) seen.add(chooseDestination({ crossings: i, contamination: i % 9, visited: new Set(['living', 'yellow']), runs: 2 }, field, rng).id);
    expect(seen.size).toBe(7);
    for (let i = 0; i < 40; i++) { const d = destination('far', field, rng); expect(field.slope(d.x, d.z)).toBeLessThan(0.35); }
  });
});

describe('contamination', () => {
  const make = (seed: number): { c: Contamination; last(): Traces } => {
    let kept = {} as Traces;
    return { c: new Contamination(createRng(seed), (t) => { kept = t; }), last: () => kept };
  };

  it('needs contact, counts it once, and is kept', () => {
    const { c, last } = make(1);
    c.begin({});
    for (let i = 0; i < 5000; i++) c.update(1);
    expect(c.total).toBe(0);
    c.touch('chairs');
    c.touch('chairs');
    expect(last().chairs).toBe(1);
  });

  it('spreads slowly, is never lost between runs, and has an end', () => {
    const { c, last } = make(2);
    c.begin({ melody: 1 });
    let before = c.levels.melody;
    for (let run = 0; run < 12; run++) {
      for (let i = 0; i < 600; i++) c.update(1);
      c.begin(last());
      expect(c.levels.melody).toBeGreaterThanOrEqual(before);
      before = c.levels.melody;
    }
    for (const id of TRACE_IDS) expect(c.levels[id]).toBeLessThanOrEqual(6);
    expect(before).toBe(6);
  });
});
