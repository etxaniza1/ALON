import { AnimationMixer, Color, Group, MeshBasicMaterial, Quaternion, SkinnedMesh, Vector3, type AnimationAction, type AnimationClip, type Bone, type MeshStandardMaterial } from 'three';
import { BODY } from '../config/body.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { angleDelta, clamp, clamp01, damp, lerp, smoothstep } from '../core/math.ts';
import { createBodyMaterial, type BodyLighting } from '../rendering/bodyMaterial.ts';
import { BODY_LAYER, HEAD_LAYER } from '../rendering/layers.ts';
import type { PlayerController } from './PlayerController.ts';

const P = CONFIG.player;
/** What would be in the way of the player's own eyes. */
const HEAD = new Set(['Zen_cabeza', 'Zen_ojos', 'Zen_pelo']);
const WHOLE = ['Reposo', 'Andar', 'Trotar', 'Correr', 'Agachado', 'Agachado_andar', 'Saltar_aire', 'Saltar_caer', 'Sentado', 'Despertar'] as const;
/** These only move the arms, over whatever the rest is doing. */
const ARMS = { Interactuar: /_R$/, Leer: /_[LR]$/ } as const;
const ARM = /^(Clavicula|Brazo|Antebrazo|Mano|Indice|Corazon|Anular|Menique|Pulgar)/;
type Whole = (typeof WHOLE)[number];
type Arms = keyof typeof ARMS;
/** Against a whole body's weight of one, an arm that is asked to do something else does it. */
const FIRM = 25;
const UP = new Vector3(0, 1, 0), SIDE = new Vector3(1, 0, 0);

export interface BodyState {
  player: PlayerController;
  /** Smoothed ground under the feet. */
  floor: number;
  yaw: number;
  pitch: number;
  /** The seat they are in, if any. */
  seat: Vector3 | null;
  /** Seconds into waking up, or null. */
  waking: number | null;
  reading: boolean;
  shown: boolean;
}

/** The player's own body: what they see on looking down, what throws their shadow, what mirrors show. */
export class Body {
  readonly group = new Group();
  readonly light: BodyLighting = { around: { value: new Color(1, 1, 1) }, indoors: { value: 0 } };
  /** Which way the feet point. */
  yaw = 0;
  private readonly mixer: AnimationMixer;
  private readonly whole = {} as Record<Whole, AnimationAction>;
  private readonly arms = {} as Record<Arms, AnimationAction>;
  private readonly bones: Record<string, Bone> = {};
  /** The turned bones as the movement left them: the mixer does not write again what has not changed. */
  private readonly before = new Map<Bone, Quaternion>();
  private readonly turn = new Quaternion();
  private readonly weights = {} as Record<Whole, number>;
  private time = 0;
  private moving = 0;
  private turning = false;
  private shuffle = 0;
  private backwards = false;
  private crouch = 0;
  private air = 0;
  private sit = 0;
  private landed = 10;
  private reached = 10;
  private read = 0;
  private readonly last = new Vector3();
  private fresh = true;

  constructor(model: Group) {
    const own: SkinnedMesh[] = [];
    model.traverse((o) => {
      if (o instanceof SkinnedMesh) own.push(o);
      else if ((o as Bone).isBone) this.bones[o.name] = o as Bone;
    });
    const made = new Map<unknown, ReturnType<typeof createBodyMaterial>>();
    for (const m of own) {
      const from = m.material as MeshStandardMaterial, material = made.get(from) ?? createBodyMaterial(from, this.light);
      made.set(from, material);
      m.material = material;
      m.receiveShadow = true;
      m.frustumCulled = false;
      if (!HEAD.has(m.name)) { m.castShadow = true; m.layers.set(BODY_LAYER); continue; }
      m.layers.set(HEAD_LAYER);
      // Not seen, but its shadow is.
      const shade = new SkinnedMesh(m.geometry, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      shade.bind(m.skeleton, m.bindMatrix);
      shade.castShadow = true;
      shade.frustumCulled = false;
      m.parent!.add(shade);
    }
    this.group.add(model);
    this.group.visible = false;
    this.mixer = new AnimationMixer(model);
    const clip = (name: string): AnimationClip => {
      const c = model.animations.find((a) => a.name === name);
      if (!c) throw new Error(`The body does not know "${name}"`);
      return c;
    };
    const ready = (c: AnimationClip): AnimationAction => { const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); return a; };
    for (const n of WHOLE) this.whole[n] = ready(clip(n));
    for (const n of Object.keys(ARMS) as Arms[]) {
      const c = clip(n).clone();
      c.tracks = c.tracks.filter((t) => { const bone = t.name.split('.')[0]!; return ARM.test(bone) && ARMS[n].test(bone); });
      this.arms[n] = ready(c);
    }
    for (const n of [...Object.keys(BODY.back), 'Cabeza']) this.before.set(this.bones[n]!, this.bones[n]!.quaternion.clone());
  }

