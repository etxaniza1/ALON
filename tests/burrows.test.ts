import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BENDS, NODES, PANTRY_SHIFT, ROOMS, alongPath, denAt, inSight, nearestNode, neighbours, route, type NodeId } from '../src/world/burrows/layout.ts';
import { createRng } from '../src/core/rng.ts';
import { Director } from '../src/horror/Director.ts';
import { setComfort } from '../src/config/comfort.ts';
import type { Settings } from '../src/config/settings.ts';
import type { HorrorContext, HorrorEvent } from '../src/horror/types.ts';

const ids = Object.keys(NODES) as NodeId[];
type P = readonly [number, number];
const place = (p: P): string | null => denAt(p[0], p[1]);
const sight = (a: P, b: P): boolean => inSight(a[0], a[1], b[0], b[1]);

describe('the burrows', () => {
  it('has somewhere to stand at every point one can walk to, and a clear line between neighbours', () => {
    for (const a of ids) {
      expect(place(NODES[a]), a).not.toBeNull();
      expect(nearestNode(NODES[a][0], NODES[a][1])).toBe(a);
      for (const b of neighbours(a)) expect(sight(NODES[a], NODES[b]), `${a} to ${b}`).toBe(true);
    }
  });

  it('joins everything to everything', () => {
    for (const a of ids) for (const b of ids) {
      const r = route(a, b);
      expect(r[0]).toBe(a);
      expect(r.at(-1)).toBe(b);
    }
  });

  it('hides both ends of a bend from its middle', () => {
    for (const b of Object.values(BENDS)) {
      const [A, B, C, D] = b.points, x = B[0], z = (B[1] + C[1]) / 2;
      for (const [ex, ez] of [A, D]) {
        let inside = true;
        for (let t = 0; t < 1; t += 0.02) inside &&= alongPath(b.points, x + (ex - x) * t, z + (ez - z) * t) < b.w;
        expect(inside).toBe(false);
      }
    }
  });

  it('keeps the vast room where it cannot be reached except through the pantry', () => {
    const v = ROOMS.vast;
    for (const a of ids) expect(sight(NODES[a], [v.x, v.z])).toBe(false);
    const [x, z] = BENDS.pantry.points[2];
    expect(denAt(x + PANTRY_SHIFT[0], z + PANTRY_SHIFT[1])).not.toBeNull();
  });

  it('has every model the game asks for', () => {
    const names = (file: string): string[] => {
      const b = readFileSync(`public/models/${file}.glb`), json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { nodes: { name: string }[] };
      return json.nodes.map((n) => n.name);
    };
    expect(names('dens')).toEqual(expect.arrayContaining(['tall_chair', 'pouffe_a', 'pouffe_b', 'dolls', 'dolls_turned', 'bed_extra', 'mobile', 'on_air', 'lever', 'pantry_door', 'pantry_back', 'screen_parlour', 'screen_wall5', 'portrait_8']));
    expect(names('bends')).toEqual(expect.arrayContaining(['bend_tunnel', 'bend_crawl', 'gate', 'gate_frame', 'bend_lamp', 'hatch', 'collider_bend_tunnel', 'collider_bend_crawl']));
    expect(names('bag')).toEqual(expect.arrayContaining(['camera', 'binoculars', 'radio', 'torch', 'music', 'music_crank', 'mirror', 'mirror_glass', 'eraser', 'print', 'print_picture', 'doll', 'shade_sit', 'shade_stand']));
  });
});

describe('what may happen where', () => {
  const event = (o: Partial<HorrorEvent> & { id: string }): HorrorEvent => ({ limit: 9, cooldown: 0, weight: () => 1, begin: () => ({ witnessed: false, update: () => true, abort: () => {} }), ...o });
  const at = (o: Partial<HorrorContext>): HorrorContext => ({ time: 500, zone: 'burrows', rng: createRng(1), sinceEntity: 1e4, traces: {}, memory: { runs: 0, witnessed: {} }, ...o }) as unknown as HorrorContext;
  const hooks = { started: () => {}, ended: () => {} };
  const weights = (pool: HorrorEvent[], c: HorrorContext): number[] => new Director(pool, hooks).weigh(c).map((w) => w.weight);

  it('keeps each world to its own', () => {
    const pool = [event({ id: 'a' }), event({ id: 'b', zone: 'burrows' })];
    expect(weights(pool, at({}))).toEqual([0, 1]);
    expect(weights(pool, at({ zone: 'hills' }))).toEqual([1, 0]);
  });

  it('makes the rare rare, and less so with time', () => {
    const pool = [event({ id: 'a', zone: 'burrows' }), event({ id: 'b', zone: 'burrows', rarity: 'uncommon' }), event({ id: 'c', zone: 'burrows', rarity: 'rare' }), event({ id: 'd', zone: 'burrows', rarity: 'exceptional' })];
    const w = weights(pool, at({}));
    expect([...w].sort((p, q) => q - p)).toEqual(w);
    expect(weights(pool, at({ memory: { runs: 5, witnessed: {} } }))[3]).toBeGreaterThan(w[3]!);
  });

  it('lets nobody come twice in a row, and nothing intense where that was asked for', () => {
    const pool = [event({ id: 'a', zone: 'burrows', entity: true }), event({ id: 'b', zone: 'burrows', intense: true })];
    expect(weights(pool, at({ sinceEntity: 5 }))[0]).toBeLessThan(0.2);
    const comfort = (calmVisuals: boolean): void => setComfort({ reduceMotion: false, reduceFlashes: false, calmVisuals } as Settings);
    comfort(true);
    expect(weights(pool, at({}))[1]).toBe(0);
    comfort(false);
  });
});
