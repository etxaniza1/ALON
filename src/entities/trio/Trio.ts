import { Color, Group, Vector3, type Mesh } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import type { SoundId } from '../../audio/library.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { lipsAt, type Lips } from '../../config/lips.ts';
import type { LineId } from '../../config/voice.ts';
import { damp } from '../../core/math.ts';
import { pick, range, type Rng } from '../../core/rng.ts';
import { createToolMaterial } from '../../rendering/toolMaterial.ts';
import type { Speech } from '../../voice/Speech.ts';
import type { Near } from '../../world/Near.ts';
import type { Loose, Thrower } from '../../world/Thrown.ts';
import { AREAS, SCHOOL_Y, STAGE, STOREY, UP, areaAt, inSight, isLane, isUp, type AreaId } from '../../world/school/layout.ts';
import { PANED, POSTS, SPOTS, plainly, route, type Spot } from '../../world/school/paths.ts';
import type { Shelter } from '../../world/school/Trail.ts';
import type { Observer } from '../Entity.ts';
import { Body, HEADS, type Head } from './Body.ts';

export interface TrioServices {
  audio: AudioEngine;
  rng: Rng;
  toss(what: Loose, from: Vector3, to: Vector3, speed: number, by: Thrower): Vector3;
  voice(): Pick<Speech, 'overhear'>;
}
/** What the school does for them: its floor, its light, and what is heard in the hall. */
export interface Stage { floor(x: number, z: number, y: number): number; light(p: Vector3, out: Color): void; /** 1 is as ever, 0 is nothing. */ dim(k: number): void; hush(): void; /** The bell, with all its notes. */ ring(): void }

const T = CONFIG.trio, HIDING = CONFIG.hiding, TAU = Math.PI * 2;
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Words that were other people's: theirs, and of those that they have met. How much slower or quicker it says each. */
const BORROWED: readonly (readonly [LineId, number])[] = [['hello', 0.94], ['sunSmile', 1.06], ['sunCatch', 1.1], ['listens', 0.9], ['sunQuiet', 1.05], ['where', 0.9], ['sunAgain', 1.08], ['one', 0.92], ['trailAlways', 0.97], ['trailCount', 0.95], ['trailShh', 1], ['trailAlways', 1.06]];
/** How much room it leaves them when it goes by. */
const ROOMY = 0.95;
/** How far from whoever is inside it stops first. */
const HIDING_FAR = 1.62 - 0.27;
/** Seconds that the lamp is out, each time. */
const DARK = 1.9;
/** What one of them is doing. `gone` is nowhere. */
type Act = 'gone' | 'stare' | 'walk' | 'look' | 'point' | 'run' | 'strike' | 'rest' | 'listen' | 'seek' | 'sniff' | 'talk' | 'round' | 'behind' | 'yard' | 'file' | 'wait' | 'visit' | 'peep' | 'fetch';
/** And all of them: each by itself, on their way to the hall, in the dark, in one, and sitting down; and nobody. */
export type Mode = 'apart' | 'gather' | 'sewn' | 'one' | 'sat' | 'over';
type Whole = 'rise' | 'stand' | 'throw' | 'charge' | 'strike' | 'struck' | 'lost' | 'sit';

interface One { readonly kind: Head; readonly body: Body; act: Act; t: number; until: number; path: Spot[]; aim: Spot | null; again: number; /** Seconds without knowing where they are; or for which it has been seen, or has not. */ lost: number; seen: number; unseen: number; done: boolean; step: number; stuck: number; /** So long it wants nothing of anybody. */ calm: number }

/**
 * The three in the school. One has nothing but eyes, one nothing but ears, and one nothing but a mouth, and that
 * one has no words of its own. By themselves nothing can be done to them. When somebody sits where the light is they
 * all come, and then they are one: that one throws, and what it throws can be given back to it.
 */
export class Trio implements Thrower {
  readonly root = new Group();
  /** The middle of the one they make. */
  readonly position = new Vector3();
  mode: Mode = 'apart';
  hits = 0;
  /** Whether anybody has seen any of them. */
  met = false;
  onHurt: (how: number, from: Vector3) => void = () => {};
  onGone: () => void = () => {};
  /** One of them has opened the door on whoever was behind it. */
  onOpen: () => void = () => {};
  readonly ones: Readonly<Record<Head, One>>;
  readonly whole: Body;
  act: Whole = 'rise';
  private readonly s: TrioServices;
  private readonly stage: Stage;
  private readonly chair: Mesh;
  private readonly shade = new Color();
  /** Seconds here, since the last of them went away, and in what all of them are doing. */
  private here = 0;
  private wait: number = T.grace;
  private t = 0;
  private until = 0;
  private done = false;
  private alone = 0;
  private charged = 0;
  private flying = 0;
  private shown = { yard: false, behind: 0 };
  private readonly player = new Vector3();
  private readonly eye = new Vector3();
  private readonly before = new Vector3();
  /** How long they have been about there, and where the last thing was heard and how long ago. */
  private stayed = 0;
  private readonly heard = { x: 0, z: 0, y: 0, far: 0, ago: 99, theirs: false };
  /** Where they are shut up, for how long, how long until somebody comes to the door, and who came last. */
  private shelter: Shelter | null = null;
  private knock = 0;
  private came = 0;
  private line: { id: LineId; voice: Voice; t: number; rate: number } | null = null;
  private next = 0;
  private dimmed = 1;
  private readonly v = new Vector3();
  private readonly lips: Lips = [0, 0, 0, 0, 0];

  constructor(assets: AssetLoader, s: TrioServices, stage: Stage) {
    this.s = s;
    this.stage = stage;
    const model = assets.figure('trio'), one = (kind: Head): One => ({ kind, body: new Body(model, kind), act: 'gone', t: 0, until: 0, path: [], aim: null, again: 0, lost: 0, seen: 0, unseen: 0, done: false, step: 0, stuck: 0, calm: 0 });
    this.ones = { ve: one('ve'), oye: one('oye'), habla: one('habla') };
    this.whole = new Body(model, 'all');
    this.chair = assets.mesh('bag', 'school_chair').clone();
    this.chair.material = createToolMaterial(this.shade, undefined, true);
    this.chair.visible = false;
    for (const k of HEADS) this.root.add(this.ones[k].body.group);
    this.root.add(this.whole.group, this.chair);
  }

  // -------------------------------------------------------------- what is kept

