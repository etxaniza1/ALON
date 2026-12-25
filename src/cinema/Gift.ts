import { Color, Quaternion, Vector3, type Scene } from 'three';
import type { Ambience } from '../audio/Ambience.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import { comfort } from '../config/comfort.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { GIFT as G } from '../config/gift.ts';
import { angleDelta, clamp01, damp, lerp, smoothstep } from '../core/math.ts';
import type { Jester } from '../entities/jester/Jester.ts';
import type { Body } from '../player/Body.ts';
import type { CameraRig } from '../player/CameraRig.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import { TWICE_LAYER } from '../rendering/layers.ts';
import { card } from '../rendering/pip.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Toolbox } from '../tools/Toolbox.ts';
import { MIRROR } from '../world/hills/houseSite.ts';
import type { Zone } from '../world/Zone.ts';

export interface GiftServices { scene: Scene; renderer: Renderer; audio: AudioEngine; ambience: Ambience; rig: CameraRig; player: PlayerController; tools: Toolbox; zone(): Zone; done(): void }

const UP = new Vector3(0, 1, 0);

/**
 * The first time he is seen, back to one glass and with the other in the hand. It takes over for less
 * than half a minute, and leaves the player with a mark under one eye and another mirror.
 */
export class Gift {
  /** Seconds into it, or -1. */
  time = -1;
  /** How far the head in the mirrors is turned away from where the player looks. */
  aside = 0;
  private readonly s: GiftServices;
  private readonly jester: Jester;
  private readonly body: Body;
  private readonly card = card();
  private from = { x: 0, z: 0, yaw: 0, pitch: 0 };
  /** Which way round they turn, and how far they have to turn first. */
  private toBack = 0;
  private readonly him = new Vector3();
  private readonly out = new Vector3();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly q = new Quaternion();
  private readonly face = new Quaternion();
  private readonly light = new Color();
  private readonly held = new Vector3();

  constructor(s: GiftServices, jester: Jester, body: Body) {
    this.s = s;
    this.jester = jester;
    this.body = body;
    this.card.group.visible = false;
    s.scene.add(this.card.group);
    s.renderer.warm(this.card.group);
    this.card.group.traverse((o) => o.layers.set(TWICE_LAYER));
  }

  get on(): boolean { return this.time >= 0; }

  begin(): void {
    const { rig, player, audio, ambience, tools } = this.s;
    this.time = 0;
    this.from = { x: player.feet.x, z: player.feet.z, yaw: rig.yaw, pitch: rig.pitch };
    this.toBack = angleDelta(rig.yaw, Math.PI);
    player.velocity.set(0, 0, 0);
    audio.hush(0);
    ambience.setWind(0, 0.6);
    tools.mirror.attend(true);
  }

  /** To the end of it, however far it had got. */
  skip(): void { if (this.on) this.finish(); }

  private finish(): void {
    const { rig, player, tools } = this.s;
    player.teleport(MIRROR.x, player.feet.y, MIRROR.z + G.stand);
    player.yaw = Math.PI;
    rig.face(Math.PI, 0);
    this.stop();
    tools.mirror.lift(true);
    this.s.done();
  }

  /** Everything it had hold of is let go. */
  stop(): void {
    const { audio, ambience, tools } = this.s;
    if (!this.on) return;
    this.time = -1;
    this.aside = 0;
    this.card.group.visible = false;
    this.jester.appear(false);
    this.jester.play('Reposo');
    tools.pose.k = tools.pose.spin = 0;
    tools.mirror.reveal(false);
    tools.mirror.attend(false);
    audio.hush(1);
    ambience.setWind(1, 2);
  }

  private at(t: number, before: number): boolean { return before < t && this.time >= t; }

