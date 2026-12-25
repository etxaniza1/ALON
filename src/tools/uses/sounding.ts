import type { Mesh } from 'three';
import type { Voice } from '../../audio/AudioEngine.ts';
import type { SoundId } from '../../audio/library.ts';
import { clamp01, damp } from '../../core/math.ts';
import { pick, range } from '../../core/rng.ts';
import type { ZoneId } from '../../world/Zone.ts';
import type { Kit, Tool } from '../Tool.ts';

/** What can be picked up in one place always belongs to another. */
const STATIONS: Record<ZoneId, readonly [SoundId, number, number][]> = {
  hills: [['chime', 0.3, 0.9], ['melody', 0.16, 0.8], ['room', 0.3, 1.3]],
  lab: [['room', 0.35, 0.8], ['melody', 0.1, 0.6], ['breath', 0.2, 0.7]],
  forest: [['tv', 0.12, 0.8], ['room', 0.3, 1], ['chime', 0.2, 0.7]],
  corridor: [['wind', 0.3, 1], ['far_call', 0.4, 0.8], ['melody', 0.12, 0.7]],
  school: [['room', 0.3, 0.9], ['applause', 0.12, 0.9], ['chime', 0.25, 0.7]],
};

/** A small radio. Between the stations there is noise, and the noise knows who is near. */
export class Radio implements Tool {
  readonly parts: readonly Mesh[];
  private readonly kit: Kit;
  private on = false;
  private noise: Voice | null = null;
  private station: Voice | null = null;
  private until = 0;
  private playing = 0;
  private near = 0;
  private time = 0;

  constructor(kit: Kit) { this.kit = kit; this.parts = [kit.model('radio')]; }

  get busy(): boolean { return this.on; }

  use(): void {
    this.on = !this.on;
    this.kit.audio.play('switch', { bus: 'player', group: 'effects', volume: 0.4, rate: 1.5 });
    if (!this.on) { this.silence(); return; }
    this.noise = this.kit.audio.play('static', { bus: 'player', group: 'effects', loop: true, volume: 0, lowpass: 3600, echo: 0.05 });
    this.until = 2.5;
    this.playing = 0;
  }

  private silence(): void {
    this.noise?.stop(0.06);
    this.station?.stop(0.06);
    this.noise = this.station = null;
  }

  update(dt: number): void {
    if (!this.on) return;
    this.time += dt;
    const { kit } = this, d = kit.entities.nearest(kit.rig.camera.position), reach = kit.world.current.id === 'hills' ? 190 : 24;
    // Someone who is nowhere in particular can be heard just the same.
    const there = d < Infinity ? clamp01(1 - d / reach) : kit.entities.anyActive ? 0.4 : 0;
    this.near = damp(this.near, there, 1.5, dt);
    const flutter = 0.75 + 0.25 * Math.sin(this.time * (3 + this.near * 19)) * Math.sin(this.time * 7.3);
    this.noise?.setVolume((this.playing > 0 ? 0.045 : 0.11) + 0.3 * this.near * flutter);
    this.noise?.setLowpass(2600 + 6000 * this.near);
    this.until -= dt;
    this.playing -= dt;
    if (this.station && (this.playing <= 0 || this.near > 0.75)) { this.station.stop(0.25); this.station = null; this.playing = 0; this.until = range(kit.rng, 3, 9); }
    if (this.until > 0 || this.station || this.near > 0.6) return;
    const [id, volume, rate] = pick(kit.rng, STATIONS[kit.world.current.id]);
    this.playing = range(kit.rng, 5, 11);
    this.station = kit.audio.play(id, { bus: 'player', group: 'effects', loop: true, volume, rate: rate * range(kit.rng, 0.9, 1.04), lowpass: 1900, echo: 0.05 });
  }

  stow(): void { this.on = false; this.silence(); }
}

const WIND = 1.9, PLAY = 15;

/** A music box. Somebody always stops to listen, and it is never quite forgotten afterwards. */
export class MusicBox implements Tool {
  readonly parts: readonly Mesh[];
  private readonly kit: Kit;
  private readonly crank: Mesh;
  private time = -1;
  private voice: Voice | null = null;
  private asked = 0;
  private clicked = 0;

  constructor(kit: Kit) {
    this.kit = kit;
    this.crank = kit.model('music_crank');
    this.parts = [kit.model('music'), this.crank];
  }

  get busy(): boolean { return this.time >= 0; }
  use(): void { if (this.time < 0) this.time = this.clicked = 0; else this.stow(); }

  update(dt: number): void {
    if (this.time < 0) return;
    this.time += dt;
    const { audio, entities, observer, contamination } = this.kit;
    if (this.time < WIND) {
      this.crank.rotation.x += dt * 7;
      if (this.time > this.clicked) { this.clicked += 0.15; audio.play('tick', { bus: 'player', group: 'effects', volume: 0.12, rate: 2.2, echo: 0.1 }); }
      return;
    }
    if (!this.voice) {
      this.voice = audio.play('melody', { bus: 'player', group: 'effects', loop: true, volume: 0.3, rate: 1.55, echo: 0.35 });
      contamination.touch('melody');
    }
    // It runs down.
    const left = 1 - (this.time - WIND) / PLAY;
    this.crank.rotation.x -= dt * 2.4 * Math.max(0.15, left);
    this.voice.setVolume(0.3 * Math.min(1, left * 3), 0.3);
    if ((this.asked -= dt) < 0) { this.asked = 0.25; entities.provoke('music', observer); }
    if (left <= 0) this.stow();
  }

  stow(): void { this.time = -1; this.voice?.stop(0.4); this.voice = null; }
}
