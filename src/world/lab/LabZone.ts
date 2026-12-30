import { Color, Group, Mesh, Vector3, type BufferGeometry, type Scene } from 'three';
import type { Collider } from '@dimforge/rapier3d-compat';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import { comfort } from '../../config/comfort.ts';
import { HEART_LINES, NIGHT_LINES, RECORD_LINES, type StringId } from '../../config/strings.ts';
import type { LineId } from '../../config/voice.ts';
import type { EventBus } from '../../core/EventBus.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { seat, type Station } from '../../interactions/Station.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { LabLighting, createCorridorMaterial } from '../../rendering/corridorMaterial.ts';
import { createPaneMaterial } from '../../rendering/paneMaterial.ts';
import { fetchSkins } from '../../rendering/skins.ts';
import { LEGS } from '../corridor/layout.ts';
import { Door } from '../hills/Door.ts';
import type { Television } from '../hills/Television.ts';
import type { Loose, Thrower } from '../Thrown.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { AREAS, CLASS_TUBES, CORE, DEEP_LAMPS, DEEP_TUBES, DOWN, FAR_LAMPS, FAR_TUBES, FIELD_TUBES, GLASS, HATCH, HEART, HOLLOW, HOME_LAMPS, HOME_TUBES, LAB_Y, LAMPS, OWN_LAMPS, OWN_TUBES, PANES, PIT, PORTAL, RIFT_LAMPS, SEAT, SHAM_SUN, SKY_LIGHTS, SUITS, TUBES, WAYS, areaAt, between, floorHeight, floorOf, inSight, type AreaId, type Suit, type Way } from './layout.ts';
import { Home, roomOf } from './Home.ts';
import { DEEP_WAYS, Search, type Visitor } from './Search.ts';
import { Trial } from './Trial.ts';
import { Field } from './Field.ts';
import { Rift } from './Rift.ts';
import { Study } from './Study.ts';

export interface LabServices { scene: Scene; assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; toss(what: Loose, from: Vector3, to: Vector3, speed: number, by: Thrower): void }

