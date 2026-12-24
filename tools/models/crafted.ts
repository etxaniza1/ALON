import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { linear, type Mesh } from './mesher.ts';

/** What tools/blender wrote: its things by name, each ready to be used as any other mesh. */
export const crafted = (file: string): ((name: string) => Mesh) => {
  interface Stuff { color: string; gloss?: number; pattern?: number; lampGlow?: number; dayGlow?: number }
  interface Entry { at: number; points: number; triangles: number }
  const raw = gunzipSync(readFileSync(new URL(`../blender/${file}`, import.meta.url))), size = raw.readUInt32LE(0);
  const head = JSON.parse(raw.toString('utf8', 4, 4 + size)) as { stuff: Record<string, Stuff>; things: Record<string, Entry> };
  const stuff = Object.values(head.stuff).map((s) => ({ color: linear(s.color), misc: [s.lampGlow ?? 0, s.dayGlow ?? 0, (s.pattern ?? 0) / 255, s.gloss ?? 0] }));
  const start = raw.byteOffset + 4 + size;
  return (name) => {
    const e = head.things[name];
    if (!e) throw new Error(`${file} has no ${name}`);
    const buffer = raw.buffer.slice(start + e.at, start + e.at + e.points * 16 + e.triangles * 12), { points: n, triangles: t } = e;
    const position = [...new Float32Array(buffer, 0, n * 3)], index = [...new Uint32Array(buffer, n * 12, t * 3)];
    const normal = Array.from(new Int8Array(buffer, n * 12 + t * 12, n * 3), (v) => v / 127), of = new Uint8Array(buffer, n * 15 + t * 12, n);
    const color: number[] = [], misc: number[] = [];
    for (const i of of) { color.push(...stuff[i]!.color); misc.push(...stuff[i]!.misc); }
    return { position, normal, color, misc, index };
  };
};
