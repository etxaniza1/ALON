import { Color, DirectionalLight, HemisphereLight, Scene, Vector3 } from 'three';
import { SUN_DIRECTION } from './shared.ts';

const PLAIN = { sun: new Color(1, 0.955, 0.86), sky: new Color(0.55, 0.75, 1), ground: new Color(0.32, 0.5, 0.16) }, WOOD = { sun: new Color(0.9, 0.93, 1), sky: new Color(0.85, 0.9, 0.95), ground: new Color(0.35, 0.33, 0.3) };

/** Sun and sky light, with one shadow map that travels with the player. */
export class SunLight {
  readonly sun = new DirectionalLight(new Color(1, 0.955, 0.86), 4.6);
  readonly sky = new HemisphereLight(new Color(0.55, 0.75, 1), new Color(0.32, 0.5, 0.16), 2.1);
  private readonly from = SUN_DIRECTION.clone();
  private readonly half = 46;
  private readonly right = new Vector3();
  private readonly up = new Vector3();

  constructor(scene: Scene, shadowSize: number) {
    this.setShadowSize(shadowSize);
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -this.half;
    c.right = c.top = this.half;
    c.near = 1;
    c.far = 220;
    this.sun.shadow.normalBias = 0.06;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.radius = 3;
    this.aim(SUN_DIRECTION);
    scene.add(this.sun, this.sun.target, this.sky);
  }

  /**
   * Under the ground nothing is lit by the sun, and its shadows need not be drawn. The light itself
   * stays: with another number of lights in the scene every material would be compiled again.
   */
  setActive(on: boolean): void { this.sun.shadow.autoUpdate = on; }

  /** Where the light comes from. Hardly ever anywhere else. */
  aim(from: Vector3): void {
    this.from.copy(from);
    this.right.set(0, 1, 0).cross(from).normalize();
    this.up.crossVectors(from, this.right);
  }
  /** In the wood: from somebody, who may have more or less of it to give; `air`, how much of it the sky gives back. Null for the light of day. */
  carried(from: Vector3 | null, strength = 1, air = 1): void {
    const c = from ? WOOD : PLAIN;
    this.aim(from ?? SUN_DIRECTION);
    this.sun.color.copy(c.sun); this.sky.color.copy(c.sky); this.sky.groundColor.copy(c.ground);
    this.sun.intensity = (from ? 2.3 : 4.6) * strength;
    this.sky.intensity = from ? (1.95 + 0.42 * strength) * air : 2.1;
  }

  setShadowSize(size: number): void {
    this.sun.castShadow = size > 0;
    if (size > 0 && this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
  }

  /** Follow in whole shadow texels, so edges do not crawl while walking. */
  follow(p: Vector3): void {
    const texel = (this.half * 2) / this.sun.shadow.mapSize.x;
    const r = Math.round(p.dot(this.right) / texel) * texel;
    const u = Math.round(p.dot(this.up) / texel) * texel;
    const f = p.dot(this.from);
    this.sun.target.position.set(0, 0, 0).addScaledVector(this.right, r).addScaledVector(this.up, u).addScaledVector(this.from, f);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.from, 110);
    this.sun.target.updateMatrixWorld();
  }
}