const FLOOR = LAB_Y + DOWN, OPENINGS = { ...WAYS, ...PANES, hatch: HATCH, glass: GLASS } as const;
/** The rooms behind the hall, by what stands in them, and the ways one sees them by. */
const WINGS = {
  ward: ['ward', 'gallery', 'home'], archive: ['back', 'archive'], pit: ['gallery', 'archive', 'ring', 'nave', 'class'], class: ['class'], ring: ['ring', 'stacks', 'core'], core: ['core'], field: ['field'],
  nave: ['nave', 'plant', 'tank', 'lock'], lock: ['lock', 'test'], plant: ['plant'], tank: ['tank'], lift: ['lift'], stacks: ['stacks', 'map'], map: ['map', 'hush'], hush: ['hush'], test: ['test', 'fifth'], fifth: ['fifth', 'cloak'],
  cloak: ['cloak', 'trial'], trial: ['trial', 'glass', 'booth', 'drop', 'work', 'long', 'nest'], booth: ['glass', 'booth'], drop: ['drop'], work: ['work'], long: ['long', 'still'], still: ['still'], nest: ['nest'],
  mess: ['home', 'pass', 'hatch', 'mess'], kitchen: ['pass', 'hatch', 'galley'], lane: ['mess', 'galley', 'laundry', 'larder', 'play'], laundry: ['laundry'], larder: ['larder'], play: ['play', ...SUITS, 'bath'], diamonds: ['diamonds', 'pane_diamonds'], clubs: ['clubs', 'pane_clubs'], hearts: ['hearts', 'pane_hearts'], spades: ['spades', 'pane_spades'],
  bath: ['bath', 'behind'], behind: ['behind', 'garden'], garden: ['garden', 'pane_diamonds', 'pane_clubs', 'pane_hearts', 'pane_spades'],
} as const satisfies Partial<Record<AreaId, readonly (keyof typeof OPENINGS)[]>>;
type Wing = keyof typeof WINGS;
const wingOf = (id: AreaId | null): Wing | null => (id === 'gallery' || id === 'flight' ? 'pit' : id !== null && id in WINGS ? (id as Wing) : null);
/** Those that belong to the second of the two models, with light of their own. */
const LOW: readonly Wing[] = ['nave', 'plant', 'tank', 'lift', 'stacks', 'map', 'hush', 'test', 'fifth'];
/** And to the third, which has its own as well. */
const OWN: readonly Wing[] = ['cloak', 'trial', 'booth', 'drop', 'work', 'long', 'still', 'nest'];
/** What it was all built round, the gates beside it, where they fought, and where they were taught: the fifth. */
const BROKEN: readonly Wing[] = ['core', 'lock', 'field', 'class'];
const RIVEN = (name: string, p: Vector3): Wing | 'leaves' | undefined => {
  // Doors are there from both sides of them, whatever else is.
  if (name.startsWith('leaf_')) return name.startsWith('leaf_class') ? 'leaves' : undefined;
  const known: Partial<Record<string, Wing>> = { glow: 'core', float: 'core', prints: 'core', pod: 'core', gate: 'lock', count: 'lock', cannon: 'field', target: 'field', score: 'field', slide: 'class', study: 'class' }, [kind = '', which = ''] = name.split('_'), id = kind === 'sheet' ? which : known[kind] ?? areaAt(p.x, p.z, 0.05);
  return id !== null && id in WINGS ? (id as Wing) : undefined;
};
const TRIED = (name: string, p: Vector3): Wing | 'leaves' | undefined => {
  if (name.startsWith('leaf_')) return 'leaves';
  const known: Partial<Record<string, Wing>> = { front: 'trial', count: 'trial', gown: 'cloak', viewer: 'work', exam: 'work', watcher: 'booth', booth: 'trial', long: 'long', lone: 'still' }, [kind = '', which = ''] = name.split('_'), id = kind === 'sheet' ? which : name === 'ball_back' ? 'nest' : kind === 'ball' ? 'drop' : kind === 'drop' ? 'drop' : known[kind] ?? areaAt(p.x, p.z, 0.05);
  return id !== null && id in WINGS ? (id as Wing) : undefined;
};
/** Which of the rooms down there each thing that moves is in. */
const PLACED = (name: string, p: Vector3): Wing | 'leaves' | undefined => {
  if (name.startsWith('leaf_')) return 'leaves';
  const known: Partial<Record<string, Wing>> = { far: 'nave', lift: 'nave', rotor: 'plant', lever: 'plant', fuel: 'plant', wheel: 'tank', sluice: 'tank', stray: 'stacks', meter: 'hush', chair: 'hush', card: 'test', fifth: 'test' }, sheet: Partial<Record<string, Wing>> = { engine: 'plant', search: 'stacks', test: 'test', fifth: 'fifth' }, [kind = '', which = ''] = name.split('_');
  if (kind === 'sheet') return sheet[which];
  const id = known[kind] ?? areaAt(p.x, p.z, 0.05);
  return id !== null && id in WINGS ? (id as Wing) : undefined;
};
/** And up here. What can be carried goes with whoever carries it. */
const LIVED = (name: string, p: Vector3): Wing | 'inner' => {
  const [kind = '', which = ''] = name.split('_');
  if (kind === 'leaf' || kind === 'own') return 'inner';
  const id = kind === 'kept' ? which : kind === 'home' ? 'lane' : areaAt(p.x, p.z, 0.05);
  return id !== null && id in WINGS ? (id as Wing) : 'inner';
};
const RING_AT = new Vector3(PORTAL.x, CORE + PORTAL.y, PORTAL.z);
/** From here one is behind the first door, or in front of it. */
const INSIDE = WAYS.watch.x;

/**
 * World 02: what is under the cellar. A corridor that has fallen in half way along. Round it there are the scales four of
 * them stood on, where they lived (`Home`), a hole with a sign for each of them on its floor, what was written down, and at the bottom
 * a ring, and four empty places round it. And from there on, what all of it was for (`Search`). It is left once both have been seen to.
 */
export class LabZone implements Zone {
  readonly id = 'lab' as const;
  readonly passages: readonly Passage[] = [{ id: 'blue', to: 'hills', position: new Vector3(LEGS.bend.from[0], LAB_Y + 1, 2.6) }];
  readonly light = new LabLighting();
  readonly root = new Group();
  readonly screens: readonly Television[] = [];
  ready = false;
  onBuilt: () => Promise<void> = () => Promise.resolve();
  doors: { watch: Door; hall: Door; left: Door; right: Door } | null = null;
  /** What is up the stairs is there, or cannot be. The way out opens onto nothing else. */
  further = false;
  onward: () => Promise<boolean> = () => Promise.resolve(false);
  /** The way out has been opened. Once open, it stays so. */
  open = false;
  onOpen: () => void = () => {};
  search: Search | null = null;
  home: Home | null = null;
  trial: Trial | null = null;
  rift: Rift | null = null;
  field: Field | null = null;
  study: Study | null = null;
  say: (line: LineId) => void = () => {};
  /** Of what is further down: its tubes wait for the engine. */
  readonly low = new LabLighting();
  /** And of where they lived: outside is what was put up there for a sun. */
  readonly lived = new LabLighting();
  /** And of what is behind the last cell: outside is what was hung up there for a day, beyond what there is behind the glass. */
  readonly tried = new LabLighting();
  /** And of the fifth: outside is what comes out of the ring, or what is on for a round upstairs. */
  readonly riven = new LabLighting();
  private readonly s: LabServices;
  private readonly deep = new Group();
  private readonly near = new Group();
  private readonly wings = Object.fromEntries(Object.keys(WINGS).map((id) => [id, new Group()])) as Record<Wing, Group>;
  /** The leaves between them. */
  private readonly leaves = new Group();
  private readonly inner = new Group();
  private readonly looked = new Vector3(Infinity, 0, 0);
  private readonly stations = new Map<string, Station>();
  private readonly voices: { voice: Voice; volume: number; tubes: boolean }[] = [];
  private readonly far: Voice[] = [];
  private readonly bright = { tubes: this.light.tubes.clone(), outside: this.light.outside.clone(), beyond: this.light.beyond.clone() };
  private readonly day: Color;
  private readonly noon: Color;
  private beat = 0;
  /** What there is to hear by the ring, since one came near it. */
  private rung = 0;
  /** By the way out, one for each; and the last of the other four, down there. */
  private lamps!: Record<Suit, Mesh>;
  private last: Mesh | null = null;
  private blink = 0;
  private job: Promise<boolean> | null = null;

