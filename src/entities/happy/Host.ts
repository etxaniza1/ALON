import { Group, type Mesh, type ShaderMaterial } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import { angleDelta, clamp, damp } from '../../core/math.ts';

const LIMBS = { torso: [0, 0.95, 0], arm: [0.28, 1.36, 0], fore: [0.44, 1.06, 0], leg: [0.13, 0.86, 0], shin: [0.145, 0.46, 0] } as const;
type Side = 'l' | 'r';

/** Angles of every joint, in radians. Arms: x swings forward (negative), z lifts outwards. */
export interface Pose {
  lift: number; sway: number; lean: number; twist: number;
  headX: number; headY: number; headZ: number;
  armLx: number; armLz: number; foreL: number; armRx: number; armRz: number; foreR: number;
  legL: number; legR: number; shinL: number; shinR: number;
}
export const still = (): Pose => ({ lift: 0, sway: 0, lean: 0, twist: 0, headX: 0, headY: 0, headZ: 0, armLx: 0, armLz: 0.06, foreL: -0.12, armRx: 0, armRz: 0.06, foreR: -0.12, legL: 0, legR: 0, shinL: 0, shinR: 0 });

const { sin, cos, abs, max, PI } = Math;
/** Rises, stays, falls. */
const hold = (t: number, from: number, to: number, soft = 0.25): number => clamp((t - from) / soft, 0, 1) * clamp((to - t) / soft, 0, 1);

/**
 * What he knows how to do. Each number is written the way a performer would do it for a child in
 * the last row: anticipated, too large, and held a moment longer than it needs.
 */
export const ACTS = {
  /** Hello, everybody. */
  greet: { seconds: 4.2, pose: (t: number, p: Pose): void => { const k = hold(t, 0.2, 3.7); p.armRz = 0.06 + k * (2.3 + 0.28 * sin(t * 8)); p.foreR = -0.12 - k * 0.3; p.headZ = k * 0.22 * sin(t * 2.2); p.sway = k * 0.05 * sin(t * 4.5); p.lift = k * 0.02 * abs(sin(t * 4.5)); } },
  /** A bow, with one arm across. */
  bow: { seconds: 3.6, pose: (t: number, p: Pose): void => { const k = hold(t, 0.4, 3, 0.6); p.lean = k * 0.85; p.headX = -k * 0.25; p.armRx = -k * 1.0; p.foreR = -0.12 - k * 1.5; p.armLz = 0.06 + k * 1.1; p.armLx = k * 0.6; } },
  /** Steps from side to side, elbows out. */
  dance: { seconds: 7.5, pose: (t: number, p: Pose): void => { const k = hold(t, 0, 7.4, 0.5), b = t * 5.6, s = sin(b); p.sway = k * 0.13 * s; p.lift = k * 0.055 * abs(cos(b)); p.twist = k * 0.35 * sin(b / 2); p.legL = -k * 0.75 * max(0, s); p.shinL = k * 1.1 * max(0, s); p.legR = -k * 0.75 * max(0, -s); p.shinR = k * 1.1 * max(0, -s); p.armLz = 0.06 + k * (0.9 + 0.25 * s); p.armRz = 0.06 + k * (0.9 - 0.25 * s); p.foreL = p.foreR = -0.12 - k * 1.5; p.headZ = -k * 0.2 * s; } },
  /** And who do we have here? A hand to where his ear is, and he waits for the answer. */
  listen: { seconds: 5.4, pose: (t: number, p: Pose): void => { const k = hold(t, 0.2, 4.9, 0.35); p.armRz = 0.06 + k * 1.95; p.foreR = -0.12 - k * 2.0; p.lean = k * 0.24; p.twist = -k * 0.3; p.headZ = -k * 0.3; p.headY = -k * 0.35; p.armLz = 0.06 + k * 0.5; p.foreL = -0.12 - k * 1.2; } },
  /** Points at one seat after another. */
  point: { seconds: 5.2, pose: (t: number, p: Pose): void => { const k = hold(t, 0.1, 4.9, 0.25), n = Math.floor(t / 1.3) % 4, a = [-0.55, 0.1, 0.5, 0][n]!; p.armRx = -k * 1.55; p.armRz = 0.06 + k * 0.05; p.foreR = 0; p.twist = k * a; p.headY = k * a * 0.5; p.lean = k * 0.12; p.lift = k * 0.03 * abs(sin((t % 1.3) * 2.4)); } },
  /** Clapping, without the sound of it. */
  clap: { seconds: 4.6, pose: (t: number, p: Pose): void => { const k = hold(t, 0, 4.4, 0.3), c = 0.5 + 0.5 * sin(t * 13); p.armLx = p.armRx = -k * 1.05; p.armLz = p.armRz = 0.06 - k * (0.12 + 0.12 * (1 - c)) + k * c * 0.3; p.foreL = p.foreR = -0.12 - k * 0.75; p.headZ = k * 0.1 * sin(t * 3); } },
  /** Nothing. It is part of the programme. */
  wait: { seconds: 3.2, pose: (): void => {} },
} satisfies Record<string, { seconds: number; pose(t: number, p: Pose): void }>;
export type ActId = keyof typeof ACTS;

/** The body of the host. It holds a pose, walks in one of two ways, and turns its head. */
export class Host {
  readonly root = new Group();
  readonly amount: { value: number };
  /** Metres per second, and how much of a show he makes of it: 1 on tiptoe with knees up, 0 like anybody. */
  walk = 0;
  theatre = 1;
  /** Where the head wants to be, on top of the pose. */
  gaze = 0;
  gazeDown = 0;
  seated = 0;
  act: ActId | null = null;
  /** Stop in the middle of whatever it is. */
  frozen = false;
  onStep: () => void = () => {};
  private actTime = 0;
  private stride = 0;
  private time = 0;
  private head = 0;
  private nod = 0;
  private sit = 0;
  private readonly body = new Group();
  private readonly pose = still();
  private readonly j: Record<'torso' | 'neck' | `${'arm' | 'fore' | 'leg' | 'shin'}${Side}`, Group>;

