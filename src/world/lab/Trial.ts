import type { Collider } from '@dimforge/rapier3d-compat';
import { Vector3, type Mesh } from 'three';
import type { SoundId } from '../../audio/library.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { BOOTH_LINES, DROP_LINES, LETTERS, LONG_LINES, WORK_LINES, type StringId } from '../../config/strings.ts';
import type { LineId } from '../../config/voice.ts';
import { damp, smoothstep } from '../../core/math.ts';
import { Station, seat } from '../../interactions/Station.ts';
import { Door } from '../hills/Door.ts';
import { AREAS, FLOODS, FRONT, LAB_Y, LONE, LONG, PIT, STOOD, TOWER, WATCHERS, WAYS, areaAt, inSight, type Way } from './layout.ts';
import type { SearchServices, Visitor } from './Search.ts';

const T = CONFIG.trial, FLOOR = LAB_Y + PIT, BALL = 0.11;
const PAIRS = ['trial', 'drop', 'work', 'long'] as const;
type Pair = (typeof PAIRS)[number];
/** Which way they go when nobody pushes them: 1 towards +x or +z. */
const OPENS: Readonly<Record<Pair, 1 | -1>> = { trial: 1, drop: 1, work: 1, long: -1 };
export const OWN_WAYS = ['cloak', 'booth', 'nest', 'still', ...PAIRS] as const;
/** The three that were tried here: something that falls, somewhere far, somebody looking. */
export const TRIED = ['drop', 'long', 'stood'] as const;
export type Tried = (typeof TRIED)[number];

/**
 * Behind the cell that was got ready and never used. It says so, and yet all of this was made to be tried on one, and
 * has been worn by one. There is one rule to find out, and everything here keeps to it: nothing moves while whoever
 * is here is looking. Who it was all for is nowhere said.
 */
export class Trial {
  readonly pairs: Readonly<Record<Pair, readonly [Door, Door]>>;
  /** One without a handle, one that is locked, and the front door of a house. */
  readonly own: Door;
  readonly booth: Door;
  readonly front: Door;
  readonly stations: readonly Station[];
  /** Lamps never go out here. The tubes; what was hung up for a day; behind the glass. */
  readonly light: { tubes: number; floods: number; booth: number } = { tubes: 1, floods: 0, booth: T.booth.dim };
  readonly done: Record<Tried, boolean> = { drop: false, long: false, stood: false };
  /** Somebody has been as far in as it goes. From then on it is over, whatever else has been left. */
  over = false;
  onOver: () => void = () => {};
  say: (line: LineId) => void = () => {};
  /** The cell before all this stands open. */
  free: () => boolean = () => false;

  private readonly s: SearchServices;
  private readonly part: (name: string) => Mesh;
  private readonly eye = new Vector3();
  private readonly forward = new Vector3(0, 0, -1);
  private readonly to = new Vector3();
  /** Which ball, how high, how fast, and for how long it has been left hanging, or lying. */
  private ball = 0;
  private high: number = TOWER.y;
  private speed = 0;
  private loose = false;
  private hung = 0;
  private waits = 0;
  private lying = -1;
  private pulled = 0;
  /** How much further off the end is than where it was built, how often it has been so, and how far its door is open. */
  private far = 0;
  private again = 0;
  private wide = 0;
  private was = Number.NaN;
  private readonly ends: Collider[] = [];
  private leaf: Collider | null = null;
  /** How far each of the five has turned; how many are to; since when nobody has looked at the next. */
  private readonly turned: number[] = WATCHERS.map(() => 0);
  private turns = 0;
  private unseen = 0;
  /** Since all three were done. */
  private since = -1;
  private seen = 0;
  /** The seat that hangs: where it is in going to and fro, how widely; and the ball that comes along. */
  private phase = 0;
  private swings: number = T.lone.wide;
  private creaks = 0;
  private readonly rolls = new Vector3();
  private readonly under = new Vector3();
  private slept = 0;

