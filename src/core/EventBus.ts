import type { Surface } from '../world/Zone.ts';

/** Everything that systems tell each other about. Keep payloads small and serialisable. */
export interface GameEvents {
  'player:step': { surface: Surface; running: boolean; crouching: boolean; x: number; y: number; z: number };
  'player:jump': { surface: Surface };
  'player:land': { surface: Surface; speed: number };
  'world:wrapped': { dx: number; dz: number };
  'zone:indoors': { indoors: boolean };
  'letter:read': { lines: string[]; id: string };
  'picture:looked': { index: number };
  'station:taken': { id: string };
  'door:moved': { id: string; open: boolean; byPlayer: boolean };
  'door:tried': { id: string };
  'horror:started': { id: string };
  'horror:ended': { id: string; witnessed: boolean };
  'entity:seen': { id: string };
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private readonly handlers = new Map<keyof GameEvents, Set<Handler<never>>>();

  on<K extends keyof GameEvents>(type: K, handler: Handler<GameEvents[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(handler as Handler<never>);
    return () => set.delete(handler as Handler<never>);
  }

  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    this.handlers.get(type)?.forEach((h) => (h as Handler<GameEvents[K]>)(payload));
  }
}
