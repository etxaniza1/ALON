import type { Collider } from '@dimforge/rapier3d-compat';
import { Box3, Color, Frustum, Group, Matrix4, Mesh, Vector3, type BufferGeometry, type Material, type PerspectiveCamera, type Scene } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import type { StringId } from '../../config/strings.ts';
import type { Traces } from '../../contamination/Contamination.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import type { QualityProfile } from '../../config/quality.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { clamp01, smoothstep } from '../../core/math.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { seat, type Station } from '../../interactions/Station.ts';
import type { Rng } from '../../core/rng.ts';
import { Trio, type TrioServices } from '../../entities/trio/Trio.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { ash, put, seen, veil } from '../../rendering/forestMaterial.ts';
import { SchoolLighting, createCorridorMaterial } from '../../rendering/corridorMaterial.ts';
import { createPaneMaterial } from '../../rendering/paneMaterial.ts';
import { END } from '../corridor/layout.ts';
import { Door } from '../hills/Door.ts';
import type { Observer } from '../../entities/Entity.ts';
import type { HorrorSight } from '../hills/places/sight.ts';
import type { Television } from '../hills/Television.ts';
import { inPass, underneath } from '../passage.ts';
import type { Near } from '../Near.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { EXIT, HUB, REACH, SPAN, clearBetween, foldX, foldZ, fromRoad, fromSchool, onSlab, outside, plain } from './grounds.ts';
import { Thread } from './Thread.ts';
import { Trail } from './Trail.ts';
import { ALONE, AREAS, COATS, MAIN, SCHOOL_Y, SEATS, SPARE, STAGE, TABLES, TUBES, YOURS, ROOMS, WAYS, STOREY, areaAt, floorOf, hill, inSight, into, isLane, isUp, placeOf, round, type AreaId, type RoomId } from './layout.ts';
import { OUTDOOR_LOOKS, Outdoors } from './Outdoors.ts';

export interface SchoolServices extends TrioServices { rng: Rng; scene: Scene; camera: PerspectiveCamera; assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; quality: QualityProfile }

/** The one chair on the stage. */
export const ON_STAGE = 'stage';
/** Seconds of sitting up there before they begin. */
const PATIENCE = 3.2;
/** And of that, before anybody else hears it. */
const CLAPS = 2.4;
/** How much of a lap there has to be before there can be one coat fewer. */
const LAP = 0.5;

/**
 * World 04: the school. Nobody is in it, and in the yard is a hill that was not there before. There are two of
 * it. `dry`, as it is in the game: nobody has been there for years, it stands in the middle of an empty plain, and one
 * gets there from the wood. Otherwise, as it was: everything left as if they had only just gone, at the end of the
 * corridor. That one is put away, and only the checks ask for it.
 */
