import { Color, Quaternion, Vector3 } from 'three';
import { comfort } from '../config/comfort.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { GIFT } from '../config/gift.ts';
import { LESSON as L } from '../config/lesson.ts';
import { angleDelta, clamp01, damp, lerp, smoothstep } from '../core/math.ts';
import type { Jester } from '../entities/jester/Jester.ts';
import type { Body } from '../player/Body.ts';
import { Card } from './Card.ts';
import type { GiftServices } from './Gift.ts';

const UP = new Vector3(0, 1, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const VOID = new Color(...GIFT.light);
const latest = <T extends readonly [number, ...unknown[]]>(of: readonly T[], t: number): T => of.reduce((a, b) => (b[0] <= t ? b : a));
/** What is wanted of them just now: the finger up, or across. */
export type Asked = 'raise' | 'cut' | null;

/**
 * He is there again, out of the roof of the passage. A snap, and there is nothing but the two of them. He says
 * hardly anything: he holds a card up, near enough, and waits. What there is to do they find out with their own hand,
 * and if they do not, the hand does.
 */
export class Lesson {
  /** Seconds into it, or -1; and since the card is in two, or -1. */
  time = -1;
  after = -1;
  private readonly s: GiftServices;
  private readonly jester: Jester;
  private readonly body: Body;
  /** The card, and the half of it that goes. */
  private readonly halves = [new Card(), new Card()] as const;
  private from = { x: 0, z: 0, yaw: 0, pitch: 0 };
  /** The middle of the passage, and which way along it they look. */
  private middle = 0;
  private way = 1;
  /** For how long he has waited, and since when the finger is up. */
  private waited = 0;
  private raised = 0;
  private fov = 60;
  private readonly him = new Vector3();
  private readonly mouth = new Vector3();
  private readonly held = new Vector3();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly face = new Quaternion();
  private readonly q = new Quaternion();
  private readonly room = new Color();

  constructor(s: GiftServices, jester: Jester, body: Body) {
    this.s = s;
    this.jester = jester;
    this.body = body;
    this.halves.forEach((c, i) => { c.part.value = i ? 1 : -1; s.scene.add(c.group); s.renderer.warm(c.group); });
  }

  get on(): boolean { return this.time >= 0; }
  get asks(): Asked { return this.time < L.asks || this.after >= 0 ? null : this.s.power.busy ? (this.s.power.cutting ? null : 'cut') : 'raise'; }

  /** `middle`: where the passage runs, across. */
  begin(middle: number): void {
    const { rig, player, audio, ambience, speech, tools, power } = this.s;
    this.time = 0;
    this.after = -1;
    this.waited = this.raised = this.idle = 0;
    this.middle = middle;
    this.way = Math.cos(rig.yaw) > 0 ? -1 : 1;
    this.from = { x: player.feet.x, z: player.feet.z, yaw: rig.yaw, pitch: rig.pitch };
    player.velocity.set(0, 0, 0);
    audio.hush(0.3);
    ambience.setWind(0, 0.6);
    tools.hold(null);
    power.fold();
    power.onCut = () => this.split();
    speech.again([...L.says.map(([id]) => id), 'sharp']);
    speech.him.at = this.mouth;
    this.jester.lit = -this.way;
  }

  /** What they do about it. */
  press(what: 'raise' | 'cut'): void {
    const { power } = this.s;
    if (!this.asks) return;
    if (!power.busy) { power.raise(true); this.raised = 0; } else if (what === 'cut') power.cut();
  }

  private split(): void {
    if (!this.on || this.after >= 0) return;
    this.after = 0;
    this.s.power.sting(true);
    this.own('paper', 0.7, 1.7);
  }

  skip(): void { if (this.on) { this.s.speech.hush(); this.finish(); } }
  private finish(): void { this.stop(); this.s.done(); }

  /** Everything it had hold of is let go. */
  stop(): void {
    const { audio, ambience, speech, power, rig, renderer, tools } = this.s, { jester } = this;
    if (!this.on) return;
    this.time = this.after = -1;
    for (const c of this.halves) c.reset();
    renderer.empty = false;
    tools.mirror.alone(false);
    rig.zoom = null;
    jester.appear(false);
    jester.show(false);
    Object.assign(jester.acting, { eyes: 0, lips: [0, 0, 0, 0, 0], speaks: 0, shake: 0, reach: 0, blink: 0, sway: 0, wave: 0, pace: 1 });
    jester.lit = 1;
    jester.act('still', 'knowing');
    this.body.calm();
    power.onCut = () => {};
    power.drop();
    speech.him.at = null;
    audio.hush(1);
    ambience.setWind(1, 2);
  }

  private at(t: number, before: number): boolean { return before < t && this.time >= t; }
  private readonly own = (id: 'bell' | 'cloth' | 'paper' | 'land' | 'intake' | 'breath', volume: number, rate = 1): void => { this.s.audio.play(id, { bus: 'player', group: 'effects', volume, rate, echo: 0.25 }); };

  update(dt: number): void {
    const { power, speech } = this.s, before = this.time, was = this.after;
    if (this.after >= 0) {
      const t = (this.after += dt), { cut: C } = L, then = (when: number): boolean => was < when && t >= when;
      this.time += dt;
      if (then(C.says)) speech.say('sharp');
      if (then(C.folds)) power.fold();
      if (then(C.drops[0])) this.own('paper', 0.3, 0.8);
      if (then(3.9)) this.own('cloth', 0.3, 1.1);
      if (then(C.snap)) this.snap(false);
      if (t >= C.until) { this.finish(); return; }
    } else if (before < L.asks) {
      this.time = Math.min(L.asks, before + dt);
    } else {
      // For as long as it takes them; but not for ever.
      if (!power.busy) { if ((this.waited += dt) > L.waits) this.press('raise'); } else if ((this.raised += dt) > L.then && !power.cutting) this.press('cut');
      this.idle += dt;
    }
    this.scene(dt, before);
  }
  private idle = 0;

  /** There is nothing any more; or there is everything again, and nobody. */
  private snap(away: boolean): void {
    this.s.renderer.empty = away;
    this.s.tools.mirror.alone(away);
    this.jester.appear(away);
    if (!away) { for (const c of this.halves) c.reset(); this.s.rig.zoom = null; this.s.audio.hush(1); }
    this.own('land', 0.8, 0.6);
    this.own('bell', 0.4, away ? 0.8 : 1.2);
  }

  private scene(dt: number, before: number): void {
    const { time: t, after, way, him, a, b, jester, own } = this, { player, rig, renderer, speech, power } = this.s, { position: eye } = renderer.camera, still = comfort.stillCamera, dark = t >= L.snap && (after < 0 || after < L.cut.snap);
    for (const [id, when] of L.says) if (this.at(when, before)) speech.say(id);

    // In the middle of the passage, on their feet, looking along it.
    const step = smoothstep(0, 1, t);
    player.shift(lerp(this.from.x, this.middle, step) - player.feet.x, this.from.z - player.feet.z);
    player.interpolate(1);
    player.height = damp(player.height, CONFIG.player.standHeight - 0.005, 4, dt);
    const near = smoothstep(...L.comes, t), flinch = after < 0 ? 0 : smoothstep(0, 0.12, after) * (1 - 0.6 * smoothstep(0.5, 1.6, after));
    him.set(this.middle, player.feet.y, player.feet.z + way * (lerp(t < L.snap ? L.far[0] : L.far[1], L.far[2], near) + L.cut.back * flinch));
    const over = t < L.snap ? 0 : still ? Number(t >= L.over[0]) : smoothstep(...L.over, t), shows = smoothstep(...L.hand, t) * (after < 0 ? 0.42 : 0.42 * (1 - smoothstep(0.7, 1.3, after)));
    a.copy(him).setY(him.y + 1.72 - 0.1 * (1 - over)).lerp(b.copy(this.heldAt()), shows);
    const seen = still ? Number(t > 0.35) : smoothstep(...L.sees, t);
    rig.yaw = this.from.yaw + angleDelta(this.from.yaw, Math.atan2(eye.x - a.x, eye.z - a.z)) * seen;
    rig.pitch = lerp(this.from.pitch, Math.atan2(a.y - eye.y, Math.hypot(a.x - eye.x, a.z - eye.z)), seen) + (still ? 0 : Math.sin((t + this.idle) * 1.4) * 0.004);
    player.yaw = rig.yaw;
    if (t < L.snap) this.fov = renderer.camera.fov;
    if (dark) rig.zoom = Math.max(1, Math.min(1.4, 0.62 / renderer.camera.aspect)) * lerp(L.talking[0], L.talking[1], smoothstep(L.snap, L.comes[0], t)) * (1 - near) + near * lerp(this.fov, L.talking[0], 0.6);

    if (this.at(0.05, before)) { own('bell', 0.5); own('intake', 0.3, 1.2); }
    if (this.at(L.there, before)) { jester.play('Reposo'); jester.act('greeting', 'curious'); jester.show(true); jester.appear(true); }
    if (this.at(2.9, before)) own('cloth', 0.3, 1.1);
    if (this.at(L.snap, before)) this.snap(true);
    if (this.at(L.over[0], before)) { own('bell', 0.4, 0.95); own('cloth', 0.4, 0.9); }
    if (this.at(L.comes[0], before)) own('bell', 0.25, 0.9);
    if (this.at(L.card[0], before)) own('paper', 0.4, 1.35);
    if (t >= L.there) this.perform(dt, over, eye, dark);
    this.deal(eye);
    // Whoever is only waiting for them does not take the light of the wheel for his own.
    if (after >= 0 && power.busy === false) for (const c of this.halves) c.light.value.setScalar(0.95);
  }

  private perform(dt: number, over: number, eye: Vector3, dark: boolean): void {
    const { jester, him, a, b, after, time: t } = this, { acting } = jester, { speech } = this.s, C = L.cut, now = t + this.idle;
    const light = this.room;
    if (dark) light.copy(VOID).multiplyScalar(smoothstep(...L.lit, t));
    else { this.s.zone().lightAt(b.copy(him).setY(him.y + 1.2), light); light.setRGB(Math.max(light.r, L.dim), Math.max(light.g, L.dim * 0.96), Math.max(light.b, L.dim * 0.92)); }
    const loose = comfort.stillCamera ? 0 : 0.05 * Math.sin(now * 1.3) * (1 - over);
    jester.place(him, b.set(eye.x, him.y, eye.z), light, 0, Math.PI * (1 - over) + loose);
    this.mouth.copy(him).setY(him.y + 1.7);
    acting.look.copy(eye);
    acting.eyes = 1;
    const [, pose, look] = after < 0 ? latest(L.acts, t) : latest(C.acts, after);
    jester.act(pose, look);
    acting.sway = 0.02 * Math.sin(now * 0.9);
    acting.shake = after < 0 ? 0.12 * Math.sin((t - 6.9) * 6) * smoothstep(6.9, 7.2, t) * (1 - smoothstep(8, 8.5, t)) : 0;
    acting.wave = smoothstep(0.6, 0.8, t) * (1 - smoothstep(2.6, 2.9, t));
    acting.blink = after < 0 ? Math.max(L.blinks.reduce((shut, when) => Math.max(shut, 1 - Math.abs(t - when) / 0.1), 0), t >= L.asks ? Math.max(0, 1 - Math.abs((this.idle % 3.7) - 1.9) / 0.1) : 0) : C.blinks.reduce((shut, when) => Math.max(shut, 1 - Math.abs(after - when) / 0.1), 0);
    acting.lips = speech.his;
    const talks = speech.his.some((v) => v > 0);
    acting.speaks = damp(acting.speaks, talks ? 1 : 0, talks ? 14 : 4, dt);
    acting.reach = smoothstep(...L.hand, t) * (after < 0 ? 1 : 1 - smoothstep(C.drops[0] - 0.1, C.drops[0] + 0.6, after));
    acting.curl = 0.06;
    a.copy(eye).sub(this.heldAt()).setY(0).normalize();
    acting.palm.copy(a);
    acting.points.copy(UP).multiplyScalar(0.96).addScaledVector(a, 0.22).normalize();
    acting.hand.copy(this.held).addScaledVector(acting.points, -0.18).addScaledVector(a, -0.075);
    jester.live(dt);
  }

  /** Where the middle of the card is, in front of him to his right. */
  private heldAt(): Vector3 { const [x, y, z] = L.held, f = -this.way; return this.held.copy(this.him).add(this.b.set(-x * f, y, z * f)); }

  /** One card until it is two: what he still has, and what goes. */
  private deal(eye: Vector3): void {
    const { time: t, after, halves } = this, C = L.cut, still = comfort.stillCamera, came = smoothstep(...L.card, t), idle = t + this.idle;
    halves.forEach((card, i) => {
      const { group } = card, gone = after < 0 ? 0 : after, falls = i ? gone : Math.max(0, gone - C.drops[0]);
      group.visible = t >= L.card[0] && (after < 0 || (i ? gone < C.flies : gone < C.drops[1]));
      if (!group.visible) return;
      group.position.copy(this.heldAt());
      this.face.setFromRotationMatrix(group.matrix.lookAt(eye, group.position, UP));
      // The way the blade went: to the left of whoever holds it.
      const left = this.a.set(-1, 0, 0).applyQuaternion(this.face), kick = i ? 1 : 0.12;
      group.position.addScaledVector(left, kick * 0.5 * (1 - Math.exp(-3 * falls))).addScaledVector(UP, (i ? 0.55 * falls : 0) - 1.6 * falls * falls);
      if (i) group.position.addScaledVector(this.b.set(0, 0, 1).applyQuaternion(this.face), 0.12 * falls);
      const spin = still ? 0 : 1;
      group.quaternion.copy(this.face)
        .multiply(this.q.setFromAxisAngle(Z, 0.02 * Math.sin(idle * 1.7) + (i ? 5 : -1.2) * falls * spin))
        .multiply(this.q.setFromAxisAngle(Y, spin * ((1 - came) * Math.PI * 3 + falls * (i ? 4 : 2.2)) + 0.06 * Math.sin(idle * 1.1)));
      group.scale.setScalar(lerp(0.4, 1, smoothstep(0, 0.35, came)));
      group.updateMatrixWorld(true);
      card.ink.value = 1;
      card.whole.value = after < 0 ? 1 : 0;
      card.bend.value = 0.35 * (1 - came) + 0.16 + 0.4 * clamp01(falls * 3);
      card.light.value.setScalar(0.95);
    });
    // While it is one there is no need of two.
    if (after < 0) halves[1].group.visible = false;
  }
}
