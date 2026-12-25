import { Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import type { QualityProfile } from '../../config/quality.ts';
import { NOTE_LINES, type StringId } from '../../config/strings.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { clamp01, smoothstep } from '../../core/math.ts';
import type { Rng } from '../../core/rng.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { seat, type Station } from '../../interactions/Station.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { HOUSE_LOOK } from '../../rendering/houseLook.ts';
import { createBakedMaterial, type BurrowLighting } from '../../rendering/materials.ts';
import { createLetterTexture } from '../../rendering/textures.ts';
import type { Surface } from '../Zone.ts';
import { Door } from './Door.ts';
import anchors from './houseAnchors.json';
import { HOUSE, PICTURES, WAY_ON, roomAt, type HouseRoom } from './houseSite.ts';
import { Picture, choose } from './places/pictures.ts';
import { SITE } from './site.ts';
import { Television } from './Television.ts';

interface Services { assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; quality: QualityProfile }

const world = (a: readonly number[]): Vector3 => new Vector3(a[0]!, a[1]! + SITE.base, a[2]!);
const FLOOR = SITE.base + HOUSE.floor, UPPER = SITE.base + HOUSE.upper;
/** From these nothing that stands upstairs can be seen. */
const UNDER: ReadonlySet<HouseRoom | null> = new Set(['living', 'kitchen', 'study', 'cellar', 'stairs'] as const);

/** The house in the meadow: model, baked light, doors, television, and the sounds that live there. */
export class House {
  readonly group = new Group();
  readonly frontDoor: Door;
  readonly bedroomDoor: Door;
  /** At the end of the hall, at the top of the stairs. */
  readonly smallDoor: Door;
  readonly television: Television;
  readonly table = world(anchors.table);
  readonly stations = new Map<string, Station>();
  readonly pictures: readonly Picture[];
  readonly light: BurrowLighting = {
    daylight: new Color(1, 1, 1), lamps: new Color(1, 0.7, 0.4), television: new Color(0, 0, 0), doorway: { value: 0 },
  };
  private readonly inside: Mesh[] = [];
  private readonly upstairs: Mesh;
  private readonly secondPlace: Mesh;
  private readonly audio: AudioEngine;
  private readonly voices: Voice[] = [];
  private secondChair: ReturnType<PhysicsWorld['addBox']> | null = null;
  private readonly physics: PhysicsWorld;
  private untilTick = 0;

  constructor(s: Services) {
    const { assets, physics, audio, events, interactions } = s;
    this.audio = audio;
    this.physics = physics;
    const material = createBakedMaterial(this.light, HOUSE_LOOK);
    this.group.position.y = SITE.base;
    const part = (name: string): Mesh => {
      const m = assets.mesh('house', name).clone();
      m.material = material;
      m.castShadow = name === 'shell' || name === 'roof' || name === 'fittings';
      this.group.add(m);
      return m;
    };
    part('shell');
    part('roof');
    part('fittings');
    this.inside.push(part('furniture'), part('steps'));
    this.upstairs = part('upstairs');
    this.inside.push(this.upstairs);
    const front = part('front_door'), bed = part('bedroom_door'), small = part('small_door');
    this.secondPlace = part('second_place');
    this.secondPlace.visible = false;
    const screen = part('tv_screen');
    this.inside.push(bed, small, screen);
    this.group.updateMatrixWorld(true);

    for (const name of ['shell', 'fittings', 'furniture', 'ramp', 'panes']) {
      const g = assets.mesh('house', `collider_${name}`).geometry as BufferGeometry;
      physics.addMesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array), { x: 0, y: SITE.base, z: 0 });
    }
    this.frontDoor = new Door(front, physics, audio, events, { id: 'front', along: { x: 1, z: 0 }, swing: 1.5, leaf: 0.03, width: 1, height: HOUSE.doorHeight, bus: 'direct' });
    this.bedroomDoor = new Door(bed, physics, audio, events, { id: 'bedroom', along: { x: 0, z: 1 }, swing: -1.55, leaf: 0.03, width: 0.8, height: 2, bus: 'indoor' });
    this.smallDoor = new Door(small, physics, audio, events, { id: 'small', along: { x: 0, z: 1 }, swing: -1.52, leaf: 0.03, width: 0.8, height: 2, bus: 'indoor' });
    this.television = new Television(screen, world(anchors.tv), this.light.television, audio, s.quality.televisionSize);
    for (const i of [this.frontDoor, this.bedroomDoor, this.smallDoor, this.television]) interactions.add(i);

    // From the sofa one sees the set, which is the only thing it can be for. The window is behind.
    const sofa = seat(events, 'sofa', world(anchors.sofa), 0, FLOOR, 0.55), place = world(anchors.table);
    sofa.o.exit.set(sofa.position.x + 1.55, FLOOR, sofa.position.z - 0.9);
    const chair = seat(events, 'kitchen_chair', new Vector3(place.x, FLOOR + 0.48, place.z + 0.72), 0, FLOOR, 0.3);
    chair.o.exit.set(place.x - 0.75, FLOOR, place.z + 0.8);
    // At the desk in the study, and upstairs before the window. Both leave to the side that is free.
    const desk = seat(events, 'desk_chair', new Vector3(-4.12, FLOOR + 0.48, -2), Math.PI / 2, FLOOR, 0.3);
    desk.o.exit.set(-3.45, FLOOR, -2);
    const lookout = seat(events, 'window_chair', new Vector3(-2.9, UPPER + 0.48, 2.72), Math.PI, UPPER, 0.3);
    lookout.o.exit.set(-2.9, UPPER, 2.02);
    for (const one of [sofa, chair, desk, lookout]) { this.stations.set(one.id, one); interactions.add(one); }

    this.pictures = PICTURES.z.map((_, i) => new Picture(i + 1));
    const { half: [w, h] } = PICTURES;
    this.pictures.forEach((p, i) => {
      const m = new Mesh(new PlaneGeometry(w * 2, h * 2).rotateY(Math.PI / 2), new MeshBasicMaterial({ map: p.texture, color: 0x8a7a62 }));
      m.position.set(PICTURES.x + 0.014, PICTURES.y, PICTURES.z[i]!);
      this.group.add(m);
      this.inside.push(m);
      interactions.add({
        position: world([PICTURES.x + 0.05, PICTURES.y, PICTURES.z[i]!]), size: 0.25, label: (): StringId => 'look',
        use: () => { audio.play('cloth', { bus: 'player', volume: 0.3 }); events.emit('picture:looked', { index: i }); },
      });
    });

    // By the bed, for whoever slept there.
    const map = createLetterTexture(NOTE_LINES), note = new Mesh(new PlaneGeometry(0.15, 0.21).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map, color: 0xa8a090 }));
    note.position.set(...(anchors.note as [number, number, number]));
    note.rotation.y = 0.3;
    this.group.add(note);
    this.inside.push(note);
    interactions.add({
      position: world(anchors.note), size: 0.2, label: (): StringId => 'read',
      use: () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0.2 }); events.emit('letter:read', { lines: [...NOTE_LINES], id: 'note' }); },
    });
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
    if (on && !this.secondChair) this.secondChair = this.physics.addBox(this.table.x, FLOOR + 0.45, this.table.z - 0.72, 0.2, 0.45, 0.2);
    if (!on && this.secondChair) { this.physics.remove(this.secondChair); this.secondChair = null; }
  }

  /** Change what hangs on the wall for things the player has stood in front of. */
  async hang(images: readonly Blob[], rng: Rng): Promise<void> {
    const chosen = choose(rng, images, this.pictures.length);
    await Promise.all(this.pictures.map((p, i) => (chosen[i] ? p.show(chosen[i]).catch(() => p.paint(i + 1)) : p.paint(i + 1))));
  }

  /** Leave out what cannot be seen from here. */
  updateView(eye: Vector3): void { this.upstairs.visible = Math.hypot(eye.x, eye.z) < 60 && !UNDER.has(House.room(eye)); }

  update(dt: number, player: Vector3): void {
    this.frontDoor.update(dt, player);
    this.bedroomDoor.update(dt, player);
    this.smallDoor.update(dt, player);
    this.television.update(dt);
    this.light.doorway.value = 0.03 + 0.97 * smoothstep(0, 0.8, this.frontDoor.amount);
    const far = Math.hypot(player.x, player.z) > 60;
    for (const m of this.inside) m.visible = !far;
    this.untilTick -= dt;
    if (this.untilTick <= 0) {
      this.untilTick += 1;
      if (!far) this.audio.play('tick', { bus: 'indoor', group: 'ambience', position: world(anchors.clock), volume: 0.22, near: 1.1, echo: 0.5 });
    }
  }

  /** 0 on the lawn, 1 past the front door and everywhere below. */
  static enclosure(p: Vector3): number {
    const room = House.room(p);
    if (room === null) return Math.abs(p.x) < 0.8 && p.z > 4 && p.z < 4.7 && p.y < FLOOR + 2 && p.y > SITE.base - 0.3 ? 1 - smoothstep(3.7, 4.7, p.z) : 0;
    return room === 'living' && Math.abs(p.x) < 0.8 ? 1 - smoothstep(3.7, 4.7, p.z) : 1;
  }

  static room(p: Vector3): HouseRoom | null { return roomAt(p.x, p.y - SITE.base, p.z); }

  static surface(p: Vector3): Surface | null {
    const room = House.room(p);
    if (room === null) return Math.abs(p.x) < 0.9 && p.z > 4 && p.z < 5 ? 'stone' : null;
    // The passage behind the blue door has the floor of the hall.
    if (room === 'cellar') return p.x < WAY_ON.x ? 'wood' : 'stone';
    if (room === 'kitchen' || room === 'bathroom') return 'tile';
    return room === 'living' && Math.abs(p.x + 3.3) < 1.3 && Math.abs(p.z - 1.57) < 0.73 ? 'carpet' : 'wood';
  }

  /** How much of the outdoors comes in with the air, 0..1. */
  opening(player: Vector3): number {
    const near = 1 - smoothstep(2, 12, Math.hypot(player.x, player.z - HOUSE.doorZ));
    return clamp01(this.frontDoor.amount * (0.35 + 0.65 * near));
  }
}
