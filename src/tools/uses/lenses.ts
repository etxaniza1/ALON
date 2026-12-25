import { HalfFloatType, PerspectiveCamera, WebGLRenderTarget, type Mesh } from 'three';
import { damp, lerp } from '../../core/math.ts';
import { BODY_LAYER, HEAD_LAYER, HIDDEN_LAYER } from '../../rendering/layers.ts';
import { createPictureMaterial } from '../../rendering/toolMaterial.ts';
import type { Kit, Tool } from '../Tool.ts';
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

/**
 * Where it looks back from: far enough for whoever holds it to be in it whole, and to one side, so
 * that they do not cover what is behind. Nearer when there is no room, and then it takes in more.
 */
const OUT = [{ ahead: 2.1, aside: 0.45, below: 0.72, fov: 56 }, { ahead: 1.3, aside: 0.32, below: 0.45, fov: 66 }, { ahead: 0.8, aside: 0.2, below: 0.16, fov: 68 }] as const;

/** It shows what is behind, and what has been written there for it. */
export class Mirror implements Tool {
  readonly parts: readonly Mesh[];
  private readonly kit: Kit;
  private readonly eye = new PerspectiveCamera(46, 1, 0.1, 3000);
  private readonly target = new WebGLRenderTarget(448, 448, { type: HalfFloatType, samples: 2 });
  private readonly glass;
  /** With the glass of the bathroom behind them, both can be seen in it. */
  readonly twice = new Twice();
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
  /** How plainly the other glass can be seen in this one, 0 .. 1. */
  get double(): number { return this.shown < 0.02 ? 0 : this.shown * this.twice.amount; }

  use(): void {
    this.up = !this.up;
    this.time = 0;
    if (this.up) this.kit.audio.play('cloth', { bus: 'player', group: 'effects', volume: 0.25 });
  }

  update(dt: number): void {
    this.time += dt;
    this.shown = damp(this.shown, this.up ? 1 : 0, 7, dt);
    this.glass.uniforms.uShown!.value = this.shown;
    this.twice.update(this.kit.rig, this.kit.world.current);
    if (!this.up || this.frame++ % 2) return;
    const { rig, renderer, world, reflection } = this.kit, { twice } = this, main = rig.camera, e = this.eye;
    const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw), from = main.position;
    const out = OUT.find((o) => world.current.clear(from, e.position.set(from.x - s * o.ahead + c * o.aside, from.y - o.below, from.z - c * o.ahead - s * o.aside)));
    // Right against a wall there is no room for it, and what it shows is seen from the eyes.
    if (!out) e.position.copy(from);
    if (out || twice.amount > 0) e.layers.enable(HEAD_LAYER); else e.layers.disable(HEAD_LAYER);
    e.rotation.set(-rig.pitch * 0.6, rig.yaw + Math.PI, 0, 'YXZ');
    e.position.lerp(twice.at, twice.amount);
    e.quaternion.slerp(twice.turn, twice.amount);
    e.fov = lerp(out?.fov ?? 46, twice.fov, twice.amount);
    e.updateProjectionMatrix();
    e.updateMatrixWorld();
    const look = (): void => { world.current.updateView(e.position, e); renderer.renderTo(this.target, e); };
    if (twice.amount > 0) reflection.lend(e.position, renderer, world.current, look); else look();
  }

  stow(): void { this.up = false; this.shown = 0; this.twice.amount = 0; this.glass.uniforms.uShown!.value = 0; }
}
