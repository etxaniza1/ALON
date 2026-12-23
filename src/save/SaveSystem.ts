import { CONFIG } from '../config/gameConfig.ts';
import { defaultSettings, type Settings } from '../config/settings.ts';
import { Database } from './Database.ts';
import type { Traces } from '../contamination/Contamination.ts';
import type { Checkpoint, EventRecord, PhotoRecord, RunRecord, TrailRecord } from './types.ts';

/** What earlier runs left behind, summarised for the systems that react to it. */
export interface Memory {
  /** Finished or abandoned runs before this one. */
  runs: number;
  /** How often each event was witnessed, over all runs. */
  witnessed: Record<string, number>;
}

/**
 * The game's memory. If the browser refuses storage (private windows), everything still works and
 * nothing is kept: every method degrades to a no-op.
 */
export class SaveSystem {
  private db: Database | null = null;
  private checkpoint: Checkpoint | null = null;
  memory: Memory = { runs: 0, witnessed: {} };
  openingSeen = false;
  /** What has spread between places, over all runs. */
  traces: Partial<Traces> = {};

  async open(): Promise<Settings> {
    const settings = defaultSettings();
    try {
      this.db = await Database.open();
      const kept = await this.db.get<Partial<Settings>>('kv', 'settings');
      // Before there were captions the language was the browser's, not one that anybody had picked.
      if (kept && kept.subtitles === undefined) delete kept.language;
      Object.assign(settings, kept);
      this.checkpoint = (await this.db.get<Checkpoint>('kv', 'checkpoint')) ?? null;
      this.openingSeen = (await this.db.get<boolean>('kv', 'openingSeen')) ?? false;
      this.traces = (await this.db.get<Partial<Traces>>('kv', 'traces')) ?? {};
      await this.recall();
    } catch (e) {
      console.info('Progress will not be kept in this browser:', e);
      this.db = null;
    }
    return settings;
  }

  get persistent(): boolean { return this.db !== null; }
  get resumable(): Checkpoint | null { return this.checkpoint; }

  private async recall(): Promise<void> {
    if (!this.db) return;
    const [runs, events] = await Promise.all([this.db.all<RunRecord>('runs'), this.db.all<EventRecord>('events')]);
    const witnessed: Record<string, number> = {};
    for (const e of events) if (e.witnessed) witnessed[e.type] = (witnessed[e.type] ?? 0) + 1;
    this.memory = { runs: runs.length, witnessed };
  }

  /** Storage must never interrupt play: failures (quota, closed tab) are reported and dropped. */
  private async attempt<T>(work: (db: Database) => Promise<T>): Promise<T | null> {
    if (!this.db) return null;
    try {
      return await work(this.db);
    } catch (e) {
      console.info('Could not save:', e);
      return null;
    }
  }

  saveSettings(s: Settings): void {
    void this.attempt((db) => db.put('kv', { ...s }, 'settings'));
  }

  markOpeningSeen(): void {
    this.openingSeen = true;
    void this.attempt((db) => db.put('kv', true, 'openingSeen'));
  }

  saveTraces(t: Traces): void {
    this.traces = t;
    void this.attempt((db) => db.put('kv', t, 'traces'));
  }

  async beginRun(): Promise<number> {
    await this.recall().catch(() => undefined);
    const record: RunRecord = { startedAt: Date.now(), endedAt: null, seconds: 0 };
    const id = await this.attempt((db) => db.put('runs', record));
    void this.prune();
    return typeof id === 'number' ? id : 0;
  }

  /** Old trails and photographs are let go first; events are tiny and stay. */
  private async prune(): Promise<void> {
    await this.attempt(async (db) => {
      const trails = (await db.all<TrailRecord>('trails')).map((t) => t.runId).sort((a, b) => b - a);
      for (const id of trails.slice(CONFIG.save.keepRuns)) await db.delete('trails', id);
      const photos = (await db.all<PhotoRecord>('photos')).map((p) => p.id!).sort((a, b) => b - a);
      for (const id of photos.slice(CONFIG.save.keepPhotos)) await db.delete('photos', id);
    });
  }

  async saveCheckpoint(c: Checkpoint): Promise<void> {
    this.checkpoint = c;
    await this.attempt((db) => db.put('kv', c, 'checkpoint'));
    if (c.runId) await this.attempt(async (db) => {
      const run = await db.get<RunRecord>('runs', c.runId);
      if (run) await db.put('runs', { ...run, seconds: c.time, endedAt: Date.now() });
    });
  }

  recordEvent(e: EventRecord): void {
    void this.attempt((db) => db.put('events', e));
  }

  saveTrail(t: TrailRecord): void {
    void this.attempt((db) => db.put('trails', t));
  }

  async trail(runId: number): Promise<TrailRecord | null> {
    return (await this.attempt((db) => db.get<TrailRecord>('trails', runId))) ?? null;
  }

  savePhoto(p: PhotoRecord): void {
    void this.attempt((db) => db.put('photos', p));
  }

  async photos(): Promise<PhotoRecord[]> {
    return (await this.attempt((db) => db.all<PhotoRecord>('photos'))) ?? [];
  }

  /** Forget everything except the player's own settings. */
  async erase(): Promise<void> {
    this.checkpoint = null;
    this.openingSeen = false;
    this.memory = { runs: 0, witnessed: {} };
    this.traces = {};
    await this.attempt(async (db) => {
      const settings = await db.get<Settings>('kv', 'settings');
      await db.clear(['kv', 'runs', 'events', 'trails', 'photos']);
      if (settings) await db.put('kv', settings, 'settings');
    });
  }
}
