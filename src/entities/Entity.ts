import type { Vector3 } from 'three';

export type EntityId = 'animal' | 'namer' | 'clay' | 'mender' | 'first' | 'second';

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
  readonly position?: Vector3;
  /** Part of the place for as long as the run lasts: nobody waits for it to go, or sends it away. */
  readonly still?: boolean;
  update(dt: number, observer: Observer): void;
  /** The world repeated and everything moved with the player. */
  shift(dx: number, dz: number): void;
  dismiss(): void;
  /** Something was done to it, or near it, with a thing from the player's pocket. */
  react?(to: Provocation, o: Observer): boolean;
  /** A picture is being taken (`true`) or has been. Some do not come out. */
  onFilm?(taking: boolean): void;
}

/** A picture taken, a light in the face, a tune wound up, or being rubbed out. */
export type Provocation = 'photograph' | 'light' | 'music' | 'erase';

export class EntityManager {
  private readonly entities = new Map<EntityId, Entity>();

  add(e: Entity): void { this.entities.set(e.id, e); }
  get(id: EntityId): Entity | undefined { return this.entities.get(id); }
  get anyActive(): boolean { return [...this.entities.values()].some((e) => e.active && !e.still); }
  update(dt: number, o: Observer): void { for (const e of this.entities.values()) if (e.active) e.update(dt, o); }
  shift(dx: number, dz: number): void { for (const e of this.entities.values()) e.shift(dx, dz); }
  /** Tell everybody who is here. True if anyone took notice. */
  provoke(to: Provocation, o: Observer): boolean { let any = false; for (const e of this.entities.values()) if (e.active && e.react?.(to, o)) any = true; return any; }
  film(taking: boolean): void { for (const e of this.entities.values()) if (e.active) e.onFilm?.(taking); }
  /** The nearest of those who are somewhere in particular. */
  nearest(p: Vector3): number { let d = Infinity; for (const e of this.entities.values()) if (e.active && e.position) d = Math.min(d, e.position.distanceTo(p)); return d; }
  dismissAll(): void { for (const e of this.entities.values()) if (!e.still) e.dismiss(); }
}
