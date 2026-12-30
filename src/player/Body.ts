import { AnimationMixer, BufferGeometry, Color, Group, MeshBasicMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3, type AnimationAction, type AnimationClip, type Bone, type Material, type MeshLambertMaterial, type MeshStandardMaterial, type Object3D, type Texture } from 'three';
import { BODY } from '../config/body.ts';
import { FACES, SHAPES, type FaceId } from '../config/faces.ts';
import type { Clothes } from '../config/settings.ts';
import type { Lips } from '../config/lips.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { angleDelta, clamp, clamp01, damp, lerp, smoothstep } from '../core/math.ts';
import { CEL, INK, type CelLook, type InkLook } from '../config/cel.ts';
import { createBodyMaterial, type BodyLighting } from '../rendering/bodyMaterial.ts';
import { inked, outline, rounded } from '../rendering/cel.ts';
import { measureHand, type HandInk } from '../rendering/handInk.ts';
import { BODY_LAYER, HEAD_LAYER } from '../rendering/layers.ts';
import { Arm, partArms, withOnly, type Grip, type Side } from './arm.ts';
import type { PlayerController } from './PlayerController.ts';

const P = CONFIG.player;
/** What would be in the way of the player's own eyes. */
const HEAD = new Set(['Zen_cabeza', 'Zen_ojos', 'Zen_pelo']);
const WHOLE = ['Reposo', 'Andar', 'Trotar', 'Correr', 'Agachado', 'Agachado_andar', 'Saltar_aire', 'Saltar_caer', 'Sentado', 'Despertar'] as const;
/** These only move the arms, over whatever the rest is doing. */
const ARMS = { Interactuar: /_R$/, Leer: /_[LR]$/ } as const;
const ARM = /^(Clavicula|Brazo|Antebrazo|Mano|Indice|Corazon|Anular|Menique|Pulgar)/;
type Whole = (typeof WHOLE)[number];
type Arms = keyof typeof ARMS;
/** Against a whole body's weight of one, an arm that is asked to do something else does it. */
const FIRM = 25;
const UP = new Vector3(0, 1, 0), SIDE = new Vector3(1, 0, 0);

/** Where the light of a room comes from, and where from when they look into a glass: from over it, for their face to be seen. */
const OVERHEAD = new Vector3(-0.35, 0.85, 0.4), GLASS = new Vector3(0.32, 0.55, 0.8);

/** Where the elbow goes, seen from the front of the model. */
const OUTWARD = new Vector3(-0.5, -1, -0.35);