  update(dt: number): void {
    const before = this.time, t = (this.time += dt), { rig, player, tools, audio, renderer } = this.s, { jester, body, him } = this, { mirror, pose } = tools, zone = this.s.zone();
    if (t >= G.end) { this.finish(); return; }
    const own = (id: 'bell' | 'breath' | 'cloth' | 'splinter' | 'paper', volume: number, rate = 1): void => { audio.play(id, { bus: 'player', group: 'effects', volume, rate, echo: 0.25 }); };

    // Where they stand, and where they look.
    const step = smoothstep(0.2, 1.5, t), x = lerp(this.from.x, MIRROR.x, step), z = lerp(this.from.z, MIRROR.z + G.stand, step);
    player.shift(x - player.feet.x, z - player.feet.z);
    player.interpolate(1);
    // On their feet, for whoever was not.
    player.height = damp(player.height, CONFIG.player.standHeight - 0.005, 4, dt);
    const still = comfort.stillCamera, breath = still ? 0 : Math.sin(t * 1.4) * 0.004;
    // Their back to the glass already, more or less; then right round it, in two halves.
    const round = still ? 0 : smoothstep(...G.turn, t) + smoothstep(...G.back, t);
    rig.yaw = this.from.yaw + this.toBack * smoothstep(G.lower, G.turn[1], t) + round * Math.PI;
    rig.pitch = lerp(this.from.pitch, 0, smoothstep(G.lower, G.turn[1], t)) + breath;
    player.yaw = rig.yaw;

    // The first glimpse, and nobody there on turning round.
    if (this.at(G.lower, before)) { jester.appear(false); mirror.lift(false); own('cloth', 0.3); }
    if (this.at(G.turn[1] + 0.3, before)) own('breath', 0.35);
    if (this.at(G.raise, before)) { mirror.lift(true); mirror.reveal(true); own('cloth', 0.25); }

    // Close enough for it to be all there is.
    const near = smoothstep(G.raise, G.raise + 1.3, t) * (1 - smoothstep(G.leave + 0.2, G.leave + 1, t)), show = smoothstep(G.leave + 0.2, G.leave + 1, t) * (1 - smoothstep(G.end - 0.9, G.end, t));
    const { close, shown } = G, wide = renderer.camera.aspect;
    pose.k = Math.max(near, show);
    const k = pose.k > 0 ? show / (near + show) : 0;
    this.a.set(close.x, close.y, -Math.max(close.z, close.wide / wide));
    this.b.set(shown.at[0], shown.at[1], Math.min(shown.at[2], -0.24 / wide));
    pose.at.copy(this.a).lerp(this.b, k);
    pose.turn.set(lerp(close.turn[0], shown.turn[0], k), lerp(close.turn[1], shown.turn[1], k), lerp(close.turn[2], shown.turn[2], k));

    // Him. In reflections only, as ever.
    him.set(x + G.beside, player.feet.y, z - G.behind - G.room * (smoothstep(G.bow, G.bow + 0.8, t) - smoothstep(G.bow + 1.5, G.bow + 2.6, t)));
    if (this.at(G.there, before)) { jester.play('Reposo'); jester.appear(true); own('bell', 0.5); }
    if (t >= G.there && t < G.leave) { jester.place(him, this.a.set(x + 0.1, him.y, z + 1.2), zone); jester.live(dt); }
    if (this.at(G.bow, before)) jester.play('Reverencia', 0.3);
    if (this.at(G.bow + 0.7, before)) own('bell', 0.3, 0.92);
    if (this.at(G.laugh, before)) jester.play('Reir', 0.25);
    if (this.at(G.leave, before)) { jester.appear(false); own('bell', 0.6, 1.08); }
    this.aside = still ? 0 : G.head * (smoothstep(...G.aside, t) - smoothstep(...G.ahead, t));

    this.deal(t, before, own);
    body.mark.value = smoothstep(G.lands - 0.05, G.gone, t);

    // It goes round and round, and one of the times it is another.
    const [s0, s1] = G.spin;
    pose.spin = still ? 0 : smoothstep(s0, s1, t) * shown.turns * Math.PI;
    if (this.at(s0, before)) own('splinter', 0.55);
    if (this.at((s0 + s1) / 2, before)) tools.change(true);
    // The hush lifts with it.
    if (this.at(s1 - 0.4, before)) { audio.hush(1); this.s.ambience.setWind(1, 4); own('bell', 0.45, 1.15); }
  }

  /** From before his chest, over the shoulder, to under the eye. */
  private deal(t: number, before: number, own: (id: 'paper' | 'bell', volume: number, rate?: number) => void): void {
    const { group, tint, fade } = this.card, { mirror } = this.s.tools, { a, b, out } = this, on = t >= G.card && t < G.gone;
    group.visible = on;
    if (!on) return;
    if (this.at(G.card, before)) own('paper', 0.35, 1.4);
    if (this.at(G.lands - 0.1, before)) own('paper', 0.2, 1.8);
    const eye = mirror.behind.eye.position, go = clamp01((t - G.leaves) / (G.lands - G.leaves)), k = go * go * (3 - 2 * go);
    a.copy(this.him).add(this.held.set(...G.held));
    this.body.under(b);
    out.copy(eye).sub(b).normalize();
    b.addScaledVector(out, 0.012 * (1 - smoothstep(G.lands, G.gone, t)) + 0.003);
    // Round the side of the head he is on, and in front of the face.
    const over = this.him.clone().lerp(b, 0.62).setY(b.y + 0.02).addScaledVector(out, 0.1);
    over.x += G.beside * 0.75;
    const p = a.clone().multiplyScalar((1 - k) ** 2).addScaledVector(over, 2 * k * (1 - k)).addScaledVector(b, k * k);
    p.y += Math.sin(t * 2.1) * 0.006 * (1 - k);
    group.position.lerp(p, before < G.card ? 1 : 1 - Math.exp(-18 * Math.max(0.001, t - before)));
    // Its heart to whoever looks, and then the other side, the other way up.
    this.face.setFromRotationMatrix(this.s.renderer.camera.matrixWorld.clone().lookAt(eye, group.position, UP));
    const flip = smoothstep(0.34, 0.78, go) * Math.PI * 3;
    group.quaternion.copy(this.face).multiply(this.q.setFromAxisAngle(this.a.set(Math.SQRT1_2 * 0.35, 1, 0).normalize(), flip));
    group.scale.setScalar(smoothstep(G.card, G.card + 0.25, t) * lerp(1, 0.32, smoothstep(0.72, 1, go)));
    this.s.zone().lightAt(group.position, this.light);
    tint(this.light);
    fade(1 - smoothstep(G.lands + 0.1, G.gone, t));
  }
}