  /** A hand goes out towards something. */
  reach(): void { this.reached = 0; }
  land(speed: number): void { if (speed > 2.5) this.landed = 0; }

  update(dt: number, s: BodyState): void {
    this.group.visible = s.shown;
    if (!s.shown) { this.fresh = true; return; }
    // Carried off somewhere else, and not on foot.
    if (this.last.distanceToSquared(s.player.position) > 4) this.fresh = true;
    this.last.copy(s.player.position);
    this.time += dt;
    this.steer(dt, s);
    const eyes = this.blend(dt, s);
    for (const [b, q] of this.before) b.quaternion.copy(q);
    this.mixer.update(0);
    for (const [b, q] of this.before) q.copy(b.quaternion);
    this.lookAhead(s);

    const g = this.group, sin = Math.sin(s.yaw), cos = Math.cos(s.yaw), back = eyes + BODY.behind + BODY.stoop * smoothstep(0.85, 1.5, -s.pitch) * (1 - this.sit);
    if (s.waking !== null) g.position.set(s.player.position.x + sin * (BODY.behind + BODY.eyes.Reposo), s.floor, s.player.position.z + cos * (BODY.behind + BODY.eyes.Reposo));
    else {
      const at = s.seat ?? s.player.position, y = s.seat ? s.seat.y - BODY.seat : s.floor;
      g.position.set(at.x + sin * back, lerp(s.floor, y, this.sit), at.z + cos * back);
    }
    // The model looks towards +Z.
    g.rotation.y = this.yaw + Math.PI;
    this.fresh = false;
  }

  /** Where the feet point: ahead when walking on, partly to the side when going sideways. */
  private steer(dt: number, s: BodyState): void {
    const { player } = s, v = player.velocity, speed = s.seat || s.waking !== null ? 0 : player.speed;
    this.moving = damp(this.moving, smoothstep(0.2, 0.7, speed), 10, dt);
    let target = this.yaw;
    if (speed > 0.3) {
      const way = angleDelta(s.yaw, Math.atan2(-v.x, -v.z));
      this.backwards = Math.abs(way) > (this.backwards ? 1.6 : 1.85);
      const legs = this.backwards ? angleDelta(Math.PI, way) : way;
      target = s.yaw + clamp(legs, -BODY.sideways, BODY.sideways);
      this.turning = false;
    } else {
      const off = Math.abs(angleDelta(this.yaw, s.yaw));
      if (off > BODY.twist) this.turning = true;
      else if (off < 0.08) this.turning = false;
      if (this.turning) target = s.yaw;
    }
    if (this.fresh || s.seat || s.waking !== null) this.yaw = s.yaw;
    else {
      const step = angleDelta(this.yaw, target);
      this.yaw += step * (1 - Math.exp(-dt * (speed > 0.3 ? 9 : 5)));
      // Nobody can turn further than their back allows.
      const off = angleDelta(s.yaw, this.yaw);
      if (Math.abs(off) > 1.35) this.yaw = s.yaw + Math.sign(off) * 1.35;
    }
    this.shuffle = damp(this.shuffle, this.turning ? 1 : 0, 8, dt);
  }

