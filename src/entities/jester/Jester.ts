import { AnimationMixer, type AnimationAction, type Bone, LoopOnce, LoopRepeat, Color, Group, Matrix4, MeshBasicMaterial, Quaternion, SkinnedMesh, Vector3, type MeshStandardMaterial } from 'three';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { createBodyMaterial, type BodyLighting } from '../../rendering/bodyMaterial.ts';
import { TWICE_LAYER } from '../../rendering/layers.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import type { Mirror } from '../../tools/uses/lenses.ts';
import { MIRROR } from '../../world/hills/houseSite.ts';
import type { Zone } from '../../world/Zone.ts';

const T = CONFIG.twice, X = new Vector3(1, 0, 0);
const REST = new Quaternion();
const ACTING = ['Jaw', 'mixamorigNeck', 'mixamorigHead', 'mixamorigRightArm', 'mixamorigRightForeArm', 'mixamorigRightHand', ...['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'].flatMap((f) => [1, 2, 3].map((n) => `mixamorigRightHand${f}${n}`))] as const;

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
  private act: AnimationAction | null = null;
  /** Until they have met he always comes, and does not go at once: whoever is told takes it from there. */
  met = false;
  onMet: () => void = () => {};
  /** What he does on top of what he is doing: who he looks at and how much, his head on one side, his mouth, and his right hand held out. */
  readonly acting = { look: new Vector3(), eyes: 0, tilt: 0, mouth: 0, hand: new Vector3(), palm: new Vector3(0, 0, 1), reach: 0, curl: 0 };
  private readonly bones = new Map<string, Bone>();
  /** The same bones as his movements left them: the mixer does not write again what has not changed. */
  private readonly own = new Map<Bone, Quaternion>();

  constructor(model: Group) {
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const from = o.material as MeshStandardMaterial;
      // His eyes are the same in any light.
      o.material = from.map ? createBodyMaterial(from, this.light) : new MeshBasicMaterial({ color: 0xffffff });
      o.frustumCulled = false;
    });
    model.traverse((o) => { if ((ACTING as readonly string[]).includes(o.name)) { this.bones.set(o.name, o as Bone); this.own.set(o as Bone, o.quaternion.clone()); } });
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
  play(name: 'Reposo' | 'Reverencia' | 'Reir', fade = 0): void {
    const next = this.acts.get(name);
    if (!next || next === this.act) return;
    next.reset().setLoop(name === 'Reverencia' ? LoopOnce : LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.play();
    if (this.act && fade > 0) next.crossFadeFrom(this.act, fade, false); else this.act?.stop();
    this.act = next;
  }

  /** In a scene: there or not, where, and looking at what. */
  place(at: Vector3, towards: Vector3, zone: Zone): void {
    this.group.position.copy(at);
    this.group.rotation.y = Math.atan2(towards.x - at.x, towards.z - at.z);
    this.group.updateMatrixWorld(true);
    zone.lightAt(this.at.copy(at).setY(at.y + 1.2), this.light.around.value);
  }
  appear(there: boolean): void { this.group.visible = there; if (!there) this.looked = this.glimpsed = this.unseen = 0; }
  live(dt: number): void {
    for (const [b, q] of this.own) b.quaternion.copy(q);
    this.mixer.update(dt);
    for (const [b, q] of this.own) q.copy(b.quaternion);
    this.group.updateMatrixWorld(true);
    this.perform();
  }

  /** Before every eye, or only in a reflection of a reflection. */
  show(plainly: boolean): void { this.group.traverse((o) => { o.layers.set(TWICE_LAYER); if (plainly) o.layers.enable(0); }); }

  private perform(): void {
    const { acting: a, bones } = this, at = new Vector3(), to = new Vector3(), q = new Quaternion(), bone = (n: string): Bone | undefined => bones.get(n);
    // Half with the neck, the rest with the head.
    const face = new Vector3(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
    for (const [name, part] of [['mixamorigNeck', 0.4], ['mixamorigHead', 1]] as const) {
      const b = bone(name);
      if (!b || a.eyes <= 0) continue;
      b.getWorldPosition(at);
      to.copy(a.look).sub(at).normalize();
      q.identity().slerp(new Quaternion().setFromUnitVectors(face, to), a.eyes * 0.6 * part);
      if (name === 'mixamorigHead') q.premultiply(new Quaternion().setFromAxisAngle(to, a.tilt));
      this.turn(b, q);
    }
    const jaw = bone('Jaw');
    if (jaw && a.mouth > 0) { jaw.quaternion.multiply(q.setFromAxisAngle(X, 0.5 * a.mouth)); jaw.updateMatrixWorld(true); }
    if (a.reach > 0) this.hold();
  }

  /** Turned so much in the world, whatever hangs from what. */
  private turn(b: Bone, by: Quaternion): void {
    const parent = b.parent!.getWorldQuaternion(new Quaternion());
    b.quaternion.premultiply(parent.clone().invert().multiply(by).multiply(parent));
    b.updateMatrixWorld(true);
  }

  /** His right wrist to where it is wanted, fingers up, and the elbow low. */
  private hold(): void {
    const { acting: a, bones } = this, upper = bones.get('mixamorigRightArm'), lower = bones.get('mixamorigRightForeArm'), hand = bones.get('mixamorigRightHand');
    if (!upper || !lower || !hand) return;
    const s = upper.getWorldPosition(new Vector3()), e = lower.getWorldPosition(new Vector3()), w = hand.getWorldPosition(new Vector3()), one = s.distanceTo(e), two = e.distanceTo(w);
    const goal = w.clone().lerp(a.hand, a.reach), way = goal.clone().sub(s), d = Math.min(way.length(), (one + two) * 0.985);
    way.normalize();
    const along = (one * one - two * two + d * d) / (2 * d), off = Math.sqrt(Math.max(0, one * one - along * along));
    // Out to his right and down.
    const pole = new Vector3(-Math.cos(this.group.rotation.y) * 0.55, -1, Math.sin(this.group.rotation.y) * 0.55).lerp(e.clone().sub(s).normalize(), 1 - a.reach);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const elbow = s.clone().addScaledVector(way, along).addScaledVector(pole, off), end = s.clone().addScaledVector(way, d);
    this.turn(upper, new Quaternion().setFromUnitVectors(e.clone().sub(s).normalize(), elbow.clone().sub(s).normalize()));
    lower.getWorldPosition(e); hand.getWorldPosition(w);
    this.turn(lower, new Quaternion().setFromUnitVectors(w.sub(e).normalize(), end.sub(e).normalize()));
    // The hand along its own length, up; its palm where it is told.
    const up = new Vector3(0, 1, 0).addScaledVector(a.palm, -a.palm.y).normalize(), wanted = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(up.clone().cross(a.palm), up, a.palm));
    const parent = hand.parent!.getWorldQuaternion(new Quaternion());
    hand.quaternion.slerp(parent.invert().multiply(wanted), a.reach);
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) for (const n of [1, 2, 3]) {
      const b = bones.get(`mixamorigRightHand${f}${n}`);
      if (b) b.quaternion.slerp(REST.clone().setFromAxisAngle(X, f === 'Thumb' ? 0.1 : a.curl * (n === 1 ? 0.5 : 0.9) + (f === 'Pinky' || f === 'Ring' ? 0.25 : 0.05)), a.reach * (f === 'Thumb' ? 0 : 1));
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
