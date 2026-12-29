import { type Color, DataTexture, FloatType, Group, LinearFilter, Mesh, NearestFilter, RGFormat, RedFormat, RepeatWrapping, Vector3, type BufferGeometry, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { QualityProfile } from '../../config/quality.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { lerp } from '../../core/math.ts';
import type { Rng } from '../../core/rng.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createTerrainMaterial } from '../../rendering/materials.ts';
import { NIGHT, SOIL_SPAN, shared } from '../../rendering/shared.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import { createGrassTexture } from '../../rendering/textures.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import type { Observer } from '../../entities/Entity.ts';
import { Hints } from './hints/Hints.ts';
import { Horizon } from './hints/Horizon.ts';
import { worn } from './hints/layout.ts';
import { House } from './House.ts';
import { HOUSE, WAY_ON, soil } from './houseSite.ts';
import { GrassField } from './GrassField.ts';
import { WORLD_SIZE, type HeightField } from './HeightField.ts';
import type { Station } from '../../interactions/Station.ts';
import type { Television } from './Television.ts';
import { Letter } from './Letter.ts';
import { Unseen } from './places/Unseen.ts';
import { SITE } from './site.ts';
import { TerrainCollider } from './TerrainCollider.ts';
import { TerrainView } from './TerrainView.ts';

export interface HillsServices {
  scene: Scene; camera: PerspectiveCamera; renderer: Renderer; assets: AssetLoader; audio: AudioEngine;
  events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; field: HeightField; quality: QualityProfile; rng: Rng;
}

/** Where nothing grows, one texel per metre around the origin. */
const createSoilTexture = (): DataTexture => {
  const data = new Uint8Array(SOIL_SPAN * SOIL_SPAN * 2), half = SOIL_SPAN / 2;
  for (let j = 0; j < SOIL_SPAN; j++)
    for (let i = 0; i < SOIL_SPAN; i++) {
      const x = i + 0.5 - half, z = j + 0.5 - half, [bare, earth] = soil(x, z), [trodden, open] = worn(x, z), k = (j * SOIL_SPAN + i) * 2;
      data[k] = Math.max(bare, trodden) * 255;
      data[k + 1] = Math.max(earth, open) * 255;
    }
  const t = new DataTexture(data, SOIL_SPAN, SOIL_SPAN, RGFormat);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
};

/** The Hills: a meadow without end, and one house. A few things stand about, and there is more beyond, which nobody gets to. */
export class HillsZone implements Zone {
  readonly id = 'hills' as const;
  readonly passages: readonly Passage[];
  readonly field: HeightField;
  readonly house: House;
  readonly letter: Letter;
  readonly unseen: Unseen;
  readonly hints: Hints;
  readonly horizon: Horizon;
  /** 0 when the air stands still. Set by the game from the ambience. */
  wind = 1;
  private readonly root = new Group();
  private readonly outdoors = new Group();
  private readonly collider: TerrainCollider;
  private readonly heights: DataTexture;
  private terrain!: TerrainView;
  private grass: GrassField[] = [];
  private readonly s: HillsServices;

  constructor(s: HillsServices) {
    this.s = s;
    this.field = s.field;
    this.heights = new DataTexture(s.field.data as Float32Array<ArrayBuffer>, WORLD_SIZE, WORLD_SIZE, RedFormat, FloatType);
    this.heights.minFilter = this.heights.magFilter = NearestFilter;
    this.heights.wrapS = this.heights.wrapT = RepeatWrapping;
    this.heights.needsUpdate = true;
    shared.uSoil.value = createSoilTexture();
    this.collider = new TerrainCollider(s.physics, s.field);
    this.house = new House(s);
    this.letter = new Letter(s.assets, s.audio, s.events, s.field);
    s.interactions.add(this.letter);
    this.passages = [{ id: 'blue', to: 'corridor', position: new Vector3(WAY_ON.x, SITE.base + HOUSE.cellar + 1, WAY_ON.z) }];
    this.unseen = new Unseen(s.assets, s.field);
    this.hints = new Hints(s);
    this.horizon = new Horizon(s.field, s.rng, s.assets);
    this.outdoors.add(this.unseen.group, this.letter.mesh, this.hints.group, this.horizon.group);
    this.root.add(this.outdoors, this.house.group);
    this.setQuality(s.quality);

    const tv = this.house.television;
    tv.camera.position.set(10, s.field.height(10, 33) + 2.6, 33);
    tv.camera.lookAt(0, SITE.base + 1.8, 4);
    tv.beforeFeed = () => {
      this.outdoors.visible = true;
      this.house.updateView(tv.camera.position);
      this.terrain.update(tv.camera.position.x, tv.camera.position.z);
      shared.uPlayer.value.set(tv.camera.position.x, tv.camera.position.y, tv.camera.position.z - 8);
      for (const g of this.grass) g.update(tv.camera.position.x, tv.camera.position.z - 8, tv.camera);
    };
  }

  setQuality(q: QualityProfile): void {
    this.terrain?.group.removeFromParent();
    for (const g of this.grass) g.dispose();
    const texture = createGrassTexture(Math.min(8, this.s.renderer.gl.capabilities.getMaxAnisotropy()));
    this.terrain = new TerrainView(this.field, createTerrainMaterial(texture, WORLD_SIZE, q.farShadows), q.terrainCells, q.terrainReach);
    this.grass = [
      new GrassField(this.field, this.heights, { ...q.grass, flower: false }),
      new GrassField(this.field, this.heights, { ...q.flowers, flower: true }),
    ];
    this.outdoors.add(this.terrain.group, ...this.grass.map((g) => g.group));
  }

  /** Things that belong to the place and come later than the rest. */
  add(what: Object3D): void { this.outdoors.add(what); }
  get group(): Group { return this.root; }

  enter(): void { this.s.scene.add(this.root); }
  exit(): void {
    this.root.removeFromParent();
    for (const t of this.screens) t.set(false, false);
    this.hints.phone.reset();
  }

  /** As it is at the beginning, for whoever has begun here so many times before. */
  begin(runs: number): void {
    this.hints.reset();
    this.horizon.reset();
    this.horizon.grow(runs);
  }

  /** What there is out there minds what they do. */
  attend(dt: number, station: string | null, o: Observer): void {
    this.hints.attend(dt, station, o.indoors, this.house.television);
    this.horizon.attend(dt, o);
  }

  /** Off the graphics card, but not out of memory: it is all sent there again on the way back. */
  rest(): void {
    this.root.traverse((o) => { if (o instanceof Mesh) (o.geometry as BufferGeometry).dispose(); });
  }

  update(dt: number, player: Vector3): void {
    this.collider.update(player.x, player.z);
    this.house.update(dt, player);
    this.hints.update(dt, player);
  }

  /** Scenery that depends on the final camera of this frame. */
  updateView(eye: Vector3, camera = this.s.camera): void {
    this.house.updateView(eye);
    // There are windows everywhere but down in the cellar, and further.
    this.outdoors.visible = House.room(eye) === null || eye.y > SITE.base - 0.3;
    if (!this.outdoors.visible) return;
    this.terrain.update(eye.x, eye.z);
    this.hints.posts.follow(eye.x, eye.z);
    this.horizon.follow(eye);
    for (const g of this.grass) g.update(eye.x, eye.z, camera);
  }

  get floor(): number { return SITE.base + HOUSE.floor; }
  get screens(): Television[] { return [this.house.television]; }
  station(id: string): Station | null { return this.house.stations.get(id) ?? (id === this.hints.chair.id ? this.hints.chair : null); }
  picture(index: number): HTMLCanvasElement | null { return this.house.pictures[index]?.canvas ?? null; }
  floorAt(x: number, z: number): number { return this.field.height(x, z); }
  size(): number { return 0; }

  clear(e: Vector3, p: Vector3): boolean {
    const a = House.room(e), b = House.room(p);
    if (a !== null && a === b) return true;
    if (a === null && b === null && Math.min(Math.hypot(e.x, e.z), Math.hypot(p.x, p.z)) > 24) return this.field.clearLine(e.x, e.y, e.z, p.x, p.y, p.z);
    // The front door moves, so it is not one of the walls.
    if ((e.z - HOUSE.doorZ) * (p.z - HOUSE.doorZ) < 0 && this.house.frontDoor.amount < 0.4) {
      const t = (HOUSE.doorZ - e.z) / (p.z - e.z);
      if (Math.abs(e.x + (p.x - e.x) * t) < HOUSE.doorHalf + 0.1 && Math.abs(p.z - HOUSE.doorZ) > 0.4) return false;
    }
    return this.s.physics.clear(e, p);
  }

  lightAt(p: Vector3, out: Color): void {
    const k = this.enclosure(p), dark = shared.uNight.value;
    out.setRGB(1 - 0.42 * k, 0.99 - 0.5 * k, 0.94 - 0.6 * k);
    // At night, only what comes from the lamps.
    if (dark > 0) out.multiplyScalar(lerp(1, lerp(NIGHT.sky, 0.72, k), dark));
  }

  /** The day goes from the windows, and everything out there with it. */
  set night(dark: number) { this.house.light.daylight.setScalar(lerp(1, NIGHT.house, dark)); }

  surfaceAt(p: Vector3): Surface { return House.surface(p) ?? (this.field.height(p.x, p.z) > p.y + 1 ? 'stone' : 'grass'); }
  enclosure(p: Vector3): number { return House.enclosure(p); }
  /** How much of the open air gets in where the player is. */
  opening(p: Vector3): number { return this.house.opening(p); }

  placeAt(p: Vector3): string | null {
    return House.room(p) ?? (Math.hypot(p.x, p.z) < 30 ? 'garden' : null);
  }

  wrap(p: Vector3): { dx: number; dz: number } | null {
    const half = WORLD_SIZE / 2;
    const dx = p.x > half ? -WORLD_SIZE : p.x < -half ? WORLD_SIZE : 0;
    const dz = p.z > half ? -WORLD_SIZE : p.z < -half ? WORLD_SIZE : 0;
    return dx || dz ? { dx, dz } : null;
  }
}
