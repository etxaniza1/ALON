import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config/gameConfig.ts';
import { LEGS } from '../src/world/corridor/layout.ts';
import { AREAS, BASIN, BELONGS, CELL, CELLS, DEEP_LAMPS, DEEP_TUBES, DOWN, FALL, FAR_LAMPS, FAR_TUBES, FINDER, FLIGHT, FLOODS, FORT, FRONT, GLASS, HATCH, HOLLOW, HOME_LAMPS, HOME_TUBES, HORSES, LAMPS, LEVELS, LONE, LONG, OWN_LAMPS, OWN_TUBES, PIT, PLACES, RING, SEEKERS, SHORES, SLIDES, STAIRS, STEPS, STOOD, SUITS, TANK, TOWER, TUBES, WATCHERS, WAYS, WHEELS, areaAt, floorHeight, floorOf, inSight, playAt, tankAt } from '../src/world/lab/layout.ts';
import { answer, won } from '../src/world/lab/noughts.ts';

type Id = keyof typeof AREAS;
const ids = Object.keys(AREAS) as Id[];

describe('the one who plays against one', () => {
  it('never loses, whatever is drawn', () => {
    const play = (cells: number[]): void => {
      for (let i = 0; i < 9; i++) {
        if (cells[i]) continue;
        const c = [...cells]; c[i] = 1;
        expect(won(c)).not.toBe(1);
        if (c.every(Boolean)) continue;
        const a = answer(c); expect(c[a]).toBe(0); c[a] = 2;
        if (!won(c) && !c.every(Boolean)) play(c);
      }
    };
    play([0, 0, 0, 0, 2, 0, 0, 0, 0]);
  });
  it('takes what is there to be won', () => { expect(answer([2, 2, 0, 1, 1, 0, 0, 0, 0])).toBe(2); expect(answer([1, 1, 0, 0, 2, 0, 0, 0, 0])).toBe(2); });
});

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
    for (const s of SUITS) expect(floorHeight(CELLS[s].x, 29)).toBe(HOLLOW);
    for (const [x, z] of [[-13, 11], [-3, 12], [-8, 17.5], [-14, 20], [0, 20], [3, 17]] as const) expect(floorHeight(x, z)).toBe(DOWN);
  });

  it('has a room on each side of every door', () => {
    for (const w of Object.values(WAYS)) { const [dx, dz] = w.across === 'x' ? [0.5, 0] : [0, 0.5], a = areaAt(w.x - dx, w.z - dz), b = areaAt(w.x + dx, w.z + dz); expect(a).not.toBeNull(); expect(b).not.toBeNull(); expect(a).not.toBe(b); }
  });

  it('has a room for each suit, and nothing seen from one to another', () => {
    for (const s of SUITS) { expect(areaAt(CELLS[s].x, 29)).toBe(s); expect(inSight(CELLS[s].x, 29, CELLS[s].x, 23)).toBe(true); expect(inSight(CELLS[s].x, 29, CELLS[s].x, 35)).toBe(true); }
    expect(inSight(CELLS.hearts.x, 29, CELLS.spades.x, 29)).toBe(false);
    expect(inSight(CELLS.hearts.x, 37, CELLS.clubs.x, 28)).toBe(false);
  });

  it('is a plain corridor to the way out, with the way to where they lived behind it', () => {
    for (const z of [2.8, 1, -2]) for (let x = AREAS.hall.x0; x < AREAS.hall.x1; x += 0.5) expect(areaAt(x, z)).toBeNull();
    for (const [w, a, b] of [['home', 'ward', 'mess'], ['pass', 'mess', 'kitchen'], ['play', 'lane', 'play'], ['bath', 'play', 'bath']] as const) { expect(areaAt(WAYS[w].x - 0.5, WAYS[w].z)).toBe(a); expect(areaAt(WAYS[w].x + 0.5, WAYS[w].z)).toBe(b); }
    for (const l of [...HOME_LAMPS, ...HOME_TUBES]) { const id = areaAt(l.x, l.z, 0.01); expect(id).not.toBeNull(); expect(floorOf(id!) + l.y).toBeLessThanOrEqual(AREAS[id!].top + 1e-6); }
    expect(PLACES.length).toBe(SUITS.length + 1);
  });

  it('is as large as what it is for: a park to play in, and rooms one can walk about in', () => {
    const size = (id: Id): number => (AREAS[id].x1 - AREAS[id].x0) * (AREAS[id].z1 - AREAS[id].z0);
    expect(size('play')).toBeGreaterThan(400); expect(size('mess')).toBeGreaterThan(80); expect(size('kitchen')).toBeGreaterThan(80); expect(size('bath')).toBeGreaterThan(60);
    for (const s of SUITS) expect(size(s)).toBeGreaterThan(36);
  });

  it('goes down to where they played by its steps, and there is somebody to look through the wall at', () => {
    const z = (STEPS.z0 + STEPS.z1) / 2; let before = playAt(STEPS.landing.x1 - 0.1, z); expect(before).toBe(DOWN);
    for (let x = STEPS.landing.x1; x < 10; x += 0.05) { const y = playAt(x, z); expect(before - y).toBeLessThan(STEPS.rise + 1e-6); expect(y).toBeLessThanOrEqual(before); before = y; }
    expect(before).toBe(HOLLOW);
    for (const q of Object.values(SLIDES)) { expect(areaAt(q.from[0], q.from[2])).toBe('play'); expect(areaAt(q.to[0], q.to[2])).toBe('play'); expect(q.from[1]).toBeGreaterThan(q.to[1] + 1); }
    for (const h of HORSES) expect(areaAt(h.x, h.z)).toBe('play');
    expect(HOLLOW + FORT.y + 1.8).toBeLessThan(AREAS.play.top); expect(FORT.count * FORT.rise).toBeCloseTo(FORT.y);
    expect(inSight(HATCH.x - 1, HATCH.z, HATCH.x + 1, HATCH.z)).toBe(true); expect(inSight(HATCH.x - 1, HATCH.z + 1.5, HATCH.x + 1, HATCH.z + 1.5)).toBe(false);
  });

  it('has something of each of them somewhere else, within reach, and a place for it in their own room', () => {
    for (const s of SUITS) {
      const { left, home } = BELONGS[s], from = areaAt(left.x, left.z, 0.02);
      expect(areaAt(home.x, home.z, 0.02)).toBe(s); expect(from).not.toBeNull(); expect(from).not.toBe(s);
      for (const at of [left, home]) expect(at.y).toBeLessThan(1.9);
    }
    expect(CELL.h).toBeGreaterThan(2);
  });

  it('has a way round what has come down, past the beds, the hole and the papers', () => {
    expect(FALL.x + FALL.half).toBeLessThan(WAYS.ward.x - WAYS.ward.half);
    expect(FALL.x - FALL.half).toBeGreaterThan(WAYS.back.x + WAYS.back.half);
    for (const [w, a, b] of [['ward', 'hall', 'ward'], ['gallery', 'ward', 'gallery'], ['archive', 'archive', 'gallery'], ['back', 'hall', 'archive'], ['ring', 'pit', 'ring']] as const) { expect(areaAt(WAYS[w].x, WAYS[w].z - 0.5)).toBe(a); expect(areaAt(WAYS[w].x, WAYS[w].z + 0.5)).toBe(b); }
  });

  it('has stairs into the hole that end on its floor, and all that hangs there in it', () => {
    expect(floorHeight(-21.7, 13)).toBe(DOWN);
    let before = DOWN;
    for (let z = 13.8; z < 22.3; z += 0.1) { const y = floorHeight(-21.7, z); expect(before - y).toBeLessThan(FLIGHT.rise + 1e-6); expect(y).toBeLessThanOrEqual(before); before = y; }
    expect(before).toBeCloseTo(PIT);
    expect(floorHeight(-28, 14)).toBe(PIT); expect(floorHeight(-28, 13.7)).toBe(DOWN); expect(areaAt(RING.x, RING.z)).toBe('ring');
    for (const l of [...DEEP_LAMPS, ...DEEP_TUBES]) expect(areaAt(l.x, l.z, 0.01)).not.toBeNull();
  });

  it('has every lamp, tube and needle of the lower half in a room of it', () => {
    for (const l of [...FAR_LAMPS, ...FAR_TUBES]) { const id = areaAt(l.x, l.z, 0.01); expect(id).not.toBeNull(); expect(l.y).toBeGreaterThan(AREAS[id!].y); expect(l.y).toBeLessThan(AREAS[id!].top); }
    for (const n of SEEKERS) expect(areaAt(n.x + Math.sin(n.yaw) * 0.3, n.z + Math.cos(n.yaw) * 0.3)).not.toBeNull();
    expect(areaAt(FINDER.x, FINDER.z)).toBe('nave'); expect(FINDER.y - 2.7 * Math.sin(0.85)).toBeGreaterThan(PIT + 1);
  });

  it('lets one down into the tank rest by rest, each wheel out of the water once the one before has been turned', () => {
    let before: number = PIT;
    for (let x: number = TANK.ledge; x > AREAS.tank.x0; x -= 0.05) { const y = tankAt(x, TANK.z + 0.5); expect(before - y).toBeLessThan(TANK.rise + 1e-6); expect(y).toBeLessThanOrEqual(before); before = y; }
    expect(before).toBeCloseTo(BASIN);
    WHEELS.forEach((w, i) => {
      const floor = tankAt(w.x, w.z - Math.cos(w.yaw) * -0.4);
      expect(w.y - floor).toBeCloseTo(1.15); expect(floor).toBeGreaterThan(LEVELS[i]!);
      // On this side of where the water begins with so many turned, and beyond where it began before.
      if (w.x < TANK.ledge) { expect(w.x).toBeGreaterThan(SHORES[i]!); expect(w.x).toBeLessThan(SHORES[i - 1]!); }
    });
    expect(LEVELS[3]).toBeLessThan(BASIN);
  });

  it('shows nothing of one room of the lower half from another but through its ways', () => {
    expect(inSight(-28, 17.6, -40, 17.6)).toBe(true); expect(inSight(-28, 20.4, -40, 20.4)).toBe(false);
    expect(inSight(-42, 22, -58, 21)).toBe(true); expect(inSight(-42, 30, -58, 26)).toBe(false);
    expect(inSight(-30, 36.9, -24, 36.9)).toBe(true); expect(inSight(-7, 30, -7, 36)).toBe(true); expect(inSight(-20, 27, -7, 24)).toBe(false);
  });

  it('has more behind the last cell than in all the others: a great room, a passage and somewhere to play', () => {
    const own = ['cloak', 'trial', 'booth', 'drop', 'work', 'long', 'still', 'nest'] as const, size = (id: Id): number => (AREAS[id].x1 - AREAS[id].x0) * (AREAS[id].z1 - AREAS[id].z0);
    expect(own.reduce((n, id) => n + size(id), 0)).toBeGreaterThan(900);
    for (const id of own) expect(floorHeight((AREAS[id].x0 + AREAS[id].x1) / 2, (AREAS[id].z0 + AREAS[id].z1) / 2)).toBe(PIT);
    for (const l of [...OWN_LAMPS, ...OWN_TUBES, ...FLOODS]) { const id = areaAt(l.x, l.z, 0.01); expect(own).toContain(id); expect(PIT + l.y).toBeLessThanOrEqual(AREAS[id!].top + 1e-6); }
    expect(areaAt(LONE.x, LONE.z)).toBe('still'); expect(areaAt(TOWER.x, TOWER.z)).toBe('drop'); expect(PIT + TOWER.top).toBeLessThan(AREAS.drop.top); expect(areaAt(FRONT.x, FRONT.z)).toBe('trial');
  });

  it('has those who looked where they could see whoever sat there, and nothing else seen from it', () => {
    expect(areaAt(STOOD.x, STOOD.z)).toBe('trial');
    for (const w of WATCHERS) { expect(areaAt(w.x, w.z)).toBe('booth'); expect(inSight(STOOD.x, STOOD.z, w.x, w.z)).toBe(true); }
    expect(inSight(GLASS.x - GLASS.half - 0.4, GLASS.z + 1, GLASS.x - GLASS.half - 0.4, GLASS.z - 1)).toBe(false);
  });

  it('has a passage that is the same again and again, with room behind its end wherever that is', () => {
    const { long } = AREAS;
    expect(long.x1 - long.x0).toBeGreaterThan(5 * LONG.every);
    // As far off as it goes there is still room for its door to open.
    expect(LONG.end - CONFIG.trial.long.most - long.x0).toBeGreaterThan(1.25);
    // And as near as it comes it is not nearer than it was built by more than the rest of one of those lengths.
    expect(LONG.every).toBeGreaterThan(CONFIG.trial.long.most); expect(CONFIG.trial.long.from).toBeLessThan(long.x1 - LONG.every);
    expect(inSight(long.x1 + 2, WAYS.long.z, WAYS.still.x - 1, WAYS.still.z)).toBe(true);
  });

  it('has its lamps in their rooms', () => {
    for (const t of TUBES) expect(areaAt(t.x, t.z)).toBe('hall');
    LAMPS.forEach((l, i) => expect(areaAt(l.x, l.z, 0.01)).toBe(i < 2 ? 'stairs' : 'watch'));
  });
});
