import { AnimationMixer, type AnimationAction, type Bone, LoopOnce, LoopRepeat, Color, Group, Matrix4, Quaternion, SkinnedMesh, Vector3, type MeshStandardMaterial } from 'three';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { damp, lerp } from '../../core/math.ts';
import { createBodyMaterial, type BodyLighting } from '../../rendering/bodyMaterial.ts';
import { TWICE_LAYER } from '../../rendering/layers.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import type { Mirror } from '../../tools/uses/lenses.ts';
import { MIRROR } from '../../world/hills/houseSite.ts';
import type { Zone } from '../../world/Zone.ts';
import type { Lips } from '../../config/lips.ts';
import { LOOKS, POSES, type HandPose, type Look, type LookId, type Pose, type PoseId } from './acting.ts';
import { createEyes, polish, type Lids } from './skin.ts';

const T = CONFIG.twice, X = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0), ACROSS = new Vector3(0, 0, 1);
const SIDES = ['Right', 'Left'] as const, FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'] as const, BACK = ['mixamorigSpine', 'mixamorigSpine1', 'mixamorigSpine2'] as const;
const HORNS = ['CuernoAbajoL', 'CuernoAbajoR', 'CuernoArribaL', 'CuernoArribaR'].flatMap((h) => [1, 2, 3, 4, 5, 6].map((n) => `${h}${n}`));
const ACTING = new Set<string>(['Jaw', 'mixamorigNeck', 'mixamorigHead', ...BACK, ...HORNS, ...SIDES.flatMap((s) => [...['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((b) => `mixamorig${s}${b}`), ...FINGERS.flatMap((f) => [1, 2, 3].map((n) => `mixamorig${s}Hand${f}${n}`))])]);
/** How his body and his face go from one thing to the next: how fast, and how much they swing past it. The horns, slower. */
const BODY = { fast: 7.5, damp: 0.72 }, FACE = 11, HORN = { fast: 13, damp: 0.28, share: 0.2 };
const flatHand = (h: HandPose): number[] => [h.k, ...h.at, ...h.palm, ...h.fingers, ...h.curl];
const flat = (p: Pose): number[] => [p.lean, p.side, p.twist, p.nod, p.turn, p.tilt, p.shrug, ...flatHand(p.r), ...flatHand(p.l)];
const HEAD_OF = 7, HAND = 15;

/**
 * He stands behind the player, and only the glass of the bathroom seen in the hand mirror shows him.
 * He means no harm, and is gone as soon as he has been seen. But for once, in a scene, he is there.
 */
export class Jester {
  readonly group = new Group();
  private readonly light: BodyLighting = { around: { value: new Color(1, 1, 1) }, indoors: { value: 1 } };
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
  readonly acting = { look: new Vector3(), eyes: 0, lips: [0, 0, 0, 0, 0] as Lips, speaks: 0, shake: 0, hand: new Vector3(), palm: new Vector3(0, 0, 1), reach: 0, curl: 0, blink: 0, sway: 0 };
  private wanted: PoseId = 'still';
  private expression: LookId = 'knowing';
  private aim = flat(POSES.still);
  private readonly pose = flat(POSES.still);
  private readonly speed = new Float32Array(this.pose.length);
  private readonly face: Look = { ...LOOKS.knowing };
  private lids: Lids | null = null;
  private readonly mouths: SkinnedMesh[] = [];
  private mouth: Record<string, number> = {};
  /** Where the horns still think that the head is, and how fast they are after it. */
  private readonly trail = new Quaternion();
  private readonly trailing = new Vector3();
  private fresh = true;
  private readonly bones = new Map<string, Bone>();
  /** The same bones as his movements left them: the mixer does not write again what has not changed. */
  private readonly own = new Map<Bone, Quaternion>();

  constructor(model: Group) {
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const from = o.material as MeshStandardMaterial;
      // What is inside his mouth is in the shade of it.
      if (from.map) { if (from.name === 'Boca') from.color.setScalar(0.3); o.material = polish(createBodyMaterial(from, this.light)); }
      else { const eyes = createEyes(o); o.material = eyes.material; this.lids = eyes.lids; }
      if (o.morphTargetDictionary && o.morphTargetInfluences?.length) { this.mouths.push(o); this.mouth = o.morphTargetDictionary; }
      o.frustumCulled = false;
    });
    model.traverse((o) => { if (ACTING.has(o.name)) { this.bones.set(o.name, o as Bone); this.own.set(o as Bone, o.quaternion.clone()); } });
    model.scale.setScalar(T.tall);
    this.group.add(model);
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

  /** In a scene: there or not, where, and looking at what. */
  place(at: Vector3, towards: Vector3, zone: Zone): void {
    this.group.position.copy(at);
    this.group.rotation.y = Math.atan2(towards.x - at.x, towards.z - at.z);
    this.group.updateMatrixWorld(true);
    zone.lightAt(this.at.copy(at).setY(at.y + 1.2), this.light.around.value);
  }
  appear(there: boolean): void { this.group.visible = there; this.fresh = true; if (!there) this.looked = this.glimpsed = this.unseen = 0; }
  live(dt: number): void {
    for (const [b, q] of this.own) b.quaternion.copy(q);
    this.mixer.update(dt);
    for (const [b, q] of this.own) q.copy(b.quaternion);
    this.group.updateMatrixWorld(true);
    if (this.fresh) this.settle();
    this.move(dt);
    this.emote(dt);
    this.perform();
    this.jingle(dt);
  }

  /** Into another posture, and with another face. All at once if he was not there to be seen changing. */
  act(pose: PoseId, look: LookId): void {
    if (pose !== this.wanted) { this.wanted = pose; this.aim = flat(POSES[pose]); }
    this.expression = look;
  }
  private settle(): void {
    this.fresh = false;
    this.aim.forEach((v, i) => { this.pose[i] = v; });
    this.speed.fill(0);
    Object.assign(this.face, LOOKS[this.expression]);
    this.trailing.set(0, 0, 0);
    this.bones.get('mixamorigHead')?.getWorldQuaternion(this.trail);
  }

  /** Before every eye, or only in a reflection of a reflection. */
  show(plainly: boolean): void { this.group.traverse((o) => { o.layers.set(TWICE_LAYER); if (plainly) o.layers.enable(0); }); }

  /** A body has weight: it starts late, goes a little too far, and comes back. */
  private move(dt: number): void {
    const { pose, speed, aim } = this, steps = Math.max(1, Math.ceil(dt / 0.02)), h = dt / steps;
    for (let n = 0; n < steps; n++) for (let i = 0; i < pose.length; i++) {
      speed[i]! += ((aim[i]! - pose[i]!) * BODY.fast ** 2 - speed[i]! * 2 * BODY.damp * BODY.fast) * h;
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

  private perform(): void {
    const { acting: a, bones, pose: p } = this, at = new Vector3(), to = new Vector3(), q = new Quaternion(), bone = (n: string): Bone | undefined => bones.get(n), yaw = this.group.rotation.y;
    const ahead = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)), left = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), about = (axis: Vector3, by: number): Quaternion => new Quaternion().setFromAxisAngle(axis, by);
    const [lean, side, twist, nod, aim, tilt, shrug] = p as [number, number, number, number, number, number, number], turn = aim + a.shake;
    const back = about(left, lean / 3).multiply(about(ahead, (side + a.sway) / 3)).multiply(about(UP, twist / 3));
    for (const n of BACK) { const b = bone(n); if (b) this.turn(b, back); }
    for (const [n, s] of [['Left', 1], ['Right', -1]] as const) { const b = bone(`mixamorig${n}Shoulder`); if (b && shrug) this.turn(b, about(ahead, shrug * s)); }
    // Half with the neck, the rest with the head. What his back does, his head does not.
    for (const [name, part] of [['mixamorigNeck', 0.4], ['mixamorigHead', 1]] as const) {
      const b = bone(name);
      if (!b) continue;
      b.getWorldPosition(at);
      to.copy(a.look).sub(at).normalize();
      q.identity().slerp(new Quaternion().setFromUnitVectors(ahead, to), a.eyes * 0.6 * part);
      if (part < 1) q.premultiply(back.clone().invert()); else q.premultiply(back.clone().invert()).premultiply(about(left, nod)).premultiply(about(UP, turn)).premultiply(about(ahead, tilt));
      this.turn(b, q);
    }
    const jaw = bone('Jaw');
    if (jaw && a.lips[0] > 0) { jaw.quaternion.multiply(q.setFromAxisAngle(X, 0.22 * a.lips[0])); jaw.updateMatrixWorld(true); }
    for (const [i, name] of SIDES.entries()) {
      const h = p.slice(HEAD_OF + i * HAND, HEAD_OF + (i + 1) * HAND), out = i === 0 ? -1 : 1, card = i === 0 ? a.reach : 0;
      const turned = (n: number, v = new Vector3()): Vector3 => v.copy(ahead).multiplyScalar(h[n + 2]!).addScaledVector(UP, h[n + 1]!).addScaledVector(left, h[n]! * out);
      const goal = turned(1).add(this.group.position).lerp(a.hand, card), palm = turned(4).normalize().lerp(a.palm, card).normalize(), fingers = turned(7).normalize().lerp(UP, card).normalize();
      const k = Math.max(0, Math.min(1, lerp(h[0]!, 1, card)));
      if (k > 0.001) this.hold(name, goal, palm, fingers, k, FINGERS.map((f, n) => lerp(h[10 + n]!, f === 'Thumb' ? 0.1 : a.curl + (f === 'Ring' || f === 'Pinky' ? 0.2 : 0), card)));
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

  /** A wrist to where it is wanted, `k` of the way, and the elbow low and out. */
  private hold(side: 'Right' | 'Left', at: Vector3, palm: Vector3, fingers: Vector3, k: number, curl: readonly number[]): void {
    const { bones } = this, upper = bones.get(`mixamorig${side}Arm`), lower = bones.get(`mixamorig${side}ForeArm`), hand = bones.get(`mixamorig${side}Hand`), out = side === 'Right' ? -1 : 1, yaw = this.group.rotation.y;
    if (!upper || !lower || !hand) return;
    const s = upper.getWorldPosition(new Vector3()), e = lower.getWorldPosition(new Vector3()), w = hand.getWorldPosition(new Vector3()), one = s.distanceTo(e), two = e.distanceTo(w);
    const goal = w.clone().lerp(at, k), way = goal.clone().sub(s), d = Math.min(way.length(), (one + two) * 0.985);
    way.normalize();
    const along = (one * one - two * two + d * d) / (2 * d), off = Math.sqrt(Math.max(0, one * one - along * along));
    const pole = new Vector3(out * Math.cos(yaw) * 0.55, -1, -out * Math.sin(yaw) * 0.55).lerp(e.clone().sub(s).normalize(), 1 - k);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const elbow = s.clone().addScaledVector(way, along).addScaledVector(pole, off), end = s.clone().addScaledVector(way, d);
    this.turn(upper, new Quaternion().setFromUnitVectors(e.clone().sub(s).normalize(), elbow.clone().sub(s).normalize()));
    lower.getWorldPosition(e); hand.getWorldPosition(w);
    this.turn(lower, new Quaternion().setFromUnitVectors(w.sub(e).normalize(), end.sub(e).normalize()));
    // The hand along its fingers; its palm as near as that lets it to where it is told.
    const y = fingers, z = palm.clone().addScaledVector(y, -palm.dot(y)).normalize(), wanted = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
    const parent = hand.parent!.getWorldQuaternion(new Quaternion());
    hand.quaternion.slerp(parent.invert().multiply(wanted), k);
    for (const [i, f] of FINGERS.entries()) for (const n of [1, 2, 3]) {
      const b = bones.get(`mixamorig${side}Hand${f}${n}`);
      // The thumb folds across the palm from however it was.
      if (f === 'Thumb') { b?.quaternion.multiply(new Quaternion().setFromAxisAngle(ACROSS, -out * curl[i]! * k * (n === 1 ? 0.5 : 0.8))); continue; }
      if (b) b.quaternion.slerp(new Quaternion().setFromAxisAngle(X, 0.05 + curl[i]! * [1.15, 1.45, 0.8][n - 1]!), k);
    }
    hand.updateMatrixWorld(true);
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
    this.live(dt);
    if (double > T.some) this.glimpsed += dt; else if (this.glimpsed === 0) this.stand(mirror!, zone);
    if (double > T.plain) this.looked += dt;
    if (!this.met) { if (this.looked >= T.known || this.glimpsed >= T.glimpsed) this.onMet(); return; }
    if (this.looked >= T.looked || this.glimpsed >= T.glimpsed) this.leave();
  }

  private stand(mirror: Mirror, zone: Zone): void {
    const { twice: { spot }, behind: { eye: { position: at } } } = mirror, { group } = this;
    group.position.copy(spot);
    // Facing whoever looks: out of the glass, back at the other one.
    group.rotation.y = Math.atan2(at.x - spot.x, 2 * MIRROR.z - at.z - spot.z);
    group.updateMatrixWorld(true);
    zone.lightAt(this.at.copy(spot).setY(spot.y + 1.2), this.light.around.value);
    group.visible = true;
  }
}
