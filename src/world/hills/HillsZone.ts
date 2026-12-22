import { DataTexture, FloatType, Group, NearestFilter, RedFormat, RepeatWrapping, Vector3, type PerspectiveCamera, type Scene } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { QualityProfile } from '../../config/quality.ts';
import type { EventBus } from '../../core/EventBus.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createTerrainMaterial } from '../../rendering/materials.ts';
import { shared } from '../../rendering/shared.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import { createGrassTexture } from '../../rendering/textures.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { Burrow } from './Burrow.ts';
import { GrassField } from './GrassField.ts';
import { WORLD_SIZE, type HeightField } from './HeightField.ts';
import { Landmarks } from './Landmarks.ts';
import { Letter } from './Letter.ts';
import { SITE } from './site.ts';
import { TerrainCollider } from './TerrainCollider.ts';
import { TerrainView } from './TerrainView.ts';

export interface HillsServices {
  scene: Scene; camera: PerspectiveCamera; renderer: Renderer; assets: AssetLoader; audio: AudioEngine;
  events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; field: HeightField; quality: QualityProfile;
}

/** The Hills, and the first burrow. */
export class HillsZone implements Zone {
  readonly id = 'hills' as const;
  readonly passages: readonly Passage[];
  readonly field: HeightField;
  readonly burrow: Burrow;
  readonly landmarks: Landmarks;
  readonly letter: Letter;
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
    this.collider = new TerrainCollider(s.physics, s.field);
    this.burrow = new Burrow(s);
    this.landmarks = new Landmarks(s.assets, s.physics, s.audio, s.field);
    this.letter = new Letter(s.assets, s.audio, s.events, s.field);
    s.interactions.add(this.letter);
    this.passages = [{ id: 'small-door', to: 'burrows', position: this.burrow.smallDoor.position }];
    this.outdoors.add(this.landmarks.group, this.letter.mesh);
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
  }

  setQuality(q: QualityProfile): void {
    this.terrain?.group.removeFromParent();
    for (const g of this.grass) g.dispose();
    const texture = createGrassTexture(Math.min(8, this.s.renderer.gl.capabilities.getMaxAnisotropy()));
    this.terrain = new TerrainView(this.field, createTerrainMaterial(texture, q.farShadows), q.terrainCells, q.terrainReach);
    this.grass = [
      new GrassField(this.field, this.heights, { ...q.grass, flower: false }),
      new GrassField(this.field, this.heights, { ...q.flowers, flower: true }),
    ];
    this.outdoors.add(this.terrain.group, ...this.grass.map((g) => g.group));
  }

  enter(): void { this.s.scene.add(this.root); }
  exit(): void { this.root.removeFromParent(); }

  update(dt: number, player: Vector3): void {
    this.collider.update(player.x, player.z);
    this.burrow.update(dt, player);
    this.landmarks.update(dt, player, this.wind);
  }

  /** Scenery that depends on the final camera of this frame. */
  updateView(eye: Vector3): void {
    const room = Burrow.room(eye);
    // Under the hill with the door shut there is no outside to draw.
    this.outdoors.visible = room === null || this.burrow.frontDoor.amount > 0.01;
    if (!this.outdoors.visible) return;
    this.terrain.update(eye.x, eye.z);
    for (const g of this.grass) g.update(eye.x, eye.z, this.s.camera);
  }

  surfaceAt(p: Vector3): Surface { return Burrow.surface(p) ?? 'grass'; }
  enclosure(p: Vector3): number { return Burrow.enclosure(p); }

  placeAt(p: Vector3): string | null {
    const room = Burrow.room(p);
    if (room) return room;
    return Math.hypot(p.x, p.z) < 30 ? 'garden' : null;
  }

  wrap(p: Vector3): { dx: number; dz: number } | null {
    const half = WORLD_SIZE / 2;
    const dx = p.x > half ? -WORLD_SIZE : p.x < -half ? WORLD_SIZE : 0;
    const dz = p.z > half ? -WORLD_SIZE : p.z < -half ? WORLD_SIZE : 0;
    return dx || dz ? { dx, dz } : null;
  }
}
