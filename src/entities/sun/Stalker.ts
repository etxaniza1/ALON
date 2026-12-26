import { AnimationMixer, BufferAttribute, BufferGeometry, Color, Euler, Group, LoopOnce, Mesh, Quaternion, Sprite, SpriteMaterial, Vector3, type AnimationAction, type AnimationClip, type Bone, type MeshLambertMaterial, type MeshStandardMaterial, type Object3D } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { SoundId } from '../../audio/library.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import type { LineId } from '../../config/voice.ts';
import { damp, smoothstep } from '../../core/math.ts';
import { range, type Rng } from '../../core/rng.ts';
import type { Speech } from '../../voice/Speech.ts';
import { createSunSkin, ember } from '../../rendering/forestMaterial.ts';
import { smear } from '../../rendering/smear.ts';
import type { Loose, Thrower } from '../../world/Thrown.ts';
import { GROUND_Y, MOUTH, inSight, inStairs, nearest, placeX, placeZ, solidNear, swell, treesNear, type Post, type Tree } from '../../world/forest/layout.ts';
import type { Observer } from '../Entity.ts';

export interface StalkerServices {
  audio: AudioEngine;
  rng: Rng;
  /** Where it is, from then on. */
  toss(what: Loose, from: Vector3, to: Vector3, speed: number, by: Thrower): Vector3;
  /** What it throws, once there is one to copy. */
  bring(what: Loose, mesh: Mesh): void;
  /** What is said aloud, by it or to it. */
  voice(): Pick<Speech, 'say' | 'keep' | 'saying' | 'quiet' | 'his' | 'him'>;
}
const S = CONFIG.stalker;
/** What is said, in the order of it: when it gets up, when it goes down and comes back worse, twice, and at the end. */
const SAYS = [['sunWhat', 'sunDrew', 'sunGoing', 'sunCatch'], ['sunFour', 'sunThem', 'sunRan'], ['sunWindow', 'sunMyself'], ['sunQuiet', 'sunOnly']] as const satisfies readonly (readonly LineId[])[];
/** And in between, each time it gets one back. */
const STUNG: Readonly<Record<number, readonly LineId[]>> = { 1: ['sunBack'], 3: ['sunName', 'sunWho', 'sunAgain'], 5: ['sunSmile'] };
const ALL: readonly LineId[] = [...SAYS.flat(), ...Object.values(STUNG).flat(), 'sunOh'];
type Clip = 'Asomarse' | 'Sentado' | 'Levantarse' | 'Reposo' | 'Andar' | 'Correr' | 'Buscar' | 'Rugir' | 'Lanzar' | 'Zarpazo' | 'Encajar' | 'Caer';
const LOOPS: ReadonlySet<Clip> = new Set<Clip>(['Sentado', 'Reposo', 'Andar', 'Correr']);
/** Metres a second that the feet of each go at. */
const PACE = { Andar: 1.25, Correr: 5.6 } as const;
/** What it is doing. Away it is nowhere to be seen, though the light still comes from there. In the dark it goes `out`, and `loom`s from somewhere else. */
export type Act = 'away' | 'glimpse' | 'out' | 'loom' | 'sit' | 'rise' | 'talk' | 'turn' | 'come' | 'roar' | 'stand' | 'throw' | 'charge' | 'swipe' | 'back' | 'search' | 'struck' | 'fall' | 'gone';

/** Whether its face is lit by itself. */
const shows = (act: Act, close: boolean): boolean => act === 'roar' || act === 'charge' || act === 'swipe' || (act === 'loom' && close);
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * The one that looks in at windows, all of it. It is what the light in the wood comes from: every shadow
 * points away from it, and turns when it moves. It sits where everything has burnt, with its back to whoever
 * has been led there, and until they are there it is nowhere. Then it gets up.
 * What it throws are its own rays, and those can be given back to it. Its hands cannot.
 * What there is of the light is its own: the last of the three puts it out, and is seen by what it throws, by its eyes, or not at all.
 * It is kind to begin with. Every so many that it gets back it goes down, and what gets up is worse.
 */
