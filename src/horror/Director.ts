import { CONFIG } from '../config/gameConfig.ts';
import { range } from '../core/rng.ts';
import type { DirectorMemory } from '../save/types.ts';
import { comfort } from '../config/comfort.ts';
import type { HorrorContext, HorrorEvent, Rarity, RunningEvent } from './types.ts';

const RARITY: Record<Rarity, number> = { common: 1, uncommon: 0.55, rare: 0.24, exceptional: 0.07 };

export interface DirectorHooks {
  started(id: string): void;
  ended(id: string, witnessed: boolean): void;
}

/**
 * Decides when something may happen. Its main job is to say no: long calm at the start, guaranteed
 * quiet after every event, one event at a time, and no preference for the player noticing.
 */
export class Director {
  private readonly pool: readonly HorrorEvent[];
  private readonly hooks: DirectorHooks;
  private running: { event: HorrorEvent; state: RunningEvent } | null = null;
  private counts: Record<string, number> = {};
  private lastAt: Record<string, number> = {};
  private quietUntil: number = CONFIG.director.calmOpening;
  private sinceCheck = 0;

  constructor(pool: readonly HorrorEvent[], hooks: DirectorHooks) {
    this.pool = pool;
    this.hooks = hooks;
  }

  reset(): void {
    this.counts = {};
    this.lastAt = {};
    this.quietUntil = CONFIG.director.calmOpening;
    this.running = null;
  }

  save(): DirectorMemory {
    return { counts: { ...this.counts }, lastAt: { ...this.lastAt }, quietUntil: this.quietUntil };
  }

  restore(m: DirectorMemory): void {
    this.counts = { ...m.counts };
    this.lastAt = { ...m.lastAt };
    this.quietUntil = m.quietUntil;
    this.running = null;
  }

  count(id: string): number { return this.counts[id] ?? 0; }
  get current(): string | null { return this.running?.event.id ?? null; }
  get witnessed(): boolean { return this.running?.state.witnessed ?? false; }

  /** Relative chance of each event right now, with limits, cooldowns and history applied. */
  weigh(c: HorrorContext): { event: HorrorEvent; weight: number }[] {
    return this.pool.map((event) => {
      if ((event.zone ?? 'hills') !== (c.zone ?? 'hills') || (event.intense && comfort.calm)) return { event, weight: 0 };
      const last = this.lastAt[event.id];
      if (this.count(event.id) >= event.limit || (last !== undefined && c.time - last < event.cooldown)) return { event, weight: 0 };
      // Prefer what this player has met least, in this run and in earlier ones.
      const familiar = 1 / (1 + this.count(event.id) * 0.7 + Math.min(3, c.memory.witnessed[event.id] ?? 0) * 0.35);
      // The rare grows a little less so with every run, and with everything that has spread.
      const seldom = event.rarity ?? 'common', spread = Object.values(c.traces ?? {}).reduce((n, v) => n + v, 0);
      const chance = RARITY[seldom] * (seldom === 'common' ? 1 : 1 + 0.12 * Math.min(6, c.memory.runs) + 0.03 * spread);
      const rest = event.entity ? Math.min(1, Math.max(0.12, (c.sinceEntity ?? 1e3) / 180)) : 1;
      return { event, weight: Math.max(0, event.weight(c)) * familiar * chance * rest };
    });
  }

  update(dt: number, c: HorrorContext): void {
    if (this.running) {
      const { event, state } = this.running;
      if (!state.update(dt, c)) return;
      this.running = null;
      const [lo, hi] = CONFIG.director.quiet;
      this.quietUntil = c.time + range(c.rng, lo, hi) + (state.witnessed ? CONFIG.director.quietAfterWitness : 0);
      this.lastAt[event.id] = c.time;
      this.hooks.ended(event.id, state.witnessed);
      return;
    }
    if (c.time < this.quietUntil) return;
    this.sinceCheck += dt;
    if (this.sinceCheck < 1) return;
    this.sinceCheck = 0;
    if (c.rng() > CONFIG.director.pressure) return;
    this.choose(c);
  }

  private choose(c: HorrorContext): void {
    let options = this.weigh(c).filter((o) => o.weight > 0);
    const top = Math.max(0, ...options.map((o) => o.event.priority ?? 0));
    if (top > 0 && c.rng() < 0.3) options = options.filter((o) => (o.event.priority ?? 0) === top);
    let roll = c.rng() * options.reduce((s, o) => s + o.weight, 0);
    for (const { event, weight } of options) {
      roll -= weight;
      if (roll <= 0) { this.start(event, c); return; }
    }
  }

  /** Begin a particular event now. Used by `choose`, and by the debug tools. */
  start(event: HorrorEvent, c: HorrorContext): boolean {
    if (this.running) return false;
    const state = event.begin(c);
    if (!state) return false;
    this.running = { event, state };
    this.counts[event.id] = this.count(event.id) + 1;
    this.lastAt[event.id] = c.time;
    this.hooks.started(event.id);
    return true;
  }

  force(id: string, c: HorrorContext): boolean {
    const event = this.pool.find((e) => e.id === id);
    return event ? this.start(event, c) : false;
  }

  stop(c: HorrorContext): void {
    this.running?.state.abort(c);
    this.running = null;
  }
}
