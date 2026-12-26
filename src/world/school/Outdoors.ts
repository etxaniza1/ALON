import { BufferAttribute, BufferGeometry, Group, Mesh, Object3D, type Material, type Texture } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { LaterTexture } from '../../assets/manifest.ts';
import { QUALITY, type QualityProfile } from '../../config/quality.ts';
import { smoothstep } from '../../core/math.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createBark, createFacade, createLeaves, createPlain, createPass, createSolid, type Far } from '../../rendering/forestMaterial.ts';
import { Many } from '../forest/Many.ts';
import { Shape, box, grass, grow, stone, tube, type V3 } from '../forest/growth.ts';
import { buildBank, buildPass } from '../underpass.ts';
import { buildFacade, buildShut } from './facade.ts';
import { CELL, COURT, EXIT, HUB, POLES, REACH, ROAD, SNAGS, SPAN, foldX, foldZ, fromExit, fromRoad, outside, plain } from './grounds.ts';
import { AREAS, MAIN, SCHOOL_Y, VIEWS } from './layout.ts';

/** What the plain is drawn with, besides what the school has. */
export const OUTDOOR_LOOKS = ['bark', 'plants', 'fall'] as const satisfies readonly LaterTexture[];
/** How far apart tufts are looked for, in metres. */
const TUFT = 1.6;
/** How many of them there are along a stretch of plain before it is the same one again. */
const ROUND = Math.round(SPAN / TUFT);
/** A tree is as fine as it can be up to here, and coarse from there on: where nobody can tell. */
const FINE = 38, COARSE = 120;
/** What is kept of each tuft: whether there is one, where in its square, how high up, which way, how wide, how tall, how pale; and how large a stone lies by it. */
const KEPT = 9;

/** All there is outside the school, for miles, and the outside of it. */
export class Outdoors {
  /** The building, which is also seen from its own yard. */
  readonly building = new Group();
  readonly land = new Group();
  /** What can be looked into, shut: drawn as far as it hides something. */
  readonly shut: { class: Mesh; door: Mesh };
  private readonly snags: Many[][] = [];
  private readonly tufts: Many;
  private readonly stones: Many;
  private readonly dummy = new Object3D();
  private cell = '';
  private reach: number;
  /** How far there is straw: before that, less and less of it stands up. */
  private readonly straws: Far = { value: 45, late: true };
  /** Every tuft of a stretch of plain, worked out the first time it is asked for. */
  private readonly kept = new Float32Array(ROUND * ROUND * KEPT).fill(NaN);

