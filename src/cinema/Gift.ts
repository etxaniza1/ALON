import { Color, Matrix4, Quaternion, Vector3, type PerspectiveCamera, type Scene } from 'three';
import type { Ambience } from '../audio/Ambience.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import { BODY } from '../config/body.ts';
import { comfort } from '../config/comfort.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { GIFT as G, WAKING as W } from '../config/gift.ts';
import { blinking, type Body } from '../player/Body.ts';
import { angleDelta, clamp01, damp, lerp, smoothstep } from '../core/math.ts';
import type { Jester } from '../entities/jester/Jester.ts';
import { getUp, lidsAt } from '../player/Opening.ts';
import type { CameraRig } from '../player/CameraRig.ts';
import type { PlayerController } from '../player/PlayerController.ts';
import type { Renderer } from '../rendering/Renderer.ts';
import type { Power } from '../power/Power.ts';
import type { Toolbox } from '../tools/Toolbox.ts';
import type { Speech } from '../voice/Speech.ts';
import { HOUSE, MIRROR } from '../world/hills/houseSite.ts';
import { SITE } from '../world/hills/site.ts';
import type { Zone } from '../world/Zone.ts';
import { Card, Ink } from './Card.ts';

export interface GiftServices { scene: Scene; renderer: Renderer; audio: AudioEngine; ambience: Ambience; speech: Speech; rig: CameraRig; player: PlayerController; tools: Toolbox; power: Power; zone(): Zone; lids(open: number): void; done(): void }

/** Something heavy that is swung round: it starts at once, goes a little past, and settles. */
const swing = (t: number): number => { const { fast, damp: d } = G.swing, w = fast * Math.sqrt(1 - d * d); return t <= 0 ? 0 : 1 - Math.exp(-d * fast * t) * (Math.cos(w * t) + ((d * fast) / w) * Math.sin(w * t)); };
/** The last of these that has already begun. */
const latest = <T extends readonly [number, ...unknown[]]>(of: readonly T[], t: number): T => of.reduce((a, b) => (b[0] <= t ? b : a));

const UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), Y = new Vector3(0, 1, 0);
const BLINK = BODY.blink.takes;
const VOID = new Color(...G.light), FLOOR = SITE.base + HOUSE.upper;
type Sound = 'bell' | 'breath' | 'cloth' | 'splinter' | 'paper' | 'intake' | 'knock' | 'land';

/**
 * The first time he is seen, back to one glass and with the other in the hand. It takes over for two
 * minutes: he is in the mirror, he is nowhere, and he leaps out of the glass at them. Then there is
 * nothing but the two of them. They talk, he shows a card, and it leaves the player with a mark on
 * one hand and what goes with it. They wake up on the floor of the bathroom, and it has got dark.
 */
export class Gift {
  /** Seconds into it, or -1. */
  time = -1;
  /** How far the head in the mirrors is turned away from where the player looks. */
  aside = 0;
  readonly card = new Card();
  readonly ink = new Ink(this.card.light);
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
  private readonly seen = new Matrix4();
  private readonly q = new Quaternion();
  private readonly face = new Quaternion();
  /** How much they see from top to bottom when they are not looking closely. */
  private fov = 60;

  constructor(s: GiftServices, jester: Jester, body: Body) {
    this.s = s;
    this.jester = jester;
    this.body = body;
    s.scene.add(this.card.group);
    s.renderer.near.add(this.ink.mesh);
    s.renderer.warm(this.card.group);
    s.renderer.warm(this.ink.mesh);
  }

