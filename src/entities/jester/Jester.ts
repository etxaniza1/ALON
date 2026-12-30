import { AnimationMixer, type AnimationAction, type Bone, LoopOnce, LoopRepeat, Color, Euler, Group, Matrix4, Quaternion, SkinnedMesh, Vector3, type MeshStandardMaterial } from 'three';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { damp, lerp, smoothstep } from '../../core/math.ts';
import { CEL, INK } from '../../config/cel.ts';
import { createBodyMaterial, type BodyLighting } from '../../rendering/bodyMaterial.ts';
import { inked } from '../../rendering/cel.ts';
import { TWICE_LAYER, VOID_LAYER } from '../../rendering/layers.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import type { Mirror } from '../../tools/uses/lenses.ts';
import { MIRROR } from '../../world/hills/houseSite.ts';
import type { Zone } from '../../world/Zone.ts';
import type { Lips } from '../../config/lips.ts';
import { LOOKS, POSES, type HandPose, type Look, type LookId, type Pose, type PoseId } from './acting.ts';
import { createEyes, polish, type Lids } from './skin.ts';

const T = CONFIG.twice, X = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0);
const SIDES = ['Right', 'Left'] as const, FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'] as const, BACK = ['mixamorigSpine', 'mixamorigSpine1', 'mixamorigSpine2'] as const;
const HORNS = ['CuernoAbajoL', 'CuernoAbajoR', 'CuernoArribaL', 'CuernoArribaR'].flatMap((h) => [1, 2, 3, 4, 5, 6].map((n) => `${h}${n}`));
const LEGS = SIDES.flatMap((s) => ['UpLeg', 'Leg', 'Foot'].map((b) => `mixamorig${s}${b}`));
const ACTING = new Set<string>(['Jaw', 'mixamorigHips', ...LEGS, 'mixamorigNeck', 'mixamorigHead', ...BACK, ...HORNS, ...SIDES.flatMap((s) => [...['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((b) => `mixamorig${s}${b}`), ...FINGERS.flatMap((f) => [1, 2, 3].map((n) => `mixamorig${s}Hand${f}${n}`))])]);
/** How his body and his face go from one thing to the next: how fast, and how much they swing past it. The horns, slower. */
const BODY = { fast: 7.5, damp: 0.72 }, FACE = 11, HORN = { fast: 13, damp: 0.28, share: 0.2 };
/** How long an arm takes from one gesture to the next, and how much later its fingers are. Seconds. */
const ARM = { takes: 0.72, late: 0.14 };
/** How far a wrist bends, and how far a hand and its forearm turn between them. */
/** Where an elbow goes unless told: low and out. */
const LOW: HandPose['elbow'] = [0.55, -1, 0];
/** How far an upper arm turns on itself. */
const ROLL = 0.75;
const WRIST = { bend: 1.35, turn: 1.75 };
/** How high his face is. */
const HEAD = 1.72;
type Side = (typeof SIDES)[number];
interface Arm { /** Shoulder to wrist, and then the fingers. */ bones: Bone[]; wanted: HandPose; from: Quaternion[]; now: Quaternion[]; since: number }
const flat = (p: Pose): number[] => [p.lean, p.side, p.twist, p.nod, p.turn, p.tilt, p.shrug, p.sink, p.step];

/**
 * He stands behind the player, and only the glass of the bathroom seen in the hand mirror shows him.
 * He means no harm, and is gone as soon as he has been seen. But for once, in a scene, he is there.
 */
export class Jester {
  readonly group = new Group();
  private readonly light = { around: { value: new Color(1, 1, 1) }, indoors: { value: 1 }, lamp: { value: new Vector3(-0.35, 0.85, 0.4) } } satisfies BodyLighting;
  /** The light on him comes from in front of him when he faces this way across the ground. */
  lit(x: number, z: number): void { this.light.lamp.value.set(0.4 * x - 0.35 * z, 0.85, 0.4 * z + 0.35 * x); }
  private readonly mixer: AnimationMixer;
  private readonly at = new Vector3();
  /** How much of the double reflection there was a moment ago. */
  private before = 0;
  private looked = 0;
  private glimpsed = 0;
  private unseen: number = T.again;
  private readonly acts = new Map<string, AnimationAction>();
  private action: AnimationAction | null = null;
  /** Until they have met he always comes, and does not go at once: whoever is told takes it from there. */
  met = false;
  onMet: () => void = () => {};
  /** What he is asked for: who he looks at and how much, what his mouth does with each sound, how much he shakes his head, and his right hand held out with something in it. */
  readonly acting = { look: new Vector3(), eyes: 0, lips: [0, 0, 0, 0, 0] as Lips, speaks: 0, shake: 0, hand: new Vector3(), palm: new Vector3(0, 0, 1), points: new Vector3(0, 1, 0), reach: 0, curl: 0, blink: 0, sway: 0, wave: 0, /** How quickly he does things: 1, as ever. */ pace: 1 };
  private wanted: PoseId = 'still';
  private expression: LookId = 'knowing';
  private aim = flat(POSES.still);
  private readonly pose = flat(POSES.still);
  private readonly speed = new Float32Array(this.pose.length);
  private readonly arms: Record<Side, Arm> = { Right: { bones: [], wanted: POSES.still.r, from: [], now: [], since: 9 }, Left: { bones: [], wanted: POSES.still.l, from: [], now: [], since: 9 } };
  private readonly face: Look = { ...LOOKS.knowing };
  private lids: Lids | null = null;
  private readonly mouths: SkinnedMesh[] = [];
  private mouth: Record<string, number> = {};
  /** Where the horns still think that the head is, and how fast they are after it. */
  private readonly trail = new Quaternion();
  private readonly trailing = new Vector3();
  /** Where his hips are when he is only standing. */
  private readonly hips = new Vector3();
  private clock = 0;
  /** For how long he has been there, in the glass within the glass. */
  private since = 0;
  private fresh = true;
  private readonly bones = new Map<string, Bone>();
  /** The same bones as his movements left them: the mixer does not write again what has not changed. */
  private readonly own = new Map<Bone, Quaternion>();

  constructor(model: Group) {
    const drawn: SkinnedMesh[] = [];
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const from = o.material as MeshStandardMaterial;
      // What is inside his mouth is in the shade of it.
      if (from.map) { if (from.name === 'Boca') from.color.setScalar(0.3); o.material = polish(createBodyMaterial(from, this.light, null, null, from.name === 'Boca' ? CEL.teeth : CEL.jester)); if (from.name !== 'Boca') drawn.push(o); }
      else { const eyes = createEyes(o); o.material = eyes.material; this.lids = eyes.lids; }
      if (o.morphTargetDictionary && o.morphTargetInfluences?.length) { this.mouths.push(o); this.mouth = o.morphTargetDictionary; }
      o.frustumCulled = false;
    });
    for (const m of drawn) inked(m, INK.jester);
    model.traverse((o) => { if (ACTING.has(o.name)) { this.bones.set(o.name, o as Bone); this.own.set(o as Bone, o.quaternion.clone()); } });
    for (const side of SIDES) {
      const arm = this.arms[side], names = ['Arm', 'ForeArm', 'Hand', ...FINGERS.flatMap((f) => [1, 2, 3].map((n) => `Hand${f}${n}`))];
      for (const n of names) { const b = this.bones.get(`mixamorig${side}${n}`); if (b) { arm.bones.push(b); arm.from.push(b.quaternion.clone()); arm.now.push(b.quaternion.clone()); } }
    }
    this.hips.copy(this.bones.get('mixamorigHips')!.position);
    model.scale.setScalar(T.tall);
    this.group.add(model);
    this.group.rotation.order = 'YXZ';
    this.group.visible = false;
    this.mixer = new AnimationMixer(model);
    for (const a of model.animations) this.acts.set(a.name, this.mixer.clipAction(a));
    this.play('Reposo');
    this.mixer.update(0);
  }

  /** Once on the card, he is kept from every eye but one. */
  warm(renderer: Renderer): void {
    renderer.warm(this.group);
    this.group.traverse((o) => o.layers.set(TWICE_LAYER));
  }

  /** From what he is doing into something else. What is done once ends where it ends. */
  play(name: 'Reposo' | 'Reverencia', fade = 0): void {
    const next = this.acts.get(name);
    if (!next || next === this.action) return;
    next.reset().setLoop(name === 'Reverencia' ? LoopOnce : LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.play();
    if (this.action && fade > 0) next.crossFadeFrom(this.action, fade, false); else this.action?.stop();
    this.action = next;
  }

  /** In a scene: where his feet would be, looking at what, and in what light. `over` tips him forward, and `round` turns him over sideways, both about his head. */
  place(at: Vector3, towards: Vector3, light: Color, over = 0, round = 0): void {
    const { group } = this;
    group.rotation.set(over, Math.atan2(towards.x - at.x, towards.z - at.z), round);
    group.position.copy(at);
    if (over || round) group.position.add(this.at.set(0, -HEAD, 0).applyQuaternion(group.quaternion)).setY(group.position.y + HEAD);
    group.updateMatrixWorld(true);
    this.light.around.value.copy(light);
  }
  appear(there: boolean): void { this.group.visible = there; this.fresh = true; if (!there) this.looked = this.glimpsed = this.unseen = 0; }
  live(dt: number): void {
    const hips = this.bones.get('mixamorigHips')!;
    this.clock += dt;
    for (const [b, q] of this.own) b.quaternion.copy(q);
    hips.position.copy(this.hips);
    this.mixer.update(dt);
    for (const [b, q] of this.own) q.copy(b.quaternion);
    this.hips.copy(hips.position);
    this.group.updateMatrixWorld(true);
    if (this.fresh) this.settle();
    this.move(dt);
    this.emote(dt);
    this.perform(dt);
    this.jingle(dt);
  }

  /** Into another posture, and with another face. All at once if he was not there to be seen changing. */
  act(pose: PoseId, look: LookId): void {
    if (pose !== this.wanted) {
      this.wanted = pose;
      this.aim = flat(POSES[pose]);
      for (const side of SIDES) {
        const arm = this.arms[side], next = POSES[pose][side === 'Right' ? 'r' : 'l'];
        if (next.k === 0 && arm.wanted.k === 0) continue;
        arm.wanted = next;
        arm.since = 0;
        arm.from.forEach((q, i) => q.copy(arm.now[i]!));
      }
    }
    this.expression = look;
  }
  private settle(): void {
    this.fresh = false;
    this.aim.forEach((v, i) => { this.pose[i] = v; });
    this.speed.fill(0);
    for (const side of SIDES) this.arms[side].since = 9;
    Object.assign(this.face, LOOKS[this.expression]);
    this.trailing.set(0, 0, 0);
    this.bones.get('mixamorigHead')?.getWorldQuaternion(this.trail);
  }

  /** Before every eye, or only in a reflection of a reflection. */
  show(plainly: boolean): void { this.group.traverse((o) => { o.layers.set(TWICE_LAYER); if (plainly) { o.layers.enable(0); o.layers.enable(VOID_LAYER); } }); }

  /** A body has weight: it starts late, goes a little too far, and comes back. */
  private move(dt: number): void {
    const { pose, speed, aim } = this, fast = BODY.fast * this.acting.pace, steps = Math.max(1, Math.ceil(dt / 0.02)), h = dt / steps;
    for (let n = 0; n < steps; n++) for (let i = 0; i < pose.length; i++) {
      speed[i]! += ((aim[i]! - pose[i]!) * fast ** 2 - speed[i]! * 2 * BODY.damp * fast) * h;
      pose[i]! += speed[i]! * h;
    }
  }

  private emote(dt: number): void {
    const { face, acting: a, mouth, lids } = this, to: Look = LOOKS[this.expression];
    for (const k of Object.keys(face) as (keyof Look)[]) face[k] = damp(face[k], to[k], FACE, dt);
    // Speech opens it no further than talking does. Between words it is shut.
    const [open, wide, round, bite] = a.lips, part = Math.min(1, face.part + (open * 0.72 + wide * 0.14 + round * 0.15 + bite * 0.08) * (1 - face.part)), set = (name: string, v: number): void => { const i = mouth[name]; if (i !== undefined) for (const m of this.mouths) m.morphTargetInfluences![i] = v; };
    set('estrecha', face.narrow * (1 + 0.25 * a.speaks + 0.4 * round - 0.2 * wide));
    set('cierra', face.narrow > 0 ? (1 - part) * Math.min(1, face.narrow) : 0);
    set('sonrisa', face.smile * 1.25 * (1 - 0.85 * a.speaks) + 0.3 * wide);
    set('lado', face.crooked * (1 - 0.7 * a.speaks));
    set('cejas', face.brow + 0.2 * open);
    if (!lids) return;
    for (const [eye, wry] of [[lids.right, -1], [lids.left, 1]] as const) {
      const top = 0.95 - 1.15 * (face.lid + face.wry * wry * 0.5) + 0.35 * Math.max(0, face.brow), under = 0.95 - 1.1 * face.squint;
      eye.value.set(lerp(top, -under + 0.06, a.blink), face.droop * (1 - a.blink), under, 0);
    }
  }

  private perform(dt: number): void {
    const { acting: a, bones, pose: p } = this, at = new Vector3(), to = new Vector3(), q = new Quaternion(), bone = (n: string): Bone | undefined => bones.get(n), own = this.group.quaternion;
    // Whichever way up he is.
    const ahead = new Vector3(0, 0, 1).applyQuaternion(own), up = new Vector3(0, 1, 0).applyQuaternion(own), left = new Vector3(1, 0, 0).applyQuaternion(own), about = (axis: Vector3, by: number): Quaternion => new Quaternion().setFromAxisAngle(axis, by);
    const [lean, side, twist, nod, aim, tilt, shrug, sink, step] = p as [number, number, number, number, number, number, number, number, number], turn = aim + a.shake;
    if (Math.abs(sink) + Math.abs(step) > 1e-3) this.kneel(sink, step, ahead, up, left);
    const back = about(left, lean / 3).multiply(about(ahead, (side + a.sway) / 3)).multiply(about(up, twist / 3));
    for (const n of BACK) { const b = bone(n); if (b) this.turn(b, back); }
    for (const [n, s] of [['Left', 1], ['Right', -1]] as const) { const b = bone(`mixamorig${n}Shoulder`); if (b && shrug) this.turn(b, about(ahead, shrug * s)); }
    // Half with the neck, the rest with the head. What his back does, his head does not.
    for (const [name, part] of [['mixamorigNeck', 0.4], ['mixamorigHead', 1]] as const) {
      const b = bone(name);
      if (!b) continue;
      b.getWorldPosition(at);
      to.copy(a.look).sub(at).normalize();
      q.identity().slerp(new Quaternion().setFromUnitVectors(ahead, to), a.eyes * 0.6 * part);
      if (part < 1) q.premultiply(back.clone().invert()); else q.premultiply(back.clone().invert()).premultiply(about(left, nod)).premultiply(about(up, turn)).premultiply(about(ahead, tilt));
      this.turn(b, q);
    }
    const jaw = bone('Jaw');
    if (jaw && a.lips[0] > 0) { jaw.quaternion.multiply(q.setFromAxisAngle(X, 0.22 * a.lips[0])); jaw.updateMatrixWorld(true); }
    for (const side of SIDES) {
      const h = this.arms[side].wanted, out = side === 'Right' ? -1 : 1;
      this.gesture(side, dt, side === 'Right' ? a.reach : 0, (n) => { const v = [h.at, h.palm, h.fingers][n]!; return ahead.clone().multiplyScalar(v[2]).addScaledVector(up, v[1]).addScaledVector(left, v[0] * out); });
    }
  }

  /** His weight goes down and back, one foot goes behind the other, and the knees do what they must. */
  private kneel(sink: number, step: number, ahead: Vector3, up: Vector3, left: Vector3): void {
    const { bones } = this, get = (n: string): Bone => bones.get(`mixamorig${n}`)!, hips = get('Hips'), where = (b: Bone): Vector3 => b.getWorldPosition(new Vector3());
    const feet = SIDES.map((side) => { const foot = get(`${side}Foot`); return { side, foot, at: where(foot), turn: foot.getWorldQuaternion(new Quaternion()) }; });
    hips.position.copy(hips.parent!.worldToLocal(where(hips).addScaledVector(up, -0.2 * sink - 0.03 * step).addScaledVector(ahead, -0.16 * sink - 0.05 * step)));
    hips.updateMatrixWorld(true);
    this.turn(hips, new Quaternion().setFromAxisAngle(left, 0.42 * sink));
    for (const { side, foot, at, turn } of feet) {
      const behind = side === 'Right' ? step : 0, out = side === 'Right' ? -1 : 1, thigh = get(`${side}UpLeg`), shin = get(`${side}Leg`);
      // The foot behind stands on its toes, and crosses a little.
      at.addScaledVector(ahead, 0.05 * sink * (1 - behind) - 0.42 * behind).addScaledVector(up, 0.1 * behind).addScaledVector(left, 0.07 * behind);
      const s = where(thigh), k = where(shin), one = s.distanceTo(k), two = k.distanceTo(where(foot)), way = at.clone().sub(s), d = Math.min(way.length(), (one + two) * 0.995);
      way.normalize();
      const along = (one * one - two * two + d * d) / (2 * d), pole = ahead.clone().addScaledVector(left, 0.3 * out);
      pole.addScaledVector(way, -pole.dot(way)).normalize();
      const knee = s.clone().addScaledVector(way, along).addScaledVector(pole, Math.sqrt(Math.max(0, one * one - along * along)));
      this.turn(thigh, new Quaternion().setFromUnitVectors(k.sub(s).normalize(), knee.clone().sub(s).normalize()));
      const bent = where(shin);
      this.turn(shin, new Quaternion().setFromUnitVectors(where(foot).sub(bent).normalize(), at.clone().sub(bent).normalize()));
      foot.quaternion.copy(shin.getWorldQuaternion(new Quaternion()).invert().multiply(turn));
      foot.updateMatrixWorld(true);
      if (behind > 0) this.turn(foot, new Quaternion().setFromAxisAngle(left, 0.55 * behind));
    }
  }

  /** The horns come after the head, and their bells after them. */
  private jingle(dt: number): void {
    const head = this.bones.get('mixamorigHead');
    if (!head) return;
    const { trail, trailing: v } = this, at = head.getWorldQuaternion(new Quaternion()), off = new Quaternion(), axis = new Vector3(), steps = Math.max(1, Math.ceil(dt / 0.02)), h = dt / steps;
    const apart = (): void => { off.copy(at).multiply(trail.clone().invert()); if (off.w < 0) off.set(-off.x, -off.y, -off.z, -off.w); axis.set(off.x, off.y, off.z).multiplyScalar(2); };
    for (let n = 0; n < steps; n++) {
      apart();
      v.addScaledVector(axis, HORN.fast ** 2 * h).multiplyScalar(Math.exp(-2 * HORN.damp * HORN.fast * h));
      const by = v.length() * h;
      if (by > 1e-6) trail.premultiply(new Quaternion().setFromAxisAngle(axis.copy(v).normalize(), by)).normalize();
    }
    apart();
    const behind = new Quaternion().slerp(off.invert(), HORN.share);
    if (axis.lengthSq() > 1e-8) for (const n of HORNS) { const b = this.bones.get(n); if (b) this.turn(b, behind); }
  }

  /** Turned so much in the world, whatever hangs from what. */
  private turn(b: Bone, by: Quaternion): void {
    const parent = b.parent!.getWorldQuaternion(new Quaternion());
    b.quaternion.premultiply(parent.clone().invert().multiply(by).multiply(parent));
    b.updateMatrixWorld(true);
  }

  /**
   * An arm to where its hand is wanted, all the way. In the model the arms hang, the palms face the legs and the
   * elbows bend forwards: his palm is the X of the bone, to one side or the other, and what an elbow or a finger
   * bends about follows from that. A wrist does not turn on itself: the forearm takes half of it.
   */
  private solve(side: Side, at: Vector3, palm: Vector3, fingers: Vector3, curl: HandPose['curl'], aside = LOW): void {
    const { bones } = this, upper = bones.get(`mixamorig${side}Arm`), lower = bones.get(`mixamorig${side}ForeArm`), hand = bones.get(`mixamorig${side}Hand`), out = side === 'Right' ? -1 : 1;
    if (!upper || !lower || !hand) return;
    const s = upper.getWorldPosition(new Vector3()), one = s.distanceTo(lower.getWorldPosition(new Vector3())), two = lower.getWorldPosition(new Vector3()).distanceTo(hand.getWorldPosition(new Vector3()));
    const way = at.clone().sub(s), d = Math.min(way.length(), (one + two) * 0.985);
    way.normalize();
    const along = (one * one - two * two + d * d) / (2 * d), off = Math.sqrt(Math.max(0, one * one - along * along));
    const pole = new Vector3(out * aside[0], aside[1], aside[2]).applyQuaternion(this.group.quaternion);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    // An upper arm that turns too far on itself comes out of the shoulder as thin as a thread. From how it
    // hangs, swung to where it goes, the elbow is there; and from there it goes only so far round.
    const hung = upper.getWorldQuaternion(new Quaternion()), easy = new Vector3(1, 0, 0).applyQuaternion(hung).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0).applyQuaternion(hung), way)).cross(way);
    easy.addScaledVector(way, -easy.dot(way)).normalize();
    const round = Math.atan2(easy.clone().cross(pole).dot(way), easy.dot(pole));
    if (Math.abs(round) > ROLL) pole.copy(easy).applyAxisAngle(way, Math.sign(round) * ROLL);
    const elbow = s.clone().addScaledVector(way, along).addScaledVector(pole, off), end = s.clone().addScaledVector(way, d);
    const hinge = way.clone().cross(pole).normalize(), first = elbow.clone().sub(s).normalize(), second = end.sub(elbow).normalize();
    const like = (x: Vector3, y: Vector3): Quaternion => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
    const arm = like(hinge, first), fore = like(hinge, second);
    // The hand along its fingers; its palm as near as that lets it to where it is told.
    const wanted = like(palm.clone().addScaledVector(fingers, -palm.dot(fingers)).normalize().multiplyScalar(-out), fingers).premultiply(fore.clone().invert());
    if (wanted.w < 0) wanted.set(-wanted.x, -wanted.y, -wanted.z, -wanted.w);
    const about = 2 * Math.atan2(wanted.y, wanted.w), turn = Math.max(-WRIST.turn, Math.min(WRIST.turn, about > Math.PI ? about - 2 * Math.PI : about < -Math.PI ? about + 2 * Math.PI : about));
    const bent = wanted.multiply(new Quaternion().setFromAxisAngle(UP, -about)), far = 2 * Math.acos(Math.min(1, Math.abs(bent.w)));
    if (far > WRIST.bend) bent.slerp(new Quaternion(), 1 - WRIST.bend / far);
    upper.quaternion.copy(upper.parent!.getWorldQuaternion(new Quaternion()).invert().multiply(arm));
    lower.quaternion.copy(arm.invert().multiply(fore)).multiply(new Quaternion().setFromAxisAngle(UP, turn / 2));
    hand.quaternion.setFromAxisAngle(UP, -turn / 2).multiply(bent).multiply(new Quaternion().setFromAxisAngle(UP, turn));
    for (const [i, f] of FINGERS.entries()) for (const n of [1, 2, 3]) {
      const b = bones.get(`mixamorig${side}Hand${f}${n}`), c = curl[i]!;
      if (!b) continue;
      // The thumb folds across the palm from however it was.
      if (f === 'Thumb') b.quaternion.multiply(new Quaternion().setFromEuler(new Euler(c * [0.95, 0.3, 0][n - 1]!, 0, out * c * [0.2, 0.55, 0.8][n - 1]!)));
      else b.quaternion.setFromEuler(new Euler(n === 1 ? (i - 2.5) * (curl[5] ?? 0.05) : 0, 0, out * (0.05 + c * [1.5, 1.7, 0.95][n - 1]!)));
    }
  }

  /** Each arm goes from the joints it had to those it should have, and so in an arc: the hand opens or closes on the way. */
  private gesture(side: Side, dt: number, card: number, to: (n: number) => Vector3): void {
    const arm = this.arms[side], { bones, wanted: h } = arm, { acting: a } = this;
    if (bones.length === 0) return;
    arm.since += dt * a.pace;
    const base = bones.map((b) => b.quaternion.clone()), rest = (): void => bones.forEach((b, i) => b.quaternion.copy(base[i]!));
    // Hello: the fingers go down and up, one after another.
    const curl = side === 'Left' && a.wave > 0 ? (h.curl.map((c, i) => (i > 0 && i < 5 ? (c ?? 0) + a.wave * 0.5 * Math.max(0, Math.sin(this.clock * 10 - i * 0.75)) : c)) as unknown as HandPose['curl']) : h.curl;
    if (h.k > 0) this.solve(side, to(0).add(this.group.position), to(1).normalize(), to(2).normalize(), curl, h.elbow);
    const body = smoothstep(0, ARM.takes, arm.since), hand = smoothstep(ARM.late, ARM.takes + ARM.late, arm.since);
    bones.forEach((b, i) => { arm.now[i]!.copy(arm.from[i]!).slerp(b.quaternion, i < 3 ? body : hand); });
    if (card > 0) {
      rest();
      this.solve(side, a.hand, a.palm, a.points, [0.3, a.curl, a.curl, a.curl + 0.05, a.curl + 0.1]);
      bones.forEach((b, i) => b.quaternion.copy(arm.now[i]!.clone().slerp(b.quaternion, card)));
    } else bones.forEach((b, i) => b.quaternion.copy(arm.now[i]!));
    bones[0]!.updateMatrixWorld(true);
  }

  get here(): boolean { return this.group.visible; }

  /** As if he had never been seen. */
  reset(): void {
    this.leave();
    this.unseen = T.again;
  }

  private leave(): void {
    this.group.visible = false;
    this.looked = this.glimpsed = this.unseen = 0;
  }

  /** `mirror` is null while it is not in the player's hand. */
  update(dt: number, mirror: Mirror | null, zone: Zone): void {
    const double = mirror?.double ?? 0, { before } = this;
    this.before = double;
    if (!this.here) {
      if (double <= 0) { this.unseen += dt; return; }
      // Never caught arriving: he is there from the first moment, or not at all.
      if (before <= 0 && (this.met ? this.unseen >= T.again && !comfort.calm : true)) this.stand(mirror!, zone);
      return;
    }
    if (double <= 0) {
      // Hardly glimpsed, he can wait for a better moment.
      this.group.visible = false;
      if (this.glimpsed > 0.3) this.leave(); else this.looked = this.glimpsed = 0;
      return;
    }
    this.lurk(dt, mirror!, zone);
    if (double > T.some) this.glimpsed += dt; else if (this.glimpsed === 0) this.stand(mirror!, zone);
    if (double > T.plain) this.looked += dt;
    if (!this.met) { if (this.looked >= T.known || this.glimpsed >= T.glimpsed) this.onMet(); return; }
    if (this.looked >= T.looked || this.glimpsed >= T.glimpsed) this.leave();
  }

  /** He has just come. */
  private stand(mirror: Mirror, zone: Zone): void {
    this.since = 0;
    this.act('leaning', 'curious');
    this.group.visible = this.fresh = true;
    this.lurk(0, mirror, zone);
  }

  /** Where his head is. */
  headAt(out: Vector3): Vector3 { return this.bones.get('mixamorigHead')!.getWorldPosition(out); }

  /** In the glass within the glass: in from one side, his eyes on theirs, a hand up to say hello, and his head over to the other. */
  lurk(dt: number, mirror: Mirror, zone: Zone): void {
    const { twice: { spot }, behind: { eye: { position: at } } } = mirror, { group, acting: a } = this, t = (this.since += dt), { lurk: L } = T;
    // What he looks at is their eyes where the glass has them: out of it, back at the other one.
    a.look.set(at.x, at.y, 2 * MIRROR.z - at.z);
    const yaw = Math.atan2(a.look.x - spot.x, a.look.z - spot.z), aside = L.aside * (1 - smoothstep(0, L.comes, t));
    group.position.set(spot.x + Math.cos(yaw) * aside, spot.y - L.stoops, spot.z - Math.sin(yaw) * aside);
    group.rotation.set(0, yaw, 0);
    group.updateMatrixWorld(true);
    Object.assign(a, { eyes: 1.2, shake: 0, reach: 0, lips: [0, 0, 0, 0, 0], speaks: 0, sway: 0.02 * Math.sin(t * 2.2), wave: smoothstep(L.greets + 0.35, L.greets + 0.55, t), blink: Math.max(0, 1 - Math.abs(t - L.blinks) / 0.09) });
    if (t < L.greets) this.act('leaning', 'curious'); else this.act('greeting', t < L.blinks ? 'curious' : 'knowing');
    zone.lightAt(this.at.copy(spot).setY(spot.y + 1.2), this.light.around.value);
    this.light.around.value.multiplyScalar(L.light);
    this.live(dt);
  }
}
