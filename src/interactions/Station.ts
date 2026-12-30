import { Vector3 } from 'three';
import type { StringId } from '../config/strings.ts';
import type { EventBus } from '../core/EventBus.ts';
import type { Interactable } from './InteractionSystem.ts';

export interface StationOptions {
  id: string;
  label: StringId;
  /** What the player aims at, and how generous that is. */
  target: Vector3;
  size: number;
  /** Where the eyes rest while there; asked every frame, so it may move. */
  eye(out: Vector3): void;
  /** What is sat upon, asked every frame, when it does not stay where it is. */
  seat?: () => Vector3;
  /** Where the feet are put down on leaving. */
  exit: Vector3;
  yaw: number;
  pitch?: number;
  /** Vertical field of view, for things that are looked through. */
  zoom?: number;
  /** What getting out of it is called, if not getting up; and whether they are shut up in it, where nothing can be seen of them. */
  leave?: StringId;
  within?: boolean;
  /** Asked every frame: true once it has come to its end, and lets go of whoever is on it. */
  over?: () => boolean;
  /** False while it cannot be used. */
  free?: () => boolean;
}

/** Something the player settles into and leaves by moving: a seat, a pair of binoculars. */
export class Station implements Interactable {
  readonly position: Vector3;
  readonly size: number;
  readonly o: StationOptions;
  private readonly events: EventBus;

  constructor(events: EventBus, o: StationOptions) {
    this.events = events;
    this.o = o;
    this.position = o.target;
    this.size = o.size;
  }

  get id(): string { return this.o.id; }
  label(): StringId | null { return this.o.free && !this.o.free() ? null : this.o.label; }
  use(): void { this.events.emit('station:taken', { id: this.o.id }); }
}

/** A seat that stays where it is. `surface` is the point sat upon; `yaw` is the way one faces. */
export const seat = (events: EventBus, id: string, surface: Vector3, yaw: number, floor: number, size = 0.4): Station => {
  const exit = new Vector3(surface.x - Math.sin(yaw) * 0.62, floor, surface.z - Math.cos(yaw) * 0.62);
  return new Station(events, { id, label: 'sit', target: surface.clone(), size, exit, yaw, eye: (out) => { out.set(surface.x, surface.y + 0.74, surface.z); } });
};
