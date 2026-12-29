import type { Vector3 } from 'three';
import type { Ambience } from '../audio/Ambience.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import type { Rng } from '../core/rng.ts';
import type { Observer } from '../entities/Entity.ts';
import type { Second } from '../entities/second/Second.ts';
import type { SkyDome } from '../rendering/SkyDome.ts';
import type { TraceId, Traces } from '../contamination/Contamination.ts';
import type { Memory } from '../save/SaveSystem.ts';
import type { CorridorZone } from '../world/corridor/CorridorZone.ts';
import type { ForestZone } from '../world/forest/ForestZone.ts';
import type { SchoolZone } from '../world/school/SchoolZone.ts';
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
  /** What the player is sitting on or looking through. */
  station: string | null;
  /** Rooms entered at least once in this run. */
  visited: ReadonlySet<string>;
  /** How often something has already happened in this run. */
  count(id: string): number;
  memory: Memory;
  rng: Rng;
  entitiesActive: boolean;
  /** Seconds since anybody was last here. */
  sinceEntity: number;
  hills: HillsZone;
  forest: ForestZone;
  corridor: CorridorZone;
  school: SchoolZone;
  ambience: Ambience;
  audio: AudioEngine;
  second: Second;
  sky: SkyDome;
  /** How far things have spread from one place to another. */
  traces: Readonly<Traces>;
  /** The player has been in contact with something that spreads. */
  touch(id: TraceId): void;
}

export interface RunningEvent {
  /** Called every frame. Return true when it is over. */
  update(dt: number, c: HorrorContext): boolean;
  /** Did the player perceive any of it? Unwitnessed events are still events. */
  witnessed: boolean;
  /** Put everything back at once: the run is ending or the page is going away. */
  abort(c: HorrorContext): void;
}

/** How often something should be met, however suitable the moment. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'exceptional';

export interface HorrorEvent {
  readonly id: string;
  /** Most times it may happen in one run. */
  readonly limit: number;
  /** The world it belongs to; the hills unless it says otherwise. */
  readonly zone?: ZoneId;
  /** Common unless it says otherwise. */
  readonly rarity?: Rarity;
  /** When several are possible, the highest are usually considered first. */
  readonly priority?: number;
  /** Somebody comes. Not so soon after the last time. */
  readonly entity?: boolean;
  /** Left out for those who asked for no intense visual moments. */
  readonly intense?: boolean;
  /** Seconds before it may happen again. */
  readonly cooldown: number;
  /** Relative likelihood now; 0 when conditions are not met. */
  weight(c: HorrorContext): number;
  /** Start, or return null if it turned out to be impossible after all. */
  begin(c: HorrorContext): RunningEvent | null;
}
