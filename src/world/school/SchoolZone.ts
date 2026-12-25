import type { Collider } from '@dimforge/rapier3d-compat';
import { Color, Group, Mesh, Vector3, type BufferGeometry, type Scene } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import type { StringId } from '../../config/strings.ts';
import type { Traces } from '../../contamination/Contamination.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { clamp01 } from '../../core/math.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { seat, type Station } from '../../interactions/Station.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { SchoolLighting, createCorridorMaterial } from '../../rendering/corridorMaterial.ts';
import { SUN_DIRECTION } from '../../rendering/shared.ts';
import { createPaneMaterial } from '../../rendering/paneMaterial.ts';
import { END } from '../corridor/layout.ts';
import type { HorrorSight } from '../hills/places/sight.ts';
import type { Television } from '../hills/Television.ts';
import type { Returned } from '../returns.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { ALONE, AREAS, COATS, LAMPS, MAIN, PUPILS, SCHOOL_Y, SEATS, SPARE, STAGE, TABLES, TUBES, YOURS, ROOMS, areaAt, hill, inSight, into, placeOf, round, type RoomId } from './layout.ts';

export interface SchoolServices { scene: Scene; assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem }

/** The one chair on the stage. */
export const ON_STAGE = 'stage';
/** Seconds of sitting up there before they begin. */
const PATIENCE = 3.2;
/** How much of a lap there has to be before there can be one coat fewer. */
const LAP = 0.5;

