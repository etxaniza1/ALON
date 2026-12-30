import { Group, Mesh, PlaneGeometry, Sprite, SpriteMaterial, Vector3, type MeshLambertMaterial } from 'three';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { damp, smoothstep } from '../../core/math.ts';
import { createSunSkin, ember } from '../../rendering/forestMaterial.ts';
import { createDawn, dawn } from '../../rendering/lampGlow.ts';
import { smear } from '../../rendering/smear.ts';
import { GROUND_Y, HUB, MOUTH, SUITS, TRAIL, nearest, swell } from './layout.ts';

const T = CONFIG.trail;

/**
 * What somebody has left stuck in the ground, all the way from where one comes out to where they are. One
 * of them burns, and it is all the colour there is. It goes out when anybody gets to it, and another does further in.
 */
export class Trail {
  readonly root = new Group();
  /** How many have gone out. */
  out = 0;
  /** Where the one that burns is, or the last that did. */
  readonly at = new Vector3();
  /** How high the stone in the middle is: the one that burns there stands on top of it. */
  top = 0;
  /** Something of it that is on its way back: meanwhile that is the light there is. */
  carried: Vector3 | null = null;
  /** All that was taken from it is back where it belongs. */
  whole: () => boolean = () => true;
  /** Seconds since it left the stone in the middle; none, while it has not. */
  left = 0;
  /** Something has come between it and them. Seconds of that still to go. */
  private crossed = 0;
  private readonly rays: Mesh[] = [];
  /** How warm the sky is over it. */
  private readonly sky = new Mesh(new PlaneGeometry(2, 1).translate(0, 0.5, 0), createDawn());
  private readonly halo: Sprite;
  private readonly hot = { value: 0 };
  private readonly audio: AudioEngine;
  private readonly lit: MeshLambertMaterial;
  private readonly cold: MeshLambertMaterial;
  private voice: Voice | null = null;
  private heat = 1;
  private wait = 0;
  private t = 0;

