import type { Vector3 } from 'three';

export type EntityId = 'distant' | 'unfinished' | 'happy' | 'first' | 'second' | 'other';

/** What an entity may know about the player each frame. */
export interface Observer {
  eye: Vector3;
  forward: Vector3;
  velocity: Vector3;
  indoors: boolean;
  /** Is a point on screen, with nothing solid in between? */
  sees(p: Vector3): boolean;
  /** Is a point roughly within the field of view, whether or not something covers it? */
  facing(p: Vector3): boolean;
}

/**
 * A presence with its own behaviour. Entities decide what they do; the horror director only
 * decides when one is invited. The identifiers are for the code and never reach the screen.
 */
export interface Entity {
  readonly id: EntityId;
  readonly active: boolean;
  update(dt: number, observer: Observer): void;
  /** The world repeated and everything moved with the player. */
  shift(dx: number, dz: number): void;
  dismiss(): void;
}

export class EntityManager {
  private readonly entities = new Map<EntityId, Entity>();

  add(e: Entity): void { this.entities.set(e.id, e); }
  get(id: EntityId): Entity | undefined { return this.entities.get(id); }
  get anyActive(): boolean { return [...this.entities.values()].some((e) => e.active); }
  update(dt: number, o: Observer): void { for (const e of this.entities.values()) if (e.active) e.update(dt, o); }
  shift(dx: number, dz: number): void { for (const e of this.entities.values()) e.shift(dx, dz); }
  dismissAll(): void { for (const e of this.entities.values()) e.dismiss(); }
}