/**
 * World 03: the school. Nobody is in it. Everything has been left as if they had only just gone,
 * and in the yard is a hill that was not there before.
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
  private lapped = 0;
  private last: number | null = null;
  private seated = 0;
  private applause: Voice | null = null;
  private readonly probe = new Vector3();

  constructor(s: SchoolServices) { this.s = s; }

  /** Fetch and build. Asking twice is asking once; false means it could not be done, for now. */
  prepare(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    return (this.job ??= this.come().finally(() => { this.job = null; }));
  }
  private async come(): Promise<boolean> {
    try { await this.s.assets.fetch('school'); } catch (e) {
      console.info('What is behind the last doors could not be loaded:', e);
      return false;
    }
    if (!this.root.children.length) this.build();
    await this.onBuilt();
    return (this.ready = true);
  }

  private build(): void {
    const { assets, events, interactions } = this.s, at = new Vector3(0, SCHOOL_Y, 0), material = createCorridorMaterial(this.light, at, true);
    this.root.position.copy(at);
    for (const name of assets.names('school')) {
      const source = assets.mesh('school', name);
      if (name.startsWith('collider_')) { this.solid(source); continue; }
      const m = source.clone();
      m.material = name === 'glass' ? createPaneMaterial() : material;
      if (name === 'glass') m.renderOrder = 2;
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
    // The way everybody else came in. It is chained, from this side.
    interactions.add({
      position: new Vector3(AREAS.foyer.x0 + 0.05, SCHOOL_Y + 1.1, MAIN.z), size: 0.5, label: (): StringId => 'attempt',
      use: () => { this.s.audio.play('locked', { bus: 'indoor', group: 'effects', position: { x: AREAS.foyer.x0, y: SCHOOL_Y + 1.1, z: MAIN.z }, volume: 1, near: 2, echo: 0.7, rate: 0.7 }); events.emit('door:tried', { id: 'main' }); },
    });
    this.reset();
  }
  private solid(m: Mesh): Collider { const g = m.geometry as BufferGeometry; return this.s.physics.addMesh(Float32Array.from(g.attributes.position!.array), Uint32Array.from(g.index!.array), { x: 0, y: SCHOOL_Y, z: 0 }); }

  enter(): void {
    this.s.scene.add(this.root);
    const add = (id: 'hum' | 'birds' | 'wind', x: number, y: number, z: number, volume: number, rate: number, near: number): void => { this.voices.push(this.s.audio.play(id, { bus: 'indoor', group: 'ambience', loop: true, position: { x, y: SCHOOL_Y + y, z }, volume, near, rate })); };
    for (const i of [1, 4, 8, 13]) { const t = TUBES[i]!; add('hum', t.x, t.y, t.z, 0.13, 1.6 + 0.04 * i, 1.6); }
    // The wind of the hills, in a yard.
    add('wind', -45, 3.5, 55.8, 0.42, 0.85, 5);
  }
  exit(): void {
    this.root.removeFromParent();
    this.hush();
    for (const v of this.voices) v.stop(0.4);
    this.voices.length = 0;
  }

  // -------------------------------------------------------------- things that change

  private hush(): void { this.applause?.stop(0.03); this.applause = null; this.seated = 0; }

  /** Can nothing of what is there be seen from here? */
  private unseen(sight: HorrorSight, x: number, y: number, z: number): boolean { return !sight.facing(this.probe.set(x, SCHOOL_Y + y, z)) || !inSight(sight.eye.x, sight.eye.z, x, z); }

  attend(dt: number, player: Vector3, station: string | null, sight: HorrorSight): void {
    // Round and round the gallery, there are always fewer.
    const now = round(player.x, player.z);
    if (now !== null) {
      if (this.last !== null) { let d = now - this.last; d -= Math.round(d); this.lapped += Math.abs(d); }
      this.last = now;
    }
    if (this.lapped > LAP && this.gone < COATS.length - 1) {
      const next = COATS.findIndex((c, i) => this.coats[i]!.visible && this.unseen(sight, c.x + Math.sin(c.yaw) * 0.2, 1.2, c.z + Math.cos(c.yaw) * 0.2) && Math.hypot(c.x - player.x, c.z - player.z) > 3);
      if (next >= 0) { this.coats[next]!.visible = false; this.gone++; this.lapped = 0; }
    }
    // Whoever has been in the hall and comes back finds that they are not looking at the stage any more.
    const place = areaAt(player.x, player.z);
    if (this.clapped && !this.turned && place && placeOf(place) === 'gallery' && SEATS.every((c) => this.unseen(sight, c.x, 0.7, c.z))) this.turn(true);
    if (station !== ON_STAGE) { if (this.seated) this.hush(); return; }
    if (this.turned) return;
    this.seated += dt;
    if (this.seated > PATIENCE && !this.applause) {
      this.clapped = true;
      this.applause = this.s.audio.play('applause', { bus: 'indoor', group: 'effects', loop: true, position: { x: -28.4, y: SCHOOL_Y + 1, z: 55.8 }, volume: 0.85, near: 6, echo: 0.8 });
    }
  }
  private turn(away: boolean): void { this.turned = away; if (this.seats) { this.seats.facing.visible = !away; this.seats.away.visible = away; } }

  /** The meadow does not stop at the door, for those who have been in it. */
  spread(t: Readonly<Traces>, sight: HorrorSight | null): void {
    if (this.crept && this.crept.visible !== t.flowers > 1 && (!sight || areaAt(sight.eye.x, sight.eye.z) !== 'north' && !inSight(sight.eye.x, sight.eye.z, -45, 64))) this.crept.visible = t.flowers > 1;
  }

  save(into: Record<string, number>): void { Object.assign(into, { 'school:gone': this.coats.reduce((n, c, i) => n + (c.visible ? 0 : 2 ** i), 0), 'school:turned': this.turned ? 1 : 0, 'school:clapped': this.clapped ? 1 : 0 }); }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    const gone = from['school:gone'] ?? 0;
    this.coats.forEach((c, i) => { c.visible = !(gone & (2 ** i)); if (!c.visible) this.gone++; });
    this.clapped = from['school:clapped'] === 1;
    this.turn(from['school:turned'] === 1);
  }
  reset(): void {
    this.hush();
    this.gone = this.lapped = 0;
    this.last = null;
    this.clapped = false;
    for (const c of this.coats) c.visible = true;
    this.turn(false);
    if (this.crept) this.crept.visible = false;
  }

  // -------------------------------------------------------------- what others ask

  update(): void { /* Nothing here moves by itself. */ }
  /** What is in the rooms is only drawn while there is a way to look into them. */
  updateView(eye: Vector3): void { for (const id of ROOMS) this.rooms[id].visible = into(id, eye.x, eye.z); }
  lightAt(p: Vector3, out: Color): Color {
    const id = areaAt(p.x, p.z, 0.3), near = (x: number, z: number, r: number): number => Math.max(0, 1 - Math.hypot(p.x - x, p.z - z) / r);
    if (id === 'yard') return out.setRGB(1.35, 1.32, 1.22);
    if (id === 'hall') { const k = 0.32 + 0.9 * near(ALONE.x, ALONE.z, 2.2); return out.setRGB(k * 1.08, k, k * 0.9); }
    if (id === 'canteen') { const k = 0.34 + 0.45 * Math.max(...TABLES.map((t) => near(t.x, t.z, 2))); return out.setRGB(k * 1.12, k, k * 0.84); }
    if (id === 'class') { const k = 0.38 + 0.5 * clamp01((-60 - p.x) / 5); return out.setRGB(k, k * 1.04, k * 1.05); }
    const k = id === 'foyer' ? 0.55 : 0.66;
    return out.setRGB(k, k * 1.02, k);
  }
  surfaceAt(p: Vector3): Surface {
    const id = areaAt(p.x, p.z, 0.2);
    return id === 'yard' ? 'grass' : id === 'hall' ? 'wood' : 'tile';
  }
  enclosure(p: Vector3): number {
    const { yard } = AREAS, d = Math.max(yard.x0 - p.x, p.x - yard.x1, yard.z0 - p.z, p.z - yard.z1);
    // A yard is not quite the open.
    return 0.2 + 0.8 * clamp01((d + 0.5) / 1);
  }
  opening(p: Vector3): number { const id = areaAt(p.x, p.z, 0.3); return id === 'yard' ? 1 : id && placeOf(id) === 'gallery' ? 0.25 : 0; }
  size(p: Vector3): number { const id = areaAt(p.x, p.z, 0.3); return id === 'hall' ? 0.95 : id === 'canteen' ? 0.6 : id === 'class' ? 0.4 : 0.6; }
  placeAt(p: Vector3): string | null { const id = areaAt(p.x, p.z, 0.05); return id && `school:${placeOf(id)}`; }
  floorAt(x: number, z: number): number { return SCHOOL_Y + (areaAt(x, z) === 'yard' ? hill(x, z) : 0); }
  clear(a: Vector3, b: Vector3): boolean { return inSight(a.x, a.z, b.x, b.z); }
  private readonly loose: Returned[] = [
    ...[...LAMPS, ...TUBES].map(({ x, y, z }): Returned => ({ what: 'lamp', at: new Vector3(x, SCHOOL_Y + y - 0.12, z) })),
    ...SEATS.map(({ x, z }): Returned => ({ what: 'school_chair', at: new Vector3(x, SCHOOL_Y + 0.65, z) })), { what: 'school_chair', at: new Vector3(ALONE.x, SCHOOL_Y + STAGE.y + 0.65, ALONE.z) },
    ...PUPILS.map(({ x, z }): Returned => ({ what: 'school_chair', at: new Vector3(x, SCHOOL_Y + 0.65, z + 0.5) })),
  ];
  private readonly far: Returned = { what: 'sun', at: new Vector3() };
  returns(eye: Vector3): readonly Returned[] {
    if (areaAt(eye.x, eye.z) !== 'yard') return this.loose;
    this.far.at.copy(SUN_DIRECTION).multiplyScalar(500).add(eye);
    return [this.far, ...this.loose];
  }
  station(id: string): Station | null { return this.stations.get(id) ?? null; }
  picture(): HTMLCanvasElement | null { return null; }
  wrap(): null { return null; }
}