  constructor(audio: AudioEngine, like: Mesh) {
    this.audio = audio;
    const skin = like.material as MeshLambertMaterial;
    this.lit = createSunSkin(skin, this.hot, false);
    this.cold = createSunSkin(skin, { value: 0 }, false);
    this.cold.color.setScalar(0.2);
    // Its point is where it is farthest from its middle: that is the end that went in.
    const p = like.geometry.attributes.position!, tip = new Vector3(), v = new Vector3(), down = new Vector3(0, -1, 0);
    for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).lengthSq() > tip.lengthSq()) tip.copy(v);
    tip.normalize();
    TRAIL.forEach((_, k) => {
      const g = new Group(), m = new Mesh(like.geometry, this.cold);
      m.quaternion.setFromUnitVectors(tip, down);
      m.scale.setScalar(T.size);
      m.castShadow = true;
      g.rotation.set(0.22 * Math.sin(k * 2.1), k * 2.4, 0.26 * Math.cos(k * 1.7));
      g.add(m);
      this.rays.push(m);
      this.root.add(g);
    });
    this.halo = new Sprite(new SpriteMaterial({ map: smear(), depthWrite: false, fog: false, toneMapped: false }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -1;
    this.root.add(this.halo, this.sky);
  }

  /** One has just gone out, and where the next will be somebody is walking. Nobody is to be seen there. */
  private get dark(): boolean { return this.wait > 0 && (T.dark as readonly number[]).includes(this.out); }
  /** It is burning, and for them to see. */
  get burns(): boolean { return this.heat >= 1 && this.wait <= 0 && this.out < TRAIL.length && !this.carried; }
  cross(seconds: number): void { this.crossed = seconds; }
  save(into: Record<string, number>): void { into['forest:way'] = this.out; }
  restore(from: Readonly<Record<string, number>>): void { 
    // Before there was as much of it, it went straight on from the stone.
    const old = from['forest:trail'] ?? 0, out = from['forest:way'] ?? (old >= 12 ? TRAIL.length : Math.min(HUB, old));
    this.out = Math.min(TRAIL.length, Math.max(0, Math.floor(out)));
    this.heat = 1; this.wait = this.crossed = 0; this.left = this.out > HUB ? 1e3 : 0; this.carried = null;
  }
  hush(): void { this.voice?.stop(0.4); this.voice = null; ember.value.w = dawn.value.w = 0; }

  update(dt: number, player: Vector3): void {
    this.t += dt;
    this.crossed = Math.max(0, this.crossed - dt);
    if (this.out > HUB) this.left += dt;
    this.rays.forEach((m, k) => {
      const [x, z] = TRAIL[k]!, g = m.parent!, gx = nearest(MOUTH.x + x, player.x), gz = nearest(MOUTH.z + z, player.z);
      g.position.set(gx, GROUND_Y + swell(gx, gz) + 0.42 * T.size * 0.72 + (k === HUB ? this.top - 0.12 : 0), gz);
      m.material = k === this.out ? this.lit : this.cold;
    });
    const now = this.rays[this.out], { halo, at } = this;
    if (now) at.copy(now.parent!.position);
    if (this.wait > 0) {
      const was = this.wait, due = this.dark;
      this.wait -= dt;
      if (due && now) for (const [n, left] of T.steps.entries()) if (was > left && this.wait <= left) this.audio.play('step_grass', { bus: 'outdoor', group: 'effects', position: at, volume: 1, rate: 0.62 + 0.03 * n, near: 13, echo: 0.5 });
      // It is heard from where it will be, before it is seen.
      if (this.wait <= 0 && now) this.audio.play('far_thud', { bus: 'outdoor', group: 'effects', position: at, volume: 0.9, rate: 1.3, near: 14, echo: 0.6 });
    } else if (now) this.heat = Math.min(1, this.heat + dt / T.comes);
    const how = now ? smoothstep(0, 1, this.heat) * (0.9 + 0.1 * Math.sin(this.t * 7.3) * Math.sin(this.t * 3.1)) : 0, far = at.distanceTo(player);
    this.hot.value = damp(this.hot.value, 1.5 * how, 12, dt);
    halo.visible = how > 0.01;
    halo.position.copy(at);
    halo.position.y += 0.25;
    // No smaller than can be made out between the trunks.
    halo.scale.setScalar(Math.max(T.halo, far * 0.2) * (0.6 + 0.4 * how));
    halo.material.opacity = how;
    const { carried } = this, lit = how * (this.crossed > 0 ? 0.12 : 1);
    if (this.crossed > 0) halo.material.opacity *= 0.1;
    // All of the wood has it to go by, for as long as there is a light to get to.
    const { near, far: off, bright } = CONFIG.dawn, dx = at.x - player.x, dz = at.z - player.z, l = Math.max(0.01, Math.hypot(dx, dz));
    this.sky.visible = how > 0.01;
    dawn.value.set(dx / l, dz / l, smoothstep(off, near, l), bright * how * smoothstep(near * 0.25, near, l));
    if (carried) ember.value.set(carried.x, carried.y + 0.3, carried.z, 2.6); else ember.value.set(at.x, at.y + 0.3, at.z, (this.out === HUB ? 2.4 : 1.5) * lit);
    if (how > 0.3 && far < 40) this.voice ??= this.audio.play('hum', { bus: 'outdoor', group: 'effects', position: at, volume: 0, rate: 0.55, loop: true, near: 3, echo: 0.2 });
    else if (this.voice) { this.voice.stop(0.4); this.voice = null; }
    this.voice?.setPosition(at.x, at.y, at.z);
    this.voice?.setVolume(0.5 * how, 0.2);
    if (!now || this.heat < 0.6 || Math.hypot(at.x - player.x, at.z - player.z) > (this.out === HUB ? T.hub : T.reach) || (this.out === HUB && !this.whole())) return;
    // Out it goes.
    this.audio.play('breath', { bus: 'outdoor', group: 'effects', position: at, volume: 1, rate: 1.5, near: 4, echo: 0.4 });
    this.audio.play('splinter', { bus: 'outdoor', group: 'effects', position: at, volume: 0.5, rate: 1.4, near: 4, echo: 0.4 });
    // From the middle it takes the other four with it.
    const four = this.out === HUB ? SUITS.length * 0.55 : 0;
    this.out++;
    this.heat = 0;
    this.wait = T.rest + four + ((T.dark as readonly number[]).includes(this.out) ? T.lingers : 0);
  }
}
