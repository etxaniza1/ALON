import { Color, Quaternion, Vector3, type Scene } from 'three';
import type { Ambience } from '../audio/Ambience.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import { BODY } from '../config/body.ts';
import { comfort } from '../config/comfort.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { GIFT as G } from '../config/gift.ts';
import { blinking, type Body } from '../player/Body.ts';
import { angleDelta, clamp01, damp, lerp, smoothstep } from '../core/math.ts';
import type { Jester } from '../entities/jester/Jester.ts';
import type { CameraRig } from '../player/CameraRig.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Toolbox } from '../tools/Toolbox.ts';
import type { Speech } from '../voice/Speech.ts';
import { MIRROR } from '../world/hills/houseSite.ts';
import type { Zone } from '../world/Zone.ts';
import { Card, Ink } from './Card.ts';
import { Pour } from './Pour.ts';

export interface GiftServices { scene: Scene; renderer: Renderer; audio: AudioEngine; ambience: Ambience; speech: Speech; rig: CameraRig; player: PlayerController; tools: Toolbox; zone(): Zone; done(): void }

/** Something heavy that is swung round: it starts at once, goes a little past, and settles. */
const swing = (t: number): number => { const { fast, damp: d } = G.swing, w = fast * Math.sqrt(1 - d * d); return t <= 0 ? 0 : 1 - Math.exp(-d * fast * t) * (Math.cos(w * t) + ((d * fast) / w) * Math.sin(w * t)); };
/** The last of these that has already begun. */
const latest = <T extends readonly [number, ...unknown[]]>(of: readonly T[], t: number): T => of.reduce((a, b) => (b[0] <= t ? b : a));

const UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), Y = new Vector3(0, 1, 0);
const BLINK = BODY.blink.takes;
type Sound = 'bell' | 'breath' | 'cloth' | 'splinter' | 'paper' | 'step_water' | 'intake';

/**
 * The first time he is seen, back to one glass and with the other in the hand. It takes over for a
 * minute: he is in the mirror, he is not there, and then he is. They talk, he shows a card, and it
 * leaves the player with a mark under one eye and another mirror.
 */
export class Gift {
  /** Seconds into it, or -1. */
  time = -1;
  /** How far the head in the mirrors is turned away from where the player looks. */
  aside = 0;
  readonly card = new Card();
  readonly ink = new Ink(this.card.light);
  readonly pour = new Pour();
  private readonly s: GiftServices;
  private readonly jester: Jester;
  private readonly body: Body;
  private from = { x: 0, z: 0, yaw: 0, pitch: 0 };
  /** Which way round they turn, and how far they have to turn first. */
  private toBack = 0;
  private readonly him = new Vector3();
  private readonly mouth = new Vector3();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly held = new Vector3();
  private readonly off = new Vector3();
  private readonly q = new Quaternion();
  private readonly face = new Quaternion();
  private readonly tint = new Color();
  /** How much they see from top to bottom when they are not looking closely. */
  private fov = 60;

  constructor(s: GiftServices, jester: Jester, body: Body) {
    this.s = s;
    this.jester = jester;
    this.body = body;
    s.scene.add(this.card.group, this.ink.mesh, this.pour.group);
    s.renderer.warm(this.card.group);
    s.renderer.warm(this.ink.mesh);
    s.renderer.warm(this.pour.group);
  }

  get on(): boolean { return this.time >= 0; }

  begin(): void {
    const { rig, player, audio, ambience, speech, tools } = this.s;
    this.time = 0;
    this.from = { x: player.feet.x, z: player.feet.z, yaw: rig.yaw, pitch: rig.pitch };
    this.toBack = angleDelta(rig.yaw, Math.PI);
    player.velocity.set(0, 0, 0);
    audio.hush(0);
    ambience.setWind(0, 0.6);
    tools.mirror.attend(true);
    speech.again(G.says.map(([id]) => id));
    speech.him.at = this.mouth;
  }

  /** To the end of it, however far it had got. */
  skip(): void { if (this.on) { this.s.speech.hush(); this.finish(); } }

  private finish(): void {
    const { rig, player, tools } = this.s;
    player.teleport(MIRROR.x, player.feet.y, MIRROR.z + G.away);
    player.yaw = 0;
    rig.face(0, 0);
    this.stop();
    tools.mirror.lift(true);
    this.s.done();
  }

