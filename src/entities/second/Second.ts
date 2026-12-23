import { Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import { SUN_DIRECTION } from '../../rendering/shared.ts';
import type { Entity, Observer, Provocation } from '../Entity.ts';

/** Draws nothing. Only its shadow reaches the grass. */
const unseen = (): MeshBasicMaterial => new MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/**
 * It has no body. It is one shadow more than there should be.
 * It does what the player does, a little late.
 */
export class Second implements Entity {
  readonly id = 'second' as const;
  /** The player's own shadow, which is always there. */
  readonly own: Mesh;
  readonly shadow: Mesh;
  seen = false;
  private readonly height: (x: number, z: number) => number;
  private readonly trail: Vector3[] = [];
  private readonly spot = new Vector3();
  private mode: 'absent' | 'shadow' = 'absent';
  private time = 0;
  private life = 0;

  constructor(assets: AssetLoader, height: (x: number, z: number) => number) {
    this.height = height;
    const make = (): Mesh => {
      const m = new Mesh(assets.mesh('house', 'silhouette').geometry, unseen());
      m.castShadow = true;
      m.visible = false;
      return m;
    };
    this.own = make();
    this.shadow = make();
  }

  get active(): boolean { return this.mode !== 'absent'; }

  /** Called every frame, present or not, with where the player stands. */
  follow(dt: number, feet: Vector3, yaw: number, height: number, shown: boolean): void {
    this.own.visible = shown;
    this.own.position.copy(feet);
    this.own.rotation.y = yaw;
    this.own.scale.set(1, height / 1.7, 1);
    this.trail.push(feet.clone());
    const late = Math.min(60, Math.round(0.55 / Math.max(dt, 0.004)));
    while (this.trail.length > late) this.trail.shift();
    if (this.mode !== 'shadow') return;
    const p = this.trail[0]!, k = Math.hypot(SUN_DIRECTION.x, SUN_DIRECTION.z);
    // Side by side as the light sees it, so that the two shadows never merge.
    const x = p.x - (SUN_DIRECTION.z / k) * 0.95, z = p.z + (SUN_DIRECTION.x / k) * 0.95;
    this.shadow.position.set(x, this.height(x, z), z);
    this.shadow.rotation.y = yaw;
    this.shadow.scale.set(1, 1.12, 1);
    this.shadow.visible = shown;
    this.spot.set(x - (SUN_DIRECTION.x / k) * 1.2, this.shadow.position.y, z - (SUN_DIRECTION.z / k) * 1.2);
  }


  join(seconds: number): void {
    this.mode = 'shadow';
    this.time = 0;
    this.life = seconds;
    this.seen = false;
  }

  update(dt: number, o: Observer): void {
    this.time += dt;
    if (o.indoors || this.time > this.life) { this.dismiss(); return; }
    if (o.facing(this.spot)) this.seen = true;
  }

  shift(dx: number, dz: number): void {
    for (const p of [...this.trail, this.shadow.position]) { p.x += dx; p.z += dz; }
  }

  react(to: Provocation): boolean { if (to !== 'erase') return false; this.dismiss(); return true; }

  dismiss(): void {
    this.mode = 'absent';
    this.shadow.visible = false;
  }
}
