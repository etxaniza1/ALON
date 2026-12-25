import { Vector3 } from 'three';
import { comfort } from '../config/comfort.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { clamp } from '../core/math.ts';
import type { SkyDome } from '../rendering/SkyDome.ts';
import { HOUSE, WINDOWS } from '../world/hills/houseSite.ts';
import { SITE } from '../world/hills/site.ts';
import type { HorrorContext } from './types.ts';

const S = CONFIG.windowSun, RAD = Math.PI / 180, FAR = 200;
/** The two sides of the house the light comes from. */
const SUNNY = WINDOWS.filter((w) => w.side === 'front' || w.side === 'east');
/** The middle of the disc, and four places on its rim. */
const PARTS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/**
 * Seen from inside the house, the sun has a face. It has it until it is looked at.
 * It waits in whatever window is nearest, moving only while nobody can see it, and from outside it is where it should be.
 */
export class WindowSun {
  private readonly sky: SkyDome;
  private hung = false;
  private looked = 0;
  private glimpsed = 0;
  private unseen: number = S.again;
  private readonly at = new Vector3();
  private readonly p = new Vector3();
  private readonly pane = new Vector3();

  constructor(sky: SkyDome) { this.sky = sky; }

  /** As if nobody had ever looked. */
  reset(): void {
    this.hung = false;
    this.looked = this.glimpsed = 0;
    this.unseen = S.again;
    this.sky.hang(null);
    this.sky.face = false;
  }

  update(dt: number, c: HorrorContext): void {
    const inside = c.zone === 'hills' && c.indoors && c.observer.eye.y > SITE.base + HOUSE.floor;
    if (!inside && !this.hung) return;
    if (this.hung && this.visible(c, this.sky.sunAt, inside)) {
      this.unseen = 0;
      if (!this.sky.face) return;
      // Outside there is nothing the matter with it.
      if (!inside) { this.sky.face = false; return; }
      this.glimpsed += dt;
      if (this.sky.sunAt.dot(c.observer.forward) > Math.cos(S.gaze * RAD) && this.through(c, this.sky.sunAt)) this.looked += dt;
      if (this.looked >= S.looked || this.glimpsed >= S.glimpsed) this.sky.face = false;
      return;
    }
    if (!inside) { this.hung = false; this.sky.hang(null); this.sky.face = false; return; }
    this.unseen += dt;
    this.aim(c.observer.eye);
    // It may not be caught arriving.
    if (this.visible(c, this.at, true) && this.hung) return;
    this.hung = true;
    this.sky.hang(this.at);
    if (this.unseen >= S.again && !comfort.calm) { this.looked = this.glimpsed = 0; this.sky.face = true; }
  }

  /** From this eye, into one of the upper panes of the nearest window. */
  private aim(eye: Vector3): void {
    let best = Infinity;
    for (const w of SUNNY) {
      if (w.y0 > HOUSE.upper !== eye.y - SITE.base > HOUSE.upper) continue;
      const front = w.side === 'front', u = w.at + w.half * S.aside * (front ? 1 : -1), x = (front ? u : HOUSE.x) - eye.x, z = (front ? HOUSE.front : u) - eye.z, d = Math.hypot(x, z);
      if (d >= best) continue;
      best = d;
      // All of it under the lintel, if the window is near enough for that.
      const up = clamp(Math.atan2(SITE.base + w.y1 - S.frame - eye.y, d) / RAD - S.rays, S.low, S.high) * RAD;
      this.at.set((x / d) * Math.cos(up), Math.sin(up), (z / d) * Math.cos(up));
    }
  }

  /** Is any of the disc on the screen? */
  private visible(c: HorrorContext, sun: Vector3, inside: boolean): boolean {
    const r = Math.tan(S.disc * RAD), k = Math.hypot(sun.x, sun.z) || 1, d = this.p;
    return PARTS.some(([a, b]) => {
      d.set(sun.x + (sun.z / k) * a * r, sun.y + b * r, sun.z - (sun.x / k) * a * r).normalize();
      return this.on(c, d) && (!inside || this.through(c, d));
    });
  }

  private on(c: HorrorContext, d: Vector3): boolean { return c.observer.facing(this.pane.copy(c.observer.eye).addScaledVector(d, FAR)); }

  /** Does this direction leave the house through glass, or through the open door? */
  private through(c: HorrorContext, d: Vector3): boolean {
    const { eye } = c.observer, { house } = c.hills;
    for (const w of WINDOWS) {
      const along = w.side === 'front' || w.side === 'back', wall = w.side === 'front' ? HOUSE.front : w.side === 'back' ? HOUSE.back : w.side === 'east' ? HOUSE.x : -HOUSE.x;
      const t = (wall - (along ? eye.z : eye.x)) / (along ? d.z : d.x);
      if (!(t > 0)) continue;
      const y = eye.y + d.y * t - SITE.base, u = along ? eye.x + d.x * t : eye.z + d.z * t;
      if (Math.abs(u - w.at) < w.half && y > w.y0 && y < w.y1 && c.hills.clear(eye, this.pane.copy(eye).addScaledVector(d, Math.max(0.05, t - 0.35)))) return true;
    }
    const t = (HOUSE.doorZ - eye.z) / d.z;
    return house.frontDoor.amount > 0 && t > 0 && Math.abs(eye.x + d.x * t) < HOUSE.doorHalf && eye.y + d.y * t - SITE.base < HOUSE.floor + HOUSE.doorHeight
      && c.hills.clear(eye, this.pane.copy(eye).addScaledVector(d, Math.max(0.05, t - 0.35)));
  }
}
