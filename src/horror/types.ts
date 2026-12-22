import type { Vector3 } from 'three';
import type { Ambience } from '../audio/Ambience.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import type { Rng } from '../core/rng.ts';
import type { Distant } from '../entities/distant/Distant.ts';
import type { Figure } from '../entities/distant/Figure.ts';
import type { Observer } from '../entities/Entity.ts';
import type { Memory } from '../save/SaveSystem.ts';
import type { HillsZone } from '../world/hills/HillsZone.ts';
import type { ZoneId } from '../world/Zone.ts';

/** What the director looks at when deciding, and what it hands to an event so that it can act. */
export interface HorrorContext {
  /** Seconds played in this run. */
  time: number;
  zone: ZoneId;
  place: string | null;
  indoors: boolean;
  /** Seconds since last crossing a threshold. */
  sinceThreshold: number;
  player: Vector3;
  /** Horizontal speed, and for how long the player has been walking or standing. */
  speed: number;
  walkingFor: number;
  stillFor: number;
  observer: Observer;
  /** Rooms entered at least once in this run. */
  visited: ReadonlySet<string>;
  /** How often something has already happened in this run. */
  count(id: string): number;
  memory: Memory;
  rng: Rng;
  entitiesActive: boolean;
  hills: HillsZone;
  ambience: Ambience;
  audio: AudioEngine;
  distant: Distant;
  /** A second body that only the television's camera can see. */
  televised: Figure;
}

export interface RunningEvent {
  /** Called every frame. Return true when it is over. */
  update(dt: number, c: HorrorContext): boolean;
  /** Did the player perceive any of it? Unwitnessed events are still events. */
  witnessed: boolean;
  /** Put everything back at once: the run is ending or the page is going away. */
  abort(c: HorrorContext): void;
}

export interface HorrorEvent {
  readonly id: string;
  /** Most times it may happen in one run. */
  readonly limit: number;
  /** Seconds before it may happen again. */
  readonly cooldown: number;
  /** Relative likelihood now; 0 when conditions are not met. */
  weight(c: HorrorContext): number;
  /** Start, or return null if it turned out to be impossible after all. */
  begin(c: HorrorContext): RunningEvent | null;
}
