import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Points, Quaternion, Vector2, Vector3, type ShaderMaterial } from 'three';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { smoothstep } from '../../core/math.ts';
import { lantern } from '../../rendering/forestMaterial.ts';
import { createGlow } from '../../rendering/lampGlow.ts';
import type { Made } from './Made.ts';
import type { Trail } from './Trail.ts';
import { GROUND_Y, HUB, RING, SUITS, TRAIL, blazes, lampAt, nearest, placeX, placeZ, swell } from './layout.ts';

const L = CONFIG.lamps, UP = new Vector3(0, 1, 0);
/** Where the wick is, from where it hangs; and where that is, from the foot of the stake or from the bark. */
const WICK = -0.245, CROOK = [0.36, 1.93] as const, PEG = [0.24, -0.004] as const;

/** One of them. `way`: of which of the four it is, and how many there are before it; or, on the way there, by which light it stands. */
interface Lamp { x: number; z: number; y: number; yaw: number; staked: boolean; suit: number; way: number; how: number; at: Vector3 }
/** What the four have done: which lights are out of where they hid them. */
export interface Found { has(suit: number): boolean }

/**
 * Tins with a candle in them, by every light on the way and on the trunks that were marked. Whoever has been by leaves them burning:
 * where they have come from can be seen. Of those on the way to each of the four, the next one glimmers.
 */
export class Lamps {
  readonly root = new Group();
  private readonly audio: AudioEngine;
  private readonly trail: Trail;
  private readonly found: Found;
  private readonly all: Lamp[] = [];
  private readonly tins: InstancedMesh;
  private readonly stakes: InstancedMesh;
  private readonly pegs: InstancedMesh;
  private readonly glow: Points<BufferGeometry, ShaderMaterial>;
  private readonly size = new Vector2();
  private readonly spot: BufferAttribute;
  private readonly lit: BufferAttribute;
  /** How far along the way to each of the four they have been. */
  private readonly passed = SUITS.map(() => 0);
  /** Which of them are over: that light is out of there, and they are back at the stones. */
  private readonly over = SUITS.map(() => false);
  private fresh = true;
  private t = 0;

  constructor(audio: AudioEngine, made: Made, trail: Trail, found: Found) {
    this.audio = audio; this.trail = trail; this.found = found;
    const one = (x: number, z: number, y: number, yaw: number, staked: boolean, suit: number, way: number): void => { this.all.push({ x, z, y, yaw, staked, suit, way, how: 0, at: new Vector3() }); };
    TRAIL.forEach((_, k) => { const [x, z, yaw] = lampAt(k); one(x, z, 0, yaw, true, -1, k); });
    SUITS.forEach((suit, s) => blazes(suit).forEach(({ tree: t, yaw }, k) => { const r = t.r * L.bark; one(t.x + Math.sin(yaw) * r, t.z + Math.cos(yaw) * r, L.high, yaw - Math.PI / 2, false, s, k); }));
    const many = (name: string, n: number): InstancedMesh => { const m = made.one(name), i = new InstancedMesh(m.geometry, m.material, n); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; i.instanceMatrix.setUsage(DynamicDrawUsage); this.root.add(i); return i; };
    const staked = this.all.filter((l) => l.staked).length;
    this.tins = many('lamp', this.all.length); this.stakes = many('crook', staked); this.pegs = many('peg', this.all.length - staked);
    const g = new BufferGeometry();
    g.setAttribute('position', (this.spot = new BufferAttribute(new Float32Array(this.all.length * 3), 3)));
    g.setAttribute('lit', (this.lit = new BufferAttribute(new Float32Array(this.all.length), 1)));
    this.glow = new Points(g, createGlow());
    // How large a spark is goes by how large the picture is.
    this.glow.onBeforeRender = (gl) => { this.glow.material.uniforms.uHigh!.value = gl.getDrawingBufferSize(this.size).y; };
    this.glow.frustumCulled = false; this.glow.renderOrder = 5;
    this.root.add(this.glow);
  }

