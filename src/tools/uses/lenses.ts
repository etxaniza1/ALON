import { HalfFloatType, PerspectiveCamera, WebGLRenderTarget, type Mesh } from 'three';
import { damp } from '../../core/math.ts';
import { HIDDEN_LAYER } from '../../rendering/layers.ts';
import { createPictureMaterial } from '../../rendering/toolMaterial.ts';
import { inSight } from '../../world/burrows/layout.ts';
import { TV_LAYER } from '../../world/hills/Television.ts';
import type { Kit, Tool } from '../Tool.ts';

/** Good for what is far away, and for what only looks empty from here. */
export class Binoculars implements Tool {
  readonly parts: readonly Mesh[];
  private readonly kit: Kit;
  private up = false;
  private time = 0;

  constructor(kit: Kit) { this.kit = kit; this.parts = [kit.model('binoculars')]; }

  get busy(): boolean { return this.up; }

  use(): void { this.up = !this.up; this.time = 0; if (!this.up) this.lower(); }

  update(dt: number): void {
    if (!this.up) return;
    this.time += dt;
    if (this.time < 0.18 || this.kit.rig.zoom !== null) return;
    this.kit.rig.zoom = 13;
    this.kit.rig.camera.layers.enable(HIDDEN_LAYER);
    this.kit.hud.setGlass(true);
  }

  private lower(): void {
    this.kit.rig.zoom = null;
    this.kit.rig.camera.layers.disable(HIDDEN_LAYER);
    this.kit.hud.setGlass(false);
  }

  stow(): void { if (this.up) { this.up = false; this.lower(); } }
}

/** It shows what is behind. Now and then it is ahead of what is behind. */
export class Mirror implements Tool {
  readonly parts: readonly Mesh[];
  private readonly kit: Kit;
  private readonly eye = new PerspectiveCamera(46, 1, 0.1, 3000);
  private readonly target = new WebGLRenderTarget(320, 320, { type: HalfFloatType, samples: 2 });
  private readonly glass;
  private up = false;
  private shown = 0;
  private frame = 0;
  private time = 0;
  private guest = false;

  constructor(kit: Kit) {
    this.kit = kit;
    const glass = kit.model('mirror_glass');
    this.glass = glass.material = createPictureMaterial(this.target.texture, 'glass', kit.light);
    this.parts = [kit.model('mirror'), glass];
    this.eye.layers.enable(HIDDEN_LAYER);
  }

  get busy(): boolean { return this.up; }

  use(): void {
    this.up = !this.up;
    this.time = 0;
    if (this.up) { this.kit.audio.play('cloth', { bus: 'player', group: 'effects', volume: 0.25 }); this.invite(); } else this.dismiss();
  }

  /** Somebody in the glass and nowhere else. */
  private invite(): void {
    const { kit } = this, { x, z } = kit.rig.camera.position, yaw = kit.rig.yaw, d = 3 + kit.rng() * 2.5;
    if (kit.entities.anyActive || kit.arranging() !== null || kit.rng() > 0.3 || kit.world.current.id !== 'burrows') return;
    const who = kit.burrows.happy?.televised, gx = x + Math.sin(yaw) * d, gz = z + Math.cos(yaw) * d;
    if (!who || !inSight(x, z, gx, gz)) return;
    who.root.position.set(gx, 0, gz);
    who.root.rotation.y = Math.atan2(x - gx, z - gz);
    who.root.visible = true;
    who.perform(null);
    who.gaze = 0;
    who.settle();
    who.update(0);
    this.guest = true;
  }

  private dismiss(): void {
    if (!this.guest) return;
    this.guest = false;
    const who = this.kit.burrows.happy?.televised;
    if (who) who.root.visible = false;
  }

  update(dt: number): void {
    this.time += dt;
    this.shown = damp(this.shown, this.up ? 1 : 0, 7, dt);
    this.glass.uniforms.uShown!.value = this.shown;
    if (!this.up || this.frame++ % 2) return;
    const { rig, renderer, world } = this.kit, main = rig.camera, e = this.eye;
    e.position.copy(main.position);
    e.rotation.set(-rig.pitch * 0.6, rig.yaw + Math.PI, 0, 'YXZ');
    e.updateMatrixWorld();
    if (this.guest) e.layers.enable(TV_LAYER); else e.layers.disable(TV_LAYER);
    world.current.updateView(e.position, e);
    renderer.renderTo(this.target, e);
    if (this.guest) this.kit.burrows.happy?.televised?.update(dt * 2);
  }

  stow(): void { this.up = false; this.shown = 0; this.glass.uniforms.uShown!.value = 0; this.dismiss(); }
}
