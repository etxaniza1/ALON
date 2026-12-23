import { Worker } from 'node:worker_threads';
import { SITE, inTerrainHole, moundHeight } from '../../src/world/hills/site.ts';
import { underHouse } from '../../src/world/hills/houseSite.ts';
import { LAMPS, SKYLIGHT, TV_LIGHT, WINDOWS } from './burrow.ts';
import type { Mesh } from './mesher.ts';

/**
 * Offline global illumination for the burrow.
 *
 * Every vertex gets four independent light amounts, so the game can dim them separately:
 *   r  daylight (sun, sky, skylight, painted windows)
 *   g  lamps
 *   b  the television
 *   a  daylight that arrives through the open front door
 */
/** `--draft` trades noise for speed while shaping things. */
export const RAYS = process.argv.includes('--draft') ? 32 : 112;
const BOUNCES = 4;
const ALBEDO = 0.62;

export interface BakeLight { p: [number, number, number]; r: number; power: number; channel: number; down: boolean }
export interface BakeJob {
  position: Float32Array; normal: Float32Array; occPosition: Float32Array; occIndex: Uint32Array;
  terrainStart: number; doorZ: number; reach: number; sun: [number, number, number]; lights: BakeLight[]; from: number; stride: number; total: number; rays: number; house: boolean; yard: Yard | null;
}
/** A piece of ground with walls round it and nothing over it. */
export interface Yard { x0: number; x1: number; z0: number; z1: number }
export interface BakePart { from: number; direct: Float32Array; hits: Int32Array }

export const SUN: [number, number, number] = (() => {
  const v = [0.42, 0.74, 0.52], l = Math.hypot(...v);
  return [v[0]! / l, v[1]! / l, v[2]! / l];
})();

const terrainPatch = (mound: boolean): { position: number[]; index: number[] } => {
  const position: number[] = [], index: number[] = [], n = 60;
  for (let k = 0; k <= n; k++) for (let i = 0; i <= n; i++) position.push(i - n / 2, mound ? moundHeight(i - n / 2, k - n / 2) : 0, k - n / 2);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      if ((mound ? inTerrainHole : underHouse)(i - n / 2 + 0.5, k - n / 2 + 0.5)) continue;
      const a = k * (n + 1) + i;
      index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  return { position, index };
};

/** What surrounds the models and what shines on them. */
export interface Setting { lights: BakeLight[]; ground: 'mound' | 'lawn' | 'none'; doorZ: number; reach: number; rays: number; /** Walls with windows in them, rather than one way in. */ house?: boolean; /** Open to the sky here, and nowhere else: skylight in the third channel, and in the fourth what the sun gives by way of other things. Where it shines itself is left to the shader. */ yard?: Yard }


const BURROW: Setting = {
  ground: 'mound', doorZ: SITE.doorZ, reach: 11, rays: RAYS,
  lights: [
    { ...SKYLIGHT, channel: 0, down: true },
    ...WINDOWS.map((w) => ({ ...w, channel: 0, down: false })),
    ...LAMPS.map((l) => ({ ...l, channel: 1, down: false })),
    { ...TV_LIGHT, channel: 2, down: false },
  ],
};