  constructor(assets: AssetLoader, material: ShaderMaterial, amount: { value: number }, layer = 0) {
    this.amount = amount;
    const mesh = (name: string): Mesh => {
      const m = assets.mesh('happy', name).clone() as Mesh;
      m.material = material;
      m.layers.set(layer);
      m.position.set(0, 0, 0);
      return m;
    };
    const joint = (parent: Group, from: readonly number[], at: readonly number[], ...names: string[]): Group => {
      const g = new Group();
      g.position.set(at[0]! - from[0]!, at[1]! - from[1]!, at[2]! - from[2]!);
      for (const n of names) g.add(mesh(n));
      parent.add(g);
      return g;
    };
    const o = [0, 0, 0], T = LIMBS.torso, at = (k: 'arm' | 'fore' | 'leg' | 'shin', s: number): number[] => [LIMBS[k][0] * s, LIMBS[k][1], LIMBS[k][2]];
    const torso = joint(this.body, o, T, 'torso'), neck = joint(torso, T, [0, 1.47, 0], 'head', 'face');
    const armL = joint(torso, T, at('arm', -1), 'arm_l'), armR = joint(torso, T, at('arm', 1), 'arm_r'), legL = joint(this.body, o, at('leg', -1), 'leg_l'), legR = joint(this.body, o, at('leg', 1), 'leg_r');
    this.j = {
      torso, neck, arml: armL, armr: armR, legl: legL, legr: legR,
      forel: joint(armL, at('arm', -1), at('fore', -1), 'fore_l'), forer: joint(armR, at('arm', 1), at('fore', 1), 'fore_r'),
      shinl: joint(legL, at('leg', -1), at('shin', -1), 'shin_l'), shinr: joint(legR, at('leg', 1), at('shin', 1), 'shin_r'),
    };
    this.root.add(this.body);
    this.root.visible = false;
  }

  perform(act: ActId | null): void { this.act = act; this.actTime = 0; }
  get done(): boolean { return this.act === null; }

  /** Turn only the head towards a point; `limit` is how far a neck is allowed to go today. */
  look(x: number, z: number, limit = 1.2): void {
    const r = this.root;
    this.gaze = clamp(angleDelta(r.rotation.y, Math.atan2(x - r.position.x, z - r.position.z)), -limit, limit);
  }

  /** Set the head where it belongs at once: nobody saw it move. */
  settle(): void { this.head = this.gaze; this.nod = this.gazeDown; this.sit = this.seated; }

  update(dt: number): void {
    if (this.frozen) dt = 0;
    this.time += dt;
    const p = this.pose, t = this.time;
    Object.assign(p, still());
    p.sway = sin(t * 0.9) * 0.008;
    if (this.act) {
      this.actTime += dt;
      const a = ACTS[this.act];
      a.pose(this.actTime, p);
      if (this.actTime >= a.seconds) this.act = null;
    }
    if (this.walk > 0.02) {
      const th = this.theatre, before = this.stride;
      this.stride += (dt * this.walk * PI) / (0.62 + 0.18 * (1 - th));
      if (Math.floor(before / PI) !== Math.floor(this.stride / PI)) this.onStep();
      const s = sin(this.stride), c = cos(this.stride);
      p.legL = -s * (0.5 + 0.35 * th) - th * 0.3 * max(0, c); p.legR = s * (0.5 + 0.35 * th) - th * 0.3 * max(0, -c);
      p.shinL = 0.12 + max(0, c) * (0.55 + 0.75 * th); p.shinR = 0.12 + max(0, -c) * (0.55 + 0.75 * th);
      p.armLx = s * (0.42 + 0.2 * th) - th * 0.5; p.armRx = -s * (0.42 + 0.2 * th) - th * 0.5;
      p.foreL = p.foreR = -0.2 - th * 1.25;
      p.lift = abs(c) * (0.02 + 0.05 * th); p.sway = s * 0.045 * th; p.lean = 0.04 + 0.13 * th; p.headZ = s * 0.12 * th; p.twist = s * 0.12;
    }
    this.sit = damp(this.sit, this.seated, 6, dt);
    this.head = damp(this.head, this.gaze, 3.2, dt);
    this.nod = damp(this.nod, this.gazeDown, 3.2, dt);
    const k = this.sit, j = this.j;
    this.body.position.set(p.sway, p.lift - k * 0.28, 0);
    j.torso.rotation.set(p.lean + k * 0.06, p.twist, -p.sway * 0.9);
    j.neck.rotation.set(p.headX + this.nod, p.headY + this.head, p.headZ);
    j.arml.rotation.set(p.armLx - k * 0.55, 0, -p.armLz); j.armr.rotation.set(p.armRx - k * 0.55, 0, p.armRz);
    j.forel.rotation.set(p.foreL - k * 0.7, 0, 0); j.forer.rotation.set(p.foreR - k * 0.7, 0, 0);
    j.legl.rotation.set(p.legL - k * 1.5, 0, 0); j.legr.rotation.set(p.legR - k * 1.5, 0, 0);
    j.shinl.rotation.set(p.shinL + k * 1.45, 0, 0); j.shinr.rotation.set(p.shinR + k * 1.45, 0, 0);
  }
}
