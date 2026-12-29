import type { Collider } from '@dimforge/rapier3d-compat';
import { Mesh, PlaneGeometry, Vector3, type ShaderMaterial } from 'three';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import type { SoundId } from '../../audio/library.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { DAYS_LINES, ENGINE_LINES, FIFTH_LINES, SEARCH_LINES, type StringId } from '../../config/strings.ts';
import type { LineId } from '../../config/voice.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { damp, smoothstep } from '../../core/math.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { seat, type Station } from '../../interactions/Station.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { foot, prints, type Print } from '../../rendering/footprints.ts';
import { createMessageMaterial } from '../../rendering/messageMaterial.ts';
import { createTankWater } from '../../rendering/tankWater.ts';
import { Door } from '../hills/Door.ts';
import { AREAS, BOARD, DEAL, ENGINE, FINDER, FUEL, LAB_Y, LEVELS, PIT, SEAT, SEEKERS, SHORES, SLUICE, SUITS, TANK, WAYS, WHEELS, areaAt, tankAt, type AreaId, type Suit, type Way } from './layout.ts';

export interface SearchServices { physics: PhysicsWorld; audio: AudioEngine; events: EventBus; interactions: InteractionSystem }
/** What it knows of whoever is there. */
export interface Visitor { feet: Vector3; eye: Vector3; forward: Vector3; station: string | null }

const S = CONFIG.search, FLOOR = LAB_Y + PIT;
export const DEEP_WAYS = ['nave', 'plant', 'tank', 'stacks', 'hush', 'test'] as const;
export type DeepWay = (typeof DEEP_WAYS)[number];
/** Which of them are shut until something has been done. */
const SHUT: readonly DeepWay[] = ['tank', 'stacks', 'test'];
/** Which way they go when nobody pushes them: 1 towards +x or +z. */
const OPENS: Readonly<Record<DeepWay, 1 | -1>> = { nave: -1, plant: 1, tank: -1, stacks: 1, hush: 1, test: 1 };
const HUSH = 'lab_hush';

interface Part { mesh: Mesh; axis: Vector3; angle: number; goal: number }

/**
 * What the rest of it was for. They were looking for somebody, and never knew that nobody of the four was the one. There is an engine that has to be
 * started, a tank to be emptied, a room to be quiet in, five cards, and a cell that was got ready and never
 * used; and needles that stop at whoever comes in. Whoever has been through all of it can be shut up in
 * the last cell upstairs. Nothing here says who it was, and there is nobody to be seen.
 */
export class Search {
  readonly doors: Readonly<Record<DeepWay, readonly [Door, Door]>>;
  readonly stations: readonly Station[];
  /** Tubes, from 0 to 1; where nothing is heard; and behind the last glass. */
  readonly light = { tubes: 0, hush: 1, fifth: 0 };
  /** All but the last of the four have been found out. */
  onArmed: () => void = () => {};
  /** One more lamp by the way out. */
  onLamp: (suit: Suit) => void = () => {};
  say: (line: LineId) => void = () => {};

  fuel = false;
  power = false;
  /** How many of the three wheels have been turned. */
  water = 0;
  clubs = false;
  hearts = false;
  /** Rounds of the five cards, up to three; and whether what came of them is over. */
  dealt = 0;
  armed = false;

  private readonly s: SearchServices;
  private readonly part: (name: string) => Mesh;
  private readonly turning: Part[] = [];
  private readonly fuelWheel: Part;
  private readonly wheels: readonly Part[];
  private readonly levers: readonly Part[];
  private readonly sluice: Part;
  private readonly liftNeedle: Part;
  private readonly meter: Part;
  private readonly seekers: readonly { mesh: Mesh; axis: Vector3; angle: number; at: (typeof SEEKERS)[number] }[];
  private readonly surface: Mesh;
  private readonly steps: Mesh;
  private shore: Collider | null = null;
  private door: Collider | null = null;
  private sunk = LEVELS[0]!;
  private engine: Voice | null = null;
  private pouring: Voice | null = null;
  /** Seconds since the wheel was turned, since the light came, since the lamp of the third, since the last card. Below 0: not yet. */
  private spin = 0;
  private lit = -1;
  /** Which switch is up, and for how much longer. */
  private held: { i: number; left: number } | null = null;
  /** Which of the four have let go with the engine running, and how much of a turn it still has from a try without it. */
  private readonly dropped = new Set<number>();
  private kick = 0;
  private yaw = 0.7;
  private dip = 0.32;
  private pointed = 0;
  private flicker = 0;
  /** The room where nothing is heard. */
  private quiet: { calm: number; all: number; step: number } | null = null;
  private readonly looked = new Vector3();
  private cards: { pick: number; since: number; round: number; heard: number } | null = null;
  private opened = -1;
  private lift: { at: number; goal: number; wait: number; knocks: number; last: boolean } | null = null;
  private liftAt = 5;
  private among = 0;
  private drawer = 0;
  private stray = false;
  private tape = -1;
  private readonly me = new Vector3();

