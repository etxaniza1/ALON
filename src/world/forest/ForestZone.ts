import { BufferAttribute, BufferGeometry, Color, Frustum, Group, Matrix4, Mesh, Object3D, Vector3, Vector4, type Material, type PerspectiveCamera, type Scene, type Texture } from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { LaterTexture } from '../../assets/manifest.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { QUALITY, type QualityProfile } from '../../config/quality.ts';
import type { Observer } from '../../entities/Entity.ts';
import type { Near } from '../Near.ts';
import { Stalker, type StalkerServices } from '../../entities/sun/Stalker.ts';
import { smoothstep } from '../../core/math.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createAsphalt, createBark, createLeaves, createLitter, createPass, createSolid, createStairs, createWater, ash, gloom, put, seen, veil, type Band, type Far } from '../../rendering/forestMaterial.ts';
import { createToolMaterial } from '../../rendering/toolMaterial.ts';
import type { Station } from '../../interactions/Station.ts';
import type { Television } from '../hills/Television.ts';
import { LAB_Y } from '../lab/layout.ts';
import { PASS, inPass, underneath } from '../passage.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { bramble, fern, grass, grow, log, mushrooms, reeds, stone, stump } from './growth.ts';
import { Many } from './Many.ts';
import { Hidden } from './Hidden.ts';
import { Lamps } from './Lamps.ts';
import { Made } from './Made.ts';
import { lip } from './pieces.ts';
import { Trail } from './Trail.ts';
import { Places, type PlaceServices } from './places.ts';
import { CELL, CELLS, CLIMB, GROUND, GROUND_Y, HUB, HOLE, KINDS, LANDING, MOUTH, PIT, PLACES, PLACE_IDS, SPAN, SUITS, TRAIL, WATER, cellX, cellZ, dice, floorHeight, fromPlace, inHole, inSight, inStairs, isBare, nearest, noGround, onRoad, placeX, placeZ, spared, swell, treesNear, woodAt, type Kind, type Tree } from './layout.ts';

export interface ForestServices extends StalkerServices, PlaceServices { scene: Scene; camera: PerspectiveCamera; assets: AssetLoader; audio: AudioEngine; physics: PhysicsWorld; quality: QualityProfile }

const F = CONFIG.forest;
const LOOKS = ['bark', 'branch', 'frond', 'litter', 'oakbark', 'birchbark', 'bramble', 'plants', 'fall', 'worn', 'kind'] as const;
/** Smooth chance, the same again with the wood: 0 to 1. */
const vary = (x: number, z: number, of: number): number => { const a = (Math.PI * 2) / SPAN, u = x * a + of, v = z * a - of; return 0.5 + 0.17 * Math.sin(9 * u + 4 * v + 1) + 0.17 * Math.sin(11 * v - 6 * u + 2) + 0.14 * Math.sin(17 * u + 13 * v) + 0.12 * Math.sin(5 * v + 19 * u + 4); };
/** What lies there first, which is seen from further away, and then what grows. */
const LOW = ['stoneA', 'stoneB', 'stump', 'stumpTop', 'log', 'logTop', 'grass', 'fern', 'reed', 'bramble', 'brown', 'red'] as const, GROWS = 6;
type Low = (typeof LOW)[number];
type Under = Record<Low, Many>;
interface Block { x: number; z: number; r: number; high: number }
/** What is on the ground in one cell, eight numbers for each: which, where, how much of its width goes along x and along z, how high and its tone. */
interface Sown { lies: Float32Array; grows: Float32Array; solid: Block[] }
const SHADE = new Color(0.34, 0.33, 0.29);
/** Which way of drawing it, from near to far. */
const DETAILS = [0, 1, 2] as const;
/** Metres. How much further off an oak is still drawn whole; how far whoever walks may be from the middle of their cell; over how much one crown takes the place of another; how far shadows go, and those of what is low; and how large each piece of the ground is. */
const OAK = 5, CELL_OFF = 3, SWAP = 3, SHADOWS = 50, LOW_SHADOWS = 24, PIECE = 48;
/** How far they have turned: the cosine of it. */
const TURNED = Math.cos(0.12);
const rest = (v: number, m: number): number => ((v % m) + m) % m;
/** The same ground in squares, so that only those in view are drawn. */
const pieces = (land: BufferGeometry): BufferGeometry[] => {
  const p = land.attributes.position!, all = land.index!, by = new Map<string, number[]>();
  for (let i = 0; i < all.count; i += 3) {
    const key = `${Math.floor(p.getX(all.getX(i)) / PIECE)},${Math.floor(p.getZ(all.getX(i)) / PIECE)}`, list = by.get(key) ?? by.set(key, []).get(key)!;
    list.push(all.getX(i), all.getX(i + 1), all.getX(i + 2));
  }
  return [...by.values()].map((index) => {
    const g = new BufferGeometry(), own = [...new Set(index)], at = new Map(own.map((v, k) => [v, k]));
    for (const [name, a] of Object.entries(land.attributes)) { const out = new Float32Array(own.length * a.itemSize); own.forEach((v, k) => { for (let q = 0; q < a.itemSize; q++) out[k * a.itemSize + q] = a.array[v * a.itemSize + q]!; }); g.setAttribute(name, new BufferAttribute(out, a.itemSize)); }
    g.setIndex(index.map((v) => at.get(v)!));
    return g;
  });
};
/**
 * World 03: an old wood in broad daylight, with no sun in the sky over it. It goes on for
 * ever, by being the same again every `SPAN` metres. What light there is comes from somebody in it.
 */
