import type { Collider } from '@dimforge/rapier3d-compat';
import { AdditiveBlending, ConeGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type ShaderMaterial } from 'three';
import type { Voice } from '../../audio/AudioEngine.ts';
import type { SoundId } from '../../audio/library.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { SUN_LINES, WAVE_LINES, type StringId } from '../../config/strings.ts';
import type { LineId } from '../../config/voice.ts';
import { clamp01, damp, smoothstep } from '../../core/math.ts';
import { Station } from '../../interactions/Station.ts';
import { Slate, steamed } from '../../rendering/crayon.ts';
import { createMessageMaterial } from '../../rendering/messageMaterial.ts';
import { Door } from '../hills/Door.ts';
import type { Loose, Thrower } from '../Thrown.ts';
import { AREAS, BASIN_AT, BELONGS, CELL, CELLS, DOWN, HATCH, HOLLOW, HUNG, LAB_Y, NOUGHTS, PITCHER, PLACES, RANGE, STALLS, SUITS, SUN_SWITCH, TABLE, WAYS, areaAt, floorOf, type AreaId, type Suit, type Way } from './layout.ts';
import { answer, won } from './noughts.ts';
import { Lid } from './Lid.ts';
import type { SearchServices, Visitor } from './Search.ts';
import { Tap } from './Tap.ts';
import { Yard } from './Yard.ts';

export interface HomeServices extends SearchServices { toss(what: Loose, from: Vector3, to: Vector3, speed: number, by: Thrower): void }

const H = CONFIG.home, FLOOR = LAB_Y + DOWN, DEEP = LAB_Y + HOLLOW, FIFTH = 'lab_place';
export const HOME_DOORS = ['home', 'pass', 'galley', 'play', 'laundry', 'larder', ...SUITS, 'bath', 'behind', 'garden'] as const;
export type HomeDoor = (typeof HOME_DOORS)[number];
/** The rooms of it. */
export const ROOMS = ['mess', 'kitchen', 'play', 'lane', 'laundry', 'larder', ...SUITS, 'bath', 'behind', 'garden'] as const satisfies readonly AreaId[];
export type Room = (typeof ROOMS)[number];
export const roomOf = (id: AreaId | null): Room | null => (id !== null && (ROOMS as readonly string[]).includes(id) ? (id as Room) : null);
const UP = new Vector3(0, 1, 0), OUT = new Vector3(0, 0, 1), LEFT = 0, CARRIED = 1, BACK = 2;

/** The floor of wherever that is, in the world. */
const under = (x: number, z: number): number => { const id = areaAt(x, z, 0.3); return LAB_Y + (id ? floorOf(id) : DOWN); };
/** Cupboards, by the name of their doors: whose back is where, which way they look, how deep they are, and how wide each door opens. */
const PRESSES = { press0: { x: AREAS.kitchen.x1, z: 9, yaw: -Math.PI / 2 }, press1: { x: AREAS.kitchen.x1, z: 10.5, yaw: -Math.PI / 2 }, press2: { x: -10.4, z: AREAS.mess.z0, yaw: 0 } } as const;
/** The keys that are pressed, one after another; and the one that nobody presses. */
const NOTES = [1, 1.122, 1.26, 1.498], LAST_NOTE = 1.335;

/** What is heard, where, and in how many seconds. */
interface Heard { wait: number; id: SoundId; x: number; y: number; z: number; volume: number; rate: number; near: number }

/**
 * Where four of them lived. Each has a room, and in each something is missing that is shaped like the sign over its door
 * and lies somewhere else. Whatever is put back is answered, once. They also played, and some of it still goes on by itself.
 * Nobody is ever seen, and nothing says what became of them.
 */
export class Home implements Thrower {
  readonly doors: Readonly<Record<HomeDoor, Door>>;
  readonly stations: readonly Station[];
  /** Where balls come from, and go back to. */
  readonly position = new Vector3(PITCHER.x - 0.28, DEEP + PITCHER.y, PITCHER.z);
  /** How much of the sun of the garden there is. */
  sun = 1;
  /** All four are back where they belong. */
  done = false;
  onDone: () => void = () => {};
  say: (line: LineId) => void = () => {};
  /** What each room has that did not come with the model, and what is carried. */
  readonly extras: readonly { room: Room; mesh: Mesh }[];
  readonly things: Readonly<Record<Suit, Mesh>>;
  readonly where: Record<Suit, number> = { diamonds: LEFT, clubs: LEFT, hearts: LEFT, spades: LEFT };

