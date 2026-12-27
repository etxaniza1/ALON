import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config/gameConfig.ts';
import { AREAS, PUPILS, STAGE, UP, areaAt, floorOf, isLane } from '../src/world/school/layout.ts';
import { CAME, HIDE, HIDES, NEST, WENT, from } from '../src/world/school/hides.ts';
import { PANED, POSTS, SPOTS, open, plainly, route, type Spot } from '../src/world/school/paths.ts';

const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('the ways about the school', () => {
  it('stand on a floor, and not in the furniture', () => {
    for (const s of SPOTS) {
      const id = areaAt(s.x, s.z, 0, s.y);
      expect(id, `${s.x} ${s.z} ${s.y}`).not.toBeNull();
      expect(Math.abs(floorOf(s.x, s.z, s.y + 0.3) - s.y), `${s.x} ${s.z} ${s.y}`).toBeLessThan(isLane(id) ? 0.4 : 1.4);
      for (const p of POSTS) if ((p.up ?? false) === s.y > 3.9) expect(far({ ...p, y: 0 }, s), `${s.x} ${s.z}`).toBeGreaterThan(p.r);
    }
  });
  it('lead from anywhere to anywhere else, on both floors', () => {
    for (const a of SPOTS) for (const b of SPOTS) if (a !== b) expect(route(a, b).length, `${a.x} ${a.z} ${a.y} to ${b.x} ${b.z} ${b.y}`).toBeGreaterThan(0);
  });
  it('do so too for whoever is not quite on the floor', () => {
    for (const y of [UP - 0.1, UP - 1e-9, UP + 1e-9]) expect(route({ x: -54.9, z: 63.05, y }, { x: -45, z: 47.1, y: UP }).length).toBeGreaterThan(0);
  });
  it('go through no wall and no glass, and never where somebody comes in', () => {
    for (const a of SPOTS) for (const b of SPOTS) if (open(a, b)) for (let k = 0; k <= 20; k++) {
      const id = areaAt(a.x + ((b.x - a.x) * k) / 20, a.z + ((b.z - a.z) * k) / 20, 0.35, a.y + ((b.y - a.y) * k) / 20);
      expect(id, `${a.x} ${a.z} to ${b.x} ${b.z}`).not.toBe('foyer');
    }
    expect(open({ x: -45, z: 47, y: 0 }, { x: -45, z: 60, y: 0 })).toBe(false);
  });
  it('do not go up on the stage', () => {
    for (const s of SPOTS) expect(s.x > STAGE.x && s.z > AREAS.hall.z0 && s.z < AREAS.hall.z1).toBe(false);
  });
  it('change floors only by the stairs', () => {
    const way = route({ x: -45, z: 47.3, y: 0 }, { x: -45, z: 47.1, y: UP });
    expect(way.some((s) => s.y === UP / 2)).toBe(true);
    for (let i = 1; i < way.length; i++) if (Math.abs(way[i]!.y - way[i - 1]!.y) > 0.4) expect(isLane(areaAt(way[i]!.x, way[i]!.z, 0.1, way[i]!.y))).toBe(true);
  });
  it('from most of the gallery there is a window across the yard to be seen at', () => {
    const at = SPOTS.filter((s) => s.y === 0 && ['south', 'north', 'west', 'east'].includes(areaAt(s.x, s.z) ?? '')), good = at.filter((s) => PANED.some((p) => far(p, s) > 8 && plainly(s.x, s.z, p)));
    expect(PANED.length).toBeGreaterThan(14);
    expect(good.length / at.length).toBeGreaterThan(0.6);
    for (const p of PANED) expect(route({ ...p }, { x: -45, z: 47.3, y: 0 }).length).toBeGreaterThan(0);
  });
  it('knows of every desk', () => { expect(POSTS.length).toBeGreaterThan(PUPILS.length + 20); });
});

describe('how the three of them are', () => {
  const T = CONFIG.trio;
  it('whoever runs gets away, and whoever creeps is not heard until very near', () => {
    expect(T.pace.run).toBeLessThan(5.4);
    expect(T.pace.rush).toBeLessThan(5.4);
    expect(T.hears.crouch).toBeLessThan(T.hears.breath);
    expect(T.hears.walk).toBeLessThan(T.hears.run);
  });
  it('one blow never puts anybody down, and all of the heads give up at the last', () => {
    expect(Math.max(T.hurt.hand, T.hurt.chair)).toBeLessThan(1);
    expect(T.hits).toBe(T.each * 3);
  });
});

describe('the cupboards somebody has hidden in', () => {
  it('stand against a wall, in a room, with room to step out and to stand at the door', () => {
    for (const h of HIDES) {
      const back = from(h, -0.1), y = h.y;
      expect(areaAt(back.x, back.z, 0, y), `${h.x} ${h.z}`).toBeNull();
      for (const out of [HIDE.eye.z, HIDE.out, HIDE.near]) { const p = from(h, out); expect(areaAt(p.x, p.z, 0.1, y), `${h.x} ${h.z} ${out}`).not.toBeNull(); }
      for (const q of POSTS) if ((q.up ?? false) === h.y > 0) expect(far({ ...q, y: 0 }, { ...from(h, HIDE.out), y: 0 }), `${h.x} ${h.z}`).toBeGreaterThan(q.r);
    }
  });
  it('can be come to by any of them from anywhere, and from none of them is another in reach', () => {
    for (const h of HIDES) for (const s of SPOTS) expect(route(s, { ...from(h, HIDE.near), y: h.y }).length, `${s.x} ${s.z} to ${h.x} ${h.z}`).toBeGreaterThan(0);
    for (const a of HIDES) for (const b of HIDES) if (a !== b && a.y === b.y) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(7);
  });
  it('and every step of whoever it was is on a floor', () => {
    for (const p of [...CAME, ...WENT]) { /* Or on a threshold. */ expect([-0.2, 0, 0.2].some((d) => areaAt(p.x, p.z + d, 0, p.y)), `${p.x} ${p.z} ${p.y}`).toBe(true); expect(Math.abs(floorOf(p.x, p.z, p.y + 0.3) - p.y), `${p.x} ${p.z} ${p.y}`).toBeLessThan(0.02); }
    expect(areaAt(NEST.x, NEST.z, 0.5, NEST.y)).toBe('store');
  });
});