  constructor(part: (name: string) => Mesh, s: SearchServices) {
    this.s = s;
    this.part = part;
    const { interactions, events, physics, audio } = s;
    // --- doors
    const pair = (id: DeepWay): readonly [Door, Door] => {
      const w: Way = WAYS[id], k = OPENS[id], leaf = (n: 'a' | 'b'): Door => {
        const a = n === 'a', along = w.across === 'x' ? { x: 0, z: a ? -1 : 1 } : { x: a ? 1 : -1, z: 0 };
        // The first opens towards -x by turning forwards, and towards +z by turning back.
        const swing = -k * (a ? 1.5 : -1.5), d = new Door(part(`leaf_${id}_${n}`), physics, audio, events, { id: `lab:${id}`, along, swing, width: w.half - 0.004, height: w.h, bus: 'indoor', leaf: 0.03, size: 0.45 });
        interactions.add(d);
        return d;
      };
      return [leaf('a'), leaf('b')];
    };
    this.doors = Object.fromEntries(DEEP_WAYS.map((id) => [id, pair(id)])) as unknown as Record<DeepWay, readonly [Door, Door]>;
    // Neither of the two ever goes alone.
    events.on('door:moved', ({ id, open, byPlayer }) => { const w = DEEP_WAYS.find((d) => id === `lab:${d}`); if (w) for (const d of this.doors[w]) d.move(open, byPlayer, false); });

    // --- what turns
    const turns = (name: string, axis: 'face' | 'side', yaw: number): Part => { const p: Part = { mesh: part(name), axis: axis === 'face' ? new Vector3(Math.sin(yaw), 0, Math.cos(yaw)) : new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), angle: 0, goal: 0 }; this.turning.push(p); return p; };
    this.fuelWheel = turns('fuel', 'face', Math.PI / 2);
    this.wheels = WHEELS.map((w, i) => turns(`wheel_${i}`, 'face', w.yaw));
    this.levers = [0, 1, 2, 3, 4].map((i) => turns(`lever_${i}`, 'side', -Math.PI / 2));
    this.sluice = turns('sluice', 'side', Math.PI / 2);
    this.liftNeedle = turns('lift_needle', 'face', Math.PI / 2);
    this.meter = turns('meter_needle', 'face', Math.PI);
    this.seekers = SEEKERS.map((at, i) => ({ mesh: part(`seek_${i}`), axis: new Vector3(Math.sin(at.yaw), 0, Math.cos(at.yaw)), angle: 0, at }));
    part('finder').rotation.order = 'YXZ';
    for (let i = 0; i < 5; i++) for (const kind of ['cap', 'none']) evenly(part(`card_${i}_${kind}`));
    evenly(part('stray_card'));

    // --- what stands in the tank
    const t = AREAS.tank;
    this.surface = new Mesh(new PlaneGeometry(TANK.ledge - t.x0, t.z1 - t.z0).rotateX(-Math.PI / 2), createTankWater());
    this.surface.position.set((TANK.ledge + t.x0) / 2, this.sunk, (t.z0 + t.z1) / 2);
    this.surface.renderOrder = 1;
    this.steps = new Mesh(prints(wet()), createMessageMaterial(foot(), 'pencil', false));
    this.steps.renderOrder = 1;