  constructor(s: LabServices) { this.s = s; this.lived.outside.setRGB(1.5, 1.2, 0.72); this.tried.outside.setRGB(1.12, 1.03, 0.84); this.tried.beyond.copy(this.tried.lamps); this.noon = this.tried.outside.clone(); this.day = this.lived.outside.clone(); }

  /** Fetch and build. Asking twice is asking once; false means it could not be done, for now. */
  prepare(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    return (this.job ??= this.come().finally(() => { this.job = null; }));
  }
  private async come(): Promise<boolean> {
    try { await Promise.all([this.s.assets.fetch('lab'), this.s.assets.fetch('search'), this.s.assets.fetch('home'), this.s.assets.fetch('trial'), this.s.assets.fetch('rift'), fetchSkins()]); } catch (e) {
      // Without a connection the blue door simply does not open.
      console.info('What is behind the blue door could not be loaded:', e);
      return false;
    }
    if (!this.root.children.length) this.build();
    await this.onBuilt();
    return (this.ready = true);
  }

  private build(): void {
    const { assets, physics, audio, events, interactions } = this.s, at = new Vector3(0, LAB_Y, 0), passage = createCorridorMaterial(this.light, at), material = createCorridorMaterial(this.light, at, 'lab'), below = createCorridorMaterial(this.low, at, 'lab'), lived = createCorridorMaterial(this.lived, at, 'lab'), tried = createCorridorMaterial(this.tried, at, 'lab'), riven = createCorridorMaterial(this.riven, at, 'lab'), glass = createPaneMaterial();
    this.root.position.copy(at);
    const solid = (m: Mesh): Collider => { const g = m.geometry as BufferGeometry; return physics.addMesh(Float32Array.from(g.attributes.position!.array), Uint32Array.from(g.index!.array), at); };
    for (const model of ['gate', 'lab', 'search', 'home', 'trial', 'rift'] as const) for (const name of assets.names(model)) {
      // The stairs belong to both worlds, and neither builds them alone.
      if (name.endsWith('climb')) continue;
      const source = assets.mesh(model, name);
      if (name.startsWith('collider_')) { solid(source); continue; }
      const m = source.clone(), clear = /^(window_glass|fifth_pane|fifth_glass|booth_glass)$/.test(name);
      m.material = model === 'gate' ? passage : clear ? glass : model === 'search' ? below : model === 'home' ? lived : model === 'trial' ? tried : model === 'rift' ? riven : material;
      if (clear) m.renderOrder = 2;
      // What is behind the first door is not drawn from the stairs while it is shut, nor the room of the window from the far end.
      const wing = /^(?:set|shell)_([a-z]+)$/.exec(name)?.[1], mine = wing && wing in WINGS ? (wing as Wing) : model === 'home' ? LIVED(name, m.position) : model === 'search' ? PLACED(name, m.position) : model === 'trial' ? TRIED(name, m.position) : model === 'rift' ? RIVEN(name, m.position) : /^seek_[123]$/.test(name) ? (['hall', 'hall', 'pit'] as const)[Number(name.at(-1)) - 1] : undefined;
      (mine === 'inner' ? this.inner : mine === 'leaves' ? this.leaves : mine && mine !== 'hall' ? this.wings[mine] : model === 'gate' || /stairs|leaf_watch/.test(name) ? this.root : /watch$|sheet/.test(name) ? this.near : this.deep).add(m);
    }
    this.root.add(this.near, this.deep, this.leaves, this.inner, ...Object.values(this.wings));
    // The blue door is only drawn from this side: whoever goes back meets it in the other copy.
    physics.addBox(0, LAB_Y + 1, 0, 0.05, 1.1, 0.5);
    this.root.updateMatrixWorld(true);
    const part = (name: string): Mesh => this.root.getObjectByName(name) as Mesh;

    const leaf = (name: string, id: string, z: 1 | -1, swing: number, width: number, height: number, half: number): Door => { const d = new Door(part(name), physics, audio, events, { id, along: { x: 0, z }, swing, width, height, bus: 'indoor', leaf: half, size: 0.45 }); interactions.add(d); return d; };
    this.doors = {
      watch: leaf('leaf_watch', 'lab:watch', 1, -1.5, WAYS.watch.half * 2 - 0.024, 2.08, 0.016), hall: leaf('leaf_hall', 'lab:hall', 1, -1.5, WAYS.hall.half * 2 - 0.024, 2.18, 0.016),
      left: leaf('out_a', 'lab:out', -1, 1.5, WAYS.out.half - 0.004, WAYS.out.h, 0.03), right: leaf('out_b', 'lab:out', 1, -1.5, WAYS.out.half - 0.004, WAYS.out.h, 0.03),
    };
    this.search = new Search(part, this.s);
    for (const { room, mesh } of this.search.extras) this.wings[room as Wing].add(mesh);
    for (const st of this.search.stations) this.stations.set(st.id, st);
    this.search.say = (line) => this.say(line);
    this.search.onLamp = (suit) => { this.lamps[suit].visible = true; };
    this.trial = new Trial(part, this.s);
    for (const st of this.trial.stations) this.stations.set(st.id, st);
    this.trial.say = (line) => this.say(line);
    this.trial.free = () => this.search?.armed === true;
    this.rift = new Rift(part, this.s);
    for (const { room, mesh } of this.rift.extras) this.wings[room].add(mesh);
    this.stations.set(this.rift.station.id, this.rift.station);
    this.rift.free = () => this.trial?.over === true;
    this.rift.onOver = () => this.count();
    this.field = new Field(part, this.s);
    this.study = new Study(part, this.s);
    for (const st of this.study.stations) this.stations.set(st.id, st);
    this.lamps = Object.fromEntries(SUITS.map((id) => [id, part(`lamp_${id}`)])) as Record<Suit, Mesh>;
    this.last = part('far_spades');
    this.home = new Home(part, this.s);
    for (const { room, mesh } of this.home.extras) this.wings[room].add(mesh);
    for (const st of this.home.stations) this.stations.set(st.id, st);
    this.home.say = (line) => this.say(line);
    this.home.onDone = () => this.count();

    const stool = seat(events, 'lab_stool', new Vector3(-16.85, FLOOR + 0.55, 2.75), Math.PI / 2, FLOOR, 0.35);
    this.stations.set(stool.id, stool); interactions.add(stool);
    for (const [x, y, z, lines] of [[-14.35, 0.78, AREAS.watch.z0 + 0.55, RECORD_LINES], [-22.55, 1.45, AREAS.ward.z0 + 0.03, NIGHT_LINES], [-28.42, 0.78, 9.62, HEART_LINES]] as const) {
      interactions.add({ position: new Vector3(x, FLOOR + y, z), size: 0.16, label: (): StringId => 'read', use: () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 }); events.emit('letter:read', { lines: [...lines], id: 'note' }); } });
    }
    this.reset();
  }

  private lamp(on: boolean): void { if (!this.last) return; this.lamps.spades.visible = this.last.visible = on; }
  /** The other three, as what is down there has them. */
  private told(): void { const { search } = this; if (!search) return; this.lamps.diamonds.visible = search.power; this.lamps.clubs.visible = search.clubs; this.lamps.hearts.visible = search.hearts; }
  /** What was down there, and what was theirs. In whatever order. */
  private count(): void { if (!this.open && this.rift?.over && this.home?.done) { this.open = true; this.onOpen(); this.release(); } }
  /** The way out can only be tried. */
  private bar(): void {
    if (!this.doors) return;
    const lock = {
      label: (): StringId => 'attempt',
      use: (): boolean => { this.s.audio.play('locked', { bus: 'indoor', group: 'effects', position: { x: WAYS.out.x, y: FLOOR + 1.2, z: WAYS.out.z }, volume: 1, near: 2.4, echo: 0.7, rate: 0.6 }); this.s.events.emit('door:tried', { id: 'lab:out' }); if (this.open) this.release(); return false; },
    };
    for (const d of [this.doors.left, this.doors.right]) { d.set(0); d.lock = lock; }
    this.lamp(false);
  }
  /** Four of four. */
  private release(): void {
    if (!this.doors) return;
    this.lamp(true);
    void this.onward().then((there) => { if (there && this.open && this.doors?.right.lock) this.unbar(); });
  }
  private unbar(): void {
    if (!this.doors) return;
    this.s.audio.play('unlock', { bus: 'indoor', group: 'effects', position: { x: WAYS.out.x, y: FLOOR + 1, z: WAYS.out.z }, volume: 1, near: 9, echo: 0.8, rate: 0.6, delay: 1.4 });
    for (const d of [this.doors.left, this.doors.right]) d.lock = null;
    this.doors.right.move(true, false);
  }

  save(into: Record<string, number>): void {
    if (!this.doors) return;
    const { watch, hall, left, right } = this.doors;
    Object.assign(into, { 'lab:over': +this.open, 'lab:watch': watch.state, 'lab:hall': hall.state, 'lab:left': left.state, 'lab:right': right.state });
    this.search?.save(into);
    this.trial?.save(into);
    this.rift?.save(into);
    this.field?.save(into);
    this.study?.save(into);
    this.home?.save(into);
  }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    if (!this.doors) return;
    this.doors.watch.set(from['lab:watch'] ?? 0);
    this.doors.hall.set(from['lab:hall'] ?? 0);
    this.search?.restore(from, from['lab:over'] === 1);
    this.trial?.restore(from, from['lab:over'] === 1);
    this.rift?.restore(from, from['lab:over'] === 1);
    this.field?.restore(from);
    this.study?.restore(from);
    this.home?.restore(from, from['lab:over'] === 1);
    this.told();
    if (from['lab:over'] !== 1) return;
    this.open = true;
    this.lamp(true);
    if (!this.further) { this.release(); return; }
    for (const d of [this.doors.left, this.doors.right]) d.lock = null;
    this.doors.left.set(from['lab:left'] ?? 0);
    this.doors.right.set(from['lab:right'] ?? 1);
  }
  reset(): void {
    this.open = false;
    this.search?.reset();
    this.trial?.reset();
    this.rift?.reset();
    this.field?.reset();
    this.study?.reset();
    this.home?.reset();
    this.told();
    this.doors?.watch.set(0);
    this.doors?.hall.set(0);
    this.bar();
  }

  enter(): void {
    this.s.scene.add(this.root);
    const add = (id: 'hum' | 'room', x: number, y: number, z: number, volume: number, rate: number, near: number, tubes = false): void => { this.voices.push({ voice: this.s.audio.play(id, { bus: 'indoor', group: 'ambience', loop: true, position: { x, y: FLOOR + y, z }, volume, near, rate }), volume, tubes }); };
    TUBES.forEach((t, i) => { if (i) add('hum', t.x, t.y, t.z, 0.15, 1.6 + 0.05 * i, 1.8, true); });
    HOME_TUBES.forEach((t, i) => { if (i % 2 === 0) add('hum', t.x, t.y + floorOf(areaAt(t.x, t.z)!) - DOWN, t.z, 0.1, 1.72 + 0.03 * i, 1.6); });
    // Something still turns, somewhere behind the pipes.
    add('room', -27, 3.7, 6.5, 0.5, 0.7, 4);
    DEEP_TUBES.forEach((t, i) => add('hum', t.x, 2.2, t.z, 0.18, 1.5 + 0.07 * i, 2.4, true));
    // And something larger, further down.
    add('room', PORTAL.x, CORE - DOWN + 3, PORTAL.z, 0.8, 0.42, 7);
    FIELD_TUBES.forEach((t, i) => { if (i % 2 === 0) add('hum', t.x, t.y - DOWN, t.z, 0.16, 1.55 + 0.04 * i, 2.4); });
    CLASS_TUBES.forEach((t, i) => { if (i % 2 === 0) add('hum', t.x, t.y - DOWN, t.z, 0.13, 1.62 + 0.04 * i, 2); });
    // The tubes of the other half only hum once they give any light.
    for (const t of [FAR_TUBES[1]!, FAR_TUBES[4]!, FAR_TUBES[8]!, FAR_TUBES[10]!, FAR_TUBES[13]!]) this.far.push(this.s.audio.play('hum', { bus: 'indoor', group: 'ambience', loop: true, position: { x: t.x, y: LAB_Y + t.y, z: t.z }, volume: 0, near: 2.6, rate: 1.45 }));
    OWN_TUBES.forEach((t, i) => { if (i % 3 === 0) add('hum', t.x, PIT - DOWN + t.y, t.z, 0.16, 1.5 + 0.04 * i, 2.4); });
    this.search?.enter();
    this.rift?.enter();
    this.rung = 0;
  }
  exit(): void {
    this.search?.exit();
    this.rift?.exit();
    this.home?.exit();
    for (const v of this.far) v.stop(0.3);
    this.far.length = 0;
    this.root.removeFromParent();
    for (const { voice } of this.voices) voice.stop(0.3);
    this.voices.length = 0;
  }

  // -------------------------------------------------------------- every frame

  /** The lamp at the bottom goes like something that is alive. */
  private pulse(dt: number, player: Vector3): void {
    const before = this.beat;
    this.beat = (this.beat + (dt * (this.rift?.light.rate ?? 1)) / 1.35) % 1;
    const knock = (at: number, k: number): number => { const d = this.beat - at; return d < 0 ? 0 : k * Math.exp(-d * 9) * Math.min(1, d * 30); }, soft = comfort.noFlashes ? 0.25 : 1;
    const heart = this.rift?.light.heart ?? 1;
    this.light.beyond.copy(this.bright.beyond).multiplyScalar(0.42 + soft * (knock(0, 0.75) + knock(0.24, 0.5)));
    this.riven.beyond.copy(this.light.beyond).multiplyScalar(heart);
    const far = Math.hypot(player.x - HEART.x, player.z - HEART.z);
    if (player.y < FLOOR - 1) for (const [at, v] of [[0.01, 0.5], [0.25, 0.34]] as const) if (before < at && this.beat >= at && far < 16 && heart > 0.3) this.s.audio.play('far_thud', { bus: 'indoor', group: 'effects', position: { x: HEART.x, y: LAB_Y + HEART.y, z: HEART.z }, volume: v, near: 2.4, rate: 1.7, echo: 0.2 });
  }

  attend(dt: number, who: Visitor): void {
    const { search, home, trial, rift, field, study, low, lived, tried, riven, bright } = this, { feet: player } = who;
    if (!search || !home || !trial || !rift || !field || !study) return;
    // Whoever they were looking for has been found, and has been where he slept. There is one more place.
    search.elsewhere = trial.over && !rift.over ? RING_AT : null;
    search.attend(dt, who);
    trial.attend(dt, who);
    rift.attend(dt, who);
    field.attend(dt, who);
    study.attend(dt, who);
    home.attend(dt, who);
    this.pulse(dt, player);
    // Half of it has been done, and it says so.
    if (!this.open && (rift.over || home.done)) { this.blink = (this.blink + dt) % 1.6; this.lamp(this.blink < 0.8); }
    if (rift.over && !home.done && player.y > FLOOR - 0.5) this.say('labRooms');
    low.tubes.copy(bright.tubes).multiplyScalar(search.light.tubes);
    low.outside.copy(bright.outside).multiplyScalar(player.x > SEAT.x - 6 ? search.light.hush : search.light.fifth);
    lived.outside.copy(this.day).multiplyScalar(0.03 + 0.97 * home.sun);
    tried.outside.copy(this.noon).multiplyScalar(trial.light.floods);
    const up = player.y > FLOOR - 2;
    riven.lamps.copy(this.light.lamps).multiplyScalar(up ? 1 : rift.light.lamps);
    riven.tubes.copy(bright.tubes).multiplyScalar(field.light.tubes);
    riven.outside.copy(up ? this.noon : bright.outside).multiplyScalar(up ? field.light.floods : rift.light.portal);
    tried.beyond.copy(tried.lamps).multiplyScalar(trial.light.booth);
    for (const v of this.far) v.setVolume(0.16 * search.light.tubes, 0.2);
    // Under the one overhead there is another that beats, not in time with it: for as long as one stands there, and from where one stands.
    if (areaAt(player.x, player.z) !== 'core' || rift.light.rate !== 1 || Math.hypot(player.x - PORTAL.x, player.z - PORTAL.z) > 6) this.rung = 0;
    else { const before = this.rung % 1.9; this.rung += dt; if (this.rung < 16 && this.rung > 1.9 && this.rung % 1.9 < before) for (const delay of [0, 0.3]) this.s.audio.play('far_thud', { bus: 'indoor', group: 'effects', position: { x: player.x, y: player.y + 0.2, z: player.z }, volume: delay ? 0.2 : 0.3, near: 1.5, rate: 1.35, echo: 0, delay }); }
  }

  update(dt: number, player: Vector3): void { if (this.doors) for (const d of Object.values(this.doors)) d.update(dt, player); this.search?.update(dt, player); this.home?.update(dt, player); this.trial?.update(dt, player); this.field?.update(dt, player); this.study?.update(dt, player); }

  updateView(eye: Vector3): void {
    if (!this.doors) return;
    this.near.visible = eye.x < INSIDE + 0.3 && eye.x > AREAS.hall.x0 - 1 || this.doors.watch.amount > 0;
    this.deep.visible = eye.x < INSIDE + 0.3 || this.doors.watch.amount > 0;
    // Nor is any room behind the hall that cannot be seen into, nor the hall from down in the hole.
    if (Math.hypot(eye.x - this.looked.x, eye.z - this.looked.z) > 0.05 || Math.abs(eye.y - this.looked.y) > 1 || this.home?.moving || this.trial?.moving || this.field?.moving || this.study?.moving || DEEP_WAYS.some((id) => this.search?.moves(id))) {
      this.looked.copy(eye);
      const at = areaAt(eye.x, eye.z, 0.15, eye.y - LAB_Y), mine = wingOf(at);
      for (const id of Object.keys(WINGS) as Wing[]) this.wings[id].visible = mine === id || (at !== null && at !== 'stairs' && WINGS[id].some((way) => {
        if (this.search?.ajar(way) === false || this.home?.ajar(way) === false || this.trial?.ajar(way) === false || this.field?.ajar(way) === false || this.study?.ajar(way) === false) return false;
        // Through a window, only from the room it is in, or from out there, or with its door open.
        if (way.startsWith('pane_') && at !== 'garden' && at !== way.slice(5) && this.home?.ajar(way.slice(5)) === false) return false;
        const w: Way = OPENINGS[way], n = 6;
        for (let i = 0; i <= n; i++) { const d = (w.half - 0.03) * ((2 * i) / n - 1); if (inSight(eye.x, eye.z, w.x + (w.across === 'z' ? d : 0), w.z + (w.across === 'x' ? d : 0), at === 'class' || way === 'class')) return true; }
        return Math.hypot(eye.x - w.x, eye.z - w.z) < 1;
      }));
    }
    const taught = areaAt(eye.x, eye.z, 0.15, eye.y - LAB_Y) === 'class', home = !taught && eye.y > LAB_Y + HOLLOW ? roomOf(areaAt(eye.x, eye.z, 0.15)) : null;
    this.inner.visible = this.wings.mess.visible || home !== null || this.wings.ward.visible || SUITS.some((id) => this.home?.where[id] === 1);
    this.leaves.visible = home === null && (eye.z > 12 && LOW.some((id) => this.wings[id].visible) || eye.z > 13.8 || taught);
    if (taught || (home === null && eye.z > 14.2) || (home !== null && (home !== 'mess' || !this.home?.ajar('home')))) this.near.visible = this.deep.visible = false;
  }

  lightAt(p: Vector3, out: Color): Color {
    const { light } = this, id = areaAt(p.x, p.z, 0.3, p.y - LAB_Y), near = (x: number, z: number, r: number): number => Math.max(0, 1 - Math.hypot(p.x - x, p.z - z) / r);
    out.setRGB(0.02, 0.021, 0.024);
    const add = (c: Color, k: number): void => { out.r += c.r * k; out.g += c.g * k; out.b += c.b * k; };
    if (!id || id === 'stairs') { add(light.lamps, id ? 0.2 + 0.35 * Math.max(near(LAMPS[0]!.x, LAMPS[0]!.z, 3), near(LAMPS[1]!.x, LAMPS[1]!.z, 3)) : 0.42); return out; }
    if (LOW.includes(id as Wing)) {
      const { low } = this, tubes = FAR_TUBES.filter((t) => areaAt(t.x, t.z, 0.1) === id), glows = FAR_LAMPS.filter((l) => areaAt(l.x, l.z, 0.1) === id);
      if (tubes.length) add(low.tubes, 0.14 + 0.32 * Math.max(...tubes.map((t) => near(t.x, t.z, 6.5))));
      if (glows.length) add(low.lamps, 0.03 + 0.34 * Math.max(...glows.map((l) => near(l.x, l.z, 4.5))));
      if (id === 'hush' || id === 'fifth') add(low.outside, 0.5);
      if (id === 'test') add(low.outside, 0.3 * near(WAYS.fifth.x, WAYS.fifth.z, 4));
      return out;
    }
    if (OWN.includes(id as Wing)) {
      const { tried } = this, tubes = OWN_TUBES.filter((t) => areaAt(t.x, t.z, 0.1) === id), glows = OWN_LAMPS.filter((l) => areaAt(l.x, l.z, 0.1) === id);
      if (tubes.length) add(tried.tubes, 0.12 + 0.3 * Math.max(...tubes.map((t) => near(t.x, t.z, 6.5))));
      if (glows.length) add(id === 'booth' ? tried.beyond : tried.lamps, 0.05 + 0.36 * Math.max(...glows.map((l) => near(l.x, l.z, 4.5))));
      if (id === 'trial') add(tried.outside, 0.3 + 0.35 * near(-24, 72, 7));
      return out;
    }
    if (BROKEN.includes(id as Wing)) {
      const { riven } = this, glows = RIFT_LAMPS.filter((l) => areaAt(l.x, l.z, 0.1) === id);
      if (glows.length) add(riven.lamps, 0.04 + 0.32 * Math.max(...glows.map((l) => near(l.x, l.z, 5))));
      if (id === 'core') { add(riven.beyond, 0.1 + 0.35 * near(HEART.x, HEART.z, 8)); add(riven.outside, 0.15 + 0.7 * near(PORTAL.x, PORTAL.z, 11)); }
      if (id === 'field') { add(riven.tubes, 0.14 + 0.3 * Math.max(...FIELD_TUBES.map((t) => near(t.x, t.z, 6.5)))); add(riven.outside, 0.45); }
      if (id === 'class') add(riven.tubes, 0.16 + 0.3 * Math.max(...CLASS_TUBES.map((t) => near(t.x, t.z, 5))));
      return out;
    }
    if (roomOf(id)) {
      const { lived } = this, lamps = HOME_LAMPS.filter((l) => areaAt(l.x, l.z, 0.05) === id), tubes = HOME_TUBES.filter((t) => areaAt(t.x, t.z, 0.05) === id), window = SUITS.find((s) => s === id);
      if (lamps.length) add(lived.lamps, 0.08 + 0.36 * Math.max(...lamps.map((l) => near(l.x, l.z, 4.5))));
      if (tubes.length) add(lived.tubes, 0.1 + 0.3 * Math.max(...tubes.map((t) => near(t.x, t.z, 5.5))));
      if (id === 'garden') add(lived.outside, 0.4 + 0.35 * near(SHAM_SUN.x, SHAM_SUN.z, 7)); else if (id === 'play') add(lived.outside, 0.3 + 0.2 * Math.max(...SKY_LIGHTS.map((l) => near(l.x, l.z, 6)))); else if (window) add(lived.outside, 0.4 * near(PANES[`pane_${window}`].x, PANES[`pane_${window}`].z, 3.6));
      return out;
    }
    if (id === 'watch') add(light.lamps, 0.22 + 0.4 * Math.max(near(LAMPS[2]!.x, LAMPS[2]!.z, 2.6), near(LAMPS[3]!.x, LAMPS[3]!.z, 2.6)));
    else if (id === 'out') add(light.lamps, 0.5 * near(-37.2, 4.8, 4));
    else if (id === 'ward' || id === 'archive' || id === 'ring') {
      add(light.lamps, 0.16 + 0.4 * Math.max(...DEEP_LAMPS.slice(0, 5).map((l) => near(l.x, l.z, 4.2))));
      if (id === 'ring') add(light.beyond, 0.5 * near(-29, 26.4, 6));
    } else if (id === 'gallery' || id === 'pit' || id === 'flight') { add(light.tubes, 0.2 + 0.3 * Math.max(...DEEP_TUBES.map((t) => near(t.x, t.z, 7)))); add(light.lamps, 0.3 * Math.max(...DEEP_LAMPS.filter((l) => l.y !== PIT + 2.2).slice(2).map((l) => near(l.x, l.z, 3)))); }
    else add(light.tubes, 0.12 + 0.42 * Math.max(...TUBES.slice(1).map((t) => near(t.x, t.z, 4.5))));
    return out;
  }
  surfaceAt(p: Vector3): Surface { const id = areaAt(p.x, p.z, 0.2, p.y - LAB_Y); return id === null ? 'wood' : id === 'stairs' || id === 'out' || id === 'gallery' || id === 'pit' || id === 'flight' || id === 'ring' || id === 'core' || id === 'plant' || id === 'tank' || id === 'lift' || id === 'behind' || id === 'larder' || id === 'drop' ? 'stone' : id === 'hush' ? 'carpet' : id === 'garden' ? 'grass' : id === 'still' || (id === 'field' && p.y < FLOOR - 1.2) ? 'sand' : id === 'trial' && Math.abs(p.x + 24) < 6 && p.z > 67.45 && p.z < 75 ? 'grass' : id === 'play' ? (p.y > LAB_Y + HOLLOW + 0.4 ? 'wood' : 'grass') : 'tile'; }
  enclosure(): number { return 1; }
  opening(): number { return 0; }
  size(p: Vector3): number { const id = areaAt(p.x, p.z, 0.3, p.y - LAB_Y); return id === 'gallery' || id === 'pit' || id === 'flight' || id === 'nave' || id === 'tank' || id === 'play' || id === 'trial' || id === 'still' || id === 'core' || id === 'field' ? 1 : id === 'drop' ? 0.85 : id === 'long' ? 0.7 : id === 'hush' ? 0 : id === 'hall' ? 0.85 : id === 'ring' ? 0.7 : id === 'stairs' || id === 'out' ? 0.4 : id === null ? 0.1 : 0.3; }
  placeAt(p: Vector3): string | null { const id = areaAt(p.x, p.z, 0.1, p.y - LAB_Y); return id ? `lab:${id}` : 'lab:passage'; }
  floorAt(x: number, z: number): number { return LAB_Y + floorHeight(x, z); }
  clear(a: Vector3, b: Vector3): boolean { return between(a, b, LAB_Y); }
  /** Whether there is anywhere to stand there. Walls have been moved. */
  stands(x: number, y: number, z: number): boolean { const p = { x, y, z }; return between(p, p, LAB_Y); }
  /** Whether a hand gets there: what is on a wall is in it, for the plan. */
  reaches(eye: Vector3, at: Vector3): boolean { const dx = at.x - eye.x, dz = at.z - eye.z, l = Math.hypot(dx, dz), k = Math.max(0, 1 - 0.32 / Math.max(l, 0.33)); return between(eye, { x: eye.x + dx * k, y: at.y, z: eye.z + dz * k }, LAB_Y); }
  station(id: string): Station | null { return this.stations.get(id) ?? null; }
  picture(): HTMLCanvasElement | null { return null; }
  wrap(feet: Vector3): { dx: number; dz: number } | null { const dx = this.trial?.wrap(feet) ?? 0; return dx ? { dx, dz: 0 } : null; }
}
