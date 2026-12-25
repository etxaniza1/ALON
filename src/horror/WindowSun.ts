import { Vector3 } from 'three';
import { comfort } from '../config/comfort.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { clamp, clamp01 } from '../core/math.ts';
import { range } from '../core/rng.ts';
import type { SkyDome } from '../rendering/SkyDome.ts';
import { HOUSE, WINDOWS } from '../world/hills/houseSite.ts';
import { SITE } from '../world/hills/site.ts';
import type { HorrorContext } from './types.ts';

type Opening = (typeof WINDOWS)[number];
const S = CONFIG.windowSun, RAD = Math.PI / 180, FAR = 200;
/** Places on the disc, evenly spread, in radii from its middle. */
const PARTS = [[0, 0], ...[0, 1, 2, 3, 4, 5].flatMap((i) => [0.5, 0.92].map((r) => [Math.cos((i * Math.PI) / 3 + r) * r, Math.sin((i * Math.PI) / 3 + r) * r]))] as [number, number][];

/**
 * There is nothing in the window. Then, from behind its frame and out of the corner of the eye, a face leans in.
 * The moment it has really been seen, it is the sun.
 * It needs no place of its own: any window will do, wherever the player is.
 */
export class WindowSun {
  phase: 'away' | 'peeking' | 'sun' = 'away';
  /** How much of it the player has taken in: at `CONFIG.windowSun.seen` it stops. */
  seen = 0;
  /** Seconds since it last left, and how many it stays away. */
  rest = 0;
  private wait = 0;
  /** For how long each window has been seen, empty. */
  private readonly known = new Map<Opening, number>();
  private stared = 0;
  private out = 0;
  private gone = 0;
  private window: Opening | null = null;
  private side = 1;
  private readonly sky: SkyDome;
  private readonly at = new Vector3();
  private readonly p = new Vector3();
  private readonly q = new Vector3();
  private readonly middle = new Vector3();

  constructor(sky: SkyDome) { this.sky = sky; }

  /** As if nobody had ever looked. */
  reset(): void { this.leave(0); }

  private leave(wait: number): void {
    this.phase = 'away';
    this.rest = this.stared = this.seen = this.out = this.gone = 0;
    this.known.clear();
    this.wait = wait;
    this.window = null;
    this.sky.hang(null);
    this.sky.face = false;
  }

  update(dt: number, c: HorrorContext): void {
    const inside = c.zone === 'hills' && c.indoors && c.observer.eye.y > SITE.base + HOUSE.floor;
    if (this.phase === 'peeking') this.peek(dt, c, inside);
    else if (this.phase === 'sun') {
      // It stays where it was caught, and nobody sees it go.
      this.gone = this.share(c, inside) > 0 ? 0 : this.gone + dt;
      if (this.gone > 0.8) this.leave(range(c.rng, S.again[0], S.again[1]));
    } else {
      this.rest += dt;
      if (inside && !comfort.calm && this.rest >= this.wait) this.lurk(dt, c);
    }
  }

  /** The player gets to know an empty window first. Then it waits for the side of it nobody is looking at. */
  private lurk(dt: number, c: HorrorContext): void {
    const w = this.choose(c);
    if (w !== this.window) { this.window = w; this.stared = 0; }
    if (!w) return;
    const watching = this.on(c, this.towards(c, w, 0, this.p));
    const known = (this.known.get(w) ?? 0) + (watching ? dt : 0);
    this.known.set(w, known);
    this.stared = watching ? this.stared + dt : 0;
    if (known < S.settle) return;
    const left = this.angle(c, this.towards(c, w, -1, this.p)), right = this.angle(c, this.towards(c, w, 1, this.p));
    if (Math.max(left, right) < S.blind && this.stared < S.stare) return;
    this.side = right > left ? 1 : -1;
    this.phase = 'peeking';
    this.place(c);
    this.sky.face = true;
  }

  private peek(dt: number, c: HorrorContext, inside: boolean): void {
    const w = this.window!;
    // Out of the house, or out of that room.
    if (!inside) { this.sky.face = false; this.phase = 'sun'; return; }
    this.gone = this.through(c, this.towards(c, w, 0, this.p)) ? 0 : this.gone + dt;
    if (this.gone > S.left) { this.leave(S.again[0] / 4); return; }
    // It comes out only while that side of the window is somewhere on the screen.
    if (this.on(c, this.towards(c, w, this.side, this.p))) this.out = Math.min(1, this.out + dt / S.slide);
    this.place(c);
    const share = this.share(c, true);
    if (share > 0) this.seen += dt * share * Math.max(S.dull, Math.exp(-((this.angle(c, this.middle) / S.sharp) ** 2)));
    if (this.seen >= S.seen) { this.sky.face = false; this.phase = 'sun'; this.gone = 0; }
  }

  /** Behind the edge of the window as this eye sees it, or leaning past it. It keeps to the edge when the eye moves. */
  private place(c: HorrorContext): void {
    const { eye } = c.observer, w = this.window!, edge = this.towards(c, w, this.side, this.p), mid = this.towards(c, w, 0, this.q);
    const az = Math.atan2(edge.x, edge.z), turn = Math.atan2(Math.sin(Math.atan2(mid.x, mid.z) - az), Math.cos(Math.atan2(mid.x, mid.z) - az));
    const k = this.out * this.out * (3 - 2 * this.out), to = az + Math.sign(turn) * Math.min(k * (S.rays + S.lean) - S.rays, Math.abs(turn) / RAD) * RAD;
    const up = clamp(this.lintel(eye, w) - S.rays, S.low, S.high) * RAD;
    this.at.set(Math.sin(to) * Math.cos(up), Math.sin(up), Math.cos(to) * Math.cos(up));
    // Its head to one side, as one does.
    this.sky.hang(this.at, Math.sign(turn) * S.tilt * RAD);
  }

