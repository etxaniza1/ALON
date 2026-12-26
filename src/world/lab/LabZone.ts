import { Color, Group, Mesh, Vector3, type BufferGeometry, type Scene } from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import { comfort } from '../../config/comfort.ts';
import { HEART_LINES, NIGHT_LINES, RECORD_LINES, type StringId } from '../../config/strings.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { damp } from '../../core/math.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { seat, type Station } from '../../interactions/Station.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { LabLighting, createCorridorMaterial } from '../../rendering/corridorMaterial.ts';
import { createPaneMaterial } from '../../rendering/paneMaterial.ts';
import { LEGS } from '../corridor/layout.ts';
import { Door } from '../hills/Door.ts';
import type { Television } from '../hills/Television.ts';
import type { Loose, Thrower } from '../Thrown.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { AREAS, CELL, CELLS, DEEP_LAMPS, DEEP_TUBES, DOWN, LAB_Y, LAMPS, PIT, RING, TUBES, WAYS, areaAt, floorHeight, inSight, type AreaId, type Way } from './layout.ts';
import { Trial } from './Trial.ts';

export interface LabServices { scene: Scene; assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; toss(what: Loose, from: Vector3, to: Vector3, speed: number, by: Thrower): void }

const FLOOR = LAB_Y + DOWN, HEART = { x: CELLS.hearts.x - 0.1, z: -1.35 } as const;
/** The rooms behind the hall, by what stands in them, and the ways one sees them by. */
const WINGS = { ward: ['ward', 'gallery'], archive: ['back', 'archive'], pit: ['gallery', 'archive', 'ring'], ring: ['ring'] } as const;
type Wing = keyof typeof WINGS;
const wingOf = (id: AreaId | null): Wing | null => (id === 'gallery' || id === 'flight' ? 'pit' : id !== null && id in WINGS ? (id as Wing) : null);
/** From here one is behind the first door, or in front of it. */
const INSIDE = WAYS.watch.x;

/**
 * World 02: what is under the cellar. Four cells with a sign over each. Three have been broken from
 * within, and from the last one somebody has gone through the ceiling: its glass is whole, and its door open.
 * The hall has fallen in half way along. Round it there are four beds, a hole with a sign for each of them on its
 * floor, what was written down, and at the bottom a ring that somebody walked into.
 */
export class LabZone implements Zone {
  readonly id = 'lab' as const;
  readonly passages: readonly Passage[] = [{ id: 'blue', to: 'hills', position: new Vector3(LEGS.bend.from[0], LAB_Y + 1, 2.6) }];
  readonly light = new LabLighting();
  readonly root = new Group();
  readonly screens: readonly Television[] = [];
  ready = false;
  onBuilt: () => Promise<void> = () => Promise.resolve();
  trial: Trial | null = null;
  doors: { watch: Door; hall: Door; left: Door; right: Door } | null = null;
  /** What is up the stairs is there, or cannot be. The way out opens onto nothing else. */
  further = false;
  onward: () => Promise<boolean> = () => Promise.resolve(false);
  /** One of the things thrown has hit the player. */
  onHit: () => void = () => {};
  private readonly s: LabServices;
  private readonly deep = new Group();
  private readonly near = new Group();
  private readonly wings: Readonly<Record<Wing, Group>> = { ward: new Group(), archive: new Group(), pit: new Group(), ring: new Group() };
  private readonly looked = new Vector3(Infinity, 0, 0);
  private readonly stations = new Map<string, Station>();
  private readonly voices: { voice: Voice; volume: number; tubes: boolean }[] = [];
  private readonly bright = { tubes: this.light.tubes.clone(), outside: this.light.outside.clone(), beyond: this.light.beyond.clone() };
  /** How much of the light of the hall there is, and of the last cell. */
  private power = 1;
  private white = 1;
  private beat = 0;
  /** What there is to hear by the ring has been heard, this time down here. */
  private rung = false;
  private lamp: Mesh | null = null;
  private job: Promise<boolean> | null = null;

  constructor(s: LabServices) { this.s = s; }