  /** How much each ought to burn. */
  private wants(l: Lamp): number {
    if (l.suit < 0) return l.way < this.trail.out ? 1 : 0;
    if (this.trail.out !== HUB || this.over[l.suit]) return 0;
    const n = this.passed[l.suit]!;
    return l.way < n ? 1 : l.way === n && !this.found.has(l.suit) ? L.faint : 0;
  }
  /** For the checks: how many burn as brightly as they can, by the way, or on the way to one of the four. */
  burning(suit = -1): number { return this.all.filter((l) => l.suit === suit && l.how > 0.9).length; }
  /** For the checks: where they hang. */
  get places(): readonly { x: number; z: number; suit: number; how: number }[] { return this.all; }

  save(into: Record<string, number>): void { into['forest:lamps'] = this.passed.reduce((n, v, k) => n + v * 32 ** k, 0); }
  restore(from: Readonly<Record<string, number>>): void {
    const n = Math.max(0, Math.floor(from['forest:lamps'] ?? 0));
    SUITS.forEach((_, k) => { this.passed[k] = Math.floor(n / 32 ** k) % 32; this.over[k] = false; });
    this.fresh = true;
  }
  hush(): void { lantern.value.w = 0; }

  /** Every one where the nearest there is of it is. */
  settle(x: number, z: number): void {
    const m = new Matrix4(), q = new Quaternion(), at = new Vector3(), full = new Vector3(1, 1, 1), none = new Vector3(0, 0, 0);
    let stake = 0, peg = 0;
    this.all.forEach((l, k) => {
      const px = nearest(l.x, x), pz = nearest(l.z, z), y = GROUND_Y + swell(px, pz) + l.y, [out, up] = l.staked ? CROOK : PEG, size = Math.hypot(px - x, pz - z) < L.reach ? full : none;
      m.compose(at.set(px, y, pz), q.setFromAxisAngle(UP, l.yaw), size);
      if (l.staked) this.stakes.setMatrixAt(stake++, m); else this.pegs.setMatrixAt(peg++, m);
      l.at.set(px + Math.cos(l.yaw) * out, y + up, pz - Math.sin(l.yaw) * out);
      // Each hangs its own way round.
      this.tins.setMatrixAt(k, m.compose(l.at, q.setFromAxisAngle(UP, k * 2.4), size));
      l.at.y += WICK;
      this.spot.setXYZ(k, l.at.x, l.at.y, l.at.z);
    });
    for (const i of [this.tins, this.stakes, this.pegs]) i.instanceMatrix.needsUpdate = true;
    this.spot.needsUpdate = true;
  }

  /** `night`: how much of it there is where somebody has put out everything that burns. */
  update(dt: number, player: Vector3, night: number): void {
    this.t += dt;
    const { trail, passed, found } = this;
    if (trail.out === HUB) SUITS.forEach((_, s) => {
      if (this.over[s]) return;
      if (found.has(s)) { this.over[s] = Math.hypot(nearest(placeX('dial'), player.x) - player.x, nearest(placeZ('dial'), player.z) - player.z) < RING + 3; return; }
      for (const l of this.all) if (l.suit === s && l.way >= passed[s]! && Math.hypot(l.at.x - player.x, l.at.z - player.z) < L.near) { passed[s] = l.way + 1; this.audio.play('rub', { bus: 'outdoor', group: 'effects', position: l.at, volume: 0.4, rate: 1.9, near: 3, echo: 0.2 }); }
    });
    let best: Lamp | null = null, least = Infinity;
    this.all.forEach((l, k) => {
      const to = night > 0.4 ? 0 : this.wants(l);
      l.how = this.fresh ? to : l.how + Math.max(-dt / L.comes, Math.min(dt / L.comes, to - l.how));
      this.lit.setX(k, l.how * (0.88 + 0.12 * Math.sin(this.t * 6.1 + k * 1.9) * Math.sin(this.t * 2.7 + k)));
      const d = l.at.distanceTo(player);
      if (l.how > 0.01 && d < least) { least = d; best = l; }
    });
    this.lit.needsUpdate = true;
    this.fresh = false;
    // Only the nearest shines on anything, and less the further off it is: nobody sees it pass from one to another.
    const l = best as Lamp | null;
    if (l) lantern.value.set(l.at.x, l.at.y, l.at.z, L.shines * l.how * smoothstep(L.sheds, L.sheds * 0.55, least)); else lantern.value.w = 0;
  }
}
