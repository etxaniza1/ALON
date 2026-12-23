import type { AudioEngine, Voice } from '../audio/AudioEngine.ts';
import { LINES, VOICE, type LineId } from '../config/voice.ts';
import type { StringId } from '../config/strings.ts';

/** What the player's character says aloud. Each line once in a run, and never two at a time. */
export class Speech {
  private readonly audio: AudioEngine;
  private readonly caption: (id: StringId | null) => void;
  private readonly said = new Set<LineId>();
  private readonly waiting: { id: LineId; wait: number }[] = [];
  private voice: Voice | null = null;
  /** Until the next one may begin, and until what is written goes. */
  private busy = 0;
  private shown = 0;

  constructor(audio: AudioEngine, caption: (id: StringId | null) => void) {
    this.audio = audio;
    this.caption = caption;
  }

  /** `wait` seconds from now, or once whatever is being said is over. */
  say(id: LineId, wait = 0): void {
    if (this.said.has(id)) return;
    this.said.add(id);
    this.waiting.push({ id, wait });
  }

  /** Something that was read, in the language of the captions. */
  translate(id: StringId): void {
    if (this.busy > 0) return;
    this.caption(id);
    this.shown = VOICE.translation;
  }

  update(dt: number): void {
    this.busy -= dt;
    if (this.busy <= VOICE.gap) this.audio.yield(1);
    if (this.shown > 0 && (this.shown -= dt) <= 0) this.caption(null);
    for (const w of this.waiting) w.wait -= dt;
    if (this.busy > 0 || !this.waiting.length || this.waiting[0]!.wait > 0) return;
    const { id } = this.waiting.shift()!, seconds = this.audio.length(id) || VOICE.silent;
    this.voice = this.audio.play(id, { bus: 'player', group: 'voice', volume: VOICE.volume, echo: 0.3 });
    this.audio.yield(VOICE.wind);
    this.caption(LINES[id].caption);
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
    this.caption(null);
  }

  reset(): void { this.hush(); this.said.clear(); }
  save(changes: Record<string, number>): void { for (const id of this.said) changes[`said:${id}`] = 1; }
  restore(changes: Readonly<Record<string, number>>): void { for (const id of Object.keys(LINES) as LineId[]) if (changes[`said:${id}`]) this.said.add(id); }
}