  /** Everything it had hold of is let go. */
  stop(): void {
    const { audio, ambience, speech, tools } = this.s, { jester } = this;
    if (!this.on) return;
    this.time = -1;
    this.aside = 0;
    this.card.reset();
    this.ink.mesh.visible = false;
    this.pour.stop();
    jester.wet.value.y = -9;
    this.s.rig.zoom = null;
    jester.appear(false);
    jester.show(false);
    Object.assign(jester.acting, { eyes: 0, lips: [0, 0, 0, 0, 0], speaks: 0, shake: 0, reach: 0, blink: 0, sway: 0 });
    jester.act('still', 'knowing');
    this.body.calm();
    jester.play('Reposo');
    tools.pose.k = tools.pose.spin = 0;
    tools.mirror.reveal(false);
    tools.mirror.attend(false);
    speech.him.at = null;
    audio.hush(1);
    ambience.setWind(1, 2);
  }

  private at(t: number, before: number): boolean { return before < t && this.time >= t; }
  private readonly own = (id: Sound, volume: number, rate = 1): void => { this.s.audio.play(id, { bus: 'player', group: 'effects', volume, rate, echo: 0.25 }); };

  update(dt: number): void {
    const before = this.time, t = (this.time += dt), { rig, player, tools, audio, speech } = this.s, { jester, him, own } = this, { mirror } = tools, still = comfort.stillCamera;
    if (t >= G.end) { this.finish(); return; }
    for (const [id, when] of G.says) if (this.at(when, before)) speech.say(id);

    // Where they stand. The last turn is a start, and takes them a step back; then they come nearer to see.
    const step = smoothstep(0.2, 1.4, t), away = smoothstep(...G.stepped, t), near = smoothstep(...G.lean, t) - 0.75 * smoothstep(G.flight[1] - 0.7, G.flight[1], t);
    const x = lerp(this.from.x, MIRROR.x, step), z = lerp(this.from.z, MIRROR.z + G.stand + away * (G.away - G.stand) - near * (G.away - G.near), step);
    player.shift(x - player.feet.x, z - player.feet.z);
    player.interpolate(1);
    // On their feet, for whoever was not.
    player.height = damp(player.height, CONFIG.player.standHeight - 0.005, 4, dt);

    // Where they look. For whoever cannot bear being turned round, it is a cut.
    const turned = (when: readonly [number, number]): number => (still ? Number(t >= (when[0] + when[1]) / 2) : smoothstep(...when, t));
    const swung = (when: number): number => (still ? Number(t >= when + 0.2) : swing(t - when)), start = swung(G.turn);
    // Looking for whoever was there, to one side and to the other.
    const [s0, s1] = G.search, looking = still || t < s0 || t > s1 ? 0 : Math.sin(((t - s0) / (s1 - s0)) * Math.PI * 2) * Math.sin(((t - s0) / (s1 - s0)) * Math.PI) * 0.34;
    const round = start + turned(G.back) + swung(G.round);
    const breath = still ? 0 : Math.sin(t * 1.4) * 0.004, looks = 1 - smoothstep(G.look, G.look + 0.8, t) + smoothstep(...G.lowered, t) - smoothstep(...G.up, t), real = away * looks;
    rig.yaw = this.from.yaw + this.toBack * start + round * Math.PI + looking;
    rig.pitch = lerp(this.from.pitch, 0, start) + breath;

    him.set(MIRROR.x + G.beside, player.feet.y, MIRROR.z + G.stand - G.behind);
    if (real > 0) {
      const { position: eye } = this.s.renderer.camera, puff = smoothstep(...G.blow, t) - smoothstep(...G.blown, t), showing = smoothstep(G.hand[0], G.hand[1], t) * 0.45 + smoothstep(...G.gaze, t) * 0.5 - smoothstep(...G.blink, t) * 0.95 - 0.42 * puff;
      // His face, and then what he holds up.
      this.a.copy(him).setY(this.height(t)).lerp(this.b.copy(this.heldAt()).setY(this.b.y - 0.02), showing);
      const wide = Math.hypot(this.a.x - eye.x, this.a.z - eye.z), yaw = Math.atan2(eye.x - this.a.x, eye.z - this.a.z);
      rig.yaw += angleDelta(rig.yaw, yaw) * real * away ** 3;
      rig.pitch += Math.atan2(this.a.y - eye.y, wide) * real;
      // It is in their face before they can do anything about it.
      if (!still) rig.pitch += 0.07 * smoothstep(G.flight[1] - 0.55, G.flight[1] - 0.25, t) * (1 - smoothstep(G.flight[1] - 0.2, G.flight[1] + 0.5, t));
    }
    player.yaw = rig.yaw;
    const { camera } = this.s.renderer, gaze = turned(G.gaze) - turned(G.blink), peer = turned(G.peer) - turned(G.ease), face = turned(G.face) - turned(G.unface), talk = (turned(G.talk) - turned(G.hush)) * (still ? 1 : 1 - 0.9 * this.bowed(t));
    if (gaze + peer + face + talk <= 0) { if (rig.zoom !== null) rig.zoom = null; else this.fov = camera.fov; } else rig.zoom = lerp(this.fov, Math.max(1, Math.min(1.4, 0.62 / camera.aspect)) * (peer > 0 ? G.closely : face > 0 ? G.facing : gaze > 0 && talk <= gaze ? lerp(G.narrow, G.puff, smoothstep(...G.blow, t) - smoothstep(...G.blown, t)) : lerp(...G.talking, smoothstep(...G.push, t))), Math.min(1, gaze + peer + face + talk));

    // The first glimpse, and nobody there on turning round.
    if (this.at(G.lower, before)) { jester.appear(false); mirror.lift(false); own('cloth', 0.3); }
    if (this.at(0.15, before)) own('breath', 0.45, 1.25);
    if (this.at(G.turn + 0.1, before) || this.at(G.round + 0.1, before)) own('cloth', 0.45, 1.3);
    if (this.at(G.turn + 1.1, before)) own('breath', 0.35);
    if (this.at(G.raise, before)) { mirror.lift(true); mirror.reveal(true); own('cloth', 0.25); }
    if (this.at(G.drop, before)) { mirror.lift(false); own('cloth', 0.35); }
    if (this.at(G.up[0], before)) own('cloth', 0.35);
    if (this.at(G.look, before)) { mirror.lift(true); mirror.reveal(false); own('cloth', 0.3); own('breath', 0.4, 1.1); }
    this.aside = still ? 0 : G.head * (smoothstep(...G.aside, t) - smoothstep(G.drop, G.round + 0.15, t));

    this.feel(t, dt);
    this.perform(t, before, dt);
    this.deal(t, before);
    this.hold(t);
    this.body.mark.value = clamp01((t - G.mark[0]) / (G.mark[1] - G.mark[0]));
    if (this.at(G.mark[0] - 0.3, before)) own('bell', 0.18, 0.6);

    // It goes round and round, and one of the times it is another.
    const [from, to] = G.spin;
    tools.pose.spin = still ? 0 : smoothstep(from, to, t) * G.shown.turns * Math.PI;
    if (this.at(from, before)) own('splinter', 0.55);
    if (this.at((from + to) / 2, before)) tools.change(true);
    // The hush lifts with it.
    if (this.at(to - 0.4, before)) { audio.hush(1); this.s.ambience.setWind(1, 4); own('bell', 0.45, 1.15); }
  }