    // --- and what can be used
    const thing = (x: number, y: number, z: number, size: number, label: () => StringId | null, use: () => void): void => interactions.add({ position: new Vector3(x, LAB_Y + y, z), size, label, use });
    thing(FUEL.x + 0.2, FUEL.y + PIT, FUEL.z, 0.2, () => (this.fuel ? null : 'turn'), () => this.feed());
    for (let i = 0; i < 5; i++) thing(BOARD.x - 0.2, PIT + BOARD.y, BOARD.z + (i - 2) * BOARD.step, 0.1, () => (this.power || this.held?.i === i ? null : 'turnOn'), () => this.close(i));
    WHEELS.forEach((w, i) => thing(w.x, w.y, w.z + Math.cos(w.yaw) * 0.2, 0.22, () => (this.power && this.water === i && this.sunk <= LEVELS[i]! + 0.02 ? 'turn' : null), () => this.drain(i)));
    thing(SLUICE.x + 0.2, SLUICE.y, SLUICE.z, 0.16, () => (this.water === 3 && !this.clubs ? 'turnOn' : null), () => this.second());
    thing(AREAS.nave.x0 + 0.04, PIT + 1.25, WAYS.lift.z - 1.12, 0.12, () => 'push', () => this.call());
    thing(-12.72, PIT + 0.9, 25.55, 0.2, () => (this.power && this.tape < 0 ? 'play' : null), () => { this.tape = 0; this.at('switch', -12.72, 0.9, 25.55, 0.6); });
    for (let i = 0; i < 5; i++) thing(DEAL.x, PIT + DEAL.y, DEAL.z + (i - 2) * DEAL.step, 0.1, () => (this.dealt < 3 && !this.cards ? 'turnOver' : null), () => { this.cards = { pick: i, since: 0, round: this.dealt, heard: 0 }; });
    for (const [x, y, z, lines] of [[-41.4, 0.8, AREAS.plant.z0 + 0.46, ENGINE_LINES], [-13.02, 0.8, 24.85, SEARCH_LINES], [-29.4, 0.8, AREAS.test.z1 - 0.52, FIFTH_LINES], [-24.2, 0.8, AREAS.fifth.z1 - 0.52, DAYS_LINES]] as const) thing(x, PIT + y, z, 0.18, () => 'read', () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 }); events.emit('letter:read', { lines: [...lines], id: 'note' }); });

    const chair = seat(events, HUSH, new Vector3(SEAT.x, FLOOR + 0.45, SEAT.z), Math.PI, FLOOR, 0.4), bunk = seat(events, 'lab_fifth', new Vector3(AREAS.fifth.x1 - 0.55, FLOOR + 0.49, 36.6), Math.PI / 2, FLOOR, 0.45);
    this.stations = [chair, bunk];
    for (const st of this.stations) interactions.add(st);
    this.reset();
  }

  /** What there is that did not come with the model. */
  get extras(): readonly { room: AreaId; mesh: Mesh }[] { return [{ room: 'tank', mesh: this.surface }, { room: 'nave', mesh: this.steps }]; }
  /** Whether one can see through a way at all. */
  ajar(id: string): boolean { const d = (this.doors as Partial<Record<string, readonly [Door, Door]>>)[id]; return !d || d[0].amount > 0 || d[1].amount > 0; }

  /** Whether its leaves are on their way. */
  moves(id: DeepWay): boolean { const [a, b] = this.doors[id]; return (a.amount > 0 && a.amount < 1) || (b.amount > 0 && b.amount < 1) || a.isOpen !== a.amount > 0; }

  // -------------------------------------------------------------- kept, and put back

  save(into: Record<string, number>): void {
    Object.assign(into, { 'lab:fuel': +this.fuel, 'lab:power': +this.power, 'lab:water': this.water, 'lab:clubs': +this.clubs, 'lab:hearts': +this.hearts, 'lab:deal': +this.armed, 'lab:stray': +this.stray });
    for (const id of DEEP_WAYS) into[`lab:door:${id}`] = this.doors[id][0].state;
  }
  /** `over`: from when there was nothing further down, or from after it: whatever was to be done has been. */
  restore(from: Readonly<Record<string, number>>, over: boolean): void {
    this.reset();
    const had = (k: string): boolean => over || from[`lab:${k}`] === 1;
    this.fuel = had('fuel');
    this.power = had('power');
    this.water = over ? 3 : (from['lab:water'] ?? 0);
    this.clubs = had('clubs');
    this.hearts = had('hearts');
    this.armed = had('deal');
    this.dealt = this.armed ? 3 : 0;
    this.stray = from['lab:stray'] === 1;
    this.settle();
    for (const id of DEEP_WAYS) for (const d of this.doors[id]) if (!d.lock) d.set(from[`lab:door:${id}`] ?? 0);
  }
  reset(): void {
    this.fuel = this.power = this.clubs = this.hearts = this.armed = this.stray = false;
    this.water = this.dealt = this.among = this.drawer = this.pointed = 0;
    this.quiet = this.cards = this.lift = this.held = null;
    this.tape = -1;
    this.liftAt = 5;
    this.yaw = 0.7;
    this.settle();
  }
  /** Everything where it belongs, as things stand. */
  private settle(): void {
    const { part } = this;
    this.spin = this.fuel ? S.starts : 0;
    this.lit = this.power ? 99 : -1;
    this.opened = this.armed ? 99 : -1;
    this.light.tubes = this.power ? 1 : 0;
    this.light.fifth = this.armed ? 1 : 0;
    this.light.hush = 1;
    this.drawer = this.stray ? 1 : 0;
    this.dip = this.power ? 0 : 0.32;
    for (const p of this.turning) p.angle = p.goal = 0;
    this.fuelWheel.angle = this.fuelWheel.goal = this.fuel ? 14 : 0;
    this.wheels.forEach((w, i) => { w.angle = w.goal = this.water > i ? 14 : 0; });
    this.levers.forEach((l, i) => { l.angle = l.goal = this.throwOf(this.power && i === 4); });
    this.sluice.angle = this.sluice.goal = this.throwOf(this.clubs);
    this.liftNeedle.angle = this.liftNeedle.goal = this.dial(this.liftAt);
    this.meter.angle = this.meter.goal = 1.02;
    this.sunk = LEVELS[this.water]!;
    this.surface.position.y = this.sunk;
    this.surface.visible = this.water < 3;
    this.steps.visible = this.clubs;
    part('chair_after').visible = this.hearts;
    for (const s of SUITS) part(`far_${s}`).visible = s === 'diamonds' ? this.power : s === 'clubs' ? this.clubs : s === 'hearts' ? this.hearts : false;
    for (let i = 0; i < 5; i++) this.card(i, 0, false);
    this.fence();
    this.slide(this.armed ? 1 : 0);
    this.pull();
    for (const id of DEEP_WAYS) for (const d of this.doors[id]) { d.set(0); d.lock = SHUT.includes(id) && !this.free(id) ? this.bolt(id) : null; }
    this.pose();
  }
  private free(id: DeepWay): boolean { return id === 'test' ? this.clubs && this.hearts : this.power; }
  private bolt(id: DeepWay): Door['lock'] {
    const w = WAYS[id];
    return { label: () => 'attempt', use: () => { this.at('locked', w.x, 1.2, w.z, 1, 0.6, 2.4); this.s.events.emit('door:tried', { id: `lab:${id}` }); return false; } };
  }
  private unbolt(id: DeepWay, delay = 0): void {
    const [a, b] = this.doors[id], w = WAYS[id];
    if (!a.lock) return;
    a.lock = b.lock = null;
    this.at('unlock', w.x, 1, w.z, 1, 0.6, 9, delay);
    a.move(true, false);
  }

  // -------------------------------------------------------------- sounds

  private at(id: SoundId, x: number, y: number, z: number, volume: number, rate = 1, near = 2.5, delay = 0): void { this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x, y: FLOOR + y, z }, volume, rate, near, echo: 0.6, delay }); }
  /** Somewhere behind whoever is there, `far` metres off and so much to one side: where nobody is. */
  private behind(id: SoundId, v: Visitor, far: number, volume: number, rate = 1, aside = 0, echo = 0): void {
    const l = Math.hypot(v.forward.x, v.forward.z) || 1, x = v.forward.x / l, z = v.forward.z / l;
    this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x: v.eye.x - x * far - z * aside, y: v.eye.y - (id.startsWith('step') ? 1.1 : 0), z: v.eye.z - z * far + x * aside }, volume, rate, near: 1.2, echo });
  }

  /** While somebody is down here. */
  enter(): void {
    const { audio } = this.s;
    this.engine = audio.play('turbine', { bus: 'indoor', group: 'ambience', loop: true, position: { x: ENGINE.x, y: FLOOR + 1, z: ENGINE.z }, volume: 0, near: 3.4, rate: 1, echo: 0.3 });
    this.pouring = audio.play('pour', { bus: 'indoor', group: 'effects', loop: true, position: { x: -60, y: FLOOR - 2, z: 21 }, volume: 0, near: 5, echo: 0.5 });
  }
  exit(): void { this.engine?.stop(0.3); this.pouring?.stop(0.3); this.engine = this.pouring = null; this.quiet = null; this.light.hush = 1; }

  // -------------------------------------------------------------- ♦

  private throwOf(up: boolean): number { return up ? -0.62 : 0.62; }
  private feed(): void {
    this.fuel = true;
    this.fuelWheel.goal = 14;
    this.at('valve', FUEL.x, FUEL.y, FUEL.z, 0.8);
    this.at('far_metal', ENGINE.x, 1, ENGINE.z, 0.5, 1.3, 3, 1.6);
  }
  private close(i: number): void {
    const z = BOARD.z + (i - 2) * BOARD.step;
    if (this.held) this.fall(false);
    this.levers[i]!.goal = this.throwOf(true);
    this.at('switch', BOARD.x, BOARD.y, z, 1, 0.6);
    // Without the engine there is nothing to hold it.
    this.held = { i, left: this.spin < S.starts ? 0.5 : i < 4 ? S.holds[i]! : Infinity };
    if (this.held.left !== Infinity) return;
    this.held = null;
    this.power = true;
    this.lit = 0;
    this.s.events.emit('horror:started', { id: 'lab_power' });
  }
  private fall(heavy = true): void {
    if (!this.held) return;
    const { i } = this.held, z = BOARD.z + (i - 2) * BOARD.step;
    this.levers[i]!.goal = this.throwOf(false);
    this.held = null;
    if (heavy) this.lost(i);
    this.at('clank', BOARD.x, BOARD.y, z, heavy ? 0.9 : 0.4, 0.7);
  }
  /** What it has to say about one that would not stay: where it comes from, or that there is another. */
  private lost(i: number): void {
    if (this.spin >= S.starts) {
      this.dropped.add(i);
      if (this.dropped.size >= S.enough) this.say('labFalls');
      return;
    }
    if (this.fuel) return;
    // It would, if it could. First the engine, and then what it is waiting for, over there.
    this.kick = 1;
    this.at('far_metal', ENGINE.x, 1, ENGINE.z, 0.8, 0.9, 4, 0.25);
    this.at('valve', FUEL.x, FUEL.y, FUEL.z, 0.7, 1.3, 4, 1.1);
    this.say('labIdle');
  }
  private burn(dt: number): void {
    const { light, spin } = this;
    if (this.fuel) this.spin = Math.min(S.starts, spin + dt);
    this.part('rotor').rotation.x += dt * (17 * (this.spin / S.starts) ** 2 + 2.4 * this.kick);
    this.kick = Math.max(0, this.kick - dt / 1.2);
    this.engine?.setVolume(this.fuel ? 0.55 * (this.spin / S.starts) : 0, 0.2);
    if (this.held && (this.held.left -= dt) <= 0) this.fall();
    if (this.power) {
      const before = this.lit;
      this.lit += dt;
      for (const [when] of S.light) if (before < when && this.lit >= when) for (const x of [-46.6, -37.4]) this.at('switch', x, 5.4, 23.6, 0.9, 0.45, 8);
      if (before < 3.4 && this.lit >= 3.4) this.lamp('diamonds');
      if (before < 4.4 && this.lit >= 4.4) { this.unbolt('tank'); this.unbolt('stacks', 0.8); }
    }
    const steady = this.power ? S.light.reduce((k, [when, much]) => (this.lit >= when ? much : k), 0) : this.held && this.spin >= S.starts ? 0.42 : 0;
    // One that is not going to last says so.
    this.flicker += dt * 11;
    const shaky = this.held && !comfort.noFlashes ? 0.75 + 0.25 * Math.sin(this.flicker * 2.7) * Math.sin(this.flicker * 7.1) : 1;
    light.tubes = damp(light.tubes, steady * shaky, comfort.noFlashes ? 1.6 : steady > light.tubes ? 9 : 14, dt);
  }
  private lamp(suit: Suit): void {
    const w = WAYS.nave;
    this.part(`far_${suit}`).visible = true;
    this.at('switch', w.x - 0.2, 2.7, w.z, 0.9, 0.8, 5);
    this.onLamp(suit);
  }

  // -------------------------------------------------------------- the needles

  private seek(dt: number, v: Visitor): void {
    const F = S.finder, l = Math.hypot(v.forward.x, v.forward.z) || 1;
    // Not quite at them. At what they have their back to.
    const x = v.feet.x - (v.forward.x / l) * F.behind, z = v.feet.z - (v.forward.z / l) * F.behind, y = v.feet.y - LAB_Y + 1.35;
    const finder = this.part('finder'), dx = x - FINDER.x, dz = z - FINDER.z, awake = this.power && this.lit > 2.9, level = Math.max(0.7, Math.hypot(dx, dz));
    if (awake) {
      const since = this.lit - 2.9, to = Math.atan2(dx, dz);
      if (since < F.sweeps) {
        const before = Math.floor(since * 1.4);
        this.yaw += dt * 2.6 * Math.sin((Math.PI * since) / F.sweeps);
        if (Math.floor((since + dt) * 1.4) !== before) this.at('tick', FINDER.x, 3.4, FINDER.z, 0.7, 0.6, 5);
      } else {
        const gap = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw));
        this.yaw += gap * (1 - Math.exp(-F.follows * dt));
        const seen = Math.abs(gap) < 0.12 && areaAt(v.feet.x, v.feet.z) === 'nave' && this.me.set(FINDER.x, LAB_Y + FINDER.y, FINDER.z).sub(v.eye).normalize().dot(v.forward) > 0.86;
        this.pointed = seen ? this.pointed + dt : 0;
        if (this.pointed > F.seen) this.say('labPoints');
      }
      this.dip = damp(this.dip, Math.max(-0.5, Math.min(0.85, Math.atan2(FINDER.y - y, level))), 2.4, dt);
    }
    finder.rotation.y = this.yaw;
    finder.rotation.x = this.dip;
    for (const n of this.seekers) {
      const right = (x - n.at.x) * Math.cos(n.at.yaw) - (z - n.at.z) * Math.sin(n.at.yaw), up = y - n.at.y;
      let goal = awake ? Math.atan2(-right, Math.abs(right) < 0.2 && Math.abs(up) < 0.2 ? 0.2 : up) : Math.PI;
      goal = n.angle + Math.atan2(Math.sin(goal - n.angle), Math.cos(goal - n.angle));
      n.angle = damp(n.angle, goal, awake ? 3.2 : 1.2, dt);
      n.mesh.quaternion.setFromAxisAngle(n.axis, n.angle);
    }
  }

  // -------------------------------------------------------------- ♣

  private drain(i: number): void {
    const w = WHEELS[i]!;
    this.water = i + 1;
    this.wheels[i]!.goal = 14;
    this.at('valve', w.x, w.y - PIT, w.z, 0.9, 0.9);
    this.at('far_metal', -60, -2, 21, 0.8, 0.7, 6, 0.9);
  }
  private sink(dt: number): void {
    const goal = LEVELS[this.water]!, from = LEVELS[Math.max(0, this.water - 1)]!, moving = this.sunk > goal + 1e-4;
    if (moving) {
      this.sunk = Math.max(goal, this.sunk - (dt * (from - goal)) / S.sinks);
      this.surface.position.y = this.sunk;
      if (this.sunk <= goal + 1e-4) { this.surface.visible = this.water < 3; this.fence(); if (this.water === 3) this.at('intake', -58, -3.4, 23.6, 0.9, 0.5, 5); }
    }
    this.pouring?.setVolume(moving ? 0.8 * smoothstep(0, 0.12, (this.sunk - goal) / Math.max(0.01, from - goal)) : 0, 0.3);
  }
  /** As far as one can go down: not into the water. */
  private fence(): void {
    const { physics } = this.s;
    if (this.shore) { physics.remove(this.shore); this.shore = null; }
    // The one before holds until the water has gone.
    const k = this.sunk > LEVELS[this.water]! + 1e-3 ? this.water - 1 : this.water, x = SHORES[k];
    if (x !== undefined) this.shore = physics.addBox(x, FLOOR - 0.5, (TANK.z + AREAS.tank.z1) / 2, 0.06, 2.6, (AREAS.tank.z1 - TANK.z) / 2);
  }
  private second(): void {
    this.clubs = true;
    this.sluice.goal = this.throwOf(true);
    this.at('switch', SLUICE.x, SLUICE.y - PIT, SLUICE.z, 1, 0.6);
    this.lamp('clubs');
    // Up there, meanwhile, somebody has come out of here with their feet wet.
    this.steps.visible = true;
    for (let i = 0; i < 6; i++) this.at('step_water', TANK.ledge + 0.3 + i * 0.5, 0.1, 27.4 - i * 0.7, 0.5 - i * 0.05, 0.92, 3, 3.2 + i * 0.62);
    this.further();
  }
  private further(): void { if (this.clubs && this.hearts) this.unbolt('test', 2.4); }

  // -------------------------------------------------------------- ♥

  private hush(dt: number, v: Visitor): void {
    const H = S.hush, sat = v.station === HUSH, [a, b] = this.doors.hush;
    if (sat && !this.hearts && !this.quiet) {
      this.quiet = { calm: -2.6, all: 0, step: 0 };
      this.looked.copy(v.forward);
      a.move(false, false); b.move(false, false, false);
    }
    const q = this.quiet;
    if (!q) { this.light.hush = damp(this.light.hush, 1, 1.5, dt); this.meter.goal = 1.02; return; }
    if (!sat) {
      // They would not wait. It is all as it was, and so is whatever it was.
      this.quiet = null;
      a.move(true, false);
      return;
    }
    const turned = this.looked.angleTo(v.forward) / Math.max(dt, 1e-3);
    this.looked.copy(v.forward);
    q.all += dt;
    this.light.hush = damp(this.light.hush, H.dark, 0.7, dt);
    if (turned > H.moves && q.calm > 0) {
      // Whatever was coming stops as well.
      this.meter.goal = Math.max(-1.02, 0.7 - turned * 1.4);
      const lost = Math.max(0, q.calm - H.loses * dt * 3);
      q.calm = lost;
    } else {
      q.calm += dt;
      this.meter.goal = Math.min(1.02, this.meter.goal + dt * 1.4);
    }
    const beats: readonly (readonly [number, () => void])[] = [
      [3, () => this.s.audio.play('breath', { bus: 'player', volume: 0.35, echo: 0 })],
      [6.5, () => this.behind('step_tile', v, 3, 0.34, 0.86, 0.5)], [7.3, () => this.behind('step_tile', v, 2.7, 0.34, 0.82, 0.3)],
      [11, () => this.behind('step_tile', v, 2.1, 0.44, 0.86, -0.2)], [11.7, () => this.behind('step_tile', v, 1.8, 0.44, 0.82, 0)],
      [15, () => this.behind('scrape', v, 1.6, 0.5, 0.9)], [16.4, () => this.behind('cloth', v, 1.5, 0.7)],
      [19.5, () => this.behind('breath', v, 0.6, 0.6, 0.86, 0.25)], [22.6, () => this.behind('jingle', v, 0.45, 0.5, 1.12, -0.3)],
    ];
    const next = beats[q.step];
    // It is on the dial as well: somebody has moved, and it was not them.
    if (next && q.calm >= next[0]) { q.step++; next[1](); this.meter.goal = q.step > 1 ? 0.1 - 0.16 * q.step : 0.8; }
    if (q.calm < H.still && q.all < H.most) return;
    this.quiet = null;
    this.hearts = true;
    this.part('chair_after').visible = true;
    this.lamp('hearts');
    a.move(true, false);
    this.further();
  }

  // -------------------------------------------------------------- the cards, and what was got ready

  /** `k` from 0, on its face, to 1, turned over. */
  private card(i: number, k: number, cap: boolean): void {
    for (const kind of ['cap', 'none'] as const) {
      const m = this.part(`card_${i}_${kind}`);
      m.visible = (kind === 'cap') === cap;
      m.rotation.z = Math.PI * k;
      m.position.y = PIT + DEAL.y - 0.034 + Math.sin(Math.PI * k) * 0.075;
    }
  }
  private deal(dt: number): void {
    const c = this.cards, D = S.deal;
    if (c) {
      c.since += dt;
      const back = c.round < 2 ? smoothstep(D.stays, D.stays + D.turns, c.since) : 0;
      let turned = 0;
      for (let i = 0, n = 0; i < 5; i++) {
        const mine = i === c.pick, from = mine ? 0 : D.others + D.apart * n++, k = smoothstep(from, from + D.turns, c.since);
        if (c.since >= from) turned++;
        this.card(i, k * (1 - back), mine || c.round === 2);
      }
      if (turned > c.heard) { c.heard = turned; this.at('snap', DEAL.x, DEAL.y, DEAL.z, 0.35, 1.3 - 0.05 * turned, 1.4); }
      if (c.since > D.stays + D.turns + 0.25) {
        this.dealt++;
        this.cards = null;
        if (this.dealt === 2) this.say('labSame');
        if (this.dealt === 3) this.opened = 0;
      }
    }
    if (this.opened < 0) return;
    const before = this.opened, fifth = WAYS.fifth;
    this.opened += dt;
    if (before < 1 && this.opened >= 1) this.at('switch', -24.6, 2.8, 36.9, 1, 0.5, 6);
    this.light.fifth = this.opened > 1 ? damp(this.light.fifth, 1, comfort.noFlashes ? 1.6 : 9, dt) : 0;
    if (before < 2.6 && this.opened >= 2.6) this.at('bus_doors', fifth.x, 1.3, fifth.z, 0.9, 1.1, 4);
    if (this.opened < 4) this.slide(smoothstep(2.6, 3.5, this.opened));
    if (!this.armed && this.opened >= 5) {
      this.armed = true;
      // A long way up something has begun to look for somebody again.
      this.at('servo', -33.5, 9, 6, 0.9, 0.7, 14);
      this.onArmed();
    }
  }
  private slide(k: number): void {
    const { physics } = this.s, w = WAYS.fifth;
    for (const n of ['fifth_slide', 'fifth_glass']) this.part(n).position.z = w.z - 0.45 + 1.03 * k;
    if (k > 0.5) { if (this.door) { physics.remove(this.door); this.door = null; } } else this.door ??= physics.addBox(w.x + 0.05, FLOOR + 1.35, w.z - 0.98, 0.05, 1.35, 0.55);
  }

  // -------------------------------------------------------------- what else happens there

  /** Which angle stands for a floor: the first is on the left. */
  private dial(n: number): number { return Math.PI * (0.335 - (0.67 * (n - 1)) / 4); }
  private call(): void {
    this.at('switch', AREAS.nave.x0, 1.25, WAYS.lift.z - 1.12, 0.6, 1.2, 1.5);
    if (!this.power || this.lift) return;
    const last = this.armed;
    this.lift = { at: this.liftAt, goal: last ? 2.15 : 3, wait: S.lift.waits, knocks: 0, last };
    this.at('clank', AREAS.lift.x0 + 1, -9, WAYS.lift.z, 0.9, 0.5, 6, 0.8);
  }
  /** It comes as far as it comes. */
  private rise(dt: number): void {
    const l = this.lift, li = WAYS.lift, x = AREAS.lift.x0 + 1;
    if (l) {
      const before = l.at, k = dt / S.lift.each;
      if (Math.abs(l.at - l.goal) > k) {
        l.at += Math.sign(l.goal - l.at) * k;
        if (Math.floor(before) !== Math.floor(l.at)) this.at('far_metal', x, -3 * l.at, li.z, 0.6, 0.9, 6);
      } else {
        l.at = l.goal;
        if (l.goal === 5) { this.lift = null; this.liftAt = 5; return; }
        if (l.wait === S.lift.waits) this.at('far_thud', x, l.last ? -1.5 : -5, li.z, 1, 0.8, 6);
        l.wait -= dt;
        // From just under the floor. Whoever it is, is polite.
        if (l.last && !l.knocks && l.wait < 1.9) { l.knocks = 1; this.at('knock', x, -0.6, li.z, 1, 0.8, 4); l.wait = 4; }
        if (l.wait <= 0) l.goal = 5;
      }
      this.liftAt = l.at;
    }
    this.liftNeedle.goal = this.dial(this.liftAt);
  }
  private files(dt: number, v: Visitor): void {
    const st = areaAt(v.feet.x, v.feet.z), home = this.part('stray').position;
    if (st === 'stacks' && this.power) this.among += dt;
    if (!this.stray && this.among > S.stray.after && Math.hypot(home.x - v.feet.x, home.z - v.feet.z) > S.stray.far && this.me.set(home.x, LAB_Y + home.y, home.z).sub(v.eye).normalize().dot(v.forward) < 0.2) { this.stray = true; this.at('scrape', home.x, 0.9, home.z, 0.5, 1.5, 1.8); }
    if (this.stray && this.drawer < 1) { this.drawer = Math.min(1, this.drawer + dt * 1.6); this.pull(); }
    if (this.tape < 0) return;
    const before = this.tape, on = (t: number, f: () => void): void => { if (before < t && this.tape >= t) f(); };
    this.tape += dt;
    on(0.3, () => this.at('static', -12.72, 0.9, 25.55, 0.35, 0.8, 1.2));
    on(2.1, () => this.at('word', -12.72, 0.9, 25.55, 0.6, 0.9, 1.4));
    on(4, () => this.at('snap', -12.72, 0.9, 25.55, 0.7, 0.92, 1.4));
    on(5, () => this.at('switch', -12.72, 0.9, 25.55, 0.6, 1.1, 1.4));
    // And that one is not on the tape.
    on(7.2, () => { if (st === 'stacks' || st === 'map') this.behind('snap', v, 1.6, 0.8, 0.92, 0.3, 0.4); });
    if (this.tape > 9) this.tape = -1;
  }
  private pull(): void { const k = 0.42 * smoothstep(0, 1, this.drawer), home = 25.28 + 0.299; this.part('stray').position.z = home + k; this.part('stray_card').position.z = k; this.part('stray_card').visible = this.drawer > 0; }

  private pose(): void { for (const p of this.turning) p.mesh.quaternion.setFromAxisAngle(p.axis, p.angle); }

  attend(dt: number, v: Visitor): void {
    this.burn(dt);
    this.sink(dt);
    this.seek(dt, v);
    this.hush(dt, v);
    this.deal(dt);
    this.rise(dt);
    this.files(dt, v);
    if (areaAt(v.feet.x, v.feet.z) === 'fifth') this.say('labNever');
    // By hand, or by a spring.
    for (const p of this.turning) p.angle = damp(p.angle, p.goal, p.goal > 2 ? 1.4 : p === this.liftNeedle || p === this.meter ? 7 : 16, dt);
    this.pose();
    const m = this.surface.material as ShaderMaterial;
    m.uniforms.uLight!.value = this.light.tubes;
    m.uniforms.uStir!.value = damp(m.uniforms.uStir!.value as number, this.sunk > LEVELS[this.water]! + 1e-3 ? 1 : 0, 1.2, dt);
  }
  update(dt: number, player: Vector3): void { for (const id of DEEP_WAYS) for (const d of this.doors[id]) d.update(dt, player); }
}