  /** How high the top of the window is, in degrees above the eye. */
  private lintel(eye: Vector3, w: Opening): number {
    const front = w.side === 'front' || w.side === 'back';
    return Math.atan2(SITE.base + w.y1 - S.frame - eye.y, Math.hypot((front ? w.at : wall(w)) - eye.x, (front ? wall(w) : w.at) - eye.z)) / RAD;
  }

  /**
   * The window nearest to where the player is looking or, if there is none on the screen, the last one.
   * Nothing may be in the way, and there must be enough sky in it.
   */
  private choose(c: HorrorContext): Opening | null {
    const { eye } = c.observer;
    let best: Opening | null = null, near = Infinity;
    for (const w of WINDOWS) {
      if (!level(eye, w)) continue;
      const along = w.side === 'front' || w.side === 'back', t = (along ? eye.z : eye.x) - wall(w);
      // From this side of the glass.
      if (t * (w.side === 'front' || w.side === 'east' ? -1 : 1) <= 0 || this.lintel(eye, w) < S.low + S.disc / 2) continue;
      const a = this.towards(c, w, -1, this.p), b = this.towards(c, w, 1, this.q);
      if (a.angleTo(b) < 2.2 * S.disc * RAD || !this.through(c, this.towards(c, w, 0, this.p))) continue;
      const off = this.on(c, this.p) ? this.angle(c, this.p) : w === this.window ? 180 : Infinity;
      if (off < near) { near = off; best = w; }
    }
    return best;
  }

  /** From the eye to a window: its middle, or just inside one of its sides (`s` -1 or 1), in the upper half. */
  private towards(c: HorrorContext, w: Opening, s: number, out: Vector3): Vector3 {
    const u = w.at + s * (w.half - S.frame), along = w.side === 'front' || w.side === 'back';
    return out.set(along ? u : wall(w), SITE.base + w.y0 + (w.y1 - w.y0) * 0.75, along ? wall(w) : u).sub(c.observer.eye).normalize();
  }

  /** How much of the disc is on the screen with nothing before it, 0 to 1. Leaves the middle of that part in `middle`. */
  private share(c: HorrorContext, inside: boolean): number {
    const sun = this.sky.sunAt, r = Math.tan(S.disc * RAD), k = Math.hypot(sun.x, sun.z) || 1, d = this.p;
    let n = 0;
    this.middle.set(0, 0, 0);
    for (const [a, b] of PARTS) {
      d.set(sun.x + (sun.z / k) * a * r, sun.y + b * r, sun.z - (sun.x / k) * a * r).normalize();
      if (!this.on(c, d) || (inside && !this.through(c, d))) continue;
      this.middle.add(d);
      n++;
    }
    this.middle.normalize();
    return clamp01(n / PARTS.length);
  }

  /** Degrees from the middle of the view. */
  private angle(c: HorrorContext, d: Vector3): number { return c.observer.forward.angleTo(d) / RAD; }
  private on(c: HorrorContext, d: Vector3): boolean { return c.observer.facing(this.ray.copy(c.observer.eye).addScaledVector(d, FAR)); }
  private readonly ray = new Vector3();

  /** Does this direction leave the house through glass, or through the open door? */
  private through(c: HorrorContext, d: Vector3): boolean {
    const { eye } = c.observer, { house } = c.hills;
    for (const w of WINDOWS) {
      if (!level(eye, w)) continue;
      const along = w.side === 'front' || w.side === 'back', t = (wall(w) - (along ? eye.z : eye.x)) / (along ? d.z : d.x);
      if (!(t > 0)) continue;
      const y = eye.y + d.y * t - SITE.base, u = along ? eye.x + d.x * t : eye.z + d.z * t;
      if (Math.abs(u - w.at) < w.half - S.frame / 2 && y > w.y0 && y < w.y1 - S.frame && c.hills.clear(eye, this.ray.copy(eye).addScaledVector(d, Math.max(0.05, t - 0.35)))) return true;
    }
    const t = (HOUSE.doorZ - eye.z) / d.z;
    return house.frontDoor.amount > 0 && t > 0 && Math.abs(eye.x + d.x * t) < HOUSE.doorHalf && eye.y + d.y * t - SITE.base < HOUSE.floor + HOUSE.doorHeight
      && c.hills.clear(eye, this.ray.copy(eye).addScaledVector(d, Math.max(0.05, t - 0.35)));
  }
}

/** On the same floor of the house. */
const level = (eye: Vector3, w: Opening): boolean => Math.abs(eye.y - SITE.base - (w.y0 + w.y1) / 2) < 1.5;

/** Where the wall of a window is, along the axis it faces. */
const wall = (w: Opening): number => (w.side === 'front' ? HOUSE.front : w.side === 'back' ? HOUSE.back : w.side === 'east' ? HOUSE.x : -HOUSE.x);
