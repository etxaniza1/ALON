import { AnimationMixer, BufferAttribute, BufferGeometry, Group, LoopOnce, Mesh, Vector3, type AnimationAction, type AnimationClip, type Bone, type MeshLambertMaterial, type MeshStandardMaterial, type Object3D } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { SoundId } from '../../audio/library.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { damp } from '../../core/math.ts';
import { range, type Rng } from '../../core/rng.ts';
import { createSunSkin } from '../../rendering/forestMaterial.ts';
import type { Loose, Thrower } from '../../world/Thrown.ts';
import { GROUND_Y, MOUTH, inSight, inStairs, solidNear, swell, treesNear, type Post, type Tree } from '../../world/forest/layout.ts';
import type { Observer } from '../Entity.ts';

export interface StalkerServices {
  audio: AudioEngine;
  rng: Rng;
  toss(what: Loose, from: Vector3, to: Vector3, speed: number, by: Thrower): void;
  /** What it throws, once there is one to copy. */
  bring(what: Loose, mesh: Mesh): void;
}
const S = CONFIG.stalker;
type Clip = 'Reposo' | 'Asomarse' | 'Andar' | 'Correr' | 'Buscar' | 'Rugir' | 'Lanzar' | 'Zarpazo' | 'Encajar' | 'Caer';
const LOOPS: ReadonlySet<Clip> = new Set<Clip>(['Reposo', 'Andar', 'Correr']);
/** Metres a second that the feet of each go at. */
const PACE = { Andar: 1.25, Correr: 5.6 } as const;
/** What it is doing. Away it is nowhere to be seen, though the light still comes from there. */
export type Act = 'away' | 'peek' | 'leave' | 'come' | 'roar' | 'stand' | 'throw' | 'charge' | 'swipe' | 'back' | 'search' | 'struck' | 'fall' | 'gone';

const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * The one that looks in at windows, all of it. It is what the light in the wood comes from: every shadow
 * points away from it, and turns when it moves. It looks from behind a tree, three times. Then it comes.
 * What it throws are its own rays, and those can be given back to it. Its hands cannot.
 */
export class Stalker implements Thrower {
  readonly group = new Group();
  /** The middle of its chest. */
  readonly position = new Vector3(MOUTH.x, GROUND_Y + 2, MOUTH.z + 60);
  /** Where the light in the wood comes from, as an angle about the player, and how much of it there is. */
  readonly light = { yaw: 0, strength: 1 };
  act: Act = 'away';
  /** How often it has looked, and how many of its own it has got back. */
  peeks = 0;
  hits = 0;
  /** How much is left of the time, and of the way, in which there is nobody: 1 to 0. */
  readonly calm = { time: 1, way: 1 };
  /** `how` it hurts, 0 to 1. */
  onHurt: (how: number, from: Vector3) => void = () => {};
  /** It has gone from where it fell, and nobody saw it go. */
  onGone: () => void = () => {};
  private readonly s: StalkerServices;
  private readonly mixer: AnimationMixer;
  private readonly actions = {} as Record<Clip, AnimationAction>;
  private readonly length = {} as Record<Clip, number>;
  private playing: AnimationAction | null = null;
  private clip: Clip = 'Reposo';
  private readonly glow = { value: 0.55 };
  private readonly chest: Object3D;
  private readonly hand: Object3D;
  private readonly at = new Vector3(MOUTH.x, GROUND_Y, MOUTH.z + 60);
  private yaw = 0;
  /** Seconds in what it is doing, and for how long. */
  private t = 0;
  private until = 6;
  private watched = 0;
  private unwatched = 0;
  private done = false;
  private step = 0;
  private aside = 0;
  private readonly goal = new Vector3();
  private readonly last = new Vector3();
  private readonly player = new Vector3();
  private readonly before = new Vector3();
  private signs = 0;
  private readonly eye = new Vector3();
  private readonly head = new Vector3();