  private readonly s: HomeServices;
  private readonly part: (name: string) => Mesh;
  private readonly baked = {} as Record<Suit, Quaternion>;
  private readonly lies = {} as Record<Suit, Vector3>;
  private readonly heard: Heard[] = [];
  private readonly slate = new Slate();
  private readonly fog: Mesh;
  private readonly chairs: Collider[] = [];
  /** The table has been left, as far as they are concerned: yes, or as soon as nobody is there to see it. */
  private risen = false;
  private cells: number[] = [0, 0, 0, 0, 2, 0, 0, 0, 0];
  private rounds = 11;
  /** It is the turn of whoever is not there, or the board is full; and for how long nobody has looked. */
  private turn: 'mine' | 'theirs' | 'over' = 'mine';
  private unseen = 0;
  private replied = false;
  private pitching: { left: number; wait: number } | null = null;
  private given = 0;
  readonly yard: Yard;
  private readonly taps: { basin: Tap; sink: Tap };
  readonly lids: Readonly<Record<string, Lid>>;
  /** Four places to be alone, one of them taken: 0 as it was, 1 somebody has tried it, 2 it is open. */
  readonly stalls: readonly Door[];
  readonly cottage: Door;
  private taken = 0;
  private readonly flame: Mesh;
  private burning = false;
  private gas: Voice | null = null;
  /** The shutter: how far up it is wanted, and how far it is. */
  private lifted = 0;
  private raised = 0;
  private washing = 0;
  private engine: Voice | null = null;
  private pressed = 0;
  private silent = 0;
  /** For how long the cupboard of the tidy room has been open with nobody there. */
  private untidy = 0;
  private ran = 0;
  private steam = 0;
  private lit = true;
  private sat = 0;
  /** What has been said about, or has happened, since coming down here. */
  private inside = 0;
  private readonly eye = new Vector3();
  private readonly to = new Vector3();
  private readonly turnTo = new Quaternion();
  private room: Room | null = null;

