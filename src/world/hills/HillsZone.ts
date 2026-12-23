import { type Color, DataTexture, FloatType, Group, LinearFilter, Mesh, NearestFilter, RGFormat, RedFormat, RepeatWrapping, Vector3, type BufferGeometry, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { QualityProfile } from '../../config/quality.ts';
import type { EventBus } from '../../core/EventBus.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createTerrainMaterial } from '../../rendering/materials.ts';
import { SOIL_SPAN, shared } from '../../rendering/shared.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import { createGrassTexture } from '../../rendering/textures.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { Burrow } from './Burrow.ts';
import { GrassField } from './GrassField.ts';
import { WORLD_SIZE, type HeightField } from './HeightField.ts';
import { Landmarks } from './Landmarks.ts';
import type { Station } from '../../interactions/Station.ts';
import type { Television } from './Television.ts';
import { Letter } from './Letter.ts';
import { soil } from './places/layout.ts';
import { Dolls } from './places/Dolls.ts';
import { Unseen } from './places/Unseen.ts';
import { Places } from './places/Places.ts';
import { SITE } from './site.ts';
import { TerrainCollider } from './TerrainCollider.ts';
import { TerrainView } from './TerrainView.ts';

export interface HillsServices {
  scene: Scene; camera: PerspectiveCamera; renderer: Renderer; assets: AssetLoader; audio: AudioEngine;
  events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; field: HeightField; quality: QualityProfile;
}

/** Where nothing grows, one texel per metre around the origin. */
const createSoilTexture = (): DataTexture => {
  const data = new Uint8Array(SOIL_SPAN * SOIL_SPAN * 2), half = SOIL_SPAN / 2;
  for (let j = 0; j < SOIL_SPAN; j++)
    for (let i = 0; i < SOIL_SPAN; i++) {
      const [bare, earth] = soil(i + 0.5 - half, j + 0.5 - half), k = (j * SOIL_SPAN + i) * 2;
      data[k] = bare * 255;
      data[k + 1] = earth * 255;
    }
  const t = new DataTexture(data, SOIL_SPAN, SOIL_SPAN, RGFormat);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
};

/** The Hills, and the first burrow. */
export class HillsZone implements Zone {
  readonly id = 'hills' as const;
  readonly passages: readonly Passage[];
  readonly field: HeightField;
  readonly burrow: Burrow;
  readonly landmarks: Landmarks;
  readonly letter: Letter;
  readonly places: Places;
  readonly unseen: Unseen;
  readonly dolls: Dolls;
  /** 0 when the air stands still. Set by the game from the ambience. */
  wind = 1;
  /** What the player is sitting on, if anything. */
  seated: string | null = null;
  private readonly root = new Group();
  private readonly outdoors = new Group();
  private readonly collider: TerrainCollider;
  private readonly heights: DataTexture;
  private terrain!: TerrainView;
  private grass: GrassField[] = [];
  private readonly s: HillsServices;
  private readonly player = new Vector3();

  constructor(s: HillsServices) {
    this.s = s;
    this.field = s.field;
    this.heights = new DataTexture(s.field.data as Float32Array<ArrayBuffer>, WORLD_SIZE, WORLD_SIZE, RedFormat, FloatType);
    this.heights.minFilter = this.heights.magFilter = NearestFilter;
    this.heights.wrapS = this.heights.wrapT = RepeatWrapping;
    this.heights.needsUpdate = true;
    shared.uSoil.value = createSoilTexture();
    this.collider = new TerrainCollider(s.physics, s.field);
    this.burrow = new Burrow(s);
    this.landmarks = new Landmarks(s.assets, s.physics, s.audio, s.field);
    this.places = new Places(s, s.assets.texture('clouds'), this.landmarks);
    this.letter = new Letter(s.assets, s.audio, s.events, s.field);
    s.interactions.add(this.letter);
    this.passages = [{ id: 'small-door', to: 'burrows', position: this.burrow.smallDoor.position }, { id: 'tunnel', to: 'burrows', position: this.places.tunnel }];
    this.unseen = new Unseen(s.assets, s.field);
    this.dolls = new Dolls(s.assets, s.field);
    this.outdoors.add(this.unseen.group, this.dolls.group, this.landmarks.group, this.places.stage.group, this.letter.mesh);
    this.root.add(this.outdoors, this.burrow.group);
    this.setQuality(s.quality);

    const tv = this.burrow.television;
    tv.camera.position.set(10, s.field.height(10, 33) + 2.6, 33);
    tv.camera.lookAt(0, SITE.base + 1.5, 7);
    tv.beforeFeed = () => {
      this.outdoors.visible = true;
      this.terrain.update(tv.camera.position.x, tv.camera.position.z);
      shared.uPlayer.value.set(tv.camera.position.x, tv.camera.position.y, tv.camera.position.z - 8);
      for (const g of this.grass) g.update(tv.camera.position.x, tv.camera.position.z - 8, tv.camera);
    };
    const other = this.places.television;
    other.beforeFeed = () => {
      this.places.aim(this.player);
      this.terrain.update(other.camera.position.x, other.camera.position.z);
      for (const g of this.grass) g.update(this.player.x, this.player.z, other.camera);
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
  }

  /** Off the graphics card, but not out of memory: it is all sent there again on the way back. */
  rest(): void {
    this.root.traverse((o) => { if (o instanceof Mesh) (o.geometry as BufferGeometry).dispose(); });
  }

  update(dt: number, player: Vector3): void {
    this.collider.update(player.x, player.z);
    this.burrow.update(dt, player);
    this.landmarks.update(dt, player, this.wind);
    this.player.copy(player);
    this.places.update(dt, player, this.wind, this.seated);
  }

  /** Scenery that depends on the final camera of this frame. */
  updateView(eye: Vector3, camera = this.s.camera): void {
    const room = Burrow.room(eye);
    // Under the hill with the door shut there is no outside to draw.
    this.outdoors.visible = room === null || this.burrow.frontDoor.amount > 0.01;
    if (!this.outdoors.visible) return;
    this.terrain.update(eye.x, eye.z);
    for (const g of this.grass) g.update(eye.x, eye.z, camera);
  }

  get floor(): number { return SITE.base + SITE.floorY; }
  get screens(): Television[] { return [this.burrow.television, this.places.television]; }
  station(id: string): Station | null { return this.places.stage.stations.get(id) ?? null; }
  picture(index: number): HTMLCanvasElement | null { return this.places.yellow.pictures[index]?.canvas ?? null; }
  floorAt(x: number, z: number): number { return this.field.height(x, z); }
  size(): number { return 0; }

  clear(e: Vector3, p: Vector3): boolean {
    const a = Burrow.room(e), b = Burrow.room(p);
    if (a !== null || b !== null) {
      // Between rooms: only the same room, or looking straight along the way in.
      if (a === b) return true;
      const pair = [a, b];
      if (pair.includes('entry') && (pair.includes('living') || pair.includes(null))) return pair.includes('living') || this.burrow.frontDoor.amount > 0.4 || (e.z > SITE.doorZ && p.z > SITE.doorZ - 0.4);
      return pair.includes('living') && (pair.includes('kitchen') || pair.includes('hall')) && Math.abs(e.z - p.z) < 3.2;
    }
    return this.field.clearLine(e.x, e.y, e.z, p.x, p.y, p.z);
  }

  lightAt(p: Vector3, out: Color): void { const k = this.enclosure(p); out.setRGB(1 - 0.42 * k, 0.99 - 0.5 * k, 0.94 - 0.6 * k); }

  surfaceAt(p: Vector3): Surface { return Burrow.surface(p) ?? this.places.surface(p) ?? 'grass'; }
  enclosure(p: Vector3): number { return Math.max(Burrow.enclosure(p), this.places.enclosure(p)); }
  /** How much of the open air gets in where the player is. */
  opening(p: Vector3): number { return Math.max(this.burrow.opening(p), this.places.opening(p)); }

  placeAt(p: Vector3): string | null {
    const room = Burrow.room(p);
    if (room) return room;
    return this.places.placeAt(p) ?? (Math.hypot(p.x, p.z) < 30 ? 'garden' : null);
  }

  wrap(p: Vector3): { dx: number; dz: number } | null {
    const half = WORLD_SIZE / 2;
    const dx = p.x > half ? -WORLD_SIZE : p.x < -half ? WORLD_SIZE : 0;
    const dz = p.z > half ? -WORLD_SIZE : p.z < -half ? WORLD_SIZE : 0;
    return dx || dz ? { dx, dz } : null;
  }
}
