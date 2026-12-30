import { AnimationMixer, Color, Euler, Group, LoopOnce, Mesh, Object3D, Quaternion, Vector3, type AnimationAction, type Bone, type MeshLambertMaterial, type MeshStandardMaterial } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CONFIG } from '../../config/gameConfig.ts';
import { damp } from '../../core/math.ts';
import { CEL, INK } from '../../config/cel.ts';
import { createBodyMaterial, type BodyLighting } from '../../rendering/bodyMaterial.ts';
import { inked } from '../../rendering/cel.ts';

/** What each of them has: one its eyes, one its ears, one its mouth. */
export const HEADS = ['ve', 'oye', 'habla'] as const;
export type Head = (typeof HEADS)[number];
export type Clip = 'Quieto' | 'Hablar' | 'Andar' | 'Tantear' | 'Escuchar' | 'Correr' | 'Senalar' | 'Coger' | 'Lanzar' | 'Zarpazo' | 'Encajar' | 'Alzarse' | 'Sentarse' | 'Sentado';
const LOOPS: ReadonlySet<Clip> = new Set<Clip>(['Quieto', 'Hablar', 'Andar', 'Tantear', 'Escuchar', 'Correr', 'Sentado']);
/** Metres a second that the feet of each go at, in the model. */
const PACE: Partial<Record<Clip, number>> = { Andar: 1.35, Tantear: 0.72, Correr: 5.2 };
const T = CONFIG.trio;

/** It is glazed, or it is wet: what light there is runs along it. */
const glaze = (m: MeshLambertMaterial, how: 'glazed' | 'wet'): MeshLambertMaterial => {
  const dress = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => {
    dress(s, gl);
    s.fragmentShader = s.fragmentShader.replace('outgoingLight = applyAir(', `
      vec3 toEye = normalize(cameraPosition - vWorld), way = reflect(-toEye, nWorld);
      float lamp = max(0.0, dot(way, normalize(vec3(-0.35, 0.85, 0.4)))), lamp2 = max(0.0, dot(way, normalize(vec3(0.7, 0.45, -0.5))));
      outgoingLight += uAround * ${how === 'wet' ? '(1.3 * celStep(lamp, 0.975) + 0.6 * celStep(lamp2, 0.988))' : '(0.2 * celStep(lamp, 0.955) + 0.08 * celStep(lamp2, 0.94))'} * mix(0.6, 1.0, uIndoors);
      outgoingLight = applyAir(`);
  };
  m.customProgramCacheKey = () => `trio-${how}`;
  return m;
};

/** One body, with one of the three heads on it or with all of them. */
export class Body {
  readonly group = new Group();
  /** The middle of its chest, and of what it has for a face. */
  readonly position = new Vector3();
  readonly face = new Vector3();
  readonly light: BodyLighting = { around: { value: new Color(0.5, 0.5, 0.5) }, indoors: { value: 1 } };
  /** Where its feet are, and which way they point. */
  readonly at = new Vector3();
  yaw = 0;
  clip: Clip = 'Quieto';
  /** What it looks at, if it does: its eyes, and its head as far as it goes. */
  regard: Vector3 | null = null;
  /** How far round its neck will go for that, in radians, and how quickly. */
  reach = 1.1;
  quick = 3;
  /** How far open its mouth is, and how much its neck shakes. */
  mouth = 0;
  shake = 0;
  /** How far down its neck brings its face, to somebody shorter: 0 .. 1. */
  stoop = 0;
  /** How far it has let itself down on its knees, in metres. */
  low = 0;
  /** Which of the heads has given up. */
  readonly spent: Record<Head, boolean> = { ve: false, oye: false, habla: false };
  readonly kinds: readonly Head[];
  readonly lengths = {} as Record<Clip, number>;
  private readonly mixer: AnimationMixer;
  private readonly actions = {} as Record<Clip, AnimationAction>;
  private playing: AnimationAction | null = null;
  private readonly head: Bone;
  private readonly jaw: Bone;
  private readonly hand: Bone;
  private readonly chest: Bone;
  private readonly necks: { bone: Bone; own: Quaternion }[];
  private readonly heads: { which: Head; bone: Bone; rest: Quaternion; sag: number }[] = [];
  private readonly eyes: { bone: Bone; rest: Quaternion }[] = [];
  /** How its head and jaw are held by what it is doing. */
  private readonly own = { head: new Quaternion(), jaw: new Quaternion() };
  private readonly turn = { yaw: 0, pitch: 0, stoop: 0, low: 0 };
  private ajar = 0;
  private clock = 0;
  private readonly q = new Quaternion();
  private readonly p = new Quaternion();
  private readonly e = new Euler();
  private readonly v = new Vector3();

