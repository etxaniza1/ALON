import type { Mesh } from 'three';
import { Vector3 } from 'three';
import type { StringId } from '../../config/strings.ts';
import { damp } from '../../core/math.ts';
import type { Interactable } from '../../interactions/InteractionSystem.ts';

/** The doors of a cupboard, one or a pair: too small to walk through, and never in anybody's way. */
export class Lid implements Interactable {
  readonly position: Vector3;
  readonly size: number;
  open = false;
  /** 0 shut, 1 open. */
  private amount = 0;
  private readonly leaves: readonly Mesh[];
  private readonly wide: number;
  private readonly heard: (open: boolean) => void;

  /** `leaves`: the one that opens to the left, and the other if there is one. `wide`: how far, in radians. */
  constructor(leaves: readonly Mesh[], position: Vector3, size: number, wide: number, heard: (open: boolean) => void) { this.leaves = leaves; this.position = position; this.size = size; this.wide = wide; this.heard = heard; }

  label(): StringId { return this.open ? 'close' : 'open'; }
  use(): void { this.open = !this.open; this.heard(this.open); }
  set(open: boolean): void { this.open = open; this.amount = +open; this.place(); }
  update(dt: number): void {
    if (Math.abs(+this.open - this.amount) < 1e-4) return;
    this.amount = damp(this.amount, +this.open, 5.5, dt);
    if (Math.abs(+this.open - this.amount) < 1e-3) this.amount = +this.open;
    this.place();
  }
  private place(): void { this.leaves.forEach((m, i) => { m.rotation.y = (i ? 1 : -1) * this.wide * this.amount; }); }
}