export class SchoolZone implements Zone {
  readonly id = 'school' as const;
  readonly passages: readonly Passage[] = [{ id: 'last', to: 'corridor', position: new Vector3(END.x, SCHOOL_Y + 1, END.z) }];
  readonly light = new SchoolLighting();
  readonly root = new Group();
  private readonly rooms: Readonly<Record<RoomId, Group>> = { class: new Group(), canteen: new Group(), hall: new Group() };
  readonly screens: readonly Television[] = [];
  ready = false;
  onBuilt: () => Promise<void> = () => Promise.resolve();
  /** Which of the two it is. */
  dry = false;
  outdoors: Outdoors | null = null;
  /** Who is in the one that is dry, if they could be fetched. */
  trio: Trio | null = null;
  /** What there is of whoever was there before. */
  trail: Trail | null = null;
  /** And what they laid behind them. */
  thread: Thread | null = null;
  /** They have been pulled out of where they were hiding. */
  onDragged: () => void = () => {};
  /** The two leaves of the way in, once there is no chain on them. */
  private leaves: { left: Door; right: Door } | null = null;
  private readonly aged: Mesh[] = [];
  private readonly fresh: Mesh[] = [];
  private readonly inner: Record<'foyer' | 'class' | 'above' | 'over' | 'stairs' | 'rest', Mesh[]> = { foyer: [], class: [], above: [], over: [], stairs: [], rest: [] };
  /** Seconds until the bell, and whether they have come in yet: from then on there is nobody to ring it for. */
  private bell = 0;
  private entered = false;
  /** Coats that are no longer on their pegs. */
  gone = 0;
  /** The chairs of the hall have their backs to the stage. */
  turned = false;
  /** Somebody has sat on the stage until they clapped. */
  clapped = false;
  private readonly s: SchoolServices;
  private readonly stations = new Map<string, Station>();
  private readonly coats: Mesh[] = [];
  private readonly voices: Voice[] = [];
  private seats: { facing: Mesh; away: Mesh } | null = null;
  private crept: Mesh | null = null;
  private job: Promise<boolean> | null = null;
  /** Which coats, and whether the grass has come in: what is drawn of them also depends on who looks. */
  private readonly taken = new Set<number>();
  private spreading = false;
  private lapped = 0;
  private last: number | null = null;
  private seated = 0;
  private applause: Voice | null = null;
  private readonly probe = new Vector3();

  private readonly frame = new Frustum();
  private readonly sight = new Matrix4();
  private readonly doorway = new Box3();
  private quality: QualityProfile;
  constructor(s: SchoolServices) { this.s = s; this.quality = s.quality; }
  setQuality(profile: QualityProfile): void { this.quality = profile; this.outdoors?.setQuality(profile); }

  /** Fetch and build. Asking twice is asking once; false means it could not be done, for now. */
  prepare(dry = false): Promise<boolean> {
    if (this.ready) return Promise.resolve(this.dry === dry);
    return (this.job ??= this.come(dry).finally(() => { this.job = null; }));
  }
  private async come(dry: boolean): Promise<boolean> {
    const { assets } = this.s;
    try { await Promise.all([assets.fetch('school'), ...(dry ? OUTDOOR_LOOKS.map((k) => assets.fetchTexture(k)) : [])]); } catch (e) {
      console.info('The school could not be loaded:', e);
      return false;
    }
    if (!this.root.children.length) {
      this.dry = dry;
      this.build();
      if (dry) {
        // Somebody is playing meanwhile.
        await new Promise((go) => setTimeout(go, 0));
        this.outdoors = new Outdoors(this.s, this.quality);
        this.root.updateMatrixWorld(true);
      }
    }
    // Without them there is still a school, and nobody in it.
    if (dry && !this.trio) try { await assets.fetch('trio'); this.gather(); } catch (e) { console.info('Nobody is in the school:', e); }
    await this.onBuilt();
    return (this.ready = true);
  }

  private gather(): void {
    const { assets, events, audio } = this.s, { hears } = CONFIG.trio, near = new Vector3();
    const trio = (this.trio = new Trio(assets, this.s, {
      floor: (x, z, y) => this.floorAt(x, z, y),
      light: (p, out) => { this.lightAt(p, out); },
      dim: (k) => { this.light.hall.value = k; },
      hush: () => this.hush(),
      ring: () => { for (const [k, rate] of [[0, 1], [0.9, 0.84], [1.8, 1.12], [2.7, 0.75]] as const) audio.play('chime', { bus: 'indoor', group: 'effects', position: { x: -45, y: SCHOOL_Y + 5, z: 55.8 }, volume: 0.9, near: 14, rate, delay: k, echo: 0.7 }); },
    }));
    trio.onOpen = () => { const s = this.trail?.within(this.sheltered) ?? null; if (s) { this.trail!.open(s.index); this.sheltered = null; trio.hides(null); this.onDragged(); } };
    const here = (): boolean => this.trio !== null && this.root.parent !== null;
    // One of them hears whatever they do.
    events.on('player:step', ({ running, crouching, x, y, z }) => { near.set(x, y, z); if (here()) trio.noise(x, y, z, running ? hears.run : crouching ? hears.crouch : hears.walk); });
    events.on('player:land', () => { if (here()) trio.noise(near.x, near.y, near.z, hears.land); });
  }

