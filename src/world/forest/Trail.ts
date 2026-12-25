import { CanvasTexture, Group, Mesh, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type MeshLambertMaterial } from 'three';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { damp, smoothstep } from '../../core/math.ts';
import { createSunSkin, ember } from '../../rendering/forestMaterial.ts';
import { GROUND_Y, MOUTH, TRAIL, nearest, swell } from './layout.ts';

const T = CONFIG.trail;

/** A warm smear of light, the same from everywhere. */
const smear = (): CanvasTexture => {
  const c = document.createElement('canvas'), n = (c.width = c.height = 128), g = c.getContext('2d')!, r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [at, how] of [[0, 'rgba(255,214,120,0.95)'], [0.09, 'rgba(255,184,74,0.7)'], [0.28, 'rgba(255,150,40,0.24)'], [0.6, 'rgba(255,130,30,0.06)'], [1, 'rgba(255,120,20,0)']] as const) r.addColorStop(at, how);
  g.fillStyle = r;
  g.fillRect(0, 0, n, n);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
};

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
  private readonly rays: Mesh[] = [];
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
    this.root.add(this.halo);
  }

  /** How much of the way is behind them: 0 to 1. */
  get gone(): number { return this.out / TRAIL.length; }
  save(into: Record<string, number>): void { into['forest:trail'] = this.out; }
  restore(from: Readonly<Record<string, number>>): void { this.out = Math.min(TRAIL.length, Math.max(0, Math.floor(from['forest:trail'] ?? 0))); this.heat = 1; this.wait = 0; }
  hush(): void { this.voice?.stop(0.4); this.voice = null; ember.value.w = 0; }

  update(dt: number, player: Vector3): void {
    this.t += dt;
    this.rays.forEach((m, k) => {
      const [x, z] = TRAIL[k]!, g = m.parent!, gx = nearest(MOUTH.x + x, player.x), gz = nearest(MOUTH.z + z, player.z);
      g.position.set(gx, GROUND_Y + swell(gx, gz) + 0.42 * T.size * 0.72, gz);
      m.material = k === this.out ? this.lit : this.cold;
    });
    const now = this.rays[this.out], { halo, at } = this;
    if (now) at.copy(now.parent!.position);
    if (this.wait > 0) {
      this.wait -= dt;
      // It is heard from where it will be, before it is seen.
      if (this.wait <= 0 && now) this.audio.play('far_thud', { bus: 'outdoor', group: 'effects', position: at, volume: 0.9, rate: 1.3, near: 14, echo: 0.6 });
    } else if (now) this.heat = Math.min(1, this.heat + dt / T.comes);
    const how = now ? smoothstep(0, 1, this.heat) * (0.9 + 0.1 * Math.sin(this.t * 7.3) * Math.sin(this.t * 3.1)) : 0, far = at.distanceTo(player);
    this.hot.value = damp(this.hot.value, 1.5 * how, 12, dt);
    halo.visible = how > 0.01;
    halo.position.copy(at);
    halo.position.y += 0.25;
    // No smaller than can be made out between the trunks.
    halo.scale.setScalar(Math.max(T.halo, far * 0.15) * (0.6 + 0.4 * how));
    halo.material.opacity = how;
    ember.value.set(at.x, at.y + 0.3, at.z, 1.5 * how);
    if (how > 0.3 && far < 40) this.voice ??= this.audio.play('hum', { bus: 'outdoor', group: 'effects', position: at, volume: 0, rate: 0.55, loop: true, near: 3, echo: 0.2 });
    else if (this.voice) { this.voice.stop(0.4); this.voice = null; }
    this.voice?.setPosition(at.x, at.y, at.z);
    this.voice?.setVolume(0.5 * how, 0.2);
    if (!now || this.heat < 0.6 || Math.hypot(at.x - player.x, at.z - player.z) > T.reach) return;
    // Out it goes.
    this.audio.play('breath', { bus: 'outdoor', group: 'effects', position: at, volume: 1, rate: 1.5, near: 4, echo: 0.4 });
    this.audio.play('splinter', { bus: 'outdoor', group: 'effects', position: at, volume: 0.5, rate: 1.4, near: 4, echo: 0.4 });
    this.out++;
    this.heat = 0;
    this.wait = T.rest;
  }
}
