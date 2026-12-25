import { BufferAttribute, BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, Vector3, type Scene } from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { QUALITY, type QualityProfile } from '../../config/quality.ts';
import type { Observer } from '../../entities/Entity.ts';
import { Stalker, type StalkerServices } from '../../entities/sun/Stalker.ts';
import { smoothstep } from '../../core/math.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createBark, createLeaves, createLitter, createStairs, seen } from '../../rendering/forestMaterial.ts';
import type { Station } from '../../interactions/Station.ts';
import type { Television } from '../hills/Television.ts';
import { LAB_Y } from '../lab/layout.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { farPine, fern, pine } from './growth.ts';
import { CLIMB, GROUND, GROUND_Y, LANDING, MOUTH, PIT, ROW, ROWS, SPAN, floorHeight, inSight, inStairs, lineOf, nearest, rowOf, swell, treesNear, type Tree } from './layout.ts';

export interface ForestServices extends StalkerServices { scene: Scene; assets: AssetLoader; audio: AudioEngine; physics: PhysicsWorld; quality: QualityProfile }

const F = CONFIG.forest;
/** One kind of thing, many times over, each with a tone of its own. */
class Many {
  readonly mesh: InstancedMesh;
  private readonly tones: InstancedBufferAttribute;
  private n = 0;
  constructor(geometry: BufferGeometry, material: ConstructorParameters<typeof InstancedMesh>[1], most: number, shadow: boolean) {
    this.tones = new InstancedBufferAttribute(new Float32Array(most), 1);
    geometry.setAttribute('tone', this.tones);
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
  }
  begin(): void { this.n = 0; }
  put(m: Matrix4, tone: number): void { if (this.n >= this.tones.count) return; this.mesh.setMatrixAt(this.n, m); this.tones.setX(this.n++, tone); }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = this.tones.needsUpdate = true; }
}

