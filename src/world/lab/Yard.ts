import { Vector3, type Mesh } from 'three';
import type { SoundId } from '../../audio/library.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { clamp01, damp } from '../../core/math.ts';
import type { Interactable, InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { Station, seat } from '../../interactions/Station.ts';
import { BENCHES, FORT, HOLLOW, HORSES, LAB_Y, ROUND, SEESAW, SLIDES, SWINGS, type SlideId } from './layout.ts';
import type { Visitor } from './Search.ts';

const Y = CONFIG.yard, G = LAB_Y + HOLLOW, TAU = Math.PI * 2;
/** Something heard, a height over the floor there, and in how many seconds. */
export type Heard = (id: SoundId, x: number, y: number, z: number, volume: number, rate?: number, near?: number, wait?: number) => void;

interface Seat { wide: number; phase: number }
interface Ride { id: SlideId; station: Station; t: number; over: boolean; top: Vector3 }
/** How far down one is, so much of the way along: as the slide itself is bent. */
const BENT: readonly (readonly [number, number])[] = [[0, 0], [0.3, 0.24], [0.62, 0.66], [0.9, 0.965], [1, 1]];
const bent = (u: number): number => { for (let i = 1; i < BENT.length; i++) { const [a, p] = BENT[i - 1]!, [b, q] = BENT[i]!; if (u <= b) return p + ((q - p) * (u - a)) / (b - a); } return 1; };

/**
 * What there is to play on, where they played. All of it can be used. Some of it is also used while nobody is looking,
 * or by whoever would be next in turn; and whoever that is, is never there when one turns round.
 */
export class Yard {
  readonly stations: readonly Station[];
  private readonly part: (name: string) => Mesh;
  private readonly at: Heard;
  private readonly seats: Seat[] = Array.from({ length: SWINGS.count }, () => ({ wide: 0, phase: 0 }));
  private readonly rides: Ride[];
  /** For how long one has been sitting where one sits. */
  private sat = 0;
  private on: string | null = null;
  /** The board: how far it leans, 1 with whoever is here down; and which way it is going. */
  private lean = -1;
  private leaning = -1;
  private fell = true;
  private spin = 0;
  private turned = 0;
  private unwatched = 0;
  private readonly shaken: number[] = HORSES.map(() => 0);
  private clock = 0;
  /** Somebody else is waiting for the slide: seconds until it is their turn. */
  private next = 0;
  private readonly to = new Vector3();
  private readonly under = new Vector3();

  constructor(part: (name: string) => Mesh, events: EventBus, interactions: InteractionSystem, at: Heard) {
    this.part = part;
    this.at = at;
    // Whoever sits on something that moves goes along with it, and not only their eyes.
    const along = (eye: (out: Vector3) => void) => ({ eye, seat: (): Vector3 => { eye(this.under); this.under.y -= Y.seat; return this.under; } });
    const swing = (i: number): Station => {
      const x = SWINGS.x + SWINGS.step * i;
      return new Station(events, { id: `lab_swing_${i}`, label: 'sit', target: new Vector3(x, G + 0.62, SWINGS.z), size: 0.34, exit: new Vector3(x, G, SWINGS.z + 0.95), yaw: Math.PI, pitch: -0.05, ...along((out) => { const a = this.angle(i) * (comfort.stillCamera ? 0.25 : 1), r = SWINGS.y - Y.swing.eye; out.set(x, G + SWINGS.y - r * Math.cos(a), SWINGS.z - r * Math.sin(a)); }) });
    };
    this.rides = (Object.keys(SLIDES) as SlideId[]).map((id) => {
      const { from, to } = SLIDES[id], top = new Vector3(from[0] + 0.12, LAB_Y + from[1] + 0.35, from[2]), ride: Ride = { id, t: 0, over: false, top, station: null as unknown as Station };
      ride.station = new Station(events, {
        id: `lab_slide_${id}`, label: 'slide', target: top.clone(), size: 0.42, exit: new Vector3(to[0] + 0.9, G, to[2]), yaw: -Math.PI / 2, pitch: -0.22, over: () => ride.over,
        ...along((out) => { const u = this.along(ride); out.set(from[0] + (to[0] + 0.35 - from[0]) * u, LAB_Y + from[1] + (to[1] - from[1]) * bent(Math.min(1, u * 1.08)) + Y.slide.eye, from[2]); }),
      });
      return ride;
    });
    const end = SEESAW.x - 1.42, saw = new Station(events, { id: 'lab_seesaw', label: 'sit', target: new Vector3(end, G + SEESAW.y + 0.1, SEESAW.z), size: 0.4, exit: new Vector3(end, G, SEESAW.z + 0.75), yaw: -Math.PI / 2, ...along((out) => { out.set(end, G + SEESAW.y - 1.42 * Math.sin(this.tilt()) + Y.seesaw.eye, SEESAW.z); }) });
    this.stations = [...this.seats.map((_, i) => swing(i)), ...this.rides.map((r) => r.station), saw, ...BENCHES.map((b, i) => seat(events, `lab_bench_${i}`, new Vector3(b.x + 0.05 * Math.sin(b.yaw), G + 0.48, b.z + 0.05 * Math.cos(b.yaw)), b.yaw + Math.PI, G, 0.45))];
    for (const st of this.stations) interactions.add(st);
    const thing = (o: Omit<Interactable, 'label'>): void => interactions.add({ ...o, label: () => 'push' });
    thing({ position: new Vector3(ROUND.x, G + 0.85, ROUND.z), size: 0.95, use: () => { this.spin = Math.min(Y.round.most, this.spin + Y.round.push); this.unwatched = 0; this.at('rub', ROUND.x, 0.3, ROUND.z, 0.6, 0.6, 2); } });
    HORSES.forEach((h, i) => { if (h.kind !== 'rocker') thing({ position: new Vector3(h.x, G + 0.75, h.z), size: 0.4, use: () => { this.shaken[i] = 1; this.at('servo', h.x, 0.3, h.z, 0.25, 2.2, 1.4); } }); });
    this.reset();
  }

  reset(): void {
    this.seats.forEach((s, i) => { s.wide = i === SWINGS.alone ? Y.swing.wide : 0; s.phase = i * 0.7; });
    for (const r of this.rides) { r.t = 0; r.over = false; r.station.position.copy(r.top); }
    this.sat = this.spin = this.turned = this.next = this.unwatched = 0;
    this.on = null;
    this.lean = this.leaning = -1;
    this.fell = true;
    this.shaken.fill(0);
    this.place();
  }
  /** The swing nobody sits on, as if somebody had just got off it. */
  left(): void { this.seats[SWINGS.alone]!.wide = Y.swing.wide; }

  private angle(i: number): number { const s = this.seats[i]!; return s.wide * Math.sin(s.phase); }
  private tilt(): number { return Y.seesaw.wide * this.lean; }
  private along(r: Ride): number { const { from, to } = SLIDES[r.id], long = Math.hypot(to[0] - from[0], to[1] - from[1]) / Y.slide.speed, u = clamp01(r.t / long); return u * u * (1.55 - 0.55 * u); }
  private seen(who: Visitor, x: number, y: number, z: number): number { this.to.set(x, G + y, z).sub(who.eye); return this.to.dot(who.forward) / (this.to.length() || 1); }

  private place(): void {
    this.seats.forEach((_, i) => { this.part(`swing_${i}`).rotation.x = this.angle(i); });
    this.part('seesaw').rotation.z = this.tilt();
    this.part('roundabout').rotation.y = this.turned;
  }

  attend(dt: number, who: Visitor, here: boolean): void {
    const on = who.station?.startsWith('lab_s') ? who.station : null;
    if (on !== this.on) { this.got(on); this.on = on; this.sat = 0; } else this.sat += dt;
    this.clock += dt;
    this.swing(dt, here);
    this.board(dt);
    this.slide(dt, who, here);
    this.round(dt, who, here);
    this.horses(dt, who, here);
    this.place();
  }
  /** Sat down on something, or left it. */
  private got(on: string | null): void {
    for (const r of this.rides) {
      if (on === r.station.id) { r.t = 0; r.over = false; this.at('cloth', r.top.x, 1.5, r.top.z, 0.7, 0.7); } else if (this.on === r.station.id) { r.station.position.copy(r.top); this.next = Y.slide.next; }
    }
    if (on === 'lab_seesaw') { this.leaning = 1; this.fell = false; } else if (this.on === 'lab_seesaw') { this.leaning = -1; this.fell = false; }
  }

  private swing(dt: number, here: boolean): void {
    const mine = this.on?.startsWith('lab_swing_') ? Number(this.on.slice(10)) : -1, w = Y.swing, beside = mine < 0 ? -1 : mine > 0 ? mine - 1 : mine + 1;
    this.seats.forEach((s, i) => {
      const before = Math.sin(s.phase);
      s.phase += (dt * TAU) / w.takes;
      // Somebody is on it; or beside whoever is, once they have been there for a while; or has just got off.
      if (i === mine) s.wide = damp(s.wide, w.rider, 0.28, dt);
      else if (i === beside && this.sat > w.company) { if (s.wide < 0.03) s.phase = this.seats[mine]!.phase - 0.5; s.wide = damp(s.wide, w.rider * 0.9, 0.35, dt); }
      else if (i === SWINGS.alone && !here) s.wide = damp(s.wide, w.wide, 0.25, dt);
      else s.wide *= Math.exp(-dt / w.stops);
      if (here && before < 0 && Math.sin(s.phase) >= 0 && s.wide > 0.03) this.at('far_metal', SWINGS.x + SWINGS.step * i, 2.4, SWINGS.z, 0.3 * Math.min(1.2, s.wide / w.wide), 2.1 + 0.07 * i, 1.6);
    });
  }
  private board(dt: number): void {
    const s = Y.seesaw;
    // It goes down with whoever sits on it. And then there is somebody heavier, or who would like it to be fair.
    if (this.on === 'lab_seesaw') { const want = this.sat < s.waits ? 1 : Math.sin(((this.sat - s.waits) * TAU) / s.takes + Math.PI / 2) > 0 ? -1 : 1; if (want !== this.leaning) { this.leaning = want; this.fell = false; } }
    const before = this.lean;
    this.lean += Math.sign(this.leaning - this.lean) * Math.min(Math.abs(this.leaning - this.lean), dt * s.quick * (0.35 + 0.65 * Math.min(1, 1.1 - this.lean * this.leaning)));
    if (!this.fell && Math.abs(this.lean - this.leaning) < 1e-3 && before !== this.lean) { this.fell = true; this.at('knock', SEESAW.x - this.lean * 1.4, 0.1, SEESAW.z, 0.8, 0.55, 2.2); this.at('scrape', SEESAW.x, 0.5, SEESAW.z, 0.2, 1.7, 1.4); }
  }
  private slide(dt: number, who: Visitor, here: boolean): void {
    for (const r of this.rides) {
      if (this.on !== r.station.id || r.over) continue;
      r.t += dt;
      // Whoever gets up gets up at the bottom.
      if (this.along(r) >= 1) { r.over = true; const { to } = SLIDES[r.id]; r.station.position.set(to[0] + 0.5, G + 0.5, to[2]); this.at('knock', to[0] + 0.5, 0.1, to[2], 0.6, 0.7); }
    }
    if (this.next <= 0 || !here) return;
    // And then it is somebody else's turn: up the steps, a moment, and down.
    if (this.seen(who, SLIDES.fort.from[0], 1.2, FORT.z) > 0.5 || Math.hypot(who.feet.x - FORT.x, who.feet.z - FORT.z) < 4) return;
    this.next -= dt;
    if (this.next > 0) return;
    this.next = 0;
    for (let i = 0; i < FORT.count; i++) this.at('step_wood', FORT.x - FORT.half - FORT.one * (FORT.count - i), FORT.rise * i, FORT.z, 0.6, 1.25 + 0.05 * (i % 2), 3, 0.01 + i * 0.27);
    const [x, , z] = SLIDES.fort.from; this.at('cloth', x + 0.8, 1, z, 1, 0.6, 3, 3.5); this.at('step_grass', SLIDES.fort.to[0] + 0.7, 0, z, 0.8, 1.2, 3, 4.7); this.at('step_grass', SLIDES.fort.to[0] + 1, 0, z + 0.4, 0.8, 1.25, 3, 4.95);
  }
  private round(dt: number, who: Visitor, here: boolean): void {
    if (this.spin === 0) return;
    const r = Y.round, before = this.turned;
    this.spin *= Math.exp(-dt / r.stops);
    this.turned += this.spin * dt;
    if (Math.floor(before / Math.PI) !== Math.floor(this.turned / Math.PI)) this.at('far_metal', ROUND.x, 0.4, ROUND.z, 0.22, 1.5, 1.8);
    // Once nobody watches it, somebody holds it still.
    this.unwatched = here && this.seen(who, ROUND.x, 0.6, ROUND.z) > 0.45 ? 0 : this.unwatched + dt;
    if (this.unwatched > r.held && this.spin > r.least) { this.spin = 0; this.at('clank', ROUND.x, 0.5, ROUND.z, 0.4, 0.8, 2.4); }
    if (this.spin < 0.02) this.spin = 0;
  }
  private horses(dt: number, who: Visitor, here: boolean): void {
    HORSES.forEach((h, i) => {
      const m = this.part(`horse_${i}`), rocker = h.kind === 'rocker';
      if (rocker) { const unseen = here && this.seen(who, h.x, 0.5, h.z) < 0.55; this.shaken[i] = damp(this.shaken[i]!, unseen ? 1 : 0, unseen ? 1.2 : 5, dt); } else this.shaken[i] = this.shaken[i]! * Math.exp(-dt / Y.horse.stops);
      m.quaternion.setFromAxisAngle(this.to.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)), this.shaken[i]! * (rocker ? Y.horse.rocks : Y.horse.wide) * Math.sin((this.clock * TAU) / (rocker ? 1.1 : Y.horse.takes)));
    });
  }
}
