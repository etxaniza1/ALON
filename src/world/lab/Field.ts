import { Vector3, type Mesh } from 'three';
import type { SoundId } from '../../audio/library.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { FIELD_LINES } from '../../config/strings.ts';
import { damp } from '../../core/math.ts';
import { Door } from '../hills/Door.ts';
import type { Loose, Thrower } from '../Thrown.ts';
import { ARENA, CANNONS, FIELD_FLOODS, LAB_Y, OWN_TARGET, SCORE, START, TARGETS, WAYS, areaAt } from './layout.ts';
import type { SearchServices, Visitor } from './Search.ts';

const F = CONFIG.field, FLOOR = LAB_Y + ARENA;
export interface FieldServices extends SearchServices { toss(what: Loose, from: Vector3, to: Vector3, speed: number, by: Thrower): void }
interface Cannon extends Thrower { on: boolean; left: number; wait: number; hits: number }

/**
 * Where four of them learned to fight: what throws balls out of three holes in a wall, things to get behind, and a board with how
 * well each of them did. It may be played at, by whoever likes, and nothing depends on it. Nor does it hurt.
 */
export class Field {
  readonly doors: readonly [Door, Door];
  /** The tubes, and what comes on for a round. */
  readonly light = { tubes: 1, floods: 0 };
  /** All three rounds have been gone through. */
  done = false;

  private readonly s: FieldServices;
  private readonly part: (name: string) => Mesh;
  private readonly cannons: readonly Cannon[];
  private readonly aim = new Vector3();
  private round = -1;
  private rest = 0;
  /** Since the last of them, or below 0. */
  private since = -1;