export class ForestZone implements Zone {
  readonly id = 'forest' as const;
  readonly passages: readonly Passage[] = [{ id: 'climb', to: 'lab', position: new Vector3(CLIMB.landing.x1, LAB_Y + LANDING + 1, 4) }];
  readonly root = new Group();
  /** The stairs are in both worlds. */
  readonly climb = new Group();
  readonly screens: readonly Television[] = [];
  ready = false;
  onBuilt: () => Promise<void> = () => Promise.resolve();
  stalker: Stalker | null = null;
  private readonly s: ForestServices;
  private sizes: QualityProfile['forest'];
  private skin: number;
  /** By kind, by shape, and by how near they are. */
  private readonly trees = {} as Record<Kind, { trunk: Many; crown: Many | null }[][]>;
  /** From where to where each of those is drawn, and its crown. */
  private readonly bands = {} as Record<Kind, { trunk: Band; crown: Band }[]>;
  private readonly fars = { grows: { value: 0 } as Far, lies: { value: 0, late: true } as Far };
  private under: Under | null = null;
  private readonly sown = new Map<number, Sown>();
  /** What was in view when it was last asked. */
  private readonly view = { eye: new Vector3(), way: new Vector3(), fov: 0, aspect: 0, stale: true };
  private readonly frustum = new Frustum();
  private readonly toView = new Matrix4();
  places: Places | null = null;
  /** What leads to whoever is here. */
  trail: Trail | null = null;
  /** What four others hid from it. */
  hidden: Hidden | null = null;
  lamps: Lamps | null = null;
  private readonly low = { value: 0 };
  /** What light gets into the hollow. */
  private readonly shade = SHADE.clone();
  /** Where the way under the bank is, for what is drawn on it. */
  private readonly pass = { value: new Vector3() };
  /** Asks for what is at the other end of the way under the bank. False while there is nothing. */
  onward: () => Promise<boolean> = () => Promise.resolve(false);
  private further = false;
  private asking = 0;
  /** Seconds until the bell. */
  private bell: number = CONFIG.chime.first;
  /** Where somebody is sitting, if they are. */
  taken: () => string | null = () => null;
  private readonly posts: Collider[] = [];
  private around: Tree[] = [];
  private cell = '';
  private readonly dummy = new Object3D();
  private job: Promise<boolean> | null = null;

  constructor(s: ForestServices) { this.s = s; this.sizes = s.quality.forest; this.skin = s.quality.skin; for (const kind of Object.keys(KINDS) as Kind[]) this.bands[kind] = DETAILS.map(() => ({ trunk: { value: new Vector4() }, crown: { value: new Vector4() } })); this.range(); }

  /** Where one way of drawing them ends and the next begins. */
  private range(): void {
    const { near, middle, ferns } = this.sizes;
    for (const kind of Object.keys(KINDS) as Kind[]) {
      const n = near + (kind === 'oak' ? OAK : 0), [whole, nearly, far] = this.bands[kind] as [{ trunk: Band; crown: Band }, { trunk: Band; crown: Band }, { trunk: Band; crown: Band }];
      whole.trunk.value.set(-1, n, n, middle); nearly.trunk.value.set(n, middle, n, middle); far.trunk.value.set(middle, 1e9, n, middle);
      whole.crown.value.set(-2, -1, n, n + SWAP); nearly.crown.value.set(n - SWAP, n, middle, middle + SWAP); far.crown.value.set(middle - SWAP, middle, 1e8, 1e9);
    }
    this.fars.grows.value = ferns;
    this.fars.lies.value = this.lies;
  }
  /** How far there are stones and what has fallen. */
  private get lies(): number { return Math.max(44, this.sizes.ferns * 1.25); }
  /** By then there is nothing left of them to be seen: the next may come and go. */
  private get reach(): number { return this.sizes.reach - CELL_OFF; }

  setQuality(profile: QualityProfile): void {
    this.sizes = profile.forest;
    this.skin = profile.skin;
    this.range();
    if (this.root.parent) seen.value = this.reach;
    this.cell = '';
  }

