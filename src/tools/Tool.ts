import type { Color, Group, Mesh, Object3D } from 'three';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import type { Contamination } from '../contamination/Contamination.ts';
import type { Rng } from '../core/rng.ts';
import type { EntityManager, Observer } from '../entities/Entity.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import type { CameraRig } from '../player/CameraRig.ts';
import type { Reflection } from '../rendering/Reflection.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Hud } from '../ui/Hud.ts';
import type { HillsZone } from '../world/hills/HillsZone.ts';
import type { Loose } from '../world/returns.ts';
import type { World } from '../world/World.ts';

/** What the things in the player's pockets can reach. */
export interface Kit {
  renderer: Renderer; audio: AudioEngine; rig: CameraRig; hud: Hud; rng: Rng;
  entities: EntityManager; observer: Observer; contamination: Contamination;
  physics: PhysicsWorld; world: World; hills: HillsZone; reflection: Reflection;
  /** The light on the hand, and the hand itself: things put in it move with it. */
  light: Color; hand: Group;
  /** A copy of one of the models, ready to be held. */
  model(name: string): Mesh;
  /** A picture worth keeping. */
  keep(picture: HTMLCanvasElement): void;
  /** Put an end to whatever is being arranged at the moment. */
  interrupt(): boolean;
  /** Throw a copy of something from the hands. */
  toss(what: Loose): void;
  /** What that is, if anything. */
  arranging(): string | null;
}

/** One of the seven. It is only updated while it is in the hand. */
export interface Tool {
  /** Held up, turned on, playing: anything but resting. */
  readonly busy: boolean;
  /** Everything it is made of, to be put in the hand. */
  readonly parts: readonly Mesh[];
  use(): void;
  /** Whether what uses it is still held down. Not all of them care. */
  hold?(on: boolean): void;
  update(dt: number): void;
  /** Back in the pocket, at once. */
  stow(): void;
  /** Something else it has put in the other hand. */
  readonly other?: Object3D;
  /** State worth keeping between sessions, as one number. */
  charge?: number;
}