  get on(): boolean { return this.time >= 0; }
  /** They have been taken, and when they are back there is no day. */
  get night(): boolean { return this.time >= G.leap[1]; }
  /** Nothing in their hands, nor any mirror to look in. */
  get lying(): boolean { return this.time >= G.floor; }
  /** Seconds into getting up, as they did the first time, or null. */
  get waking(): number | null { return this.lying ? W.from + this.time - G.floor : null; }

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
    player.teleport(W.at.x, FLOOR, W.at.z);
    player.yaw = W.yaw;
    rig.face(W.yaw, W.keys.at(-1)![2]);
    this.stop();
    tools.mirror.lift(false);
    // It has done what it was for, and goes into the pocket.
    tools.hold(null);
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
    this.empty(false);
    this.s.lids(1);
    this.s.rig.zoom = null;
    jester.appear(false);
    jester.show(false);
    Object.assign(jester.acting, { eyes: 0, lips: [0, 0, 0, 0, 0], speaks: 0, shake: 0, reach: 0, blink: 0, sway: 0, wave: 0, pace: 1 });
    jester.act('still', 'knowing');
    this.body.calm();
    jester.play('Reposo');
    tools.pose.k = tools.pose.near = tools.pose.round = tools.bare = 0;
    this.s.power.drop();
    tools.mirror.reveal(false);
    tools.mirror.attend(false);
    speech.him.at = null;
    audio.hush(1);
    ambience.setWind(1, 2);
  }

  /** Nothing, but him and them. */
  private empty(on: boolean): void { this.s.renderer.empty = on; this.s.tools.mirror.alone(on); }

  private at(t: number, before: number): boolean { return before < t && this.time >= t; }
  private readonly own = (id: Sound, volume: number, rate = 1): void => { this.s.audio.play(id, { bus: 'player', group: 'effects', volume, rate, echo: 0.25 }); };

  update(dt: number): void {
    const before = this.time, t = (this.time += dt), { rig, player, tools, speech } = this.s, { jester, him, own } = this, { mirror } = tools, still = comfort.stillCamera;
    if (t >= G.floor) { this.wake(t, before); return; }
    for (const [id, when] of G.says) if (this.at(when, before)) speech.say(id);

    // Where they stand. The last turn is a start, and takes them a step back; then they come nearer to see.
    const step = smoothstep(G.lower, G.lower + 1.1, t), away = smoothstep(...G.stepped, t), near = smoothstep(...G.lean, t) - 0.75 * smoothstep(G.flight[1] - 0.7, G.flight[1], t);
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
    // And for whatever there was, and is no longer.
    const lost = still ? 0 : 0.3 * Math.sin((t - G.astray[1]) * 2.1) * smoothstep(G.astray[1], G.astray[1] + 0.3, t) * (1 - smoothstep(G.hush - 0.1, G.hush + 0.1, t));
    const round = start + turned(G.back) + swung(G.round) + turned(G.astray) + swung(G.heard);
    const breath = still ? 0 : Math.sin(t * 1.4) * 0.004, real = smoothstep(G.heard + 0.05, G.heard + 0.7, t);
    rig.yaw = this.from.yaw + this.toBack * start + round * Math.PI + looking + lost;
    rig.pitch = lerp(this.from.pitch, 0, start) + breath;

    const closer = smoothstep(...G.nearer[0], t) - smoothstep(...G.nearer[1], t), last = smoothstep(...G.comes, t);
    him.set(MIRROR.x + G.beside * (t < G.leap[1] ? 1 : 0.4), player.feet.y, MIRROR.z + G.stand - G.behind + G.hang * (1 - smoothstep(G.over[0], G.over[1] + 1, t)) * Number(t > G.leap[1]) + 0.22 * closer + G.last * last);
    if (real > 0) {
      const { position: eye } = this.s.renderer.camera, puff = smoothstep(...G.blow, t) - smoothstep(...G.blown, t), showing = smoothstep(G.hand[0], G.hand[1], t) * 0.45 + smoothstep(...G.gaze, t) * 0.5 - smoothstep(...G.blink, t) * 0.95 - 0.42 * puff;
      // His face, and then what he holds up.
      this.a.copy(him).setY(this.height(t)).lerp(this.b.copy(this.heldAt()).setY(this.b.y - 0.02), showing);
      const wide = Math.hypot(this.a.x - eye.x, this.a.z - eye.z), yaw = Math.atan2(eye.x - this.a.x, eye.z - this.a.z);
      rig.yaw += angleDelta(rig.yaw, yaw) * real;
      rig.pitch += Math.atan2(this.a.y - eye.y, wide) * real;
      // Down to what is on their hand, and up again.
      rig.pitch -= 0.1 * (smoothstep(G.flight[1] - 0.5, G.mark[0] + 0.6, t) - smoothstep(...G.lowered, t)) * real;
    }
    player.yaw = rig.yaw;
    const { camera } = this.s.renderer, gaze = turned(G.gaze) - turned(G.blink), face = turned(G.face) - turned(G.unface), talk = (turned(G.talk) - turned(G.quiet)) * (still ? 1 : 1 - 0.35 * this.bowed(t));
    if (gaze + face + talk <= 0) { if (rig.zoom !== null) rig.zoom = null; else this.fov = camera.fov; } else rig.zoom = lerp(this.fov, Math.max(1, Math.min(1.4, 0.62 / camera.aspect)) * (face > 0 ? G.facing : gaze > 0 && talk <= gaze ? lerp(G.narrow, G.puff, smoothstep(...G.blow, t) - smoothstep(...G.blown, t)) : lerp(...G.talking, smoothstep(...G.push, t))), Math.min(1, gaze + face + talk));

    // The first glimpse, and nobody there on turning round.
    if (this.at(G.lower, before)) { jester.appear(false); mirror.lift(false); own('cloth', 0.3); }
    if (this.at(0.15, before)) own('breath', 0.45, 1.25);
    if (this.at(G.turn + 0.1, before) || this.at(G.round + 0.1, before)) own('cloth', 0.45, 1.3);
    if (this.at(G.turn + 1.1, before)) own('breath', 0.35);
    if (this.at(G.raise, before)) { mirror.lift(true); mirror.reveal(true); own('cloth', 0.25); }
    this.leap(t, before);
    if (this.at(G.astray[0], before)) own('cloth', 0.3, 0.9);
    if (this.at(G.heard, before)) { own('cloth', 0.5, 1.3); own('intake', 0.4, 1.1); }
    if (this.at(G.drop, before)) { mirror.lift(false); own('cloth', 0.35); }
    if (this.at(G.bare[0], before)) { own('cloth', 0.35, 1.2); own('intake', 0.3, 1.15); }
    if (this.at(G.mark[0] + 0.4, before)) own('breath', 0.4, 1.1);
    if (this.at(G.lowered[0], before)) own('cloth', 0.25);
    this.aside = still ? 0 : G.head * (smoothstep(...G.aside, t) - smoothstep(G.drop, G.round + 0.15, t));

    this.feel(t, dt);
    this.perform(t, before, dt);
    this.deal(t, before);
    this.hold(t);
    const { mark, tattoo } = this.body.ink;
    mark.value = clamp01((t - G.mark[0]) / (G.mark[1] - G.mark[0]));
    tattoo.value = clamp01((t - G.tattoo[0]) / (G.tattoo[1] - G.tattoo[0]));
    tools.bare = smoothstep(...G.bare, t) - smoothstep(...G.lowered, t);
    if (this.at(G.mark[0] - 0.1, before)) own('bell', 0.18, 0.6);
    if (this.at(G.tattoo[0] + 0.2, before)) own('bell', 0.14, 0.5);

    this.s.lids(1 - smoothstep(...G.cover, t));
  }

  /** Out of the glass on the wall, hands first, and into their eyes. Whoever cannot bear that is only no longer there. */
  private leap(t: number, before: number): void {
    const { jester, own, a, b } = this, { renderer: { camera: { position: eye } }, rig } = this.s, [from, to] = G.leap, { lunge: L } = G, rough = comfort.stillCamera || comfort.calm;
    if (this.at(from, before)) {
      jester.play('Reposo');
      jester.act('lunging', 'lunging');
      jester.show(true);
      jester.appear(!rough);
      own('intake', 0.7, 1.35);
      own('cloth', 0.7, 0.8);
    }
    if (this.at(to, before)) {
      jester.appear(false);
      this.empty(true);
      own('land', 0.9, 0.55);
      own('knock', 0.8, 0.5);
    }
    if (t < from || t >= to || rough) return;
    const k = ((t - from) / (to - from)) ** 1.35;
    // Where his face is: from behind the glass, over the basin, to theirs.
    a.set(MIRROR.x, SITE.base + MIRROR.y - 0.05, MIRROR.z - L.from).lerp(b.copy(eye).setZ(eye.z - L.near), k);
    a.y += L.rise * Math.sin(Math.PI * k);
    jester.acting.look.copy(eye);
    Object.assign(jester.acting, { eyes: 1, blink: 0, shake: 0, sway: 0, reach: 0 });
    jester.place(a.setY(a.y - 1.72), b.set(a.x, a.y, a.z + 1), this.lit(a), L.tilt);
    jester.live(1 / 60);
    // They hardly have time to lean away.
    rig.pitch += 0.1 * smoothstep(0.35, 1, k);
  }

  /** The mirror, when it is all there is to see: him in it, and itself. */
  private hold(t: number): void {
    const { tools: { pose }, renderer } = this.s, { a, b } = this, wide = renderer.camera.aspect, { close } = G, { turn } = close;
    const drop = smoothstep(G.drop + 0.1, G.drop + 0.6, t);
    pose.k = Math.max(smoothstep(G.raise, G.raise + 0.6, t) * (1 - smoothstep(G.drop, G.drop + 0.3, t)), drop);
    pose.at.copy(a.set(close.x, close.y, -Math.max(close.z, close.wide / wide))).lerp(b.set(...G.down), drop);
    // On an upright phone it is near enough, and he would be out at the side.
    pose.near = G.nears * smoothstep(0.8, 1.3, wide) * smoothstep(0, 0.6, t) * (1 - smoothstep(G.lower, G.lower + 0.4, t));
    pose.turn.set(turn[0], turn[1], turn[2]);
  }

  /** On the floor, where they were all the time; or not. */
  private wake(t: number, before: number): void {
    const { player, rig, tools, audio, ambience, lids } = this.s, now = W.from + t - G.floor, { own } = this;
    if (this.at(G.floor, before)) {
      this.empty(false);
      this.jester.appear(false);
      this.card.reset();
      this.body.calm();
      this.body.ink.mark.value = this.body.ink.tattoo.value = 1;
      this.aside = 0;
      rig.zoom = null;
      tools.pose.k = 0;
      this.s.power.drop();
      tools.mirror.lift(false);
      tools.hold(null);
      player.teleport(W.at.x, FLOOR, W.at.z);
      player.yaw = W.yaw;
      rig.face(W.yaw, 0);
      // The hush lifts, and there is a wind out there.
      audio.hush(1);
      ambience.setWind(1, 5);
    }
    const heard = (when: number): boolean => this.at(G.floor + when - W.from, before);
    if (heard(7.4)) own('breath', 0.5, 1.1);
    if (heard(8.9)) own('breath', 0.35, 0.95);
    if (heard(11) || heard(14.6)) own('cloth', 0.4);
    if (heard(16.2)) own('cloth', 0.3, 1.2);
    lids(lidsAt(W.lids, now));
    if (now >= W.until) this.finish();
  }

  /** Their eyes, while they are not where they would be standing. */
  look(camera: PerspectiveCamera): void {
    const now = this.waking;
    if (now !== null) getUp(camera, W.keys, now, W.at.x, W.at.z, W.yaw, () => FLOOR);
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
    if (t < G.lower) { jester.lurk(dt, this.s.tools.mirror, this.s.zone()); this.frame(dt); return; }
    this.s.tools.pose.round = damp(this.s.tools.pose.round, 0, 8, dt);
    if (this.at(G.there, before)) { acting.wave = 0; jester.play('Reposo'); jester.show(false); jester.appear(true); own('bell', 0.5); }
    // Nobody, once more.
    if (this.at(G.plain, before)) jester.appear(false);
    if (this.at(G.lit[0], before)) { jester.play('Reposo'); jester.act('hushing', 'curious'); jester.show(true); jester.appear(true); own('bell', 0.4, 0.8); }
    if (this.at(G.over[0], before)) { own('bell', 0.45, 0.95); own('cloth', 0.4, 0.9); }
    if (this.at(G.over[1] - 0.3, before)) own('bell', 0.3, 1.1);
    if (this.at(G.nearer[0][0], before)) own('bell', 0.16, 0.9);
    if (this.at(G.bow[0], before)) { own('bell', 0.3, 0.92); own('cloth', 0.3, 0.95); }
    if (this.at(G.bow[0] + 0.85, before)) own('cloth', 0.4, 0.8);
    if (this.at(G.glance, before)) own('bell', 0.16, 1.1);
    if (this.at(G.bow[1], before)) own('bell', 0.22, 1.02);
    if (t < G.there || (t >= G.plain && t < G.lit[0])) return;
    const eye = renderer.camera.position, bowed = this.bowed(t), dark = t >= G.lit[0];
    this.a.copy(him).setZ(him.z - G.room * bowed);
    // He comes out of the dark. And the other way up is the same to him: there is no floor.
    const light = dark ? this.room.copy(VOID).multiplyScalar(smoothstep(...G.lit, t)) : this.lit(him);
    jester.place(this.a, this.b.set(eye.x + 0.05, him.y, player.feet.z + 0.4), light, 0, dark ? Math.PI * (1 - smoothstep(...G.over, t)) + (comfort.stillCamera ? 0 : 0.05 * Math.sin(t * 1.3) * (1 - smoothstep(...G.over, t))) : 0);
    this.mouth.copy(him).setY(him.y + 1.72);
    acting.look.copy(eye).lerp(this.heldAt(), 0.75 * (smoothstep(...G.blow, t) - smoothstep(...G.blown, t)));
    acting.eyes = dark ? 1 - bowed * (1 - smoothstep(G.glance, G.glance + 0.35, t)) : 0;
    const [, pose, look] = latest(G.acts, t);
    jester.act(pose, look);
    acting.sway = 0.02 * Math.sin(t * 0.9);
    // He takes his time over a bow.
    acting.pace = t >= G.bow[0] && t < G.bow[1] ? G.slow : 1;
    // Nobody: his head says it too.
    acting.shake = G.shakes.reduce((sum, [from, to]) => sum + 0.13 * Math.sin((t - from) * 7.5) * smoothstep(from, from + 0.3, t) * (1 - smoothstep(to - 0.5, to, t)), 0);
    acting.blink = G.blinks.reduce((shut, when) => Math.max(shut, 1 - Math.abs(t - when) / 0.1), 0);
    acting.lips = speech.his;
    // He does not smile and speak at once.
    const talks = speech.his.some((v) => v > 0);
    acting.speaks = damp(acting.speaks, talks ? 1 : 0, talks ? 14 : 4, dt);
    acting.reach = smoothstep(...G.hand, t) * (1 - smoothstep(...G.letGo, t)) + smoothstep(...G.toss.hand, t) * (1 - smoothstep(...G.toss.down, t));
    acting.curl = lerp(0.1, 0.04, smoothstep(G.turned[0] - 0.3, G.turned[0] + 0.2, t));
    this.a.copy(eye).sub(this.heldAt()).setY(0).normalize();
    acting.palm.copy(this.a);
    // It lies along his fingers, with his thumb over a corner of it.
    acting.points.copy(UP).multiplyScalar(0.96).addScaledVector(this.a, 0.22).normalize();
    acting.hand.copy(this.held).addScaledVector(acting.points, -0.18).addScaledVector(this.a, this.flick(t) - 0.075);
    jester.live(dt);
  }

  /** They turn the mirror a little, until he is well inside it. */
  private frame(dt: number): void {
    const { pose, mirror } = this.s.tools, at = this.jester.headAt(this.off);
    // In the glass on the wall he is as far behind it as he is in front.
    at.setZ(2 * MIRROR.z - at.z).project(mirror.behind.eye);
    pose.round = Math.max(-0.14, Math.min(0.14, pose.round + (G.framed - at.x) * 1.5 * dt));
  }

  /** Where to look for his face: with him all the way down, but for a little. */
  private height(t: number): number { const up = this.him.y + 1.72, k = this.bowed(t); return k > 0 ? lerp(up, this.jester.headAt(this.off).y - 0.12, 0.8 * k) : up; }
  private readonly room = new Color();
  private lit(at: Vector3): Color { this.s.zone().lightAt(this.off.copy(at).setY(at.y + 1.2), this.room); return this.room; }

  private bowed(t: number): number { return smoothstep(G.bow[0] + 0.5, G.bow[0] + 1.3, t) - smoothstep(G.bow[1] - 0.7, G.bow[1] + 0.3, t); }

  /** From the world to where their hands are drawn, which is seen with another eye. */
  private view(): Matrix4 { const { camera, spread } = this.s.renderer; return this.seen.makeScale(1 / spread, 1 / spread, 1).multiply(camera.matrixWorldInverse); }

  /** Where the middle of the card is. */
  private heldAt(): Vector3 { return this.held.copy(this.him).add(this.off.set(-G.held[0], G.held[1], G.held[2])); }

  /** How far towards them his hand is, from where it holds the card: back, and forward with it; and back again with what comes. */
  private flick(t: number): number {
    const { thrown: T, back } = G.toss, { draw, flick } = G.meet, bump = (from: number, to: number): number => Math.sin(Math.PI * clamp01((t - from) / (to - from)));
    return -draw * bump(T - 0.55, T + 0.05) + flick * bump(T - 0.1, T + 0.42) - draw * bump(back - 0.03, back + 0.4);
  }

  /** One more, thrown at them. They have what it takes to give it back. */
  private toss(t: number, before: number): void {
    const { card, own, a, b } = this, { power, renderer: { camera: { position: eye } }, rig } = this.s, { group } = card, S = G.toss, still = comfort.stillCamera;
    if (this.at(S.up, before)) power.raise(true);
    if (this.at(S.meets, before)) power.meet();
    if (this.at(S.fold, before)) power.fold();
    if (this.at(S.shown[0], before)) { card.reset(); own('paper', 0.4, 1.35); }
    if (this.at(S.thrown, before)) { own('cloth', 0.45, 1.5); own('paper', 0.4, 1.8); }
    if (this.at(S.back, before)) { own('paper', 0.45, 0.95); own('bell', 0.3, 1.1); }
    if (this.at(S.away[0], before)) own('paper', 0.3, 1.5);
    group.visible = t >= S.shown[0] && t < S.away[1];
    if (!group.visible) return;
    const came = smoothstep(...S.shown, t), gone = smoothstep(...S.away, t), out = clamp01((t - S.thrown) / (S.meets - S.thrown)), home = clamp01((t - S.meets) / (S.back - S.meets)), fly = t < S.meets ? out ** 1.3 : 1 - home ** 0.8;
    a.copy(this.heldAt());
    a.addScaledVector(b.copy(eye).sub(a).setY(0).normalize(), this.flick(t));
    // It comes round a little from the side, as a card does.
    b.copy(eye).addScaledVector(rig.forward, G.meet.far);
    group.position.copy(a).lerp(b, fly);
    group.position.x -= 0.16 * Math.sin(Math.PI * fly) * (t < S.meets ? 1 : -0.6);
    group.position.y += 0.05 * Math.sin(Math.PI * fly);
    this.face.setFromRotationMatrix(group.matrix.lookAt(eye, group.position, UP));
    const over = still ? 0 : (1 - came) * 3 + gone * 2 + out * 5 + home * 7;
    // It went with one side to them, and comes back with the other.
    group.quaternion.copy(this.face).multiply(this.q.setFromAxisAngle(Z, Math.PI + 1.15 * Math.sin(Math.PI * fly))).multiply(this.q.setFromAxisAngle(Y, over * Math.PI + (still && home > 0 ? Math.PI : 0) + 0.06 * Math.sin(t * 1.1)));
    group.scale.setScalar(lerp(0.4, 1, smoothstep(0, 0.35, came)) * (1 - gone));
    group.updateMatrixWorld(true);
    card.ink.value = 1;
    card.bend.value = 0.35 * (1 - came) + 0.16 + 0.25 * Math.sin(Math.PI * fly);
    card.light.value.setScalar(0.95);
  }

  /** A heart, the other way up, black, with horns and bells, off the paper, and into the hand. */
  private deal(t: number, before: number): void {
    const { card, ink, own } = this, { tools } = this.s, { group } = card, eye = this.s.renderer.camera.position;
    if (t >= G.toss.hand[0]) { this.toss(t, before); return; }
    group.visible = t >= G.card[0] && t < G.ash[1];
    if (!group.visible) { ink.mesh.visible = false; return; }
    const still = comfort.stillCamera, came = smoothstep(...G.card, t), over = smoothstep(...G.turned, t), idle = Math.sin(t * 1.7);
    if (this.at(G.card[0], before)) own('paper', 0.4, 1.35);
    if (this.at(G.turned[0], before)) own('paper', 0.3, 0.9);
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
    card.light.value.setScalar(0.95);
    ink.update(clamp01((t - G.flight[0]) / (G.flight[1] - G.flight[0])), group, this.view(), tools.knuckle(this.b));
  }
}