const alike = (m: SkinnedMesh, geometry: BufferGeometry, material: Material): SkinnedMesh => {
  const other = new SkinnedMesh(geometry, material);
  other.bind(m.skeleton, m.bindMatrix);
  other.frustumCulled = false;
  m.parent!.add(other);
  return other;
};
/** Not seen, but its shadow is. */
const shadeOf = (m: SkinnedMesh): SkinnedMesh => {
  // The same points, but how many of them are gone through is its own: none, except for its shadow.
  const own = new BufferGeometry(), { geometry: g } = m;
  own.setIndex(g.index);
  Object.assign(own, { attributes: g.attributes, morphAttributes: g.morphAttributes, morphTargetsRelative: g.morphTargetsRelative });
  const shade = alike(m, own, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  shade.castShadow = true;
  shade.onBeforeShadow = () => own.setDrawRange(0, Infinity);
  shade.onBeforeRender = () => own.setDrawRange(0, 0);
  return shade;
};

/** How far down a lid is, from 0 to 1 of a blink: it falls faster than it rises. */
export const blinking = (k: number): number => (k <= 0 || k >= 1 ? 0 : k < 0.35 ? smoothstep(0, 0.35, k) : 1 - smoothstep(0.5, 1, k));

const LID = /^(abiertos|parpado|guino)/, MOUTH = /^(abre|ancha|redonda|junta|grita|dientes|firme|baja|sonrisa)/;

const shape = (m: SkinnedMesh | null | undefined, to: Record<string, number>): void => {
  for (const name in to) { const i = m?.morphTargetDictionary?.[name]; if (i !== undefined) m!.morphTargetInfluences![i] = to[name]!; }
};

/** How each part of the player is drawn, and the line round it. */
const looksOf = (name: string): CelLook => (name === 'Zen_pelo' ? CEL.hair : name === 'Zen_ojos' ? CEL.eyes : /cabeza|manos/.test(name) ? CEL.skin : CEL.cloth);
const lineOf = (name: string): InkLook | null => (name === 'Zen_ojos' ? null : name === 'Zen_pelo' ? INK.hair : name === 'Zen_cabeza' ? INK.head : name.startsWith('Zen_manos') ? INK.hands : INK.cloth);
/** Of their head, in metres. */
const MIDDLE = new Vector3(0, 1.5, -0.02);

export interface BodyState {
  player: PlayerController;
  /** Smoothed ground under the feet. */
  floor: number;
  yaw: number;
  pitch: number;
  /** The seat they are in, if any. */
  seat: Vector3 | null;
  /** Seconds into waking up, or null. */
  waking: number | null;
  reading: boolean;
  /** What their mouth does, if they are saying something. */
  lips: Readonly<Lips>;
  shown: boolean;
  /** The head turned aside on its own. The player's eyes do not go with it. */
  aside?: number;
  /** What is in their right hand, and where, as the player sees it. */
  holding: Holding | null;
}
export interface Holding { grip: Grip; at: Vector3; turn: Quaternion; /** For mirrors. */ thing: Object3D }
/** An arm of its own, to be drawn with what it holds in front of everything else. */
export interface LooseArm { arm: Arm; root: Group; skin: SkinnedMesh[] }

/** Everything of them that is drawn, dressed in one way: the bones underneath are always the same ones. */
interface Suit {
  readonly root: Group;
  readonly cheek: SkinnedMesh | null;
  readonly eyeballs: SkinnedMesh | null;
  /** The right arm as the player's eyes see it, and what throws its shadow when they are given another. */
  readonly sleeve: SkinnedMesh[];
  readonly sleeveShade: SkinnedMesh[];
  readonly pieces: { from: SkinnedMesh; L: BufferGeometry; R: BufferGeometry }[];
}

/** The player's own body: what they see on looking down, what throws their shadow, what mirrors show. */
export class Body {
  readonly group = new Group();
  readonly light = { around: { value: new Color(1, 1, 1) }, indoors: { value: 0 }, lamp: { value: OVERHEAD.clone() } } satisfies BodyLighting;
  /** The mark over the first knuckle of their right hand and what is drawn on the back of it: 0 without, 1 with it. */
  readonly ink: HandInk = { mark: { value: 0 }, tattoo: { value: 0 }, power: { value: 0 } };
  /** What their face shows, for mirrors, and how much of each of its shapes there is by now. */
  mood: FaceId = 'plain';
  private readonly shows = Object.fromEntries(SHAPES.map(([n]) => [n, 0])) as Record<string, number>;
  /** How shut the eyes are; `held` while somebody else decides when they blink. */
  readonly eyes = { shut: 0, held: false };
  /** What they look at, from side to side and up and down, and for how long yet. */
  private readonly dart = { x: 0, y: 0, toX: 0, toY: 0, wait: 0 };
  private blink = 3;
  /** Which way the feet point. */
  yaw = 0;
  private readonly mixer: AnimationMixer;
  private readonly whole = {} as Record<Whole, AnimationAction>;
  private readonly arms = {} as Record<Arms, AnimationAction>;
  private readonly bones: Record<string, Bone> = {};
  /** The turned bones as the movement left them: the mixer does not write again what has not changed. */
  private readonly before = new Map<Bone, Quaternion>();
  private readonly turn = new Quaternion();
  private readonly weights = {} as Record<Whole, number>;
  private time = 0;
  private moving = 0;
  private turning = false;
  private shuffle = 0;
  private backwards = false;
  private crouch = 0;
  private air = 0;
  private sit = 0;
  private landed = 10;
  private reached = 10;
  private read = 0;
  private readonly last = new Vector3();
  private fresh = true;
  private readonly rightArm: Arm;
  private readonly suits = new Map<Clothes, Suit>();
  private suit: Suit;
  /** What they have on. */
  worn: Clothes = 'uniform';
  /** Pictures that more than one way of dressing has in common, by the name of what is drawn with them. */
  private readonly skins = new Map<string, MeshStandardMaterial>();
  private readonly v = { at: new Vector3(), shoulder: new Vector3(), turn: new Quaternion(), own: new Quaternion(), lamp: new Vector3() };

  constructor(model: Group) {
    model.traverse((o) => { if ((o as Bone).isBone) this.bones[o.name] = o as Bone; });
    this.suit = this.fit(model);
    this.suits.set(this.worn, this.suit);
    this.rightArm = new Arm(this.bones, 'R');
    this.group.add(model);
    this.group.visible = false;
    this.mixer = new AnimationMixer(model);
    const clip = (name: string): AnimationClip => {
      const c = model.animations.find((a) => a.name === name);
      if (!c) throw new Error(`The body does not know "${name}"`);
      // They were made when the face had fewer shapes, and would write nothing at all where the others are.
      c.tracks = c.tracks.filter((t) => !t.name.endsWith('morphTargetInfluences'));
      return c;
    };
    const ready = (c: AnimationClip): AnimationAction => { const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); return a; };
    for (const n of WHOLE) this.whole[n] = ready(clip(n));
    for (const n of Object.keys(ARMS) as Arms[]) {
      const c = clip(n).clone();
      c.tracks = c.tracks.filter((t) => { const bone = t.name.split('.')[0]!; return ARM.test(bone) && ARMS[n].test(bone); });
      this.arms[n] = ready(c);
    }
    for (const n of [...Object.keys(BODY.back), 'Cabeza', ...Object.keys(this.bones).filter((b) => /_R$/.test(b) && ARM.test(b))]) this.before.set(this.bones[n]!, this.bones[n]!.quaternion.clone());
  }

  /** Makes a model ready to be drawn as them. */
  private fit(model: Group): Suit {
    const own: SkinnedMesh[] = [];
    const sleeve: SkinnedMesh[] = [], sleeveShade: SkinnedMesh[] = [], pieces: Suit['pieces'] = [], root = new Group();
    let cheek: SkinnedMesh | null = null, eyeballs: SkinnedMesh | null = null;
    model.traverse((o) => { if (o instanceof SkinnedMesh) own.push(o); });
    own[0]!.parent!.add(root);
    for (const m of own) root.add(m);
    const made = new Map<unknown, ReturnType<typeof createBodyMaterial>>();
    for (const m of own) {
      const given = m.material as MeshStandardMaterial, from = this.skins.get(given.name) ?? given, key = `${from.uuid} ${Object.keys(CEL).find((k) => CEL[k as keyof typeof CEL] === looksOf(m.name))}`, face = m.name === 'Zen_cabeza', material = (face ? undefined : made.get(key)) ?? createBodyMaterial(from, this.light, face ? null : this.ink, looksOf(m.name));
      if (face) cheek = m; else made.set(key, material);
      this.skins.set(from.name, from);
      m.material = material;
      outline(m.geometry);
      if (m.name === 'Zen_cabeza') rounded(m, MIDDLE, 0.72, 0.8); else if (m.name === 'Zen_pelo') rounded(m, MIDDLE, 0.62);
      m.receiveShadow = true;
      m.frustumCulled = false;
      if (m.name === 'Zen_ojos') eyeballs = m;
      if (HEAD.has(m.name)) { m.layers.set(HEAD_LAYER); shadeOf(m); continue; }
      m.castShadow = true;
      m.layers.set(BODY_LAYER);
      const parts = partArms(m);
      if (!parts.R.length) continue;
      measureHand(m);
      pieces.push({ from: m, L: withOnly(m.geometry, parts.L), R: withOnly(m.geometry, parts.R) });
      const arm = alike(m, withOnly(m.geometry, parts.R), material);
      arm.name = `${m.name}_R`;
      arm.receiveShadow = arm.castShadow = true;
      arm.layers.set(BODY_LAYER);
      sleeve.push(arm);
      sleeveShade.push(shadeOf(arm));
      m.geometry = withOnly(m.geometry, [...parts.rest, ...parts.L]);
    }
    // Round what is left of each, now that the arms are apart.
    for (const m of [...own, ...sleeve]) { const line = lineOf(m.name); if (line) inked(m, line); }
    return { root, cheek, eyeballs, sleeve, sleeveShade, pieces };
  }

  has(clothes: Clothes): boolean { return this.suits.has(clothes); }

  /** The same body dressed in another way. It is made ready on its own bones, at rest, and then given theirs. */
  add(clothes: Clothes, model: Group): void {
    const suit = this.fit(model), theirs = new Map<Skeleton, Skeleton>();
    suit.root.traverse((m) => {
      if (!(m instanceof SkinnedMesh)) return;
      const was = m.skeleton, now = theirs.get(was) ?? new Skeleton(was.bones.map((b) => this.bones[b.name]!), was.boneInverses);
      theirs.set(was, now);
      m.bind(now, m.bindMatrix);
    });
    suit.root.visible = false;
    this.suit.root.parent!.add(suit.root);
    this.suits.set(clothes, suit);
  }

  wear(clothes: Clothes): void {
    const suit = this.suits.get(clothes);
    if (!suit) return;
    this.suit.root.visible = false;
    suit.root.visible = true;
    this.suit = suit;
    this.worn = clothes;
  }

  /** A hand goes out towards something. */
  reach(): void { this.reached = 0; }
  land(speed: number): void { if (speed > 2.5) this.landed = 0; }

  update(dt: number, s: BodyState): void {
    this.group.visible = s.shown;
    if (!s.shown) { this.fresh = true; return; }
    // Carried off somewhere else, and not on foot.
    if (this.last.distanceToSquared(s.player.position) > 4) this.fresh = true;
    this.last.copy(s.player.position);
    this.time += dt;
    this.steer(dt, s);
    const eyes = this.blend(dt, s);
    for (const [b, q] of this.before) b.quaternion.copy(q);
    this.mixer.update(0);
    for (const [b, q] of this.before) q.copy(b.quaternion);
    this.lookAhead(s);
    this.face(dt, s.lips);

    const g = this.group, sin = Math.sin(s.yaw), cos = Math.cos(s.yaw), back = eyes + BODY.behind + BODY.stoop * smoothstep(0.85, 1.5, -s.pitch) * (1 - this.sit);
    if (s.waking !== null) g.position.set(s.player.position.x + sin * (BODY.behind + BODY.eyes.Reposo), s.floor, s.player.position.z + cos * (BODY.behind + BODY.eyes.Reposo));
    else {
      const at = s.seat ?? s.player.position, y = s.seat ? s.seat.y - BODY.seat : s.floor;
      g.position.set(at.x + sin * back, lerp(s.floor, y, this.sit), at.z + cos * back);
    }
    // The model looks towards +Z.
    g.rotation.y = this.yaw + Math.PI;
    this.carry(s.holding);
    this.fresh = false;
  }

  /** Nobody keeps their eyes open for ever, nor on one point. A lid that comes down comes from wherever it was. */
  private face(dt: number, [open, wide, round, bite, press]: Readonly<Lips>): void {
    const { eyes, dart, time } = this, { least, most, takes } = BODY.blink, D = BODY.darts;
    if ((this.blink -= dt) < -takes) this.blink = least + (most - least) * (0.5 + 0.5 * Math.sin(time * 7.3));
    const shut = Math.max(eyes.shut, eyes.held ? 0 : blinking(-this.blink / takes));
    if ((dart.wait -= dt) < 0) { dart.wait = lerp(D.least, D.most, 0.5 + 0.5 * Math.sin(time * 5.1)); dart.toX = D.by * Math.sin(time * 11.7); dart.toY = D.by * 0.6 * Math.sin(time * 8.9); }
    dart.x = damp(dart.x, dart.toX, 45, dt);
    dart.y = damp(dart.y, dart.toY, 45, dt);
    const wanted: Readonly<Record<string, number>> = FACES[this.mood], now = this.shows, says = 1 - 0.75 * clamp01((open + wide + round + bite + press) * 1.6), look = {} as Record<string, number>;
    for (const [n, fast] of SHAPES) {
      const k = now[n] = damp(now[n]!, wanted[n] ?? 0, fast, dt);
      // A lid that is down has nowhere else to go, and a mouth that speaks does little else.
      look[n] = k * (LID.test(n) ? 1 - shut : MOUTH.test(n) ? says : 1);
    }
    const lids = Math.max(shut, look.parpadeo ?? 0);
    Object.assign(look, { parpadeo: lids, abiertos: (look.abiertos ?? 0) * (1 - lids), abre: open * 0.95 + (look.abre ?? 0), ancha: wide * 0.8 + (look.ancha ?? 0), redonda: Math.min(1, round * 0.85 + (look.redonda ?? 0)), muerde: bite, junta: Math.max(press, look.junta ?? 0) });
    shape(this.suit.cheek, look);
    shape(this.suit.eyeballs, { pequeno: look.pequeno ?? 0, lado: dart.x + (look.lado ?? 0), alto: dart.y + (look.alto ?? 0) });
  }

  /** The light on them, when they look at themselves. `yaw` is where they look. */
  lit(dt: number, looking: boolean, yaw: number): void {
    const to = this.v.lamp;
    if (looking) to.set(-Math.sin(yaw) * GLASS.z + Math.cos(yaw) * GLASS.x, GLASS.y, -Math.cos(yaw) * GLASS.z - Math.sin(yaw) * GLASS.x); else to.copy(OVERHEAD);
    this.light.lamp.value.lerp(to, 1 - Math.exp(-3 * dt));
  }

  /** As if nothing had happened. */
  calm(): void {
    this.mood = 'plain';
    Object.assign(this.eyes, { shut: 0, held: false });
  }

  /** The right arm holds what they carry. Their own eyes are given another arm for that. */
  private carry(h: Holding | null): void {
    for (const m of this.suit.sleeve) m.layers.set(h ? HEAD_LAYER : BODY_LAYER);
    for (const m of this.suit.sleeveShade) m.visible = h !== null;
    if (!h) return;
    const { v, rightArm: arm, group } = this, brazo = this.bones.Brazo_R!;
    brazo.updateWorldMatrix(true, false);
    group.getWorldQuaternion(v.own).invert();
    brazo.parent!.getWorldQuaternion(arm.outer).premultiply(v.own);
    group.worldToLocal(v.shoulder.setFromMatrixPosition(brazo.matrixWorld));
    group.worldToLocal(v.at.copy(h.at));
    arm.hold(h.grip, v.at, v.turn.copy(h.turn).premultiply(v.own), v.shoulder, OUTWARD);
    // Their arm is only so long: what it does not reach comes to the hand, and not the other way round.
    h.thing.position.copy(v.shoulder.sub(arm.origin).applyQuaternion(v.own.invert())).add(h.at);
    h.thing.quaternion.copy(h.turn);
  }

  /** Another arm like theirs, on its own. */
  loose(side: Side, material: (map: Texture | null) => Material): LooseArm {
    const root = new Group(), bones: Record<string, Bone> = {}, top = this.bones[`Brazo_${side}`]!.clone(true), skin: SkinnedMesh[] = [];
    top.traverse((b) => { b.quaternion.identity(); bones[b.name] = b as Bone; });
    root.add(top);
    for (const p of this.suit.pieces) {
      // Each has its own idea of where the bones were when it was made.
      const skeleton = new Skeleton(p.from.skeleton.bones.map((b) => bones[b.name] ?? top), p.from.skeleton.boneInverses);
      const m = new SkinnedMesh(p[side], material((p.from.material as MeshLambertMaterial).map));
      m.bind(skeleton, p.from.bindMatrix);
      m.frustumCulled = false;
      skin.push(m);
      root.add(m);
      inked(m, lineOf(p.from.name)!);
    }
    return { arm: new Arm(bones, side), root, skin };
  }

  /** Where the feet point: ahead when walking on, partly to the side when going sideways. */
  private steer(dt: number, s: BodyState): void {
    const { player } = s, v = player.velocity, speed = s.seat || s.waking !== null ? 0 : player.speed;
    this.moving = damp(this.moving, smoothstep(0.2, 0.7, speed), 10, dt);
    let target = this.yaw;
    if (speed > 0.3) {
      const way = angleDelta(s.yaw, Math.atan2(-v.x, -v.z));
      this.backwards = Math.abs(way) > (this.backwards ? 1.6 : 1.85);
      const legs = this.backwards ? angleDelta(Math.PI, way) : way;
      target = s.yaw + clamp(legs, -BODY.sideways, BODY.sideways);
      this.turning = false;
    } else {
      const off = Math.abs(angleDelta(this.yaw, s.yaw));
      if (off > BODY.twist) this.turning = true;
      else if (off < 0.08) this.turning = false;
      if (this.turning) target = s.yaw;
    }
    if (this.fresh || s.seat || s.waking !== null) this.yaw = s.yaw;
    else {
      const step = angleDelta(this.yaw, target);
      this.yaw += step * (1 - Math.exp(-dt * (speed > 0.3 ? 9 : 5)));
      // Nobody can turn further than their back allows.
      const off = angleDelta(s.yaw, this.yaw);
      if (Math.abs(off) > 1.35) this.yaw = s.yaw + Math.sign(off) * 1.35;
    }
    this.shuffle = damp(this.shuffle, this.turning ? 1 : 0, 8, dt);
  }

  /** How much of each movement there is now. Returns how far ahead of the feet the eyes are in it. */
  private blend(dt: number, s: BodyState): number {
    const { player } = s, w = this.weights, speed = player.speed, k = this.fresh ? 1e3 : 1;
    for (const n of WHOLE) w[n] = 0;
    /** What is put on top leaves that much less of the rest. */
    const over = (n: Whole, by: number): void => { for (const o of WHOLE) w[o] *= 1 - by; w[n] += by; };
    this.crouch = clamp01((P.standHeight - player.height) / (P.standHeight - P.crouchHeight));
    this.air = damp(this.air, player.grounded || s.seat || s.waking !== null ? 0 : 1, player.grounded ? 14 : 9, dt * k);
    this.sit = damp(this.sit, s.seat ? 1 : 0, 7, dt * k);
    this.landed += dt;

    w.Reposo = 1;
    const toWalk = clamp01((speed - P.stroll) / (P.walk - P.stroll)), toRun = clamp01((speed - P.walk) / (P.run - P.walk));
    over('Andar', Math.max(this.moving, this.shuffle * 0.55));
    over('Trotar', this.moving * toWalk);
    over('Correr', this.moving * toRun);
    if (this.crouch > 0.01) { over('Agachado', this.crouch); over('Agachado_andar', this.crouch * this.moving); }
    over('Saltar_caer', smoothstep(0, 0.05, this.landed) * (1 - smoothstep(0.25, 0.6, this.landed)) * (1 - 0.75 * this.moving));
    over('Saltar_aire', this.air);
    over('Sentado', this.sit);
    if (s.waking !== null) over('Despertar', 1);

    const phase = this.moving > 0.05 || !this.turning ? (this.backwards ? -player.phase : player.phase) : this.time * 1.1;
    for (const n of WHOLE) {
      const a = this.whole[n], d = a.getClip().duration;
      a.setEffectiveWeight(w[n]);
      if (w[n] <= 0) continue;
      const gait = n === 'Andar' || n === 'Trotar' || n === 'Correr' || n === 'Agachado_andar';
      a.time = gait ? (phase - Math.floor(phase)) * d
        : n === 'Saltar_caer' ? Math.min(0.08 + this.landed, d - 1e-3)
          : n === 'Despertar' ? Math.min(waking(s.waking ?? 0), d - 1e-3)
            : this.time % d;
    }
    this.gesture(dt * k, s);
    let eyes = 0;
    for (const n of Object.keys(BODY.eyes) as (keyof typeof BODY.eyes)[]) eyes += w[n] * BODY.eyes[n];
    return eyes;
  }

  private gesture(dt: number, s: BodyState): void {
    this.reached += dt;
    this.read = damp(this.read, s.reading ? 1 : 0, 8, dt);
    const { Interactuar, Leer } = this.arms, t = this.reached * 1.25, d = Interactuar.getClip().duration;
    const reach = smoothstep(0, 0.12, t) * (1 - smoothstep(d - 0.4, d, t));
    const set = (a: AnimationAction, weight: number, time: number): void => { a.setEffectiveWeight(weight < 0.002 ? 0 : weight * weight * FIRM); a.time = Math.min(time, a.getClip().duration - 1e-3); };
    set(Leer, this.read, this.time % Leer.getClip().duration);
    set(Interactuar, reach, t);
  }

  /** The back turns from the feet to where the eyes look, and the head goes up and down with them. */
  private lookAhead(s: BodyState): void {
    if (s.waking !== null) return;
    const off = angleDelta(this.yaw, s.yaw);
    for (const [n, share] of Object.entries(BODY.back)) this.bones[n]!.quaternion.premultiply(this.turn.setFromAxisAngle(UP, off * share));
    this.bones.Cuello!.quaternion.multiply(this.turn.setFromAxisAngle(SIDE, -s.pitch * 0.25));
    this.bones.Cabeza!.quaternion.multiply(this.turn.setFromAxisAngle(SIDE, -s.pitch * 0.4));
    if (s.aside) this.bones.Cabeza!.quaternion.multiply(this.turn.setFromAxisAngle(UP, s.aside));
  }
}

/** Where the movement of getting up is when the opening is at `t`. */
const waking = (t: number): number => {
  const K = BODY.waking;
  for (let i = 1; i < K.length; i++) if (t < K[i]![0]) return lerp(K[i - 1]![1], K[i]![1], (t - K[i - 1]![0]) / (K[i]![0] - K[i - 1]![0]));
  return K[K.length - 1]![1];
};
