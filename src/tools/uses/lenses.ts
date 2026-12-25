import { HalfFloatType, type BufferGeometry, WebGLRenderTarget, type Mesh } from 'three';
import { damp } from '../../core/math.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { BODY_LAYER, HEAD_LAYER, HIDDEN_LAYER, TWICE_LAYER } from '../../rendering/layers.ts';
import { createPictureMaterial } from '../../rendering/toolMaterial.ts';
import type { Kit, Tool } from '../Tool.ts';
import { Behind } from './behind.ts';
import { GiveBack } from './giveBack.ts';
import { REACH, shards } from './spade.ts';
import { Twice } from './twice.ts';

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

/** It shows what is behind, as any mirror would, and what has been written there for it. */
export class Mirror implements Tool {
  readonly parts: readonly Mesh[];
  /** With the glass of the bathroom behind them, both can be seen in it. */
  readonly twice = new Twice();
  /** The player's eye, from the other side of the glass. */
  readonly behind = new Behind();
  private readonly kit: Kit;
  private readonly target = new WebGLRenderTarget(512, 512, { type: HalfFloatType, samples: 2 });
  private readonly glass;
  private up = false;
  private shown = 0;
  private frame = 0;
  private time = 0;
  /** Of either mirror: the frame, and what is in it. */
  private readonly looks: { plain: [BufferGeometry, BufferGeometry]; changed: [BufferGeometry, BufferGeometry] };
  /** It is the other one now, and can give back. */
  changed = false;
  readonly back: GiveBack;
  /** What uses it is held down, and for how long; -1 when it is not. */
  private pressed = -1;
  private wanted = false;

  constructor(kit: Kit) {
    this.kit = kit;
    const glass = kit.model('mirror_glass');
    this.glass = glass.material = createPictureMaterial(this.target.texture, 'glass', kit.light);
    this.glass.uniforms.uPicture!.value = this.behind.picture;
    this.parts = [kit.model('mirror'), glass];
    this.looks = { plain: [this.parts[0]!.geometry, glass.geometry], changed: [kit.model('mirror_spade').geometry, shards()] };
    this.back = new GiveBack(kit, this.behind);
    kit.renderer.scene.add(this.back.ray.mesh);
    for (const l of [HIDDEN_LAYER, BODY_LAYER, HEAD_LAYER]) this.behind.eye.layers.enable(l);
  }

  get busy(): boolean { return this.up; }
  /** How plainly the other glass can be seen in this one, 0 .. 1. */
  get double(): number { return this.shown < 0.02 ? 0 : this.shown * this.twice.amount; }

  /** One mirror or the other. */
  change(to: boolean): void {
    this.changed = to;
    this.looks[to ? 'changed' : 'plain'].forEach((g, i) => { this.parts[i]!.geometry = g; });
    this.behind.radius = to ? REACH : 0.075;
    this.glass.uniforms.uBroken!.value = to ? 1 : 0;
    this.back.drop();
  }

  /** Finer while it is all there is to see, and with whoever is only in reflections in it. */
  attend(closely: boolean): void { this.target.setSize(closely ? 1024 : 512, closely ? 1024 : 512); }
  reveal(him: boolean): void { if (him) this.behind.eye.layers.enable(TWICE_LAYER); else this.behind.eye.layers.disable(TWICE_LAYER); }

  /** The changed one waits to see whether the button is let go at once. */
  use(): void { if (this.changed) { this.pressed = 0; this.wanted = this.up; } else this.lift(!this.up); }
  hold(on: boolean): void {
    if (this.pressed < 0 || on) return;
    const quick = this.pressed < CONFIG.giveBack.tap;
    this.pressed = -1;
    if (!this.back.release() && quick) this.lift(!this.wanted);
  }

  lift(up: boolean): void {
    if (up === this.up) return;
    this.up = up;
    this.time = 0;
    if (this.up) this.kit.audio.play('cloth', { bus: 'player', group: 'effects', volume: 0.25 });
  }

  update(dt: number): void {
    this.time += dt;
    if (this.pressed >= 0 && (this.pressed += dt) >= CONFIG.giveBack.tap) this.lift(true);
    this.shown = damp(this.shown, this.up ? 1 : 0, 7, dt);
    this.glass.uniforms.uShown!.value = this.shown;
    if (this.changed) {
      this.back.take(dt, this.up && this.pressed >= CONFIG.giveBack.tap && this.shown > 0.55);
      this.back.show(dt, this.glass);
    }
    // What has been taken in stays as it was seen.
    if (!this.up || this.back.full || this.frame++ % 2) return;
    const { rig, renderer, world, reflection, hand } = this.kit, { eye } = this.behind;
    this.behind.look(rig.camera, hand, renderer.spread);
    this.twice.update(rig.camera.position, this.behind, world.current);
    const draw = (): void => { world.current.updateView(eye.position, eye); renderer.renderTo(this.target, eye); };
    if (this.twice.within) reflection.lend(eye.position, renderer, world.current, draw); else draw();
  }

  stow(): void { this.pressed = -1; this.back.drop(); this.up = false; this.shown = 0; this.twice.amount = 0; this.glass.uniforms.uShown!.value = 0; }
}