  /** All that is drawn of it, whether it is there now or not. */
  get parts(): Group[] { return this.outdoors ? [this.root, this.outdoors.building, this.outdoors.land, ...(this.trio ? [this.trio.root] : [])] : [this.root]; }

  private build(): void {
    const { assets, events, interactions } = this.s, at = new Vector3(0, SCHOOL_Y, 0), material = createCorridorMaterial(this.light, at, 'school');
    this.root.position.copy(at);
    for (const name of assets.names('school')) {
      const source = assets.mesh('school', name);
      if (name.startsWith('collider_')) { if (name === 'collider_main' ? !this.dry : name !== 'collider_strewn' || this.dry) this.solid(source); continue; }
      const m = source.clone();
      m.material = name === 'glass' ? createPaneMaterial() : material;
      if (name === 'glass') m.renderOrder = 2;
      if (name === 'strewn') this.aged.push(m); else if (name === 'main_chain' || name === 'flowers') this.fresh.push(m);
      if (/foyer|^main_/.test(name)) this.inner.foyer.push(m); else if (name === 'shell_class') this.inner.class.push(m); else if (/_above$/.test(name)) this.inner.above.push(m); else if (/_(sewing|store)$/.test(name)) this.inner.over.push(m); else if (/_stairs$/.test(name)) this.inner.stairs.push(m); else if (name !== 'set_class') this.inner.rest.push(m);
      (name === 'set_class' ? this.rooms.class : name === 'set_canteen' ? this.rooms.canteen : name === 'set_hall' || name.startsWith('seats') ? this.rooms.hall : this.root).add(m);
    }
    this.root.add(...Object.values(this.rooms));
    const part = (name: string): Mesh => this.root.getObjectByName(name) as Mesh;
    this.seats = { facing: part('seats'), away: part('seats_turned') };
    this.crept = part('crept');
    COATS.forEach((_, i) => this.coats.push(part(`coat_${i}`)));
    const sit = (id: string, x: number, y: number, z: number, yaw: number, size = 0.4): void => { const st = seat(events, id, new Vector3(x, SCHOOL_Y + y, z), yaw, SCHOOL_Y + (id === ON_STAGE ? STAGE.y : 0), size); this.stations.set(id, st); interactions.add(st); };
    sit(ON_STAGE, ALONE.x, STAGE.y + 0.46, ALONE.z, Math.PI / 2);
    sit('spare', SPARE.x, 0.46, SPARE.z + 0.5, 0);
    sit('yours', YOURS.x, 0.45, YOURS.z + 0.45, 0);
    sit('foyer', AREAS.foyer.x1 - 0.24, 0.44, 44, Math.PI / 2, 0.55);
    for (const z of [52.1, 58.7]) sit(`pegs_${z}`, AREAS.west.x0 + 0.24, 0.44, z, -Math.PI / 2, 0.55);
    if (this.dry) { this.root.updateMatrixWorld(true); this.trail = new Trail({ audio: this.s.audio, events, interactions }, part); this.root.add(this.trail.root); this.thread = new Thread({ audio: this.s.audio, events, interactions }, { floor: (x, z, y) => this.floorAt(x, z, y), light: (p, out) => { this.greyAt(p, out); } }); this.root.add(this.thread.root); }
    else part('lamp_on_store').visible = false;
    this.light.age(this.dry);
    for (const m of this.aged) m.visible = this.dry;
    for (const m of this.fresh) m.visible = !this.dry;
    // The way everybody else came in. Whatever was round its handles has gone.
    if (this.dry) {
      this.root.updateMatrixWorld(true);
      const leaf = (name: string, side: 1 | -1): Door => { const d = new Door(part(name), this.s.physics, this.s.audio, events, { id: `school:${name}`, along: { x: 0, z: -side }, swing: side * 1.5, width: 0.9, height: 2.15, bus: 'indoor', leaf: 0.026, size: 0.45 }); interactions.add(d); return d; };
      this.leaves = { left: leaf('main_left', 1), right: leaf('main_right', -1) };
    // Or it is chained, from this side.
    } else interactions.add({
      position: new Vector3(AREAS.foyer.x0 + 0.05, SCHOOL_Y + 1.1, MAIN.z), size: 0.5, label: (): StringId => 'attempt',
      use: () => { this.s.audio.play('locked', { bus: 'indoor', group: 'effects', position: { x: AREAS.foyer.x0, y: SCHOOL_Y + 1.1, z: MAIN.z }, volume: 1, near: 2, echo: 0.7, rate: 0.7 }); events.emit('door:tried', { id: 'main' }); },
    });
    this.reset();
  }
  private solid(m: Mesh): Collider { const g = m.geometry as BufferGeometry; return this.s.physics.addMesh(Float32Array.from(g.attributes.position!.array), Uint32Array.from(g.index!.array), { x: 0, y: SCHOOL_Y, z: 0 }); }