  constructor(part: (name: string) => Mesh, s: FieldServices) {
    this.s = s;
    this.part = part;
    const { interactions, events, physics, audio } = s, w = WAYS.field;
    const leaf = (n: 'a' | 'b'): Door => { const a = n === 'a', d = new Door(part(`leaf_field_${n}`), physics, audio, events, { id: 'lab:field', along: { x: a ? 1 : -1, z: 0 }, swing: a ? 1.5 : -1.5, width: w.half - 0.004, height: w.h, bus: 'indoor', leaf: 0.03, size: 0.45 }); interactions.add(d); return d; };
    this.doors = [leaf('a'), leaf('b')];
    events.on('door:moved', ({ id, open, byPlayer }) => { if (id === 'lab:field') for (const d of this.doors) d.move(open, byPlayer, false); });
    this.cannons = CANNONS.map((c, i): Cannon => ({
      position: new Vector3(c.x, FLOOR + c.y, c.z + 0.62), on: false, left: 0, wait: 0, hits: 0,
      struck: () => { const k = this.cannons[i]!; this.at('bell', c.x, c.y, c.z, 0.7, 0.9 + 0.12 * k.hits, 4); if (k.on && ++k.hits >= F.hits) this.off(i); return 'caught'; },
    }));
    interactions.add({ position: new Vector3(START.x, FLOOR + 1.05, START.z), size: 0.24, label: () => (this.round >= 0 || (this.since >= 0 && this.since < F.after) ? null : 'turnOn'), use: () => this.begin() });
    interactions.add({ position: new Vector3(-35.78, FLOOR + 0.78, -1.2), size: 0.18, label: () => 'read', use: () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 }); events.emit('letter:read', { lines: [...FIELD_LINES], id: 'note' }); } });
    this.reset();
  }

  ajar(id: string): boolean { return id !== 'field' || this.doors.some((d) => d.amount > 0); }
  get moving(): boolean { return this.doors.some((d) => (d.amount > 0 && d.amount < 1) || d.isOpen !== d.amount > 0); }
  /** What a round is made of can be seen going on. */
  get running(): boolean { return this.round >= 0; }

  save(into: Record<string, number>): void { Object.assign(into, { 'lab:field': +this.done, 'lab:door:field': this.doors[0].state }); }
  restore(from: Readonly<Record<string, number>>): void { this.reset(); this.done = from['lab:field'] === 1; this.settle(); for (const d of this.doors) d.set(from['lab:door:field'] ?? 0); }
  reset(): void { this.done = false; for (const d of this.doors) d.set(0); this.settle(); }
  private settle(): void {
    this.round = this.since = -1;
    this.rest = 0;
    this.light.tubes = 1;
    this.light.floods = 0;
    this.cannons.forEach((k, i) => { k.on = false; this.part(`cannon_${i}`).visible = false; });
    this.last(null);
  }
  /** How it is left: as it was, or as it is once they are done with it. */
  private last(eye: Vector3 | null): void {
    this.part('score_own').visible = this.part('target_own').visible = this.done;
    if (!this.done) { TARGETS.forEach((t, i) => { this.part(`target_${i}`).rotation.y = t.yaw; }); return; }
    const x = eye?.x ?? START.x, z = eye?.z ?? START.z;
    TARGETS.forEach((t, i) => { this.part(`target_${i}`).rotation.y = Math.atan2(x - t.x, z - t.z); });
    this.part('target_own').rotation.y = Math.atan2(x - OWN_TARGET.x, z - OWN_TARGET.z);
  }

  private at(id: SoundId, x: number, y: number, z: number, volume: number, rate = 1, near = 3, delay = 0): void { this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x, y: FLOOR + y, z }, volume, rate, near, echo: 0.6, delay }); }

  private begin(): void {
    this.at('switch', START.x, 1, START.z, 1, 0.7);
    FIELD_FLOODS.forEach((f, i) => this.at('switch', f.x, 4, f.z, 0.9, 0.45, 9, 0.5 + 0.18 * i));
    this.round = 0;
    this.since = -1;
    this.rest = F.first;
  }
  private off(i: number): void { const k = this.cannons[i]!, c = CANNONS[i]!; if (!k.on) return; k.on = false; this.part(`cannon_${i}`).visible = false; this.at('clank', c.x, c.y, c.z, 0.7, 0.7, 5, 0.3); }
  private stop(): void { this.cannons.forEach((_, i) => this.off(i)); this.round = -1; }

  attend(dt: number, v: Visitor): void {
    const inside = areaAt(v.feet.x, v.feet.z) === 'field' && v.feet.y > FLOOR - 1;
    if (this.round >= 0) {
      if (!inside) { this.stop(); this.at('switch', START.x, 1, START.z, 0.8, 0.6, 8); }
      else if (this.rest > 0) {
        if ((this.rest -= dt) <= 0) { const on = F.rounds[this.round]!; on.forEach((i, n) => { const k = this.cannons[i]!, c = CANNONS[i]!; Object.assign(k, { on: true, left: F.balls, hits: 0, wait: 0.9 + n * F.apart }); this.part(`cannon_${i}`).visible = true; this.at('servo', c.x, c.y, c.z, 0.8, 0.9, 6); }); }
      } else {
        this.cannons.forEach((k, i) => {
          if (!k.on || (k.wait -= dt) > 0) return;
          // The last of them has to have had time to come back.
          if (k.left <= 0) { this.off(i); return; }
          const c = CANNONS[i]!;
          k.left--;
          k.wait = k.left ? F.every : F.waits;
          this.at('shot', c.x, c.y, c.z + 0.6, 0.6, 1.25, 6);
          this.s.toss('soft_ball', k.position, this.aim.copy(v.eye).setY(v.eye.y - F.under), F.speed, k);
        });
        if (!this.cannons.some((k) => k.on)) { if (++this.round < F.rounds.length) this.rest = F.between; else { this.round = -1; this.since = 0; this.at('switch', START.x, 1, START.z, 1, 0.5, 12); } }
      }
    }
    if (this.since >= 0 && this.since < 60) {
      const before = this.since;
      this.since += dt;
      // While it is dark: they have been looking this way for some time, and there is one more.
      if (before < F.dark && this.since >= F.dark) { this.done = true; this.last(v.eye); TARGETS.forEach((t, i) => { if (i % 2 === 0) this.at('scrape', t.x, 0.2, t.z, 0.5, 1.2 + 0.05 * i, 3); }); this.s.events.emit('horror:started', { id: 'lab_field' }); }
      if (before < F.after && this.since >= F.after) { this.at('switch', SCORE.x, SCORE.y, SCORE.z, 1, 0.6, 9); this.at('switch', START.x, 4, -8, 1, 0.45, 9); }
    }
    const dark = this.since >= 0 && this.since < F.after, soft = comfort.noFlashes ? 1.6 : 8;
    this.light.tubes = damp(this.light.tubes, dark ? 0.02 : this.round >= 0 ? 0.1 : 1, soft, dt);
    this.light.floods = damp(this.light.floods, this.round >= 0 ? 1 : 0, soft, dt);
  }
  update(dt: number, player: Vector3): void { for (const d of this.doors) d.update(dt, player); }
}
