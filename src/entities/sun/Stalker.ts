import { AnimationMixer, BufferAttribute, BufferGeometry, Color, Euler, Group, LoopOnce, Mesh, Quaternion, Sprite, SpriteMaterial, Vector3, type AnimationAction, type AnimationClip, type Bone, type MeshLambertMaterial, type MeshStandardMaterial, type Object3D } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { SoundId } from '../../audio/library.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { LINES, type Line, type LineId } from '../../config/voice.ts';
import { Fires } from './Fires.ts';
import { damp, smoothstep } from '../../core/math.ts';
import { range, type Rng } from '../../core/rng.ts';
import type { Speech } from '../../voice/Speech.ts';
import { createSunSkin, ember } from '../../rendering/forestMaterial.ts';
import { smear } from '../../rendering/smear.ts';
import type { Near } from '../../world/Near.ts';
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
/** What is said while it only wants company: when somebody comes, once it is on its feet, playing, asking, and being told no. */
const KIND = { comes: ['sunOh', 'sunHello'], talks: ['sunYou', 'sunDrew', 'sunGood', 'sunThink', 'sunPlay'], back: ['sunBack', 'sunMore'], asks: ['sunGoing', 'sunStay', 'sunFriends', 'sunMustgo', 'sunSmall'], leaves: ['sunNicely', 'sunLeave'] } as const satisfies Record<string, readonly LineId[]>;
/** And after that: when it gets up, when it goes down and comes back worse, twice, and at the end. */
const SAYS = [['sunKeep'], ['sunFour', 'sunThem', 'sunRan'], ['sunWindow', 'sunMyself'], ['sunQuiet', 'sunOnly', 'sunWere']] as const satisfies readonly (readonly LineId[])[];
/** And in between, each time it gets one back. */
const STUNG: Readonly<Record<number, readonly LineId[]>> = { 2: ['sunName', 'sunWho'], 4: ['sunAgain'], 7: ['sunSmile'] };
const ALL: readonly LineId[] = [...Object.values(KIND).flat(), ...SAYS.flat(), ...Object.values(STUNG).flat(), 'sunCatch', 'sunGive', 'sunWhere', 'sunCrying'];
/** What it has under it while it goes from side to side, slowly and at a run: hips and legs, and the rest goes on with what it is doing. */
const SIDE = { clips: { Lado: 1.6, Cruce: 3.6 } as Readonly<Record<string, number>>, from: 1.5, to: 2.4, bones: /^(Cadera|Muslo|Pierna|Pie_|Dedos_)/ } as const;
type Clip = 'BrincoI' | 'BrincoD' | 'EsquivaI' | 'EsquivaD' | 'AlVueloI' | 'AlVueloD' | 'LanzarAmago' | 'Ardiendo' | 'Poste' | 'Acechar' | 'Rigido' | 'Pasear' | 'Carrera' | 'LanzarAbanico' | 'LanzarAlto' | 'Reves' | 'Machaque' | 'Llamar' | 'Crujir' | 'Aplaudir' | 'Golpes' | 'Grito' | 'Doblarse' | 'Ojos' | 'OjosPie' | 'Erguirse' | 'Hablar' | 'Dibujar' | 'Pensar' | 'Saltar' | 'Pedir' | 'Mostrar' | 'Abrazo' | 'Abrazarse' | 'Caido'
  | 'Esperar' | 'Contento' | 'Llorar' | 'Saludar' | 'Ponerse' | 'Sentarse' | 'Taparse' | 'Destaparse' | 'Tirar' | 'Coger' | 'Rechazar' | 'Asomarse' | 'Sentado' | 'Levantarse' | 'Reposo' | 'Andar' | 'Correr' | 'Buscar' | 'Rugir' | 'Lanzar' | 'Zarpazo' | 'Encajar' | 'Caer';
/** From here on there is no going back to how it was. */
const ANGERED: ReadonlySet<string> = new Set(['hide', 'show']);
const LOOPS: ReadonlySet<Clip> = new Set<Clip>(['Esperar', 'Contento', 'Llorar', 'Sentado', 'Reposo', 'Andar', 'Correr', 'Ardiendo', 'Poste', 'Acechar', 'Rigido', 'Pasear', 'Carrera', 'Hablar']);
/** How it stands and walks and makes itself heard in each of the three, how it runs, and the ways it has of throwing one and of using its hands. Never the same twice running. */
const STANDS = ['Reposo', 'Ardiendo', 'Poste'] as const, WALKS = ['Andar', 'Acechar', 'Rigido'] as const, ROARS = ['Rugir', 'Golpes', 'Grito'] as const, RUNS = ['Carrera', 'Correr'] as const, THROWS = ['Lanzar', 'LanzarAlto', 'LanzarAmago'] as const, HANDS = ['Zarpazo', 'Reves', 'Machaque'] as const, TAUNTS = ['Llamar', 'Crujir'] as const, HURTS = ['Encajar', 'Doblarse'] as const;
/** What it does to them, and gets quicker at. */
const DEEDS: ReadonlySet<Clip> = new Set<Clip>([...THROWS, 'AlVueloI', 'AlVueloD', 'LanzarAbanico', ...HANDS, ...RUNS, 'Rechazar']);
/** From when to when it is in the air, of going over to one side, of getting out from under one, and of throwing on the way; and when it lets go of the one it has only pretended to throw. Those of `acts.py`. */
const OVER = { leap: [0.24, 0.66], dodge: [0.04, 0.34], flies: [1.36, 1.8] } as const, AGAIN = 2.36;
/** What it has to say with its hands while it says that. */
const GESTURES: Partial<Record<LineId, Clip>> = { sunDrew: 'Dibujar', sunThink: 'Pensar', sunPlay: 'Saltar', sunMore: 'Saltar', sunGive: 'Pedir', sunGoing: 'Mostrar', sunStay: 'Abrazo', sunFriends: 'Abrazarse', sunSmall: 'Caido' };
const TELLS: ReadonlySet<Clip> = new Set(Object.values(GESTURES));
/** When its fingers go in, when they come out, and from when to when the rest comes out of its face, while that is down. Those of `acts.py`. */
const EYES = { in: 4.75, out: 6.45, rest: [7.1, 8.1], says: 7.9 } as const;
type Cue = readonly [number, SoundId, number, number];
const LANDS: readonly Cue[] = [[0.24, 'cloth', 0.9, 0.6], [0.66, 'far_thud', 0.8, 1.3], [0.68, 'step_grass', 0.9, 0.6]], DODGES: readonly Cue[] = [[0.03, 'cloth', 1, 0.8], [0.32, 'step_grass', 0.9, 0.55]], FLIES: readonly Cue[] = [[1.36, 'step_grass', 0.8, 0.6], [1.8, 'far_thud', 0.8, 1.2], [1.82, 'step_grass', 0.9, 0.6]];
/** What is heard of what it does, and when: what, how loud and how high. Those of `acts.py`. */
const CUES: Partial<Record<Clip, readonly Cue[]>> = {
  Ojos: [[EYES.in, 'pierce', 1, 1], [EYES.in + 0.35, 'grind', 0.8, 1], [EYES.out, 'pierce', 0.8, 1.35], [8.1, 'intake', 0.8, 0.7]],
  OjosPie: [[EYES.in, 'pierce', 1, 1], [EYES.in + 0.35, 'grind', 0.8, 1], [EYES.out, 'pierce', 0.8, 1.35], [8.1, 'intake', 0.8, 0.7]],
  Erguirse: [[0.6, 'splinter', 0.5, 0.5], [1.4, 'snap', 0.5, 0.5], [1.7, 'snap', 0.5, 0.55], [2, 'snap', 0.6, 0.5], [2.62, 'snap', 1, 0.45]],
  Crujir: [[0.5, 'snap', 0.9, 0.5], [1.12, 'snap', 1, 0.45], [1.6, 'breath', 0.7, 0.7]],
  Aplaudir: [0, 1, 2, 3].map((i) => [0.6 + 0.42 * i, 'snap', 0.75, 0.62] as const),
  Golpes: [[0.57, 'far_thud', 1, 1.2], [1.01, 'far_thud', 1, 1.35], [1.41, 'far_thud', 1, 1.25]],
  BrincoI: LANDS, BrincoD: LANDS,
  EsquivaI: DODGES, EsquivaD: DODGES,
  AlVueloI: FLIES, AlVueloD: FLIES,
  LanzarAmago: [[1.5, 'cloth', 0.9, 0.7]],
  Machaque: [[0.76, 'far_thud', 1, 1.3]],
};
/** Metres a second that the feet of each go at. */
const PACE = { walk: 1.25, run: 5.6 } as const;
const GAIT: Partial<Record<Clip, keyof typeof PACE>> = { Andar: 'walk', Acechar: 'walk', Rigido: 'walk', Pasear: 'walk', Carrera: 'run', Correr: 'run' };
/** When it has it, of catching one, and when what comes back meets its hand, of sending it off again. Those of `move.py`. */
const CAUGHT = 0.42, BATS = 0.36;
/** What it is doing. While it wants company: it waits, gets up, talks, plays, sits down by them, asks, hides its face and shows it again. Away it is nowhere to be seen, though the light still comes from there. In the dark it goes `out`, and `loom`s from somewhere else. */
export type Act = 'leap' | 'dodge' | 'away' | 'glimpse' | 'sit' | 'greet' | 'chat' | 'toss' | 'catch' | 'follow' | 'settle' | 'ask' | 'hide' | 'show' | 'out' | 'loom' | 'rise' | 'bat' | 'turn' | 'come' | 'roar' | 'stand' | 'throw' | 'charge' | 'swipe' | 'taunt' | 'back' | 'search' | 'struck' | 'fall' | 'gone';