  /** The mirror, when it is all there is to see: him in it, the mark, and itself. */
  private hold(t: number): void {
    const { tools: { pose }, renderer } = this.s, { a, b } = this, wide = renderer.camera.aspect;
    const first = smoothstep(G.raise, G.raise + 1.3, t) * (1 - smoothstep(G.drop, G.drop + 0.3, t));
    const last = smoothstep(G.look, G.look + 1, t), change = smoothstep(G.leave, G.leave + 0.6, t), aside = smoothstep(...G.lowered, t) - smoothstep(...G.up, t), { shown } = G, close = last > 0 ? G.cheek : G.close;
    const down = smoothstep(G.drop + 0.1, G.drop + 0.7, t);
    pose.k = last > 0 ? 1 - smoothstep(G.end - 0.9, G.end, t) : Math.max(first, down);
    a.set(close.x, close.y, -Math.max(close.z, close.wide / wide));
    b.set(shown.at[0], shown.at[1], Math.min(shown.at[2], -0.24 / wide));
    pose.at.copy(a).lerp(b, change).lerp(b.set(...G.down), Math.max(down * (1 - last), aside));
    pose.turn.set(lerp(close.turn[0], shown.turn[0], change), lerp(close.turn[1], shown.turn[1], change), lerp(close.turn[2], shown.turn[2], change));
  }

