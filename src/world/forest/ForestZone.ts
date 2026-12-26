import { BufferAttribute, BufferGeometry, Color, Group, Mesh, Object3D, Vector3, type Material, type Scene, type Texture } from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { LaterTexture } from '../../assets/manifest.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { QUALITY, type QualityProfile } from '../../config/quality.ts';
import type { Observer } from '../../entities/Entity.ts';
import { Stalker, type StalkerServices } from '../../entities/sun/Stalker.ts';
import { smoothstep } from '../../core/math.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createAsphalt, createBark, createLeaves, createLitter, createPass, createSolid, createStairs, createWater, ash, put, seen } from '../../rendering/forestMaterial.ts';
import { createToolMaterial } from '../../rendering/toolMaterial.ts';
import type { Station } from '../../interactions/Station.ts';
import type { Television } from '../hills/Television.ts';
import { LAB_Y } from '../lab/layout.ts';
import { PASS, inPass, underneath } from '../passage.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { bramble, fern, grass, grow, log, mushrooms, reeds, stone, stump } from './growth.ts';
import { Many } from './Many.ts';
import { Trail } from './Trail.ts';
import { Places, type PlaceServices } from './places.ts';
import { CELL, CLIMB, GROUND, GROUND_Y, KINDS, LANDING, MOUTH, PIT, PLACES, PLACE_IDS, SPAN, TRAIL, WATER, cellX, cellZ, dice, floorHeight, fromPlace, inSight, inStairs, nearest, onRoad, placeX, placeZ, spared, swell, treesNear, woodAt, type Kind, type Tree } from './layout.ts';

export interface ForestServices extends StalkerServices, PlaceServices { scene: Scene; assets: AssetLoader; audio: AudioEngine; physics: PhysicsWorld; quality: QualityProfile }

