import { Vector3 } from 'three';
import { CONFIG } from '../config/gameConfig.ts';
import type { StringId } from '../config/strings.ts';

/** Anything the player can use. `label` may change with state; null hides it for now. */
export interface Interactable {
  readonly position: Vector3;
  /** Rough size, so that big things are easy to aim at. */
  readonly size: number;
  label(): StringId | null;
  use(): void;
}

/** Picks the one thing the player is most clearly looking at. */
export class InteractionSystem {
  focus: Interactable | null = null;
  /** Nothing is used through a wall. Set by whoever knows where the walls are. */
  reaches: (eye: Vector3, at: Vector3) => boolean = () => true;
  /** A hand went out to something. */
  used: () => void = () => {};
  private readonly items = new Set<Interactable>();
  private readonly to = new Vector3();

  add(item: Interactable): void { this.items.add(item); }
  remove(item: Interactable): void { this.items.delete(item); }

  update(eye: Vector3, forward: Vector3): void {
    let best: Interactable | null = null, score = Infinity;
    for (const item of this.items) {
      this.to.subVectors(item.position, eye);
      const d = this.to.length();
      if (d > CONFIG.interaction.reach + item.size || item.label() === null) continue;
      const along = this.to.dot(forward);
      if (along <= 0) continue;
      // Distance from the line of sight to the thing, less its own size.
      const off = Math.max(0, Math.sqrt(Math.max(0, d * d - along * along)) - item.size) / Math.max(along, 0.4);
      if (off > 1 - CONFIG.interaction.cone + 0.08) continue;
      const s = off * 4 + d * 0.3;
      if (s < score && this.reaches(eye, item.position)) { score = s; best = item; }
    }
    this.focus = best;
  }

  use(): boolean {
    if (!this.focus) return false;
    this.focus.use();
    this.used();
    return true;
  }
}