  enter(): void {
    this.s.scene.add(this.root);
    if (this.trio) this.s.scene.add(this.trio.root);
    if (this.dry) { seen.value = REACH; veil.value = 1; ash.value.set(1e4, 1e4); this.outdoors?.stale(); this.bell = Math.max(this.bell, 6); }
    const add = (id: 'hum' | 'birds' | 'wind', x: number, y: number, z: number, volume: number, rate: number, near: number): void => { this.voices.push(this.s.audio.play(id, { bus: 'indoor', group: 'ambience', loop: true, position: { x, y: SCHOOL_Y + y, z }, volume, near, rate })); };
    if (this.dry) add('hum', ALONE.x, 4.1, ALONE.z, 0.16, 1.5, 1.4);
    else for (const i of [1, 4, 8, 13]) { const t = TUBES[i]!; add('hum', t.x, t.y, t.z, 0.13, 1.6 + 0.04 * i, 1.6); }
    // The wind of the hills, in a yard.
    add('wind', -45, 3.5, 55.8, 0.42, 0.85, 5);
  }
  exit(): void {
    this.trail?.hush();
    this.root.removeFromParent();
    this.trio?.hide();
    this.trio?.root.removeFromParent();
    this.outdoors?.building.removeFromParent();
    this.outdoors?.land.removeFromParent();
    veil.value = 1;
    this.hush();
    for (const v of this.voices) v.stop(0.4);
    this.voices.length = 0;
  }

  // -------------------------------------------------------------- things that change

  /** Where they are settled, as long as nobody has pulled them out of it. */
  private sheltered: string | null = null;
  private hush(): void { this.applause?.stop(0.03); this.applause = null; this.seated = 0; }

  /** Which part of it that is in, high or low. */
  private in(p: Vector3, more = 0): AreaId | null { return areaAt(p.x, p.z, more, p.y - SCHOOL_Y); }
  /** Can nothing of what is there be seen from here? */
  private unseen(sight: HorrorSight, x: number, y: number, z: number): boolean { return !sight.facing(this.probe.set(x, SCHOOL_Y + y, z)) || !inSight(sight.eye.x, sight.eye.z, x, z, sight.eye.y - SCHOOL_Y, y); }