export class Stalker implements Thrower {
  readonly group = new Group();
  /** The middle of its chest. */
  readonly position = new Vector3(MOUTH.x, GROUND_Y + 2, MOUTH.z + 60);
  /** Where the light in the wood comes from, as an angle about the player, and how much of it there is. */
  readonly light = { yaw: 0, strength: 1 };
  act: Act = 'away';
  /** Whether it has got up, ever, and how many of its own it has got back. */
  up = false;
  hits = 0;
  /** What burns in the wood before that: where the light comes from meanwhile, and how much of the day is left. `there`: nothing else is burning, and it is where it was torn from. `dark`: one has gone out, and where the next will burn somebody is standing. */
  readonly lead = { x: MOUTH.x, z: MOUTH.z + 60, day: 1, there: false, dark: false };
  /** How much of the night there is where it is: 0 by day, 1 when nothing gives any light but itself. */
  night = 0;
  /** `how` it hurts, 0 to 1. */
  onHurt: (how: number, from: Vector3) => void = () => {};
  /** It has gone from where it fell, and nobody saw it go. */
  onGone: () => void = () => {};
  /** One of its rays, by itself. */
  torn: Mesh | null = null;
  private readonly s: StalkerServices;
  private readonly mixer: AnimationMixer;
  private readonly actions = {} as Record<Clip, AnimationAction>;
  private readonly length = {} as Record<Clip, number>;
  private playing: AnimationAction | null = null;
  private clip: Clip = 'Reposo';
  /** What colour is left in the sky. */
  readonly air = new Color(1, 1, 1);
  private readonly glow = { value: 0.55 };
  /** What its rays give, in its hand and out of it. */
  private readonly hot = { value: 0.55 };
  private readonly halo: Sprite;
  /** Where the last one is that it threw, until that has come down or come back, and for how long that has been. */
  private flying: Vector3 | null = null;
  private flown = 0;
  /** How many times it has gone out, and whether what comes next is its face and nothing else. */
  private outs = 0;
  private close = false;
  private placed = false;
  /** How far round its head is, by itself, and how far it is going. */
  private owl = 0;
  private owlTo = 0;
  private readonly skin = { worn: { value: 0 }, burn: { value: 0 } };
  private readonly neck: Object3D;
  private readonly jaw: Object3D;
  /** How those two are held by what it is doing, before what it says and how it looks at them. */
  private readonly held = { neck: new Quaternion(), jaw: new Quaternion() };
  /** What there is between that and its shoulders. */
  private readonly throat: { bone: Object3D; held: Quaternion }[];
  private readonly extra = new Quaternion();
  private readonly world = new Quaternion();
  private readonly wanted = new Quaternion();
  /** How its head is when it looks straight ahead. */
  private readonly ahead = new Quaternion();
  private readonly turned = new Euler();
  private readonly mouth = new Vector3();
  private ajar = 0;
  private tilt = 0;
  private tiltTo = 0;
  private lift = 0;
  private twitch = 2;
  private tall = 1;
  /** Seconds that it has not been seen to move. */
  private frozen = 0;
  private again = false;
  /** How many it has thrown without anything coming of it. */
  private tries = 0;
  private readonly chest: Object3D;
  private readonly hand: Object3D;
  private readonly at = new Vector3(MOUTH.x, GROUND_Y, MOUTH.z + 60);
  private yaw = 0;
  /** Seconds in what it is doing, and for how long. */
  private t = 0;
  private until = 0;
  private watched = 0;
  private unwatched = 0;
  private done = false;
  private step = 0;
  private aside = 0;
  private readonly goal = new Vector3();
  private readonly last = new Vector3();
  private readonly player = new Vector3();
  private readonly eye = new Vector3();
  private readonly head = new Vector3();