/**
 * World 03: a wood that somebody planted, in broad daylight, with no sun in the sky over it. It goes on for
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
  private near: [{ trunk: Many; crown: Many }, { trunk: Many; crown: Many }] | null = null;
  private far: { trunk: Many; crown: Many } | null = null;
  private ferns: Many | null = null;
  private readonly posts: Collider[] = [];
  private around: Tree[] = [];
  private cell = '';
  private readonly dummy = new Object3D();
  private job: Promise<boolean> | null = null;

  constructor(s: ForestServices) { this.s = s; this.sizes = s.quality.forest; }

  setQuality(profile: QualityProfile): void {
    this.sizes = profile.forest;
    seen.value = this.sizes.reach;
    this.cell = '';
  }

  prepare(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    return (this.job ??= this.come().finally(() => { this.job = null; }));
  }
  private async come(): Promise<boolean> {
    const { assets } = this.s;
    try { await Promise.all([assets.fetch('lab'), assets.fetch('sunBody'), ...(['bark', 'branch', 'frond', 'litter'] as const).map((k) => assets.fetchTexture(k))]); } catch (e) {
      console.info('What is up the stairs could not be loaded:', e);
      return false;
    }
    if (!this.root.children.length) this.build();
    await this.onBuilt();
    return (this.ready = true);
  }

  private build(): void {
    const { assets, physics } = this.s, most = QUALITY.high.forest, bark = createBark(assets.texture('bark')), leaves = createLeaves(assets.texture('branch'), false);
    this.root.position.y = this.climb.position.y = LAB_Y;
    const stairs = assets.mesh('lab', 'climb').clone();
    stairs.material = createStairs();
    stairs.castShadow = stairs.receiveShadow = true;
    this.climb.add(stairs);
    const c = assets.mesh('lab', 'collider_climb').geometry as BufferGeometry;
    physics.addMesh(Float32Array.from(c.attributes.position!.array), Uint32Array.from(c.index!.array), this.climb.position);

    const land = this.land(), ground = new Mesh(land, createLitter(assets.texture('litter')));
    ground.receiveShadow = true;
    // Nothing gets under it, light least of all.
    ground.castShadow = true;
    physics.addMesh(land.attributes.position!.array as Float32Array, Uint32Array.from(land.index!.array), this.root.position);
    this.root.add(ground);

    // Room for as much as there can ever be: how much of it is drawn can change at any moment.
    seen.value = this.sizes.reach;
    const close = Math.ceil((Math.PI * (most.near + ROW) ** 2) / ROW ** 2) + 8, all = Math.ceil((Math.PI * (most.reach + ROW) ** 2) / ROW ** 2) + 8;
    const kind = (k: 0 | 1): { trunk: Many; crown: Many } => { const g = pine(k, 1); return { trunk: new Many(g.trunk, bark, close, true), crown: new Many(g.crown, leaves, close, false) }; }, g = farPine(1);
    this.near = [kind(0), kind(1)];
    this.far = { trunk: new Many(g.trunk, bark, all, true), crown: new Many(g.crown, leaves, all, false) };
    this.ferns = new Many(fern(), createLeaves(assets.texture('frond'), true), 900, false);
    for (const t of [...this.near, this.far]) this.root.add(t.trunk.mesh, t.crown.mesh);
    this.root.add(this.ferns.mesh);
    for (let i = 0; i < F.posts; i++) this.posts.push(physics.addCylinder(0, LAB_Y - 60, 0, 4, 0.24));

    this.stalker = new Stalker(assets, this.s);
    // Its place is its own: only the light needs to know where the rest of the wood is.
    this.s.scene.add(this.stalker.group);
    this.plant(MOUTH.x, MOUTH.z);
  }

  /** The ground, for as far as can be seen from the last place before the wood is the same again. */
  private land(): BufferGeometry {
    const far = SPAN / 2 + QUALITY.high.forest.reach + 8, lines = (at: number, ...exact: number[]): number[] => {
      const all: number[] = [...exact];
      for (let v = -far; v <= far; v += 4) if (!exact.some((e) => Math.abs(at + v - e) < 1)) all.push(at + v);
      return all.sort((a, b) => a - b);
    };
    const xs = lines(MOUTH.x, PIT.x0, PIT.x1), zs = lines(MOUTH.z, PIT.z0, PIT.z1), w = xs.length, p = new Float32Array(w * zs.length * 3), index: number[] = [];
    zs.forEach((z, j) => xs.forEach((x, i) => {
      p.set([x, GROUND + swell(x, z), z], (j * w + i) * 3);
      if (i + 1 >= w || j + 1 >= zs.length || (x >= PIT.x0 && x < PIT.x1 && z >= PIT.z0 && z < PIT.z1)) return;
      const o = j * w + i;
      index.push(o, o + w, o + 1, o + 1, o + w, o + w + 1);
    }));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  /** What stands around a point: drawn, and in the way. */
  private plant(x: number, z: number): void {
    const { near, far, ferns, dummy, sizes } = this;
    if (!near || !far || !ferns) return;
    const cx = MOUTH.x + (rowOf(x) + 0.5) * ROW, cz = MOUTH.z + (lineOf(z) + 0.5) * ROW, every = [near[0].trunk, near[0].crown, near[1].trunk, near[1].crown, far.trunk, far.crown];
    for (const m of every) m.begin();
    for (const t of treesNear(cx, cz, sizes.reach)) {
      const close = Math.hypot(t.x - cx, t.z - cz) < sizes.near, kind = close ? near[t.kind] : far;
      dummy.position.set(t.x, GROUND + swell(t.x, t.z), t.z);
      dummy.rotation.set(0, t.yaw, 0);
      dummy.scale.set(t.r, t.tall, t.r);
      dummy.updateMatrix();
      kind.trunk.put(dummy.matrix, t.tone);
      dummy.scale.set(0.9 + t.r * 0.6, t.tall, 0.9 + t.r * 0.6);
      dummy.updateMatrix();
      kind.crown.put(dummy.matrix, t.tone);
    }
    for (const m of every) m.end();
    this.sow(cx, cz);
    this.around = treesNear(cx, cz, F.solid).slice(0, F.posts);
    this.posts.forEach((c, i) => { const t = this.around[i]; this.s.physics.move(c, t ? t.x : 0, t ? GROUND_Y + swell(t.x, t.z) + 3.5 : LAB_Y - 60, t ? t.z : 0); });
  }

  /** Ferns, in the damp. */
  private sow(cx: number, cz: number): void {
    const { ferns, dummy } = this, n = Math.ceil(this.sizes.ferns / ROW);
    if (!ferns) return;
    ferns.begin();
    for (let i = rowOf(cx) - n; i <= rowOf(cx) + n; i++) for (let j = lineOf(cz) - n; j <= lineOf(cz) + n; j++) for (let k = 0; k < 9; k++) {
      const a = ((i % ROWS) + ROWS) % ROWS, b = ((j % ROWS) + ROWS) % ROWS, r = (q: number): number => { const s = Math.sin(a * 41.3 + b * 17.9 + k * 131.7 + q * 7.7) * 43758.5453; return s - Math.floor(s); };
      const x = MOUTH.x + (i + r(1)) * ROW, z = MOUTH.z + (j + r(2)) * ROW, u = ((a + r(1)) / ROWS) * Math.PI * 2, v = ((b + r(2)) / ROWS) * Math.PI * 2, damp = 0.5 + 0.28 * Math.sin(3 * u + 2 * v) + 0.22 * Math.sin(5 * v - 4 * u + 1);
      if (r(3) > damp * damp * 0.85 || Math.hypot(x - cx, z - cz) > this.sizes.ferns) continue;
      if (Math.abs(x - nearest(MOUTH.x, x)) < 1.9 && z - nearest(MOUTH.z, z) > -5.2 && z - nearest(MOUTH.z, z) < 2.5) continue;
      dummy.position.set(x, GROUND + swell(x, z) - 0.02, z);
      dummy.rotation.set(0, r(4) * 6.28, 0);
      dummy.scale.setScalar(0.5 + 0.75 * r(5));
      dummy.updateMatrix();
      ferns.put(dummy.matrix, r(6));
    }
    ferns.end();
  }

  save(into: Record<string, number>): void { this.stalker?.save(into); }
  restore(from: Readonly<Record<string, number>>): void { this.stalker?.restore(from); }
  reset(): void { this.stalker?.reset(); }

  enter(): void { this.s.scene.add(this.root, this.climb); this.cell = ''; }
  exit(): void { this.root.removeFromParent(); this.climb.removeFromParent(); this.stalker?.hide(); }

  attend(dt: number, player: Vector3, observer: Observer): void { this.stalker?.update(dt, player, observer); }
  update(_dt: number, player: Vector3): void {
    const cell = `${rowOf(player.x)},${lineOf(player.z)}`;
    if (cell === this.cell) return;
    this.cell = cell;
    this.plant(player.x, player.z);
  }

  updateView(): void { /* It is all there, or it is not. */ }

  /** 0 in the open, 1 where nothing of the sky gets to. */
  private depth(p: Vector3): number {
    if (p.y > GROUND_Y - 0.25 || !inStairs(p.x, p.z, 0.4)) return 0;
    return p.z > CLIMB.open ? 0.35 * smoothstep(0, 2.4, GROUND_Y - p.y) : 0.35 + 0.65 * smoothstep(0, 2.2, CLIMB.open - p.z + Math.max(0, p.x - CLIMB.landing.x1));
  }
  lightAt(p: Vector3, out: Color): Color {
    const d = this.depth(p), k = (1 - d) ** 1.6, day = this.stalker?.light.strength ?? 1;
    return out.setRGB(0.05 + k * (0.42 + 0.62 * day), 0.047 + k * (0.45 + 0.5 * day), 0.043 + k * (0.42 + 0.34 * day));
  }
  surfaceAt(p: Vector3): Surface { return inStairs(p.x, p.z) && p.y < GROUND_Y + 0.05 ? 'stone' : 'grass'; }
  enclosure(p: Vector3): number { return this.depth(p); }
  opening(p: Vector3): number { return 1 - this.depth(p); }
  size(): number { return 0.4; }
  placeAt(p: Vector3): string | null { return inStairs(p.x, p.z) && p.y < GROUND_Y - 0.3 ? 'forest:stairs' : Math.hypot(p.x - MOUTH.x, p.z - MOUTH.z) < 8 ? 'forest:mouth' : 'forest:wood'; }
  floorAt(x: number, z: number): number { return LAB_Y + floorHeight(x, z); }
  clear(a: Vector3, b: Vector3): boolean {
    // Out of the stairs one sees what is near, and the sky.
    if (Math.min(a.y, b.y) < GROUND_Y - 0.2 && Math.hypot(a.x - b.x, a.z - b.z) > 6) return false;
    return inSight(a.x, a.z, b.x, b.z);
  }
  station(): Station | null { return null; }
  picture(): HTMLCanvasElement | null { return null; }
  /** The same wood again: they are put back where they were, a whole wood ago. */
  wrap(p: Vector3): { dx: number; dz: number } | null {
    const dx = nearest(p.x, MOUTH.x) - p.x, dz = nearest(p.z, MOUTH.z) - p.z;
    if (Math.abs(dx) < 1 && Math.abs(dz) < 1) return null;
    this.stalker?.shift(dx, dz);
    return { dx, dz };
  }
}
