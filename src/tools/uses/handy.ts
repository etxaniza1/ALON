import { Vector3, type Mesh, type ShaderMaterial } from 'three';
import { comfort } from '../../config/comfort.ts';
import { damp } from '../../core/math.ts';
import { shared } from '../../rendering/shared.ts';
import type { Kit, Tool } from '../Tool.ts';

/** A torch. Some of them do not like it; the drawings on certain walls need it. */
export class Torch implements Tool {
  readonly parts: readonly Mesh[];
  private readonly kit: Kit;
  private on = false;
  private power = 0;
  private asked = 0;
  private time = 0;
  private readonly to = new Vector3(0, 0, -1);

  constructor(kit: Kit) { this.kit = kit; this.parts = [kit.model('torch')]; }

  get busy(): boolean { return this.on; }
  use(): void {
    this.on = !this.on;
    this.kit.audio.play('switch', { bus: 'player', group: 'effects', volume: 0.45, rate: 1.25 });
  }

  update(dt: number): void {
    const { rig, entities, observer } = this.kit, c = rig.camera.position, near = entities.nearest(c);
    this.time += dt;
    this.power = damp(this.power, this.on ? 1 : 0, 22, dt);
    // It has trouble with some company.
    const weak = this.on && near < 9 ? 1 - 0.55 * (1 - near / 9) * (comfort.noFlashes ? 0.6 : 0.5 + 0.5 * Math.sin(this.time * 41) * Math.sin(this.time * 17)) : 1;
    shared.uTorch.value = this.power < 0.01 ? 0 : this.power * weak;
    shared.uTorchAt.value.set(c.x + Math.cos(rig.yaw) * 0.17, c.y - 0.16, c.z - Math.sin(rig.yaw) * 0.17);
    this.to.lerp(rig.forward, 1 - Math.exp(-14 * dt)).normalize();
    shared.uTorchTo.value.copy(this.to);
    (this.parts[0]!.material as ShaderMaterial).uniforms.uOwn!.value = this.power * weak;
    if (this.on && (this.asked -= dt) < 0) { this.asked = 0.25; entities.provoke('light', observer); }
  }

  stow(): void { this.on = false; this.power = 0; shared.uTorch.value = 0; }
}

const RUB = 1.5, USES = 3;

/** An eraser. What it rubs out stays rubbed out for a while. It wears away. */
export class Eraser implements Tool {
  readonly parts: readonly Mesh[];
  charge = USES;
  private readonly kit: Kit;
  private time = -1;
  private done = false;

  constructor(kit: Kit) { this.kit = kit; this.parts = [kit.model('eraser')]; }

  get busy(): boolean { return this.time >= 0; }
  use(): void {
    if (this.time >= 0 || this.charge <= 0) return;
    this.time = 0;
    this.done = false;
    this.kit.audio.play('rub', { bus: 'player', group: 'effects', volume: 0.6, echo: 0.1 });
  }

  update(dt: number): void {
    const part = this.parts[0]!, size = 0.45 + (0.55 * this.charge) / USES;
    part.scale.set(1, 1, damp(part.scale.z, size, 2, dt));
    if (this.time < 0) { part.position.set(0, 0, 0); return; }
    this.time += dt;
    part.position.set(Math.sin(this.time * 19) * 0.045, Math.sin(this.time * 9.5) * 0.02, 0);
    if (!this.done && this.time > RUB * 0.55) {
      this.done = true;
      // Nothing there to rub out: nothing is worn away.
      if (this.kit.entities.provoke('erase', this.kit.observer) || this.kit.interrupt()) this.charge--;
    }
    if (this.time > RUB) this.time = -1;
  }

  stow(): void { this.time = -1; this.parts[0]!.position.set(0, 0, 0); }
}