  get over(): boolean { return this.mode === 'over'; }
  /** Whether any of them is after somebody, or worse. */
  get busy(): boolean { return this.mode === 'apart' ? HEADS.some((k) => { const { act } = this.ones[k]; return act === 'run' || act === 'point' || act === 'strike' || act === 'sniff' || act === 'seek'; }) : this.mode !== 'over'; }
  /** Whether it is worth sitting down for them. */
  get willing(): boolean { return this.mode === 'apart' && this.pieces >= HEADS.length; }
  /** How many of the things that they have not got somebody has on them: none of them is about for less. `quiet`: it was so already. */
  wanted(pieces: number, quiet = false): void {
    if (pieces === this.pieces) return;
    const more = pieces > this.pieces;
    this.pieces = pieces;
    if (quiet || !more || this.mode !== 'apart') return;
    // The one it belongs to comes for it. Nobody else, for now.
    this.fresh = HEADS[pieces - 1] ?? null;
    this.wait = this.fresh ? T.comes[this.fresh] : this.wait;
  }
  private pieces = 0;
  /** Which of them has not been seen about yet. */
  private fresh: Head | null = null;
  /** One at a time, each for its own; and once somebody has all three things, all of them. */
  private about(k: Head): boolean { const i = HEADS.indexOf(k); return i < this.pieces && (this.pieces < HEADS.length ? i === this.pieces - 1 : this.fresh === null || k === this.fresh); }
  save(into: Record<string, number>): void { Object.assign(into, { 'school:trio': this.over || this.mode === 'sat' ? 2 : this.met ? 1 : 0, 'school:hits': this.hits }); }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    const how = from['school:trio'] ?? 0;
    this.met = how > 0;
    this.hits = Math.min(T.hits - 1, from['school:hits'] ?? 0);
    if (how === 2) this.mode = 'over'; else this.hits -= this.hits % T.each;
  }
  reset(): void { this.pieces = this.missed = 0; this.fresh = null; this.hits = 0; this.met = false; this.here = 0; this.shown = { yard: false, behind: 0 }; this.mode = 'apart'; this.hide(); this.wait = T.grace; }
  /** Nobody is there to see any of it: they begin again, each by itself and from somewhere else. */
  hide(): void {
    this.hush();
    this.knock = range(this.s.rng, ...HIDING.before);
    for (const k of HEADS) this.leave(this.ones[k]);
    this.whole.group.visible = this.chair.visible = false;
    this.light(1, true);
    if (this.mode === 'sat') this.end(); else if (this.mode !== 'over') { this.mode = 'apart'; this.hits -= this.hits % T.each; }
    this.wait = this.here > T.grace ? T.again : Math.max(T.again, T.grace - this.here);
    this.stayed = 0;
  }
  private leave(o: One): void { o.act = 'gone'; o.body.group.visible = false; o.path.length = 0; o.body.regard = null; o.body.mouth = 0; }
  private light(k: number, now = false): void { this.dimmed = now ? k : damp(this.dimmed, k, 14, 1 / 60); this.stage.dim(this.dimmed); }

  // -------------------------------------------------------------- what they know

  private rel(p: Vector3): Spot { return { x: p.x, z: p.z, y: p.y - SCHOOL_Y }; }
  private where(p: Vector3): AreaId | null { return areaAt(p.x, p.z, 0.1, p.y - SCHOOL_Y); }
  /** Where they came in, and outside, nobody goes after them. */
  private get safe(): boolean { const id = this.where(this.player); return id === null || id === 'foyer'; }
  private far(b: Body): number { return Math.hypot(this.player.x - b.at.x, this.player.z - b.at.z) + Math.abs(this.player.y - b.at.y) * 1.5; }

  /** They have got into a cupboard, or out of it. Whichever of them saw it knows which. */
  hides(s: Shelter | null): void {
    if (s === this.shelter) return;
    const { ve } = this.ones, chased = (ve.act === 'run' && ve.lost < 0.45) || ve.act === 'point' || ve.act === 'strike';
    this.shelter = s;
    this.moved = 0;
    if (!s) { for (const k of HEADS) if (this.ones[k].act === 'visit') { const o = this.ones[k]; if (k === 'habla') this.leave(o); else { this.go(o, 'walk'); this.wander(o); } } return; }
    this.knock = range(this.s.rng, ...HIDING.before);
    if (this.mode === 'apart' && chased && inSight(ve.body.at.x, ve.body.at.z, s.door.x, s.door.z, ve.body.at.y - SCHOOL_Y + 1.7, s.door.y + 1.5)) { this.go(ve, 'fetch', 9); ve.path = route(this.rel(ve.body.at), s.door); }
  }
  /** Sooner or later one of them stops in front of it. */
  private visits(dt: number, w: Observer): void {
    const s = this.shelter;
    if (!s || this.wait > 0 || !this.pieces || HEADS.some((k) => ['visit', 'peep', 'fetch', 'run', 'point', 'strike', 'sniff', 'behind', 'round', 'yard'].includes(this.ones[k].act)) || (this.knock -= dt) > 0) return;
    // First one that is about already, and that one only when it has been seen to talk. By turns.
    const order: readonly Head[] = [['ve', 'oye', 'habla'], ['habla', 've', 'oye'], ['oye', 'habla', 've']][this.came % 3] as readonly Head[];
    const near = (o: One): number => (Math.abs(o.body.at.y - SCHOOL_Y - s.door.y) < 1 ? this.far(o.body) : 99), o = this.ones[order.find((k) => this.ones[k].act !== 'gone' && near(this.ones[k]) < 15) ?? order.find((k) => this.about(k))!];
    if (o.act === 'gone' || near(o) >= 15) { const at = this.spot(w, 5, 15, (q) => areaAt(q.x, q.z, 0, q.y) !== 'yard' && route(q, s.door).length > 0); if (!at) { this.knock = 1; return; } if (o.kind === 'habla') this.hush(); this.put(o, at, 0); }
    this.came++;
    this.met = true;
    this.knock = 1e9;
    this.go(o, 'visit', 34);
    o.path = route(this.rel(o.body.at), s.door);
  }
  /** At the door. True while that is what it is doing. */
  private calls(o: One, dt: number): boolean {
    const b = o.body, s = this.shelter;
    if (o.act === 'fetch') {
      if (!s) { this.go(o, 'look', 2); b.play('Quieto', 0.3); return true; }
      if (this.along(o, dt, 'Correr', T.pace.run * (comfort.calm ? 0.7 : 0.9)) && o.t < o.until) return true;
      this.face(b, dt, s.eye.x, s.eye.z, 12);
      // It only has to pull.
      if (!o.done) { o.done = true; o.t = 0; o.until = 0.55; b.play('Coger', 0.15); this.sound('scrape', b.at, 0.8, 1.2, 3); return true; }
      if (o.t > 0.45) { this.onOpen(); this.strikes(o, 'Zarpazo'); }
      return true;
    }
    if (o.act === 'visit') {
      if (this.along(o, dt, o.kind === 'oye' ? 'Tantear' : 'Andar', o.kind === 'oye' ? 1.05 : T.pace.walk)) { if (o.t > o.until) this.goes(o); return true; }
      if (s && Math.hypot(s.door.x - b.at.x, s.door.z - b.at.z) < 0.6) { this.go(o, 'peep', HIDING.peeps); b.play(o.kind === 'oye' ? 'Escuchar' : 'Quieto', 0.4); this.next = 0.9; } else this.goes(o);
      return true;
    }
    if (o.act !== 'peep') return false;
    if (!s) {
      // They have come out in front of it.
      if (o.kind === 've') { o.calm = 0; this.spots(o); } else if (o.kind === 'oye') { o.calm = 0; this.sniffs(o); } else { this.go(o, 'round'); this.hush(); }
      return true;
    }
    const still = o.t < o.until, gap = comfort.calm ? HIDING_FAR : 1.2, d = Math.hypot(s.eye.x - b.at.x, s.eye.z - b.at.z), far = still && o.t > 0.5 ? gap : HIDING_FAR;
    this.face(b, dt, s.eye.x, s.eye.z, 4);
    if (d > 0.01 && Math.abs(d - far) > 0.02) { const v = Math.max(-0.7 * dt, Math.min(0.7 * dt, d - far)); b.at.x += ((s.eye.x - b.at.x) / d) * v; b.at.z += ((s.eye.z - b.at.z) / d) * v; }
    if (!still) b.stoop = b.low = 0;
    b.regard = still ? (o.kind === 've' ? this.v.set(s.eye.x + 0.16 * Math.sin(o.t * 2.1), s.eye.y - 0.1, s.eye.z + 0.16 * Math.sin(o.t * 2.1)) : this.eye) : null;
    b.reach = 1.2; b.quick = 3;
    if (!o.done && o.t > 0.9) {
      o.done = true;
      if (o.kind === 'habla') this.say(b, 'trailThere', 1, comfort.calm ? 0.8 : 1.15, 0); else this.sound('breath', b.at, 0.95, o.kind === 've' ? 0.9 : 0.7, 1.6);
    }
    if (o.kind === 'oye' && still && (this.next -= dt) <= 0) { this.next = range(this.s.rng, 0.6, 1.2); this.sound('rub', b.at, 0.7, 0.7, 1.8); }
    if (o.t > o.until + 0.8) this.goes(o);
    return true;
  }
  /** Nothing in there. */
  private goes(o: One): void {
    this.knock = range(this.s.rng, ...HIDING.again);
    o.body.regard = null;
    this.go(o, 'walk');
    o.calm = 12;
    this.wander(o, 5);
  }

  /** Something that can be heard so many metres off. `theirs`: it was the player. */
  noise(x: number, y: number, z: number, far: number, theirs = true): void {
    if (theirs && (this.safe || this.shelter)) return;
    // The last thing covers what was before it, unless that was much louder and only just now.
    if (this.heard.ago < 0.6 && this.heard.far > far * 1.6) return;
    Object.assign(this.heard, { x, y: y - SCHOOL_Y, z, far, ago: 0, theirs });
  }
  /** From there, is that heard? */
  private hears(b: Body): boolean { const { heard } = this; return heard.ago < 0.25 && Math.hypot(heard.x - b.at.x, heard.z - b.at.z) * (Math.abs(heard.y - (b.at.y - SCHOOL_Y)) > 1.5 ? 2 : 1) < heard.far; }
  private sees(o: One): boolean {
    const b = o.body, dx = this.eye.x - b.at.x, dz = this.eye.z - b.at.z, d = Math.hypot(dx, dz);
    if (o.calm > 0 || this.shelter || this.safe || d > T.sees.far || (d > T.sees.near && Math.abs(turnTo(b.yaw, Math.atan2(dx, dz))) > T.sees.side)) return false;
    return inSight(b.at.x, b.at.z, this.eye.x, this.eye.z, b.at.y - SCHOOL_Y + 1.7, this.eye.y - SCHOOL_Y);
  }

  // -------------------------------------------------------------- moving

  private go(o: One, act: Act, until = 0): void { o.body.stoop = act === 'sniff' || act === 'peep' ? 1 : 0; o.body.low = act === 'peep' ? 0.36 : 0; o.act = act; o.t = 0; o.until = until; o.done = false; }
  private sound(id: SoundId, at: Vector3, volume: number, rate = 1, near = 3): void { this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x: at.x, y: at.y + 1.6, z: at.z }, volume, rate, near, echo: 0.55 }); }
  private face(b: Body, dt: number, x: number, z: number, quick: number): void { b.yaw += turnTo(b.yaw, Math.atan2(x - b.at.x, z - b.at.z)) * Math.min(1, dt * quick); }
  private stand(b: Body): void { b.at.y = this.stage.floor(b.at.x, b.at.z, b.at.y + 0.5); }
  /** Beside chairs and tables, not through them. */
  private apart(b: Body): void {
    const high = b.at.y - SCHOOL_Y > STOREY, place = this.where(b.at);
    for (const p of POSTS) {
      if ((p.up ?? false) !== high) continue;
      const dx = b.at.x - p.x, dz = b.at.z - p.z, d = Math.hypot(dx, dz) || 0.01, gap = p.r + 0.14;
      if (d < gap) { b.at.x += (dx / d) * (gap - d); b.at.z += (dz / d) * (gap - d); }
    }
    // Nor through them.
    const dx = b.at.x - this.player.x, dz = b.at.z - this.player.z, d = Math.hypot(dx, dz) || 0.01;
    if (d < ROOMY && Math.abs(this.player.y - b.at.y) < 1.4) {
      // To one side, too, or it would never be past.
      const push = (ROOMY - d) * 0.5, x = b.at.x + ((dx - dz * 0.9) / d) * push, z = b.at.z + ((dz + dx * 0.9) / d) * push;
      if (areaAt(x, z, -0.25, b.at.y - SCHOOL_Y) !== null || areaAt(b.at.x, b.at.z, -0.25, b.at.y - SCHOOL_Y) === null) { b.at.x = x; b.at.z = z; }
    }
    if (!place) return;
    const a = place in AREAS ? AREAS[place as keyof typeof AREAS] : null;
    if (place === 'hall' && a) b.at.x = Math.min(b.at.x, STAGE.x - 0.45);
  }
  /** Along the way it has chosen. False when it is there. */
  private along(o: One, dt: number, clip: 'Andar' | 'Tantear' | 'Correr', pace: number): boolean {
    const b = o.body;
    let to = o.path[0];
    while (to && Math.hypot(to.x - b.at.x, to.z - b.at.z) < (o.path.length > 1 ? 0.3 : 0.18)) { o.path.shift(); to = o.path[0]; }
    if (!to) return false;
    const off = turnTo(b.yaw, Math.atan2(to.x - b.at.x, to.z - b.at.z)), v = pace * Math.max(0.12, Math.cos(Math.min(1.5, Math.abs(off)))) * Math.min(1, 0.3 + o.t * 2);
    b.yaw += off * Math.min(1, dt * (clip === 'Correr' ? 9 : 4.5));
    const l = Math.hypot(to.x - b.at.x, to.z - b.at.z) || 1;
    b.at.x += ((to.x - b.at.x) / l) * v * dt; b.at.z += ((to.z - b.at.z) / l) * v * dt;
    // Up or down with the steps, and nowhere else.
    this.stand(b);
    this.apart(b);
    // If they stand in its way it turns back.
    if ((o.stuck = Math.hypot(to.x - b.at.x, to.z - b.at.z) > l - v * dt * 0.25 ? o.stuck + dt : 0) > 1.6) { o.stuck = 0; o.path.length = 0; return false; }
    b.play(clip, 0.3, Math.max(0.25, v));
    this.steps(o.body, o, clip === 'Correr' ? 0.95 : 0.5);
    return true;
  }
  private steps(b: Body, o: { step: number }, loud: number): void {
    if (b.step < 0 || b.step === o.step) return;
    o.step = b.step;
    const wood = this.where(b.at) === 'hall', grass = this.where(b.at) === 'yard' && b.at.y < SCHOOL_Y + 2;
    this.sound(wood ? 'step_wood' : grass ? 'step_grass' : 'step_tile', b.at, loud, 0.66, 2.2);
  }
  /** Off to somewhere, anywhere, that is not where they are. */
  private wander(o: One, near = 0): void {
    const spots = SPOTS.filter((s) => (s.y === 0 || s.y === UP) && areaAt(s.x, s.z, 0, s.y) !== 'yard' && Math.hypot(s.x - o.body.at.x, s.z - o.body.at.z) > 6 && Math.hypot(s.x - this.player.x, s.z - this.player.z) > near);
    // It finds its way back to where somebody is, as if by chance.
    const same = spots.filter((s) => (s.y > STOREY) === (this.player.y - SCHOOL_Y > STOREY)), from = same.length && this.s.rng() < 0.7 ? same : spots;
    if (from.length) o.path = route(this.rel(o.body.at), pick(this.s.rng, from));
  }
  /** Somewhere so far from them that they are not looking at, and that they could go to. */
  private spot(o: Observer, least: number, most: number, more: (s: Spot) => boolean = () => true, among: readonly Spot[] = SPOTS): Spot | null {
    const good = among.filter((s) => {
      const d = Math.hypot(s.x - this.player.x, s.z - this.player.z), y = this.player.y - SCHOOL_Y;
      return s.y !== UP / 2 && d > least && d < most && Math.abs(s.y - y) < 1.5 && more(s) && !this.taken(s) && !o.sees(this.v.set(s.x, SCHOOL_Y + s.y + 1, s.z)) && !o.sees(this.v.setY(SCHOOL_Y + s.y + 2.1));
    });
    return good.length ? pick(this.s.rng, good) : null;
  }
  /** A window across the yard from them. */
  private window(o: Observer): Spot | null { const { x, z } = this.player; return this.spot(o, 7.5, 18, (s) => !inSight(s.x, s.z, x, z, 0, 0, false) && plainly(x, z, s), PANED); }
  private taken(s: Spot): boolean { return HEADS.some((k) => this.ones[k].act !== 'gone' && Math.hypot(this.ones[k].body.at.x - s.x, this.ones[k].body.at.z - s.z) < 1.2 && Math.abs(this.ones[k].body.at.y - SCHOOL_Y - s.y) < 2); }
  private put(o: One, s: Spot, yaw: number): void { o.body.at.set(s.x, SCHOOL_Y + s.y, s.z); this.stand(o.body); o.body.yaw = yaw; o.path = []; o.lost = o.seen = o.unseen = 0; o.body.regard = null; o.body.reach = 1.1; o.body.quick = 3; o.body.mouth = 0; o.body.low = o.body.stoop = 0; }

  // -------------------------------------------------------------- words

  /** Said from there, heard all over the place. */
  private say(b: Body, id: LineId, rate: number, volume = 1.15, loud: number = T.hears.voice): void {
    this.line?.voice.stop(0.05);
    const voice = this.s.audio.play(id, { bus: 'indoor', group: 'voice', position: { x: b.at.x, y: b.at.y + 2, z: b.at.z }, volume, rate, near: 2.6, echo: 0.7 });
    this.line = { id, voice, t: 0, rate };
    if (this.far(b) < 16) this.s.voice().overhear(id);
    if (loud > 0) this.noise(b.at.x, b.at.y, b.at.z, loud, false);
  }
  private hush(): void { this.line?.voice.stop(0.1); this.line = null; }
  private mouths(dt: number): number {
    if (!this.line) return 0;
    this.line.t += dt * this.line.rate;
    lipsAt(this.line.id, this.line.t, this.lips);
    if (this.line.t > (this.s.audio.length(this.line.id) || 3)) this.line = null;
    return Math.min(1, this.lips[0] * 1.25 + this.lips[2] * 0.3);
  }

  // -------------------------------------------------------------- each by itself

  /** The first is seen across the yard, and it has seen them. */
  private begin(o: Observer): void {
    const { ve, oye } = this.ones;
    if (ve.act === 'gone' && this.about('ve')) {
      const { player } = this, yard = !this.met && player.y - SCHOOL_Y < STOREY, across = yard ? this.window(o) : null, s = across ?? (this.met || this.wait < -T.across ? this.spot(o, 9, 40) : null);
      if (s) { this.put(ve, s, Math.atan2(this.player.x - s.x, this.player.z - s.z)); if (across) { this.go(ve, 'stare', 40); ve.body.play('Quieto', 0); ve.body.regard = this.eye; } else { this.go(ve, 'walk'); this.wander(ve); } }
    }
    // The other two only once that one has gone about its business.
    if (oye.act === 'gone' && this.about('oye') && (this.fresh === 'oye' || (this.met && this.wait < -9))) { const s = this.spot(o, this.fresh === 'oye' ? 7 : 9, this.fresh === 'oye' ? 16 : 40, (q) => this.fresh !== 'oye' || areaAt(q.x, q.z, 0, q.y) !== 'yard'); if (s) { this.put(oye, s, this.s.rng() * TAU); this.go(oye, 'walk'); this.wander(oye); if (this.fresh === 'oye') { oye.path = route(this.rel(oye.body.at), this.rel(this.player)); this.sound('rub', oye.body.at, 0.8, 0.7, 4); this.fresh = null; } } }
  }

  private seer(o: One, dt: number, seen: boolean, w: Observer): void {
    const b = o.body, d = this.far(b), sees = this.sees(o);
    b.regard = sees || o.act === 'stare' ? this.eye : null;
    switch (o.act) {
      case 'stare':
        this.face(b, dt, this.eye.x, this.eye.z, 2);
        // From where they are now nobody could see it there: then it is at another window, before they look.
        if (!o.done && !plainly(this.player.x, this.player.z, this.rel(b.at))) {
          o.seen = 0;
          const s = o.unseen > 0.3 ? this.window(w) : null;
          if (s) { this.put(o, s, Math.atan2(this.player.x - s.x, this.player.z - s.z)); b.regard = this.eye; }
        }
        if (o.seen > 1.3 && !o.done) { o.done = true; o.t = 0; o.until = 2.6; this.met = true; b.play('Senalar', 0.25); this.sound('intake', b.at, 0.5, 0.8, 6); }
        // By then it knows where they are, and it is a long way round.
        if (o.t > o.until || (o.done && !seen && o.t > 1)) { this.go(o, 'walk'); o.calm = 4; o.path = route(this.rel(b.at), this.rel(this.player)); if (!o.path.length) this.wander(o); }
        return;
      case 'walk':
        if (sees) { this.spots(o); return; }
        if (!this.along(o, dt, 'Andar', T.pace.walk)) { this.go(o, 'look', range(this.s.rng, 1.6, 3.4)); b.play('Quieto', 0.4); }
        return;
      case 'look':
        if (sees) { this.spots(o); return; }
        // To one side, and to the other.
        b.regard = this.v.set(b.face.x + Math.sin(b.yaw + 1.1 * Math.sin(o.t * 1.7)) * 4, b.face.y - 0.3, b.face.z + Math.cos(b.yaw + 1.1 * Math.sin(o.t * 1.7)) * 4);
        if (o.t > o.until) { this.go(o, 'walk'); this.wander(o); }
        return;
      case 'point':
        this.face(b, dt, this.eye.x, this.eye.z, 6);
        if (o.t < (comfort.calm ? 1.5 : 1) * T.sees.points) return;
        this.go(o, 'run');
        o.lost = o.again = 0;
        this.sound('howl', b.at, 0.35, 2.1, 5);
        return;
      case 'run':
        o.lost = sees ? 0 : o.lost + dt;
        if (this.safe || o.lost > T.sees.lose) { this.go(o, 'look', 3); b.play('Quieto', 0.3); return; }
        if (d < T.reach && Math.abs(this.player.y - b.at.y) < 1.2) { this.strikes(o, 'Zarpazo'); return; }
        // It goes where it last saw them.
        if ((o.again -= dt) <= 0 && o.lost < 0.7) { o.again = 0.3; o.path = route(this.rel(b.at), this.rel(this.player)); }
        if (!this.along(o, dt, 'Correr', T.pace.run * (comfort.calm ? 0.85 : 1)) && o.lost > 0.7) { this.go(o, 'look', 3); b.play('Quieto', 0.3); }
        return;
      default: if (!this.calls(o, dt)) this.common(o, dt);
    }
  }
  private spots(o: One): void { this.met = true; this.go(o, 'point'); o.body.play('Senalar', 0.15); this.sound('intake', o.body.at, 0.95, 0.7, 5); this.sound('splinter', o.body.at, 0.4, 1.5, 4); }
  private strikes(o: One, how: 'Zarpazo' | 'Coger'): void { this.go(o, 'strike', o.body.lengths[how]); o.body.play(how, 0.12); this.sound('cloth', o.body.at, 0.9, 0.55); this.sound('breath', o.body.at, 0.8, 1.5); }

  private hearer(o: One, dt: number): void {
    const b = o.body, d = this.far(b), hears = o.calm <= 0 && this.hears(b), level = Math.abs(this.player.y - b.at.y) < 1.2;
    b.regard = null;
    if (hears && (o.act === 'walk' || o.act === 'look' || o.act === 'listen' || o.act === 'seek')) {
      const { heard } = this, twice = o.act === 'seek' || (o.act === 'listen' && o.done);
      o.aim = { x: heard.x, z: heard.z, y: Math.max(0, heard.y) };
      if (o.act === 'seek') { if ((o.again -= dt) <= 0) { o.again = 0.35; o.path = route(this.rel(b.at), o.aim); } o.lost = 0; if (heard.theirs && heard.far >= T.hears.walk) o.done = true; }
      else if (!twice) { this.go(o, 'listen', 1.15); b.play('Escuchar', 0.35); this.sound('splinter', b.at, 0.35, 0.9, 3); }
    }
    switch (o.act) {
      case 'walk':
        if (d < T.hears.breath && level && !this.safe && !this.shelter && o.calm <= 0) { this.sniffs(o); return; }
        if (!this.along(o, dt, 'Tantear', T.pace.grope)) { this.go(o, 'look', range(this.s.rng, 1.5, 3)); b.play('Escuchar', 0.6); }
        // Its hands go over the wall, and that is how one knows.
        else if ((o.again -= dt) <= 0) { o.again = range(this.s.rng, 1.1, 2.4); this.sound('rub', b.at, 0.4, 0.75, 2); }
        return;
      case 'look':
        if (o.t > o.until) { this.go(o, 'walk'); this.wander(o); }
        return;
      case 'listen':
        if (o.aim) this.face(b, dt, o.aim.x, o.aim.z, 3.5);
        if (o.t > 0.5) o.done = true;
        if (o.t < o.until || !o.aim) return;
        this.go(o, 'seek', 14);
        o.path = route(this.rel(b.at), o.aim); o.lost = 0;
        return;
      case 'seek': {
        o.lost += dt;
        if (d < T.reach && level && !this.safe && !this.shelter) { if (this.heard.theirs && this.heard.ago < 0.5) this.strikes(o, 'Coger'); else this.sniffs(o); return; }
        // Whoever goes on making it is run after.
        const rush = o.done && o.lost < 1.5;
        if (!this.along(o, dt, rush ? 'Correr' : 'Andar', rush ? T.pace.rush : T.pace.seek) || o.t > o.until) {
          if (d < 2.6 && level && !this.safe && !this.shelter) { this.sniffs(o); return; }
          this.go(o, 'look', 3.4); b.play('Escuchar', 0.4); this.sound('breath', b.at, 0.6, 0.8);
        }
        return;
      }
      case 'sniff': {
        // A hand's breadth away. It is only sure once something moves.
        const near = comfort.calm ? 1.7 : T.sniff.near, flat = Math.hypot(this.player.x - b.at.x, this.player.z - b.at.z);
        b.regard = this.eye; b.reach = 0.9; b.quick = 2;
        this.face(b, dt, this.eye.x, this.eye.z, 2.5);
        if (flat > near + 0.05 && flat < 3) { const v = Math.min(0.9, (flat - near) * 2) * dt; b.at.x += ((this.player.x - b.at.x) / flat) * v; b.at.z += ((this.player.z - b.at.z) / flat) * v; this.stand(b); }
        if (o.t > 0.7 && ((this.heard.theirs && this.heard.ago < 0.2 && this.heard.far >= T.hears.walk) || this.moved > 1.4)) { if (flat < T.blow.far) this.strikes(o, 'Coger'); else { this.go(o, 'seek', 8); o.done = true; o.path = route(this.rel(b.at), this.rel(this.player)); } return; }
        if (o.t > 1.1 && !o.done) { o.done = true; this.sound('breath', b.at, 0.95, 0.7, 1.5); }
        if (o.t > T.sniff.lasts) { this.go(o, 'walk'); o.calm = 9; this.wander(o, 6); }
        return;
      }
      default: if (!this.calls(o, dt)) this.common(o, dt);
    }
  }
  private sniffs(o: One): void { this.met = true; this.go(o, 'sniff'); o.body.play('Escuchar', 0.5); }

  /** What the two do alike: a blow, and getting over it. */
  private common(o: One, dt: number): void {
    const b = o.body, grab = o.kind === 'oye', at = grab ? T.blow.grab : T.blow.swipe;
    if (o.act === 'strike') {
      if (o.t < at) this.face(b, dt, this.player.x, this.player.z, 6);
      else if (!o.done) { o.done = true; if (this.far(b) < T.blow.far && !this.safe) this.onHurt(T.hurt.hand, b.at); }
      if (o.t > o.until) { this.go(o, 'rest', 1.6); b.play(grab ? 'Escuchar' : 'Quieto', 0.4); o.calm = 6; }
    } else if (o.act === 'rest') { if (o.t > o.until) { this.go(o, 'walk'); this.wander(o, 7); } }
  }

  private talker(o: One, dt: number, seen: boolean, w: Observer): void {
    const b = o.body, d = this.far(b);
    if (o.act === 'gone') {
      const first = this.fresh === 'habla';
      if (!this.about('habla') || !(this.met || first) || this.safe || this.wait > (first ? 0 : -16) || o.calm > 0) return;
      // In their own voice, from behind them. When they look, there it is.
      const place = this.where(this.player), lane = place === null || isLane(place);
      if (this.shown.behind < 2 && this.stayed > 5 && !lane && !this.shelter && !comfort.calm && this.s.rng() < dt * 0.16) { const s = this.back(w); if (s) { this.put(o, s, Math.atan2(this.player.x - s.x, this.player.z - s.z)); this.go(o, 'behind'); this.shown.behind++; b.play('Quieto', 0); this.say(b, 'trioZen', 1, 1.5, 0); return; } }
      if (this.shelter || (!first && (this.stayed < T.talks.after || this.s.rng() > dt * 0.35))) return;
      const s = this.spot(w, 6, 17, (q) => areaAt(q.x, q.z, 0, q.y) !== 'yard');
      if (!s) return;
      this.put(o, s, Math.atan2(s.x - this.player.x, s.z - this.player.z));
      this.go(o, 'talk', 46);
      this.next = 0.2;
      b.play('Hablar', 0);
      return;
    }
    switch (o.act) {
      case 'talk':
        b.regard = null;
        if (!this.line && (this.next -= dt) <= 0) { const [id, rate] = pick(this.s.rng, BORROWED); this.next = range(this.s.rng, ...T.talks.every); this.say(b, id, rate); }
        if (d < T.talks.near && (seen || d < 1.6)) { this.go(o, 'round'); this.hush(); this.met = true; this.others(); return; }
        if ((o.t > o.until && !seen) || (d > 24 && o.unseen > 1)) { this.hush(); this.leave(o); o.calm = 22; this.others(); }
        return;
      case 'behind':
        // It waits to be found.
        b.regard = this.eye; b.quick = 9;
        this.face(b, dt, this.eye.x, this.eye.z, 5);
        if (o.seen > 0.28) { this.go(o, 'round'); return; }
        if (o.t > 11 && !seen) { this.leave(o); o.calm = 30; }
        return;
      case 'round':
        // Its head comes round by itself, and then it finds all of it very funny.
        b.regard = this.eye; b.reach = 2.7; b.quick = comfort.calm ? 2 : 7;
        if (o.t > (comfort.calm ? 0.8 : 0.34) && !o.done) { o.done = true; this.sound('splinter', b.at, 0.9, 1.1, 4); this.say(b, 'trioLaugh', 1, comfort.calm ? 0.8 : 1.4); }
        if (o.done) { b.shake = comfort.calm ? 0 : this.line ? 0.5 : 0; if (!this.line) b.mouth = 0.35; }
        if (o.t > 2.4 && o.unseen > 0.25) { this.hush(); b.shake = 0; this.leave(o); o.calm = 26; this.stayed = 0; }
        return;
      case 'rest':
        if (o.t > o.until) { this.leave(o); o.calm = 20; }
        return;
      case 'walk':
        // It has no business of its own.
        if (!this.along(o, dt, 'Andar', T.pace.walk) || o.unseen > 1.5) { this.leave(o); o.calm = 14; }
        return;
      default: this.calls(o, dt);
    }
  }
  /** Now that somebody knows all three, any of them may be about. */
  private others(): void { if (this.fresh !== 'habla') return; this.fresh = null; this.wait = Math.max(this.wait, T.others); }
  /** Right behind them, as far as there is room. */
  private back(w: Observer): Spot | null {
    const f = w.forward, l = Math.hypot(f.x, f.z) || 1, y = this.player.y - SCHOOL_Y;
    for (const far of [2.4, 2.9, 3.4]) for (const a of [0, 0.35, -0.35]) {
      const c = Math.cos(a), s = Math.sin(a), x = this.player.x - ((f.x * c + f.z * s) / l) * far, z = this.player.z - ((f.z * c - f.x * s) / l) * far, id = areaAt(x, z, -0.35, y);
      if (!id || id === 'foyer' || isLane(id) || !inSight(x, z, this.player.x, this.player.z, y, y, false) || POSTS.some((p) => (p.up ?? false) === y > STOREY && Math.hypot(p.x - x, p.z - z) < p.r + 0.3) || w.facing(this.v.set(x, this.player.y + 1.6, z))) continue;
      return { x, z, y: Math.max(0, isUp(id) ? UP : 0) };
    }
    return null;
  }

  /** From above: two of them, out in the yard, looking up. And when one looks again there is only one. */
  private below(w: Observer, dt: number): void {
    const { oye, habla } = this.ones, id = this.where(this.player);
    if (oye.act === 'yard' || habla.act === 'yard') {
      for (const o of [oye, habla]) if (o.act === 'yard') { o.body.regard = this.eye; o.body.play('Quieto', 0.3); }
      const seen = habla.seen > 1.1 && oye.seen > 1.1;
      if (habla.act === 'yard' && ((seen && habla.unseen > 0.35 && oye.unseen > 0.35) || !isUp(id))) {
        this.met = true;
        this.leave(habla);
        habla.calm = 0;
        // It has not gone far.
        const s = isUp(id) && !comfort.calm ? this.back(w) : null;
        if (s) { this.put(habla, s, Math.atan2(this.player.x - s.x, this.player.z - s.z)); this.go(habla, 'behind'); habla.body.play('Quieto', 0); this.next = 0; this.said = 2.2; }
        this.go(oye, 'yard', 0);
      } else if (habla.act !== 'yard' && oye.act === 'yard' && oye.t > 9 && oye.unseen > 0.5) this.leave(oye);
      return;
    }
    if (this.shown.yard || this.pieces < 2 || this.shelter || this.mode !== 'apart' || (id !== 'long' && id !== 'side') || habla.act !== 'gone' || (oye.act !== 'gone' && oye.act !== 'walk' && oye.act !== 'look') || oye.body.group.visible) return;
    if ((this.up += dt) < 1.5) return;
    const a = { x: -46, z: 53.4, y: 0 }, c = { x: -47.1, z: 54.5, y: 0 };
    if ([a, c].some((s) => w.facing(this.v.set(s.x, SCHOOL_Y + 1.3, s.z)) && inSight(this.eye.x, this.eye.z, s.x, s.z, this.eye.y - SCHOOL_Y, 1.3))) return;
    this.shown.yard = true;
    for (const [o, s] of [[oye, a], [habla, c]] as const) { this.put(o, s, Math.atan2(this.player.x - s.x, this.player.z - s.z)); o.body.reach = 1.2; this.go(o, 'yard'); }
  }
  private up = 0;
  /** Until it says their name. */
  private said = 0;
  private moved = 0;

  // -------------------------------------------------------------- all of them

  /** Somebody has sat down where the light is. */
  call(w: Observer): void {
    if (this.mode !== 'apart') return;
    this.mode = 'gather'; this.t = 0; this.met = true;
    this.hush();
    // They come in by the only door there is, one after the other.
    HEADS.forEach((k, i) => {
      const o = this.ones[k], start = { x: -36.2, z: [52.2, 59.6, 51][i]!, y: 0 };
      if (o.act === 'gone' || !w.sees(o.body.position)) this.put(o, start, Math.PI / 2);
      o.body.shake = 0; o.calm = 0;
      this.go(o, 'wait', 0.6 + i * 2.1);
      o.path = [...route(this.rel(o.body.at), { x: -33.2, z: 55.8, y: 0 }), { x: -28, z: 55.8 + [0, 0.42, -0.42][i]!, y: 0 }, { x: -25.1, z: 55.8 + [0, 1.35, -1.35][i]!, y: 0 }];
    });
  }
  private gather(dt: number): void {
    let there = 0;
    for (const k of HEADS) {
      const o = this.ones[k], b = o.body;
      b.regard = this.eye;
      if (o.act === 'wait') { if (o.t > o.until) this.go(o, 'file'); continue; }
      if (o.act === 'file' && this.along(o, dt, k === 've' ? 'Andar' : k === 'oye' ? 'Tantear' : 'Andar', k === 'oye' ? 1.25 : 1.35)) continue;
      if (o.act === 'file') { this.go(o, 'rest', 1e9); b.play(k === 'habla' ? 'Hablar' : 'Quieto', 0.4); }
      this.face(b, dt, this.eye.x, this.eye.z, 4);
      if (o.t > 0.9) there++;
    }
    if (there < 3 && this.t < 24) return;
    // It stops, all at once, and so does the light.
    this.mode = 'sewn'; this.t = 0; this.done = false;
    this.stage.hush();
    this.sound('switch', this.ones.ve.body.at, 1, 0.6, 6);
  }
  private sewn(dt: number): void {
    this.light(comfort.calm ? 0.4 : 0.02);
    if (this.t > 0.25 && this.ones.ve.act !== 'gone') {
      for (const k of HEADS) this.leave(this.ones[k]);
      this.whole.at.set(-25.1, SCHOOL_Y, 55.8);
      this.whole.yaw = Math.PI / 2;
    }
    if ((this.next -= dt) <= 0) { this.next = range(this.s.rng, 0.16, 0.34); const at = this.whole.at; this.sound('rub', at, 0.8, 1.7, 3); if (this.s.rng() < 0.45) this.sound('splinter', at, 0.7, range(this.s.rng, 0.6, 1.1), 3); if (this.s.rng() < 0.3) this.sound('cloth', at, 0.8, 0.6, 3); }
    if (this.t < T.sewn) return;
    this.mode = 'one';
    for (const [i, k] of HEADS.entries()) this.whole.spent[k] = this.hits >= T.each * (i + 1);
    this.sound('switch', this.whole.at, 1, 0.7, 6);
    this.does('rise', this.whole.lengths.Alzarse);
    this.whole.play('Alzarse', 0);
    this.alone = 0;
  }
  private does(act: Whole, until = 0): void { if (act !== 'struck') this.cuts = false; this.act = act; this.t = 0; this.until = until; this.done = false; }
  /** Which of its heads is still any use: 0 while it sees, 1 while it only hears, 2 once it does neither. */
  get phase(): number { return Math.min(2, Math.floor(this.hits / T.each)); }

  private one(dt: number, seen: boolean): void {
    const b = this.whole, { player } = this, inside = this.where(player) === 'hall', d = Math.hypot(player.x - b.at.x, player.z - b.at.z), phase = this.phase;
    this.light(this.act === 'lost' && this.t < DARK ? (comfort.calm ? 0.45 : 0.02) : 1);
    this.alone = inside || this.near() ? 0 : this.alone + dt;
    // Whoever leaves it there leaves three.
    if (this.alone > T.parts && !seen && this.act !== 'sit') { this.hide(); return; }
    b.regard = phase === 0 ? this.eye : phase === 1 ? this.v.set(this.heard.x, SCHOOL_Y + this.heard.y + 1.4, this.heard.z) : null;
    if (this.act !== 'throw') this.chair.visible = false;
    // What it goes by: what it sees, or else what it last heard.
    const sure = phase === 0 ? this.near() : this.heard.theirs && this.heard.ago < 3, x = phase === 0 || phase === 2 ? player.x : this.heard.x, z = phase === 0 || phase === 2 ? player.z : this.heard.z;
    switch (this.act) {
      case 'rise':
        if (this.t > 4.05 && !this.done) { this.done = true; this.sound('howl', b.at, 1, 0.62, 10); this.sound('howl', b.at, 0.8, 0.95, 10); this.say(b, 'trioLaugh', 0.8, 1.2, 0); }
        if (this.t > 2) this.face(b, dt, player.x, player.z, 1.6);
        if (this.t > this.until) { this.waits(this.hits ? 0 : 2.2); if (!this.hits) this.repeats(); }
        return;
      case 'stand':
        this.flying -= dt;
        if (sure || phase === 2) this.face(b, dt, x, z, 3.2);
        if (this.t < this.until || this.flying > 0) return;
        if (d < 3 && this.charged < 1 && player.y < SCHOOL_Y + 0.6 && inside && (phase !== 1 || sure)) { this.does('charge', 2.6); this.sound('howl', b.at, 0.6, 1.2, 7); return; }
        if (phase === 1 && !sure) { if (!this.done) { this.done = true; this.sound('breath', b.at, 0.9, 0.7, 4); } this.until = this.t + 0.25; if (this.t > 7) { this.until = 0; this.throws(); } return; }
        if (!this.near() && phase === 0) { this.until = this.t + 0.4; return; }
        if (this.charged === 0 && this.s.rng() < 0.3 && inside && d < 9 && player.y < SCHOOL_Y + 0.6) { this.does('charge', 3); this.sound('howl', b.at, 0.7, 1.1, 7); return; }
        this.charged = Math.max(0, this.charged - 1);
        this.throws();
        return;
      case 'throw': {
        const speed = 1 + 0.12 * phase, t = this.t * speed;
        if (t < T.throw.at) this.face(b, dt, x, z, 6);
        b.holding(this.v);
        this.chair.visible = t > T.throw.takes && !this.done;
        if (this.chair.visible) { this.chair.position.copy(this.v).y -= 0.45; this.chair.rotation.set(0.5 * Math.sin(this.t * 3), b.yaw, 0.3); }
        if (!this.done && t >= T.throw.at) {
          this.done = true;
          const to = phase === 0 ? this.eye.clone() : new Vector3(x, phase === 1 ? SCHOOL_Y + this.heard.y + 1.5 : this.eye.y, z);
          to.y -= T.throw.under;
          // Without eyes or ears it is only guessing, but it is not a large room.
          if (phase === 2 && this.s.rng() < 0.4) { const a = this.s.rng() * TAU; to.x += Math.sin(a) * 1.5; to.z += Math.cos(a) * 1.5; }
          this.s.toss('hall_chair', this.v, to, T.throw.speed[phase]!, this);
          this.flying = 1.4;
          this.sound('cloth', b.at, 1, 0.5, 5);
        }
        if (this.t > this.until) this.waits();
        return;
      }
      case 'charge': {
        this.charged = 2;
        const dx = x - b.at.x, dz = z - b.at.z, l = Math.hypot(dx, dz) || 1;
        this.face(b, dt, x, z, 5);
        if (d < T.reach + 0.25) { this.does('strike', b.lengths.Zarpazo); b.play('Zarpazo', 0.12); this.sound('cloth', b.at, 1, 0.5, 5); return; }
        const v = T.pace.rush * Math.min(1, 0.3 + this.t * 2) * dt;
        b.at.x += (dx / l) * v; b.at.z += (dz / l) * v;
        this.bound(b);
        b.play('Correr', 0.25, T.pace.rush);
        this.steps(b, this, 1);
        if (this.t > this.until || l < 0.5) this.waits();
        return;
      }
      case 'strike':
        if (this.t < T.blow.swipe) this.face(b, dt, player.x, player.z, 5);
        else if (!this.done) { this.done = true; if (d < T.blow.far + 0.3 && player.y - b.at.y < 1.3) this.onHurt(T.hurt.hand, b.at); }
        if (this.t > this.until) this.waits();
        return;
      case 'struck':
        b.shake = Math.max(0, 0.9 - this.t);
        if (this.t < this.until) return;
        b.shake = 0;
        // Each time one of them gives up, so does the lamp.
        if (this.hits % T.each === 0) { this.does('lost', DARK + 1.5); b.play('Quieto', 0.4); this.sound('switch', b.at, 1, 0.6, 6); } else this.waits(0.5);
        return;
      case 'lost':
        if (!this.done && this.t > DARK - 0.45) {
          // And when it comes on again it is somewhere else.
          this.done = true;
          if (!comfort.calm && inside) { const l = d || 1, near = Math.min(d, 1.5); b.at.x = player.x + ((b.at.x - player.x) / l) * near; b.at.z = player.z + ((b.at.z - player.z) / l) * near; this.bound(b); b.yaw = Math.atan2(player.x - b.at.x, player.z - b.at.z); b.shake = 0.25; this.sound('breath', b.at, 1, 0.7, 3); }
        }
        if (this.t > DARK) { if (this.t - dt <= DARK) this.sound('intake', b.at, comfort.calm ? 0.4 : 1, 0.7, 6); b.shake = Math.max(0, 0.25 - (this.t - DARK) * 0.3); }
        if (this.t < this.until) return;
        b.shake = 0;
        this.waits(0.4);
        return;
      default:
    }
  }
  step = 0;
  private near(): boolean { const b = this.whole; return !this.safe && inSight(b.at.x, b.at.z, this.player.x, this.player.z, 1.8, this.eye.y - SCHOOL_Y, false); }
  private bound(b: Body): void { const { hall } = AREAS; b.at.x = Math.min(STAGE.x - 0.5, Math.max(hall.x0 + 0.6, b.at.x)); b.at.z = Math.min(hall.z1 - 0.6, Math.max(hall.z0 + 0.6, b.at.z)); }
  private waits(more = 0): void { const [least, most] = T.throw.wait[this.phase]!; this.does('stand', more + range(this.s.rng, least, most)); this.whole.play('Quieto', 0.35); }
  /** Somebody has told them once what to do about it, and it has that too. */
  private repeats(): void { this.missed = 0; if (!this.whole.spent.habla) this.say(this.whole, 'give', 0.94, 1.2, 0); }
  /** How many have hit them since. */
  private missed = 0;
  private throws(): void { if (this.missed >= 2) this.repeats(); const k = 1 + 0.12 * this.phase; this.does('throw', this.whole.lengths.Lanzar / k); this.whole.play('Lanzar', 0.2, k); this.sound('scrape', this.whole.at, 0.8, 0.8, 4); }

  struck(): void {
    if (this.mode !== 'one' || this.act === 'rise' || this.act === 'lost') return;
    const b = this.whole;
    this.hits++;
    this.flying = 0;
    this.chair.visible = false;
    this.sound('splinter', b.at, 1, 0.8, 6);
    this.sound('howl', b.at, 0.9, 1.35 - 0.15 * this.phase, 8);
    const over = this.hits % T.each === 0;
    if (over) { b.spent[HEADS[this.hits / T.each - 1]!] = true; this.sound('splinter', b.at, 1, 0.45, 6); this.heard.ago = 99; }
    if (this.hits < T.hits) { this.does('struck', b.lengths.Encajar); b.play('Encajar', 0.1); return; }
    // All three of them hang. And then they do not.
    this.mode = 'sat'; this.hush(); this.does('sit'); b.play('Encajar', 0.1); b.regard = null;
    this.onSat();
  }
  /** It has had enough: what they have done is kept from here on. */
  onSat: () => void = () => {};
  /** Who there is to reach by hand. By itself one of them only draws back for a while; all together they are open to it just after a blow, given or taken. */
  reachable(): readonly Near[] {
    const near = (b: Body, r: number, cut: Near['cut']): Near => ({ at: b.at.clone().setY(b.at.y + 1.2), r, cut });
    if (this.mode === 'one') return [near(this.whole, 0.55, () => this.opened())];
    return this.mode === 'apart' ? HEADS.flatMap((k) => { const o = this.ones[k]; return o.act === 'gone' || o.act === 'yard' ? [] : [near(o.body, 0.4, () => this.recoils(o))]; }) : [];
  }
  private recoils(o: One): boolean {
    if (o.act === 'rest' || o.act === 'peep') return false;
    this.met = true;
    if (o.kind === 'habla') { this.hush(); this.others(); }
    this.go(o, 'rest', T.recoils);
    o.calm = T.recoils + 3.5; o.path.length = 0;
    o.body.play('Encajar', 0.1); o.body.regard = null;
    this.sound('howl', o.body.at, 0.6, 1.7, 5); this.sound('splinter', o.body.at, 0.7, 1.2, 4);
    return true;
  }
  /** Once for each time it is open. */
  private cuts = false;
  private opened(): boolean {
    if (this.cuts || !(this.act === 'struck' || (this.act === 'strike' && this.done))) return false;
    this.struck();
    return (this.cuts = true);
  }
  landed(_: Loose, at: Vector3): void {
    this.flying = 0;
    if (Math.hypot(at.x - this.player.x, at.z - this.player.z) < 0.8 && at.y < this.player.y + 2.1 && at.y > this.player.y - 0.4) { this.onHurt(T.hurt.chair, this.whole.at); this.missed++; }
  }

  private sat(unseen: number): void {
    const b = this.whole;
    this.light(1);
    b.shake = Math.max(0, 1 - this.t);
    if (this.t > b.lengths.Encajar && !this.done) { this.done = true; b.play('Sentarse', 0.5); }
    // One after the other they lift their heads, and look at nobody.
    HEADS.forEach((k, i) => { if (this.t > 6.4 + i * 1.1) b.spent[k] = false; });
    if (this.done && this.t > b.lengths.Encajar + b.lengths.Sentarse && b.clip !== 'Sentado') { b.play('Sentado', 0.6); this.sound('breath', b.at, 0.7, 0.9, 5); }
    if (this.t > 11 && unseen > 0.6) this.end();
  }
  private end(): void {
    this.mode = 'over';
    this.whole.group.visible = false;
    this.stage.ring();
    this.onGone();
  }

  // -------------------------------------------------------------- every frame

  update(dt: number, player: Vector3, w: Observer): void {
    this.moved = dt > 0 ? Math.hypot(player.x - this.player.x, player.z - this.player.z) / dt : 0;
    this.player.copy(this.shelter?.feet ?? player);
    if (this.shelter) this.moved = 0;
    this.eye.copy(w.eye);
    this.heard.ago += dt;
    if (this.mode === 'over') { if (this.dimmed < 1) this.light(1); return; }
    const { safe } = this;
    if (!safe) { this.here += dt; this.wait -= dt; }
    if (Math.hypot(player.x - this.before.x, player.z - this.before.z, player.y - this.before.y) > 4.5) { this.before.copy(player); this.stayed = 0; } else if (!safe) this.stayed += dt;
    this.t += dt;
    const mouth = this.mouths(dt);
    for (const k of HEADS) {
      const o = this.ones[k];
      o.t += dt; o.calm -= dt;
      if (o.act === 'gone') { if (k === 'habla' && this.mode === 'apart') this.talker(o, dt, false, w); continue; }
      const seen = w.sees(this.v.copy(o.body.at).setY(o.body.at.y + 1.9)) || w.sees(this.v.setY(o.body.at.y + 1));
      if (seen) { o.seen += dt; o.unseen = 0; } else o.unseen += dt;
    }
    if (this.mode === 'apart') {
      if (this.wait <= 0 && !safe) this.begin(w);
      this.below(w, dt);
      this.visits(dt, w);
      // Whichever has nothing to look for here any more goes when nobody sees it.
      for (const k of HEADS) { const o = this.ones[k]; if (!this.about(k) && o.unseen > 1.6 && ['walk', 'look', 'rest', 'listen', 'talk', 'stare'].includes(o.act)) { if (k === 'habla') this.hush(); this.leave(o); } }
      if (this.said > 0 && (this.said -= dt) <= 0 && this.ones.habla.act === 'behind') this.say(this.ones.habla.body, 'trioZen', 1, 1.5, 0);
      const { ve, oye, habla } = this.ones;
      if (ve.act !== 'gone') this.seer(ve, dt, ve.unseen === 0, w);
      if (oye.act !== 'gone' && oye.act !== 'yard') this.hearer(oye, dt);
      if (habla.act !== 'gone' && habla.act !== 'yard') { habla.body.mouth = mouth; this.talker(habla, dt, habla.unseen === 0, w); }
      // They lose interest in whoever has left, and are somewhere else when they come back.
      if (safe && [ve, oye, habla].every((o) => o.act === 'gone' || o.unseen > 6) && [ve, oye, habla].some((o) => o.act !== 'gone')) this.hide();
    } else if (this.mode === 'gather') this.gather(dt); else if (this.mode === 'sewn') this.sewn(dt);
    if (this.mode === 'one' || this.mode === 'sat') {
      const b = this.whole, seen = w.sees(this.v.copy(b.at).setY(b.at.y + 1.8));
      this.gone = seen ? 0 : this.gone + dt;
      b.mouth = b.spent.habla ? 0 : Math.max(mouth, this.act === 'rise' && this.t > 4 ? 0.9 : 0, this.act === 'charge' ? 0.8 : 0);
      if (this.mode === 'one') this.one(dt, seen); else this.sat(this.gone);
    }
    this.draw(dt, w);
  }
  private gone = 0;

  private draw(dt: number, w: Observer): void {
    const both = this.mode === 'one' || this.mode === 'sat';
    for (const b of [...HEADS.map((k) => (this.ones[k].act === 'gone' ? null : this.ones[k].body)), both ? this.whole : null]) {
      if (!b) continue;
      // Only what there is a line to is drawn: they are heavy.
      const y = b.at.y - SCHOOL_Y, d = Math.hypot(b.at.x - w.eye.x, b.at.z - w.eye.z), line = (x: number, z: number): boolean => inSight(w.eye.x, w.eye.z, x, z, w.eye.y - SCHOOL_Y, y + 1.6), c = Math.cos(b.yaw) * 0.55, s = Math.sin(b.yaw) * 0.55;
      b.group.visible = d < 2.5 || ((w.facing(this.v.copy(b.at).setY(b.at.y + 1.2)) || w.facing(this.v.setY(b.at.y + 2.1))) && (line(b.at.x, b.at.z) || line(b.at.x + c, b.at.z - s) || line(b.at.x - c, b.at.z + s)));
      this.stage.light(this.v.copy(b.at).setY(b.at.y + 1), b.light.around.value);
      b.update(dt);
    }
    if (!both) this.whole.group.visible = false; else this.position.copy(this.whole.position);
    if (this.chair.visible) this.stage.light(this.chair.position, this.shade);
  }
}
