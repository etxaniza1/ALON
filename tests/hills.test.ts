import { beforeAll, describe, expect, it } from 'vitest';
import { HeightField, START, WORLD_SIZE, nearestImage } from '../src/world/hills/HeightField.ts';
import { CLIMB, HOUSE, ROOMS, STAIRS, WAY_ON, WINDOWS, climbHeight, rampHeight, roomAt, soil, underHouse } from '../src/world/hills/houseSite.ts';
import { AREAS, CELLS, SUITS } from '../src/world/lab/layout.ts';
import { CHAIR, LABELLED, POSTS, SIGN, SPACING, STAKES, VENTS, postAt, stakeAt, worn } from '../src/world/hills/hints/layout.ts';
import { SITE, burrowFloor, moundHeight } from '../src/world/hills/site.ts';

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
    expect(field.clearLine(START.x, eye, START.z, 0, SITE.base + 0.6, 5)).toBe(true);
  });

  it('lie level all round the house, and are only open under it', () => {
    for (let a = 0; a < 6.28; a += 0.3) expect(field.height(Math.cos(a) * 12, Math.sin(a) * 12)).toBeCloseTo(SITE.base, 2);
    expect(underHouse(2.5, -4.5)).toBe(true);
    expect(underHouse(0.5, 4.5)).toBe(false);
  });

  it('have no soil of the house away from the house', () => {
    for (let a = 0; a < 6.28; a += 0.2) for (const r of [9, 40, 120, 200]) expect(soil(Math.cos(a) * r, Math.sin(a) * r)).toEqual([0, 0]);
  });
});

describe('the house', () => {
  it('knows its rooms, and its cellar from its garden', () => {
    const upstairs = ['landing', 'bedroom', 'bathroom', 'long', 'climb'];
    for (const [id, [x0, x1, z0, z1]] of Object.entries(ROOMS)) expect(roomAt((x0 + x1) / 2, id === 'cellar' ? -1 : upstairs.includes(id) ? HOUSE.upper + 1 : id === 'stairs' ? 0 : 1, id === 'long' || id === 'hall' ? (z0 + z1) / 2 + 0.01 : (z0 + z1) / 2)).toBe(id);
    expect(roomAt(0, 1, 5)).toBeNull();
    expect(roomAt(0, 0, 18)).toBeNull();
  });

  it('has its stairs, its cellar and the way on below the grass', () => {
    expect(rampHeight(0)).toBe(HOUSE.floor);
    expect(rampHeight(5)).toBe(HOUSE.cellar);
    let steepest = 0;
    for (let x = 0; x < 5; x += 0.05) steepest = Math.max(steepest, (rampHeight(x) - rampHeight(x + 0.05)) / 0.05);
    expect(Math.atan(steepest)).toBeLessThan((45 * Math.PI) / 180);
    expect(HOUSE.cellar + 2.2).toBeLessThan(-0.2);
    expect(roomAt(WAY_ON.x + 0.05, HOUSE.cellar + 0.5, WAY_ON.z)).toBe('cellar');
  });

  it('has a way up over the way down, with room for a head between them', () => {
    expect(climbHeight(STAIRS.to + 0.9)).toBe(HOUSE.floor);
    expect(climbHeight(0.8)).toBeCloseTo(HOUSE.upper, 6);
    expect(Math.atan((HOUSE.upper - HOUSE.floor) / (CLIMB.from - CLIMB.to))).toBeLessThan((45 * Math.PI) / 180);
    for (let x = 1; x < 5.1; x += 0.05) {
      expect(Math.max(HOUSE.floor - 0.25, climbHeight(x) - 0.36) - rampHeight(x)).toBeGreaterThan(2);
      expect(roomAt(x, climbHeight(x) + 0.05, -4.4)).toBe('climb');
      expect(roomAt(x, rampHeight(x) + 0.05, -4.4)).toBe('stairs');
    }
  });

  it('has windows clear of its corners and under its eaves', () => {
    for (const w of WINDOWS) {
      const long = w.side === 'front' || w.side === 'back' ? HOUSE.x : w.at > 0 ? HOUSE.front : -HOUSE.back;
      expect(Math.abs(w.at) + w.half).toBeLessThan(long - 0.4);
      expect(w.y1).toBeLessThan(w.y0 > HOUSE.upper ? HOUSE.upperTop : HOUSE.ceiling);
    }
  });
});

describe('what is to be found round the house', () => {
  it('has a line of posts that closes on itself', () => {
    expect(POSTS * SPACING).toBe(WORLD_SIZE);
    const x = Array.from({ length: POSTS }, (_, i) => postAt(i).x).sort((a, b) => a - b);
    x.forEach((v, i) => { if (i) expect(v - x[i - 1]!).toBeCloseTo(SPACING, 6); });
  });

  it('leaves the way open from where they wake up to the house', () => {
    for (let t = 0; t <= 1; t += 0.01) for (let i = 0; i < STAKES.n; i++) { const p = stakeAt(i); expect(Math.hypot(START.x * (1 - t) - p.x, START.z * (1 - t) - p.z)).toBeGreaterThan(1.2); }
    expect(LABELLED).toBeLessThan(STAKES.n);
  });

  it('has a vent over each of the four rooms down there', () => {
    expect(VENTS.map((v) => v.suit)).toEqual([...SUITS]);
    for (const v of VENTS) {
      expect(v.x - WAY_ON.x).toBeCloseTo(CELLS[v.suit].x, 6);
      expect(v.z - WAY_ON.z).toBeGreaterThan(AREAS[v.suit].z0);
      expect(v.z - WAY_ON.z).toBeLessThan(AREAS[v.suit].z1);
      // Out in the grass, and not under the house.
      expect(Math.abs(v.x) > HOUSE.x + 0.6 || Math.abs(v.z) > HOUSE.front + 0.6).toBe(true);
    }
  });

  it('wears the grass only there', () => {
    expect(worn(CHAIR.x, CHAIR.z)[0]).toBe(1);
    for (const [x, z] of [[SIGN.x, SIGN.z - 8], [60, 60], [-80, 30]] as const) expect(worn(x, z)).toEqual([0, 0]);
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

it('nearestImage picks the closest copy of a place', () => {
  expect(nearestImage(100, 0)).toBe(100);
  expect(nearestImage(100, 1500)).toBe(100 + WORLD_SIZE);
  expect(nearestImage(100, -1500)).toBe(100 - WORLD_SIZE);
});