  prepare(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    return (this.job ??= this.come().finally(() => { this.job = null; }));
  }
  private async come(): Promise<boolean> {
    const { assets } = this.s;
    try { await Promise.all([assets.fetch('lab'), assets.fetch('sunBody', this.skin), assets.fetch('wood', this.skin), ...LOOKS.map((k) => assets.fetchTexture(k))]); } catch (e) {
      console.info('What is up the stairs could not be loaded:', e);
      return false;
    }
    // A little at a time: somebody is playing meanwhile.
    if (!this.stalker) for (const _ of this.build()) await new Promise((go) => setTimeout(go, 0));
    await this.onBuilt();
    return (this.ready = true);
  }

  /** How much light gets to what is lit from above, and has that painted on it. */
  private readonly lit = { value: 1 };

  private *build(): Generator<void> {
    const { assets, physics } = this.s, tex = (k: LaterTexture): Texture => assets.texture(k), most = QUALITY.high.forest;
    const like = { pine: 'pine', oak: 'oak', birch: 'birch', dead: 'dead', fir: 'pine', hazel: 'oak' } as const, of = { pine: tex('bark'), oak: tex('oakbark'), birch: tex('birchbark'), dead: tex('bark') }, { grows, lies } = this.fars;
    const oak = createBark(of.oak, 'oak'), fallen = createBark(of.oak, 'oak', undefined, lies), plant = createLeaves(tex('plants'), 'plant', undefined, grows), solid = createSolid(), small_ = createSolid(grows), stones = createSolid(lies);
    this.root.position.y = this.climb.position.y = LAB_Y;
    const stairs = assets.mesh('lab', 'climb').clone();
    stairs.material = createStairs();
    stairs.castShadow = stairs.receiveShadow = true;
    this.climb.add(stairs);
    const c = assets.mesh('lab', 'collider_climb').geometry as BufferGeometry;
    physics.addMesh(Float32Array.from(c.attributes.position!.array), Uint32Array.from(c.index!.array), this.climb.position);

    const land = this.land();
    yield;
    const litter = createLitter(tex('litter'), tex('fall'));
    for (const piece of pieces(land)) {
      const ground = new Mesh(piece, litter);
      ground.receiveShadow = true;
      // After what stands on it, so that it is not drawn where that hides it.
      ground.renderOrder = 2;
      // Nothing gets under it, light least of all.
      ground.castShadow = true;
      this.root.add(ground);
    }
    physics.addMesh(land.attributes.position!.array as Float32Array, Uint32Array.from(land.index!.array), this.root.position);
    yield;

    seen.value = this.reach;
    for (const kind of Object.keys(KINDS) as Kind[]) {
      this.trees[kind] = [];
      for (let form = 0; form < KINDS[kind].forms.length; form++) {
        const near: { trunk: Many; crown: Many | null }[] = [];
        for (const detail of DETAILS) {
          // Room for as many as there ever are of one shape. What is drawn whole leaves its shadow to what is nearly so.
          const g = grow(kind, form, detail), many = [120, 420, 900][detail]!, band = this.bands[kind][detail]!, t = new Many(g.trunk, createBark(of[like[kind]], like[kind], band.trunk), many, detail > 0, true), l = g.crown && new Many(g.crown, createLeaves(tex('branch'), 'needles', band.crown), many, false, true);
          // From near to far, or most of it would be drawn and then hidden.
          for (const m of [t, l]) if (m) { m.mesh.renderOrder = detail - 3; this.root.add(m.mesh); }
          near.push({ trunk: t, crown: l });
          yield;
        }
        this.trees[kind].push(near);
      }
    }

    const small = Math.ceil((Math.PI * (most.ferns + CELL) ** 2) / CELL ** 2), low = (g: BufferGeometry, m: Material, each: number, shadow = false): Many => { const k = new Many(g, m, Math.ceil(small * each), shadow, true); this.root.add(k.mesh); return k; }, st = stump(), lo = log();
    this.under = {
      grass: low(grass(), plant, 12), fern: low(fern(), createLeaves(tex('frond'), 'fern', undefined, grows), 6), reed: low(reeds(), plant, 3), bramble: low(bramble(), createLeaves(tex('bramble'), 'bramble', undefined, grows), 2),
      brown: low(mushrooms(false), small_, 2), red: low(mushrooms(true), small_, 1), stoneA: low(stone(1), stones, 3, true), stoneB: low(stone(8), stones, 3, true),
      stump: low(st.bark, fallen, 1, true), stumpTop: low(st.top, stones, 1), log: low(lo.bark, fallen, 1, true), logTop: low(lo.top, stones, 1),
    };
    for (let i = 0; i < F.posts; i++) this.posts.push(physics.addCylinder(0, LAB_Y - 60, 0, 4, 0.24));

    yield;
    const chair = assets.mesh('bag', 'back_chair').clone();
    chair.material = createToolMaterial(this.shade);
    const made = new Made(assets, this.lit);
    this.places = new Places(this.s, { made, bark: oak, solid, water: createWater(this.low), chair, concrete: createPass(this.pass), earth: litter, asphalt: createAsphalt(this.pass) });
    this.root.add(this.places.root);
    const edge = this.edge(), brink = new Mesh(edge, litter);
    brink.receiveShadow = true; brink.renderOrder = 2;
    this.places.groups.hole.add(brink); this.places.block('hole', edge);
    yield;

    this.stalker = new Stalker(assets, this.s);
    // Its place is its own: only the light needs to know where the rest of the wood is.
    this.s.scene.add(this.stalker.group, this.stalker.flare, this.stalker.fires.group);
    if (this.stalker.torn) this.root.add((this.trail = new Trail(this.s.audio, this.stalker.torn)).root);
    this.trail?.root.position.set(0, -LAB_Y, 0);
    yield;
    if (this.trail && this.stalker.torn) {
      const { trail } = this, hidden = (this.hidden = new Hidden({ ...this.s, bark: (kind, form) => this.trees[kind][form]![0]!.trunk.mesh.geometry, taken: () => this.taken() }, this.places, trail, this.stalker.torn, made, this.low));
      hidden.root.position.set(0, -LAB_Y, 0);
      this.root.add(hidden.root);
      trail.whole = () => hidden.done;
      hidden.restore({}, false);
      this.lamps = new Lamps(this.s.audio, made, trail, hidden);
      this.lamps.root.position.set(0, -LAB_Y, 0);
      this.root.add(this.lamps.root);
    }
    this.plant(MOUTH.x, MOUTH.z);
  }

