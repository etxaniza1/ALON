import type { AudioEngine, Voice } from '../audio/AudioEngine.ts';
import { LINES, VOICE, type LineId } from '../config/voice.ts';
import type { StringId } from '../config/strings.ts';
import type { Vector3 } from 'three';

/** What the player's character says aloud. Each line once in a run, and never two at a time. */
export class Speech {
  private readonly audio: AudioEngine;
  private readonly caption: (id: StringId | null, him: boolean) => void;
  private readonly said = new Set<LineId>();
  private readonly waiting: { id: LineId; wait: number }[] = [];
  private voice: Voice | null = null;
  /** Until the next one may begin, and until what is written goes. */
  private busy = 0;
  private shown = 0;
  /** What is being said, and for how long it has been. */
  private now: LineId | null = null;
  private since = 0;
  /** Where he who is not the player speaks from. */
  readonly him: { at: Vector3 | null } = { at: null };

  constructor(audio: AudioEngine, caption: (id: StringId | null, him: boolean) => void) {
    this.audio = audio;
    this.caption = caption;
  }

  /** `wait` seconds from now, or once whatever is being said is over. */
  say(id: LineId, wait = 0): void {
    if (this.said.has(id)) return;
    this.said.add(id);
    this.waiting.push({ id, wait });
  }

  /** A scene that begins again says all of it again. */
  again(ids: readonly LineId[]): void { for (const id of ids) this.said.delete(id); }

  /** How far open the mouth is, 0 .. 1, of him or of the player, if that is who is speaking. */
  get mouth(): number { return this.now && 'him' in LINES[this.now] ? this.loud() : 0; }
  get own(): number { return this.now && !('him' in LINES[this.now]) ? this.loud() : 0; }
  private loud(): number {
    if (!this.now) return 0;
    return this.audio.length(this.now) ? this.audio.loudness(this.now, this.since) : this.since < VOICE.silent ? 0.35 + 0.35 * Math.sin(this.since * 17) : 0;
  }

  /** Something that was read, in the language of the captions. */
  translate(id: StringId): void {
    if (this.busy > 0) return;
    this.caption(id, false);
    this.shown = VOICE.translation;
  }

  update(dt: number): void {
    this.busy -= dt;
    this.since += dt;
    if (this.busy <= VOICE.gap) this.audio.yield(1);
    if (this.shown > 0 && (this.shown -= dt) <= 0) this.caption(null, false);
    for (const w of this.waiting) w.wait -= dt;
    if (this.busy > 0 || !this.waiting.length || this.waiting[0]!.wait > 0) return;
    const { id } = this.waiting.shift()!, seconds = this.audio.length(id) || VOICE.silent, him = 'him' in LINES[id];
    this.voice = this.audio.play(id, { bus: 'player', group: 'voice', volume: VOICE.volume * (him ? VOICE.him : 1), echo: him ? 0.55 : 0.3, ...(him && this.him.at ? { position: this.him.at, near: 1.4 } : {}) });
    this.now = id;
    this.since = 0;
    this.audio.yield(VOICE.wind);
    this.caption(LINES[id].caption, him);
    this.busy = seconds + VOICE.gap;
    this.shown = seconds + VOICE.linger;
  }

  /** Cut short, with nothing left to say. */
  hush(): void {
    this.voice?.stop(0.15);
    this.voice = null;
    this.audio.yield(1);
    this.waiting.length = 0;
    this.busy = this.shown = 0;
    this.now = null;
    this.caption(null, false);
  }

  reset(): void { this.hush(); this.said.clear(); }
  save(changes: Record<string, number>): void { for (const id of this.said) changes[`said:${id}`] = 1; }
  restore(changes: Readonly<Record<string, number>>): void { for (const id of Object.keys(LINES) as LineId[]) if (changes[`said:${id}`]) this.said.add(id); }
}
