import { HalfFloatType, type BufferGeometry, WebGLRenderTarget, type Mesh } from 'three';
import { damp } from '../../core/math.ts';
import { BODY_LAYER, HEAD_LAYER, HIDDEN_LAYER, TWICE_LAYER, VOID_LAYER } from '../../rendering/layers.ts';
import { createPictureMaterial } from '../../rendering/toolMaterial.ts';
import type { Kit, Tool } from '../Tool.ts';
import { Behind } from './behind.ts';
import { Rebound } from './rebound.ts';
import { REACH, shards } from './shards.ts';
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
  /** It is the other one now, and what is thrown at it goes back. */
  changed = false;
  private lonely = false;
  readonly rebound: Rebound;

  constructor(kit: Kit) {
    this.kit = kit;
    const glass = kit.model('mirror_glass');
    this.glass = glass.material = createPictureMaterial(this.target.texture, 'glass', kit.light);
    this.glass.uniforms.uPicture!.value = this.behind.picture;
    this.parts = [kit.model('mirror'), glass];
    this.looks = { plain: [this.parts[0]!.geometry, glass.geometry], changed: [kit.model('mirror_joker').geometry, shards()] };
    this.rebound = new Rebound(kit);
    this.alone(false);
  }

  get busy(): boolean { return this.up; }
  /** In front of them, and the one that gives things back. */
  get guards(): boolean { return this.changed && this.up && this.shown > 0.5; }
  /** How plainly the other glass can be seen in this one, 0 .. 1. */
  get double(): number { return this.shown < 0.02 ? 0 : this.shown * this.twice.amount; }

  /** One mirror or the other. */
  change(to: boolean): void {
    this.changed = to;
    this.looks[to ? 'changed' : 'plain'].forEach((g, i) => { this.parts[i]!.geometry = g; });
    this.behind.radius = to ? REACH : 0.075;
    this.glass.uniforms.uBroken!.value = to ? 1 : 0;
    this.rebound.drop();
  }

  /** Finer while it is all there is to see, and with whoever is only in reflections in it. */
  attend(closely: boolean): void { this.target.setSize(closely ? 1024 : 512, closely ? 1024 : 512); }
  reveal(him: boolean): void { if (him) this.behind.eye.layers.enable(TWICE_LAYER); else this.behind.eye.layers.disable(TWICE_LAYER); }

  /** Where there is nothing else, there is nothing else behind them either. */
  alone(on: boolean): void {
    this.lonely = on;
    const { layers } = this.behind.eye;
    if (on) layers.set(VOID_LAYER); else { layers.set(0); layers.enable(HIDDEN_LAYER); }
    layers.enable(BODY_LAYER);
    layers.enable(HEAD_LAYER);
  }

  use(): void { this.lift(!this.up); }

  lift(up: boolean): void {
    if (up === this.up) return;
    this.up = up;
    this.time = 0;
    if (this.up) this.kit.audio.play('cloth', { bus: 'player', group: 'effects', volume: 0.25 });
  }

  update(dt: number): void {
    this.time += dt;
    this.shown = damp(this.shown, this.up ? 1 : 0, 7, dt);
    this.glass.uniforms.uShown!.value = this.shown;
    this.rebound.show(dt, this.glass);
    if (!this.up || this.frame++ % 2) return;
    const { rig, renderer, world, reflection, hand } = this.kit, { eye } = this.behind;
    this.behind.look(rig.camera, hand, renderer.spread);
    this.twice.update(rig.camera.position, this.behind, world.current);
    const draw = (): void => { world.current.updateView(eye.position, eye); renderer.renderTo(this.target, eye); };
    if (this.twice.within && !this.lonely) reflection.lend(eye.position, renderer, world.current, draw); else draw();
  }

  stow(): void { this.rebound.drop(); this.up = false; this.shown = 0; this.twice.amount = 0; this.glass.uniforms.uShown!.value = 0; }
}