  constructor(assets: AssetLoader, s: StalkerServices) {
    this.s = s;
    const figure = assets.figure('sunBody');
    figure.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const source = o.material as MeshStandardMaterial, face = source.normalMap === null;
      o.material = createSunSkin(source, o.name === 'Rayo' || o.parent?.name === 'Rayo' ? this.hot : this.glow, face, { ...this.skin, map: face ? assets.texture('worn') : null });
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
    });
    this.group.add(figure);
    this.group.visible = false;
    this.chest = figure.getObjectByName('Pecho')!;
    this.hand = figure.getObjectByName('Agarre')!;
    this.neck = figure.getObjectByName('Cabeza')!;
    this.jaw = figure.getObjectByName('Mandibula')!;
    this.throat = ['Cuello1', 'Cuello2', 'Cuello3'].map((name) => { const bone = figure.getObjectByName(name)!; return { bone, held: bone.quaternion.clone() }; });
    this.held.neck.copy(this.neck.quaternion);
    this.held.jaw.copy(this.jaw.quaternion);
    this.neck.getWorldQuaternion(this.ahead);
    this.mixer = new AnimationMixer(figure);
    for (const c of figure.animations as AnimationClip[]) {
      const name = c.name as Clip, a = this.mixer.clipAction(c);
      if (!LOOPS.has(name)) { a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[name] = a;
      this.length[name] = c.duration;
    }
    this.ray(figure);
    this.halo = new Sprite(new SpriteMaterial({ map: smear(), depthWrite: false, fog: false, toneMapped: false }));
    this.halo.visible = false;
    this.play('Reposo', 0);
  }

  /** One of its rays, by itself, as it lies in its hand. */
  private ray(figure: Object3D): void {
    const held = figure.getObjectByName('Rayo');
    let mesh: Mesh | null = null;
    held?.traverse((o) => { mesh ??= o instanceof Mesh ? o : null; });
    if (!mesh) return;
    const from = mesh as Mesh, g = new BufferGeometry(), p = from.geometry.attributes.position!, v = new Vector3(), out = new Float32Array(p.count * 3), middle = new Vector3();
    from.updateWorldMatrix(true, false);
    for (let i = 0; i < p.count; i++) { (from as Mesh & { getVertexPosition(i: number, v: Vector3): Vector3 }).getVertexPosition(i, v).applyMatrix4(from.matrixWorld); middle.add(v); v.toArray(out, i * 3); }
    middle.divideScalar(p.count);
    let far = 0;
    for (let i = 0; i < p.count; i++) far = Math.max(far, v.fromArray(out, i * 3).distanceTo(middle));
    for (let i = 0; i < out.length; i++) out[i] = ((out[i]! - middle.getComponent(i % 3)) / far) * S.ray;
    g.setAttribute('position', new BufferAttribute(out, 3));
    g.setIndex(from.geometry.index);
    g.setAttribute('uv', from.geometry.attributes.uv!);
    g.computeVertexNormals();
    this.s.bring('sun_ray', (this.torn = new Mesh(g, from.material as MeshLambertMaterial)));
  }

  // -------------------------------------------------------------- what is kept

  save(into: Record<string, number>): void { Object.assign(into, { 'forest:up': this.up ? 1 : 0, 'forest:hits': this.hits, 'forest:over': this.act === 'gone' || this.act === 'fall' ? 1 : 0 }); }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    this.up = from['forest:up'] === 1;
    this.until = this.up ? S.again[0] : 0;
    this.hits = Math.min(S.hits - 1, from['forest:hits'] ?? 0);
    if (from['forest:over'] === 1) this.act = 'gone';
    this.become();
  }
  reset(): void { this.hits = 0; this.up = false; this.light.strength = 1; this.light.yaw = 0; this.outs = 0; this.owl = this.owlTo = 0; this.act = 'away'; this.until = this.t = 0; this.at.set(MOUTH.x + 4, GROUND_Y, MOUTH.z + 60); this.hide(); this.become(); }
  /** Nobody is there to see any of it. */
  hide(): void { this.group.visible = this.halo.visible = false; this.flying = null; ember.value.w = 0; this.s.voice().keep(ALL); if (this.act !== 'gone') this.go('away', this.up && this.act !== 'fall' ? S.again[0] : 0); }
  /** Which of the three it is. */
  get phase(): number { return Math.min(S.phases.length - 1, Math.floor(this.hits / S.each)); }
  private get is(): (typeof S.phases)[number] { return S.phases[this.phase]!; }
  /** That one, all at once: nobody has seen it get there. */
  private become(): void {
    const p = this.is, over = this.act === 'gone';
    this.night = this.dark; this.skin.worn.value = this.worst(p.worn); this.skin.burn.value = p.burn; this.tall = p.tall;
    if (over || this.phase === 0) this.air.setRGB(1, 1, 1); else this.air.fromArray(p.air);
  }
  /** What gives off the light in its hand, for the scene. */
  get flare(): Object3D { return this.halo; }
  /** How dark it ought to be. For some it is only dusk. */
  private get dark(): number {
    if (this.act === 'gone' || this.phase < 2 || (this.act === 'turn' && this.s.voice().saying !== 'sunMyself')) return 0;
    return comfort.calm ? S.dark.calm : 1;
  }
  /** Nobody is made to look at the last of it. */
  private worst(worn: number): number { return comfort.calm ? Math.min(0.55, worn) : worn; }
  private tell(ids: readonly LineId[], wait = 0): void { const v = this.s.voice(); v.him.at = this.mouth; for (const id of ids) v.say(id, wait); }
  /** It is over: whether there is anybody left in the wood. */
  get over(): boolean { return this.act === 'gone'; }

  shift(dx: number, dz: number): void { for (const v of [this.at, this.position, this.goal, this.last]) { v.x += dx; v.z += dz; } this.group.position.copy(this.at); }

  // -------------------------------------------------------------- moving

  private play(name: Clip, fade = 0.28, from = 0): void {
    const a = this.actions[name];
    this.clip = name;
    if (this.playing === a && LOOPS.has(name)) return;
    a.reset().setEffectiveWeight(1).setEffectiveTimeScale(this.quick(name));
    a.time = from;
    a.play();
    if (this.playing && this.playing !== a && fade > 0) this.playing.crossFadeTo(a, fade, false);
    else if (this.playing && this.playing !== a) this.playing.stop();
    this.playing = a;
  }
  /** How much quicker it does what it does to them: the rest it does as it always has. */
  private quick(name: Clip): number { return name === 'Lanzar' || name === 'Zarpazo' || name === 'Correr' ? this.is.rate : 1; }
  private go(act: Act, until = 0): void { this.act = act; this.t = 0; this.until = until; this.done = false; }
  private sound(id: SoundId, volume: number, rate = 1, near = 5): void { this.s.audio.play(id, { bus: 'outdoor', group: 'effects', position: this.position, volume, rate, near, echo: 0.6 }); }

  private far(): number { return Math.hypot(this.player.x - this.at.x, this.player.z - this.at.z); }
  private face(dt: number, x: number, z: number, quick: number): void { this.yaw += turnTo(this.yaw, Math.atan2(x - this.at.x, z - this.at.z)) * Math.min(1, dt * quick); }

  private around(reach: number): Post[] { return [...treesNear(this.at.x, this.at.z, reach), ...solidNear(this.at.x, this.at.z, reach)]; }
  /** Towards somewhere, round the trees. How far there is left. */
  private walk(dt: number, to: Vector3, clip: 'Andar' | 'Correr'): number {
    const { at } = this, dx = to.x - at.x, dz = to.z - at.z, l = Math.hypot(dx, dz) || 1, pace = PACE[clip] * this.quick(clip) * (this.phase === 2 && this.unwatched > 0.3 ? S.unseen : 1);
    let wx = dx / l, wz = dz / l;
    for (const t of this.around(3.4)) {
      const ox = t.x - at.x, oz = t.z - at.z, ahead = ox * wx + oz * wz, side = ox * wz - oz * wx, gap = t.r + S.wide;
      if (ahead < -0.3 || ahead > Math.min(2.8 + t.r, l) || Math.abs(side) > gap) continue;
      // Past it on whichever side is nearer, and the same one until it is behind.
      if (this.aside === 0) this.aside = side > 0 ? 1 : -1;
      const push = this.aside * (1 - Math.max(0, ahead) / 3.2) * 1.9, x = wx - wz * push, z = wz + wx * push, k = Math.hypot(x, z);
      wx = x / k; wz = z / k;
      break;
    }
    if (!this.around(3.4).some((t) => (t.x - at.x) * dx + (t.z - at.z) * dz > 0 && Math.abs((t.x - at.x) * dz - (t.z - at.z) * dx) / l < t.r + S.wide)) this.aside = 0;
    this.yaw += turnTo(this.yaw, Math.atan2(wx, wz)) * Math.min(1, dt * 6);
    // It does not go through what it cannot get round.
    const v = pace * Math.min(1, 0.35 + this.t * 1.6) * dt;
    at.x += Math.sin(this.yaw) * v; at.z += Math.cos(this.yaw) * v;
    for (const t of this.around(2.2)) { const ox = at.x - t.x, oz = at.z - t.z, d = Math.hypot(ox, oz) || 0.01, gap = t.r + 0.35; if (d < gap) { at.x += (ox / d) * (gap - d); at.z += (oz / d) * (gap - d); } }
    this.play(clip);
    return l;
  }
  private steps(): void {
    if (this.clip !== 'Andar' && this.clip !== 'Correr') return;
    const k = Math.floor((this.playing!.time / this.length[this.clip]) * 2);
    if (k === this.step) return;
    this.step = k;
    this.sound('step_grass', this.clip === 'Correr' ? 0.9 : 0.55, 0.62, 4);
    this.sound('far_thud', this.clip === 'Correr' ? 0.5 : 0.22, 1.5, 3);
  }

  // -------------------------------------------------------------- choosing

  /** Somewhere they are not looking: behind a tree about so far from them. */
  private hideout(far: number, o: Observer): Tree | null {
    const { player } = this, p = this.goal, good: Tree[] = [];
    for (const t of treesNear(player.x, player.z, far + 4)) {
      const d = Math.hypot(t.x - player.x, t.z - player.z);
      // One that hides it, that its arms get round, and with nothing hanging in its face.
      if ((t.kind !== 'pine' && t.kind !== 'dead') || t.r < 0.16 || t.r > 0.48 || t.tall < 0.75) continue;
      if (d < far - 4 || Math.hypot(t.x - MOUTH.x, t.z - MOUTH.z + 3) < 6 || !inSight(player.x, player.z, t.x + ((player.x - t.x) / d) * 0.6, t.z + ((player.z - t.z) / d) * 0.6)) continue;
      p.set(t.x, GROUND_Y + swell(t.x, t.z) + 2.4, t.z);
      if (!o.facing(p)) good.push(t);
    }
    return good.length ? good[Math.floor(this.s.rng() * good.length)]! : null;
  }
  /** Behind a tree, looking round it at them. */
  private behind(t: Tree): void {
    this.yaw = Math.atan2(this.player.x - t.x, this.player.z - t.z);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = { x: S.tree.x + t.r - 0.22, z: S.tree.z + t.r - 0.22 };
    this.at.set(t.x - (c * k.x + s * k.z), GROUND_Y, t.z - (-s * k.x + c * k.z));
  }
  /** Away from them, through the trees. */
  private flee(far: number, wide = 0.7): void {
    const { at, player } = this, a = Math.atan2(at.x - player.x, at.z - player.z) + range(this.s.rng, -wide, wide);
    this.goal.set(player.x + Math.sin(a) * far, GROUND_Y, player.z + Math.cos(a) * far);
  }
  private open(): boolean { return inSight(this.at.x, this.at.z, this.player.x, this.player.z) && !this.safe(); }
  /** Down the stairs nobody follows them. */
  private safe(): boolean { return this.player.y < GROUND_Y - 0.5 && inStairs(this.player.x, this.player.z, 0.3); }

  private next(): void {
    const d = this.far(), clear = this.open();
    if (this.safe()) { this.flee(24); this.go('back', 7); return; }
    if (!clear) { this.last.copy(this.player); this.go('search', 9); return; }
    // Nothing gets there, or nothing gets back: from somewhere else, then, and nearer.
    if (this.tries >= 2) { this.tries = 0; this.flee(range(this.s.rng, 7, 11), 1.1); this.go('back', 5); return; }
    const { runs } = this.is, able = d > S.throw.near && d < S.throw.far;
    if (able && (!runs || this.s.rng() < (d > 9 ? 0.72 : 0.5))) { this.throws(); return; }
    if (d >= S.throw.far) { this.go('come'); return; }
    // To begin with it does not lay a hand on anybody: it only wants room.
    if (!runs) { this.flee(11); this.go('back', 5); return; }
    this.go('charge', S.charge);
    this.sound('howl', 0.55, 1.25, 7);
  }

  private throws(fade = 0.2): void { this.go('throw', this.length.Lanzar); this.play('Lanzar', fade); this.sound('splinter', 0.9, 0.6 * this.is.rate); }
  private roars(): void {
    this.go('roar', this.length.Rugir);
    this.play('Rugir');
    this.sound('howl', 1, [1, 0.82, 0.58][this.phase]!, 12);
    this.tell(SAYS[this.phase]!);
  }

  // -------------------------------------------------------------- what is done to it

  struck(): void {
    if (this.act === 'fall' || this.act === 'gone' || this.act === 'away' || this.act === 'sit' || this.act === 'turn' || this.act === 'rise' || this.act === 'glimpse') return;
    this.hits++;
    this.flying = null;
    this.sound('howl', 1, this.hits >= S.hits ? 0.7 : 1.5, 9);
    this.sound('splinter', 1, 0.8);
    this.again = false;
    this.tries = 0;
    if (this.hits >= S.hits) { this.go('fall'); this.play('Caer', 0.15); this.tell(SAYS[3], 1.4); return; }
    // It goes down, and says what it was not going to.
    if (this.hits % S.each === 0) { this.go('turn'); this.play('Encajar', 0.1); this.tell(SAYS[this.phase]!, 1.6); return; }
    this.tell(STUNG[this.hits] ?? [], 0.8);
    this.go('struck', this.length.Encajar);
    this.play('Encajar', 0.1);
  }
  landed(_: Loose, at: Vector3): void {
    this.flying = null;
    if (Math.hypot(at.x - this.player.x, at.z - this.player.z) < 0.7 && at.y < this.player.y + 2) { this.tries = 0; this.onHurt(S.hurt.ray, this.at); }
  }

  // -------------------------------------------------------------- every frame

  update(dt: number, player: Vector3, o: Observer): void {
    this.player.copy(player);
    this.eye.copy(o.eye);
    this.t += dt * (this.act === 'throw' || this.act === 'swipe' ? this.is.rate : 1);
    if (this.act !== 'gone') this.behave(dt, o);
    this.owl = damp(this.owl, this.owlTo, this.act === 'rise' ? 2.2 : 1.1, dt);
    if (this.act !== 'sit' && this.act !== 'rise') this.owlTo = 0;
    const { group, at } = this;
    at.y = GROUND_Y + swell(at.x, at.z);
    group.visible = this.act !== 'away' && this.act !== 'gone' && !(this.act === 'out' && this.placed);
    this.flown += dt;
    if (this.flown > S.dark.flight) this.flying = null;
    if (group.visible) {
      this.steps();
      // The last of them is not seen to move, only to have moved.
      this.frozen += dt;
      const still = this.phase === 2 && !comfort.calm && this.act !== 'fall' && this.act !== 'turn' && this.act !== 'throw' && this.act !== 'rise';
      if (!still || this.frozen >= 1 / S.still) { this.pose(this.frozen); this.frozen = 0; }
      this.chest.getWorldPosition(this.position);
    } else this.position.set(at.x, at.y + 2.3, at.z);
    this.shine(dt);
  }

  /** How it stands, `dt` seconds later, with its head and its mouth its own. */
  private pose(dt: number): void {
    const { group, held, neck, jaw, extra, turned } = this, voice = this.s.voice(), mine = voice.saying?.startsWith('sun') ? voice.his[0] : 0, wrong = this.phase === 2 && !comfort.calm && this.act !== 'fall';
    group.position.copy(this.at);
    group.rotation.y = this.yaw;
    this.tall = damp(this.tall, comfort.calm || this.act === 'fall' ? 1 : this.is.tall, 1.2, dt);
    group.scale.set(1, this.tall, 1);
    neck.quaternion.copy(held.neck); jaw.quaternion.copy(held.jaw);
    for (const q of this.throat) q.bone.quaternion.copy(q.held);
    this.mixer.update(dt);
    held.neck.copy(neck.quaternion); held.jaw.copy(jaw.quaternion);
    for (const q of this.throat) q.held.copy(q.bone.quaternion);
    // Every so often it is on wrong, a different way each time.
    if (wrong && (this.twitch -= dt) <= 0) { this.twitch = range(this.s.rng, 0.5, 2.6); this.tiltTo = range(this.s.rng, 0.25, 1.15) * (this.s.rng() < 0.5 ? -1 : 1); }
    if (!wrong) this.tiltTo = 0;
    this.tilt = damp(this.tilt, this.tiltTo, 16, dt);
    // The last thing it says down there it says to their face.
    this.lift = damp(this.lift, this.act === 'turn' && this.done && (voice.saying === 'sunRan' || voice.saying === 'sunMyself') ? S.lift : 0, 5, dt);
    this.ajar = damp(this.ajar, mine * 0.5, 22, dt);
    neck.quaternion.multiply(extra.setFromEuler(turned.set(this.lift, 0, this.tilt)));
    if (this.owl > 0.01) this.goRound(this.owl);
    jaw.quaternion.multiply(extra.setFromEuler(turned.set(this.ajar, 0, 0)));
    group.updateMatrixWorld(true);
    neck.getWorldPosition(this.mouth);
  }

  /** Its head, that far round to whoever is behind it, and its neck with it, a little each. */
  private goRound(by: number): void {
    const { group, neck, world, extra, turned } = this, level = smoothstep(0, 0.5, by);
    group.updateMatrixWorld(true);
    // As it would look straight ahead, turned round, and with its head on one side.
    this.wanted.setFromEuler(turned.set(0, this.yaw + by, 0)).multiply(extra.setFromEuler(turned.set(-0.08, 0, 0.42 * level))).multiply(this.ahead);
    for (const { bone } of this.throat) {
      // About what is up, whichever way it is bent.
      bone.parent!.getWorldQuaternion(world);
      const turn = extra.setFromEuler(turned.set(0, by / (this.throat.length + 1.5), 0));
      bone.quaternion.premultiply(world).premultiply(turn).premultiply(world.invert());
      bone.updateWorldMatrix(false, false);
    }
    neck.getWorldQuaternion(extra).slerp(this.wanted, level);
    neck.parent!.getWorldQuaternion(world);
    neck.quaternion.copy(world.invert().multiply(extra));
  }

  private shine(dt: number): void {
    const { light, skin, air } = this, p = this.is, voice = this.s.voice(), down = this.act === 'fall' || this.act === 'gone', kind = down && voice.saying !== null, [r, g, b] = this.act === 'gone' ? S.phases[0].air : p.air;
    const { act } = this, night = this.dark, blind = night > 0 && !comfort.calm;
    // One light after another, and not at once: the eye has to have time to look for the next.
    this.night = night > this.night ? Math.min(night, this.night + dt / S.dark.comes) : damp(this.night, night, 0.6, dt);
    const day = act === 'turn' && this.phase === 2 ? 0.3 : p.day;
    light.strength = damp(light.strength, act === 'gone' ? 1 : down ? (night ? 0.05 : 0.12) : voice.saying === 'sunMyself' ? 0.02 : this.up ? day : this.lead.day, down ? 0.7 : 0.9, dt);
    const own = act === 'fall' ? (kind ? 0.4 : 0.05) : act === 'sit' || act === 'glimpse' ? 0.16 : blind ? (act === 'out' ? 0 : act === 'loom' ? (this.close ? S.dark.face : 0.015) : act === 'throw' ? 0.06 : act === 'rise' ? 0.02 : act === 'roar' ? S.dark.face : act === 'charge' || act === 'swipe' ? 0.3 : 0.05) : act === 'throw' || act === 'roar' ? p.glow * 2 : p.glow;
    this.glow.value = damp(this.glow.value, own, act === 'out' || (act === 'loom' && this.close) || (blind && act === 'roar') ? 11 : 3, dt);
    this.burns(dt, blind);
    // It changes while it is down, no faster than it can be watched. And at the end there is something of the first left.
    if (act === 'glimpse' || (act === 'away' && !this.up)) { skin.worn.value = act === 'glimpse' ? 1 : 0; this.glow.value = 0; }
    else skin.worn.value = damp(skin.worn.value, this.act === 'fall' ? 0.12 : this.worst(p.worn), 0.42, dt);
    skin.burn.value = damp(skin.burn.value, down ? 0 : p.burn, 0.8, dt);
    air.setRGB(damp(air.r, r, 0.5, dt), damp(air.g, g, 0.5, dt), damp(air.b, b, 0.5, dt));
    if (down || act === 'out' || act === 'loom') return;
    // It gets to where it is going without being seen, but the light has to go all the way round.
    const from = this.up || this.act === 'sit' ? this.at : this.lead, to = Math.atan2(from.x - this.player.x, from.z - this.player.z), off = turnTo(light.yaw, to), most = S.swing * dt;
    light.yaw += Math.max(-most, Math.min(most, off * Math.min(1, dt * 3)));
  }

  /** What of it gives light to whatever stands round it, once there is no other: the ray that it holds, or the one that is in the air. */
  private burns(dt: number, blind: boolean): void {
    const { halo, flying, hot, act } = this, held = act === 'throw' && !this.done, D = S.dark, how = !blind ? 0 : flying ? 1 : held ? smoothstep(0.25, S.throw.at * 0.75, this.t) : 0;
    hot.value = blind ? damp(hot.value, how * D.ray, how ? 14 : 5, dt) : this.glow.value;
    const lit = blind ? hot.value / D.ray : 0;
    halo.visible = lit > 0.02;
    if (this.night <= 0) return;
    if (flying) halo.position.copy(flying); else if (held) this.hand.getWorldPosition(halo.position);
    halo.scale.setScalar(D.halo * (0.7 + 0.3 * lit));
    halo.material.opacity = Math.min(1, lit);
    if (lit > 0.02) ember.value.set(halo.position.x, halo.position.y, halo.position.z, D.reach * lit);
    // Its face, for as long as it shows it, is all the light there is.
    else if (shows(act, this.close)) ember.value.set(this.mouth.x, this.mouth.y, this.mouth.z, 1.4 * this.glow.value);
    else ember.value.w = damp(ember.value.w, 0, 9, dt);
  }

  // -------------------------------------------------------------- in the dark

  /** Out it goes. It will be somewhere else. */
  private vanish(): void {
    this.go('out', range(this.s.rng, ...S.dark.out));
    this.placed = false;
    this.outs++;
    // Not often, or it would be expected.
    this.close = !comfort.calm && (S.dark.close as readonly number[]).includes(this.outs);
    this.sound('breath', 0.8, 1.3, 6);
  }
  /** Whether there is a tree where it would stand, or boughs or a trunk before its face. */
  private covered(x: number, z: number): boolean {
    const { player } = this, mx = (x + player.x) / 2, mz = (z + player.z) / 2, dx = x - player.x, dz = z - player.z, l = Math.hypot(dx, dz);
    const beside = (q: Post, by: number): boolean => { const k = ((q.x - player.x) * dx + (q.z - player.z) * dz) / l; return k > 0 && k < l && Math.abs((q.x - player.x) * dz - (q.z - player.z) * dx) / l < q.r + by; };
    return [...treesNear(x, z, 4), ...solidNear(x, z, 4)].some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.75) || treesNear(mx, mz, l / 2 + 2).some((q) => beside(q, q.kind === 'fir' ? 2 * q.tall : this.close ? 0.75 : 0.3));
  }
  /** Somewhere that can be got to, from where nothing is in between. In front of them if it is `close`, and otherwise where they are not looking. */
  private stand(o: Observer): boolean {
    const { at, player, head } = this, [least, most] = this.close ? S.dark.face_ : S.dark.far, a0 = this.s.rng() * 6.283;
    let good = false;
    for (let k = 0; k < 40 && !good; k++) {
      const a = a0 + k * 2.4, d = range(this.s.rng, least, most), x = player.x + Math.sin(a) * d, z = player.z + Math.cos(a) * d;
      if (!inSight(x, z, player.x, player.z) || this.covered(x, z) || inStairs(x, z, 1.5) || Math.hypot(x - MOUTH.x, z - MOUTH.z) < 5) continue;
      const seen = o.facing(head.set(x, player.y + 1, z));
      if (this.close ? !seen : seen && k < 30) continue;
      at.set(x, GROUND_Y, z);
      good = true;
    }
    if (good) this.yaw = Math.atan2(player.x - at.x, player.z - at.z);
    return good;
  }

  /** Where it burnt, with its back to them. */
  private sit(o: Observer): void {
    const { at, player, head } = this;
    at.set(nearest(placeX('burnt'), player.x), GROUND_Y, nearest(placeZ('burnt'), player.z));
    // It has always been there: nobody sees it come.
    if (o.sees(head.set(at.x, GROUND_Y + swell(at.x, at.z) + 1.2, at.z))) return;
    this.yaw = Math.atan2(at.x - player.x, at.z - player.z);
    this.go('sit');
    this.owl = this.owlTo = 0;
    this.again = false;
    this.play('Sentado', 0);
  }

  /** How far round its head has come, while the rest of it has not moved: further each time they look away, and in the end while they look. */
  private staring(d: number): number {
    if (comfort.calm || d > S.stares.from) return this.owlTo;
    if (this.unwatched > 0.35 && this.owlTo < S.stares.round && !this.again) { this.again = true; this.owl = this.owlTo = Math.min(S.stares.round, this.owlTo + S.stares.step); }
    if (this.unwatched === 0) this.again = false;
    if (d > S.stares.now || this.owlTo >= S.stares.round) return this.owlTo;
    this.sound('splinter', 0.7, 0.45, 7);
    return S.stares.round;
  }

  private talk(): void { this.go('talk'); this.play('Reposo', 0.5); this.tell(['sunOh', ...SAYS[0]]); }
  private waits(fade: number): void { if (this.phase === 2 && !comfort.calm) { this.go('stand', 0.3); this.play('Reposo', fade); return; } const [least, most] = this.is.wait; this.go('stand', range(this.s.rng, least, most)); this.play('Reposo', fade); }

  private behave(dt: number, o: Observer): void {
    const { at, player, head } = this, d = this.far();
    head.set(at.x, GROUND_Y + swell(at.x, at.z) + 2.7, at.z);
    const seen = this.act !== 'away' && !this.safe() && o.sees(head);
    this.watched = seen ? this.watched + dt : this.watched;
    this.unwatched = seen ? 0 : this.unwatched + dt;
    switch (this.act) {
      case 'away': {
        if (!this.up) {
          if (this.lead.there) this.sit(o);
          else if (this.lead.dark && !comfort.calm && Math.hypot(this.lead.x - player.x, this.lead.z - player.z) > S.glimpse) {
            at.set(this.lead.x, GROUND_Y, this.lead.z);
            this.yaw = Math.atan2(player.x - at.x, player.z - at.z);
            this.go('glimpse');
            this.play('Reposo', 0, 2);
          }
          return;
        }
        if (this.t < this.until || this.safe()) return;
        const t = this.hideout(S.near, o);
        if (!t) { this.until = this.t + 0.7; return; }
        this.behind(t);
        this.watched = this.unwatched = 0;
        this.go('come');
        this.play('Reposo', 0);
        return;
      }
      case 'glimpse':
        // It is not there any more when there is light to see it by.
        if (!this.lead.dark || d < S.glimpse) this.go('away');
        return;
      case 'out': {
        if (this.safe()) { this.go('away', S.again[0]); return; }
        if (!this.placed) { if (this.t < 0.4) return; if (!this.stand(o)) { this.until = Math.max(this.until, this.t + 0.8); return; } this.placed = true; this.step = 0; this.play(this.close ? 'Buscar' : 'Reposo', 0, this.close ? S.dark.stoops : 0); return; }
        // It is heard before it is there: two steps, and from where.
        const left = this.until - this.t, due = left < 0.35 ? 2 : left < 0.95 ? 1 : 0;
        if (!this.close && due > this.step) { this.step = due; this.position.set(at.x, at.y + 1, at.z); this.sound('step_grass', 1, 0.6, 7); this.sound('far_thud', 0.5, 1.4, 5); }
        if (left > 0) return;
        this.watched = 0;
        this.go('loom', range(this.s.rng, ...S.dark.looms));
        return;
      }
      case 'loom':
        if (this.safe()) { this.vanish(); return; }
        if (this.close) {
          // Nothing but its face, and then not even that.
          if (!this.done) { this.done = true; this.sound('intake', 1, 0.6, 5); }
          if (this.t > S.dark.stays) this.vanish();
          return;
        }
        this.face(dt, player.x, player.z, 5);
        // Whoever has found it has a moment. Whoever has not is not waited for for ever.
        if (this.watched < this.until && this.t < S.dark.waits) return;
        if (d > 6 && this.s.rng() < S.dark.runs) { this.go('charge', S.charge); this.sound('howl', 0.7, 0.8, 8); } else this.throws(0.25);
        return;
      case 'sit':
        this.owlTo = this.staring(d);
        if (d > S.wakes) return;
        this.up = true;
        this.watched = 0;
        this.go('rise', this.length.Levantarse);
        this.play('Levantarse', 0.4);
        this.sound('breath', 1, 0.8, 8);
        return;
      case 'rise':
        // Its face first, and then all the rest of it.
        if (this.t > 3.4 && !this.done) { this.done = true; this.sound('splinter', 0.9, 0.5, 8); this.sound('far_thud', 0.8, 1, 8); }
        // Its head has been looking at them all this time: the rest of it comes round under that.
        if (this.t > 4.2) { this.face(dt, player.x, player.z, 2.2); this.owlTo = 0; }
        if (this.t > 2.4 && this.phase === 0) this.tell(['sunOh']);
        if (this.t >= this.until) { if (this.phase === 0) this.talk(); else this.roars(); }
        return;
      case 'talk': {
        // It only wants to be listened to, and then to play.
        const voice = this.s.voice();
        this.face(dt, player.x, player.z, 3);
        if (this.safe()) { this.next(); return; }
        if (d > 13) { this.walk(dt, player, 'Andar'); return; }
        this.play('Reposo', 0.5);
        if (voice.saying === 'sunCatch' || (this.t > 1 && voice.quiet)) { if (d > 3 && this.open()) this.throws(0.4); else this.next(); }
        return;
      }
      case 'turn': {
        const voice = this.s.voice();
        if (this.t < 1) this.face(dt, player.x, player.z, 3);
        if (this.t > this.length.Encajar * 0.7 && !this.done) { this.done = true; this.play('Sentado', 1.1); this.sound('far_thud', 0.9, 0.8, 8); }
        if (this.t < 5 || !voice.quiet) return;
        this.go('rise', this.length.Levantarse);
        this.play('Levantarse', 0.5);
        this.sound('breath', 1, this.phase === 2 ? 0.5 : 0.7, 8);
        return;
      }
      case 'come':
        if (this.safe()) { this.next(); return; }
        this.walk(dt, player, 'Andar');
        if (d < S.roar && (this.watched > 0.6 || d < 7)) { if (this.phase === 0) this.talk(); else this.roars(); }
        return;
      case 'roar':
        this.face(dt, player.x, player.z, 4);
        if (this.t >= this.until) { if (this.phase === 2 && !comfort.calm) this.vanish(); else if (d > 4 && this.open()) this.throws(); else this.next(); }
        return;
      case 'stand':
        this.face(dt, player.x, player.z, 5);
        // Not before what it threw has come down, or come back.
        if (this.phase === 2 && !comfort.calm) { if (this.t >= this.until && !this.flying) this.vanish(); return; }
        if (this.t >= this.until || d < 3) this.next();
        return;
      case 'throw':
        if (this.t < S.throw.at + 0.05) this.face(dt, this.eye.x, this.eye.z, 7);
        if (!this.done && this.t >= S.throw.at) {
          this.done = true;
          this.tries++;
          this.hand.getWorldPosition(this.last);
          this.flown = 0;
          this.flying = this.s.toss('sun_ray', this.last, this.goal.copy(this.eye).setY(this.eye.y - S.throw.under), this.is.speed, this);
          this.sound('cloth', 1, 0.55, 6);
        }
        if (this.t < this.until) return;
        this.again = !this.again && this.s.rng() < this.is.twice && this.open();
        if (this.again) { this.throws(0.1); return; }
        this.waits(0.4);
        return;
      case 'charge':
        if (this.safe() || this.t > this.until) { this.flee(16); this.go('back', 5); return; }
        this.walk(dt, player, 'Correr');
        if (d < S.reach) { this.go('swipe', this.length.Zarpazo); this.play('Zarpazo', 0.14); this.sound('cloth', 0.9, 0.5, 6); }
        return;
      case 'swipe':
        if (this.t < S.swipe.at) this.face(dt, player.x, player.z, 5);
        else if (!this.done) { this.done = true; if (d < S.swipe.reach && !this.safe()) this.onHurt(S.hurt.hand, at); }
        if (this.t >= this.until) { if (this.phase === 2 && !comfort.calm) { this.vanish(); return; } this.flee(range(this.s.rng, 13, 18)); this.go('back', 5); }
        return;
      case 'back':
        if (this.walk(dt, this.goal, this.is.runs ? 'Correr' : 'Andar') < 1.5 || this.t > this.until) {
          if (this.safe()) { if (this.unwatched > 0.4) this.go('away', S.again[0]); else this.until += 1; return; }
          this.waits(0.35);
        }
        return;
      case 'search':
        if (this.open()) { this.go('stand', 0.5); this.play('Reposo', 0.35); return; }
        if (this.done) {
          if (this.t < this.until) return;
          // It has lost them. It goes, and begins again from somewhere else.
          this.last.copy(player);
          this.go('search', 9);
          return;
        }
        if (this.walk(dt, this.last, 'Andar') < 1.4 || this.t > this.until) { this.done = true; this.t = 0; this.until = this.length.Buscar; this.play('Buscar', 0.4); this.sound('breath', 1, 1.2, 6); }
        return;
      case 'struck':
        if (this.t >= this.until) { if (this.phase === 2 && !comfort.calm) { this.vanish(); return; } this.flee(range(this.s.rng, 14, 19)); this.go('back', 5); }
        return;
      case 'fall':
        if (this.t > 1.9 && !this.done) { this.done = true; this.sound('land', 1, 0.5, 8); this.sound('far_thud', 1, 1, 8); }
        // Nobody sees it go.
        if (this.t > this.length.Caer + 2 && this.s.voice().quiet && (this.unwatched > 0.6 || d > 34)) { this.go('gone'); this.onGone(); }
        return;
      default:
    }
  }
  /** The bones of it, for the checks. */
  bone(name: string): Bone | undefined { return this.group.getObjectByName(name) as Bone | undefined; }
}
