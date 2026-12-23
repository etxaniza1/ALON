import { HalfFloatType, PerspectiveCamera, WebGLRenderTarget, type Mesh } from 'three';
import { damp } from '../../core/math.ts';
import { BODY_LAYER, HEAD_LAYER, HIDDEN_LAYER } from '../../rendering/layers.ts';
import { createPictureMaterial } from '../../rendering/toolMaterial.ts';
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

/** Held out in front and a little to one side: whoever holds it is at the edge, and in the middle is what lies behind. */
const OUT = { ahead: 0.62, aside: 0.3 };

/** It shows what is behind, and what has been written there for it. */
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

  constructor(kit: Kit) {
    this.kit = kit;
    const glass = kit.model('mirror_glass');
    this.glass = glass.material = createPictureMaterial(this.target.texture, 'glass', kit.light);
    this.parts = [kit.model('mirror'), glass];
    for (const l of [HIDDEN_LAYER, BODY_LAYER, HEAD_LAYER]) this.eye.layers.enable(l);
  }

  get busy(): boolean { return this.up; }

  use(): void {
    this.up = !this.up;
    this.time = 0;
    if (this.up) this.kit.audio.play('cloth', { bus: 'player', group: 'effects', volume: 0.25 });
  }

  update(dt: number): void {
    this.time += dt;
    this.shown = damp(this.shown, this.up ? 1 : 0, 7, dt);
    this.glass.uniforms.uShown!.value = this.shown;
    if (!this.up || this.frame++ % 2) return;
    const { rig, renderer, world } = this.kit, main = rig.camera, e = this.eye;
    const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
    e.position.set(main.position.x - s * OUT.ahead + c * OUT.aside, main.position.y - 0.03, main.position.z - c * OUT.ahead - s * OUT.aside);
    // Close to a wall there is no room for it, and what it shows is seen from the eyes.
    const room = world.current.clear(main.position, e.position);
    if (!room) e.position.copy(main.position);
    if (room) e.layers.enable(HEAD_LAYER); else e.layers.disable(HEAD_LAYER);
    e.rotation.set(-rig.pitch * 0.6, rig.yaw + Math.PI, 0, 'YXZ');
    e.updateMatrixWorld();
    world.current.updateView(e.position, e);
    renderer.renderTo(this.target, e);
  }

  stow(): void { this.up = false; this.shown = 0; this.glass.uniforms.uShown!.value = 0; }
}
