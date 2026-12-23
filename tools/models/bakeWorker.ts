import { parentPort, workerData } from 'node:worker_threads';
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { createRng } from '../../src/core/rng.ts';
import { HOUSE, outdoors } from '../../src/world/hills/houseSite.ts';
import type { BakeJob, BakePart } from './bake.ts';

const job = workerData as BakeJob;
const geometry = new BufferGeometry();
geometry.setAttribute('position', new BufferAttribute(job.occPosition, 3));
geometry.setIndex(new BufferAttribute(job.occIndex, 1));
const bvh = new MeshBVH(geometry, { indirect: true });

const { position: P, normal: N, rays, lights, sun, doorZ, reach: REACH, yard } = job;
const count = Math.ceil((job.total - job.from) / job.stride);
const direct = new Float32Array(count * 4), hits = new Int32Array(count * rays);
const rng = createRng(977 + job.from);
const ray = new Ray(), dir = new Vector3(), t1 = new Vector3(), t2 = new Vector3(), n = new Vector3();

const blocked = (far: number): boolean => bvh.raycastFirst(ray, DoubleSide, 0, far) !== null;
const SUN_POWER = 1.75, SKY_POWER = 0.95, DOOR_POWER = 8;

const open = Number.isFinite(doorZ);
/** What comes in by the front door is kept apart, so that the door can be shut. By a window it is simply daylight. */
const channel = (): 0 | 3 => {
  if (!job.house) return 3;
  const t = (doorZ - ray.origin.z) / ray.direction.z;
  return t > 0 && Math.abs(ray.origin.x + ray.direction.x * t) < HOUSE.doorHalf + 0.03 && ray.origin.y + ray.direction.y * t < HOUSE.floor + HOUSE.doorHeight + 0.03 ? 3 : 0;
};
/** The house has seven windows and wants far less help than a hole in the ground. */
const IN_SKY = job.house ? 10.5 : DOOR_POWER, IN_GROUND = job.house ? 2 : 1.6;

for (let v = 0; v < count; v++) {
  const i = job.from + v * job.stride;
  n.set(N[i * 3]!, N[i * 3 + 1]!, N[i * 3 + 2]!);
  // The front of the shut door belongs to the outdoors, although it stands just inside the line.
  const outside = job.house ? outdoors(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!, n.x, n.z) : P[i * 3 + 2]! > doorZ || (P[i * 3 + 2]! > doorZ - 0.16 && n.z > 0.3);
  ray.origin.set(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!).addScaledVector(n, 0.012);
  const o = ray.origin;

  for (const l of lights) {
    if (outside) break;
    const reach = Math.hypot(l.p[0] - o.x, l.p[1] - o.y, l.p[2] - o.z);
    if (reach > REACH) continue;
    // Under the ground there are dozens of lamps, and most of them are behind a wall.
    if (!open && l.power / (3 * reach * reach) < 0.006) continue;
    const S = l.down ? 20 : 10;
    let sum = 0;
    for (let s = 0; s < S; s++) {
      if (!open && s === 3 && sum === 0) break;
      const a = rng() * Math.PI * 2, q = Math.sqrt(rng()) * l.r;
      const u = rng() * 2 - 1;
      dir.set(l.p[0] + Math.cos(a) * q, l.p[1] + (l.down ? 0 : u * l.r), l.p[2] + Math.sin(a) * q).sub(o);
      const d = dir.length();
      dir.divideScalar(d);
      const facing = dir.dot(n);
      if (facing <= 0) continue;
      const emit = l.down ? Math.max(0, dir.y) / Math.PI : 1 / 3;
      ray.direction.copy(dir);
      if (!blocked(Math.max(0.01, d - (l.down ? 0.1 : l.r * 1.7)))) sum += (facing * emit) / Math.max(d * d, 0.05);
    }
    direct[v * 4 + l.channel]! += (sum / S) * l.power;
  }

  const under = yard !== null && o.x > yard.x0 - 0.05 && o.x < yard.x1 + 0.05 && o.z > yard.z0 - 0.05 && o.z < yard.z1 + 0.05;
  if (yard) for (let s = 0; s < 6; s++) {
    dir.set(sun[0] + (rng() - 0.5) * 0.05, sun[1] + (rng() - 0.5) * 0.05, sun[2] + (rng() - 0.5) * 0.05).normalize();
    const facing = dir.dot(n);
    ray.direction.copy(dir);
    if (facing > 0 && !blocked(Infinity)) direct[v * 4 + 3]! += (facing / 6) * SUN_POWER;
  }

  // Sun, softened over a small disc.
  for (let s = 0; s < 6 && open; s++) {
    dir.set(sun[0] + (rng() - 0.5) * 0.05, sun[1] + (rng() - 0.5) * 0.05, sun[2] + (rng() - 0.5) * 0.05).normalize();
    const facing = dir.dot(n);
    ray.direction.copy(dir);
    if (facing > 0 && !blocked(Infinity)) direct[v * 4 + (outside ? 0 : channel())]! += (facing / 6) * (job.house && !outside ? 3 : SUN_POWER);
  }

  // Cosine-weighted hemisphere: sky where it escapes, otherwise remember what it hit.
  t1.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
  t2.crossVectors(n, t1);
  const spin = rng();
  for (let r = 0; r < rays; r++) {
    const u = (r + rng()) / rays, a = Math.PI * 2 * ((r * 0.618034 + spin) % 1);
    const q = Math.sqrt(u), h = Math.sqrt(1 - u);
    dir.set(0, 0, 0).addScaledVector(t1, Math.cos(a) * q).addScaledVector(t2, Math.sin(a) * q).addScaledVector(n, h);
    ray.direction.copy(dir);
    const hit = bvh.raycastFirst(ray, DoubleSide);
    let id = -1;
    // Through a pane the sky helps more than it would, as it does in the house.
    if (!hit) { if (yard && dir.y > -0.05) direct[v * 4 + 2]! += (under ? SKY_POWER : 2.4) / rays; else if (open) direct[v * 4 + (outside ? 0 : channel())]! += (dir.y > -0.05 ? (outside ? SKY_POWER : IN_SKY) : 0.3) / rays; }
    else if (hit.faceIndex! >= job.terrainStart) direct[v * 4 + (outside ? 0 : channel())]! += (outside ? 0.42 : IN_GROUND) / rays;
    else {
      // A hit on the back of a surface means the ray started inside something: treat it as dark.
      const f = hit.faceIndex! * 3;
      if (hit.face!.normal.dot(dir) < 0) id = job.occIndex[f]!;
    }
    hits[v * rays + r] = id;
  }
}
const part: BakePart = { from: job.from, direct, hits };
parentPort!.postMessage(part, [direct.buffer as ArrayBuffer, hits.buffer as ArrayBuffer]);
