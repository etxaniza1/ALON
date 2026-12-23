import { beforeAll, describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng.ts';
import { findVantage } from '../src/entities/wanderer/vantage.ts';
import { HeightField, START, WORLD_SIZE, nearestImage } from '../src/world/hills/HeightField.ts';
import { SITE, burrowFloor, inTerrainHole, moundHeight } from '../src/world/hills/site.ts';

let field: HeightField;
beforeAll(() => { field = HeightField.generate(); });

describe('the hills', () => {
  it('repeat seamlessly in both directions', () => {
    for (const [x, z] of [[1024.4, 300.2], [-1023.7, 12], [500.5, -1024]] as const) {
      expect(field.height(x + WORLD_SIZE, z)).toBeCloseTo(field.height(x, z), 4);
      expect(field.height(x, z - WORLD_SIZE)).toBeCloseTo(field.height(x, z), 4);
    }
  });

  it('can be walked almost everywhere', () => {
    let steep = 0, n = 0;
    for (let x = -1000; x < 1000; x += 13) for (let z = -1000; z < 1000; z += 13) { n++; if (field.slope(x, z) > 1.1) steep++; }
    expect(steep / n).toBeLessThan(0.002);
  });

  it('show the front door from where the player wakes up', () => {
    const eye = field.height(START.x, START.z) + 1.6;
    expect(field.clearLine(START.x, eye, START.z, 0, SITE.base + 0.6, 10.5)).toBe(true);
  });

  it('lie level at the doorstep and open only under the porch', () => {
    expect(field.height(0, 10.5)).toBeCloseTo(SITE.base, 2);
    expect(inTerrainHole(0, 8)).toBe(true);
    expect(inTerrainHole(0, 0)).toBe(false);
    expect(inTerrainHole(4, 8)).toBe(false);
  });
});

describe('the burrow', () => {
  it('is covered by the mound wherever there is a room', () => {
    for (const [x, z, r] of [[0, -0.8, 4.4], [7.5, -1.6, 2.7], [-7.6, -2.4, 2.7], [-2.9, -7.6, 1.6]] as const)
      for (let a = 0; a < 6.28; a += 0.4)
        expect(moundHeight(x + Math.cos(a) * r, z + Math.sin(a) * r)).toBeGreaterThan(0.2);
    expect(moundHeight(0, -0.8)).toBeGreaterThan(SITE.floorY + 3.1 + 0.5);
  });

  it('has a floor without steps', () => {
    for (let z = -9; z < 9; z += 0.05) expect(Math.abs(burrowFloor(z + 0.05) - burrowFloor(z))).toBeLessThan(0.03);
  });
});

describe('vantage points', () => {
  it('are in range, in sight, and never where the player is looking', () => {
    const eye = { x: START.x, y: field.height(START.x, START.z) + 1.6, z: START.z };
    let found = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const spot = findVantage(field, createRng(seed), { eye, min: 78, max: 175, height: 3.3, reject: (_x, _y, z) => z < eye.z });
      if (!spot) continue;
      found++;
      const d = Math.hypot(spot.x - eye.x, spot.z - eye.z);
      expect(d).toBeGreaterThanOrEqual(77.9);
      expect(d).toBeLessThanOrEqual(175.1);
      expect(spot.z).toBeGreaterThan(eye.z);
      expect(field.clearLine(eye.x, eye.y, eye.z, spot.x, spot.y + 2.7, spot.z)).toBe(true);
    }
    expect(found).toBeGreaterThan(30);
  });
});

it('nearestImage picks the closest copy of a place', () => {
  expect(nearestImage(100, 0)).toBe(100);
  expect(nearestImage(100, 1500)).toBe(100 + WORLD_SIZE);
  expect(nearestImage(100, -1500)).toBe(100 - WORLD_SIZE);
});