const F = CONFIG.forest;
const LOOKS = ['bark', 'branch', 'frond', 'litter', 'oakbark', 'birchbark', 'bramble', 'plants', 'fall', 'worn'] as const;
/** Smooth chance, the same again with the wood: 0 to 1. */
const vary = (x: number, z: number, of: number): number => { const a = (Math.PI * 2) / SPAN, u = x * a + of, v = z * a - of; return 0.5 + 0.17 * Math.sin(9 * u + 4 * v + 1) + 0.17 * Math.sin(11 * v - 6 * u + 2) + 0.14 * Math.sin(17 * u + 13 * v) + 0.12 * Math.sin(5 * v + 19 * u + 4); };
type Under = Record<'grass' | 'fern' | 'reed' | 'bramble' | 'brown' | 'red' | 'stoneA' | 'stoneB' | 'stump' | 'stumpTop' | 'log' | 'logTop', Many>;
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
  private under: Under | null = null;
  places: Places | null = null;
  /** What leads to whoever is here. */
  trail: Trail | null = null;
  /** What light gets into the hollow. */
  private readonly shade = new Color(0.34, 0.33, 0.29);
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

  constructor(s: ForestServices) { this.s = s; this.sizes = s.quality.forest; this.skin = s.quality.skin; }

  setQuality(profile: QualityProfile): void {
    this.sizes = profile.forest;
    this.skin = profile.skin;
    if (this.root.parent) seen.value = this.sizes.reach;
    this.cell = '';
  }

  prepare(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    return (this.job ??= this.come().finally(() => { this.job = null; }));
  }
  private async come(): Promise<boolean> {
    const { assets } = this.s;
    try { await Promise.all([assets.fetch('lab'), assets.fetch('sunBody', this.skin), ...LOOKS.map((k) => assets.fetchTexture(k))]); } catch (e) {
      console.info('What is up the stairs could not be loaded:', e);
      return false;
    }
    // A little at a time: somebody is playing meanwhile.
    if (!this.stalker) for (const _ of this.build()) await new Promise((go) => setTimeout(go, 0));
    await this.onBuilt();
    return (this.ready = true);
  }

  private *build(): Generator<void> {
    const { assets, physics } = this.s, tex = (k: LaterTexture): Texture => assets.texture(k), most = QUALITY.high.forest;
    const trunks = { pine: createBark(tex('bark')), oak: createBark(tex('oakbark'), 'oak'), birch: createBark(tex('birchbark'), 'birch'), dead: createBark(tex('bark'), 'dead') }, bark: Record<Kind, Material> = { ...trunks, fir: trunks.pine, hazel: trunks.oak };
    const leaves = createLeaves(tex('bramble'), 'bramble'), needles = createLeaves(tex('branch'), 'needles'), plant = createLeaves(tex('plants'), 'plant'), solid = createSolid();
    this.root.position.y = this.climb.position.y = LAB_Y;
    const stairs = assets.mesh('lab', 'climb').clone();
    stairs.material = createStairs();
    stairs.castShadow = stairs.receiveShadow = true;
    this.climb.add(stairs);
    const c = assets.mesh('lab', 'collider_climb').geometry as BufferGeometry;
    physics.addMesh(Float32Array.from(c.attributes.position!.array), Uint32Array.from(c.index!.array), this.climb.position);

    const land = this.land();
    yield;
    const litter = createLitter(tex('litter'), tex('fall')), ground = new Mesh(land, litter);
    ground.receiveShadow = true;
    // Nothing gets under it, light least of all.
    ground.castShadow = true;
    physics.addMesh(land.attributes.position!.array as Float32Array, Uint32Array.from(land.index!.array), this.root.position);
    this.root.add(ground);
    yield;

    seen.value = this.sizes.reach;
    for (const kind of Object.keys(KINDS) as Kind[]) {
      this.trees[kind] = [];
      for (let form = 0; form < KINDS[kind].forms.length; form++) {
        const near: { trunk: Many; crown: Many | null }[] = [];
        for (const detail of [0, 1, 2] as const) {
          // Room for as many as there ever are of one shape. From far away nothing of it falls on anything.
          const g = grow(kind, form, detail), many = [120, 320, 900][detail]!, t = new Many(g.trunk, bark[kind], many, detail < 2), l = g.crown && new Many(g.crown, needles, many, false);
          this.root.add(t.mesh);
          if (l) this.root.add(l.mesh);
          near.push({ trunk: t, crown: l });
          yield;
        }
        this.trees[kind].push(near);
      }
    }

    const small = Math.ceil((Math.PI * (most.ferns + CELL) ** 2) / CELL ** 2), low = (g: BufferGeometry, m: Material, each: number, shadow = false): Many => { const k = new Many(g, m, Math.ceil(small * each), shadow); this.root.add(k.mesh); return k; }, st = stump(), lo = log();
    this.under = {
      grass: low(grass(), plant, 12), fern: low(fern(), createLeaves(tex('frond'), 'fern'), 6), reed: low(reeds(), plant, 3), bramble: low(bramble(), leaves, 2),
      brown: low(mushrooms(false), solid, 2), red: low(mushrooms(true), solid, 1), stoneA: low(stone(1), solid, 3, true), stoneB: low(stone(8), solid, 3, true),
      stump: low(st.bark, bark.oak, 1, true), stumpTop: low(st.top, solid, 1), log: low(lo.bark, bark.oak, 1, true), logTop: low(lo.top, solid, 1),
    };
    for (let i = 0; i < F.posts; i++) this.posts.push(physics.addCylinder(0, LAB_Y - 60, 0, 4, 0.24));

    yield;
    const chair = assets.mesh('bag', 'back_chair').clone();
    chair.material = createToolMaterial(this.shade);
    this.places = new Places(this.s, { bark: bark.oak, solid, water: createWater(), chair, concrete: createPass(this.pass), earth: litter, asphalt: createAsphalt(this.pass) });
    this.root.add(this.places.root);
    yield;

    this.stalker = new Stalker(assets, this.s);
    // Its place is its own: only the light needs to know where the rest of the wood is.
    this.s.scene.add(this.stalker.group);
    if (this.stalker.torn) this.root.add((this.trail = new Trail(this.s.audio, this.stalker.torn)).root);
    this.trail?.root.position.set(0, -LAB_Y, 0);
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
      if (i + 1 >= w || j + 1 >= zs.length || (x >= PIT.x0 && x < PIT.x1 && z >= PIT.z0 && z < PIT.z1)) return;
      index.push(o, o + w, o + 1, o + 1, o + w, o + w + 1);
    }));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('kind', new BufferAttribute(kind, 4));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  /** What stands around a point: drawn, and in the way. */
  private plant(x: number, z: number): void {
    const { dummy, sizes } = this;
    if (!this.places) return;
    const cx = MOUTH.x + (cellX(x) + 0.5) * CELL, cz = MOUTH.z + (cellZ(z) + 0.5) * CELL, every = Object.values(this.trees).flat(2);
    for (const m of every) { m.trunk.begin(); m.crown?.begin(); }
    for (const t of treesNear(cx, cz, sizes.reach)) {
      const d = Math.hypot(t.x - cx, t.z - cz), { trunk, crown } = this.trees[t.kind][t.form]![d < sizes.near + t.r * 5 ? 0 : d < sizes.middle ? 1 : 2]!;
      dummy.position.set(t.x, GROUND + swell(t.x, t.z), t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.set(t.wide, t.tall, t.wide);
      dummy.updateMatrix();
      trunk.put(dummy.matrix, t.tone + (t.burnt ? 2 : 0));
      // A pine does not get as much wider as it gets thicker.
      if (t.kind === 'pine') { const k = 0.65 + 0.4 * t.wide; dummy.scale.set(k, t.tall, k); dummy.updateMatrix(); }
      crown?.put(dummy.matrix, t.tone);
    }
    for (const m of every) { m.trunk.end(); m.crown?.end(); }
    this.places.settle(x, z);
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
  private sow(cx: number, cz: number): { x: number; z: number; r: number; high: number }[] {
    const { dummy, under, sizes } = this, big = Math.max(34, sizes.ferns * 1.5), n = Math.ceil(big / CELL), solid: { x: number; z: number; r: number; high: number }[] = [];
    if (!under) return solid;
    const every = Object.values(under), i0 = cellX(cx), j0 = cellZ(cz);
    for (const m of every) m.begin();
    const set = (what: keyof Under, x: number, z: number, size: number, yaw: number, tone: number, sunk = 0, high = 1): void => { dummy.position.set(x, GROUND + swell(x, z) - sunk, z); dummy.rotation.set(0, yaw, 0); dummy.scale.set(size, size * high, size); dummy.updateMatrix(); under[what].put(dummy.matrix, tone); };
    const free = (x: number, z: number, by: number): boolean => {
      const dx = x - nearest(MOUTH.x, x), dz = z - nearest(MOUTH.z, z);
      if (Math.abs(dx) < 1.35 + by && dz > -5.2 - by && dz < 1.6 + by) return false;
      // Neither under the bank nor through it, nor on what is left of the road.
      if (fromPlace('way', x, z) < 14.5 || onRoad(x, z)) return false;
      for (const t of treesNear(x, z, 1.6)) if (Math.hypot(t.x - x, t.z - z) < t.r + by) return false;
      return true;
    };
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const mx = MOUTH.x + (i + 0.5) * CELL, mz = MOUTH.z + (j + 0.5) * CELL, d = Math.hypot(mx - cx, mz - cz);
      if (d > big) continue;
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
      if (d > sizes.ferns) continue;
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
    }
    for (const m of every) m.end();
    return solid;
  }

  /** For the checks: the trees about the way out. */
  near(reach: number): Tree[] { return treesNear(MOUTH.x, MOUTH.z, reach); }

  save(into: Record<string, number>): void { this.stalker?.save(into); this.trail?.save(into); }
  restore(from: Readonly<Record<string, number>>): void { this.stalker?.restore(from); this.trail?.restore(from); this.led(); this.bar(); }
  reset(): void { this.stalker?.reset(); this.trail?.restore({}); this.led(); this.bar(); }
  /** Whoever is here is where it all leads, and there is less of the day the nearer that is. */
  private led(): void {
    const { stalker, trail } = this;
    if (!stalker || !trail) return;
    Object.assign(stalker.lead, { x: trail.at.x, z: trail.at.z, day: 1 - (1 - CONFIG.trail.dusk) * trail.gone, there: trail.out >= TRAIL.length - 1 });
  }

  enter(): void { this.s.scene.add(this.root, this.climb); this.cell = ''; seen.value = this.sizes.reach; }
  exit(): void { this.root.removeFromParent(); this.climb.removeFromParent(); this.stalker?.hide(); this.trail?.hush(); }

  attend(dt: number, player: Vector3, observer: Observer): void {
    this.trail?.update(dt, player);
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

  updateView(): void { /* It is all there, or it is not. */ }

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
    if (fromPlace('way', p.x, p.z) < 10) return 0.85 * underneath(...this.below(p));
    if (p.y > GROUND_Y - 0.25 || !inStairs(p.x, p.z, 0.4)) return 0;
    return p.z > CLIMB.open ? 0.35 * smoothstep(0, 2.4, GROUND_Y - p.y) : 0.35 + 0.65 * smoothstep(0, 2.2, CLIMB.open - p.z + Math.max(0, p.x - CLIMB.landing.x1));
  }
  lightAt(p: Vector3, out: Color): Color {
    const d = this.depth(p), k = (1 - d) ** 1.6, day = this.stalker?.light.strength ?? 1;
    return out.setRGB(0.05 + k * (0.42 + 0.62 * day), 0.047 + k * (0.45 + 0.5 * day), 0.043 + k * (0.42 + 0.34 * day));
  }
  surfaceAt(p: Vector3): Surface { return this.wet(p) ? 'water' : (inStairs(p.x, p.z) && p.y < GROUND_Y + 0.05) || onRoad(p.x, p.z) || inPass(...this.below(p)) !== null ? 'stone' : 'grass'; }
  private wet(p: Vector3): boolean { return fromPlace('pond', p.x, p.z) < WATER.r + 2 && p.y < GROUND_Y + swell(placeX('pond'), placeZ('pond')) + WATER.deep - WATER.under - 0.04; }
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
  station(id: string): Station | null { return this.places?.stations.get(id) ?? null; }
  picture(): HTMLCanvasElement | null { return null; }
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
