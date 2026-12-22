import type { EventBus } from '../core/EventBus.ts';
import type { Surface } from '../world/Zone.ts';
import type { AudioEngine } from './AudioEngine.ts';
import type { SoundId } from './library.ts';

export const STEP_SOUND: Record<Surface, SoundId> = {
  grass: 'step_grass', wood: 'step_wood', carpet: 'step_carpet', tile: 'step_tile', stone: 'step_stone', sand: 'step_sand', water: 'step_water',
};

/** Out in the open: nothing nearby to send the sound back. */
const SOFT: ReadonlySet<Surface> = new Set<Surface>(['grass', 'sand', 'water']);

/** The player's own body: steps, take-off and landing. */
export const connectFootsteps = (events: EventBus, audio: AudioEngine): void => {
  events.on('player:step', ({ surface, running, crouching }) => {
    const level = (running ? 0.62 : crouching ? 0.16 : 0.36) * (surface === 'grass' ? 0.8 : surface === 'water' ? 1.3 : 1);
    audio.play(STEP_SOUND[surface], { bus: 'player', volume: level, rate: 0.94 + Math.random() * 0.12, echo: SOFT.has(surface) ? 0 : 0.35 });
  });
  events.on('player:jump', ({ surface }) => {
    audio.play('cloth', { bus: 'player', volume: 0.5 });
    audio.play(STEP_SOUND[surface], { bus: 'player', volume: 0.3, rate: 1.1 });
  });
  events.on('player:land', ({ surface, speed }) => {
    const v = Math.min(1, speed / 7);
    if (surface === 'grass') audio.play('land', { bus: 'player', volume: 0.35 + 0.5 * v });
    else { audio.play(STEP_SOUND[surface], { bus: 'player', volume: 0.5 + 0.4 * v, rate: 0.85 }); audio.play('land', { bus: 'player', volume: 0.3 * v }); }
  });
};
