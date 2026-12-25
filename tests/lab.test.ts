import { describe, expect, it } from 'vitest';
import { LEGS } from '../src/world/corridor/layout.ts';
import { AREAS, CELL, CELLS, DOWN, LAMPS, PORT, STAIRS, SUITS, TUBES, WAYS, areaAt, cellAt, floorHeight, inSight } from '../src/world/lab/layout.ts';

type Id = keyof typeof AREAS;
const ids = Object.keys(AREAS) as Id[];

describe('what is under the cellar', () => {
  it('goes on from the passage, and no two rooms are in the same place', () => {
    expect(areaAt(-7.6, 5.2)).toBe('stairs');
    expect(AREAS.stairs.x1).toBeLessThanOrEqual(LEGS.bend.from[0]);
    for (const a of ids) for (const b of ids) if (a < b) { const p = AREAS[a], q = AREAS[b]; expect(p.x0 < q.x1 && q.x0 < p.x1 && p.z0 < q.z1 && q.z0 < p.z1).toBe(false); }
  });

  it('goes down evenly, and stays down', () => {
    expect(floorHeight(STAIRS.from + 0.1, 5.2)).toBeCloseTo(0);
    let before = 0;
    for (let x = STAIRS.from; x > STAIRS.to; x -= 0.1) { const y = floorHeight(x, 5.2); expect(before - y).toBeLessThan(0.1); expect(y).toBeLessThanOrEqual(before); before = y; }
    for (const s of SUITS) expect(floorHeight(CELLS[s].x, -1)).toBe(DOWN);
  });

  it('has a room on each side of every door', () => {
    for (const w of Object.values(WAYS)) { const a = areaAt(w.x - 0.5, w.z), b = areaAt(w.x + 0.5, w.z); expect(a).not.toBeNull(); expect(b).not.toBeNull(); expect(a).not.toBe(b); }
  });

  it('has a cell for each suit, and nothing seen from one to another', () => {
    for (const s of SUITS) { expect(cellAt(CELLS[s].x, -1)).toBe(s); expect(inSight(CELLS[s].x, -0.5, CELLS[s].x, 3.5)).toBe(true); }
    expect(inSight(CELLS.hearts.x, -1.5, CELLS.spades.x, -1.5)).toBe(false);
    expect(inSight(-9, 5.2, CELLS.spades.x, 0)).toBe(false);
  });

  it('has the machine outside, looking in, and its lamps in their rooms', () => {
    expect(Math.abs(PORT.x)).toBeLessThan(CELL.front);
    for (const t of TUBES) expect(areaAt(t.x, t.z)).toBe('hall');
    LAMPS.forEach((l, i) => expect(areaAt(l.x, l.z, 0.01)).toBe(i < 2 ? 'stairs' : 'watch'));
  });
});
