import { Color, Group, Mesh, Vector3, type BufferGeometry } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import type { QualityProfile } from '../../config/quality.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { clamp01, smoothstep } from '../../core/math.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createBakedMaterial, type BurrowLighting } from '../../rendering/materials.ts';
import type { Surface } from '../Zone.ts';
import anchors from './burrowAnchors.json';
import { Door } from './Door.ts';
import { SITE, moundHeight } from './site.ts';
import { Television } from './Television.ts';

export type Room = 'living' | 'kitchen' | 'bedroom' | 'bathroom' | 'hall' | 'nook' | 'entry';

interface Services { assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; quality: QualityProfile }

const world = (a: readonly number[]): Vector3 => new Vector3(a[0]!, a[1]! + SITE.base, a[2]!);

/** The house under the hill: model, baked light, doors, television, and the sounds that live there. */
export class Burrow {
  readonly group = new Group();
  readonly frontDoor: Door;
  readonly bedroomDoor: Door;
  readonly smallDoor: Door;
  readonly television: Television;
  readonly table = world(anchors.table);
  readonly light: BurrowLighting = {
    daylight: new Color(1, 1, 1), lamps: new Color(1, 0.7, 0.4), television: new Color(0, 0, 0), doorway: { value: 0 },
  };
  private readonly inside: Mesh[] = [];
  private readonly secondPlace: Mesh;
  private readonly audio: AudioEngine;
  private readonly voices: Voice[] = [];
  private secondChair: ReturnType<PhysicsWorld['addBox']> | null = null;
  private readonly physics: PhysicsWorld;
  private untilTick = 0;

  constructor(s: Services) {
    const { assets, physics } = s;
    this.audio = s.audio;
    this.physics = physics;
    const material = createBakedMaterial(this.light);
    this.group.position.y = SITE.base;
    const part = (name: string): Mesh => {
      const m = assets.mesh('burrow', name).clone();
      m.material = material;
      m.castShadow = name === 'shell' || name === 'fittings';
      this.group.add(m);
      return m;
    };
    part('shell');
    part('fittings');
    this.inside.push(part('furniture'));
    const front = part('front_door'), bed = part('bedroom_door'), small = part('small_door');
    this.secondPlace = part('second_place');
    this.secondPlace.visible = false;
    const screen = part('tv_screen');
    this.inside.push(bed, small, screen);
    this.group.updateMatrixWorld(true);

    for (const name of ['collider_shell', 'collider_furniture', 'collider_fittings']) {
      const g = assets.mesh('burrow', name).geometry as BufferGeometry;
      physics.addMesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array), { x: 0, y: SITE.base, z: 0 });
    }
    this.frontDoor = new Door(front, physics, s.audio, s.events, { id: 'front', along: { x: 1, z: 0 }, swing: 1.52, width: 1.44, height: 1.98, bus: 'direct' });
    this.bedroomDoor = new Door(bed, physics, s.audio, s.events, { id: 'bedroom', along: { x: 0, z: -1 }, swing: 1.6, width: 1.06, height: 1.95, bus: 'indoor' });
    this.smallDoor = new Door(small, physics, s.audio, s.events, { id: 'small', along: { x: 1, z: 0 }, swing: 1.64, width: 1.08, height: 1.18, bus: 'indoor', size: 0.3 });
    this.television = new Television(screen, world(anchors.tv), this.light.television, s.audio, s.quality.televisionSize);
    s.interactions.add(this.frontDoor);
    s.interactions.add(this.bedroomDoor);
    s.interactions.add(this.smallDoor);
    s.interactions.add(this.television);
    this.reset();
  }

  reset(): void {
    this.frontDoor.set(0);
    this.bedroomDoor.set(0.3);
    this.smallDoor.set(0);
    this.television.set(false, false);
    this.setSecondPlace(false);
  }

  startSounds(): void {
    if (this.voices.length) return;
    this.voices.push(this.audio.play('hum', { bus: 'indoor', group: 'ambience', position: world(anchors.fridge), loop: true, volume: 0.16, near: 1.2, echo: 0.2 }));
  }

  get hasSecondPlace(): boolean { return this.secondPlace.visible; }

  /** One more chair, one more plate. */
  setSecondPlace(on: boolean): void {
    this.secondPlace.visible = on;
    if (on && !this.secondChair) this.secondChair = this.physics.addBox(this.table.x, SITE.base + SITE.floorY + 0.45, this.table.z - 0.72, 0.2, 0.45, 0.2);
    if (!on && this.secondChair) { this.physics.remove(this.secondChair); this.secondChair = null; }
  }

  update(dt: number, player: Vector3): void {
    this.frontDoor.update(dt, player);
    this.bedroomDoor.update(dt, player);
    this.smallDoor.update(dt, player);
    this.television.update(dt);
    this.light.doorway.value = 0.05 + 0.95 * smoothstep(0, 0.8, this.frontDoor.amount);
    const far = Math.hypot(player.x, player.z) > 60;
    for (const m of this.inside) m.visible = !far;
    this.untilTick -= dt;
    if (this.untilTick <= 0) {
      this.untilTick += 1;
      if (!far) this.audio.play('tick', { bus: 'indoor', group: 'ambience', position: world(anchors.clock), volume: 0.22, near: 1.1, echo: 0.5 });
    }
  }

  /** How buried the player is: 0 on the lawn, 1 past the porch. */
  static enclosure(p: Vector3): number {
    const y = p.y - SITE.base;
    if (y < -4) return 0;
    if (Math.abs(p.x) < 1.2 && p.z > 3.8 && p.z < 9.6 && y < 1.2) return 1 - smoothstep(7.2, 9.4, p.z);
    // Under the turf by a clear margin, so that feet and eyes give the same answer in every room.
    if (p.z <= 3.8 && y < 1.75 && Math.hypot(p.x - SITE.moundX, p.z - SITE.moundZ) < SITE.moundRadius && y < moundHeight(p.x, p.z) - 0.35) return 1;
    return 0;
  }

  static room(p: Vector3): Room | null {
    if (Burrow.enclosure(p) < 0.3) return null;
    if (p.z > 3.4) return 'entry';
    if (p.x > 4.6) return 'kitchen';
    if (p.x < -4.72 && p.z > -5.4) return 'bedroom';
    if (p.z < -9.6) return 'nook';
    if (p.z < -4.9) return p.x < -1.05 ? 'bathroom' : 'hall';
    return 'living';
  }

  static surface(p: Vector3): Surface | null {
    const room = Burrow.room(p);
    if (room === null) return Math.hypot(p.x, p.z - 9.75) < 2 && p.y < SITE.base + 0.2 ? 'stone' : null;
    if (room === 'entry') return 'stone';
    if (room === 'kitchen' || room === 'bathroom') return 'tile';
    if (room === 'bedroom') return 'carpet';
    return Math.hypot(p.x, p.z - SITE.livingZ) < 1.9 ? 'carpet' : 'wood';
  }

  /** How much of the outdoors comes in with the air, 0..1. */
  opening(player: Vector3): number {
    const near = 1 - smoothstep(2, 14, Math.hypot(player.x, player.z - SITE.doorZ));
    return clamp01(this.frontDoor.amount * (0.35 + 0.65 * near));
  }
}
