import { AnimationClip, AnimationMixer, Group, LoopOnce, LoopPingPong, LoopRepeat, Quaternion, SkinnedMesh, Vector3, type AnimationAction, type AnimationActionLoopStyles, type Material, type MeshStandardMaterial, type Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import { angleDelta, clamp, damp } from '../../core/math.ts';
import { CREATURES, type CreatureId, type CreatureSpec } from '../../config/creatures.ts';

/** The half of a body that touches the ground. */
const LEGS = /^(BoneRoot|Hip|Pelvis|.*(Thigh|Knee|Calf|Foot|Toe).*)\./;
const part = (clip: AnimationClip, legs: boolean): AnimationClip => new AnimationClip(`${clip.name} ${legs ? 'legs' : 'body'}`, clip.duration, clip.tracks.filter((t) => LEGS.test(t.name) === legs));

const UP = new Vector3(0, 1, 0);

/**
 * One body: its skeleton, what it knows how to do, and a neck that can turn on top of that.
 * It decides nothing. Origin between the feet, facing +Z, in metres.
 */
export class Creature {
  readonly root = new Group();
  /** How far round the head should be, in radians, and how quickly it gets there. */
  gaze = 0;
  gazeRate = 0.9;
  /** 1 is the speed it was made to move at; 0 stops it in the middle of anything. */
  pace = 1;
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<string, { action: AnimationAction; loop: AnimationActionLoopStyles }[]>();
  private readonly neck: { bone: Object3D; own: Quaternion }[];
  private readonly seat: { bone: Object3D; above: number } | null;
  private current: AnimationAction[] = [];
  private doing = '';
  private turned = 0;

  constructor(assets: AssetLoader, id: CreatureId, material: (source: MeshStandardMaterial) => Material, layer = 0) {
    const o = CREATURES[id], { scene, clips } = assets.creature(id), body = clone(scene);
    body.scale.setScalar(o.height);
    body.rotation.y = o.facing;
    this.root.add(body);
    body.traverse((n) => {
      n.layers.set(layer);
      if (!(n instanceof SkinnedMesh)) return;
      n.material = material(n.material as MeshStandardMaterial);
      n.castShadow = layer === 0;
      // The bounds of a body at rest say nothing about where its arms are now.
      n.frustumCulled = false;
    });
    this.neck = o.neck.map((name) => {
      const bone = body.getObjectByName(name);
      if (!bone) throw new Error(`"${id}" has no bone called "${name}"`);
      return { bone, own: bone.quaternion.clone() };
    });
    const { sits, gait } = o as CreatureSpec, seat = sits && body.getObjectByName(sits[0]);
    this.seat = sits && seat ? { bone: seat, above: sits[1] } : null;
    this.mixer = new AnimationMixer(body);
    o.clips.forEach((name, i) => {
      const clip = clips[i];
      if (!clip) throw new Error(`"${id}" cannot "${name}"`);
      // Steps come round again by themselves. Anything else goes back the way it came, so that there is no seam.
      const legs = name === 'walk' && gait ? clips[o.clips.indexOf(gait as never)] : null;
      this.actions.set(name, legs ? [{ action: this.mixer.clipAction(part(clip, false)), loop: LoopPingPong }, { action: this.mixer.clipAction(part(legs, true)), loop: LoopRepeat }]
        : [{ action: this.mixer.clipAction(clip), loop: name === 'walk' ? LoopRepeat : LoopPingPong }]);
    });
    this.root.visible = false;
  }

  place(x: number, y: number, z: number, yaw: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, yaw, 0);
  }

  /** Begin something, blending out of whatever it was doing. `from` is a fraction of the clip. */
  play(name: string, { fade = 0.8, once = false, speed = 1, from = 0 } = {}): void {
    const next = this.actions.get(name);
    if (!next) throw new Error(`Nothing called "${name}"`);
    if (name === this.doing) { for (const n of next) n.action.setEffectiveTimeScale(speed); return; }
    const before = this.current;
    this.current = next.map(({ action, loop }) => {
      action.reset().setLoop(once ? LoopOnce : loop, once ? 1 : Infinity).setEffectiveTimeScale(speed).setEffectiveWeight(1);
      action.clampWhenFinished = once;
      action.time = from * action.getClip().duration;
      action.play();
      if (before.length && fade > 0) action.fadeIn(fade);
      return action;
    });
    for (const a of before) if (fade > 0) a.fadeOut(fade); else a.stop();
    this.doing = name;
  }

  /** Move the whole body so that what one sits on is on the seat, whatever the pose does with it. `y` in its parent's space. */
  sit(x: number, y: number, z: number): void {
    if (!this.seat) return;
    const { bone, above } = this.seat, p = this.root.position, at = new Vector3();
    this.root.updateWorldMatrix(true, true);
    bone.getWorldPosition(at);
    this.root.parent?.worldToLocal(at);
    p.set(p.x + x - at.x, p.y + y + above - at.y, p.z + z - at.z);
  }

  /** Turn the head towards a world point, no further than `limit`. */
  lookAt(x: number, z: number, limit = 1.1): void {
    const p = this.root.position;
    this.gaze = clamp(angleDelta(this.root.rotation.y, Math.atan2(x - p.x, z - p.z)), -limit, limit);
  }

  /** The head is where it wants to be at once: nobody saw it move. */
  settle(): void { this.turned = this.gaze; this.update(0); }

  update(dt: number): void {
    // The mixer only writes what has changed, so its own pose has to be put back before it looks.
    for (const n of this.neck) n.bone.quaternion.copy(n.own);
    this.mixer.update(dt * this.pace);
    for (const n of this.neck) n.own.copy(n.bone.quaternion);
    this.turned = damp(this.turned, this.gaze, this.gazeRate, dt);
    if (Math.abs(this.turned) < 1e-3) return;
    // Shared between the bones of the neck, each about the vertical of the world.
    const share = this.turned / this.neck.length, q = new Quaternion(), turn = new Quaternion().setFromAxisAngle(UP, share);
    this.root.updateWorldMatrix(true, true);
    for (const { bone } of this.neck) {
      bone.parent!.getWorldQuaternion(q);
      bone.quaternion.premultiply(q.clone().invert().multiply(turn).multiply(q));
      bone.updateWorldMatrix(false, true);
    }
  }
}