/** `statics` block light; `extras` only receive it. Returns one encoded light array per mesh. */
export const bakeLight = async (statics: Mesh[], extras: Mesh[], setting: Setting = BURROW): Promise<Float32Array[]> => {
  const { lights, doorZ, reach, rays: RAYS } = setting;
  const all = [...statics, ...extras];
  const counts = all.map((m) => m.position.length / 3);
  const total = counts.reduce((a, b) => a + b, 0);
  const position = new Float32Array(total * 3), normal = new Float32Array(total * 3);
  const occIndex: number[] = [], emitter = new Uint8Array(total);
  let base = 0;
  all.forEach((m, n) => {
    position.set(m.position, base * 3);
    normal.set(m.normal, base * 3);
    for (let i = 0; i < counts[n]!; i++) if (m.misc[i * 4]! > 0 || m.misc[i * 4 + 1]! > 0) emitter[base + i] = 1;
    if (n < statics.length) for (const i of m.index) occIndex.push(i + base);
    base += counts[n]!;
  });
  const terrain = setting.ground !== 'none' ? terrainPatch(setting.ground === 'mound') : { position: [], index: [] };
  const terrainStart = occIndex.length / 3;
  for (const i of terrain.index) occIndex.push(i + total);
  const occPosition = new Float32Array(total * 3 + terrain.position.length);
  occPosition.set(position);
  occPosition.set(terrain.position, total * 3);

  const workers = 4;
  const direct = new Float32Array(total * 4), hits = new Int32Array(total * RAYS);
  console.log(`  baking ${total} vertices x ${RAYS} rays`);
  await Promise.all(Array.from({ length: workers }, (_, w) => new Promise<void>((done, fail) => {
    const job: BakeJob = {
      position, normal, occPosition, occIndex: new Uint32Array(occIndex), terrainStart, doorZ, reach, sun: SUN, lights,
      from: w, stride: workers, total, rays: RAYS, house: setting.house === true, yard: setting.yard ?? null,
    };
    const worker = new Worker(new URL('./bakeWorker.ts', import.meta.url), { workerData: job });
    worker.on('message', (r: BakePart) => {
      // Interleaved, so that dense and sparse parts of the model are shared out evenly.
      for (let v = 0, i = r.from; i < total; v++, i += workers) {
        direct.set(r.direct.subarray(v * 4, v * 4 + 4), i * 4);
        hits.set(r.hits.subarray(v * RAYS, (v + 1) * RAYS), i * RAYS);
      }
      done();
    });
    worker.on('error', fail);
  })));

  // Gather: every stored ray looks up the light at whatever it hit in the previous pass.
  let light = direct.slice();
  for (let b = 0; b < BOUNCES; b++) {
    const next = direct.slice();
    for (let i = 0; i < total; i++) {
      const inside = position[i * 3 + 2]! < doorZ;
      const sum = [0, 0, 0, 0];
      for (let r = 0; r < RAYS; r++) {
        const h = hits[i * RAYS + r]!;
        if (h < 0 || emitter[h]) continue;
        const outside = position[h * 3 + 2]! > doorZ;
        for (let c = 0; c < 4; c++) {
          const v = light[h * 4 + c]!;
          if (c === 0 && !setting.house && inside && outside) sum[3]! += v;
          else sum[c]! += v;
        }
      }
      for (let c = 0; c < 4; c++) next[i * 4 + c]! += (sum[c]! / RAYS) * ALBEDO;
    }
    light = next;
  }
  if (setting.yard) for (let i = 0; i < total; i++) light[i * 4 + 3]! -= direct[i * 4 + 3]!;

  // Two passes of neighbour averaging take out the sampling noise without softening contact shadows much.
  base = 0;
  return all.map((m, n) => {
    const count = counts[n]!;
    let cur = light.slice(base * 4, (base + count) * 4);
    for (let pass = 0; pass < 3; pass++) {
      const sum = cur.slice(), weight = new Float32Array(count).fill(1);
      for (let t = 0; t < m.index.length; t += 3)
        for (let e = 0; e < 3; e++) {
          const a = m.index[t + e]!, b = m.index[t + ((e + 1) % 3)]!;
          const facing = m.normal[a * 3]! * m.normal[b * 3]! + m.normal[a * 3 + 1]! * m.normal[b * 3 + 1]! + m.normal[a * 3 + 2]! * m.normal[b * 3 + 2]!;
          if (facing < 0.8) continue;
          for (let c = 0; c < 4; c++) { sum[a * 4 + c]! += cur[b * 4 + c]! * 0.5; sum[b * 4 + c]! += cur[a * 4 + c]! * 0.5; }
          weight[a]! += 0.5; weight[b]! += 0.5;
        }
      for (let i = 0; i < count; i++) for (let c = 0; c < 4; c++) sum[i * 4 + c]! /= weight[i]!;
      cur = sum;
    }
    base += count;
    // Encoded as sqrt(value / 4); the shader squares it and multiplies by 4.
    return cur.map((v) => Math.sqrt(Math.min(1, Math.max(0, v) / 4)));
  });
};