  constructor(part: (name: string) => Mesh, s: HomeServices) {
    this.s = s;
    this.part = part;
    const { interactions, events, physics, audio } = s;
    const door = (id: HomeDoor): Door => {
      const w: Way = WAYS[id], d = new Door(part(`leaf_${id}`), physics, audio, events, { id: `lab:${id === 'play' ? 'yard' : id}`, along: w.across === 'x' ? { x: 0, z: -HUNG[id].end } : { x: -HUNG[id].end, z: 0 }, swing: 1.5, to: (w.across === 'x') === HUNG[id].end < 0 ? HUNG[id].to : [HUNG[id].to[1], HUNG[id].to[0]], out: 0.13, width: w.half * 2 - 0.024, height: w.h - 0.02, bus: 'indoor', leaf: 0.016, size: 0.45 });
      interactions.add(d);
      return d;
    };
    this.doors = Object.fromEntries(HOME_DOORS.map((id) => [id, door(id)])) as Record<HomeDoor, Door>;

    this.things = Object.fromEntries(SUITS.map((id) => [id, part(`own_${id}`)])) as Record<Suit, Mesh>;
    for (const id of SUITS) { const { left } = BELONGS[id]; this.lies[id] = this.things[id].position.clone(); this.baked[id] = new Quaternion().setFromAxisAngle(UP, left.yaw).multiply(new Quaternion().setFromAxisAngle(OUT, left.roll ?? 0)).invert(); }

    // --- what is drawn on
    const board = new Mesh(new PlaneGeometry(Slate.size.w, Slate.size.h), createMessageMaterial(this.slate.map, 'chalk', false));
    board.position.set(NOUGHTS.x, HOLLOW + NOUGHTS.y, AREAS.play.z0 + 0.024);
    this.fog = new Mesh(new PlaneGeometry(1.42, 0.66).rotateY(Math.PI / 2), createMessageMaterial(steamed(), 'chalk', false));
    this.fog.position.set(BASIN_AT.x + 0.014, HOLLOW + BASIN_AT.y, BASIN_AT.z);
    this.taps = { basin: new Tap(audio, new Vector3(BASIN_AT.x + 0.18, DEEP + 0.915, BASIN_AT.z + 0.39), 0.2, LAB_Y), sink: new Tap(audio, new Vector3(-3.75, FLOOR + 1.12, AREAS.kitchen.z0 + 0.32), 0.56, LAB_Y) };
    this.flame = new Mesh(new ConeGeometry(0.062, 0.035, 26, 1, true), new MeshBasicMaterial({ color: 0x3f78ff, transparent: true, opacity: 0.75, depthWrite: false, blending: AdditiveBlending, side: 2 }));
    this.flame.position.set(RANGE.x, DOWN + 0.937, RANGE.z + 0.26);
    for (const m of [board, this.fog, this.flame]) m.renderOrder = 1;
    this.extras = [{ room: 'play', mesh: board }, { room: 'bath', mesh: this.fog }, { room: 'bath', mesh: this.taps.basin.mesh }, { room: 'kitchen', mesh: this.taps.sink.mesh }, { room: 'kitchen', mesh: this.flame }];

    // --- what opens and is not walked through
    const pair = (id: string, x: number, z: number, yaw: number, deep: number, wide: number): Lid => {
      const out = new Vector3(x + Math.sin(yaw) * deep, under(x + Math.sin(yaw) * deep, z + Math.cos(yaw) * deep) + 1.05, z + Math.cos(yaw) * deep);
      return new Lid([part(`lid_${id}_a`), part(`lid_${id}_b`)], out, 0.42, wide, (open) => this.at(open ? 'door_open' : 'door_close', out.x, 1, out.z, 0.35, 1.35, 1.6));
    };
    const y = AREAS.laundry;
    this.lids = Object.fromEntries([...SUITS.map((id) => [id, pair(id, CELLS[id].x - CELL.half, 28.3, Math.PI / 2, 0.62, 1.75)] as const), ...Object.entries(PRESSES).map(([id, p]) => [id, pair(id, p.x, p.z, p.yaw, 0.44, 1.9)] as const),
      ['wash1', new Lid([part('lid_wash1_a')], new Vector3(-16.45, FLOOR + 0.62, y.z1 - 0.76), 0.3, 1.7, () => this.at('knock', -16.45, 0.6, y.z1 - 0.8, 0.4, 1.7, 1.4))] as const]);
    for (const l of Object.values(this.lids)) interactions.add(l);
    this.yard = new Yard(part, events, interactions, (...a) => this.at(...a));

    this.stalls = Array.from({ length: STALLS.count }, (_, i) => new Door(part(`leaf_stall_${i}`), physics, audio, events, { id: `lab:stall${i}`, along: { x: -1, z: 0 }, swing: 1.5, width: 0.716, height: 1.96, bus: 'indoor', leaf: 0.014, size: 0.42 }));
    this.cottage = new Door(part('leaf_cottage'), physics, audio, events, { id: 'lab:cottage', along: { x: -1, z: 0 }, swing: 1.5, width: 0.752, height: 1.8, bus: 'indoor', leaf: 0.02, size: 0.42 });
    for (const d of [...this.stalls, this.cottage]) interactions.add(d);

    // --- what can be used. Heights over the floor
    const thing = (x: number, y: number, z: number, size: number, label: () => StringId | null, use: () => void): void => interactions.add({ position: new Vector3(x, under(x, z) + y, z), size, label, use });
    for (const id of SUITS) {
      const { left, home } = BELONGS[id];
      thing(left.x, left.y + (id === 'clubs' ? 0.14 : 0), left.z - (id === 'diamonds' ? 0.05 : 0), 0.26, () => (this.where[id] === LEFT ? 'take' : null), () => this.take(id));
      thing(home.x + Math.sin(home.yaw) * 0.06, home.y + (id === 'clubs' ? 0.1 : 0), home.z + Math.cos(home.yaw) * 0.06, 0.3, () => (this.where[id] === CARRIED ? 'put' : null), () => this.put(id));
    }
    for (let i = 0; i < 9; i++) thing(NOUGHTS.x + ((i % 3) - 1) * NOUGHTS.step, NOUGHTS.y + (1 - Math.floor(i / 3)) * NOUGHTS.step, AREAS.play.z0 + 0.04, 0.13, () => (this.turn === 'mine' && !this.cells[i] ? 'mark' : null), () => this.mark(i));
    thing(PITCHER.x - 0.1, 0.62, PITCHER.z, 0.22, () => (this.pitching ? 'turnOff' : 'turnOn'), () => this.pitch());
    thing(BASIN_AT.x + 0.07, 0.9, BASIN_AT.z + 0.39, 0.2, () => (this.taps.basin.running ? 'turnOff' : 'turnOn'), () => this.taps.basin.turn(!this.taps.basin.running));
    thing(-3.75, 1.12, AREAS.kitchen.z0 + 0.08, 0.24, () => (this.taps.sink.running ? 'turnOff' : 'turnOn'), () => this.taps.sink.turn(!this.taps.sink.running));
    thing(RANGE.x + 0.19, 0.76, RANGE.z + 0.6, 0.2, () => (this.burning ? 'turnOff' : 'turnOn'), () => this.burn(!this.burning));
    // From either side of the wall, whoever wants to look through it.
    for (const side of [-1, 1]) interactions.add({ position: new Vector3(HATCH.x + side * 0.14, FLOOR + 1.42, HATCH.z), size: 0.5, label: () => (this.lifted > 0.5 ? 'close' : 'open'), use: () => this.lift(this.lifted > 0.5 ? 0 : 1) });
    thing(-17.92, 1.18, AREAS.laundry.z1 - 0.76, 0.24, () => (this.washing > 0 ? 'turnOff' : 'turnOn'), () => this.wash(this.washing > 0 ? 0 : H.washer.takes));
    thing(AREAS.mess.x0 + 0.66, 0.82, 14, 0.36, () => 'attempt', () => { this.at('chime', AREAS.mess.x0 + 0.4, 1, 14, 0.4, 0.5 * NOTES[this.pressed % 4]!, 1.6); this.pressed++; this.silent = 0; });
    thing(SUN_SWITCH.x - 0.08, SUN_SWITCH.y, SUN_SWITCH.z, 0.2, () => (this.lit ? 'turnOff' : 'turnOn'), () => this.shine());
    for (const [x, y, z, lines] of [[AREAS.behind.x1 - 0.03, 1.45, 30.55, SUN_LINES], [26.5, 0.56, 34.7, WAVE_LINES]] as const) thing(x, y, z, 0.18, () => 'read', () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 }); events.emit('letter:read', { lines: [...lines], id: 'note' }); });
    const last = PLACES[4]!;
    this.stations = [new Station(events, { id: FIFTH, label: 'sit', target: new Vector3(last.x, FLOOR + 0.46, last.z), size: 0.36, exit: new Vector3(last.x + 0.1, FLOOR, last.z + 0.8), yaw: last.yaw + Math.PI, eye: (out) => { out.set(last.x, FLOOR + 1.2, last.z); } })];
    for (const st of this.stations) interactions.add(st);
    this.stations = [...this.stations, ...this.yard.stations];
    this.reset();
  }

  // -------------------------------------------------------------- kept, and put back

  /** Whether one can see through a way at all, from outside of what is behind it. */
  ajar(id: string): boolean { if (id === 'hatch') return this.raised > 0.02; const d = (this.doors as Partial<Record<string, Door>>)[id]; return !d || d.amount > 0; }
  get moving(): boolean { return HOME_DOORS.some((id) => { const d = this.doors[id]; return (d.amount > 0 && d.amount < 1) || d.isOpen !== d.amount > 0; }) || (this.raised > 0 && this.raised < 1); }

  save(into: Record<string, number>): void {
    for (const id of SUITS) into[`lab:own:${id}`] = this.where[id];
    for (const id of HOME_DOORS) into[`lab:door:${id}`] = this.doors[id].state;
    Object.assign(into, { 'lab:rounds': this.rounds, 'lab:cells': this.cells.reduce((n, c) => n * 3 + c, 0), 'lab:theirs': this.turn === 'mine' ? 0 : this.turn === 'theirs' ? 1 : 2, 'lab:dark': +!this.lit, 'lab:stall': this.taken, 'lab:shutter': this.lifted });
    for (const id in this.lids) into[`lab:lid:${id}`] = +this.lids[id]!.open;
  }
  /** `over`: from when there was none of this, and the way out was open already. */
  restore(from: Readonly<Record<string, number>>, over: boolean): void {
    this.reset();
    for (const id of SUITS) this.where[id] = over ? BACK : (from[`lab:own:${id}`] ?? LEFT);
    if (from['lab:cells'] !== undefined) { let n = from['lab:cells']; for (let i = 8; i >= 0; i--) { this.cells[i] = n % 3; n = Math.floor(n / 3); } this.rounds = from['lab:rounds'] ?? 0; this.turn = (['mine', 'theirs', 'over'] as const)[from['lab:theirs'] ?? 0] ?? 'mine'; this.replied = true; }
    this.lit = from['lab:dark'] !== 1;
    this.taken = from['lab:stall'] ?? 0;
    this.lifted = this.raised = from['lab:shutter'] ?? 0;
    for (const id in this.lids) this.lids[id]!.set(from[`lab:lid:${id}`] === 1);
    this.settle();
    this.rise(this.done);
    for (const id of HOME_DOORS) this.doors[id].set(from[`lab:door:${id}`] ?? 0);
  }
  reset(): void {
    for (const id of SUITS) this.where[id] = LEFT;
    this.cells = [0, 0, 0, 0, 2, 0, 0, 0, 0];
    this.rounds = 11;
    this.turn = 'mine';
    this.replied = false;
    this.pitching = null;
    this.given = this.ran = this.steam = this.sat = this.inside = this.unseen = this.taken = this.lifted = this.raised = this.pressed = this.untidy = 0;
    for (const l of Object.values(this.lids)) l.set(false);
    this.quiet();
    this.yard.reset();
    this.lit = true;
    this.heard.length = 0;
    this.settle();
    this.rise(false);
    for (const id of HOME_DOORS) this.doors[id].set(0);
  }
  private settle(): void {
    for (const id of SUITS) this.show(id);
    this.done = SUITS.every((id) => this.where[id] === BACK);
    this.sun = +this.lit;
    this.part('sun_lever').rotation.z = this.lit ? -0.62 : 0.62;
    this.chalk();
    this.bulbs();
    this.mist();
    this.part('shutter').position.y = DOWN + 1 + H.shutter.up * this.raised;
    this.stalls.forEach((d, i) => { d.set(i === 0 || (i === STALLS.shut && this.taken === 2) ? 1 : 0); });
    this.cottage.set(0);
    this.bolt();
  }
  /** One of the four is shut from within, for as long as somebody is. */
  private bolt(): void {
    const d = this.stalls[STALLS.shut]!, x = STALLS.x + STALLS.wide * STALLS.shut, z = STALLS.z - 0.8;
    d.lock = this.taken === 2 ? null : { label: (): StringId => 'attempt', use: (): boolean => {
      this.at('locked', x, 1, STALLS.z - 1.5, 0.6, 1.3, 1.6);
      if (this.taken) return false;
      this.taken = 1;
      for (const [when, k] of [[0, 1], [0.42, 0.9]] as const) this.at('knock', x, 0.9, z, 0.7 * k, 1.5, 1.6, H.stall + when);
      return false;
    } };
  }
  private show(id: Suit): void {
    const m = this.things[id], at = this.where[id];
    m.visible = at !== BACK;
    if (at === LEFT) { m.position.copy(this.lies[id]); m.quaternion.identity(); m.scale.setScalar(1); }
    this.part(`kept_${id}`).visible = this.part(`home_${id}`).visible = at === BACK;
  }

  // -------------------------------------------------------------- sounds

  private at(id: SoundId, x: number, y: number, z: number, volume: number, rate = 1, near = 2, wait = 0): void {
    if (wait > 0) { this.heard.push({ wait, id, x, y, z, volume, rate, near }); return; }
    this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x, y: under(x, z) + y, z }, volume, rate, near, echo: 0.4 });
  }
  exit(): void {
    this.heard.length = 0;
    this.pitching = null;
    this.quiet();
  }

  // -------------------------------------------------------------- what belongs to each of them

  private take(id: Suit): void {
    this.where[id] = CARRIED;
    this.things[id].scale.setScalar(H.held.size[id]);
    this.things[id].position.y -= 0.02;
    this.s.audio.play('cloth', { bus: 'player', volume: 0.5, echo: 0 });
    this.say('labBelongs');
  }
  private put(id: Suit): void {
    const { home } = BELONGS[id], { x } = CELLS[id], t = H.answers;
    this.where[id] = BACK;
    this.show(id);
    this.at(id === 'clubs' || id === 'spades' ? 'knock' : 'cloth', home.x, home.y, home.z, 0.6, 1.4);
    this.at('switch', AREAS.lane.x0, 2.05, 17.5, 0.5, 0.8, 4, 0.5);
    if (id === 'hearts') {
      // Next door there is nobody. It is an answer all the same.
      for (const [when, k] of [[0, 1], [0.34, 1], [0.68, 1], [1.7, 0.8], [2.05, 0.8]] as const) this.at('knock', AREAS.hearts.x1 + 0.1, 0.75, 28.4, 0.6 * k, 0.8, 1.6, t + when);
    } else if (id === 'clubs') this.at('birds', x, 2.4, 34.6, 0.7, 1, 3, t);
    else if (id === 'spades') {
      // Somebody has let go of a ball, where they played.
      let when = t; for (let gap = 0.62, k = 1; gap > 0.09; gap *= 0.78, k *= 0.84) { this.at('knock', x - 2.4 + when * 0.4, 0.1, 23.6, 0.85 * k, 1.3, 3, when); when += gap; }
      this.yard.left();
    } else for (let i = 0; i < 13; i++) this.at('step_grass', x + 5.2 - i * 0.62, 0, 34.2, 0.75, 0.94 + (i % 2) * 0.07, 2, t + i * 0.52);
    if (!SUITS.every((s) => this.where[s] === BACK)) return;
    this.done = true;
    this.say('labBack');
    this.onDone();
  }
  /** Four of them have got up from the table. */
  private rise(up: boolean): void {
    this.risen = up;
    for (const c of this.chairs) this.s.physics.remove(c);
    this.chairs.length = 0;
    PLACES.forEach((p, i) => {
      const m = this.part(`chair_${i}`), away = up && i < 4 ? 0.42 : 0, turn = away ? [0.5, -0.35, -0.6, 0.3][i]! : 0;
      m.position.set(p.x - Math.sin(p.yaw) * away, DOWN, p.z - Math.cos(p.yaw) * away);
      m.rotation.y = turn;
      this.chairs.push(this.s.physics.addBox(m.position.x, FLOOR + 0.42, m.position.z, 0.2, 0.42, 0.2, p.yaw + turn));
    });
  }

  /** In one hand, or rather in both arms, once there is more than one. */
  private carry(dt: number, who: Visitor): void {
    let n = 0;
    const { forward: f, eye } = who, l = Math.hypot(f.x, f.z) || 1, { held } = H, k = 1 - Math.exp(-held.lag * dt);
    for (const id of SUITS) {
      if (this.where[id] !== CARRIED) continue;
      const m = this.things[id], side = held.aside + held.each * (n % 2), under = held.under + 0.09 * Math.floor(n / 2);
      this.to.copy(eye).addScaledVector(f, held.far + 0.05 * n);
      // To the left: the right hand is for other things.
      this.to.x += (f.z / l) * side; this.to.z -= (f.x / l) * side; this.to.y -= under + LAB_Y;
      this.turnTo.setFromAxisAngle(UP, Math.atan2(-f.x, -f.z) + 0.35).multiply(this.baked[id]);
      // From the floor, and from one side to the other, it comes after.
      if (m.position.distanceTo(this.to) > 1.2) { m.position.copy(this.to); m.quaternion.copy(this.turnTo); } else { m.position.lerp(this.to, k); m.quaternion.slerp(this.turnTo, k); }
      n++;
    }
  }

  // -------------------------------------------------------------- what they played

  private chalk(): void { this.slate.draw(this.cells, this.rounds, NOUGHTS.step); }
  private mark(i: number): void {
    this.cells[i] = 1;
    this.unseen = 0;
    this.s.audio.play('rub', { bus: 'player', volume: 0.5, rate: 1.5, echo: 0.2 });
    this.turn = won(this.cells) || this.cells.every(Boolean) ? 'over' : 'theirs';
    this.chalk();
  }
  private noughts(dt: number, looked: boolean): void {
    if (this.turn === 'mine') return;
    this.unseen = looked ? 0 : this.unseen + dt;
    if (this.unseen < (this.turn === 'over' ? H.noughts.wipes : H.noughts.thinks)) return;
    this.unseen = 0;
    if (this.turn === 'over') {
      this.cells = [0, 0, 0, 0, 2, 0, 0, 0, 0];
      this.rounds++;
      this.turn = 'mine';
    } else {
      this.cells[answer(this.cells)] = 2;
      this.turn = won(this.cells) || this.cells.every(Boolean) ? 'over' : 'mine';
      this.replied = true;
    }
    this.at('rub', NOUGHTS.x, NOUGHTS.y, NOUGHTS.z, 0.8, 1.35, 2.6);
    this.chalk();
  }

  private pitch(): void {
    this.at('switch', PITCHER.x, 0.6, PITCHER.z, 0.8, 0.8);
    if (this.pitching) { this.pitching = null; return; }
    if (this.given >= H.pitcher.enough) { this.given = 0; this.bulbs(); }
    this.pitching = { left: H.pitcher.balls, wait: H.pitcher.first };
    this.at('servo', PITCHER.x, 1, PITCHER.z, 0.6);
  }
  private bulbs(): void { for (let i = 0; i < 3; i++) this.part(`bulb_${i}`).visible = i < this.given; }
  /** One has come back to it. */
  struck(): 'caught' {
    if (this.given < H.pitcher.enough) {
      this.given++;
      this.bulbs();
      this.at('bell', PITCHER.x, 1.4, PITCHER.z, 0.6, 1 + 0.12 * this.given, 3);
      // That is all it has to give.
      if (this.given === H.pitcher.enough) { this.pitching = null; this.at('jingle', PITCHER.x, 1.4, PITCHER.z, 0.6, 1.1, 3, 0.7); }
    } else this.at('knock', PITCHER.x, 1, PITCHER.z, 0.7, 1.4);
    return 'caught';
  }
  private throws(dt: number): void {
    const p = this.pitching;
    if (!p || (p.wait -= dt) > 0) return;
    if (this.room !== 'play' || p.left <= 0 || this.eye.y > FLOOR + 0.8) { this.pitching = null; this.at('switch', PITCHER.x, 0.6, PITCHER.z, 0.6, 0.7); return; }
    p.left--;
    p.wait = H.pitcher.every;
    this.at('shot', PITCHER.x, 1.1, PITCHER.z, 0.35, 1.7);
    this.at('servo', PITCHER.x, 1, PITCHER.z, 0.45, 1, 2, 1.2);
    this.s.toss('soft_ball', this.position, this.to.copy(this.eye).setY(this.eye.y - H.pitcher.under), H.pitcher.speed, this);
  }

  /** The cosine of how far something is from the middle of what they see. */
  private off(who: Visitor, x: number, y: number, z: number): number { this.to.set(x, under(x, z) + y, z).sub(who.eye); return this.to.dot(who.forward) / (this.to.length() || 1); }

  // -------------------------------------------------------------- and washed, and looked out

  /** Nothing that was left on goes on without anybody. */
  private quiet(): void { this.taps.basin.turn(false, false); this.taps.sink.turn(false, false); this.burn(false, false); this.wash(0, false); }
  private burn(on: boolean, audible = true): void {
    this.flame.visible = on;
    if (on === this.burning) return;
    this.burning = on;
    const place = { x: RANGE.x, y: FLOOR + 0.95, z: RANGE.z + 0.26 };
    if (audible) for (const when of on ? [0, 0.12, 0.24] : [0]) this.at('tick', place.x, 0.9, place.z, 0.7, 1.6, 1.2, when);
    this.gas?.stop(0.12);
    this.gas = on ? this.s.audio.play('pour', { bus: 'indoor', group: 'effects', loop: true, position: place, volume: 0.13, rate: 0.55, near: 1, echo: 0.2 }) : null;
  }
  private lift(to: number): void { this.lifted = to; this.at('scrape', HATCH.x, 1.5, HATCH.z, 0.5, 1.5, 2.4); }
  private wash(left: number, audible = true): void {
    const was = this.washing > 0, x = -17.6, z = AREAS.laundry.z1 - 0.4;
    this.washing = left;
    if (audible && was !== left > 0) this.at('switch', x, 1.1, z, 0.7, 0.7);
    if (was === left > 0) return;
    this.engine?.stop(0.8);
    this.engine = left > 0 ? this.s.audio.play('turbine', { bus: 'indoor', group: 'effects', loop: true, position: { x, y: FLOOR + 0.5, z }, volume: 0.16, rate: 0.8, near: 1.4, echo: 0.3 }) : null;
  }
  private mist(): void { (this.fog.material as ShaderMaterial).uniforms.uMuch!.value = 0.8 * smoothstep(0, 1, this.steam); this.fog.visible = this.steam > 0.01; }
  private shine(): void {
    this.lit = !this.lit;
    this.at('switch', SUN_SWITCH.x, SUN_SWITCH.y, SUN_SWITCH.z, 1, 0.5, 3);
    // Whoever was out there had not finished.
    if (!this.lit) for (let i = 0; i < 6; i++) this.at('step_grass', 14.8 + i * 0.66, 0, 34.9, 0.75, 0.92 + (i % 2) * 0.08, 2.4, 2.2 + i * 0.6);
    else for (let i = this.heard.length - 1; i >= 0; i--) if (this.heard[i]!.id === 'step_grass') this.heard.splice(i, 1);
  }

  // -------------------------------------------------------------- every frame

  attend(dt: number, who: Visitor): void {
    const { feet } = who, id = feet.y > DEEP - 0.6 ? roomOf(areaAt(feet.x, feet.z, 0.1)) : null;
    this.eye.copy(who.eye);
    this.inside = id === this.room ? this.inside + dt : 0;
    this.room = id;
    for (let i = this.heard.length - 1; i >= 0; i--) { const h = this.heard[i]!; if ((h.wait -= dt) <= 0) { this.heard.splice(i, 1); this.at(h.id, h.x, h.y, h.z, h.volume, h.rate, h.near); } }
    this.carry(dt, who);
    this.yard.attend(dt, who, id === 'play');
    this.kept(dt, id);
    const looked = id === 'play' && this.off(who, NOUGHTS.x, NOUGHTS.y, NOUGHTS.z) > H.noughts.unseen;
    this.noughts(dt, looked);
    this.throws(dt);
    if (this.replied && looked && this.rounds === 11 && this.cells.filter((c) => c === 2).length > 1 && this.off(who, NOUGHTS.x, NOUGHTS.y, NOUGHTS.z) > 0.85) this.say('labDrawn');
    if (id === 'garden' && this.inside > 1.4) this.say('labPainted');
    const own = SUITS.find((s) => s === id);
    if (own && this.where[own] === LEFT && this.inside > 1.6) this.say('labMissing');

    this.sun = damp(this.sun, +this.lit, 6, dt);
    const lever = this.part('sun_lever');
    lever.rotation.z = damp(lever.rotation.z, this.lit ? -0.62 : 0.62, 14, dt);
    this.ran = this.taps.basin.running ? this.ran + dt : 0;
    const was = this.steam;
    this.steam = clamp01(this.steam + (this.ran > H.steam.after ? dt / H.steam.comes : this.taps.basin.running ? 0 : -dt / H.steam.goes));
    if (was !== this.steam) this.mist();

    if (this.done && !this.risen && id !== 'mess' && id !== null && Math.hypot(feet.x - TABLE.x, feet.z - TABLE.z) > 3) {
      this.rise(true);
      for (let i = 0; i < 4; i++) this.at('scrape', PLACES[i]!.x, 0.1, PLACES[i]!.z, 0.9, 0.95 + 0.05 * i, 5, 2.6 + i * 0.75);
    }
    // Somebody has sat in it, then: whatever is behind the shutter would like to know who.
    const before = this.sat;
    this.sat = who.station === FIFTH ? this.sat + dt : 0;
    if (before < H.fifth && this.sat >= H.fifth) for (const when of [0, 0.4]) this.at('knock', HATCH.x + 0.1, 1.3, HATCH.z, 0.7, 1.15, 2.4, 0.01 + when);
    // And opens it a little way, to look.
    if (before < H.fifth + 2 && this.sat >= H.fifth + 2 && this.lifted < H.shutter.alone) this.lift(H.shutter.alone);
  }
  /** What goes on in the other rooms: what has been left on, or open, or shut. */
  private kept(dt: number, id: Room | null): void {
    if (Math.abs(this.raised - this.lifted) > 1e-4) {
      this.raised += Math.sign(this.lifted - this.raised) * Math.min(Math.abs(this.lifted - this.raised), dt / H.shutter.quick * 2);
      this.part('shutter').position.y = DOWN + 1 + H.shutter.up * this.raised;
      if (Math.abs(this.raised - this.lifted) < 1e-4) this.at('knock', HATCH.x, this.lifted ? 1.8 : 1, HATCH.z, 0.5, 0.8, 2);
    }
    if (this.washing > 0) { this.part('drum_0').rotation.z += dt * H.washer.quick * Math.min(1, this.washing / 3); this.wash(Math.max(0, this.washing - dt)); }
    if (this.burning) { const k = 1 + 0.08 * Math.sin(this.inside * 31) + 0.05 * Math.sin(this.inside * 47); this.flame.scale.set(1, k, 1); }
    // Four keys, and then the next.
    if (this.pressed >= NOTES.length && (this.silent += dt) > H.piano) { this.pressed = 0; this.silent = 0; this.at('chime', AREAS.mess.x0 + 0.4, 1, 14, 0.34, 0.5 * LAST_NOTE, 1.6); }
    // Somebody was in there. By the time one comes back they have gone, and left it open.
    if (this.taken === 1 && id !== 'bath') { this.taken = 2; this.bolt(); this.stalls[STALLS.shut]!.move(true, false); }
    const { hearts } = this.lids;
    this.untidy = hearts!.open && id !== 'hearts' ? this.untidy + dt : 0;
    if (this.untidy > H.tidy) hearts!.use();
    for (const l of Object.values(this.lids)) l.update(dt);
  }
  update(dt: number, player: Vector3): void { for (const id of HOME_DOORS) this.doors[id].update(dt, player); for (const d of this.stalls) d.update(dt, player); this.cottage.update(dt, player); }
}
