import type { Collider } from '@dimforge/rapier3d-compat';
import { CircleGeometry, Mesh, Vector3, type ShaderMaterial } from 'three';
import type { Voice } from '../../audio/AudioEngine.ts';
import type { SoundId } from '../../audio/library.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { CORE_LINES, LOCK_LINES } from '../../config/strings.ts';
import { damp, smoothstep } from '../../core/math.ts';
import { Station } from '../../interactions/Station.ts';
import { createRiftMaterial } from '../../rendering/riftMaterial.ts';
import { FLOATS } from './floats.ts';
import { AREAS, CORE, GATES, LAB_Y, PIT, PLINTH, PODS, PORTAL, SUITS, type Suit } from './layout.ts';
import type { SearchServices, Visitor } from './Search.ts';

const R = CONFIG.rift, FLOOR = LAB_Y + PIT, BASE = LAB_Y + CORE;
export const PLINTH_ID = 'lab_plinth';
/** What there is to hear of each of the four as it goes: what gives, and what is on the floor after their feet. */
const WENT: Readonly<Record<Suit, readonly [SoundId, number, SoundId, number]>> = { diamonds: ['glass_crack', 0.6, 'splinter', 1.3], clubs: ['grind', 0.7, 'step_grass', 0.7], hearts: ['howl', 1.2, 'step_water', 0.5], spades: ['pierce', 0.6, 'snap', 0.8] };

/**
 * What it was all built round: a ring that has burst, and in front of it somewhere for one to stand. Four more stood round that. It does not answer to just anybody, nor before
 * the rest has been seen; and then it does what it did. And beside it the only way to the last cell: three gates, and a dial that says how many there are
 * between two of them. What it says is not wrong.
 */
export class Rift {
  readonly station: Station;
  /** What there is to see by there; what comes out of the ring; and what beats. */
  readonly light = { lamps: 1, portal: 0, heart: 1, /** How fast that goes. */ rate: 1 };
  /** It has been on, and is not any more. */
  over = false;
  /** They have been let through between the gates. */
  passed = false;
  onOver: () => void = () => {};
  /** Whether it answers yet; and whether the way to the gates is open. */
  free: () => boolean = () => false;
  open: () => boolean = () => false;

  private readonly s: SearchServices;
  private readonly part: (name: string) => Mesh;
  private readonly disc: Mesh;
  private readonly to = new Vector3();
  private readonly ahead = new Vector3();
  /** Since they got up on it, or below 0; how fast it goes round; and how far everything in the air has got. */
  private stood = -1;
  private turning = 0;
  private drift = 0;
  private loose = 0;
  private hum: Voice | null = null;
  /** Each of the two that still go: how far up, how far it is to be, and what there is to walk into. */
  private readonly gates = [{ at: 0, goal: 0 }, { at: 0, goal: 0 }];
  private readonly slabs: (Collider | null)[] = [null, null];
  private scan = -1;
  private inside = -1;
  private turned = 0;
  private shown = 0;
  private needle = 0;
  private reads = 0;