  attend(dt: number, player: Vector3, station: string | null, sight: HorrorSight & Observer): void {
    if (this.dry) this.ring(dt, player);
    const { trio } = this;
    this.sheltered = station;
    this.thread?.update(dt, player, sight, trio?.over ?? false);
    trio?.wanted(this.thread?.pieces ?? 0);
    trio?.hides(this.trail?.within(station) ?? null);
    trio?.update(dt, player, sight);
    this.trail?.update(dt, player, this.sheltered, sight, trio?.over ?? false, trio?.busy ?? false);
    // Round and round the gallery, there are always fewer.
    const now = player.y - SCHOOL_Y > STOREY ? null : round(player.x, player.z);
    if (now !== null) {
      if (this.last !== null) { let d = now - this.last; d -= Math.round(d); this.lapped += Math.abs(d); }
      this.last = now;
    }
    if (this.lapped > LAP && this.gone < COATS.length - 1) {
      const next = COATS.findIndex((c, i) => !this.taken.has(i) && this.unseen(sight, c.x + Math.sin(c.yaw) * 0.2, 1.2, c.z + Math.cos(c.yaw) * 0.2) && Math.hypot(c.x - player.x, c.z - player.z) > 3);
      if (next >= 0) { this.coats[next]!.visible = false; this.taken.add(next); this.gone++; this.lapped = 0; }
    }
    // Whoever has been in the hall and comes back finds that they are not looking at the stage any more.
    const place = this.in(player);
    if (this.clapped && !this.turned && (!trio || trio.over) && place && placeOf(place) === 'gallery' && SEATS.every((c) => this.unseen(sight, c.x, 0.7, c.z))) this.turn(true);
    if (station !== ON_STAGE) { if (this.seated) this.hush(); return; }
    // They clap for whoever sits there until somebody comes, and then nobody does.
    if (this.turned || (trio && !trio.over && trio.mode !== 'apart' && trio.mode !== 'gather')) return;
    this.seated += dt;
    if (this.seated > PATIENCE + CLAPS && trio?.willing) trio.call(sight);
    if (this.seated > PATIENCE && !this.applause) {
      this.clapped = true;
      this.applause = this.s.audio.play('applause', { bus: 'indoor', group: 'effects', loop: true, position: { x: -28.4, y: SCHOOL_Y + 1, z: 55.8 }, volume: 0.85, near: 6, echo: 0.8 });
    }
  }
  /** It rings for whoever is out there, over and over, until they have come. */
  private ring(dt: number, player: Vector3): void {
    if (this.entered) return;
    if (areaAt(player.x, player.z)) { this.entered = true; return; }
    if (!outside(player.x, player.z) || (this.bell -= dt) > 0) return;
    const { plain: every, volume, near } = CONFIG.chime;
    this.bell = every;
    this.s.audio.play('chime', { bus: 'outdoor', group: 'effects', position: { x: AREAS.foyer.x0 - 1, y: SCHOOL_Y + 6, z: MAIN.z }, volume, near, lowpass: 2600, echo: 0.5 });
  }
  private turn(away: boolean): void { this.turned = away; if (this.seats) { this.seats.facing.visible = !away; this.seats.away.visible = away; } }

  /** The meadow does not stop at the door, for those who have been in it. */
  spread(t: Readonly<Traces>, sight: HorrorSight | null): void {
    if (this.crept && this.spreading !== t.flowers > 1 && (!sight || areaAt(sight.eye.x, sight.eye.z) !== 'north' && !inSight(sight.eye.x, sight.eye.z, -45, 64))) this.crept.visible = this.spreading = t.flowers > 1;
  }

