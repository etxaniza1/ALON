import { CanvasTexture, Group, Mesh, SRGBColorSpace } from 'three';
import { comfort } from '../../config/comfort.ts';
import { clamp01, smoothstep } from '../../core/math.ts';
import { HIDDEN_LAYER } from '../../rendering/layers.ts';
import { shared } from '../../rendering/shared.ts';
import { createPictureMaterial } from '../../rendering/toolMaterial.ts';
import type { Kit, Tool } from '../Tool.ts';

/** Raised, the shutter, lowered; then the print, coming up for a while in the other hand. */
const RAISE = 0.32, LOWER = 0.75, DEVELOP = 6, SHOWN = 17;

/** An instant camera. It sees who is there, and not only who can be seen. */
export class Camera implements Tool {
  readonly parts: readonly Mesh[];
  private readonly kit: Kit;
  private readonly print = new Group();
  readonly other = this.print;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: CanvasTexture;
  private readonly picture;
  private time = -1;
  private taken = false;
  private printTime = Infinity;

  constructor(kit: Kit) {
    this.kit = kit;
    this.parts = [kit.model('camera')];
    this.canvas.width = this.canvas.height = 384;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.picture = createPictureMaterial(this.texture, 'print', kit.light);
    const sheet = kit.model('print_picture');
    sheet.material = this.picture;
    this.print.add(kit.model('print'), sheet);
    this.print.visible = false;
    kit.renderer.near.add(this.print);
  }

  get busy(): boolean { return this.time >= 0 && this.time < LOWER; }

  use(): void { if (this.time < 0) { this.time = 0; this.taken = false; } }

  update(dt: number): void {
    if (this.time >= 0) {
      this.time += dt;
      if (!this.taken && this.time > RAISE) { this.taken = true; this.take(); }
      if (this.time > 1.6) this.time = -1;
    }
    this.printTime += dt;
    const t = this.printTime;
    this.print.visible = t > 0.5 && t < SHOWN;
    if (!this.print.visible) return;
    this.picture.uniforms.uShown!.value = clamp01((t - 0.8) / DEVELOP);
    // Out of the slot, then across to where it can be looked at, and away again.
    const k = smoothstep(0.5, 1.5, t) * (1 - smoothstep(SHOWN - 0.8, SHOWN, t)), narrow = Math.min(1, this.kit.renderer.camera.aspect);
    this.print.position.set(-0.115 * narrow, -0.3 + k * 0.245, -0.33);
    this.print.rotation.set(-0.12, 0.16, 0.06 + 0.02 * Math.sin(t * 0.8));
  }

  private take(): void {
    const { kit } = this, { renderer, audio, entities, hud } = kit, lit = shared.uTorch.value;
    audio.play('shutter', { bus: 'player', group: 'effects', volume: 0.7 });
    if (!comfort.noFlashes) hud.showFlash();
    entities.film(true);
    shared.uTorchAt.value.copy(renderer.camera.position);
    kit.rig.camera.getWorldDirection(shared.uTorchTo.value);
    shared.uTorch.value = 3.4;
    const near = renderer.near.visible;
    const shot = renderer.snap(384, [HIDDEN_LAYER]);
    renderer.near.visible = near;
    shared.uTorch.value = lit;
    entities.film(false);
    this.canvas.getContext('2d')?.drawImage(shot, 0, 0);
    this.texture.needsUpdate = true;
    this.printTime = 0;
    kit.keep(shot);
    entities.provoke('photograph', kit.observer);
  }

  stow(): void { this.time = -1; this.printTime = Infinity; this.print.visible = false; }
}

