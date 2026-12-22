import type { Vector3 } from 'three';
import { clamp01, damp } from '../core/math.ts';
import { range, type Rng } from '../core/rng.ts';
import type { AudioEngine, Voice } from './AudioEngine.ts';
import type { SoundId } from './library.ts';

/**
 * Everything heard without a visible cause: the wind in three bands, the still air of rooms,
 * and the occasional far sound. It also owns silence, which is a sound in this game.
 */
export class Ambience {
  /** Wind strength others follow: 1 normal, 0 dead still. */
  wind = 1;
  private windTarget = 1;
  private windRate = 0.35;
  private low: Voice | null = null;
  private mid: Voice | null = null;
  private high: Voice | null = null;
  private room: Voice | null = null;
  private readonly audio: AudioEngine;
  private readonly rng: Rng;
  private untilFar: number;
  private time = 0;
  /** The menu and the opening keep far sounds to themselves. */
  farSounds = false;
  /** How far the tune from the tunnel has travelled. */
  melody = 0;
  /** And what is clapped for, somewhere under it. */
  applause = 0;
  /** Far underground there is no weather. */
  under = false;

  constructor(audio: AudioEngine, rng: Rng) {
    this.audio = audio;
    this.rng = rng;
    this.untilFar = range(rng, 35, 70);
  }

  start(): void {
    if (this.low) return;
    this.low = this.audio.play('wind', { loop: true, volume: 0, group: 'ambience', lowpass: 210, rate: 0.7 });
    this.mid = this.audio.play('wind', { loop: true, volume: 0, group: 'ambience', lowpass: 900, rate: 0.9 });
    this.high = this.audio.play('wind', { loop: true, volume: 0, group: 'ambience', lowpass: 6500, rate: 1.25 });
    this.room = this.audio.play('room', { loop: true, volume: 0, group: 'ambience', bus: 'direct' });
  }

  /** Let the wind die, or bring it back. `seconds` is roughly how long the change takes. */
  setWind(target: number, seconds: number): void {
    this.windTarget = target;
    this.windRate = 2.5 / Math.max(0.2, seconds);
  }

  update(dt: number, player: Vector3, enclosure: number): void {
    this.time += dt;
    this.wind = damp(this.wind, this.windTarget, this.windRate, dt);
    if (this.windTarget === 0 && this.wind < 0.004) this.wind = 0;
    const t = this.time;
    const gust = clamp01(0.5 + 0.3 * Math.sin(t * 0.23) + 0.22 * Math.sin(t * 0.61 + 1.3) + 0.12 * Math.sin(t * 1.37 + 0.4));
    const w = this.under ? 0 : this.wind;
    this.low?.setVolume(w * (0.34 + 0.3 * gust), 0.3);
    this.mid?.setVolume(w * (0.07 + 0.2 * gust * gust), 0.3);
    this.mid?.setLowpass(520 + 900 * gust, 0.4);
    this.high?.setVolume(w * w * (0.012 + 0.075 * gust ** 3), 0.3);
    this.room?.setVolume(enclosure * 0.22, 0.4);

    if (!this.farSounds || w < 0.5) return;
    this.untilFar -= dt;
    if (this.untilFar <= 0) {
      this.untilFar = range(this.rng, 45, 130);
      this.far(player);
    }
  }

  private far(player: Vector3): void {
    const r = this.rng();
    const id: SoundId = r < 0.5 ? 'far_metal' : r < 0.93 ? 'far_thud' : 'far_call';
    const a = this.rng() * Math.PI * 2, d = range(this.rng, 90, 190);
    if (this.rng() < Math.min(0.45, this.melody * 0.1)) {
      this.audio.play('melody', { group: 'ambience', position: { x: player.x + Math.cos(a) * d, y: player.y + 4, z: player.z + Math.sin(a) * d }, near: 14, volume: 0.35, lowpass: 1900, echo: 0.9, rate: range(this.rng, 0.62, 0.8) });
      return;
    }
    if (this.rng() < Math.min(0.3, this.applause * 0.07)) {
      this.audio.play('applause', { group: 'ambience', position: { x: player.x + Math.cos(a) * d, y: player.y - 2, z: player.z + Math.sin(a) * d }, near: 16, volume: 0.4, lowpass: 900, echo: 0.9 });
      return;
    }
    this.audio.play(id, {
      group: 'ambience', position: { x: player.x + Math.cos(a) * d, y: player.y + 6, z: player.z + Math.sin(a) * d },
      near: 26, volume: id === 'far_thud' ? 0.8 : 0.4, lowpass: id === 'far_call' ? 520 : 1300, echo: 0.8, rate: range(this.rng, 0.85, 1.1),
    });
  }
}