  save(into: Record<string, number>): void { Object.assign(into, { 'school:gone': [...this.taken].reduce((n, i) => n + 2 ** i, 0), 'school:turned': this.turned ? 1 : 0, 'school:clapped': this.clapped ? 1 : 0 }); if (this.dry) Object.assign(into, { 'school:left': this.leaves?.left.state ?? 0, 'school:right': this.leaves?.right.state ?? 0, 'school:entered': this.entered ? 1 : 0 }); this.trio?.save(into); this.trail?.save(into); this.thread?.save(into); }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    const gone = from['school:gone'] ?? 0;
    this.coats.forEach((c, i) => { c.visible = !(gone & (2 ** i)); if (!c.visible) { this.taken.add(i); this.gone++; } });
    this.clapped = from['school:clapped'] === 1;
    this.turn(from['school:turned'] === 1);
    this.leaves?.left.set(from['school:left'] ?? 0);
    this.leaves?.right.set(from['school:right'] ?? 0);
    this.entered = from['school:entered'] === 1;
    this.trio?.restore(from);
    this.trail?.restore(from, this.trio?.over ?? false);
    this.thread?.restore(from, this.trio?.over ?? false);
    this.trio?.wanted(this.thread?.pieces ?? 0, true);
  }
  reset(): void {
    this.hush();
    this.trio?.reset();
    this.trail?.reset();
    this.thread?.reset();
    this.gone = this.lapped = 0;
    this.last = null;
    this.clapped = this.entered = false;
    this.bell = 6;
    this.leaves?.left.set(0);
    this.leaves?.right.set(0);
    this.taken.clear();
    for (const c of this.coats) c.visible = true;
    this.turn(false);
    this.spreading = false;
    if (this.crept) this.crept.visible = false;
  }

  // -------------------------------------------------------------- what others ask

  update(dt: number, player: Vector3): void {
    if (!this.dry) return;
    this.leaves?.left.update(dt, player);
    this.leaves?.right.update(dt, player);
    if (outside(player.x, player.z)) this.outdoors?.update(player.x, player.z);
  }
  /** Can the plain be seen from here? */
  private airy(p: Vector3): boolean { const id = this.in(p, 0.3); return id === null || id === 'class' || (this.ajar && !isUp(id) && id !== 'hall' && id !== 'canteen' && id !== 'north'); }
  private get ajar(): boolean { return this.leaves !== null && (this.leaves.left.amount > 0 || this.leaves.right.amount > 0); }
  /** Is a way through a wall in the picture at all? */
  private framed(w: { x: number; z: number; across: string; half: number; h: number }): boolean {
    const a = w.across === 'z' ? w.half + 0.2 : 0.4, b = w.across === 'z' ? 0.4 : w.half + 0.2;
    this.doorway.min.set(w.x - a, SCHOOL_Y - 0.2, w.z - b);
    this.doorway.max.set(w.x + a, SCHOOL_Y + w.h + 0.2, w.z + b);
    return this.frame.intersectsBox(this.doorway);
  }
  /** What is in the rooms is only drawn while there is a way to look into them, and that way is in the picture. */
  updateView(eye: Vector3, camera = this.s.camera): void {
    const out = this.dry && outside(eye.x, eye.z), { outdoors, inner, ajar } = this, id = out ? null : this.in(eye), high = isUp(id) || (isLane(id) && eye.y - SCHOOL_Y > STOREY), within = ROOMS.find((r) => r === id) ?? null;
    camera.updateMatrixWorld();
    this.frame.setFromProjectionMatrix(this.sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const past = within === null || this.framed(WAYS[within]);
    for (const r of ROOMS) this.rooms[r].visible = !out && (r === within || (past && !high && this.framed(WAYS[r]) && into(r, eye.x, eye.z)));
    if (!this.dry || !outdoors) return;
    this.light.within.value = out ? 0 : 1;
    const here = this.root.parent, show = (g: Group, on: boolean): void => { if (on && here && !g.parent) here.add(g); else if (!(on && here) && g.parent) g.removeFromParent(); };
    show(outdoors.building, true);
    show(outdoors.land, this.airy(eye));
    // From far off there is nothing behind the windows, or the doors: it comes in with whoever comes near.
    const shut = (m: Mesh, far: number): boolean => { const k = out ? smoothstep(far * 0.72, far, Math.hypot(eye.x - m.userData.x, eye.z - m.userData.z)) : 0, look = m.material as Material; m.visible = k > 0; look.opacity = k; look.depthWrite = k >= 1; return k >= 1; };
    const panes = shut(outdoors.shut.class, 40), doors = shut(outdoors.shut.door, ajar ? 70 : 40);
    if (out) this.rooms.class.visible = !panes;
    for (const m of inner.class) m.visible = out ? !panes : past || within === 'class';
    for (const m of inner.foyer) m.visible = m.name === 'main_chain' ? false : out ? !doors : past && !high;
    // The floor above is seen across the yard from the one below, and its rooms only from itself.
    for (const m of inner.above) m.visible = !out && within === null && id !== 'foyer';
    for (const m of inner.over) m.visible = high && this.kept(m);
    for (const m of inner.stairs) m.visible = !out && within === null && id !== 'yard';
    for (const m of inner.rest) m.visible = (out ? ajar && !doors : past || this.home(m) === within) && this.kept(m);
  }
  /** Which of the rooms with a door of its own it belongs to. */
  private home(m: Mesh): RoomId | null { return ROOMS.find((r) => m.name.endsWith(r)) ?? (m.name.startsWith('seats') ? 'hall' : null); }
  /** Some of it is not there whoever looks. */
  private kept(m: Mesh): boolean {
    if (this.fresh.includes(m)) return false;
    if (this.trail && !this.trail.shows(m)) return false;
    if (m === this.crept) return this.spreading;
    if (this.seats && (m === this.seats.facing || m === this.seats.away)) return (m === this.seats.away) === this.turned;
    const c = this.coats.indexOf(m);
    return c < 0 || !this.taken.has(c);
  }
  lightAt(p: Vector3, out: Color): Color {
    if (this.dry) { this.greyAt(p, out); this.trail?.lightAt(p, out); return out; }
    const id = this.in(p, 0.3), near = (x: number, z: number, r: number): number => Math.max(0, 1 - Math.hypot(p.x - x, p.z - z) / r);
    if (id === 'yard') return out.setRGB(1.35, 1.32, 1.22);
    if (id === 'hall') { const k = 0.32 + 0.9 * near(ALONE.x, ALONE.z, 2.2); return out.setRGB(k * 1.08, k, k * 0.9); }
    if (id === 'canteen') { const k = 0.34 + 0.45 * Math.max(...TABLES.map((t) => near(t.x, t.z, 2))); return out.setRGB(k * 1.12, k, k * 0.84); }
    if (id === 'class') { const k = 0.38 + 0.5 * clamp01((-60 - p.x) / 5); return out.setRGB(k, k * 1.04, k * 1.05); }
    const k = id === 'foyer' ? 0.55 : 0.66;
    return out.setRGB(k, k * 1.02, k);
  }
  private greyAt(p: Vector3, out: Color): Color {
    const id = this.in(p, 0.3), white = (k: number): Color => out.setRGB(k, k * 0.985, k * 0.95);
    if (id === null) return white(1.04 - 0.72 * this.cover(p));
    if (id === 'yard') return white(1);
    if (id === 'hall') { const k = 0.9 * Math.max(0, 1 - Math.hypot(p.x - ALONE.x, p.z - ALONE.z) / 2.2); return out.setRGB(0.3 + k * 1.08, 0.3 + k * 0.95, 0.28 + k * 0.75).multiplyScalar(this.light.hall.value); }
    return white(id === 'class' || id === 'sewing' ? 0.4 + 0.5 * clamp01((-60 - p.x) / 5) : isLane(id) ? 0.34 : id === 'store' ? 0.36 : id === 'foyer' ? 0.45 + 0.4 * clamp01((-46 - p.x) / 4) : 0.5);
  }
  /** Under the bank, the same again with every stretch of plain. */
  private cover(p: Vector3): number { return underneath(foldX(p.x) - EXIT.x, foldZ(p.z) - EXIT.z, p.y - SCHOOL_Y - plain(EXIT.x, EXIT.z)); }
  /** The middle of it. */
  wayAt(out: Vector3): Vector3 { return out.set(EXIT.x, SCHOOL_Y + plain(EXIT.x, EXIT.z), EXIT.z); }
  /** Back past the middle of the way under the bank: where one is, from there. */
  crossing(p: Vector3): { x: number; y: number; z: number } | null {
    if (!this.dry) return null;
    const x = p.x - EXIT.x, z = p.z - EXIT.z, y = p.y - SCHOOL_Y - plain(EXIT.x, EXIT.z);
    return z < -0.2 && inPass(x, z, y) !== null ? { x, y, z } : null;
  }
  surfaceAt(p: Vector3): Surface {
    if (this.dry && outside(p.x, p.z)) { const x = foldX(p.x), z = foldZ(p.z); return fromRoad(x, z) <= 0 || inPass(x - EXIT.x, z - EXIT.z) !== null || onSlab(x, z) ? 'stone' : 'sand'; }
    const id = this.in(p, 0.2);
    return id === 'yard' ? 'grass' : id === 'hall' ? 'wood' : 'tile';
  }
  enclosure(p: Vector3): number {
    if (this.dry && outside(p.x, p.z)) return Math.max(0.85 * this.cover(p), 1 - clamp01(fromSchool(p.x, p.z) / 0.8));
    if (p.y - SCHOOL_Y > STOREY && this.in(p, 0.3) !== 'yard') return 1;
    const { yard } = AREAS, d = Math.max(yard.x0 - p.x, p.x - yard.x1, yard.z0 - p.z, p.z - yard.z1);
    // A yard is not quite the open.
    return 0.2 + 0.8 * clamp01((d + 0.5) / 1);
  }
  opening(p: Vector3): number { if (this.dry && outside(p.x, p.z)) return 1 - this.cover(p); const id = this.in(p, 0.3); return id === 'yard' ? 1 : id && (placeOf(id) === 'gallery' || placeOf(id) === 'above') ? 0.25 : 0; }
  size(p: Vector3): number { const id = this.in(p, 0.3); return id === 'hall' ? 0.95 : id === 'canteen' ? 0.6 : id === 'class' || id === 'sewing' ? 0.4 : id && isLane(id) ? 0.85 : 0.6; }
  placeAt(p: Vector3): string | null { const id = this.in(p, 0.05); if (id) return `school:${placeOf(id)}`; if (!this.dry || !outside(p.x, p.z)) return null; const x = foldX(p.x), z = foldZ(p.z); return inPass(x - EXIT.x, z - EXIT.z) !== null ? 'school:under' : fromRoad(x, z) <= 0 ? 'school:road' : 'school:plain'; }
  /** `y`: about how high whoever asks is, for there may be one floor over another. */
  floorAt(x: number, z: number, y = SCHOOL_Y): number { const over = y - SCHOOL_Y; return SCHOOL_Y + (over <= STOREY && areaAt(x, z) === 'yard' ? hill(x, z) : this.dry && outside(x, z) && !onSlab(x, z) ? plain(x, z) : floorOf(x, z, over)); }
  clear(a: Vector3, b: Vector3): boolean {
    const p = a.y - SCHOOL_Y, q = b.y - SCHOOL_Y;
    return this.dry && (outside(a.x, a.z) || outside(b.x, b.z) || this.ajar) && Math.max(p, q) < STOREY ? clearBetween(a.x, a.z, b.x, b.z, this.ajar) : inSight(a.x, a.z, b.x, b.z, p, q);
  }
  reachable(): readonly Near[] { return this.trio?.reachable() ?? []; }
  station(id: string): Station | null { return this.stations.get(id) ?? this.trail?.station(id) ?? null; }
  picture(index: number): HTMLCanvasElement | null { return this.thread?.picture(index) ?? null; }
  /** Whoever walks away from it for long enough is on their way to it. */
  wrap(p: Vector3): { dx: number; dz: number } | null {
    if (!this.dry) return null;
    const dx = Math.round((HUB.x - p.x) / SPAN) * SPAN, dz = Math.round((HUB.z - p.z) / SPAN) * SPAN;
    if (!dx && !dz) return null;
    put.value.x += dx;
    put.value.y += dz;
    return { dx, dz };
  }
}