/** What lay on its face when the light was worked out gets as much of it on that side as on the other. */
const evenly = (m: Mesh): void => {
  const g = (m.geometry = m.geometry.clone()), light = g.getAttribute('_light');
  let best = 0;
  const sum = (i: number): number => light.getX(i) + light.getY(i) + light.getZ(i) + light.getW(i);
  for (let i = 1; i < light.count; i++) if (sum(i) > sum(best)) best = i;
  for (let i = 0; i < light.count; i++) light.setXYZW(i, light.getX(best), light.getY(best), light.getZ(best), light.getW(best));
};

/** Out of the water, along the ledge, through the door, and as far as under the needle. */
const wet = (): Print[] => {
  const way: readonly (readonly [number, number])[] = [[TANK.ledge - 0.5, 27.9], [TANK.ledge + 0.7, 27.4], [-52.3, 24.6], [-52.1, 21.2], [-50, 21], [-46.2, 22.2], [FINDER.x - 0.4, FINDER.z - 0.1]], out: Print[] = [];
  let rest = 0;
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1]!, [bx, bz] = way[i]!, long = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
    for (; rest < long; rest += 0.62) { const k = rest / long, left = out.length % 2 === 0, s = left ? 0.09 : -0.09, x = ax + (bx - ax) * k + Math.cos(yaw) * s, z = az + (bz - az) * k - Math.sin(yaw) * s; out.push({ x, z, y: areaAt(x, z) === 'tank' ? tankAt(x, z) : PIT, yaw, left }); }
    rest -= long;
  }
  return out;
};