  /** What there is to see of it in the player's own face. Every part of it goes there at its own pace: the eyes first. */
  private feel(t: number, dt: number): void {
    const { body: { brows: { value: v }, eyes, mouth } } = this, [, brow, inner, frown, gape, down, wide, small] = latest(G.feels, t);
    v.set(damp(v.x, brow, 11, dt), damp(v.y, inner, 9, dt), damp(v.z, frown, 8, dt));
    mouth.gape = damp(mouth.gape, gape, 8, dt);
    mouth.down = damp(mouth.down, down, 6, dt);
    eyes.wide = damp(eyes.wide, wide, 16, dt);
    eyes.small = damp(eyes.small, small, 10, dt);
    // They do not blink whenever they like in front of him.
    eyes.shut = G.winks.reduce((shut, when) => Math.max(shut, blinking((t - when) / BLINK)), 0);
    eyes.held = true;
  }

  /** Him: in a reflection of a reflection, not there, and there. */
  private perform(t: number, before: number, dt: number): void {
    const { jester, him, own } = this, { acting } = jester, { player, speech, renderer } = this.s;
    if (this.at(G.there, before)) { jester.play('Reposo'); jester.show(false); jester.appear(true); own('bell', 0.5); }
    // Nobody, once more; but there is something on the glass.
    if (this.at(G.plain, before)) { jester.appear(false); jester.show(true); this.pour.begin(him); }
    this.pour.update(t, this.lit(him));
    if (this.at(G.pour[0], before)) own('breath', 0.3, 0.6);
    for (const [i, when] of [0.35, 0.55, 0.8, 1.05, 1.3].entries()) if (this.at(G.pour[0] + when, before)) own('step_water', 0.3 + 0.05 * i, 0.85 - 0.06 * i);
    if (this.at(G.rise[0], before)) { jester.appear(true); own('intake', 0.45, 0.6); }
    for (const [i, when] of [0.5, 0.85, 1.15, 1.4].entries()) if (this.at(G.rise[0] + when, before)) own('bell', 0.18 + 0.06 * i, 0.8 + 0.08 * i);
    if (this.at(G.flung, before)) { own('bell', 0.6, 1.05); own('cloth', 0.5, 1.2); own('step_water', 0.35, 1.2); }
    if (this.at(G.bow[0], before)) { jester.play('Reverencia', 0.35); own('bell', 0.3, 0.92); }
    if (this.at(G.bow[1], before)) { jester.play('Reposo', 0.5); own('bell', 0.22, 1.02); }
    if (this.at(G.leave, before)) { jester.appear(false); own('bell', 0.6, 1.08); }
    if (t < G.there || t >= G.leave || (t >= G.plain && t < G.rise[0])) return;
    const eye = renderer.camera.position, bowed = this.bowed(t);
    this.a.copy(him).setZ(him.z - G.room * bowed);
    // Up out of the floor, faster at first, and round.
    const up = t < G.plain ? 1 : this.risen(t);
    this.a.y -= G.deep * (1 - up);
    jester.place(this.a, this.b.set(eye.x + 0.05, him.y, player.feet.z + 0.4), this.s.zone(), G.whirl * (1 - up));
    jester.wet.value.set(him.y, t < G.plain ? -9 : lerp(2.4, -0.3, smoothstep(...G.dries, t)));
    this.mouth.copy(him).setY(him.y + 1.72);
    acting.look.copy(eye).lerp(this.heldAt(), 0.75 * (smoothstep(...G.blow, t) - smoothstep(...G.blown, t)));
    acting.eyes = smoothstep(G.flung, G.eyes[1], t) * (1 - bowed);
    const [, pose, look] = latest(G.acts, t);
    jester.act(pose, look);
    acting.sway = 0.02 * Math.sin(t * 0.9);
    // Nobody: his head says it too.
    acting.shake = 0.13 * Math.sin((t - G.shake[0]) * 7.5) * smoothstep(G.shake[0], G.shake[0] + 0.3, t) * (1 - smoothstep(G.shake[1] - 0.5, G.shake[1], t));
    acting.blink = G.blinks.reduce((shut, when) => Math.max(shut, 1 - Math.abs(t - when) / 0.1), t < G.plain ? 0 : 1 - smoothstep(...G.eyes, t));
    acting.lips = speech.his;
    // He does not smile and speak at once.
    const talks = speech.his.some((v) => v > 0);
    acting.speaks = damp(acting.speaks, talks ? 1 : 0, talks ? 14 : 4, dt);
    acting.reach = smoothstep(...G.hand, t) * (1 - smoothstep(...G.letGo, t));
    acting.curl = lerp(0.1, 0.04, smoothstep(G.over[0] - 0.3, G.over[0] + 0.2, t));
    this.a.copy(eye).sub(this.heldAt()).setY(0).normalize();
    acting.palm.copy(this.a);
    // It lies along his fingers, with his thumb over a corner of it.
    acting.points.copy(UP).multiplyScalar(0.96).addScaledVector(this.a, 0.22).normalize();
    acting.hand.copy(this.held).addScaledVector(acting.points, -0.18).addScaledVector(this.a, -0.075);
    jester.live(dt);
  }