  /** Fetch and build. Asking twice is asking once; false means it could not be done, for now. */
  prepare(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    return (this.job ??= this.come().finally(() => { this.job = null; }));
  }
  private async come(): Promise<boolean> {
    try { await this.s.assets.fetch('lab'); } catch (e) {
      // Without a connection the blue door simply does not open.
      console.info('What is behind the blue door could not be loaded:', e);
      return false;
    }
    if (!this.root.children.length) this.build();
    await this.onBuilt();
    return (this.ready = true);
  }

  private build(): void {
    const { assets, physics, audio, events, interactions } = this.s, at = new Vector3(0, LAB_Y, 0), passage = createCorridorMaterial(this.light, at), material = createCorridorMaterial(this.light, at, 'lab'), glass = createPaneMaterial();
    this.root.position.copy(at);
    const solid = (m: Mesh): Collider => { const g = m.geometry as BufferGeometry; return physics.addMesh(Float32Array.from(g.attributes.position!.array), Uint32Array.from(g.index!.array), at); };
    for (const model of ['gate', 'lab'] as const) for (const name of assets.names(model)) {
      // The stairs belong to both worlds, and neither builds them alone.
      if (name.endsWith('climb')) continue;
      const source = assets.mesh(model, name);
      if (name.startsWith('collider_')) { if (name !== 'collider_gun') solid(source); continue; }
      const m = source.clone(), clear = /^(broken|after_glass|window_glass)$/.test(name);
      m.material = model === 'gate' ? passage : clear ? glass : material;
      if (clear) m.renderOrder = 2;
      // What is behind the first door is not drawn from the stairs while it is shut, nor the room of the window from the far end.
      const wing = /^(?:set|shell)_(ward|archive|pit|ring)$/.exec(name)?.[1] as Wing | undefined;
      (wing ? this.wings[wing] : model === 'gate' || /stairs|leaf_watch/.test(name) ? this.root : /watch$|sheet/.test(name) ? this.near : this.deep).add(m);
    }
    this.root.add(this.near, this.deep, ...Object.values(this.wings));
    // The blue door is only drawn from this side: whoever goes back meets it in the other copy.
    physics.addBox(0, LAB_Y + 1, 0, 0.05, 1.1, 0.5);
    this.root.updateMatrixWorld(true);
    const part = (name: string): Mesh => this.root.getObjectByName(name) as Mesh;

    const leaf = (name: string, id: string, z: 1 | -1, swing: number, width: number, height: number, half: number): Door => { const d = new Door(part(name), physics, audio, events, { id, along: { x: 0, z }, swing, width, height, bus: 'indoor', leaf: half, size: 0.45 }); interactions.add(d); return d; };
    this.doors = {
      watch: leaf('leaf_watch', 'lab:watch', 1, -1.5, WAYS.watch.half * 2 - 0.024, 2.08, 0.016), hall: leaf('leaf_hall', 'lab:hall', 1, -1.5, WAYS.hall.half * 2 - 0.024, 2.18, 0.016),
      left: leaf('out_a', 'lab:out', -1, 1.5, WAYS.out.half - 0.004, WAYS.out.h, 0.03), right: leaf('out_b', 'lab:out', 1, -1.5, WAYS.out.half - 0.004, WAYS.out.h, 0.03),
    };
    this.lamp = part('lamp_spades');
    this.trial = new Trial({
      pane: part('pane'), port: part('port'), slide: part('slide'), slideGlass: part('slide_glass'), gun: part('gun'), stand: part('gun_stand'), after: [part('after'), part('after_glass')], addGun: () => solid(assets.mesh('lab', 'collider_gun')),
    }, this.s);
    this.trial.onHit = () => this.onHit();
    this.trial.onOver = () => this.release();

    const bed = seat(events, 'lab_bed', new Vector3(CELLS.spades.x - 1.0, FLOOR + 0.49, CELL.z0 + 0.62), Math.PI, FLOOR, 0.5), stool = seat(events, 'lab_stool', new Vector3(-16.85, FLOOR + 0.55, 2.75), Math.PI / 2, FLOOR, 0.35);
    for (const st of [bed, stool]) { this.stations.set(st.id, st); interactions.add(st); }
    for (const [x, y, z, lines] of [[-14.35, 0.78, AREAS.watch.z0 + 0.55, RECORD_LINES], [-22.55, 1.45, AREAS.ward.z0 + 0.03, NIGHT_LINES], [-28.42, 0.78, 9.62, HEART_LINES]] as const) {
      interactions.add({ position: new Vector3(x, FLOOR + y, z), size: 0.16, label: (): StringId => 'read', use: () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 }); events.emit('letter:read', { lines: [...lines], id: 'note' }); } });
    }
    this.reset();
  }

  /** The way out can only be tried. */
  private bar(): void {
    if (!this.doors) return;
    const lock = {
      label: (): StringId => 'attempt',
      use: (): boolean => { this.s.audio.play('locked', { bus: 'indoor', group: 'effects', position: { x: WAYS.out.x, y: FLOOR + 1.2, z: WAYS.out.z }, volume: 1, near: 2.4, echo: 0.7, rate: 0.6 }); this.s.events.emit('door:tried', { id: 'lab:out' }); if (this.trial?.state === 'over') this.release(); return false; },
    };
    for (const d of [this.doors.left, this.doors.right]) { d.set(0); d.lock = lock; }
    if (this.lamp) this.lamp.visible = false;
  }
  /** Four of four. */
  private release(): void {
    if (!this.doors) return;
    if (this.lamp) this.lamp.visible = true;
    void this.onward().then((there) => { if (there && this.trial?.state === 'over' && this.doors?.right.lock) this.unbar(); });
  }
  private unbar(): void {
    if (!this.doors) return;
    this.s.audio.play('unlock', { bus: 'indoor', group: 'effects', position: { x: WAYS.out.x, y: FLOOR + 1, z: WAYS.out.z }, volume: 1, near: 9, echo: 0.8, rate: 0.6, delay: 1.4 });
    for (const d of [this.doors.left, this.doors.right]) d.lock = null;
    this.doors.right.move(true, false);
  }

  save(into: Record<string, number>): void {
    if (!this.doors || !this.trial) return;
    const { watch, hall, left, right } = this.doors;
    Object.assign(into, { 'lab:over': this.trial.state === 'over' ? 1 : 0, 'lab:watch': watch.state, 'lab:hall': hall.state, 'lab:left': left.state, 'lab:right': right.state });
  }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    if (!this.doors || !this.trial) return;
    this.doors.watch.set(from['lab:watch'] ?? 0);
    this.doors.hall.set(from['lab:hall'] ?? 0);
    if (from['lab:over'] !== 1) return;
    this.trial.finish();
    if (this.lamp) this.lamp.visible = true;
    if (!this.further) { this.release(); return; }
    for (const d of [this.doors.left, this.doors.right]) d.lock = null;
    this.doors.left.set(from['lab:left'] ?? 0);
    this.doors.right.set(from['lab:right'] ?? 1);
  }
  reset(): void {
    this.trial?.reset();
    this.doors?.watch.set(0);
    this.doors?.hall.set(0);
    this.bar();
    this.power = this.white = 1;
  }

  enter(): void {
    this.s.scene.add(this.root);
    const add = (id: 'hum' | 'room', x: number, y: number, z: number, volume: number, rate: number, near: number, tubes = false): void => { this.voices.push({ voice: this.s.audio.play(id, { bus: 'indoor', group: 'ambience', loop: true, position: { x, y: FLOOR + y, z }, volume, near, rate }), volume, tubes }); };
    TUBES.forEach((t, i) => { if (i) add('hum', t.x, t.y, t.z, 0.15, 1.6 + 0.05 * i, 1.8, true); });
    add('hum', CELLS.spades.x, CELL.h, -1, 0.1, 2.02, 1.4);
    // Something still turns, somewhere behind the pipes.
    add('room', -27, 3.7, 6.5, 0.5, 0.7, 4);
    DEEP_TUBES.forEach((t, i) => add('hum', t.x, 2.2, t.z, 0.18, 1.5 + 0.07 * i, 2.4, true));
    // And something larger, further down.
    add('room', RING.x, PIT - DOWN + 1, RING.z, 0.7, 0.42, 6);
    this.rung = false;
  }
  exit(): void {
    this.root.removeFromParent();
    for (const { voice } of this.voices) voice.stop(0.3);
    this.voices.length = 0;
  }

  // -------------------------------------------------------------- every frame

  /** The lamp of the third cell goes like something that is alive. */
  private pulse(dt: number, player: Vector3): void {
    const before = this.beat;
    this.beat = (this.beat + dt / 1.35) % 1;
    const knock = (at: number, k: number): number => { const d = this.beat - at; return d < 0 ? 0 : k * Math.exp(-d * 9) * Math.min(1, d * 30); }, soft = comfort.noFlashes ? 0.25 : 1;
    this.light.beyond.copy(this.bright.beyond).multiplyScalar(0.42 + soft * (knock(0, 0.75) + knock(0.24, 0.5)));
    // There are two of them, and they keep time.
    const deep = player.z > 15, at_ = deep ? RING : HEART, far = Math.hypot(player.x - at_.x, player.z - at_.z), high = deep ? PIT - DOWN + 3.9 : 2.8;
    for (const [at, v] of [[0.01, 0.5], [0.25, 0.34]] as const) if (before < at && this.beat >= at && far < (deep ? 12 : 9)) this.s.audio.play('far_thud', { bus: 'indoor', group: 'effects', position: { x: at_.x, y: FLOOR + high, z: at_.z }, volume: v, near: 1.2, rate: 1.7, echo: 0.2 });
  }

  /** `eye` is where the machine aims. */
  attend(dt: number, player: Vector3, eye: Vector3): void {
    const { trial, light, bright } = this;
    if (!trial) return;
    trial.update(dt, player, eye);
    this.pulse(dt, player);
    // From where there is only a wall: a bell, a long way off, that has nothing to do with this place.
    if (!this.rung && areaAt(player.x, player.z) === 'ring' && Math.hypot(player.x - RING.x, player.z - RING.z) < 2.6) { this.rung = true; this.s.audio.play('jingle', { bus: 'indoor', group: 'effects', position: { x: RING.x, y: LAB_Y + PIT + 1.4, z: RING.z + 6 }, volume: 0.3, near: 3, echo: 1, rate: 0.94 }); }
    // While it is shut there is only its own light, and when it breaks, for a moment, less.
    const dark = trial.state === 'over' && trial.since < 2.6, calm = comfort.noFlashes ? 1.6 : 7;
    this.power = damp(this.power, dark ? 0.1 : trial.state === 'shut' ? 0.2 : 1, calm, dt);
    this.white = damp(this.white, dark ? 0.12 : trial.state === 'over' ? 0.5 : trial.state === 'shut' ? 1.15 : 1, calm, dt);
    light.tubes.copy(bright.tubes).multiplyScalar(this.power);
    light.outside.copy(bright.outside).multiplyScalar(this.white);
    for (const v of this.voices) if (v.tubes) v.voice.setVolume(v.volume * this.power, 0.1);
  }

  update(dt: number, player: Vector3): void { if (this.doors) for (const d of Object.values(this.doors)) d.update(dt, player); }

  updateView(eye: Vector3): void {
    if (!this.doors) return;
    this.near.visible = eye.x < INSIDE + 0.3 && eye.x > AREAS.hall.x0 - 1 || this.doors.watch.amount > 0;
    this.deep.visible = eye.x < INSIDE + 0.3 || this.doors.watch.amount > 0;
    // Nor is any room behind the hall that cannot be seen into, nor the hall from down in the hole.
    if (Math.hypot(eye.x - this.looked.x, eye.z - this.looked.z) > 0.05) {
      this.looked.copy(eye);
      const at = areaAt(eye.x, eye.z, 0.15), mine = wingOf(at);
      for (const id of Object.keys(WINGS) as Wing[]) this.wings[id].visible = mine === id || (at !== null && at !== 'stairs' && WINGS[id].some((way) => {
        const w: Way = WAYS[way], n = 6;
        for (let i = 0; i <= n; i++) if (inSight(eye.x, eye.z, w.x + (w.half - 0.03) * ((2 * i) / n - 1), w.z)) return true;
        return Math.hypot(eye.x - w.x, eye.z - w.z) < 1;
      }));
    }
    if (eye.z > 14.2) this.near.visible = this.deep.visible = false;
  }

  lightAt(p: Vector3, out: Color): Color {
    const { light } = this, y = p.y - LAB_Y, id = areaAt(p.x, p.z, 0.3), near = (x: number, z: number, r: number): number => Math.max(0, 1 - Math.hypot(p.x - x, p.z - z) / r);
    out.setRGB(0.02, 0.021, 0.024);
    const add = (c: Color, k: number): void => { out.r += c.r * k; out.g += c.g * k; out.b += c.b * k; };
    if (!id || id === 'stairs') { add(light.lamps, id ? 0.2 + 0.35 * Math.max(near(LAMPS[0]!.x, LAMPS[0]!.z, 3), near(LAMPS[1]!.x, LAMPS[1]!.z, 3)) : 0.42); return out; }
    if (id === 'watch') add(light.lamps, 0.22 + 0.4 * Math.max(near(LAMPS[2]!.x, LAMPS[2]!.z, 2.6), near(LAMPS[3]!.x, LAMPS[3]!.z, 2.6)));
    else if (id === 'out') add(light.lamps, 0.5 * near(-37.2, 4.8, 4));
    else if (id === 'ward' || id === 'archive' || id === 'ring') {
      add(light.lamps, 0.16 + 0.4 * Math.max(...DEEP_LAMPS.map((l) => near(l.x, l.z, 4.2))));
      if (id === 'ring') add(light.beyond, 0.5 * near(RING.x, RING.z - 1.2, 6));
    } else if (id === 'gallery' || id === 'pit' || id === 'flight') { add(light.tubes, 0.2 + 0.3 * Math.max(...DEEP_TUBES.map((t) => near(t.x, t.z, 7)))); add(light.lamps, 0.3 * Math.max(...DEEP_LAMPS.slice(2, 4).map((l) => near(l.x, l.z, 3)))); }
    else if (id === 'spades') add(light.outside, y > DOWN + 1 ? 0.75 : 0.65);
    else { const deep = id === 'hall' ? 1 : 0.35; add(light.tubes, deep * (0.12 + 0.42 * Math.max(...TUBES.slice(1).map((t) => near(t.x, t.z, 4.5))))); add(light.outside, 0.35 * near(CELLS.spades.x, 1, 4)); if (id === 'hearts' || id === 'hall') add(light.beyond, (id === 'hearts' ? 0.6 : 0.25) * near(HEART.x, HEART.z, 4.5)); }
    return out;
  }
  surfaceAt(p: Vector3): Surface { const id = areaAt(p.x, p.z, 0.2); return id === null ? 'wood' : id === 'stairs' || id === 'out' || id === 'gallery' || id === 'pit' || id === 'flight' || id === 'ring' ? 'stone' : 'tile'; }
  enclosure(): number { return 1; }
  opening(): number { return 0; }
  size(p: Vector3): number { const id = areaAt(p.x, p.z, 0.3); return id === 'gallery' || id === 'pit' || id === 'flight' ? 1 : id === 'hall' ? 0.85 : id === 'ring' ? 0.7 : id === 'stairs' || id === 'out' ? 0.4 : id === null ? 0.1 : 0.3; }
  placeAt(p: Vector3): string | null { const id = areaAt(p.x, p.z, 0.1); return id ? `lab:${id}` : 'lab:passage'; }
  floorAt(x: number, z: number): number { return LAB_Y + floorHeight(x, z); }
  clear(a: Vector3, b: Vector3): boolean { return inSight(a.x, a.z, b.x, b.z); }
  station(id: string): Station | null { return this.stations.get(id) ?? null; }
  picture(): HTMLCanvasElement | null { return null; }
  wrap(): null { return null; }
}