  constructor(s: { assets: AssetLoader; physics: PhysicsWorld }, quality: QualityProfile) {
    const { assets, physics } = s, tex = (k: LaterTexture): Texture => assets.texture(k), at = { x: 0, y: SCHOOL_Y, z: 0 };
    this.reach = quality.plain;
    this.building.position.y = this.land.position.y = SCHOOL_Y;
    const add = (to: Group, g: BufferGeometry, m: Material, shadow = true): Mesh => { const mesh = new Mesh(g, m); mesh.castShadow = shadow; mesh.receiveShadow = true; to.add(mesh); return mesh; };

    const front = buildFacade();
    add(this.building, front.seen, createFacade());
    physics.addMesh(front.points, front.corners, at);
    const far = buildShut();
    this.shut = { class: add(this.building, far.class, createFacade(true), false), door: add(this.building, far.door, createFacade(true), false) };
    Object.assign(this.shut.class.userData, { x: AREAS.class.x0, z: VIEWS.z[1] });
    Object.assign(this.shut.door.userData, { x: AREAS.foyer.x0, z: MAIN.z });

    const land = ground(), dirt = createPlain(tex('fall'), { road: ROAD, court: COURT, hub: HUB, span: SPAN });
    add(this.land, land, dirt, false);
    physics.addMesh(land.attributes.position!.array as Float32Array, Uint32Array.from(land.index!.array), at);

    // The way out from under the bank. The next one like it is only ever seen from a long way off.
    const pass = buildPass(1), bank = buildBank(1).done(), poured = createPass({ value: this.building.position.clone().set(EXIT.x, SCHOOL_Y + plain(EXIT.x, EXIT.z), EXIT.z) }), base = plain(EXIT.x, EXIT.z);
    for (const x of [EXIT.x, EXIT.x + SPAN]) { add(this.land, pass.seen, poured).position.set(x, base, EXIT.z); add(this.land, bank, dirt).position.set(x, base, EXIT.z); }
    const under = { x: EXIT.x, y: SCHOOL_Y + base, z: EXIT.z };
    physics.addMesh(pass.points, pass.corners, under);
    physics.addMesh(Float32Array.from(bank.attributes.position!.array), Uint32Array.from(bank.index!.array), under);

    const solid = createSolid(), bark = createBark(tex('bark'), 'dead'), posts = new Shape();
    for (const { x, z, lean } of POLES) {
      const y = plain(x, z), top: V3 = [x + lean * 2, y + 7.4, z + lean * 5], from = posts.count;
      tube(posts, [[x, y - 0.4, z], [(x + top[0]) / 2, y + 3.6, (z + top[2]) / 2], top], [0.15, 0.13, 0.1], 9);
      posts.paint(from, 0.19, 0.155, 0.125, 0.1);
      for (const h of [6.4, 6.95]) box(posts, [x + lean * 1.8, y + h, z + lean * 4.5], [0.05, 0.06, 0.95], [0.17, 0.14, 0.115], 0, lean);
      for (const h of [6.52, 7.07]) for (const d of [-0.8, -0.4, 0.4, 0.8]) box(posts, [x + lean * 1.8, y + h, z + lean * 4.5 + d], [0.028, 0.05, 0.028], [0.36, 0.38, 0.36], 0);
      physics.addCylinder(x, SCHOOL_Y + y + 2, z, 2.4, 0.17);
    }
    // A length of wire that did not go with the rest.
    { const from = posts.count, a = POLES[2]!, y = plain(a.x, a.z); tube(posts, [[a.x, y + 6.6, a.z - 0.75], [a.x + 0.5, y + 4, a.z - 0.9], [a.x + 1.1, y + 1.3, a.z - 0.7], [a.x + 2.6, y + 0.08, a.z - 1.3], [a.x + 5.4, y + 0.05, a.z - 0.4]], [0.011, 0.011, 0.011, 0.011, 0.011], 5); posts.paint(from, 0.05, 0.05, 0.05); }
    // Two goals, and between them nothing.
    for (const x of [-86, -118]) { const y = plain(x, 78), from = posts.count, up = (z: number): void => tube(posts, [[x, y - 0.2, z], [x, y + 1, z], [x, y + 2.3, z]], [0.05, 0.05, 0.05], 8); up(75.4); up(80.6); tube(posts, [[x, y + 2.3, 75.35], [x, y + (x < -100 ? 2.18 : 2.3), 78], [x, y + 2.3, 80.65]], [0.05, 0.05, 0.05], 8); posts.paint(from, 0.42, 0.39, 0.35, 0); for (const z of [75.4, 80.6]) physics.addCylinder(x, SCHOOL_Y + y + 1.2, z, 1.2, 0.07); }
    add(this.land, posts.done(), solid);

    const all = SNAGS.length * 4;
    for (const form of [0, 1] as const) {
      const kind = ([0, 1, 2] as const).map((detail) => { const m = new Many(grow('dead', form, detail).trunk, bark, [12, 60, all][detail]!, detail < 2); this.land.add(m.mesh); return m; });
      this.snags.push(kind);
    }
    for (const t of SNAGS) physics.addCylinder(t.x, SCHOOL_Y + plain(t.x, t.z) + 2, t.z, 2.4, 0.27 * t.size);
    const most = Math.ceil((Math.PI * (Math.max(...Object.values(QUALITY).map((q) => q.plain)) + 3) ** 2) / TUFT ** 2);
    this.tufts = new Many(grass(), createLeaves(tex('plants'), 'straw', undefined, this.straws), most, false);
    this.stones = new Many(stone(4), solid, 700, false);
    this.land.add(this.tufts.mesh, this.stones.mesh);
  }

