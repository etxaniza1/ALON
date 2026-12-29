import { describe, expect, it } from 'vitest';
import { buildClimb } from '../tools/models/climb.ts';
import { UNTIL, grow } from '../src/world/forest/growth.ts';
import { DOWN } from '../src/world/lab/layout.ts';
import { CLIMB, GROUND, LANDING, MOUTH, CELL, CELLS, KINDS, PIT, PLACES, PLACE_IDS, SPAN, SUITS, HIDDEN, HOLE, TRAIL, blazes, floorHeight, fromPlace, inSight, inStairs, lampAt, nearest, placeX, placeZ, swell, tree, treesNear, type Kind } from '../src/world/forest/layout.ts';

describe('the wood', () => {
  it('is the same again after a whole wood', () => {
    for (const [i, j] of [[0, 9], [7, -3], [-12, 15], [30, 22]] as const) {
      const a = tree(i, j), b = tree(i + CELLS, j - CELLS);
      expect(a === null).toBe(b === null);
      if (a && b) { expect(b.x - a.x).toBeCloseTo(SPAN); expect(b.z - a.z).toBeCloseTo(-SPAN); expect({ ...b, x: 0, z: 0 }).toEqual({ ...a, x: 0, z: 0 }); }
      expect(swell(MOUTH.x + 31 + SPAN, MOUTH.z + 40)).toBeCloseTo(swell(MOUTH.x + 31, MOUTH.z + 40));
    }
    expect(nearest(MOUTH.x + SPAN, MOUTH.x)).toBeCloseTo(MOUTH.x);
  });
  const all = treesNear(MOUTH.x, MOUTH.z, 125);
  it('keeps every tree out of the stairs and of the places, and room to walk between them', () => {
    expect(all.length).toBeGreaterThan(1200);
    for (const t of all) {
      expect(t.x > PIT.x0 - t.r - 0.3 && t.x < PIT.x1 + t.r + 0.3 && t.z > PIT.z0 - 0.5 && t.z < PIT.z1 + 1).toBe(false);
      for (const id of PLACE_IDS) expect(fromPlace(id, t.x, t.z)).toBeGreaterThanOrEqual(PLACES[id].r);
      for (const u of treesNear(t.x, t.z, 5)) if (u.x !== t.x || u.z !== t.z) expect(Math.hypot(u.x - t.x, u.z - t.z) - u.r - t.r).toBeGreaterThan(0.75);
    }
  });
  it('is not the same thing over and over', () => {
    const kinds = new Map<Kind, number>();
    for (const t of all) kinds.set(t.kind, (kinds.get(t.kind) ?? 0) + 1);
    for (const k of Object.keys(KINDS) as Kind[]) expect((kinds.get(k) ?? 0) / all.length).toBeGreaterThan(0.03);
    expect(Math.max(...kinds.values()) / all.length).toBeLessThan(0.5);
    const r = all.map((t) => t.r).sort((a, b) => a - b), tall = all.filter((t) => t.kind === 'pine').map((t) => t.tall).sort((a, b) => a - b);
    expect(r[Math.floor(r.length * 0.97)]! / r[Math.floor(r.length * 0.1)]!).toBeGreaterThan(8);
    expect(tall[tall.length - 1]! / tall[0]!).toBeGreaterThan(2);
  });
  it('can be walked over: no bank is too steep, and the places are level', () => {
    let steep = 0;
    for (let i = -CELLS; i < CELLS; i++) for (let j = -CELLS; j < CELLS; j++) { const x = MOUTH.x + (i / 2) * CELL, z = MOUTH.z + (j / 2) * CELL; steep = Math.max(steep, Math.hypot(swell(x + 1, z) - swell(x, z), swell(x, z + 1) - swell(x, z))); }
    expect(steep).toBeLessThan(0.62);
    for (const id of PLACE_IDS) if (id !== 'pond') expect(Math.abs(swell(placeX(id) + 5, placeZ(id)) - swell(placeX(id), placeZ(id)))).toBeLessThan(0.25);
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
  it('leads from the way out to where it burnt, each step in sight of the last', () => {
    const steps = [[0, 0], ...TRAIL, [PLACES.burnt.x, PLACES.burnt.z]] as const;
    for (let k = 1; k < steps.length; k++) {
      const [ax, az] = steps[k - 1]!, [bx, bz] = steps[k]!;
      expect(Math.hypot(bx - ax, bz - az)).toBeLessThan(34);
      if (k < steps.length - 1) {
        expect(inSight(MOUTH.x + ax, MOUTH.z + az, MOUTH.x + bx, MOUTH.z + bz)).toBe(true);
        for (const t of treesNear(MOUTH.x + bx, MOUTH.z + bz, 4)) expect(Math.hypot(t.x - MOUTH.x - bx, t.z - MOUTH.z - bz) - t.r).toBeGreaterThan(1);
      }
    }
  });
  it('has marks from the stones to each of the four places, from one to the next', () => {
    for (const suit of SUITS) {
      const marks = blazes(suit), to = HIDDEN[suit].place;
      expect(marks.length, suit).toBeGreaterThan(3);
      let x = placeX('dial'), z = placeZ('dial');
      for (const { tree: t } of marks) { expect(Math.hypot(t.x - x, t.z - z), suit).toBeLessThan(30); x = t.x; z = t.z; }
      expect(Math.hypot(placeX(to) - x, placeZ(to) - z), suit).toBeLessThan(PLACES[to].r + 20);
    }
    expect(new Set(SUITS.map((s) => HIDDEN[s].stone)).size).toBe(4);
  });
  it('has a candle by every light, out of the way and clear of every tree', () => {
    TRAIL.forEach(([cx, cz], k) => {
      const [x, z] = lampAt(k), far = Math.hypot(x - MOUTH.x - cx, z - MOUTH.z - cz);
      expect(far, `${k}`).toBeGreaterThan(1.5);
      for (const t of treesNear(x, z, 3)) expect(Math.hypot(t.x - x, t.z - z) - t.r, `${k}`).toBeGreaterThan(0.3);
    });
  });
  it('has no ground in the hole, and has it all round', () => {
    const x = placeX('hole'), z = placeZ('hole'), y = GROUND + swell(x, z);
    expect(floorHeight(x, z)).toBeLessThan(y - 40);
    for (let k = 0; k < 24; k++) { const a = k * 0.262; expect(Math.abs(floorHeight(x + Math.cos(a) * (HOLE.r + 0.6), z + Math.sin(a) * (HOLE.r + 0.6)) - y)).toBeLessThan(0.1); }
  });
  it('is not seen through its trees', () => {
    const t = treesNear(MOUTH.x, MOUTH.z + 30, 9)[0]!;
    expect(inSight(t.x - 2, t.z, t.x + 2, t.z)).toBe(false);
    expect(inSight(placeX('elder') - 5, placeZ('elder'), placeX('elder') + 5, placeZ('elder'))).toBe(false);
    expect(inSight(MOUTH.x, MOUTH.z + 1, MOUTH.x, MOUTH.z + 5)).toBe(true);
  });
});

describe('what grows, now that no leaves hide it', () => {
  it('has no twig that hangs in the air', () => {
    for (const kind of ['oak', 'birch', 'hazel'] as const) for (let form = 0; form < KINDS[kind].forms.length; form++) {
      const { trunk } = grow(kind, form, 0), p = trunk.attributes.position!, index = trunk.index!, up = Array.from({ length: p.count }, (_, i) => i);
      const top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
      for (let i = 0; i < index.count; i++) up[top(index.getX(i))] = top(index.getX(i - (i % 3)));
      // One tube is one piece, and a twig one of three points as a ribbon, no wider than this. Each starts on something that is not one.
      const pieces = new Map<number, number[]>(), rib = trunk.attributes.rib!;
      for (let i = 0; i < p.count; i++) { const t = top(i); (pieces.get(t) ?? pieces.set(t, []).get(t)!).push(i); }
      const all = [...pieces.values()], far = (i: number, j: number): number => Math.hypot(p.getX(i) - p.getX(j), p.getY(i) - p.getY(j), p.getZ(i) - p.getZ(j));
      const twig = (q: number[]): boolean => rib.getY(q[0]!) === UNTIL.near;
      expect(all.filter(twig).every((q) => q.length === 6 && Math.abs(rib.getX(q[0]!)) < 0.03)).toBe(true);
      for (const piece of all) {
        if (!twig(piece)) continue;
        const near = all.some((other) => !twig(other) && other.some((j) => far(piece[0]!, j) < 0.2));
        expect(near, `${kind} ${form}`).toBe(true);
      }
    }
  });
  it('is the same tree from far away: what is left out has thinned out before', () => {
    for (const kind of ['oak', 'birch', 'hazel', 'dead'] as const) for (let form = 0; form < KINDS[kind].forms.length; form++) {
      const [whole, nearly, far] = ([0, 1, 2] as const).map((d) => grow(kind, form, d).trunk), high = (g: typeof whole): number => { g!.computeBoundingBox(); return g!.boundingBox!.max.y; };
      expect(high(far)).toBeGreaterThan(0.72 * high(whole));
      expect(far!.index!.count).toBeLessThan(nearly!.index!.count);
      // What the middle one has and the far one has not is marked to be gone by then.
      const rib = nearly!.attributes.rib!;
      if (kind === 'oak') expect(Array.from({ length: rib.count }, (_, i) => rib.getY(i)).some((v) => v === UNTIL.middle)).toBe(true);
      expect(Array.from({ length: rib.count }, (_, i) => rib.getY(i)).every((v) => v !== UNTIL.near)).toBe(true);
    }
  });
});