  constructor(assets: AssetLoader, s: StalkerServices) {
    this.s = s;
    const figure = assets.figure('sunBody');
    figure.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const source = o.material as MeshStandardMaterial, face = source.normalMap === null;
      o.material = createSunSkin(source, this.glow, face);
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
    });
    this.group.add(figure);
    this.group.visible = false;
    this.chest = figure.getObjectByName('Pecho')!;
    this.hand = figure.getObjectByName('Agarre')!;
    this.mixer = new AnimationMixer(figure);
    for (const c of figure.animations as AnimationClip[]) {
      const name = c.name as Clip, a = this.mixer.clipAction(c);
      if (!LOOPS.has(name)) { a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[name] = a;
      this.length[name] = c.duration;
    }
    this.ray(figure);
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
    this.s.bring('sun_ray', new Mesh(g, from.material as MeshLambertMaterial));
  }

  // -------------------------------------------------------------- what is kept

  save(into: Record<string, number>): void { Object.assign(into, { 'forest:time': this.calm.time, 'forest:way': this.calm.way, 'forest:peeks': this.peeks, 'forest:hits': this.hits, 'forest:over': this.act === 'gone' || this.act === 'fall' ? 1 : 0 }); }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    this.peeks = from['forest:peeks'] ?? 0;
    this.calm.time = this.peeks ? 0 : from['forest:time'] ?? 1;
    this.calm.way = this.peeks ? 0 : from['forest:way'] ?? 1;
    this.hits = Math.min(S.hits - 1, from['forest:hits'] ?? 0);
    if (from['forest:over'] === 1) this.act = 'gone';
  }
  reset(): void { this.peeks = this.hits = this.signs = 0; this.calm.time = this.calm.way = 1; this.light.strength = 1; this.light.yaw = 0; this.act = 'away'; this.until = S.first; this.t = 0; this.at.set(MOUTH.x + 4, GROUND_Y, MOUTH.z + 60); this.hide(); }
  /** Nobody is there to see any of it. */
  hide(): void { this.group.visible = false; if (this.act !== 'gone') this.go('away', this.act === 'fall' ? 0 : S.again[0]); }
  get peeking(): boolean { return this.act === 'peek' || this.act === 'leave'; }
  /** It is over: whether there is anybody left in the wood. */
  get over(): boolean { return this.act === 'gone'; }

  shift(dx: number, dz: number): void { for (const v of [this.at, this.position, this.goal, this.last, this.before]) { v.x += dx; v.z += dz; } this.group.position.copy(this.at); }

  // -------------------------------------------------------------- moving

  private play(name: Clip, fade = 0.28, from = 0): void {
    const a = this.actions[name];
    this.clip = name;
    if (this.playing === a && LOOPS.has(name)) return;
    a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    a.time = from;
    a.play();
    if (this.playing && this.playing !== a && fade > 0) this.playing.crossFadeTo(a, fade, false);
    else if (this.playing && this.playing !== a) this.playing.stop();
    this.playing = a;
  }
  private go(act: Act, until = 0): void { this.act = act; this.t = 0; this.until = until; this.done = false; }
  private sound(id: SoundId, volume: number, rate = 1, near = 5): void { this.s.audio.play(id, { bus: 'outdoor', group: 'effects', position: this.position, volume, rate, near, echo: 0.6 }); }

  private far(): number { return Math.hypot(this.player.x - this.at.x, this.player.z - this.at.z); }
  private face(dt: number, x: number, z: number, quick: number): void { this.yaw += turnTo(this.yaw, Math.atan2(x - this.at.x, z - this.at.z)) * Math.min(1, dt * quick); }

  private around(reach: number): Post[] { return [...treesNear(this.at.x, this.at.z, reach), ...solidNear(this.at.x, this.at.z, reach)]; }
  /** Towards somewhere, round the trees. How far there is left. */
  private walk(dt: number, to: Vector3, clip: 'Andar' | 'Correr'): number {
    const { at } = this, dx = to.x - at.x, dz = to.z - at.z, l = Math.hypot(dx, dz) || 1, pace = PACE[clip];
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
  private flee(far: number): void {
    const { at, player } = this, a = Math.atan2(at.x - player.x, at.z - player.z) + range(this.s.rng, -0.7, 0.7);
    this.goal.set(player.x + Math.sin(a) * far, GROUND_Y, player.z + Math.cos(a) * far);
  }
  private open(): boolean { return inSight(this.at.x, this.at.z, this.player.x, this.player.z) && !this.safe(); }
  /** Down the stairs nobody follows them. */
  private safe(): boolean { return this.player.y < GROUND_Y - 0.5 && inStairs(this.player.x, this.player.z, 0.3); }

  private next(): void {
    const d = this.far(), clear = this.open();
    if (this.safe()) { this.flee(24); this.go('back', 7); return; }
    if (!clear) { this.last.copy(this.player); this.go('search', 9); return; }
    if (d > S.throw.near && d < S.throw.far && this.s.rng() < (d > 9 ? 0.72 : 0.5)) { this.go('throw', this.length.Lanzar); this.play('Lanzar', 0.2); this.sound('splinter', 0.9, 0.6); return; }
    if (d >= S.throw.far) { this.go('come'); return; }
    this.go('charge', S.charge);
    this.sound('howl', 0.55, 1.25, 7);
  }

  // -------------------------------------------------------------- what is done to it

  struck(): void {
    if (this.act === 'fall' || this.act === 'gone' || this.act === 'away') return;
    this.hits++;
    this.sound('howl', 1, this.hits >= S.hits ? 0.7 : 1.5, 9);
    this.sound('splinter', 1, 0.8);
    if (this.hits >= S.hits) { this.go('fall'); this.play('Caer', 0.15); return; }
    this.go('struck', this.length.Encajar);
    this.play('Encajar', 0.1);
  }
  landed(_: Loose, at: Vector3): void {
    if (Math.hypot(at.x - this.player.x, at.z - this.player.z) < 0.7 && at.y < this.player.y + 2) this.onHurt(S.hurt.ray, this.at);
  }

  // -------------------------------------------------------------- every frame

  update(dt: number, player: Vector3, o: Observer): void {
    this.player.copy(player);
    this.eye.copy(o.eye);
    this.t += dt;
    if (this.act !== 'gone') this.behave(dt, o);
    const { group, at } = this;
    at.y = GROUND_Y + swell(at.x, at.z);
    group.visible = this.act !== 'away' && this.act !== 'gone';
    if (group.visible) {
      group.position.copy(at);
      group.rotation.y = this.yaw;
      this.steps();
      this.mixer.update(dt);
      group.updateMatrixWorld(true);
      this.chest.getWorldPosition(this.position);
    } else this.position.set(at.x, at.y + 2.3, at.z);
    this.shine(dt);
  }

  private shine(dt: number): void {
    const { light } = this, down = this.act === 'fall' || this.act === 'gone';
    light.strength = damp(light.strength, this.act === 'gone' ? 1 : down ? 0.12 : 1, down ? 0.7 : 1.5, dt);
    this.glow.value = damp(this.glow.value, this.act === 'fall' ? 0.05 : this.act === 'throw' || this.act === 'roar' ? 1.1 : 0.55, 3, dt);
    if (down) return;
    // It gets to where it is going without being seen, but the light has to go all the way round.
    const to = Math.atan2(this.at.x - this.player.x, this.at.z - this.player.z), off = turnTo(light.yaw, to), most = S.swing * dt;
    light.yaw += Math.max(-most, Math.min(most, off * Math.min(1, dt * 3)));
  }

  /** Nobody yet. The light comes from somewhere far off, and does not stay where it was. */
  private wait(dt: number): void {
    const { player, before, calm, at } = this, step = Math.hypot(player.x - before.x, player.z - before.z);
    before.copy(player);
    if (!this.safe()) { calm.time = Math.max(0, calm.time - dt / S.calm.seconds); if (step < 3) calm.way = Math.max(0, calm.way - step / S.calm.metres); }
    const a = Math.atan2(at.x - player.x, at.z - player.z) + S.drift * dt;
    at.x = player.x + Math.sin(a) * S.remote; at.z = player.z + Math.cos(a) * S.remote;
    this.t = 0;
    this.until = S.first;
    // Three times, something of it can be heard.
    const gone = 1 - Math.max(calm.time, calm.way);
    if (gone < [0.4, 0.68, 0.9, 9][this.signs]!) return;
    this.position.set(player.x + Math.sin(a) * (44 - this.signs * 9), GROUND_Y + 2, player.z + Math.cos(a) * (44 - this.signs * 9));
    if (this.signs === 1) this.sound('splinter', 1, 0.5, 9); else this.sound('far_thud', 1, 0.8, 12);
    this.signs++;
  }

  private behave(dt: number, o: Observer): void {
    const { at, player, head } = this, d = this.far();
    head.set(at.x, GROUND_Y + swell(at.x, at.z) + 2.7, at.z);
    const seen = this.act !== 'away' && !this.safe() && o.sees(head);
    this.watched = seen ? this.watched + dt : this.watched;
    this.unwatched = seen ? 0 : this.unwatched + dt;
    switch (this.act) {
      case 'away': {
        if (this.calm.time > 0 || this.calm.way > 0) { this.wait(dt); return; }
        if (this.t < this.until || this.safe()) return;
        const t = this.hideout(S.peek[Math.min(this.peeks, S.peek.length - 1)]!, o);
        if (!t) { this.until = this.t + 0.7; return; }
        this.behind(t);
        this.watched = this.unwatched = 0;
        if (this.peeks >= S.peek.length) { this.go('come'); this.play('Reposo', 0); return; }
        this.go('peek', S.patience);
        this.play('Asomarse', 0);
        this.sound('breath', 0.8, 1, 6);
        return;
      }
      case 'peek': {
        const a = this.actions.Asomarse, [from, to] = S.hold;
        // It stays there until it has been seen, and a moment longer. Whoever comes closer, or never looks, sees less of it.
        if (this.watched < S.look && this.t < this.until && d > 6) { if (a.time > to) a.timeScale = -0.35; else if (a.time < from) a.timeScale = a.time < from - 0.2 ? 1 : 0.35; return; }
        if (!this.done) { this.done = true; a.timeScale = 1; if (this.watched > 0.15) this.peeks++; }
        if (a.time >= this.length.Asomarse - 0.05 || d < 4.5) { this.flee(40); this.go('leave'); }
        return;
      }
      case 'leave':
        this.walk(dt, this.goal, d < 12 ? 'Correr' : 'Andar');
        if (this.unwatched > 0.4 || this.t > 14) this.go('away', range(this.s.rng, ...S.again));
        return;
      case 'come':
        if (this.safe()) { this.next(); return; }
        this.walk(dt, player, 'Andar');
        if (d < S.roar && (this.watched > 0.6 || d < 7)) { this.go('roar', this.length.Rugir); this.play('Rugir'); this.sound('howl', 1, 1, 12); }
        return;
      case 'roar':
        this.face(dt, player.x, player.z, 4);
        if (this.t >= this.until) { if (d > 4 && this.open()) { this.go('throw', this.length.Lanzar); this.play('Lanzar'); this.sound('splinter', 0.9, 0.6); } else this.next(); }
        return;
      case 'stand':
        this.face(dt, player.x, player.z, 5);
        if (this.t >= this.until || d < 3) this.next();
        return;
      case 'throw':
        if (this.t < S.throw.at + 0.05) this.face(dt, this.eye.x, this.eye.z, 7);
        if (!this.done && this.t >= S.throw.at) {
          this.done = true;
          this.hand.getWorldPosition(this.last);
          this.s.toss('sun_ray', this.last, this.goal.copy(this.eye).setY(this.eye.y - S.throw.under), S.throw.speed, this);
          this.sound('cloth', 1, 0.55, 6);
        }
        if (this.t >= this.until) { this.go('stand', range(this.s.rng, ...S.wait)); this.play('Reposo', 0.4); }
        return;
      case 'charge':
        if (this.safe() || this.t > this.until) { this.flee(16); this.go('back', 5); return; }
        this.walk(dt, player, 'Correr');
        if (d < S.reach) { this.go('swipe', this.length.Zarpazo); this.play('Zarpazo', 0.14); this.sound('cloth', 0.9, 0.5, 6); }
        return;
      case 'swipe':
        if (this.t < S.swipe.at) this.face(dt, player.x, player.z, 5);
        else if (!this.done) { this.done = true; if (d < S.swipe.reach && !this.safe()) this.onHurt(S.hurt.hand, at); }
        if (this.t >= this.until) { this.flee(range(this.s.rng, 13, 18)); this.go('back', 5); }
        return;
      case 'back':
        if (this.walk(dt, this.goal, 'Correr') < 1.5 || this.t > this.until) {
          if (this.safe()) { if (this.unwatched > 0.4) this.go('away', S.again[0]); else this.until += 1; return; }
          this.go('stand', range(this.s.rng, ...S.wait)); this.play('Reposo', 0.35);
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
        if (this.t >= this.until) { this.flee(range(this.s.rng, 14, 19)); this.go('back', 5); }
        return;
      case 'fall':
        if (this.t > 1.9 && !this.done) { this.done = true; this.sound('land', 1, 0.5, 8); this.sound('far_thud', 1, 1, 8); }
        // Nobody sees it go.
        if (this.t > this.length.Caer + 2 && (this.unwatched > 0.6 || d > 34)) { this.go('gone'); this.onGone(); }
        return;
      default:
    }
  }
  /** The bones of it, for the checks. */
  bone(name: string): Bone | undefined { return this.group.getObjectByName(name) as Bone | undefined; }
}