  constructor(part: (name: string) => Mesh, s: SearchServices) {
    this.s = s;
    this.part = part;
    const { interactions, events, physics, audio } = s;
    const leaf = (id: Pair, n: 'a' | 'b'): Door => {
      const w: Way = WAYS[id], a = n === 'a', along = w.across === 'x' ? { x: 0, z: a ? -1 : 1 } : { x: a ? 1 : -1, z: 0 };
      const d = new Door(part(`leaf_${id}_${n}`), physics, audio, events, { id: `lab:${id}`, along, swing: -OPENS[id] * (a ? 1.5 : -1.5), width: w.half - 0.004, height: w.h, bus: 'indoor', leaf: 0.03, size: 0.45 });
      interactions.add(d);
      return d;
    };
    this.pairs = Object.fromEntries(PAIRS.map((id) => [id, [leaf(id, 'a'), leaf(id, 'b')] as const])) as unknown as Record<Pair, readonly [Door, Door]>;
    events.on('door:moved', ({ id, open, byPlayer }) => { const w = PAIRS.find((d) => id === `lab:${d}`); if (w) for (const d of this.pairs[w]) d.move(open, byPlayer, false); });
    const one = (name: string, id: string, swing: number, width: number, height: number): Door => { const d = new Door(part(name), physics, audio, events, { id: `lab:${id}`, along: { x: -1, z: 0 }, swing, width, height, bus: 'indoor', leaf: 0.016, size: 0.45 }); interactions.add(d); return d; };
    this.own = one('leaf_cloak', 'cloak', 1.5, 0.976, 2.08);
    this.booth = one('leaf_booth', 'booth', 1.5, 0.976, 2.08);
    this.front = one('front', 'front', 1.45, 0.99, 2.03);

    const thing = (x: number, y: number, z: number, size: number, label: () => StringId | null, use: () => void): void => interactions.add({ position: new Vector3(x, FLOOR + y, z), size, label, use });
    const { lever } = TOWER;
    thing(lever.x + 0.1, lever.y, lever.z, 0.16, () => (this.loose || this.lying >= 0 || this.ball > 2 ? null : 'turnOn'), () => this.release());
    thing(-10, 1.6, AREAS.work.z1 - 0.06, 0.34, () => (part('viewer_on').visible ? 'turnOff' : 'turnOn'), () => { const m = part('viewer_on'); m.visible = !m.visible; this.at('switch', -10, 1.6, AREAS.work.z1, 0.6, 1.2, 1.6); });
    for (const [x, y, z, lines] of [[-17.62, 0.8, AREAS.booth.z1 - 0.47, BOOTH_LINES], [-11.1, 0.8, AREAS.drop.z1 - 0.22, DROP_LINES], [-6.35, 0.8, AREAS.work.z1 - 0.52, WORK_LINES], [-38, 0.8, AREAS.long.z0 + 0.22, LONG_LINES], [-21.5, 0.4, 64.6, LETTERS.bare]] as const) thing(x, y, z, 0.18, () => 'read', () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 }); events.emit('letter:read', { lines: [...lines], id: 'note' }); });

    const stood = seat(events, 'lab_stood', new Vector3(STOOD.x, FLOOR + 0.45, STOOD.z), 0, FLOOR, 0.4), exam = seat(events, 'lab_exam', new Vector3(-9.7, FLOOR + 0.62, 59.3), -Math.PI / 2, FLOOR, 0.45), bed = seat(events, 'lab_nest', new Vector3(AREAS.nest.x0 + 0.5, FLOOR + 0.5, 67.4), -Math.PI / 2, FLOOR, 0.45);
    // Whoever sits on something that moves goes along with it, and not only their eyes.
    const eye = (out: Vector3): void => { const a = this.angle() * (comfort.stillCamera ? 0.25 : 1), r = LONE.y - T.lone.eye; out.set(LONE.x, FLOOR + LONE.y - r * Math.cos(a), LONE.z - r * Math.sin(a)); };
    const lone = new Station(events, { id: 'lab_lone', label: 'sit', target: new Vector3(LONE.x, FLOOR + 0.62, LONE.z), size: 0.36, exit: new Vector3(LONE.x, FLOOR, LONE.z + 0.95), yaw: Math.PI, pitch: -0.05, eye, seat: () => { eye(this.under); this.under.y -= CONFIG.yard.seat; return this.under; } });
    this.stations = [stood, exam, bed, lone];
    for (const st of this.stations) interactions.add(st);
    this.reset();
  }

  /** Whether one can see through a way at all. */
  ajar(id: string): boolean {
    if (id === 'cloak') return this.own.amount > 0;
    if (id === 'booth') return this.booth.amount > 0;
    if (id === 'nest') return this.front.amount > 0;
    if (id === 'still') return this.wide > 0;
    const d = (this.pairs as Partial<Record<string, readonly [Door, Door]>>)[id];
    return !d || d[0].amount > 0 || d[1].amount > 0;
  }
  get moving(): boolean { return [this.own, this.booth, this.front, ...Object.values(this.pairs).flat()].some((d) => (d.amount > 0 && d.amount < 1) || d.isOpen !== d.amount > 0) || (this.wide > 0 && this.wide < 1); }

  // -------------------------------------------------------------- kept, and put back

  save(into: Record<string, number>): void {
    Object.assign(into, { 'lab:trial': +this.over, 'lab:drop': this.ball, 'lab:long': +this.done.long, 'lab:stood': +this.done.stood, 'lab:own': this.own.state, 'lab:booth': this.booth.state, 'lab:front': this.front.state });
    for (const id of PAIRS) into[`lab:door:${id}`] = this.pairs[id][0].state;
  }
  /** Games from when there was nothing behind that cell had been through all there was. */
  restore(from: Readonly<Record<string, number>>, past: boolean): void {
    this.reset();
    this.over = past || (from['lab:trial'] ?? from['lab:deal']) === 1;
    this.ball = from['lab:drop'] ?? 0;
    this.done.drop = this.ball > 2;
    this.done.long = from['lab:long'] === 1;
    this.done.stood = from['lab:stood'] === 1;
    this.settle();
    this.own.set(from['lab:own'] ?? 0);
    if (!this.booth.lock) this.booth.set(from['lab:booth'] ?? 0);
    if (!this.front.lock) this.front.set(from['lab:front'] ?? 1);
    for (const id of PAIRS) for (const d of this.pairs[id]) d.set(from[`lab:door:${id}`] ?? 0);
  }
  reset(): void {
    this.over = false;
    for (const k of TRIED) this.done[k] = false;
    this.ball = 0;
    this.settle();
  }
  private settle(): void {
    const { part, done } = this;
    this.high = TOWER.y;
    this.speed = this.hung = this.pulled = this.far = this.again = this.unseen = this.seen = this.phase = this.creaks = this.slept = 0;
    this.loose = false;
    this.lying = -1;
    this.was = Number.NaN;
    this.swings = T.lone.wide;
    this.rolls.set(-74.1, 0, 56.6);
    this.wide = done.long ? 1 : 0;
    this.turns = done.stood ? WATCHERS.length : 0;
    this.turned.fill(done.stood ? 1 : 0);
    this.since = this.all ? 99 : -1;
    this.light.floods = this.all ? 1 : 0;
    this.light.booth = done.stood ? 1 : T.booth.dim;
    this.count();
    part('viewer_on').visible = false;
    part('gown_last').visible = this.over;
    for (const id of PAIRS) for (const d of this.pairs[id]) d.set(0);
    for (const d of [this.own, this.booth, this.front]) d.set(0);
    this.own.lock = { label: () => null, use: () => false };
    this.booth.lock = done.stood ? null : this.bolt(WAYS.booth.x, WAYS.booth.z, 'lab:booth');
    this.front.lock = this.all ? null : this.bolt(FRONT.x, FRONT.z, 'lab:front');
    if (this.all) this.front.set(1);
    this.stop();
    this.pose();
  }
  get all(): boolean { return TRIED.every((k) => this.done[k]); }
  private bolt(x: number, z: number, id: string): Door['lock'] { return { label: () => 'attempt', use: () => { this.at('locked', x, 1.1, z, 1, 0.8, 2.4); this.s.events.emit('door:tried', { id }); return false; } }; }
  private unbolt(d: Door, x: number, z: number): void { if (!d.lock) return; d.lock = null; this.at('unlock', x, 1, z, 1, 0.8, 8); }

  /** As many lamps as there is of it. */
  private count(): void { const n = TRIED.filter((k) => this.done[k]).length; for (let i = 0; i < 3; i++) this.part(`count_${i}`).visible = i < n; }
  private finish(what: Tried): void {
    if (this.done[what]) return;
    this.done[what] = true;
    this.count();
    this.at('switch', -16.6, 1.4, 56.9, 1, 0.7, 12);
    this.s.events.emit('horror:started', { id: `lab_${what}` });
    if (this.all) this.since = 0;
  }

  private at(id: SoundId, x: number, y: number, z: number, volume: number, rate = 1, near = 2.5, delay = 0): void { this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x, y: FLOOR + y, z }, volume, rate, near, echo: 0.6, delay }); }
  /** Whether they have it before their eyes: heights over the floor. What is only at the very edge counts as well. */
  private sees(x: number, y: number, z: number): boolean {
    this.to.set(x, FLOOR + y, z).sub(this.eye);
    return this.to.dot(this.forward) > T.edge * this.to.length() && inSight(this.eye.x, this.eye.z, x, z);
  }

  // -------------------------------------------------------------- what falls

  private release(): void {
    this.loose = true;
    this.speed = this.hung = this.waits = 0;
    this.pulled = 1;
    this.at('clank', TOWER.lever.x, TOWER.lever.y, TOWER.lever.z, 0.7, 1.1);
    this.at('snap', TOWER.x, TOWER.y, TOWER.z, 0.6, 1.4, 3, 0.12);
  }
  private drop(dt: number, here: boolean): void {
    this.pulled = Math.max(0, this.pulled - dt / 0.9);
    if (this.lying >= 0) {
      this.lying += dt;
      // The next one is put there, and nobody sees by whom.
      if (this.lying > T.drop.next && !this.sees(TOWER.x, TOWER.y, TOWER.z)) { this.lying = -1; this.ball++; this.high = TOWER.y; if (this.ball > 2) this.finish('drop'); else this.at('clank', TOWER.x, TOWER.y, TOWER.z, 0.5, 1.5, 3); }
    }
    if (!this.loose) return;
    this.waits += dt;
    if (here && this.sees(TOWER.x, this.high, TOWER.z)) {
      this.speed = 0;
      this.hung += dt;
      if (this.hung > T.drop.says) this.say('labWatched');
      return;
    }
    // Their eyes were on the lever. It waits until they have seen it hang there, for as long as that may reasonably take.
    if (!here || (this.hung < T.drop.shown && this.waits < T.drop.waits)) return;
    // Down; up; and nowhere at all.
    this.speed += 9.8 * dt;
    if (this.ball === 0) {
      this.high = Math.max(TOWER.tray + BALL, this.high - this.speed * dt);
      if (this.high <= TOWER.tray + BALL) this.rest('far_metal', TOWER.tray, 1.5);
    } else if (this.ball === 1) {
      this.high = Math.min(TOWER.top - BALL, this.high + this.speed * dt);
      if (this.high >= TOWER.top - BALL) this.rest('far_metal', TOWER.top, 1.2);
    } else if (this.speed > 6) { this.rest('cloth', TOWER.y, 1.5); this.ball = 3; this.lying = -1; this.finish('drop'); }
  }
  private rest(id: SoundId, y: number, rate: number): void { this.loose = false; this.lying = 0; this.at(id, TOWER.x, y, TOWER.z, 1, rate, 4); }

  // -------------------------------------------------------------- what is far

  /**
   * The same again every so many metres. As long as they look at its end it keeps its distance: it goes away as fast as they
   * come, and once it has gone as far as from one rib to the next, it and they are put back by that much. Said by how much, or 0.
   */
  wrap(feet: Vector3): number {
    const inside = areaAt(feet.x, feet.z) === 'long' && feet.y < FLOOR + 3, came = this.was - feet.x;
    this.was = inside ? feet.x : Number.NaN;
    if (!inside || this.done.long || !(came > 0) || came > 1 || feet.x > T.long.from || !this.sees(LONG.end - this.far, 1.4, WAYS.long.z)) return 0;
    this.far += came;
    if (this.far < T.long.most) { this.stop(); return 0; }
    this.far -= LONG.every;
    this.was = feet.x + LONG.every;
    if (++this.again >= T.long.says) this.say('labFar');
    this.stop();
    return LONG.every;
  }
  /** What there is to walk into at its end. */
  private stop(): void {
    const { physics } = this.s, x = LONG.end - this.far, z = WAYS.long.z;
    if (!this.ends.length) for (const s of [-1, 1]) this.ends.push(physics.addBox(x, FLOOR + 1.4, z + s * 0.92, 0.08, 1.4, 0.31));
    this.ends.forEach((c, i) => physics.move(c, x, FLOOR + 1.4, z + (i ? 0.92 : -0.92)));
    if (this.wide > 0) { if (this.leaf) { physics.remove(this.leaf); this.leaf = null; } } else { this.leaf ??= physics.addBox(x, FLOOR + 1.4, z, 0.08, 1.4, 0.62); physics.move(this.leaf, x, FLOOR + 1.4, z); }
    this.part('long_end').position.x = x;
    this.part('long_leaf').position.x = x - 0.02;
  }
  private reach(dt: number, feet: Vector3): void {
    if (this.wide > 0) { if (this.wide < 1) this.wide = Math.min(1, this.wide + dt / 1.5); return; }
    const x = LONG.end - this.far;
    if (areaAt(feet.x, feet.z) !== 'long' || feet.x - x > T.long.near || this.sees(x, 1.4, WAYS.long.z)) return;
    this.wide = 0.01;
    this.stop();
    this.at('door_open', x, 1.1, WAYS.long.z, 1, 0.8, 3);
    this.finish('long');
  }

  // -------------------------------------------------------------- who looks

  private look(dt: number, on: boolean): void {
    this.light.booth = damp(this.light.booth, on || this.done.stood ? 1 : T.booth.dim, 1.4, dt);
    this.turned.forEach((k, i) => { if (i < this.turns && k < 1) this.turned[i] = Math.min(1, k + dt / T.stood.turns); });
    if (!on || this.done.stood) return;
    const next = WATCHERS[this.turns];
    if (!next) { this.unseen += dt; if (this.unseen > 1.2) { this.finish('stood'); this.unbolt(this.booth, WAYS.booth.x, WAYS.booth.z); } return; }
    // One of the five at a time, and only if none of them is seen.
    if (WATCHERS.some((w) => this.sees(w.x, 0.8, w.z))) { this.unseen = 0; return; }
    this.unseen += dt;
    if (this.unseen < T.stood.waits) return;
    this.unseen = 0;
    this.turns++;
    this.at('scrape', next.x, 0.2, next.z, 0.7, 1.1 + 0.05 * this.turns, 3);
  }

  // -------------------------------------------------------------- once all of it has been

  private day(dt: number, v: Visitor, place: string | null): void {
    if (this.since >= 0 && this.since < 60) {
      const before = this.since, on = (t: number, f: () => void): void => { if (before < t && this.since >= t) f(); };
      this.since += dt;
      FLOODS.forEach((f, i) => on(T.day.first + T.day.apart * i, () => this.at('switch', f.x, f.y, f.z, 1, 0.45, 12)));
      on(T.day.opens, () => { this.unbolt(this.front, FRONT.x, FRONT.z); this.front.move(true, false); });
    }
    const lit = this.since < 0 ? 0 : FLOODS.filter((_, i) => this.since >= T.day.first + T.day.apart * i).length / FLOODS.length;
    this.light.floods = damp(this.light.floods, lit, comfort.noFlashes ? 1.2 : 8, dt);
    this.seen = place === 'trial' && Math.hypot(v.feet.x - FRONT.x, v.feet.z - FRONT.z) < 9 && this.sees(FRONT.x, 2, FRONT.z) ? this.seen + dt : 0;
    if (this.seen > 1.4) this.say('labHouse');
    if (place !== 'nest') return;
    this.slept += dt;
    if (this.slept > 1.6) this.say('labSlept');
    if (this.over || this.slept < 3) return;
    this.over = true;
    this.part('gown_last').visible = true;
    // A long way up something has begun to look for somebody again.
    this.at('servo', -33.5, 9, 6, 0.9, 0.7, 14);
    this.onOver();
  }

  // -------------------------------------------------------------- somewhere to play, for one

  private angle(): number { return this.swings * Math.sin(this.phase); }
  private alone(dt: number, v: Visitor, here: boolean): void {
    const on = v.station === 'lab_lone', L = T.lone;
    if (!here) return;
    // On it one looks where one likes; otherwise it stops wherever it is, and stays there.
    if (on || !this.sees(LONE.x, 1, LONE.z)) {
      const before = Math.sin(this.phase);
      this.phase += dt * Math.sqrt(9.8 / LONE.y);
      this.swings = damp(this.swings, on ? L.sat : L.wide, 0.6, dt);
      this.creaks += dt;
      if (before * Math.sin(this.phase) < 0 && this.creaks > 0.5) { this.creaks = 0; this.at('rub', LONE.x, LONE.y, LONE.z, 0.45, 1.7, 2.6); }
    }
    const dx = v.feet.x - this.rolls.x, dz = v.feet.z - this.rolls.z, far = Math.hypot(dx, dz);
    if (far > L.near && !on && !this.sees(this.rolls.x, 0.15, this.rolls.z)) {
      const k = Math.min(far - L.near, dt * L.rolls) / far, x = this.rolls.x + dx * k, z = this.rolls.z + dz * k;
      if (areaAt(x, z, -0.2) === 'still' && Math.hypot(x + 80.6, z - 48.2) > 0.5 && Math.hypot(x + 71.4, z - 58.4) > 1.5) { this.rolls.set(x, this.rolls.y + (dt * L.rolls) / 0.15, z); }
    }
  }

  private pose(): void {
    const { part } = this;
    for (let i = 0; i < 3; i++) { const m = part(`ball_${i}`); m.visible = i === this.ball || (i < this.ball && i < 2); m.position.y = PIT + (i === this.ball ? this.high : i === 0 ? TOWER.tray + BALL : TOWER.top - BALL); }
    // It has not gone far.
    part('ball_back').visible = this.ball > 2;
    part('drop_lever').rotation.set(0, -Math.PI / 2, 0);
    part('drop_lever').rotateX(0.62 - 1.24 * smoothstep(0, 1, this.pulled));
    part('long_leaf').rotation.y = -1.5 * smoothstep(0, 1, this.wide);
    WATCHERS.forEach((w, i) => { const to = Math.atan2(STOOD.x - w.x, STOOD.z - w.z), from = to + Math.PI + 0.5 * Math.sin(i * 2.4 + 1); part(`watcher_${i}`).rotation.y = from + (to - from) * smoothstep(0, 1, this.turned[i]!); });
    part('lone_seat').rotation.x = this.angle();
    const b = part('lone_ball');
    b.position.x = this.rolls.x; b.position.z = this.rolls.z;
  }

  attend(dt: number, v: Visitor): void {
    this.eye.copy(v.eye);
    this.forward.copy(v.forward);
    const place = v.feet.y < FLOOR + 4 ? areaAt(v.feet.x, v.feet.z, 0.1) : null;
    // It has no handle. It does not need one.
    if (!this.own.isOpen && this.free() && place === 'fifth' && Math.hypot(v.feet.x - WAYS.cloak.x, v.feet.z - WAYS.cloak.z) < T.own) this.own.move(true, false);
    this.drop(dt, place === 'drop');
    this.reach(dt, v.feet);
    this.look(dt, v.station === 'lab_stood');
    this.day(dt, v, place);
    this.alone(dt, v, place === 'still');
    this.pose();
  }
  update(dt: number, player: Vector3): void { for (const d of [this.own, this.booth, this.front]) d.update(dt, player); for (const id of PAIRS) for (const d of this.pairs[id]) d.update(dt, player); }
}