  /** The ground, for as far as can be seen from the last place before the wood is the same again. */
  private land(): BufferGeometry {
    const n = Math.ceil((SPAN / 2 + QUALITY.high.forest.reach + 8) / CELL), lines = (at: number, ...exact: number[]): number[] => [...new Set([...Array.from({ length: n * 2 + 1 }, (_, k) => at + (k - n) * CELL), ...exact])].sort((a, b) => a - b);
    const xs = lines(MOUTH.x, PIT.x0, PIT.x1), zs = lines(MOUTH.z, PIT.z0, PIT.z1), w = xs.length, p = new Float32Array(w * zs.length * 3), kind = new Float32Array(w * zs.length * 4), index: number[] = [];
    zs.forEach((z, j) => xs.forEach((x, i) => {
      const o = j * w + i, k = woodAt(x, z), y = swell(x, z), wet = fromPlace('pond', x, z) < WATER.r + 6 ? 1 - smoothstep(-0.15, 0.4, y - swell(placeX('pond'), placeZ('pond')) - WATER.deep + WATER.under) : 0;
      p.set([x, GROUND + y, z], o * 3);
      kind.set([k.oak, k.birch, k.damp, wet], o * 4);
      if (i + 1 >= w || j + 1 >= zs.length || noGround(x, z) || (x >= PIT.x0 && x < PIT.x1 && z >= PIT.z0 && z < PIT.z1)) return;
      index.push(o, o + w, o + 1, o + 1, o + w, o + w + 1);
    }));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('kind', new BufferAttribute(kind, 4));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  /** The same, from there to where there is none. In the measure of that place. */
  private edge(): BufferGeometry {
    const { geometry, at } = lip(), kind = new Float32Array(at.length * 4);
    at.forEach(([x, z], i) => { const k = woodAt(placeX('hole') + x, placeZ('hole') + z); kind.set([k.oak, k.birch, k.damp * 0.7, 0], i * 4); });
    geometry.setAttribute('kind', new BufferAttribute(kind, 4));
    return geometry;
  }

  /** What stands around a point: drawn, and in the way. */
  private plant(x: number, z: number): void {
    const { dummy, sizes } = this;
    if (!this.places) return;
    const cx = MOUTH.x + (cellX(x) + 0.5) * CELL, cz = MOUTH.z + (cellZ(z) + 0.5) * CELL, every = Object.values(this.trees).flat(2);
    for (const m of every) { m.trunk.begin(); m.crown?.begin(); }
    for (const t of treesNear(cx, cz, sizes.reach)) {
      // Each is put down for every way of drawing it that it may come to before the next cell. Which of them it is, is up to how far off it is.
      const d = Math.hypot(t.x - cx, t.z - cz), ways = this.trees[t.kind][t.form]!, near = sizes.near + (t.kind === 'oak' ? OAK : 0), { middle } = sizes;
      dummy.position.set(t.x, GROUND + swell(t.x, t.z), t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.set(t.wide, t.tall, t.wide);
      dummy.updateMatrix();
      const tone = t.tone + (t.burnt ? 2 : 0), here = [d < near + CELL_OFF, d < middle + CELL_OFF, d > middle - CELL_OFF];
      ways.forEach(({ trunk }, k) => { if (here[k]) trunk.put(dummy.matrix, tone, k === 1 && d < near - CELL_OFF); });
      if (!ways[0]!.crown) continue;
      // A pine does not get as much wider as it gets thicker.
      if (t.kind === 'pine') { const k = 0.65 + 0.4 * t.wide; dummy.scale.set(k, t.tall, k); dummy.updateMatrix(); }
      const off = CELL_OFF + SWAP, there = [d < near + off, d > near - off && d < middle + off, d > middle - off];
      ways.forEach(({ crown }, k) => { if (there[k]) crown?.put(dummy.matrix, t.tone); });
    }
    this.view.stale = true;
    this.places.settle(x, z);
    this.hidden?.settle(x, z);
    this.lamps?.settle(x, z);
    this.wayAt(this.dummy.position.set(x, 0, z), this.pass.value);
    ash.value.set(nearest(placeX('burnt'), x), nearest(placeZ('burnt'), z));
    this.around = treesNear(cx, cz, F.solid);
    const low = this.sow(cx, cz), solid = this.around.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz)).map((t) => ({ x: t.x, z: t.z, r: t.r, high: 7 })).concat(low);
    this.posts.forEach((c, i) => {
      const t = solid[i];
      if (t) this.s.physics.reshape(c, t.high / 2 + 0.3, t.r);
      this.s.physics.move(c, t ? t.x : 0, t ? GROUND_Y + swell(t.x, t.z) + t.high / 2 - 0.3 : LAB_Y - 60, t ? t.z : 0);
    });
  }