/** Whether its face is lit by itself. */
/** When a hand gets to it: while it is after something else, or has just missed. */
const OPEN: ReadonlySet<Act> = new Set<Act>(['stand', 'taunt', 'come', 'search', 'loom', 'bat']);
/** And before that, on its feet: whoever does that has said no. */
const FOND: ReadonlySet<Act> = new Set<Act>(['chat', 'toss', 'catch', 'follow', 'ask']);
const shows = (act: Act, close: boolean): boolean => act === 'roar' || act === 'charge' || act === 'swipe' || (act === 'loom' && close);
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * The one that looks in at windows, all of it. It is what the light in the wood comes from: every shadow
 * points away from it, and turns when it moves. It sits where everything has burnt, waiting for whoever has
 * been led there, and until they are there it is nowhere. It is glad: it waves, talks, plays at throwing and
 * catching, and asks them to stay. Nobody can, and what comes out from behind its hands then is not the same.
 * What it throws are its own rays, and those can be given back to it, though later on it may send them off
 * again. Where they come down it burns. Its hands cannot be given back, and it uses those on whoever has their finger up too soon.
 * What there is of the light is its own: the last of the three puts it out, and is seen by what it throws, by its eyes, or not at all.
 * Every so many that it gets back it goes down, and what gets up is worse.
 */