  private risen(t: number): number { const [from, to] = G.rise; return 1 - (1 - clamp01((t - from) / (to - from))) ** 2.4; }
  /** Where to look for him: on the glass, down after what falls from it, and up again with him. */
  private height(t: number): number {
    const { him } = this, face = 1.72 - 0.32 * this.bowed(t), down = smoothstep(G.pour[0] + 0.1, G.pool[1] - 0.3, t);
    return him.y + lerp(lerp(1.45, 0.25, down), face, smoothstep(G.rise[0] + 0.05, G.rise[1] - 0.1, t));
  }
  private readonly room = new Color();
  private lit(at: Vector3): Color { this.s.zone().lightAt(this.a.copy(at).setY(at.y + 1.2), this.room); return this.room; }

  private bowed(t: number): number { return smoothstep(G.bow[0], G.bow[0] + 0.6, t) - smoothstep(G.bow[1] - 0.5, G.bow[1] + 0.3, t); }

  /** Under one of their own eyes, which they cannot see. */
  private cheek(): Vector3 { const { camera } = this.s.renderer; return this.b.set(-0.035, -0.075, 0.02).applyQuaternion(camera.quaternion).add(camera.position); }

  /** Where the middle of the card is. */
  private heldAt(): Vector3 { return this.held.copy(this.him).add(this.off.set(-G.held[0], G.held[1], G.held[2])); }

  /** A heart, the other way up, black, on a foot, off the paper, and under the eye. */
  private deal(t: number, before: number): void {
    const { card, ink, own } = this, { group } = card, eye = this.s.renderer.camera.position;
    group.visible = t >= G.card[0] && t < G.ash[1];
    if (!group.visible) { ink.mesh.visible = false; return; }
    const still = comfort.stillCamera, came = smoothstep(...G.card, t), over = smoothstep(...G.over, t), idle = Math.sin(t * 1.7);
    if (this.at(G.card[0], before)) own('paper', 0.4, 1.35);
    if (this.at(G.over[0], before)) own('paper', 0.3, 0.9);
    if (this.at(G.blank[0], before)) own('breath', 0.25, 0.7);
    if (this.at(G.flight[1] - 0.45, before)) own('cloth', 0.45, 1.6);
    if (this.at(G.ash[0], before)) own('paper', 0.3, 0.6);
    group.position.copy(this.heldAt());
    // Loose of his fingers while it turns, and when there is nothing on it.
    group.position.y += 0.012 * Math.sin(Math.PI * over) + 0.004 * idle - 0.1 * smoothstep(...G.ash, t) ** 2;
    group.position.addScaledVector(this.a.copy(eye).sub(group.position).normalize(), 0.03 * Math.sin(Math.PI * over));
    this.face.setFromRotationMatrix(group.matrix.lookAt(eye, group.position, UP));
    group.quaternion.copy(this.face)
      .multiply(this.q.setFromAxisAngle(Y, (still ? 0 : (1 - came) * Math.PI * 3) + 0.06 * Math.sin(t * 1.1) + 0.5 * Math.sin(Math.PI * over)))
      .multiply(this.q.setFromAxisAngle(Z, -0.07 * (1 - over) + over * Math.PI + 0.02 * idle));
    group.scale.setScalar(lerp(0.4, 1, smoothstep(0, 0.35, came)));
    group.updateMatrixWorld(true);
    card.bend.value = 0.35 * (1 - came) + 0.16 + 0.5 * Math.sin(Math.PI * over) + 0.8 * smoothstep(...G.ash, t);
    card.ink.value = clamp01((t - G.ink[0]) / (G.ink[1] - G.ink[0]));
    card.blank.value = clamp01((t - G.blank[0]) / (G.blank[1] - G.blank[0]));
    card.ash.value = clamp01((t - G.ash[0]) / (G.ash[1] - G.ash[0]));
    this.s.zone().lightAt(group.position, this.tint);
    card.light.value.copy(this.tint);
    ink.update(clamp01((t - G.flight[0]) / (G.flight[1] - G.flight[0])), group, this.cheek());
  }
}