  /** What grows and lies under them. Of the larger of it, what is in the way. */
  private sow(cx: number, cz: number): Block[] {
    const { under, sizes, lies } = this, n = Math.ceil(lies / CELL), solid: Block[] = [], m = this.dummy.matrix, e = m.elements;
    if (!under) return solid;
    const every = LOW.map((k) => under[k]), i0 = cellX(cx), j0 = cellZ(cz);
    for (const k of every) k.begin();
    m.identity();
    const down = (all: Float32Array, dx: number, dz: number): void => {
      for (let k = 0; k < all.length; k += 8) {
        const c = all[k + 4]!, s = all[k + 5]!;
        e[0] = e[10] = c; e[2] = -s; e[8] = s; e[5] = all[k + 6]!; e[12] = all[k + 1]! + dx; e[13] = all[k + 2]!; e[14] = all[k + 3]! + dz;
        every[all[k]!]!.put(m, all[k + 7]!);
      }
    };
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const d = Math.hypot((i - i0) * CELL, (j - j0) * CELL);
      if (d > lies + CELL) continue;
      const a = rest(i, CELLS), b = rest(j, CELLS), key = b * CELLS + a, dx = (i - a) * CELL, dz = (j - b) * CELL;
      let cell = this.sown.get(key);
      if (!cell) this.sown.set(key, (cell = this.scatter(a, b)));
      down(cell.lies, dx, dz);
      if (d < sizes.ferns + CELL) down(cell.grows, dx, dz);
      if (d < F.solid + CELL) for (const q of cell.solid) solid.push({ ...q, x: q.x + dx, z: q.z + dz });
    }
    return solid;
  }

  /** What there is in one cell. It is always the same, and only worked out once. */
  private scatter(i: number, j: number): Sown {
    const lies: number[] = [], grows: number[] = [], solid: Block[] = [], mx = MOUTH.x + (i + 0.5) * CELL, mz = MOUTH.z + (j + 0.5) * CELL;
    const set = (what: Low, x: number, z: number, size: number, yaw: number, tone: number, sunk = 0, high = 1): void => { const k = LOW.indexOf(what); (k < GROWS ? lies : grows).push(k, x, GROUND + swell(x, z) - sunk, z, size * Math.cos(yaw), size * Math.sin(yaw), size * high, tone); };
    const free = (x: number, z: number, by: number): boolean => {
      const dx = x - nearest(MOUTH.x, x), dz = z - nearest(MOUTH.z, z);
      if (Math.abs(dx) < 1.35 + by && dz > -5.2 - by && dz < 1.6 + by) return false;
      // Neither under the bank nor through it, nor on what is left of the road.
      if (fromPlace('way', x, z) < 14.5 || onRoad(x, z) || inHole(x, z, HOLE.r + 0.5) || isBare(x, z) || (fromPlace('front', x, z) < 5.6 && Math.abs(z - nearest(placeZ('front'), z)) < 5)) return false;
      for (const t of treesNear(x, z, 1.6)) if (Math.hypot(t.x - x, t.z - z) < t.r + by) return false;
      return true;
    };
    const { oak, birch, damp } = woodAt(mx, mz), r = (q: number): number => dice(i, j, 20 + q), pond = fromPlace('pond', mx, mz), special = PLACE_IDS.some((id) => id !== 'pond' && fromPlace(id, mx, mz) < PLACES[id].r - 2);
    const X = (q: number): number => MOUTH.x + (i + r(q)) * CELL, Z = (q: number): number => MOUTH.z + (j + r(q + 0.5)) * CELL;
    // Stones come together, and so does whatever has fallen.
    if (pond > 11 && !special) {
      const rocky = r(1) < 0.12;
      for (let k = 0; k < (rocky ? 4 : r(2) < 0.22 ? 1 : 0); k++) { const x = X(100 + k), z = Z(100 + k), size = 0.35 + 1.15 * r(110 + k) ** 2; if (free(x, z, size * 0.4)) { set(k % 2 ? 'stoneA' : 'stoneB', x, z, size, r(120 + k) * 6.28, 0, size * 0.08, 0.7 + 0.7 * r(130 + k)); if (size > 0.95) solid.push({ x, z, r: size * 0.42, high: size * 0.36 }); } }
      const fell = r(3), x = X(4), z = Z(4), yaw = r(5) * 6.28;
      if (fell < 0.05 && free(x, z, 0.6)) { const size = 0.8 + 0.8 * r(6); set('stump', x, z, size, yaw, r(7)); set('stumpTop', x, z, size, yaw, 0); solid.push({ x, z, r: 0.34 * size, high: 0.46 * size }); }
      else if (fell > 0.945 && [-2, -1, 0, 1, 2].every((q) => free(x + Math.cos(yaw) * q, z - Math.sin(yaw) * q, 0.35) && Math.abs(swell(x + Math.cos(yaw) * q, z - Math.sin(yaw) * q) - swell(x, z)) < 0.12)) { const size = 0.8 + 0.5 * r(6); set('log', x, z, size, yaw, r(7)); set('logTop', x, z, size, yaw, 0); for (const q of [-1.7, -0.85, 0, 0.85, 1.7]) solid.push({ x: x + Math.cos(yaw) * q * size, z: z - Math.sin(yaw) * q * size, r: 0.13 * size, high: 0.22 * size }); }
    }
    const live = spared(mx, mz);
    // Whole patches of one thing, and then of another.
    const patch = vary(mx, mz, 0), other = vary(mx, mz, 2.2), pine = Math.max(0, 1 - oak - birch);
    for (let k = 0; k < 17; k++) {
      const x = X(k), z = Z(k), what = r(40 + k), tone = r(60 + k), yaw = r(80 + k) * 6.28, size = 0.7 + 0.6 * r(90 + k);
      if (pond < 14) { const water = fromPlace('pond', x, z); if (water < 10.6) { if (water > 7.6 && what < 0.5 && Math.abs(Math.atan2(z - nearest(placeZ('pond'), z), x - nearest(placeX('pond'), x))) > 0.3) set('reed', x, z, size, yaw, tone, 0.1); continue; } }
      if (r(140 + k) > live || !free(x, z, 0.12)) continue;
      const thick = special ? 0.45 : 1, green = 0.2 + 0.45 * birch + 0.3 * oak * other + (pond < 20 ? 0.3 : 0);
      if (what < green * thick) set('grass', x, z, size * (0.7 + 0.5 * birch), yaw, tone, 0, 0.7 + 0.7 * tone);
      else if (what < (green + 0.42 * smoothstep(0.42, 0.62, patch) * (0.35 + damp)) * thick) set('fern', x, z, 0.45 + 0.95 * r(90 + k), yaw, tone, 0.02);
      else if (what > 0.955 && patch < 0.42 && !special) set('bramble', x, z, 0.8 + 0.7 * r(90 + k), yaw, tone);
      else if (k > 13 && what > 0.88) set(pine + birch > 0.5 ? 'red' : 'brown', x, z, 0.8 + 0.7 * r(90 + k), yaw, tone);
    }
    return { lies: Float32Array.from(lies), grows: Float32Array.from(grows), solid };
  }

  /** For the checks: the trees about the way out. */
  near(reach: number): Tree[] { return treesNear(MOUTH.x, MOUTH.z, reach); }

  save(into: Record<string, number>): void { this.stalker?.save(into); this.trail?.save(into); this.hidden?.save(into); this.lamps?.save(into); }
  restore(from: Readonly<Record<string, number>>): void { this.stalker?.restore(from); this.trail?.restore(from); this.hidden?.restore(from, (this.trail?.out ?? 0) > HUB); this.lamps?.restore(from); this.led(); this.bar();
    // Before there is a light to get to where it sits, nobody has met it: not even who had, when the way was shorter.
    if (this.stalker && !this.stalker.over && !this.stalker.lead.there) this.stalker.reset();
  }
  reset(): void { this.stalker?.reset(); this.trail?.restore({}); this.hidden?.restore({}, false); this.lamps?.restore({}); this.led(); this.bar(); }
  /** Whoever is here is where it all leads, and there is less of the day the nearer that is. */
  private led(): void {
    const { stalker, trail } = this;
    if (!stalker || !trail) return;
    const { dusk, weighs } = CONFIG.trail, from = trail.carried ?? trail.at, gone = (trail.out + weighs * (this.hidden?.back ?? 0)) / (TRAIL.length + weighs * SUITS.length);
    Object.assign(stalker.lead, { x: from.x, z: from.z, day: 1 - (1 - dusk) * gone, there: trail.out >= TRAIL.length - 1 });
  }

  enter(): void { this.s.scene.add(this.root, this.climb); this.cell = ''; seen.value = this.reach; veil.value = 1; }
  exit(): void { this.root.removeFromParent(); this.climb.removeFromParent(); this.stalker?.hide(); this.trail?.hush(); this.hidden?.hush(); this.lamps?.hush(); gloom.value = 1; }

  attend(dt: number, player: Vector3, observer: Observer): void {
    this.trail?.update(dt, player);
    if (this.hidden) { this.lit.value = gloom.value * (0.45 + 0.55 * (this.stalker?.light.strength ?? 1)); this.hidden.update(dt, player, observer); }
    this.lamps?.update(dt, player, this.stalker?.night ?? 0);
    this.led();
    this.stalker?.update(dt, player, observer);
    if (this.stalker?.over) this.lead(dt, player, observer);
  }
  /** Now that there is nobody in it any more, a bell can be heard, and it is not from here. */
  private lead(dt: number, player: Vector3, observer: Observer): void {
    const { places } = this;
    if (!places) return;
    if (!this.further) {
      if (this.asking <= 0) { this.asking = 20; void this.onward().then((there) => { this.further = there; }); } else this.asking -= dt;
      return;
    }
    const at = this.wayAt(player, this.probe), far = Math.hypot(player.x - at.x, player.z - at.z);
    at.x -= PASS.end; at.y += 1.3; at.z -= PASS.off;
    if (!places.way && (far > 40 || !observer.sees(at))) places.unbar(true);
    if (!places.way || (this.bell -= dt) > 0 || far < 6) return;
    const { wood, volume, near } = CONFIG.chime;
    this.bell = wood;
    this.s.audio.play('chime', { bus: 'outdoor', group: 'effects', position: { x: at.x, y: at.y, z: at.z }, volume, near, lowpass: 1500, echo: 0.8 });
  }
  /** Somebody has come back through it. */
  arrive(): void { this.further = true; this.places?.unbar(true); }
  private readonly probe = new Vector3();
  /** Nothing is known yet of what comes after, or everything is. */
  private bar(): void { const open = this.further && this.stalker?.over === true; this.bell = CONFIG.chime.first; this.places?.unbar(open); }
  update(dt: number, player: Vector3): void {
    this.places?.update(dt, player, this.taken());
    const cell = `${cellX(player.x)},${cellZ(player.z)}`;
    if (cell === this.cell) return;
    this.cell = cell;
    this.plant(player.x, player.z);
  }

  /** Only what is in view is drawn, and what may leave its shadow there. Asked again once they have turned or walked enough for it to matter. */
  updateView(eye: Vector3, camera = this.s.camera): void {
    const { view, frustum, toView, under, probe } = this;
    if (!under) return;
    gloom.value = 1 - 0.96 * (this.stalker?.night ?? 0);
    this.shade.copy(SHADE).multiplyScalar(gloom.value);
    camera.getWorldDirection(probe);
    if (!view.stale && view.way.dot(probe) > TURNED && view.eye.distanceToSquared(eye) < 4 && view.fov === camera.fov && view.aspect === camera.aspect) return;
    Object.assign(view, { stale: false, fov: camera.fov, aspect: camera.aspect });
    view.way.copy(probe); view.eye.copy(eye);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(toView.multiplyMatrices(camera.projectionMatrix, toView.copy(camera.matrixWorld).invert()));
    const sides = frustum.planes.slice(0, 4), { x: ex, z: ez } = eye;
    // As if each were in a ball: how high its middle is, and how large. And as much again as they may turn or walk before it is asked again.
    const within = (up: number, r: number) => (x: number, y: number, z: number): boolean => { const by = r + 2 + 0.13 * Math.hypot(x - ex, z - ez); return sides.every((p) => p.normal.x * x + p.normal.y * (y + LAB_Y + up) + p.normal.z * z + p.constant > -by); };
    const casts = (far: number) => (x: number, z: number): boolean => Math.hypot(x - ex, z - ez) < far, tall = casts(SHADOWS), short = casts(LOW_SHADOWS), tree = within(8, 13), low = within(0.5, 2.6);
    for (const m of Object.values(this.trees).flat(2)) { m.trunk.sift(tree, tall); m.crown?.sift(tree, tall); }
    for (const k of LOW) under[k].sift(low, short);
  }

  /** A point as it is from the middle of the way under the bank, the nearest there is of it. */
  private below(p: Vector3): readonly [number, number, number] { return [p.x - nearest(placeX('way'), p.x), p.z - nearest(placeZ('way'), p.z), p.y - GROUND_Y - swell(placeX('way'), placeZ('way'))]; }
  /** Past the middle of it, going in: where one is, from there. */
  crossing(p: Vector3): { x: number; y: number; z: number } | null {
    const [x, z, y] = this.below(p);
    return z > 0.2 && inPass(x, z, y) !== null ? { x, y, z } : null;
  }
  /** Where its middle is, as near the player as there is one. */
  wayAt(p: Vector3, out: Vector3): Vector3 { return out.set(nearest(placeX('way'), p.x), GROUND_Y + swell(placeX('way'), placeZ('way')), nearest(placeZ('way'), p.z)); }

  /** 0 in the open, 1 where nothing of the sky gets to. */
  private depth(p: Vector3): number {
    if (this.hidden?.within(p)) return 0.8;
    if (fromPlace('way', p.x, p.z) < 10) return 0.85 * underneath(...this.below(p));
    if (p.y > GROUND_Y - 0.25 || !inStairs(p.x, p.z, 0.4)) return 0;
    return p.z > CLIMB.open ? 0.35 * smoothstep(0, 2.4, GROUND_Y - p.y) : 0.35 + 0.65 * smoothstep(0, 2.2, CLIMB.open - p.z + Math.max(0, p.x - CLIMB.landing.x1));
  }
  lightAt(p: Vector3, out: Color): Color {
    const d = this.depth(p), k = (1 - d) ** 1.6, day = this.stalker?.light.strength ?? 1, sky = 1 - 0.97 * (this.stalker?.night ?? 0);
    return out.setRGB(0.05 * sky + k * (0.42 * sky + 0.62 * day), 0.047 * sky + k * (0.45 * sky + 0.5 * day), 0.043 * sky + k * (0.42 * sky + 0.34 * day));
  }
  surfaceAt(p: Vector3): Surface { return this.wet(p) ? 'water' : (inStairs(p.x, p.z) && p.y < GROUND_Y + 0.05) || onRoad(p.x, p.z) || inPass(...this.below(p)) !== null ? 'stone' : 'grass'; }
  private wet(p: Vector3): boolean { return fromPlace('pond', p.x, p.z) < WATER.r + 2 && p.y < GROUND_Y + swell(placeX('pond'), placeZ('pond')) + WATER.deep - WATER.under - this.low.value - 0.04; }
  enclosure(p: Vector3): number { return this.depth(p); }
  opening(p: Vector3): number { return 1 - this.depth(p); }
  size(): number { return 0.4; }
  placeAt(p: Vector3): string | null { return inStairs(p.x, p.z) && p.y < GROUND_Y - 0.3 ? 'forest:stairs' : Math.hypot(p.x - MOUTH.x, p.z - MOUTH.z) < 8 ? 'forest:mouth' : `forest:${PLACE_IDS.find((id) => fromPlace(id, p.x, p.z) < PLACES[id].r) ?? 'wood'}`; }
  floorAt(x: number, z: number): number { return LAB_Y + floorHeight(x, z); }
  clear(a: Vector3, b: Vector3): boolean {
    // Out of the stairs one sees what is near, and the sky.
    if ([a, b].some((p) => p.y < GROUND_Y - 0.2 && inStairs(p.x, p.z, 0.4)) && Math.hypot(a.x - b.x, a.z - b.z) > 6) return false;
    return inSight(a.x, a.z, b.x, b.z);
  }
  reachable(): readonly Near[] { return this.stalker?.reachable() ?? []; }
  station(id: string): Station | null { return this.places?.stations.get(id) ?? null; }
  picture(index: number): HTMLCanvasElement | null { return this.hidden?.picture(index) ?? null; }
  /** Nobody has been met yet, and the light is where it was. */
  get quiet(): boolean { const { stalker, trail } = this; return stalker !== null && !stalker.up && stalker.act === 'away' && trail?.burns === true; }
  /** The same wood again: they are put back where they were, a whole wood ago. */
  wrap(p: Vector3): { dx: number; dz: number } | null {
    const dx = nearest(p.x, MOUTH.x) - p.x, dz = nearest(p.z, MOUTH.z) - p.z;
    if (Math.abs(dx) < 1 && Math.abs(dz) < 1) return null;
    this.stalker?.shift(dx, dz);
    put.value.x += dx;
    put.value.y += dz;
    return { dx, dz };
  }
}