export class Stalker implements Thrower {
  /** What goes back to it goes after it, but not once it has got out of the way of that. */
  get moves(): boolean { return this.act !== 'dodge' || !this.done; }
  readonly group = new Group();
  /** The middle of its chest. */
  readonly position = new Vector3(MOUTH.x, GROUND_Y + 2, MOUTH.z + 60);
  /** Where the light in the wood comes from, as an angle about the player, and how much of it there is. */
  readonly light = { yaw: 0, strength: 1 };
  act: Act = 'away';
  /** How far it has got with them before it is angry: they have met, they have played, and they have said no. And how many it has caught. */
  met = 0;
  caught = 0;
  /** Whether it is angry, ever since, and how many of its own it has got back. */
  up = false;
  hits = 0;
  /** What burns in the wood before that: where the light comes from meanwhile, and how much of the day is left. `there`: nothing else is burning, and it is where it was torn from. `dark`: one has gone out, and where the next will burn somebody is standing. */
  readonly lead = { x: MOUTH.x, z: MOUTH.z + 60, day: 1, there: false, dark: false };
  /** How much of the night there is where it is: 0 by day, 1 when nothing gives any light but itself. */
  night = 0;
  /** `how` it hurts, 0 to 1. */
  onHurt: (how: number, from: Vector3) => void = () => {};
  /** Whether they have that finger up. */
  guarded: () => boolean = () => false;
  readonly fires = new Fires();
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
  /** How much of what is to be heard of that has been; what it did last of each kind; the last thing it said with its hands; whether it throws three; and whether it is pleased with itself. */
  private cue = 0;
  private readonly lately = new Set<Clip>();
  private told: string | null = null;
  private fans = false;
  private gloats = false;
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
  /** How many times running one has gone from hand to hand, and when to put its own out for the next. */
  private rally = 0;
  private due = 0;
  /** How long it has held one back, waiting for them to put their finger down, and for how long it will. */
  private held_ = 0;
  private holds = 0;
  /** And whether it has made up its mind by then what to do about whoever still has it up. */
  private weary = false;
  private ran = false;
  /** How long they have been going away while it was talking to them. */
  private leaving = 0;
  private waved = false;
  /** Whether it has said that it wants it back. */
  private asked = false;
  /** For how long it has been saying hello. */
  private saying = 0;
  private readonly skin = { worn: { value: 0 }, burn: { value: 0 }, kind: { value: 1 }, eyes: { value: 0 } };
  private readonly neck: Object3D;
  private readonly jaw: Object3D;
  /** How those two are held by what it is doing, before what it says and how it looks at them. */
  private readonly held = { neck: new Quaternion(), jaw: new Quaternion() };
  private readonly extra = new Quaternion();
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
  /** Which way it is going, for how much longer, how fast that is by now, to its left, and whether it has been at it since the last time. */
  private side = 1;
  private sideFor = 0;
  private slide = 0;
  private swaying = false;
  private readonly legs: { a: AnimationAction; pace: number }[] = [];
  /** How much of that speed it goes at this time, how far over it leans, and how many it has got out of the way of since the last that it did not. */
  private gait_ = 1;
  private lean = 0;
  private was = 0;
  private slips = 0;
  /** And whether it has gone over twice running. */
  private hops = 0;
  /** How many times it has found nowhere to come from. */
  private lost = 0;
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
      o.material = createSunSkin(source, o.name === 'Rayo' || o.parent?.name === 'Rayo' ? this.hot : this.glow, face, { ...this.skin, map: face ? assets.texture('worn') : null, first: face ? assets.texture('kind') : null });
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
    this.held.neck.copy(this.neck.quaternion);
    this.held.jaw.copy(this.jaw.quaternion);
    this.mixer = new AnimationMixer(figure);
    for (const c of figure.animations as AnimationClip[]) {
      const pace = SIDE.clips[c.name];
      if (pace) {
        c.tracks = c.tracks.filter((t) => SIDE.bones.test(t.name));
        this.legs.push({ a: this.mixer.clipAction(c).setEffectiveWeight(0).play(), pace });
        continue;
      }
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

  save(into: Record<string, number>): void { Object.assign(into, { 'forest:met': this.met, 'forest:up': this.up ? 1 : 0, 'forest:hits': this.hits, 'forest:over': this.act === 'gone' || this.act === 'fall' ? 1 : 0 }); }
  restore(from: Readonly<Record<string, number>>): void {
    this.reset();
    this.up = from['forest:up'] === 1;
    this.met = this.up ? 0 : Math.min(2, from['forest:met'] ?? 0);
    this.until = this.up ? S.again[0] : 0;
    this.hits = Math.min(S.hits - 1, from['forest:hits'] ?? 0);
    if (from['forest:over'] === 1) this.act = 'gone';
    this.become();
  }
  reset(): void { this.hits = 0; this.up = false; this.light.strength = 1; this.light.yaw = 0; this.outs = this.met = this.caught = 0; this.act = 'away'; this.until = this.t = 0; this.at.set(MOUTH.x + 4, GROUND_Y, MOUTH.z + 60); this.hide(); this.become(); }
  /** They have gone down: all that it had got back of this one is to be done again, and it does not keep them waiting. */
  beaten(): void { if (!this.up || this.over) return; this.hits = this.phase * S.each; this.become(); this.until = S.again[0] * 0.3; }
  /** Nobody is there to see any of it. */
  hide(): void { if (ANGERED.has(this.act)) this.up = true; this.fires.clear(); this.rally = this.due = this.leaving = 0; this.waved = this.asked = false; this.group.visible = this.halo.visible = false; this.flying = null; ember.value.w = 0; this.s.voice().keep(ALL); if (this.act !== 'gone') this.go('away', this.up && this.act !== 'fall' ? S.again[0] : 0); }
  /** Which of the three it is. */
  get phase(): number { return Math.min(S.phases.length - 1, Math.floor(this.hits / S.each)); }
  private get is(): (typeof S.phases)[number] { return S.phases[this.phase]!; }
  /** That one, all at once: nobody has seen it get there. */
  private become(): void {
    const p = this.is, over = this.act === 'gone';
    this.slips = 0; this.ran = false; this.lean = this.slide = 0;
    this.night = this.dark; this.skin.worn.value = this.up ? this.worst(p.worn) : 0; this.skin.burn.value = this.up ? p.burn : 0; this.tall = this.up ? p.tall : 1; this.skin.kind.value = this.up ? 0 : 1; this.skin.eyes.value = this.up || over ? 1 : 0;
    if (over || !this.up) this.air.setRGB(1, 1, 1); else this.air.fromArray(p.air);
  }
  /** Where whoever is with it cannot help looking: its face, while it is there to be seen and once it has been. */
  get eyed(): Vector3 | null {
    const { act } = this;
    if (!this.group.visible || act === 'sit' || act === 'glimpse' || act === 'out' || act === 'fall' || act === 'back' || (act === 'loom' && this.watched < 0.15) || this.unwatched > 0.8 || this.far() > CONFIG.camera.follows.far) return null;
    return this.mouth;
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

  shift(dx: number, dz: number): void { for (const v of [this.at, this.position, this.goal, this.last]) { v.x += dx; v.z += dz; } this.fires.shift(dx, dz); this.group.position.copy(this.at); }

  // -------------------------------------------------------------- moving

  private play(name: Clip, fade = 0.28, from = 0): void {
    const a = this.actions[name];
    this.clip = name;
    if (this.playing === a && LOOPS.has(name)) return;
    a.reset().setEffectiveWeight(1).setEffectiveTimeScale(this.quick(name));
    a.time = from;
    this.cue = (CUES[name] ?? []).filter((c) => c[0] < from).length;
    a.play();
    if (this.playing && this.playing !== a && fade > 0) this.playing.crossFadeTo(a, fade, false);
    else if (this.playing && this.playing !== a) this.playing.stop();
    this.playing = a;
  }
  /** How much quicker it does what it does to them: the rest it does as it always has. */
  private quick(name: Clip): number { return DEEDS.has(name) ? this.is.rate : 1; }
  /** One of them, and not the one it was the last time. */
  private pick<T extends Clip>(of: readonly T[]): T { const left = of.filter((c) => !this.lately.has(c)), one = left[Math.floor(this.s.rng() * left.length)] ?? of[0]!; for (const c of of) this.lately.delete(c); this.lately.add(one); return one; }
  /** However it stands by now, and not always from the beginning of that. */
  private rests(fade: number): void { const name = this.up ? (this.phase === 2 && comfort.calm ? 'Reposo' : STANDS[this.phase]!) : 'Contento'; if (this.clip !== name) this.play(name, fade, this.s.rng() * this.length[name] * 0.9); }
  /** Whatever is to be heard of what it is doing. */
  private heard(): void { const cues = CUES[this.clip]; while (cues && this.cue < cues.length && this.playing!.time >= cues[this.cue]![0]) { const [, id, volume, rate] = cues[this.cue++]!; this.sound(id, volume, rate, 7); } }
  private go(act: Act, until = 0): void { this.act = act; this.t = 0; this.until = until; this.done = false; }
  private sound(id: SoundId, volume: number, rate = 1, near = 5): void { this.s.audio.play(id, { bus: 'outdoor', group: 'effects', position: this.position, volume, rate, near, echo: 0.6 }); }

  private far(): number { return Math.hypot(this.player.x - this.at.x, this.player.z - this.at.z); }
  private face(dt: number, x: number, z: number, quick: number): void { this.yaw += turnTo(this.yaw, Math.atan2(x - this.at.x, z - this.at.z)) * Math.min(1, dt * quick); }

  private around(reach: number): Post[] { return [...treesNear(this.at.x, this.at.z, reach), ...solidNear(this.at.x, this.at.z, reach)]; }
  /** Straight on, and not through anything. */
  private lunges(by: number): void { const { at } = this, x = at.x + Math.sin(this.yaw) * by, z = at.z + Math.cos(this.yaw) * by; if (this.around(2.2).every((t) => Math.hypot(x - t.x, z - t.z) > t.r + 0.35)) { at.x = x; at.z = z; } }
  /** Towards somewhere, round the trees. How far there is left. */
  private walk(dt: number, to: Vector3, gait: keyof typeof PACE): number {
    const clip = gait === 'walk' ? (this.up ? WALKS[this.phase]! : 'Pasear') : GAIT[this.clip] === 'run' ? this.clip : this.phase === 2 ? this.pick(RUNS) : RUNS[this.phase]!;
    const { at } = this, dx = to.x - at.x, dz = to.z - at.z, l = Math.hypot(dx, dz) || 1, pace = PACE[gait] * this.quick(clip) * (this.phase === 2 && this.unwatched > 0.3 ? S.unseen : 1);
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
  /** From side to side, with its face to them, about so far away. Not through a tree, nor behind one. */
  private sways(dt: number, fast: number, near: number): boolean {
    const { at, player } = this, d = this.far() || 0.01, x = Math.cos(this.yaw), z = -Math.sin(this.yaw);
    this.swaying = true;
    const turns = (this.sideFor -= dt) <= 0;
    if (turns) this.sways_();
    this.slide = damp(this.slide, this.side * fast * (this.up ? this.gait_ : 1), this.up ? 8 : 5, dt);
    const go = Math.max(-1, Math.min(1, (d - near) * 0.6)) * Math.min(this.up ? S.sways.closes : 1, fast) * dt, nx = at.x + x * this.slide * dt + ((player.x - at.x) / d) * go, nz = at.z + z * this.slide * dt + ((player.z - at.z) / d) * go;
    if (inSight(nx, nz, player.x, player.z) && !inStairs(nx, nz, 1.5) && this.around(3).every((t) => Math.hypot(nx - t.x, nz - t.z) > t.r + S.sways.room)) { at.x = nx; at.z = nz; return turns; }
    // Something in the way: the other way, then.
    if (this.slide * this.side > 0) { this.sways_(); this.slide = 0; }
    return turns;
  }
  /** Over to one side in one, between those two times of what it is doing, so many metres. Never through anything. */
  private glides(dt: number, [from, to]: readonly [number, number], metres: number): void {
    if (this.t < from || this.t >= to) return;
    const { at } = this, by = (this.side * metres * dt * (this.act === 'throw' ? this.is.rate : 1)) / (to - from), x = at.x + Math.cos(this.yaw) * by, z = at.z - Math.sin(this.yaw) * by;
    if (this.clearAt(x, z)) { at.x = x; at.z = z; }
  }
  private clearAt(x: number, z: number): boolean { return !inStairs(x, z, 1.5) && [...treesNear(x, z, 2.2), ...solidNear(x, z, 2.2)].every((t) => Math.hypot(x - t.x, z - t.z) > t.r + 0.4); }
  /** To which side there is room for that, and nothing between them and there: either, or the one there is, or neither. */
  private roomy(metres: number): boolean {
    const { at, player } = this, x = Math.cos(this.yaw), z = -Math.sin(this.yaw), free = (s: number): boolean => [0.35, 0.7, 1].every((k) => this.clearAt(at.x + x * s * metres * k, at.z + z * s * metres * k)) && inSight(at.x + x * s * metres, at.z + z * s * metres, player.x, player.z), first = this.s.rng() < 0.5 ? 1 : -1;
    for (const s of [first, -first]) if (free(s)) { this.side = s; return true; }
    return false;
  }
  private leaps(): boolean {
    if (!this.roomy(S.over.leap)) return false;
    const clip = this.side > 0 ? 'BrincoI' : 'BrincoD';
    this.go('leap', this.length[clip]);
    this.play(clip, 0.12);
    return true;
  }
  private sways_(): void { this.side = -this.side; const [least, most] = this.up ? S.sways.angry : S.sways.glad; this.sideFor = range(this.s.rng, least, most); if (this.up) this.gait_ = S.sways.paces[Math.floor(this.s.rng() * S.sways.paces.length)]!; }
  /** What is under it goes with it. */
  private treads(dt: number): void {
    if (!this.swaying) this.slide = damp(this.slide, 0, 9, dt);
    this.swaying = false;
    // Next to that, what its legs were doing weighs nothing.
    const how = Math.min(0.97, Math.abs(this.slide) / 0.6);
    const runs = smoothstep(SIDE.from, SIDE.to, Math.abs(this.slide)), all = how < 0.05 ? 0 : how / (1 - how);
    for (const { a, pace } of this.legs) a.setEffectiveWeight(all * (pace > SIDE.from + 0.5 ? runs : 1 - runs)).setEffectiveTimeScale(this.slide / pace);
    // Into where it is going, and back against it when it stops.
    const push = dt > 0 ? (this.slide - this.was) / dt : 0;
    this.was = this.slide;
    this.lean = damp(this.lean, this.up ? Math.max(-S.sways.lean, Math.min(S.sways.lean, push * 0.012 + this.slide * 0.022)) : 0, 9, dt);
  }

  private steps(): void {
    if (this.legs.length && Math.abs(this.slide) > 0.5) { const { a } = this.legs.reduce((m, l) => (l.a.getEffectiveWeight() > m.a.getEffectiveWeight() ? l : m)), k = Math.floor((a.time / a.getClip().duration) * 2); if (k !== this.step) { this.step = k; this.sound('step_grass', 0.5, 0.75, 4); } return; }
    const gait = GAIT[this.clip];
    if (!gait) return;
    const k = Math.floor((this.playing!.time / this.length[this.clip]) * 2);
    if (k === this.step) return;
    this.step = k;
    this.sound('step_grass', gait === 'run' ? 0.9 : 0.55, 0.62, 4);
    this.sound('far_thud', gait === 'run' ? 0.5 : 0.22, 1.5, 3);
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
  /** Anywhere behind them, and far enough off. */
  private beyond(o: Observer): boolean {
    const { player } = this, a0 = this.s.rng() * Math.PI * 2;
    for (let k = 0; k < 24; k++) {
      const a = a0 + k * 2.4, x = player.x + Math.sin(a) * S.near * 1.3, z = player.z + Math.cos(a) * S.near * 1.3;
      if (this.covered(x, z) || inStairs(x, z, 1.5) || o.facing(this.goal.set(x, player.y + 1, z))) continue;
      this.at.set(x, GROUND_Y, z);
      this.yaw = Math.atan2(player.x - x, player.z - z);
      return true;
    }
    return false;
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
    const able = d > S.throw.near && d < S.throw.far;
    // It is not going to throw anything at whoever is only waiting for that.
    if (able && this.s.rng() < (this.guarded() ? 0.3 : d > 9 ? 0.72 : 0.5)) { this.throws(); return; }
    if (d >= S.throw.far) { this.go('come'); return; }
    this.go('charge', S.charge);
    this.sound('howl', 0.55, 1.25, 7);
  }

  private throws(fade = 0.2): void { this.held_ = 0; this.weary = false; this.holds = range(this.s.rng, 0.4, 1) * this.is.holds; this.fans = this.s.rng() < this.is.fan; const flies = !this.fans && this.s.rng() < this.is.flies && this.roomy(S.over.flies), clip = this.fans ? 'LanzarAbanico' : flies ? (this.side > 0 ? 'AlVueloI' : 'AlVueloD') : this.pick(THROWS); this.go('throw', this.length[clip]); this.play(clip, fade); this.sound('splinter', 0.9, 0.6 * this.is.rate); }
  private get flying_(): boolean { return this.clip === 'AlVueloI' || this.clip === 'AlVueloD'; }
  /** When it lets go. */
  private get frees(): number { return this.clip === 'LanzarAmago' ? AGAIN : S.throw.at; }
  private swipes(): void { const clip = this.pick(HANDS); this.go('swipe', this.length[clip]); this.play(clip, 0.14); this.sound('cloth', 0.9, 0.5, 6); }
  /** With nothing in its hand, for once: it calls them over, or cracks its neck, or claps, if it has just got them. Whoever is near enough then has it to themselves. */
  private taunts(): void { const clip = this.gloats ? 'Aplaudir' : this.pick(TAUNTS); this.gloats = false; this.go('taunt', this.length[clip]); this.play(clip, 0.3); }
  private roars(): void {
    const clip = this.phase === 2 && comfort.calm ? 'Rugir' : ROARS[this.phase]!;
    this.go('roar', this.length[clip]);
    this.play(clip);
    this.sound('howl', 1, [1, 0.82, 0.58][this.phase]!, 12);
    this.tell(SAYS[this.phase]!);
  }

  // -------------------------------------------------------------- what is done to it

  /** What it threw is on its way back, and is there in so long. */
  returned(_: Loose, seconds: number): void {
    if (!this.up) { this.due = seconds; this.go('catch', this.length.Coger); return; }
    // It may have seen it coming.
    const able = this.act === 'stand' || (this.act === 'throw' && this.done) || this.act === 'bat';
    // It is only just down, or has done nothing else lately: that one it gets.
    if (!able || (this.act === 'throw' && this.flying_)) return;
    if (this.rally < this.is.rallies && this.s.rng() < this.is.bats) { this.due = seconds; this.go('bat', seconds + 0.75); return; }
    if (this.slips >= this.is.slips || this.s.rng() >= this.is.dodges || !this.roomy(S.over.dodge)) return;
    this.slips++;
    this.due = seconds;
    this.go('dodge', 9);
  }
  struck(): void | 'caught' | 'batted' {
    this.due = 0;
    if (!this.up) { this.flying = null; this.caught++; return 'caught'; }
    if (this.act === 'bat' && !this.done) {
      this.done = true;
      this.rally++;
      this.flown = 0;
      this.sound('splinter', 1, 1.3, 7);
      return 'batted';
    }
    this.gets();
  }
  /** Who there is to reach by hand. */
  reachable(): readonly Near[] { return this.group.visible && (this.up || FOND.has(this.act) || this.act === 'greet') ? [{ at: this.at.clone().setY(this.at.y + 1.6), r: 0.5, cut: () => this.slashed() }] : []; }
  /** It has been cut. That is as good as one of its own, if it was open to it. */
  private slashed(): boolean {
    if (!this.up) { if (FOND.has(this.act)) this.refused(); return this.act === 'show'; }
    if (!OPEN.has(this.act) && !(this.act === 'swipe' && this.done) && !(this.act === 'throw' && (!this.done || (this.flying_ && this.t > OVER.flies[1]))) && !(this.act === 'leap' && this.t > OVER.leap[1]) && !(this.act === 'dodge' && this.done && this.t > OVER.dodge[1])) return false;
    this.gets('Doblarse');
    return true;
  }
  private gets(how: Clip = this.pick(HURTS)): void {
    if (this.act === 'fall' || this.act === 'gone' || this.act === 'away' || this.act === 'turn' || this.act === 'rise') return;
    this.gloats = false;
    this.slips = 0;
    this.hits++;
    this.rally = 0;
    this.flying = null;
    this.sound('howl', 1, this.hits >= S.hits ? 0.7 : 1.5, 9);
    this.sound('splinter', 1, 0.8);
    this.again = false;
    this.tries = 0;
    if (this.hits >= S.hits) { this.go('fall'); this.play('Caer', 0.15); this.tell(SAYS[3], 1.4); return; }
    // It goes down, and says what it was not going to.
    if (this.hits % S.each === 0) { this.go('turn'); this.play('Encajar', 0.1); this.tell(SAYS[this.phase]!, 1.6); return; }
    this.tell(STUNG[this.hits] ?? [], 0.8);
    this.go('struck', this.length[how]);
    this.play(how, 0.1);
  }
  landed(_: Loose, at: Vector3): void {
    this.flying = null;
    this.rally = 0;
    if (!this.up) return;
    if (at.y < GROUND_Y + swell(at.x, at.z) + 1.2 && !inStairs(at.x, at.z, 1.5)) this.fires.light(at.x, GROUND_Y + swell(at.x, at.z), at.z);
    if (Math.hypot(at.x - this.player.x, at.z - this.player.z) < 0.7 && at.y < this.player.y + 2) { this.tries = 0; this.gloats = true; this.onHurt(S.hurt.ray, this.at); }
  }

  // -------------------------------------------------------------- every frame

  update(dt: number, player: Vector3, o: Observer): void {
    this.player.copy(player);
    this.eye.copy(o.eye);
    this.t += this.holding(dt) ? 0 : dt * (this.act === 'throw' || this.act === 'swipe' ? this.is.rate : 1);
    if (this.act !== 'gone') this.behave(dt, o);
    this.treads(dt);
    const burnt = this.fires.update(dt, player);
    if (burnt && this.act !== 'fall' && this.act !== 'gone') this.onHurt(S.hurt.fire, burnt);
    const { group, at } = this;
    at.y = GROUND_Y + swell(at.x, at.z);
    group.visible = this.act !== 'away' && this.act !== 'gone' && !(this.act === 'out' && this.placed);
    this.flown += dt;
    if (this.flown > S.dark.flight) this.flying = null;
    if (group.visible) {
      this.steps();
      // The last of them is not seen to move, only to have moved.
      this.frozen += dt;
      const still = this.phase === 2 && !comfort.calm && this.act !== 'bat' && this.act !== 'fall' && this.act !== 'turn' && this.act !== 'throw' && this.act !== 'rise' && this.act !== 'dodge' && this.act !== 'leap';
      if (!still || this.frozen >= 1 / S.still) { this.pose(this.frozen); this.frozen = 0; }
      this.chest.getWorldPosition(this.position);
    } else this.position.set(at.x, at.y + 2.3, at.z);
    this.shine(dt);
  }

  /** How it stands, `dt` seconds later, with its head and its mouth its own. */
  private pose(dt: number): void {
    const { group, held, neck, jaw, extra, turned } = this, voice = this.s.voice(), mine = voice.saying?.startsWith('sun') ? voice.his[0] : 0, wrong = this.phase === 2 && !comfort.calm && this.act !== 'fall';
    group.position.copy(this.at);
    group.rotation.set(0, this.yaw, -this.lean, 'YXZ');
    this.tall = damp(this.tall, !this.up || comfort.calm || this.act === 'fall' ? 1 : this.is.tall, 1.2, dt);
    group.scale.set(1, this.tall, 1);
    neck.quaternion.copy(held.neck); jaw.quaternion.copy(held.jaw);
    this.mixer.update(dt);
    this.heard();
    held.neck.copy(neck.quaternion); held.jaw.copy(jaw.quaternion);
    // Every so often it is on wrong, a different way each time.
    if (wrong && (this.twitch -= dt) <= 0) { this.twitch = range(this.s.rng, 0.5, 2.6); this.tiltTo = range(this.s.rng, 0.2, 0.75) * (this.s.rng() < 0.5 ? -1 : 1); }
    if (!wrong) this.tiltTo = 0;
    this.tilt = damp(this.tilt, this.tiltTo, 16, dt);
    // The last thing it says down there it says to their face.
    this.lift = damp(this.lift, this.act === 'turn' && this.done && (voice.saying === 'sunRan' || voice.saying === 'sunMyself') ? S.lift : 0, 5, dt);
    this.ajar = damp(this.ajar, mine * 0.5, 22, dt);
    neck.quaternion.multiply(extra.setFromEuler(turned.set(this.lift, 0, this.tilt)));
    jaw.quaternion.multiply(extra.setFromEuler(turned.set(this.ajar, 0, 0)));
    group.updateMatrixWorld(true);
    neck.getWorldPosition(this.mouth);
  }

  private shine(dt: number): void {
    const { light, skin, air } = this, p = this.is, voice = this.s.voice(), down = this.act === 'fall' || this.act === 'gone', kind = down && voice.saying !== null, [r, g, b] = this.act === 'gone' ? S.phases[0].air : p.air;
    const { act } = this, angry = this.up || act === 'show' || (act === 'hide' && this.t > S.kind.turns), night = this.dark, blind = night > 0 && !comfort.calm;
    // One light after another, and not at once: the eye has to have time to look for the next.
    this.night = night > this.night ? Math.min(night, this.night + dt / S.dark.comes) : damp(this.night, night, 0.6, dt);
    const day = act === 'turn' && this.phase === 2 ? 0.3 : p.day;
    light.strength = damp(light.strength, act === 'gone' ? 1 : down ? (night ? 0.05 : 0.12) : voice.saying === 'sunMyself' ? 0.02 : this.up ? day : angry ? (act === 'show' && skin.eyes.value > 0 && skin.eyes.value < 1 ? S.kind.digs : S.kind.dims) : this.met > 0 || act === 'greet' ? 1 : this.lead.day, down ? 0.7 : 0.9, dt);
    const own = act === 'fall' ? (kind ? 0.4 : 0.05) : act === 'glimpse' ? 0.2 : !this.up ? (angry ? 0.12 : p.glow) : blind ? (act === 'out' ? 0 : act === 'loom' ? (this.close ? S.dark.face : 0.015) : act === 'throw' ? 0.06 : act === 'rise' ? 0.02 : act === 'roar' ? S.dark.face : act === 'charge' || act === 'swipe' ? 0.3 : 0.05) : act === 'throw' || act === 'roar' ? p.glow * 2 : p.glow;
    this.glow.value = damp(this.glow.value, own, act === 'out' || (act === 'loom' && this.close) || (blind && act === 'roar') ? 11 : 3, dt);
    this.burns(dt, blind);
    // It changes while it is down, no faster than it can be watched. And at the end there is something of the first left.
    skin.worn.value = damp(skin.worn.value, down || !angry ? 0 : this.worst(p.worn), 0.42, dt);
    skin.kind.value = damp(skin.kind.value, down || !angry ? 1 : 0, down ? 0.5 : 2.2, dt);
    // Its eyes come last, and once they are there they stay.
    if (this.up) skin.eyes.value = 1; else if (act === 'show' && (this.clip === 'Ojos' || this.clip === 'OjosPie')) skin.eyes.value = this.dug(this.playing!.time); else if (act === 'show') skin.eyes.value = Math.min(1, skin.eyes.value + (this.t > S.kind.opens || this.clip !== 'Destaparse' ? dt / S.kind.eyes : 0)); else skin.eyes.value = 0;
    skin.burn.value = damp(skin.burn.value, down || !angry ? 0 : p.burn, 0.8, dt);
    if (angry) air.setRGB(damp(air.r, r, 0.5, dt), damp(air.g, g, 0.5, dt), damp(air.b, b, 0.5, dt)); else air.setRGB(1, 1, 1);
    if (down || act === 'out' || act === 'loom') return;
    // It gets to where it is going without being seen, but the light has to go all the way round.
    const from = this.up || this.act !== 'away' && this.act !== 'glimpse' ? this.at : this.lead, to = Math.atan2(from.x - this.player.x, from.z - this.player.z), off = turnTo(light.yaw, to), most = S.swing * dt;
    light.yaw += Math.max(-most, Math.min(most, off * Math.min(1, dt * 3)));
  }

  /** How much of an eye there is by then. What its fingers make is a hole, that they widen; and the rest of its face comes after it. */
  private dug(t: number): number { return t < EYES.in ? 0 : 0.16 * smoothstep(EYES.in, EYES.in + 0.06, t) + 0.16 * smoothstep(EYES.in + 0.3, EYES.out, t) + 0.68 * smoothstep(...EYES.rest, t); }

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
    else {
      // Or what is still burning on the ground.
      const fire = this.fires.nearest(this.player);
      if (fire) ember.value.set(fire.at.x, fire.at.y + 0.6, fire.at.z, S.fires.reach * fire.how); else ember.value.w = damp(ember.value.w, 0, 9, dt);
    }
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

  /** Where it burnt, waiting for them. */
  private sit(o: Observer): void {
    const { at, player, head } = this;
    at.set(nearest(placeX('burnt'), player.x), GROUND_Y, nearest(placeZ('burnt'), player.z));
    // It has always been there: nobody sees it come.
    if (o.sees(head.set(at.x, GROUND_Y + swell(at.x, at.z) + 1.2, at.z))) return;
    this.yaw = Math.atan2(player.x - at.x, player.z - at.z);
    this.go('sit');
    this.waved = false;
    this.play('Esperar', 0);
  }

  /** Once what is being done has been done, on to the other. */
  private then(next: Clip, fade = 0.35): void { if (this.clip !== next && this.t >= this.length[this.clip] - fade) this.play(next, fade); }
  /** One after another, from one that has been said to them. */
  private chats(): void { this.go('chat'); this.tell(KIND.talks); }
  private plays(): void { this.due = 0; this.go('toss', this.length.Tirar); this.play('Tirar', 0.35); this.tell(['sunCatch'], 0.3); }
  /** They are going away while it talks to them. It goes after them, and asks once. Whoever goes on has said no. */
  private left(dt: number, d: number): boolean {
    const K = S.kind;
    this.leaving = d > K.far || this.safe() ? this.leaving + dt : Math.max(0, this.leaving - 2 * dt);
    if (this.leaving > 0.8) this.tell(['sunWhere']);
    if (this.leaving < K.leaves) return false;
    this.refused();
    return true;
  }
  /** That was a no, and it is still on its feet. Whoever is too far off to see what it does to itself only sees what comes of it. */
  private refused(): void {
    this.s.voice().keep(ALL);
    if (comfort.calm || this.safe() || this.far() > S.kind.sees) { this.angers(); return; }
    this.flying = null; this.due = this.leaving = 0;
    this.go('show');
    this.play('OjosPie', 0.4);
    this.sound('splinter', 0.8, 0.5, 8);
    this.tell(['sunNicely'], 1);
  }
  /** Its hands go with what it says, and between one thing and the next they talk as well. */
  private talks(): void {
    const line = this.s.voice().saying;
    if (line !== this.told) { this.told = line; const how = line && GESTURES[line]; if (how) { this.play(how, 0.35); return; } }
    if (this.telling) return;
    this.play(line && (LINES[line] as Line).him ? 'Hablar' : 'Contento', 0.45);
  }
  private get telling(): boolean { return TELLS.has(this.clip) && (this.clip === 'Caido' || this.playing!.time < this.length[this.clip] - 0.4); }
  /** Once more, from wherever there is room for it. */
  private again_(d: number): void { if (d > S.throw.near * 0.6 && d < S.kind.near + 2 && this.open()) this.plays(); else this.go('chat'); }
  /** It has had enough of being nice. */
  private angers(): void { this.up = true; this.leaving = this.tries = this.met = 0; this.roars(); }
  /** With one in its hand: as long as they have their finger up it does not let go, up to a point. */
  private holding(dt: number): boolean {
    const { playing } = this, wait = this.act === 'throw' && !this.done && this.t > S.throw.holds && this.t < this.frees && this.held_ < this.holds && this.guarded();
    if (this.act === 'throw' && playing) playing.setEffectiveTimeScale(wait ? 0 : this.quick(this.clip));
    if (wait) this.held_ += dt;
    return wait;
  }
  private waits(fade: number): void { if (this.phase === 2 && !comfort.calm) { this.go('stand', 0.3); this.rests(fade); return; } const [least, most] = this.is.wait; this.go('stand', range(this.s.rng, least, most)); this.rests(fade); }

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
          else if (this.met > 0) { if (this.t > 1) this.sit(o); }
          else if (this.lead.dark && !comfort.calm && Math.hypot(this.lead.x - player.x, this.lead.z - player.z) > S.glimpse) {
            at.set(this.lead.x, GROUND_Y, this.lead.z);
            this.yaw = Math.atan2(player.x - at.x, player.z - at.z);
            this.go('glimpse');
            this.play('Contento', 0, 2);
          }
          return;
        }
        if (this.t < this.until || this.safe()) return;
        const t = this.hideout(S.near, o);
        if (t) this.behind(t);
        // Where there is no tree to come from behind, it comes from where they are not looking.
        else if (++this.lost < 5 || !this.beyond(o)) { this.until = this.t + 0.7; return; }
        this.lost = 0;
        this.watched = this.unwatched = 0;
        this.go('come');
        this.play(STANDS[this.phase]!, 0);
        return;
      }
      case 'glimpse':
        // It is not there any more when there is light to see it by.
        if (!this.lead.dark || d < S.glimpse) this.go('away');
        return;
      case 'out': {
        if (this.safe()) { this.go('away', S.again[0]); return; }
        if (!this.placed) { if (this.t < 0.4) return; if (!this.stand(o)) { if (this.t > S.dark.nowhere) this.go('away', 0); else this.until = Math.max(this.until, this.t + 0.8); return; } this.placed = true; this.step = 0; if (this.close) this.play('Buscar', 0, S.dark.stoops); else this.rests(0); return; }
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
        // It has seen them. It has been waiting for somebody to.
        if (d < S.kind.waves && seen && !this.waved) { this.waved = true; this.t = 0; this.play('Saludar', 0.3); }
        if (this.clip === 'Saludar') this.then('Esperar');
        this.face(dt, player.x, player.z, 0.8);
        if (d > S.wakes) return;
        this.watched = 0;
        this.go('greet');
        this.met = Math.max(1, this.met);
        this.tell(KIND.comes);
        return;
      case 'greet': {
        // It says that they need not get up, and then remembers which of them is on the ground.
        const voice = this.s.voice();
        if (this.left(dt, d)) return;
        if (this.clip === 'Saludar') this.then('Esperar');
        if (this.clip === 'Esperar' || this.clip === 'Saludar') { if (voice.saying === 'sunHello' ? (this.saying += dt) > S.kind.stands : this.t > 1.5 && voice.quiet) { this.saying = 0; this.t = 0; this.play('Ponerse', 0.4); } return; }
        if (this.clip === 'Ponerse') { this.then('Contento'); return; }
        this.talks();
        this.face(dt, player.x, player.z, 4);
        this.sways(dt, S.kind.side, Math.max(S.kind.near, d));
        if (voice.quiet) { if (this.met > 1) this.go('follow'); else this.chats(); }
        return;
      }
      case 'chat':
        if (this.left(dt, d)) return;
        this.face(dt, player.x, player.z, 3);
        // A little nearer, meanwhile: far enough to throw something.
        if (d > S.kind.near + (this.telling ? 2.5 : 0) || !this.open()) { this.walk(dt, player, 'walk'); return; }
        this.talks();
        this.sways(dt, S.kind.side, S.kind.near);
        if (this.t < 1 || !this.s.voice().quiet || this.telling) return;
        if (d > S.throw.near * 0.6) this.plays(); else if (this.t > S.kind.bored) { this.met = 2; this.go('follow'); }
        return;
      case 'toss': {
        this.face(dt, this.eye.x, this.eye.z, 6);
        this.sways(dt, S.kind.side, S.kind.near);
        if (!this.done && this.t >= S.throw.at) {
          this.done = true;
          this.tries++;
          this.hand.getWorldPosition(this.last);
          this.flown = 0;
          this.flying = this.s.toss('sun_ray', this.last, this.goal.copy(this.eye).setY(this.eye.y - S.throw.under), S.kind.speed, this);
          this.sound('cloth', 0.7, 0.8, 6);
        }
        if (this.clip === 'Tirar') this.then('Contento'); else if (this.done) this.talks();
        if (!this.done || this.flying || this.t < this.until) return;
        // They have let it go by. It explains, as one does to a child.
        if (this.tries >= S.kind.tries) { this.met = 2; this.go('follow'); return; }
        if (this.clip !== 'Tirar' && !this.asked) { this.asked = true; this.tell(['sunGive']); return; }
        if (this.s.voice().quiet) this.again_(d);
        return;
      }
      case 'catch':
        this.face(dt, player.x, player.z, 5);
        this.sways(dt, S.kind.side, S.kind.near);
        // Its hands are there when that is.
        if (this.due > 0) { this.due -= dt; if (this.due <= CAUGHT && this.clip !== 'Coger') this.play('Coger', 0.12, CAUGHT - Math.max(0, this.due)); if (this.due <= -0.6) { this.due = 0; this.flying = null; } this.t = 0; return; }
        if (!this.done) { this.done = true; this.sound('cloth', 0.8, 1.1, 5); this.tell([KIND.back[Math.min(this.caught, 2) - 1] ?? 'sunBack'], 0.5); }
        if (this.t < this.length.Coger - CAUGHT) return;
        this.talks();
        if (!this.s.voice().quiet || this.telling) return;
        if (this.caught >= S.kind.plays) { this.met = 2; this.go('follow'); } else this.again_(d);
        return;
      case 'follow':
        // It wants to be with them, and not so far away.
        if (this.left(dt, d)) return;
        if (d > S.kind.by && this.t < 12) { this.walk(dt, player, 'walk'); return; }
        this.go('ask');
        this.play('Contento', 0.4);
        this.tell(KIND.asks, 0.4);
        return;
      case 'ask':
        if (this.left(dt, d)) return;
        // Round and about them all the while, until it has heard what they say.
        this.face(dt, player.x, player.z, 4);
        if (this.s.voice().saying !== 'sunMustgo' && this.s.voice().saying !== 'sunSmall') this.sways(dt, S.kind.side, S.kind.by);
        this.talks();
        if (this.t < 1 || !this.s.voice().quiet || (this.telling && this.playing!.time < 1.6)) return;
        this.go('settle');
        this.play('Sentarse', 0.6);
        return;
      case 'settle':
        if (this.t < this.length.Sentarse - 0.2) return;
        this.go('hide');
        this.play('Taparse', 0.3);
        this.sound('breath', 0.9, 1.1, 6);
        return;
      case 'hide':
        // Nothing but that, for a while; and what is behind its hands is not what went in.
        this.then('Llorar', 0.25);
        if (this.t > 2.6) this.tell(['sunCrying']);
        if (this.t < S.kind.hides || !this.s.voice().quiet) return;
        this.go('show');
        this.play(comfort.calm ? 'Destaparse' : 'Ojos', 0.4);
        this.sound('splinter', 0.8, 0.5, 8);
        if (comfort.calm) this.tell(KIND.leaves, 3.1); else this.tell(['sunNicely'], 1);
        return;
      case 'show':
        // There was nothing there to look with. So it finishes itself, with its fingers, and now it looks at them.
        if (this.clip === 'Ojos' || this.clip === 'OjosPie') {
          this.face(dt, player.x, player.z, 2);
          if (this.unwatched > 1.5 && d > S.kind.sees) { this.angers(); return; }
          if (!this.done && this.t > EYES.says) { this.done = true; this.tell(['sunLeave']); }
          if (this.t < this.length[this.clip] - 0.1 || !this.s.voice().quiet) return;
          if (this.clip === 'OjosPie') { this.angers(); return; }
          this.t = 0;
          this.play('Erguirse', 0.3);
          return;
        }
        if (this.clip === 'Erguirse') { if (this.t > this.length.Erguirse - 0.1) this.angers(); return; }
        if (this.clip === 'Destaparse' && this.t > S.kind.opens && !this.done) { this.done = true; this.sound('splinter', 1, 0.8, 6); this.sound('intake', 0.8, 0.7, 5); }
        if (this.clip === 'Destaparse' && this.t >= this.length.Destaparse - 0.3 && this.s.voice().quiet) { this.t = 0; this.play('Erguirse', 0.4); }
        return;
      case 'rise':
        // Its face first, and then all the rest of it.
        if (this.t > 3.4 && !this.done) { this.done = true; this.sound('splinter', 0.9, 0.5, 8); this.sound('far_thud', 0.8, 1, 8); }
        if (this.t > 4.2) this.face(dt, player.x, player.z, 2.2);
        if (this.t >= this.until) this.roars();
        return;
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
        this.walk(dt, player, 'walk');
        if (d < S.roar && (this.watched > 0.6 || d < 7)) this.roars();
        return;
      case 'roar':
        this.face(dt, player.x, player.z, 4);
        if (this.t >= this.until) { if (this.phase === 2 && !comfort.calm) this.vanish(); else if (d > 4 && this.open()) this.throws(); else this.next(); }
        return;
      case 'stand':
        this.face(dt, player.x, player.z, 5);
        if (this.sways(dt, this.is.side, Math.min(S.sways.near[1], Math.max(S.sways.near[0], d))) && !this.flying && d > S.over.from && this.s.rng() < this.is.leaps && this.leaps()) return;
        // Not before what it threw has come down, or come back.
        if (this.phase === 2 && !comfort.calm) { if (this.t >= this.until && !this.flying) this.vanish(); return; }
        if (this.t < this.until && d >= 3) return;
        if (d > S.over.from && !this.flying && this.s.rng() < this.is.leaps * 0.4 && this.leaps()) return;
        if (d > S.taunts.from && this.open() && this.s.rng() < (this.gloats ? S.taunts.gloats : this.is.taunt)) this.taunts(); else this.next();
        return;
      case 'taunt':
        this.face(dt, player.x, player.z, 5);
        if (this.t >= this.until - 0.25) this.next();
        return;
      case 'throw':
        this.face(dt, this.eye.x, this.eye.z, 7);
        // Whoever has their finger up all along is not thrown at for ever: it has its hands.
        if (!this.done && !this.weary && this.held_ >= this.holds) {
          this.weary = true;
          this.ran = !this.ran && this.guarded() && this.open() && this.s.rng() < this.is.quits;
          if (this.ran) { this.go('charge', S.charge); this.sound('howl', 0.6, 1.2, 7); return; }
        }
        // Nor does it stand there to be thrown at, but for a moment as it lets go.
        if (this.flying_) { if (this.t < 0.9) this.sways(dt, this.is.side * 0.5, Math.min(S.sways.near[1], Math.max(S.sways.near[0], d))); else { const way = this.clip === 'AlVueloI' ? 1 : -1; if (this.side !== way) this.side = way; this.glides(dt, OVER.flies, S.over.flies); } }
        else {
          // It goes the other way as soon as it has pretended to.
          if (this.clip === 'LanzarAmago' && this.t >= 1.62 && this.t - dt * this.is.rate < 1.62) { this.sways_(); this.gait_ = 1; this.sideFor = 0.9; }
          this.sways(dt, this.is.side * (this.done || this.t < S.throw.holds + 0.02 || this.clip === 'LanzarAmago' ? 1 : 0.35), Math.min(S.sways.near[1], Math.max(S.sways.near[0], d)));
        }
        if (!this.done && this.t >= this.frees) {
          this.done = true;
          this.tries++;
          this.hand.getWorldPosition(this.last);
          this.flown = 0;
          this.rally = 0;
          this.flying = this.s.toss('sun_ray', this.last, this.goal.copy(this.eye).setY(this.eye.y - S.throw.under), this.is.speed, this);
          // Three at once, now and then: one to each side of where they are, for whoever was going to step out of the way.
          if (this.fans) for (const side of [-1, 1]) { const dx = this.eye.x - this.last.x, dz = this.eye.z - this.last.z, l = Math.hypot(dx, dz) || 1; this.s.toss('sun_ray', this.last, this.goal.set(this.eye.x + (dz / l) * side * S.throw.apart, GROUND_Y + swell(this.eye.x, this.eye.z), this.eye.z - (dx / l) * side * S.throw.apart), this.is.speed, this); }
          this.sound('cloth', 1, 0.55, 6);
        }
        if (this.t < this.until) return;
        this.again = !this.again && this.s.rng() < this.is.twice && this.open();
        if (this.again) { this.throws(0.1); return; }
        this.waits(0.4);
        return;
      case 'leap':
        this.face(dt, player.x, player.z, 6);
        this.glides(dt, OVER.leap, S.over.leap);
        if (this.t < this.until - 0.15) return;
        if (this.phase === 2 && !comfort.calm) { this.vanish(); return; }
        if (this.hops < 1 && d > S.over.from && this.s.rng() < this.is.leaps * 0.5 && this.leaps()) { this.hops++; return; }
        this.hops = 0;
        this.next();
        return;
      case 'dodge':
        this.face(dt, player.x, player.z, 7);
        if (!this.done) {
          // It waits for it, and goes when it is nearly there. From close by there is not the time.
          if ((this.due -= dt) > S.over.before) return;
          const clip = this.side > 0 ? 'EsquivaI' : 'EsquivaD';
          this.go('dodge', this.length[clip]);
          this.done = true;
          this.flying = null;
          this.tries = 0;
          this.play(clip, 0.06);
        }
        this.glides(dt, OVER.dodge, S.over.dodge);
        if (this.t < this.until - 0.2) return;
        if (this.phase === 2 && !comfort.calm) { this.vanish(); return; }
        if (this.open() && d > S.throw.near && this.s.rng() < 0.6) this.throws(0.15); else this.next();
        return;
      case 'charge':
        if (this.safe() || this.t > this.until) { this.flee(16); this.go('back', 5); return; }
        this.walk(dt, player, 'run');
        if (d < S.reach) { this.swipes(); }
        return;
      case 'swipe':
        if (this.t < S.swipe.at) {
          // It throws itself after its hand. Where to is settled a little before.
          if (this.t < S.swipe.at - S.swipe.sure) this.face(dt, player.x, player.z, 5);
          if (d > 1.3) this.lunges(dt * S.swipe.lunge * this.is.rate);
        }
        else if (!this.done) { this.done = true; if (d < S.swipe.reach && Math.abs(turnTo(this.yaw, Math.atan2(player.x - at.x, player.z - at.z))) < S.swipe.wide && !this.safe()) { this.gloats = true; this.onHurt(S.hurt.hand, at); } }
        if (this.t < this.until) return;
        // Again at once, if they are still there.
        if (d < S.swipe.reach + 0.8 && !this.safe() && this.s.rng() < this.is.twice) { this.swipes(); return; }
        if (this.phase === 2 && !comfort.calm) { this.vanish(); return; }
        this.flee(range(this.s.rng, 9, 13));
        this.go('back', 4);
        return;
      case 'bat':
        this.face(dt, player.x, player.z, 7);
        this.sways(dt, this.is.side * 0.6, Math.min(S.sways.near[1], Math.max(S.sways.near[0], d)));
        if (this.due > 0 && (this.due -= dt) <= BATS / this.is.rate && this.clip !== 'Rechazar') this.play('Rechazar', 0.1, Math.max(0, BATS - this.due * this.is.rate));
        if (this.t >= this.until) this.waits(0.3);
        return;
      case 'back':
        if (this.walk(dt, this.goal, 'run') < 1.5 || this.t > this.until) {
          if (this.safe()) { if (this.unwatched > 0.4) this.go('away', S.again[0]); else this.until += 1; return; }
          this.waits(0.35);
        }
        return;
      case 'search':
        if (this.open()) { this.go('stand', 0.5); this.rests(0.35); return; }
        if (this.done) {
          if (this.t < this.until) return;
          // It has lost them. It goes, and begins again from somewhere else.
          this.last.copy(player);
          this.go('search', 9);
          return;
        }
        if (this.walk(dt, this.last, 'walk') < 1.4 || this.t > this.until) { this.done = true; this.t = 0; this.until = this.length.Buscar; this.play('Buscar', 0.4); this.sound('breath', 1, 1.2, 6); }
        return;
      case 'struck':
        if (this.t >= this.until) { if (this.phase === 2 && !comfort.calm) { this.vanish(); return; } this.flee(range(this.s.rng, 9, 13)); this.go('back', 4); }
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
