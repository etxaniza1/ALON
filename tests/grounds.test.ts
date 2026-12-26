import { describe, expect, it } from 'vitest';
import { MOUTH, PLACES, placeX, placeZ, swell } from '../src/world/forest/layout.ts';
import { BANK, PASS, bank, inPass } from '../src/world/passage.ts';
import { BLOCKS, EXIT, HUB, LOW, REACH, ROAD, SNAGS, SPAN, clearBetween, foldX, fromExit, fromRoad, fromSchool, outside, plain } from '../src/world/school/grounds.ts';
import { AREAS, AREA_IDS, MAIN } from '../src/world/school/layout.ts';

describe('the way under the bank', () => {
  it('shows neither end from its middle, where one world is exchanged for the other', () => {
    const seen = (ax: number, az: number, bx: number, bz: number): boolean => { for (let k = 0; k <= 400; k++) if (inPass(ax + ((bx - ax) * k) / 400, az + ((bz - az) * k) / 400) === null) return false; return true; };
    for (let x = -PASS.half; x <= PASS.half; x += 0.1) for (let z = -0.3; z <= 0.3; z += 0.1) for (const s of [-1, 1]) for (let o = -PASS.half; o <= PASS.half; o += 0.1) expect(seen(x, z, s * PASS.end, s * PASS.off + o)).toBe(false);
  });
  it('has earth over all of it that is built, and stands on level ground in the wood', () => {
    for (let x = -PASS.end; x <= PASS.stub; x += 0.2) for (let z = -PASS.off - PASS.half; z <= PASS.off + PASS.half; z += 0.2) if (inPass(x, z) !== null) { expect(bank(x, z, -1)).toBeGreaterThan(PASS.h + 0.5); expect(bank(-x, -z, 1)).toBeGreaterThan(PASS.h + 0.5); }
    const y = swell(placeX('way'), placeZ('way'));
    for (let x = -8; x <= BANK.x1 + 4; x += 1) for (let z = -9; z <= 9; z += 1) expect(Math.abs(swell(placeX('way') + x, placeZ('way') + z) - y)).toBeLessThan(0.06);
    expect(Math.hypot(PLACES.way.x - PLACES.burnt.x, PLACES.way.z - PLACES.burnt.z)).toBeGreaterThan(PLACES.way.r + PLACES.burnt.r);
    expect(placeZ('way') - MOUTH.z).toBeGreaterThan(-128);
  });
});

describe('the plain round the school', () => {
  it('has the school out of sight where it begins again', () => {
    for (let t = -SPAN / 2; t <= SPAN / 2; t += 5) for (const s of [-1, 1]) { expect(fromSchool(HUB.x + (s * SPAN) / 2, HUB.z + t)).toBeGreaterThan(REACH - 16); expect(fromSchool(HUB.x + t, HUB.z + (s * SPAN) / 2)).toBeGreaterThan(REACH - 16); }
    expect(plain(HUB.x + 190, 12)).toBeCloseTo(plain(HUB.x + 190 - SPAN, 12));
    expect(foldX(EXIT.x + SPAN)).toBeCloseTo(EXIT.x);
  });
  it('is under the floor of the school and level along the road, and gentle elsewhere', () => {
    for (const id of AREA_IDS) { const a = AREAS[id]; for (const x of [a.x0, a.x1]) for (const z of [a.z0, a.z1]) { expect(plain(x, z)).toBeCloseTo(LOW, 2); expect(outside(x, z)).toBe(false); } }
    for (let x = ROAD.x0; x < ROAD.x1; x += 2) expect(plain(x, ROAD.z)).toBeCloseTo(LOW, 1);
    for (let x = -260; x < 178; x += 7) for (let z = -160; z < 270; z += 7) expect(Math.hypot(plain(x + 1, z) - plain(x, z), plain(x, z + 1) - plain(x, z))).toBeLessThan(0.35);
  });
  it('has its trees in nobody\'s way', () => {
    expect(SNAGS.length).toBeGreaterThan(40);
    for (const t of SNAGS) { expect(fromSchool(t.x, t.z)).toBeGreaterThan(5); expect(fromRoad(t.x, t.z)).toBeGreaterThan(3); expect(fromExit(t.x, t.z)).toBeGreaterThan(14); }
  });
  it('is seen from the school, and the school from it, where there is something to look through', () => {
    expect(clearBetween(-100, 41.4, -60, 41.4, false)).toBe(true);
    expect(clearBetween(-60, 41.4, -46, 41.4, false)).toBe(false);
    expect(clearBetween(-60, 41.4, -46, 41.4, true)).toBe(true);
    expect(clearBetween(-75, 51.3, -62, 51.3, false)).toBe(true);
    expect(clearBetween(-75, 60, -10, 60, false)).toBe(false);
    expect(BLOCKS.foyer.x0).toBeLessThan(AREAS.foyer.x0);
    expect(MAIN.z).toBe(ROAD.z);
  });
});
