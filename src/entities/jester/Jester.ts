import { AnimationMixer, type AnimationAction, LoopOnce, LoopRepeat, Color, Group, MeshBasicMaterial, SkinnedMesh, Vector3, type MeshStandardMaterial } from 'three';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { createBodyMaterial, type BodyLighting } from '../../rendering/bodyMaterial.ts';
import { TWICE_LAYER } from '../../rendering/layers.ts';
import type { Renderer } from '../../rendering/Renderer.ts';
import type { Mirror } from '../../tools/uses/lenses.ts';
import { MIRROR } from '../../world/hills/houseSite.ts';
import type { Zone } from '../../world/Zone.ts';

const T = CONFIG.twice;

/**
 * He stands beside the player, and only the glass of the bathroom seen in the hand mirror shows him.
 * He means no harm, and is gone as soon as he has been seen.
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

  constructor(model: Group) {
    model.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const from = o.material as MeshStandardMaterial;
      // His eyes are the same in any light.
      o.material = from.map ? createBodyMaterial(from, this.light) : new MeshBasicMaterial({ color: 0xffffff });
      o.frustumCulled = false;
    });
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
  live(dt: number): void { this.mixer.update(dt); this.group.updateMatrixWorld(true); }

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
    this.mixer.update(dt);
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