  constructor(model: Group, which: Head | 'all') {
    this.kinds = which === 'all' ? HEADS : [which];
    const figure = clone(model) as Group, bones: Bone[] = [];
    figure.traverse((o) => { if ((o as Bone).isBone) bones.push(o as Bone); });
    // The bone and the mesh of a head are called the same, and the loader puts a number after one of the two.
    const bone = (name: string): Bone => bones.find((b) => b.name === name || (b.name.startsWith(`${name}_`) && /^\d+$/.test(b.name.slice(name.length + 1))))!;
    const skins = new Map<unknown, MeshLambertMaterial>(), out: Object3D[] = [], drawn: Mesh[] = [];
    figure.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const of = `${o.parent?.name} ${o.name}`, head = HEADS.find((h) => of.includes(`Cabeza_${h}`)) ?? (of.includes('Ojo_') ? 've' : null);
      if ((head && !this.kinds.includes(head)) || (of.includes('Ramas') && which !== 'all')) { out.push(o); return; }
      const source = o.material as MeshStandardMaterial;
      let m = skins.get(source);
      if (!m) {
        m = createBodyMaterial(source, this.light, null, null, CEL.trio);
        m.side = 0;
        m.normalMap = source.normalMap;
        if (source.name === 'Porcelana') glaze(m, 'glazed'); else if (source.name === 'Ojo') glaze(m, 'wet');
        skins.set(source, m);
      }
      o.material = m;
      o.castShadow = o.receiveShadow = false;
      o.frustumCulled = false;
      drawn.push(o);
    });
    for (const o of out) o.removeFromParent();
    for (const m of drawn) inked(m, INK.trio);
    this.head = bone('Cabeza'); this.jaw = bone('Mandibula'); this.hand = bone('Agarre'); this.chest = bone('Pecho');
    this.necks = ['Cuello1', 'Cuello2', 'Cuello3'].map((n) => ({ bone: bone(n), own: new Quaternion() }));
    for (const h of this.kinds) {
      const b = bone(`Cabeza_${h}`);
      // By itself it stands where a head ought to, and straight.
      if (which !== 'all') { b.position.set(0, 0, 0); b.quaternion.premultiply(this.q.setFromEuler(LEAN[h]).invert()); }
      this.heads.push({ which: h, bone: b, rest: b.quaternion.clone(), sag: 0 });
    }
    if (this.kinds.includes('ve')) for (const n of ['Ojo_I', 'Ojo_D']) { const b = bone(n); this.eyes.push({ bone: b, rest: b.quaternion.clone() }); }
    figure.scale.setScalar(T.size);
    this.group.add(figure);
    this.group.visible = false;
    this.mixer = new AnimationMixer(figure);
    for (const c of model.animations) {
      const name = c.name as Clip, a = this.mixer.clipAction(c);
      if (!LOOPS.has(name)) { a.setLoop(LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[name] = a;
      this.lengths[name] = c.duration;
    }
    this.keep();
    this.play('Quieto', 0);
  }
  private keep(): void { this.own.head.copy(this.head.quaternion); this.own.jaw.copy(this.jaw.quaternion); for (const n of this.necks) n.own.copy(n.bone.quaternion); }

  /** `rate`: of the clip, or for those that go somewhere, how many metres a second. */
  play(name: Clip, fade = 0.3, rate = 1, from = 0): void {
    const a = this.actions[name], pace = PACE[name];
    a.setEffectiveTimeScale(pace ? rate / (pace * T.size) : rate);
    if (this.playing === a && LOOPS.has(name)) return;
    this.clip = name;
    a.reset().setEffectiveWeight(1);
    a.time = from;
    a.play();
    if (this.playing && this.playing !== a) { if (fade > 0) this.playing.crossFadeTo(a, fade, false); else this.playing.stop(); }
    this.playing = a;
  }
  /** Seconds into what it is doing. */
  get time(): number { return this.playing?.time ?? 0; }
  /** Which foot is on the ground, for whoever listens: it changes with each step. */
  get step(): number { return this.clip === 'Andar' || this.clip === 'Tantear' || this.clip === 'Correr' ? Math.floor((this.time / this.lengths[this.clip]) * 2) : -1; }
  holding(out: Vector3): Vector3 { return this.hand.getWorldPosition(out); }
  get tall(): number { return 2.9 * T.size; }

  update(dt: number): void {
    const { group, head, jaw, own, q, p, e, v, turn } = this;
    this.clock += dt;
    group.position.copy(this.at).y -= turn.low = damp(turn.low, this.low, 2.2, dt);
    group.rotation.y = this.yaw;
    if (!group.visible) { this.position.copy(this.at).y += 1.5; this.face.copy(this.at).y += 2.3; return; }
    head.quaternion.copy(own.head); jaw.quaternion.copy(own.jaw);
    for (const n of this.necks) n.bone.quaternion.copy(n.own);
    this.mixer.update(dt);
    this.keep();
    // Its long neck does most of it, and its head the rest.
    let yaw = 0, pitch = 0;
    if (this.regard) {
      v.copy(this.regard).sub(this.face);
      yaw = Math.atan2(v.x, v.z) - this.yaw; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      pitch = -Math.atan2(v.y, Math.hypot(v.x, v.z));
      if (Math.abs(yaw) > this.reach + 0.9) yaw = pitch = 0;
      yaw = Math.max(-this.reach, Math.min(this.reach, yaw)); pitch = Math.max(-0.5, Math.min(0.75, pitch));
    }
    turn.yaw = damp(turn.yaw, yaw, this.quick, dt); turn.stoop = damp(turn.stoop, this.stoop, 2.2, dt); turn.pitch = damp(turn.pitch, pitch, this.quick, dt);
    if (Math.abs(turn.yaw) + Math.abs(turn.pitch) + turn.stoop > 0.002 || this.shake > 0) {
      const bones = [...this.necks.map((n) => n.bone), head], s = this.shake, c = this.clock;
      group.updateMatrixWorld(true);
      for (const [i, b] of bones.entries()) {
        const k = i === 3 ? 0.4 : 0.2;
        b.parent!.getWorldQuaternion(p);
        // About what is up and about what is across it, whichever way it is bent.
        q.setFromEuler(e.set(turn.pitch * k + turn.stoop * (i === 3 ? -1.25 : 0.5) + s * 0.09 * Math.sin(c * 31 + i), 0, s * 0.12 * Math.sin(c * 37 + i * 2)));
        const world = this.yaw; q.premultiply(Y.setFromAxisAngle(UP, world + turn.yaw * k)).multiply(Y.setFromAxisAngle(UP, -world));
        b.quaternion.premultiply(p).premultiply(q).premultiply(p.invert());
        b.updateWorldMatrix(false, false);
      }
    }
    this.ajar = damp(this.ajar, this.mouth, 20, dt);
    jaw.quaternion.multiply(q.setFromEuler(e.set(this.ajar * 0.55, 0, 0)));
    // Each goes its own way a little, once there are three, and one that has given up hangs.
    if (this.heads.length > 1) this.heads.forEach((h, i) => {
      h.sag = damp(h.sag, this.spent[h.which] ? 1 : 0, 2.5, dt);
      const c = this.clock, live = 1 - h.sag;
      h.bone.quaternion.copy(h.rest).multiply(q.setFromEuler(e.set(live * 0.10 * Math.sin(c * 0.9 + i * 2.1) + h.sag * (0.75 + 0.04 * Math.sin(c * 2.2)), live * 0.14 * Math.sin(c * 0.7 + i * 1.7), live * 0.12 * Math.sin(c * 1.1 + i * 2.6))));
    });
    group.updateMatrixWorld(true);
    this.chest.getWorldPosition(this.position);
    (this.heads[0]?.bone ?? head).getWorldPosition(this.face).y += 0.2 * T.size;
    if (this.eyes.length) this.look();
  }

  /** Its eyes never leave it. */
  private look(): void {
    const { q, v, e } = this;
    for (const { bone, rest } of this.eyes) {
      bone.quaternion.copy(rest);
      if (!this.regard || this.spent.ve) continue;
      bone.updateWorldMatrix(true, false);
      bone.worldToLocal(v.copy(this.regard));
      const yaw = Math.max(-0.55, Math.min(0.55, Math.atan2(v.x, v.z))), pitch = Math.max(-0.4, Math.min(0.4, -Math.atan2(v.y, Math.hypot(v.x, v.z))));
      bone.quaternion.multiply(q.setFromEuler(e.set(pitch, yaw, 0, 'YXZ')));
      e.order = 'XYZ';
    }
  }
}
const UP = new Vector3(0, 1, 0), Y = new Quaternion();
/** How each leans once there are three of them: nods, turns, tilts. As in `tools/blender/three/body.py`. */
const d = Math.PI / 180;
const LEAN: Record<Head, Euler> = { ve: new Euler(0, 0, -5 * d, 'YXZ'), oye: new Euler(4 * d, 14 * d, -20 * d, 'YXZ'), habla: new Euler(8 * d, -12 * d, 24 * d, 'YXZ') };
