import { describe, expect, it } from 'vitest';
import { buildClimb } from '../tools/models/climb.ts';
import { DOWN } from '../src/world/lab/layout.ts';
import { CLIMB, GROUND, LANDING, MOUTH, PIT, ROW, SPAN, floorHeight, inSight, inStairs, nearest, swell, tree, treesNear } from '../src/world/forest/layout.ts';

describe('the wood', () => {
  it('is the same again after a whole wood', () => {
    for (const [i, j] of [[0, 0], [7, -3], [-12, 15]] as const) {
      const a = tree(i, j), b = tree(i + SPAN / ROW, j - SPAN / ROW);
      expect(a === null).toBe(b === null);
      if (a && b) { expect(b.x - a.x).toBeCloseTo(SPAN); expect(b.z - a.z).toBeCloseTo(-SPAN); expect(b.r).toBe(a.r); }
      expect(swell(MOUTH.x + 31 + SPAN, MOUTH.z + 40)).toBeCloseTo(swell(MOUTH.x + 31, MOUTH.z + 40));
    }
    expect(nearest(MOUTH.x + SPAN, MOUTH.x)).toBeCloseTo(MOUTH.x);
  });
  it('keeps every tree out of the stairs, and room to walk between them', () => {
    const all = treesNear(MOUTH.x, MOUTH.z, 70);
    expect(all.length).toBeGreaterThan(500);
    for (const t of all) {
      expect(t.x > PIT.x0 - t.r - 0.3 && t.x < PIT.x1 + t.r + 0.3 && t.z > PIT.z0 - 0.5 && t.z < PIT.z1 + 1).toBe(false);
      for (const u of treesNear(t.x, t.z, 3.9)) expect(u).toEqual(t);
    }
  });
  it('has stairs that go from one floor to the other', () => {
    const z = 4, x = MOUTH.x;
    expect(floorHeight(-43.2, z)).toBeCloseTo(DOWN);
    expect(floorHeight(x, z)).toBeCloseTo(LANDING);
    expect(floorHeight(x, CLIMB.top - 0.01)).toBeCloseTo(GROUND, 1);
    expect(floorHeight(x, CLIMB.top + 0.5)).toBeCloseTo(GROUND);
    expect(inStairs(x, 7)).toBe(true);
    expect(inStairs(x, CLIMB.top + 1)).toBe(false);
    for (let k = 0; k < 40; k++) expect(Math.abs(floorHeight(x, 4 + k * 0.15) - floorHeight(x, 4 + (k + 1) * 0.15))).toBeLessThan(0.12);
  });
  it('has stairs without a hole in them', () => {
    const { position: p, index } = buildClimb()[0]!.mesh, up: number[][] = [];
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3] as const;
      if (Math.abs(p[a + 1]! - p[b + 1]!) + Math.abs(p[b + 1]! - p[c + 1]!) < 1e-6) up.push([p[a]!, p[a + 2]!, p[b]!, p[b + 2]!, p[c]!, p[c + 2]!, p[a + 1]!]);
    }
    const floor = (x: number, z: number): boolean => up.some(([ax, az, bx, bz, cx, cz, y]) => {
      const s = (x0: number, z0: number, x1: number, z1: number): number => Math.sign((x1 - x0) * (z - z0) - (z1 - z0) * (x - x0)), k = [s(ax!, az!, bx!, bz!), s(bx!, bz!, cx!, cz!), s(cx!, cz!, ax!, az!)];
      return Math.abs(k[0]! + k[1]! + k[2]!) >= 2 && Math.abs(y! - floorHeight(x, z)) < 0.2;
    }), holes: string[] = [];
    for (let x = -43.31; x > MOUTH.x; x -= 0.05) if (!floor(x, 4.013)) holes.push(`x ${x.toFixed(2)}`);
    for (let z = 4.013; z < CLIMB.top - 0.01; z += 0.05) if (!floor(MOUTH.x + 0.0131, z)) holes.push(`z ${z.toFixed(2)}`);
    expect(holes).toEqual([]);
  });
  it('is seen along its rows and not through its trees', () => {
    const t = treesNear(MOUTH.x, MOUTH.z + 30, 6)[0]!;
    expect(inSight(t.x - 2, t.z, t.x + 2, t.z)).toBe(false);
    expect(inSight(MOUTH.x, MOUTH.z + 2, MOUTH.x, MOUTH.z + 60)).toBe(true);
  });
});