  constructor(part: (name: string) => Mesh, s: SearchServices) {
    this.s = s;
    this.part = part;
    const { interactions, events, audio } = s, P = PORTAL;
    this.disc = new Mesh(new CircleGeometry(1, 72), createRiftMaterial());
    this.disc.position.set(P.x, CORE + P.y, P.z);
    this.disc.scale.setScalar(P.r - 0.02);
    this.disc.renderOrder = 3;
    const up = PLINTH.h + 1.62, x = PLINTH.x, z = PLINTH.z;
    this.station = new Station(events, { id: PLINTH_ID, label: 'climb', leave: 'down', target: new Vector3(x, BASE + 0.75, z), size: 0.55, exit: new Vector3(x, BASE, z - 1.35), yaw: Math.PI, pitch: 0.12, eye: (out) => { out.set(x, BASE + up, z - 0.12); } });
    interactions.add(this.station);
    const G = GATES;
    interactions.add({ position: new Vector3(G.button.x - 0.05, FLOOR + 1.02, G.button.z), size: 0.2, label: () => (this.passed || this.scan >= 0 || this.gates[0]!.goal > 0 || this.inside >= 0 ? null : 'push'), use: () => { this.scan = 0; this.at('switch', G.button.x, 1, G.button.z, 0.8, 0.9); } });
    for (const [px, py, pz, lines] of [[-20.95, FLOOR + 0.84, 33.04, CORE_LINES], [AREAS.lock.x1 - 0.03, FLOOR + 1.45, 34.6, LOCK_LINES]] as const) interactions.add({ position: new Vector3(px, py, pz), size: 0.18, label: () => 'read', use: () => { audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 }); events.emit('letter:read', { lines: [...lines], id: 'note' }); } });
    this.reset();
  }

  get extras(): readonly { room: 'core'; mesh: Mesh }[] { return [{ room: 'core', mesh: this.disc }]; }
  get moving(): boolean { return this.gates.some((g) => g.at !== g.goal); }

  // -------------------------------------------------------------- kept, and put back

  save(into: Record<string, number>): void { Object.assign(into, { 'lab:rift': +this.over, 'lab:lock': +this.passed }); }
  /** Whoever had been dealt the five cards had been through there, when there was only a door. */
  restore(from: Readonly<Record<string, number>>, past: boolean): void {
    this.reset();
    this.over = past || from['lab:rift'] === 1;
    this.passed = past || (from['lab:lock'] ?? from['lab:deal']) === 1;
    this.settle();
  }
  reset(): void { this.over = this.passed = false; this.settle(); }
  private settle(): void {
    this.stood = this.scan = this.inside = -1;
    this.turned = this.shown = this.turning = this.drift = this.reads = 0;
    this.loose = this.over ? 1 : 0;
    this.light.lamps = this.light.heart = this.light.rate = 1;
    this.light.portal = 0;
    this.needle = this.dial(0);
    for (const g of this.gates) g.at = g.goal = +this.passed;
    for (let i = 0; i < 8; i++) this.part(`glow_${i}`).visible = false;
    for (const k of SUITS) this.part(`pod_${k}`).visible = false;
    this.part('prints_out').visible = this.over;
    this.fence();
    this.pose();
  }

  private at(id: SoundId, x: number, y: number, z: number, volume: number, rate = 1, near = 2.5, delay = 0): void { this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x, y: FLOOR + y, z }, volume, rate, near, echo: 0.6, delay }); }

  enter(): void { this.hum = this.s.audio.play('turbine', { bus: 'indoor', group: 'ambience', loop: true, position: { x: PORTAL.x, y: BASE + PORTAL.y, z: PORTAL.z }, volume: 0, near: 4, rate: 0.55, echo: 0.4 }); }
  exit(): void { this.hum?.stop(0.3); this.hum = null; if (this.stood >= 0) this.settle(); }

  // -------------------------------------------------------------- the ring

  private ring(dt: number, v: Visitor): void {
    const { light, part } = this, T = R.portal, on = v.station === PLINTH_ID, y = CORE - PIT + PORTAL.y;
    const lamp = (i: number, lit: boolean): void => { const m = part(`glow_${i}`); if (m.visible === lit) return; m.visible = lit; this.at(lit ? 'switch' : 'clank', m.position.x, m.position.y - PIT, m.position.z, lit ? 0.9 : 0.5, lit ? 0.55 + 0.05 * i : 0.8, 6); };
    if (on && this.stood < 0) this.stood = 0;
    if (!on && this.stood >= 0) {
      // Nobody on it, nothing in it.
      if (!this.over && this.stood > T.first) this.at('far_metal', PORTAL.x, 1, PORTAL.z, 0.8, 0.6, 6);
      this.stood = -1;
      for (let i = 0; i < 8; i++) lamp(i, false);
      for (const k of SUITS) part(`pod_${k}`).visible = false;
    }
    let lamps = 1, open = 0, heart = 1, volume = 0, rate = 1;
    if (this.stood >= 0 && !this.over) {
      const before = this.stood, t = (this.stood += dt), when = (at: number, f: () => void): void => { if (before < at && t >= at) f(); };
      if (!this.free()) {
        // One of its lamps would, and then it would not.
        when(T.first, () => lamp(0, true)); when(T.first + 1.3, () => lamp(0, false));
      } else {
        for (let i = 0; i < 8; i++) when(T.first + T.apart * i, () => lamp(i, true));
        when(T.opens - 1, () => this.at('intake', PORTAL.x, y, PORTAL.z, 0.9, 0.5, 7));
        when(T.opens, () => { this.s.events.emit('horror:started', { id: 'lab_rift' }); this.at('far_thud', PORTAL.x, y, PORTAL.z, 1, 0.6, 10); });
        // The four round it, one after another: each comes on, holds, and does not hold.
        SUITS.forEach((k, n) => {
          const q = PODS[k], lit = part(`pod_${k}`), h = CORE - PIT;
          when(T.first + T.apart * (2 * n + 0.5), () => { lit.visible = true; this.at('switch', q.x, h + 2.4, q.z, 0.7, 0.9, 5); });
          when(T.goes[n]!, () => { lit.visible = false; this.at(WENT[k][0], q.x, h + 1.2, q.z, 1, WENT[k][1], 6); this.at('clank', q.x, h + 1, q.z, 0.7, 0.6, 5, 0.12); });
          // In the dark, away from there, and not by the door.
          for (let i = 0; i < 5; i++) { const u = i / 4, bare = i < 2; when(T.shuts + 1.1 + n * 0.28 + i * 0.52, () => this.at(bare ? 'step_water' : WENT[k][2], q.from[0] + u * (q.to[0] - q.from[0]), h + 0.1, q.from[1] + u * (q.to[1] - q.from[1]), 0.62, bare ? 0.95 : WENT[k][3], 3.4)); }
        });
        when(T.shuts, () => { for (let i = 0; i < 8; i++) part(`glow_${i}`).visible = false; this.at('shot', PORTAL.x, y, PORTAL.z, 0.8, 0.45, 9); this.at('glass_break', PORTAL.x, y, PORTAL.z, 0.7, 0.5, 8, 0.05); this.at('far_metal', PORTAL.x - 3, 3, PORTAL.z - 4, 0.8, 0.7, 6, 0.5); });
        // And then there is only one that beats, and it is up there on it.
        for (let i = 0; i < 3; i++) when(T.shuts + 4 + i * 0.95, () => { for (const d of [0, 0.28]) this.at('far_thud', v.eye.x, v.eye.y - FLOOR - 0.35, v.eye.z, d ? 0.55 : 0.8, 1.3, 1.5, d); });
        when(T.back, () => { this.over = true; part('prints_out').visible = true; this.at('switch', PLINTH.x, 3, PLINTH.z, 1, 0.5, 9); this.onOver(); });
        const gone = t >= T.shuts;
        lamps = gone ? 0 : 1 - 0.85 * smoothstep(T.first + 1, T.opens, t);
        heart = gone ? 0 : 1 + 0.6 * smoothstep(T.opens, T.shuts, t);
        rate = gone ? 0.6 : 1 + (T.races - 1) * smoothstep(T.first, T.goes[0]!, t);
        // Each of them takes some of it along.
        const lost = T.goes.reduce((sum, g) => sum + (t > g ? Math.exp(-(t - g) * 2.4) : 0), 0);
        open = gone ? 0 : smoothstep(T.opens - 0.2, T.opens + 1.8, t) * (0.9 + 0.1 * Math.sin(t * 2.1)) * (1 - Math.min(0.8, (comfort.noFlashes ? 0.25 : 0.65) * lost));
        volume = gone ? 0 : 0.75 * smoothstep(T.first, T.opens + 1, t);
        this.loose = damp(this.loose, open > 0.1 ? 1 : 0, 0.6, dt);
      }
    }
    const soft = comfort.noFlashes ? 1.5 : 7;
    light.lamps = damp(light.lamps, lamps, lamps < light.lamps && lamps > 0 ? 1.2 : soft, dt);
    light.heart = damp(light.heart, heart, soft, dt);
    light.rate = rate;
    light.portal = damp(light.portal, open + (this.stood >= 0 && !this.over && volume > 0 ? 0.06 * [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => part(`glow_${i}`).visible).length * (1 - open) : 0), open < 0.05 ? 14 : soft, dt);
    this.hum?.setVolume(volume, 0.3);
    this.turning += dt * (0.6 + 1.6 * open);
    this.drift += dt * (0.08 * +this.over + 0.5 * open);
    const m = this.disc.material as ShaderMaterial;
    m.uniforms.uTurn!.value = this.turning;
    m.uniforms.uOpen!.value = damp(m.uniforms.uOpen!.value as number, open, open < 0.05 ? 16 : 5, dt);
    this.disc.visible = (m.uniforms.uOpen!.value as number) > 0.01;
  }

  // -------------------------------------------------------------- the gates

  /** Where on its dial a number is: none, one, two, and more than that. */
  private dial(n: number): number { return Math.PI * (0.3 - 0.2 * n); }
  private lift(i: number, up: boolean): void {
    const g = this.gates[i]!, z = GATES.z[i]!;
    if (g.goal === +up) return;
    g.goal = +up;
    this.at(up ? 'servo' : 'clank', GATES.x, 1.4, z, 1, up ? 0.5 : 0.6, 4);
    if (up) this.at('far_metal', GATES.x, 2.4, z, 0.6, 1.1, 3, 0.3); else this.at('far_thud', GATES.x, 0, z, 1, 0.9, 5, 0.32);
  }
  private fence(): void {
    const { physics } = this.s;
    this.gates.forEach((g, i) => { const c = (this.slabs[i] ??= physics.addBox(GATES.x, FLOOR + 1.17, GATES.z[i]!, 0.86, 1.17, 0.07)); physics.move(c, GATES.x, FLOOR + 1.17 + 2.3 * g.at, GATES.z[i]!); });
  }
  private count(dt: number, v: Visitor): void {
    const G = GATES, L = R.lock, z = v.feet.z, low = v.feet.y < FLOOR + 2, there = low && Math.abs(v.feet.x - G.x) < 2.1, held = this.inside >= 0 || this.gates[0]!.goal === 0, between = there && z > G.z[0] + (held ? 0.1 : 0.55) && z < G.z[1] - 0.1;
    if (this.scan >= 0) {
      const before = this.scan, t = (this.scan += dt), when = (at: number, f: () => void): void => { if (before < at && t >= at) f(); };
      for (let i = 0; i < 4; i++) when(0.25 + i * 0.45, () => this.at('tick', G.x - 1.6 + i, 2.6, G.plate + (i % 2 ? 1 : -1), 0.8, 1.3, 2));
      when(L.scans, () => { this.scan = -1; this.lift(0, true); });
    }
    if (!this.passed) {
      // However it is that they are in there, with it shut: they are not left to it.
      if (between && this.inside < 0 && (this.gates[0]!.at > 0.9 || this.gates[0]!.goal === 0)) { this.inside = this.turned = this.shown = 0; this.ahead.copy(v.forward).setY(0).normalize(); this.lift(0, false); }
      if (this.inside >= 0 && !between) {
        // They are not there any more, by whatever way.
        this.inside = -1; this.reads = 0;
        this.gates[0]!.goal = this.gates[1]!.goal = 0;
      }
    }
    if (this.inside >= 0 && !this.passed) {
      const before = this.inside, t = (this.inside += dt), when = (at: number, f: () => void): void => { if (before < at && t >= at) f(); }, l = Math.hypot(v.forward.x, v.forward.z) || 1, fx = v.forward.x / l, fz = v.forward.z / l;
      const behind = (id: SoundId, far: number, volume: number, rate: number, low_ = 0): void => { this.s.audio.play(id, { bus: 'indoor', group: 'effects', position: { x: v.eye.x - fx * far, y: v.eye.y - low_, z: v.eye.z - fz * far }, volume, rate, near: 1.2, echo: 0.1 }); };
      when(0.9, () => { this.reads = 1; this.tick(); });
      when(L.second, () => { this.reads = 2; this.tick(); this.ahead.set(fx, 0, fz); });
      for (let i = 0; i < 9; i++) when(L.second + 1.4 + i * 3.6, () => { if (this.reads === 2) behind(i % 3 === 2 ? 'cloth' : 'breath', 1.3 - 0.08 * i, 0.55, 0.84); });
      if (this.reads === 2) {
        // Round they go, and there is nobody. After that it says so too.
        this.turned = t > L.second + 1.2 && fx * this.ahead.x + fz * this.ahead.z < -0.35 ? this.turned + dt : 0;
        if (this.turned > L.looks || t > L.most) { this.reads = 1; this.tick(); this.at('cloth', G.x + 0.9, 1.2, G.z[1] - 0.8, 0.7, 0.9, 1.6); this.shown = -t; }
      } else if (this.shown < 0 && t + this.shown > 1.3) { this.passed = true; this.lift(1, true); this.lift(0, true); }
    }
    const goal = this.dial(this.inside >= 0 || this.passed ? this.reads : 0);
    this.needle = damp(this.needle, goal, 9, dt);
    let moved = false;
    for (const g of this.gates) if (g.at !== g.goal) { moved = true; g.at = g.goal > g.at ? Math.min(1, g.at + dt / L.lifts) : Math.max(0, g.at - dt / L.drops); }
    if (moved) this.fence();
  }
  private tick(): void { this.at('tick', GATES.dial.x, GATES.dial.y, GATES.z[1], 0.9, 0.7, 2.4); }

  private pose(): void {
    const { part } = this;
    this.gates.forEach((g, i) => { part(`gate_${i}`).position.y = PIT + 2.3 * smoothstep(0, 1, g.at); });
    part('count_needle').quaternion.setFromAxisAngle(this.to.set(0, 0, -1), this.needle);
    // What has been in the air all this time goes round a little, and stops where it is.
    FLOATS.forEach((f, i) => {
      const m = part(`float_${i}`), a = this.drift * (0.5 + 0.13 * (i % 5)) + i, k = this.loose, r = 0.16 + 0.05 * (i % 4);
      m.position.set(f.x + k * r * (Math.cos(a) - Math.cos(i)), CORE + f.y + k * 0.22 * (Math.sin(a * 0.8) - Math.sin(i * 0.8)), f.z + k * r * (Math.sin(a) - Math.sin(i)));
      m.rotation.set(k * 0.3 * Math.sin(this.drift * 0.4 + i), this.drift * 0.3 * (i % 2 ? 1 : -1), 0);
    });
  }

  attend(dt: number, v: Visitor): void {
    this.ring(dt, v);
    this.count(dt, v);
    this.pose();
  }
}