  /** How much of each movement there is now. Returns how far ahead of the feet the eyes are in it. */
  private blend(dt: number, s: BodyState): number {
    const { player } = s, w = this.weights, speed = player.speed, k = this.fresh ? 1e3 : 1;
    for (const n of WHOLE) w[n] = 0;
    /** What is put on top leaves that much less of the rest. */
    const over = (n: Whole, by: number): void => { for (const o of WHOLE) w[o] *= 1 - by; w[n] += by; };
    this.crouch = clamp01((P.standHeight - player.height) / (P.standHeight - P.crouchHeight));
    this.air = damp(this.air, player.grounded || s.seat || s.waking !== null ? 0 : 1, player.grounded ? 14 : 9, dt * k);
    this.sit = damp(this.sit, s.seat ? 1 : 0, 7, dt * k);
    this.landed += dt;

    w.Reposo = 1;
    const toWalk = clamp01((speed - P.stroll) / (P.walk - P.stroll)), toRun = clamp01((speed - P.walk) / (P.run - P.walk));
    over('Andar', Math.max(this.moving, this.shuffle * 0.55));
    over('Trotar', this.moving * toWalk);
    over('Correr', this.moving * toRun);
    if (this.crouch > 0.01) { over('Agachado', this.crouch); over('Agachado_andar', this.crouch * this.moving); }
    over('Saltar_caer', smoothstep(0, 0.05, this.landed) * (1 - smoothstep(0.25, 0.6, this.landed)) * (1 - 0.75 * this.moving));
    over('Saltar_aire', this.air);
    over('Sentado', this.sit);
    if (s.waking !== null) over('Despertar', 1);

    const phase = this.moving > 0.05 || !this.turning ? (this.backwards ? -player.phase : player.phase) : this.time * 1.1;
    for (const n of WHOLE) {
      const a = this.whole[n], d = a.getClip().duration;
      a.setEffectiveWeight(w[n]);
      if (w[n] <= 0) continue;
      const gait = n === 'Andar' || n === 'Trotar' || n === 'Correr' || n === 'Agachado_andar';
      a.time = gait ? (phase - Math.floor(phase)) * d
        : n === 'Saltar_caer' ? Math.min(0.08 + this.landed, d - 1e-3)
          : n === 'Despertar' ? Math.min(waking(s.waking ?? 0), d - 1e-3)
            : this.time % d;
    }
    this.gesture(dt * k, s);
    let eyes = 0;
    for (const n of Object.keys(BODY.eyes) as (keyof typeof BODY.eyes)[]) eyes += w[n] * BODY.eyes[n];
    return eyes;
  }

  private gesture(dt: number, s: BodyState): void {
    this.reached += dt;
    this.read = damp(this.read, s.reading ? 1 : 0, 8, dt);
    const { Interactuar, Leer } = this.arms, t = this.reached * 1.25, d = Interactuar.getClip().duration;
    const reach = smoothstep(0, 0.12, t) * (1 - smoothstep(d - 0.4, d, t));
    const set = (a: AnimationAction, weight: number, time: number): void => { a.setEffectiveWeight(weight < 0.002 ? 0 : weight * weight * FIRM); a.time = Math.min(time, a.getClip().duration - 1e-3); };
    set(Leer, this.read, this.time % Leer.getClip().duration);
    set(Interactuar, reach, t);
  }

  /** The back turns from the feet to where the eyes look, and the head goes up and down with them. */
  private lookAhead(s: BodyState): void {
    if (s.waking !== null) return;
    const off = angleDelta(this.yaw, s.yaw);
    for (const [n, share] of Object.entries(BODY.back)) this.bones[n]!.quaternion.premultiply(this.turn.setFromAxisAngle(UP, off * share));
    this.bones.Cuello!.quaternion.multiply(this.turn.setFromAxisAngle(SIDE, -s.pitch * 0.25));
    this.bones.Cabeza!.quaternion.multiply(this.turn.setFromAxisAngle(SIDE, -s.pitch * 0.4));
  }
}

/** Where the movement of getting up is when the opening is at `t`. */
const waking = (t: number): number => {
  const K = BODY.waking;
  for (let i = 1; i < K.length; i++) if (t < K[i]![0]) return lerp(K[i - 1]![1], K[i]![1], (t - K[i - 1]![0]) / (K[i]![0] - K[i - 1]![0]));
  return K[K.length - 1]![1];
};
