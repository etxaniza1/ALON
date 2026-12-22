import type { Vector3 } from 'three';
import type { EventBus } from '../core/EventBus.ts';
import type { Surface, Zone, ZoneId } from './Zone.ts';

/** Holds the zones that exist and routes questions to the one the player is in. */
export class World {
  private readonly zones = new Map<ZoneId, Zone>();
  private readonly events: EventBus;
  private active: Zone | null = null;
  private indoors = false;
  enclosure = 0;

  constructor(events: EventBus) {
    this.events = events;
  }

  register(zone: Zone): void {
    this.zones.set(zone.id, zone);
  }

  has(id: ZoneId): boolean {
    return this.zones.has(id);
  }

  get current(): Zone {
    if (!this.active) throw new Error('No zone has been entered');
    return this.active;
  }

  go(id: ZoneId): void {
    const next = this.zones.get(id);
    if (!next) throw new Error(`Zone "${id}" is not built yet`);
    this.active?.exit();
    this.active = next;
    next.enter();
  }

  update(dt: number, player: Vector3): void {
    this.current.update(dt, player);
    this.enclosure = this.current.enclosure(player);
    const indoors = this.indoors ? this.enclosure > 0.35 : this.enclosure > 0.65;
    if (indoors !== this.indoors) {
      this.indoors = indoors;
      this.events.emit('zone:indoors', { indoors });
    }
  }

  get isIndoors(): boolean {
    return this.indoors;
  }

  surfaceAt(p: Vector3): Surface {
    return this.current.surfaceAt(p);
  }

  placeAt(p: Vector3): string | null {
    return this.current.placeAt(p);
  }
}