  /** Where what is kept of a tuft begins. */
  private tuft(i: number, j: number): number {
    const { kept } = this, o = (j * ROUND + i) * KEPT;
    if (kept[o] === kept[o]) return o;
    const h = (q: number): number => { const s = Math.sin(i * 127.1 + j * 311.7 + q * 74.7) * 43758.5453; return s - Math.floor(s); };
    const x = foldX((i + h(1)) * TUFT), z = foldZ((j + h(2)) * TUFT), patch = 0.5 + 0.5 * Math.sin(x * 0.0999599 + 2 * Math.sin(z * 0.0713999)), road = fromRoad(x, z);
    // Anywhere but on the road, where it only comes up through the cracks.
    if (!outside(x, z) || fromExit(x, z) < 13.5 || h(3) > (road < 0.3 ? 0.035 : 0.22 + 0.62 * patch)) { kept[o] = 0; return o; }
    const size = road < 0.3 ? 0.4 : 0.55 + 0.55 * h(5);
    kept.set([1, h(1), h(2), plain(x, z), h(4) * 6.283, size, size * (0.55 + 0.6 * h(6)), h(7), h(8) < 0.06 ? 0.2 + 0.5 * h(10) ** 3 : 0], o);
    return o;
  }

  setQuality(profile: QualityProfile): void { this.reach = profile.plain; this.cell = ''; }
  /** Set everything down again the next time it is asked. */
  stale(): void { this.cell = ''; }

  update(x: number, z: number): void {
    const i = Math.floor(x / 3), j = Math.floor(z / 3), cell = `${i},${j}`;
    if (cell === this.cell) return;
    this.cell = cell;
    const cx = (i + 0.5) * 3, cz = (j + 0.5) * 3, { dummy } = this;
    const put = (m: Many, px: number, pz: number, yaw: number, size: number, high: number, tone: number, sunk = 0): void => { dummy.position.set(px, plain(px, pz) - sunk, pz); dummy.rotation.set(0, yaw, 0); dummy.scale.set(size, size * high, size); dummy.updateMatrix(); m.put(dummy.matrix, tone); };

    const every = this.snags.flat();
    for (const m of [...every, this.tufts, this.stones]) m.begin();
    for (const t of SNAGS) for (const ox of [-SPAN, 0, SPAN]) for (const oz of [-SPAN, 0, SPAN]) {
      const px = t.x + ox, pz = t.z + oz, d = Math.hypot(px - cx, pz - cz);
      if (d < REACH + 6) put(this.snags[t.form]![d < FINE ? 0 : d < COARSE ? 1 : 2]!, px, pz, t.yaw, t.size, 1, t.tone, 0.05);
    }
    this.straws.value = this.reach;
    const { kept, reach } = this, n = Math.ceil(reach / TUFT), a0 = Math.floor(cx / TUFT), b0 = Math.floor(cz / TUFT), wrap = (v: number): number => ((v % ROUND) + ROUND) % ROUND;
    for (let b = b0 - n; b <= b0 + n; b++) for (let a = a0 - n; a <= a0 + n; a++) {
      const o = this.tuft(wrap(a), wrap(b));
      if (!kept[o]) continue;
      const px = (a + kept[o + 1]!) * TUFT, pz = (b + kept[o + 2]!) * TUFT, d = Math.hypot(px - cx, pz - cz);
      if (d > reach) continue;
      dummy.position.set(px, kept[o + 3]!, pz); dummy.rotation.set(0, kept[o + 4]!, 0); dummy.scale.set(kept[o + 5]!, kept[o + 6]!, kept[o + 5]!); dummy.updateMatrix();
      this.tufts.put(dummy.matrix, kept[o + 7]!);
      const size = kept[o + 8]! * (1 - smoothstep(reach * 0.6, reach * 0.95, d));
      if (size > 0.02) put(this.stones, px + 0.5, pz + 0.3, kept[o + 4]! * 3, size, 0.7, 0, 0.02);
    }
    for (const m of [...every, this.tufts, this.stones]) m.end();
  }
}

const ground = (): BufferGeometry => {
  const n = Math.ceil((SPAN / 2 + REACH) / CELL), w = 2 * n + 1, p = new Float32Array(w * w * 3), index: number[] = [];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const x = HUB.x + (i - n) * CELL, z = HUB.z + (j - n) * CELL, o = j * w + i;
    p.set([x, plain(x, z), z], o * 3);
    if (i + 1 < w && j + 1 < w) index.push(o, o + w, o + 1, o + 1, o + w, o + w + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
};
