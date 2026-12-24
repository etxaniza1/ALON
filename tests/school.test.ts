import { describe, expect, it } from 'vitest';
import { END } from '../src/world/corridor/layout.ts';
import { ALONE, AREAS, AREA_IDS, COATS, HILL, PUPILS, ROOMS, SEATS, SPARE, STAGE, TABLES, WAYS, YOURS, areaAt, hill, inSight, into, placeOf, ring, round } from '../src/world/school/layout.ts';

describe('what is behind the last doors', () => {
  it('goes on from them, and no two rooms are in the same place', () => {
    expect(WAYS.last.x).toBe(END.x);
    expect(AREAS.foyer.z0 - END.z).toBeLessThan(0.3);
    for (const a of AREA_IDS) for (const b of AREA_IDS) if (a < b) { const p = AREAS[a], q = AREAS[b]; expect(p.x0 < q.x1 && q.x0 < p.x1 && p.z0 < q.z1 && q.z0 < p.z1).toBe(false); }
  });

  it('has a room on each side of every way through a wall', () => {
    for (const [id, w] of Object.entries(WAYS)) {
      const o = 0.4, a = w.across === 'z' ? areaAt(w.x, w.z - o) : areaAt(w.x - o, w.z), b = w.across === 'z' ? areaAt(w.x, w.z + o) : areaAt(w.x + o, w.z);
      if (id === 'last') expect(b).toBe('foyer'); else { expect(a).not.toBeNull(); expect(b).not.toBeNull(); expect(a).not.toBe(b); }
    }
  });

  it('sees the hill from the gallery and nothing through a wall', () => {
    expect(inSight(-45, 47, HILL.x, HILL.z)).toBe(true);
    expect(inSight(-60, 52, HILL.x, HILL.z)).toBe(false);
    expect(inSight(-45, 41, STAGE.x, 55)).toBe(false);
  });

  it('has the hill below the panes at the walls, and gentle enough to climb', () => {
    const { yard: y } = AREAS;
    for (let x = y.x0; x <= y.x1; x += 0.4) for (const z of [y.z0, y.z1]) expect(Math.abs(hill(x, z))).toBeLessThan(0.2);
    for (let x = y.x0; x < y.x1; x += 0.3) for (let z = y.z0; z < y.z1; z += 0.3) expect(Math.hypot(hill(x + 0.1, z) - hill(x, z), hill(x, z + 0.1) - hill(x, z)) / 0.1).toBeLessThan(1);
    expect(hill(HILL.x, HILL.z)).toBeGreaterThan(1.2);
  });

  it('goes all the way round', () => {
    for (let u = 0; u < 1; u += 0.04) { const p = ring(u), id = areaAt(p.x, p.z); expect(id && placeOf(id)).toBe('gallery'); expect(round(p.x, p.z)).toBeCloseTo(u, 2); }
    expect(round(-45, 41)).toBeNull();
  });

  it('has everything in its room', () => {
    const where: [string, readonly { x: number; z: number }[]][] = [['class', [...PUPILS, SPARE]], ['canteen', [...TABLES, YOURS]], ['hall', [...SEATS, ALONE]]];
    for (const [id, all] of where) for (const p of all) expect(areaAt(p.x, p.z)).toBe(id);
    expect(SEATS.every((s) => s.x < STAGE.x - 1)).toBe(true);
    expect(ALONE.x).toBeGreaterThan(STAGE.x);
    expect(new Set(COATS.map((c) => `${c.x} ${c.z}`)).size).toBe(COATS.length);
  });

  it('draws what is in a room whenever there is a line to it', () => {
    let n = 0, lines = 0, missed = 0;
    const random = (): number => { const v = Math.sin(++n * 127.1) * 43758.5453; return v - Math.floor(v); };
    const within = (id: keyof typeof AREAS): [number, number] => { const a = AREAS[id]; return [a.x0 + 0.3 + random() * (a.x1 - a.x0 - 0.6), a.z0 + 0.3 + random() * (a.z1 - a.z0 - 0.6)]; };
    for (const id of ROOMS) for (const from of AREA_IDS) for (let i = 0; i < 400; i++) {
      const [x, z] = within(from), [tx, tz] = within(id);
      if (!inSight(x, z, tx, tz)) continue;
      lines++;
      if (!into(id, x, z)) missed++;
    }
    expect(lines).toBeGreaterThan(500);
    expect(missed).toBe(0);
    expect(into('canteen', -60, 54.5)).toBe(false);
    expect(into('class', -28, 60)).toBe(false);
  });
});
