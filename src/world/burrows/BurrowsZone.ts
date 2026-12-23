import type { Collider } from '@dimforge/rapier3d-compat';
import { Color, Group, Mesh, MeshBasicMaterial, Vector3, type BufferGeometry, type Material, type MeshStandardMaterial, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import { comfort } from '../../config/comfort.ts';
import type { QualityProfile } from '../../config/quality.ts';
import type { StringId } from '../../config/strings.ts';
import type { Traces } from '../../contamination/Contamination.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { damp } from '../../core/math.ts';
import type { Interactable, InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { Station, seat } from '../../interactions/Station.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { DenLighting, createDenMaterial } from '../../rendering/denMaterial.ts';
import { CREATURES } from '../../config/creatures.ts';
import { createDenCreatureMaterial } from '../../rendering/creatureMaterial.ts';
import { createDollMaterial, createShadeMaterial } from '../../rendering/dollMaterial.ts';
import { HIDDEN_LAYER } from '../../rendering/layers.ts';
import { Creature } from '../../entities/creature/Creature.ts';
import { Door } from '../hills/Door.ts';
import type { HorrorSight } from '../hills/places/sight.ts';
import { TV_LAYER, Television } from '../hills/Television.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import anchors from './anchors.json';
import { DENS_Y, PANTRY_SHIFT, ROOMS, denAt, inSight, type DenId } from './layout.ts';
import { Portrait } from './portraits.ts';

export interface BurrowsServices {
  scene: Scene; camera: PerspectiveCamera; assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; quality: QualityProfile;
}
export type AnchorId = keyof typeof anchors;
/** A point worked out by the model tools, in world space, and the way it faces. */
export const spotOf = (id: AnchorId): { at: Vector3; yaw: number } => { const [x, y, z, yaw] = anchors[id] as [number, number, number, number]; return { at: new Vector3(x, y + DENS_Y, z), yaw }; };

/** Where what comes from the hills takes hold: small chairs, and flowers that were never planted here. */
const CHAIRS = [[1.2, 7.6, 2.4], [-1.4, -10.9, 0.6], [-11.6, 1.2, 2.9], [3.2, 3.1, -2.3], [-8.4, -15.9, 1.0], [19.6, -21.6, 0.2]] as const;
const FLOWERS = [[-1.1, 1.6], [0.6, -1.3], [-12.2, -2.1], [0.7, -11.3], [11.2, -12.4], [-13.4, 0.6]] as const;

/** Furniture that is not always where it was left, and where else it has been found: x, z, turn. */
const LOOSE = ['tall_chair', 'pouffe_a', 'pouffe_b'] as const;
const ELSEWHERE = { tall_chair: [0, -11.6, 0.2], pouffe_a: [-3.8, -2.6, 0], pouffe_b: [-3.8, -2.6, 0.4] } as const;

/** World 02. It is only in memory while somebody is in it or about to be. */
/** Behind the pantry, against the far wall. */
const SLEEPER = { x: 0.7, z: 70.2, tall: 6.2, wide: 2.6, facing: 0 } as const;

export class BurrowsZone implements Zone {
  readonly id = 'burrows' as const;
  readonly passages: readonly Passage[] = [
    { id: 'tunnel', to: 'hills', position: new Vector3(6.5, DENS_Y + 1, 11) }, { id: 'small-door', to: 'hills', position: new Vector3(-20.7, DENS_Y + 0.6, 0) },
  ];
  /** Always there, because the bends are drawn in the hills with it too. */
  readonly light = new DenLighting();
  state: 'away' | 'coming' | 'ready' | 'failed' = 'away';
  readonly screens: Television[] = [];
  readonly portraits: Portrait[] = [];
  readonly root = new Group();
  pantry: Door | null = null;
  seated: string | null = null;
  /** One of the first people that only the televisions and the mirror are shown. */
  televised: Creature | null = null;
  /** Some more of them, in the rows and in front of the sets. */
  private readonly seats: Creature[] = [];
  private readonly watching: Creature[] = [];
  private sleeper: Group | null = null;
  private sinceBreath = 0;
  /** Is there more behind the pantry than there should be? */
  private deep = false;
  private readonly stations = new Map<string, Station>();
  private readonly s: BurrowsServices;
  private readonly items: Interactable[] = [];
  private readonly colliders: Collider[] = [];
  private readonly voices: Voice[] = [];
  private readonly disposable: Material[] = [];
  private readonly nodes = new Map<string, Object3D>();
  private readonly chairs: { mesh: Mesh; box: Collider | null; x: number; z: number; yaw: number }[] = [];
  private readonly plants: Mesh[] = [];
  private readonly shades = new Map<string, Mesh>();
  private elsewhere = false;
  private readonly looseBoxes: (Collider | null)[] = [];
  private pantryBack: Collider | null = null;
  private extraBed: Collider | null = null;
  private lever = 0;
  private leverTo = 0;
  private readonly stageTo = { value: 0 };
  private stageNow = 0;
  private readonly dimTo: { x: number; z: number; r: number; level: number; rate: number }[] = [];
  private job: Promise<boolean> | null = null;
  private time = 0;
  /** Who is under the bedclothes, or on the stage: added by the game when the models arrive. */
  onReady: () => void = () => {};
  onLeave: () => void = () => {};
  /** Somebody pulled the lever. */
  onStage: (on: boolean) => void = () => {};

  constructor(s: BurrowsServices) { this.s = s; }

  /** Fetch and build. Asking twice is asking once; false means it could not be done, for now. */
  prepare(): Promise<boolean> {
    if (this.state === 'ready') return Promise.resolve(true);
    return (this.job ??= this.come().finally(() => { this.job = null; }));
  }

  private async come(): Promise<boolean> {
    this.state = 'coming';
    try {
      await Promise.all([this.s.assets.fetch('dens'), this.s.assets.fetch('mender'), this.s.assets.fetch('sleeper'), this.s.assets.fetch('clay')]);
      this.build();
      this.state = 'ready';
      this.onReady();
      return true;
    } catch (e) {
      // Without a connection the door in the tunnel simply does not open.
      console.info('The Burrows could not be loaded:', e);
      this.state = 'failed';
      return false;
    }
  }

  private build(): void {
    const { assets, physics, audio, events, interactions, quality } = this.s, den = createDenMaterial(this.light), doll = createDollMaterial(this.light);
    this.disposable.push(den, doll);
    this.root.position.y = DENS_Y;
    for (const name of assets.names('dens')) {
      const source = assets.mesh('dens', name);
      if (name.startsWith('collider_')) { this.colliders.push(this.solid(source.geometry)); continue; }
      const m = source.clone();
      m.material = den;
      this.root.add(m);
      this.nodes.set(name, m);
    }
    for (const name of assets.names('bends')) {
      const source = assets.mesh('bends', name);
      if (name.startsWith('collider_')) this.colliders.push(this.solid(source.geometry));
      // The far ends too, shut: they are never reached from this side, but a corner of them can be seen.
      else { const m = source.clone(); m.material = den; this.root.add(m); }
    }
    for (const name of LOOSE) (this.nodes.get(name) as Mesh).material = doll;
    this.node('dolls_turned').visible = false;
    this.root.updateMatrixWorld(true);

    const add = (i: Interactable): void => { interactions.add(i); this.items.push(i); };
    this.pantry = new Door(this.nodes.get('pantry_door')!, physics, audio, events, { id: 'pantry', along: { x: 0, z: 1 }, swing: 1.55, width: 1.36, height: 1.96, bus: 'indoor' });
    add(this.pantry);

    for (const id of ['parlour', 'wall0', 'wall1', 'wall2', 'wall3', 'wall4', 'wall5'] as const) {
      const spot = spotOf(`screen_${id}`), tv = new Television(this.nodes.get(`screen_${id}`) as Mesh, spot.at, new Color(), audio, quality.televisionSize);
      tv.programme = { parlour: 1, wall0: 0, wall1: 3, wall2: 1, wall3: 3, wall4: 2, wall5: 0 }[id];
      this.screens.push(tv);
      add(tv);
    }
    const feed = this.screens[0]!.camera, wall = this.screens[2]!.camera;
    feed.position.set(-3.9, DENS_Y + 2.5, 2.8); feed.lookAt(1.5, DENS_Y + 0.7, -1.5);
    wall.position.set(ROOMS.sets.x + 1.9, DENS_Y + 2.35, ROOMS.sets.z + 1.9); wall.lookAt(ROOMS.sets.x - 0.6, DENS_Y + 0.9, ROOMS.sets.z - 0.6);
    for (const c of [feed, wall]) { c.fov = 62; c.updateProjectionMatrix(); c.updateMatrixWorld(); }

    for (let i = 0; i < 9; i++) {
      const p = new Portrait(i + 1), spot = spotOf(`portrait_${i}` as AnchorId), glass = new MeshBasicMaterial({ map: p.texture, color: new Color(0.62, 0.55, 0.46) });
      this.disposable.push(glass);
      this.portraits.push(p);
      (this.nodes.get(`portrait_${i}`) as Mesh).material = glass;
      add({ position: spot.at, size: 0.34, label: (): StringId => 'look', use: () => events.emit('picture:looked', { index: i }) });
    }

    const lamp = new MeshBasicMaterial({ color: new Color(0.12, 0.02, 0.015) });
    this.disposable.push(lamp);
    (this.nodes.get('on_air') as Mesh).material = lamp;
    const lever = spotOf('lever');
    add({ position: lever.at, size: 0.3, label: (): StringId => (this.leverTo ? 'turnOff' : 'turnOn'), use: () => { this.setStage(!this.leverTo); this.onStage(this.leverTo === 1); } });

    const sit = (id: AnchorId, size = 0.5): void => {
      const { at, yaw } = spotOf(id), st = seat(events, id, at, yaw + Math.PI, DENS_Y, size);
      this.stations.set(id, st);
      add(st);
    };
    for (const id of ['seat_parlour', 'seat_armchair', 'seat_sets', 'seat_bed', 'seat_garden', 'seat_portraits'] as const) sit(id);
    for (let r = 0; r < 3; r++) for (const s of [0, 1]) sit(`audience_${r}_${s}` as AnchorId, 0.8);

    for (const [x, z, yaw] of CHAIRS) {
      const mesh = assets.mesh('places', 'chair').clone();
      mesh.material = doll;
      mesh.position.set(x, 0, z);
      mesh.rotation.y = yaw;
      mesh.visible = false;
      this.root.add(mesh);
      this.chairs.push({ mesh, box: null, x, z, yaw });
      const st = seat(events, `den_chair_${this.chairs.length}`, new Vector3(x, DENS_Y + 0.34, z), yaw + Math.PI, DENS_Y, 0.3);
      st.o.free = () => mesh.visible;
      this.stations.set(st.id, st);
      add(st);
    }
    for (const [x, z] of FLOWERS) for (let k = 0; k < 5; k++) {
      const mesh = assets.mesh('places', 'bloom').clone();
      mesh.material = doll;
      mesh.position.set(x + Math.cos(k * 2.4) * 0.16 * k ** 0.6, -0.12, z + Math.sin(k * 2.4) * 0.16 * k ** 0.6);
      mesh.rotation.y = k * 1.7;
      mesh.visible = false;
      this.root.add(mesh);
      this.plants.push(mesh);
    }

    // Taller than the room it sleeps in would be, if it stood.
    const sleeper = (this.sleeper = new Group()), giant = assets.creature('sleeper').scene.clone();
    giant.traverse((o) => { if (o instanceof Mesh) { o.material = createDenCreatureMaterial(o.material as MeshStandardMaterial, this.light); this.disposable.push(o.material as Material); } });
    giant.scale.setScalar(SLEEPER.tall);
    giant.rotation.y = SLEEPER.facing;
    sleeper.position.set(SLEEPER.x, 0, SLEEPER.z);
    sleeper.add(giant);
    this.root.add(sleeper);
    this.colliders.push(physics.addCylinder(SLEEPER.x, DENS_Y + 1.5, SLEEPER.z, 1.5, SLEEPER.wide));
    const clay = (layer = 0): Creature => { const c = new Creature(assets, 'clay', (m) => createDenCreatureMaterial(m, this.light, undefined, CREATURES.clay.wash), layer); this.root.add(c.root); return c; };
    this.televised = clay(TV_LAYER);
    for (const [r, s, o] of [[0, 0, -0.5], [0, 1, 0.3], [1, 1, -0.5], [2, 0, 0.1]] as const) {
      const [x, y, z, yaw] = anchors[`audience_${r}_${s}`] as [number, number, number, number], c = clay();
      c.place(x, 0, z + o, yaw);
      c.play('sit', { fade: 0, from: (r * 2 + s) * 0.17 });
      c.settle();
      c.sit(x, y, z + o);
      this.seats.push(c);
    }
    const [wx, wy, wz, wyaw] = anchors.seat_sets as [number, number, number, number], one = clay();
    one.place(wx, 0, wz, wyaw);
    one.play('sit', { fade: 0 });
    one.settle();
    one.sit(wx + Math.sin(wyaw) * 0.14, wy + 0.06, wz + Math.cos(wyaw) * 0.14);
    this.watching.push(one);

    // An audience, for whoever has the means to see one.
    const shade = createShadeMaterial();
    this.disposable.push(shade);
    const hide = (id: string, name: string, x: number, y: number, z: number, yaw: number): void => {
      const m = assets.mesh('bag', name).clone();
      m.material = shade;
      m.layers.set(HIDDEN_LAYER);
      m.position.set(x, y, z);
      m.rotation.y = yaw;
      this.root.add(m);
      this.shades.set(id, m);
    };
    ([[0, 0, -0.5], [0, 1, 0.3], [1, 0, 0.45], [1, 1, -0.6], [1, 1, 0.2], [2, 0, -0.1], [2, 1, 0.55]] as const).forEach(([r, s, o], i) => { const a = anchors[`audience_${r}_${s}` as AnchorId] as number[]; hide(`audience${i}`, 'shade_sit', a[0]! - 0.02, 0, a[2]! + o, a[3]!); });
    const bed = anchors.seat_bed as number[], bench = anchors.seat_portraits as number[];
    hide('bed', 'shade_sit', bed[0]!, 0.04, bed[2]!, bed[3]!);
    hide('bench', 'shade_sit', bench[0]!, 0, bench[2]!, bench[3]!);
    hide('corner', 'shade_stand', 7.0, 0, 9.0, -0.6);
    hide('bare', 'shade_stand', 11.1, 0, -33.6, 0.9);
    hide('vast', 'shade_stand', 8.8, 0, 66.6, -0.3);
    this.reset();
  }

  private solid(g: BufferGeometry): Collider {
    return this.s.physics.addMesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array), { x: 0, y: DENS_Y, z: 0 });
  }

  /** Let all of it go. */
  free(): void {
    if (this.state !== 'ready') return;
    this.onLeave();
    const { interactions, physics, assets } = this.s;
    for (const i of this.items) interactions.remove(i);
    this.setPantryBack(false);
    this.setExtraBed(false);
    for (const b of this.looseBoxes) if (b) physics.remove(b);
    this.looseBoxes.length = 0;
    for (const c of this.chairs) if (c.box) physics.remove(c.box);
    this.pantry?.dispose();
    for (const c of this.colliders) physics.remove(c);
    for (const t of this.screens) t.dispose();
    for (const p of this.portraits) p.texture.dispose();
    for (const m of this.disposable) m.dispose();
    this.root.removeFromParent();
    this.root.clear();
    this.items.length = this.colliders.length = this.screens.length = this.portraits.length = this.disposable.length = this.chairs.length = this.plants.length = 0;
    this.nodes.clear(); this.stations.clear(); this.shades.clear();
    this.pantry = this.televised = this.sleeper = null;
    this.seats.length = this.watching.length = 0;
    this.state = 'away';
    assets.release('dens');
    // The hills have some of the first people too, so their body is not let go.
    assets.release('mender');
    assets.release('sleeper');
  }

  reset(): void {
    this.dimTo.length = 0;
    this.light.dims.value.forEach((d) => d.set(0, 0, 0, 1));
    this.light.view.value = 0;
    this.light.grass.value = 0;
    this.light.stage.setRGB(0, 0, 0);
    this.lever = this.leverTo = this.stageNow = this.stageTo.value = 0;
    // Nothing to put back yet: not here, or still on its way.
    if (!this.pantry) return;
    this.pantry.set(0);
    this.setDeep(false);
    this.setMoved(false);
    this.setDolls(false);
    this.setExtraBed(false);
    this.setAudience(false);
    this.setWatcher(false);
    for (const t of this.screens) t.set(false, false);
    // Two of them were never turned off.
    this.screens[2]!.set(true, false);
    for (const p of this.portraits) p.setVisitor(0);
    this.spread({ melody: 0, chairs: 0, flowers: 0, door: 0, applause: 0, dolls: 0 }, null);
  }

  enter(): void {
    this.s.scene.add(this.root);
    const p = (x: number, y: number, z: number): { x: number; y: number; z: number } => ({ x, y: y + DENS_Y, z }), { audio } = this.s, loop = { bus: 'indoor', group: 'ambience', loop: true } as const;
    this.voices.push(
      audio.play('hum', { ...loop, position: p(14.6, 1, -3.1), volume: 0.2, near: 1.2 }),
      audio.play('hum', { ...loop, position: p(-19, 4, -25), volume: 0.14, near: 2.4, rate: 1.5 }),
      audio.play('birds', { ...loop, position: p(-2.4, 3, -27.6), volume: 0.3, near: 2.2, echo: 0.25 }),
    );
  }

  exit(): void {
    this.root.removeFromParent();
    for (const v of this.voices) v.stop(0.3);
    this.voices.length = 0;
  }

  // -------------------------------------------------------------- things that change

  get isDeep(): boolean { return this.deep; }
  /** Open or close the way behind the pantry. Only while its door is shut. */
  setDeep(on: boolean): void {
    this.deep = on;
    this.node('pantry_back').visible = !on;
    this.setPantryBack(!on);
  }
  private setPantryBack(on: boolean): void {
    if (on && !this.pantryBack) this.pantryBack = this.s.physics.addBox(16.5, DENS_Y + 1.05, -1.5, 0.16, 1.05, 0.85);
    if (!on && this.pantryBack) { this.s.physics.remove(this.pantryBack); this.pantryBack = null; }
  }

  /** Are there any of the first people down here to be found? */
  get company(): boolean { return this.seats.length > 0; }
  get audience(): boolean { return this.seats.some((c) => c.root.visible); }
  setAudience(on: boolean): void { for (const c of this.seats) c.root.visible = on; }
  get watcher(): boolean { return this.watching.some((c) => c.root.visible); }
  setWatcher(on: boolean): void { for (const c of this.watching) c.root.visible = on; }

  get hasExtraBed(): boolean { return this.extraBed !== null; }
  setExtraBed(on: boolean): void {
    if (this.nodes.has('bed_extra')) this.node('bed_extra').visible = on;
    const [x, , z, yaw] = anchors.bed_extra as [number, number, number, number];
    if (on && !this.extraBed) this.extraBed = this.s.physics.addBox(x, DENS_Y + 0.28, z, 0.52, 0.28, 0.9, yaw);
    if (!on && this.extraBed) { this.s.physics.remove(this.extraBed); this.extraBed = null; }
  }

  get stageOn(): boolean { return this.leverTo === 1; }
  setStage(on: boolean, audible = true): void {
    if ((this.leverTo === 1) === on) return;
    this.leverTo = on ? 1 : 0;
    this.stageTo.value = on ? 1 : 0;
    if (audible) this.s.audio.play('switch', { bus: 'indoor', position: spotOf('lever').at, volume: 0.9, rate: 0.6 });
  }

  /** Leave this much of the lamps in a room, taking about so many seconds. */
  dim(id: DenId, level: number, seconds: number): void {
    const r = ROOMS[id];
    let i = this.dimTo.findIndex((d) => d.x === r.x && d.z === r.z);
    if (i < 0) i = this.dimTo.findIndex((_, k) => this.light.dims.value[k]!.w > 0.98);
    if (i < 0) i = this.dimTo.length < this.light.dims.value.length ? this.dimTo.length : 0;
    this.dimTo[i] = { x: r.x, z: r.z, r: r.r, level, rate: 3 / Math.max(0.05, seconds) };
    this.light.dims.value[i]!.set(r.x, r.z, r.r, this.light.dims.value[i]!.w);
  }

  get moved(): boolean { return this.elsewhere; }
  /** Things in other places than before, one of them on top of another. */
  setMoved(on: boolean): void {
    this.elsewhere = on;
    LOOSE.forEach((name, i) => {
      const n = this.node(name);
      if (!n.userData.home) n.userData.home = n.position.clone();
      n.position.copy(n.userData.home as Vector3);
      n.rotation.y = 0;
      if (on) { const [x, z, a] = ELSEWHERE[name]; n.position.set(x, name === 'pouffe_b' ? 0.4 : 0, z); n.rotation.y = a; }
      if (this.looseBoxes[i]) this.s.physics.remove(this.looseBoxes[i]!);
      const p = n.position;
      this.looseBoxes[i] = name === 'tall_chair' ? this.s.physics.addCylinder(p.x, DENS_Y + 0.7, p.z, 0.7, 0.3) : this.s.physics.addCylinder(p.x, DENS_Y + p.y + 0.2, p.z, 0.2, 0.3);
    });
  }

  /** Every doll on the shelf has turned to the door. */
  setDolls(turned: boolean): void { this.node('dolls').visible = !turned; this.node('dolls_turned').visible = turned; }
  get dollsTurned(): boolean { return this.node('dolls_turned').visible; }

  node(name: string): Object3D {
    const n = this.nodes.get(name);
    if (!n) throw new Error(`The Burrows have no "${name}"`);
    return n;
  }
  shade(id: string): Mesh | null { return this.shades.get(id) ?? null; }

  /** What has come down from the hills, never while it is being looked at. */
  spread(t: Readonly<Traces>, sight: HorrorSight | null): void {
    const at = new Vector3(), unseen = (x: number, z: number): boolean => !sight || (Math.hypot(sight.eye.x - x, sight.eye.z - z) > 3 && !(sight.facing(at.set(x, DENS_Y + 0.4, z)) && inSight(sight.eye.x, sight.eye.z, x, z)));
    this.chairs.forEach((c, i) => {
      const want = i < t.chairs;
      if (want === c.mesh.visible || !unseen(c.x, c.z)) return;
      c.mesh.visible = want;
      if (want) c.box = this.s.physics.addBox(c.x, DENS_Y + 0.18, c.z, 0.15, 0.17, 0.15, c.yaw);
      else if (c.box) { this.s.physics.remove(c.box); c.box = null; }
    });
    FLOWERS.forEach(([x, z], i) => { if (unseen(x, z)) for (let k = 0; k < 5; k++) this.plants[i * 5 + k]!.visible = i < t.flowers; });
    if (unseen(ROOMS.garden.x, ROOMS.garden.z)) this.light.grass.value = Math.min(1, t.flowers / 5);
    this.screens[0]!.tune = t.melody >= 2;
  }

  // -------------------------------------------------------------- every frame

  update(dt: number, player: Vector3): void {
    this.time += dt;
    this.pantry!.update(dt, player);
    // Nobody can be seen from two rooms away, and there are many bones.
    for (const c of [...this.seats, ...this.watching]) if (c.root.visible && c.root.position.distanceToSquared(new Vector3(player.x, 0, player.z)) < 20 ** 2) c.update(dt);
    if (player.z > 40) {
      const k = (this.sinceBreath + dt) % 7.2;
      if (k < this.sinceBreath) this.s.audio.play('breath', { bus: 'indoor', position: { x: SLEEPER.x, y: DENS_Y + 3, z: SLEEPER.z }, near: 4, volume: 0.8, echo: 0.6 });
      this.sinceBreath = k;
      // It fills with the first half of the sound and empties with the second.
      const full = k < 2.6 ? Math.sin((k / 2.6) * (Math.PI / 2)) : Math.max(0, Math.cos(((k - 2.6) / 3.8) * (Math.PI / 2)));
      this.sleeper!.scale.set(1 + full * 0.012, 1 + full * 0.02, 1 + full * 0.012);
    }
    for (const t of this.screens) t.update(dt);
    // One amount of light for the wall of sets, by how many are on, and one for the parlour's.
    const { screens, parlour, stage, lamps } = this.light;
    screens.setRGB(0, 0, 0);
    this.screens.forEach((t, i) => { if (i === 0) parlour.copy(t.glow); else screens.add(t.glow); });
    this.lever = damp(this.lever, this.leverTo, 9, dt);
    this.node('lever').rotation.x = this.lever * 1.9;
    // Old lamps: they think about it first.
    const before = this.stageNow;
    this.stageNow = damp(this.stageNow, this.stageTo.value, this.stageTo.value > this.stageNow ? 1.6 : 7, dt);
    const buzz = comfort.noFlashes || this.stageTo.value === 0 || this.stageNow > 0.9 ? 1 : 0.55 + 0.45 * Math.sin(this.time * 47) * Math.sin(this.time * 31);
    if (before !== this.stageNow || buzz !== 1) stage.setRGB(2.3, 2.05, 1.7).multiplyScalar(this.stageNow * buzz);
    ((this.nodes.get('on_air') as Mesh).material as MeshBasicMaterial).color.setRGB(0.12 + this.stageNow * 1.4, 0.02 + this.stageNow * 0.12, 0.015 + this.stageNow * 0.06);
    lamps.setRGB(1.62, 1.3, 0.93).multiplyScalar(1 + 0.012 * Math.sin(this.time * 1.7));
    this.dimTo.forEach((d, i) => { const v = this.light.dims.value[i]!; v.w = damp(v.w, d.level, d.rate, dt); });
    this.node('mobile').rotation.y += dt * (0.12 + 0.06 * Math.sin(this.time * 0.21));
  }

  lightAt(p: Vector3, out: Color): void {
    const at = denAt(p.x, p.z);
    let k = at === 'bare' ? 0.07 : at === 'vast' ? 0.3 : at === 'studio' ? 0.45 : at === 'way' ? 0.6 : 0.85;
    for (const d of this.light.dims.value) if (Math.hypot(p.x - d.x, p.z - d.y) < d.z + 0.6) k *= d.w;
    out.copy(this.light.lamps).multiplyScalar(k * 0.62);
    if (at === 'studio') { const s = this.light.stage; out.r += s.r * 0.13; out.g += s.g * 0.13; out.b += s.b * 0.13; }
    out.r += 0.012; out.g += 0.013; out.b += 0.018;
  }

  updateView(): void { /* Nothing here depends on the camera. */ }

  surfaceAt(p: Vector3): Surface {
    const at = denAt(p.x, p.z);
    if (at === 'studio' && Math.abs(p.x + 22.8) < 2.25 && Math.abs(p.z + 25.5) < 3.7) return 'wood';
    if (at === 'garden' && this.light.grass.value > 0.55) return 'grass';
    return at === null || at === 'way' ? 'carpet' : ROOMS[at].floor;
  }

  enclosure(): number { return 1; }
  opening(): number { return 0; }
  size(p: Vector3): number { const at = denAt(p.x, p.z); return at === 'vast' ? 1 : at === 'studio' ? 0.6 : at === 'garden' ? 0.4 : 0; }
  placeAt(p: Vector3): string | null { const at = denAt(p.x, p.z); return at === null ? null : `den:${at}`; }
  floorAt(): number { return DENS_Y; }
  clear(e: Vector3, p: Vector3): boolean { return inSight(e.x, e.z, p.x, p.z); }
  station(id: string): Station | null { return this.stations.get(id) ?? null; }
  picture(i: number): HTMLCanvasElement | null { return this.portraits[i]?.canvas ?? null; }

  /** The pantry's bend exists twice. Whoever is in the middle of one can be in the other. */
  wrap(p: Vector3): { dx: number; dz: number } | null {
    if (p.x < 17.6 || p.x > 19.6) return null;
    const [dx, dz] = PANTRY_SHIFT;
    if (this.deep && p.z > 0.8 && p.z < 4) return { dx, dz };
    if (p.z > dz - 3 && p.z < dz + 0.3) return { dx: -dx, dz: -dz };
    return null;
  }
}
