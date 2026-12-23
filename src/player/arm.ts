import { BufferAttribute, Matrix4, Quaternion, Vector3, type Bone, type BufferGeometry, type SkinnedMesh } from 'three';

/** How a hand takes hold of something, in the space of what it holds. */
export interface Grip {
  /** Where the middle of the palm touches it, which way the palm faces, and where the open fingers would point. */
  at: readonly [number, number, number]; palm: readonly [number, number, number]; fingers: readonly [number, number, number];
  /** How far each joint is bent, finger by finger from the first, worked out by `tools/grips` so that they touch and do not go in. */
  bends?: readonly (readonly number[])[];
  /** How far the thumb comes across the palm, how far it closes, and how far its two joints are bent. */
  thumb?: readonly number[];
}
export type Side = 'L' | 'R';

const FINGERS = ['Indice', 'Corazon', 'Anular', 'Menique'] as const;
const PART = /^(Brazo|Antebrazo|Mano|Indice\d|Corazon\d|Anular\d|Menique\d|Pulgar\d)_([LR])$/;
/** From the wrist to the middle of the palm, along the hand and out of it. */
const PALM = { along: 0.082, out: 0.017 };

/** Three directions at right angles, the first kept as it is, as a turn away from the axes. */
const frame = (along: Vector3, towards: Vector3, out: Quaternion): Quaternion => {
  const x = along.clone().normalize(), y = towards.clone().addScaledVector(x, -x.dot(towards)).normalize();
  return out.setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
};

/**
 * One arm of the player's body, from the shoulder to the fingertips, which goes wherever its hand is
 * needed. The bones have no turn of their own at rest, so everything is measured from there.
 */
export class Arm {
  readonly side: Side;
  private readonly bones: Record<string, Bone>;
  private readonly upper: Vector3;
  private readonly lower: Vector3;
  private readonly rest = { upper: new Quaternion(), lower: new Quaternion(), hand: new Quaternion() };
  private readonly bend = new Vector3();
  private readonly across = new Vector3();
  private readonly q = { upper: new Quaternion(), lower: new Quaternion(), hand: new Quaternion(), parent: new Quaternion(), t: new Quaternion() };

  constructor(bones: Record<string, Bone>, side: Side) {
    this.side = side;
    this.bones = Object.fromEntries(Object.entries(bones).filter(([n]) => n.endsWith(`_${side}`)));
    this.upper = this.bone('Antebrazo').position.clone();
    this.lower = this.bone('Mano').position.clone();
    const front = new Vector3(0, 0, 1), m = side === 'R' ? 1 : -1;
    frame(this.upper, front, this.rest.upper).invert();
    frame(this.lower, front, this.rest.lower).invert();
    const fingers = this.bone('Corazon1').position.clone().setZ(0).normalize(), palm = front.clone().cross(fingers).multiplyScalar(m);
    frame(fingers, palm, this.rest.hand).invert();
    this.bend.crossVectors(fingers, palm).normalize();
    this.across.copy(fingers).multiplyScalar(-m);
  }

  private bone(n: string): Bone { return this.bones[`${n}_${this.side}`]!; }
  get wrist(): Bone { return this.bone('Mano'); }

  /** Where the wrist has to be, and turned how, to hold something that stands at `at`, turned by `turn`. */
  private static readonly v = { fingers: new Vector3(), palm: new Vector3() };
  wristFor(g: Grip, at: Vector3, turn: Quaternion, out: Vector3): Quaternion {
    const { fingers, palm } = Arm.v;
    palm.set(...g.palm).normalize();
    fingers.set(...g.fingers).addScaledVector(palm, -palm.dot(fingers.set(...g.fingers))).normalize();
    out.set(...g.at).addScaledVector(fingers, -PALM.along).addScaledVector(palm, -PALM.out).applyQuaternion(turn).add(at);
    return frame(fingers, palm, this.q.hand).multiply(this.rest.hand).premultiply(turn);
  }

  /**
   * Hold `g`, which stands at `at`, from a shoulder at `shoulder`: all of it in the space the arm hangs
   * in. The elbow goes towards `pole`. What cannot be reached pulls the shoulder along.
   */
  hold(g: Grip, at: Vector3, turn: Quaternion, shoulder: Vector3, pole: Vector3): void {
    const wrist = new Vector3(), { q, rest } = this, hand = this.wristFor(g, at, turn, wrist), a = this.upper.length(), b = this.lower.length();
    const way = wrist.clone().sub(shoulder), far = way.length(), d = Math.min(far, (a + b) * 0.985);
    way.normalize();
    const from = wrist.clone().addScaledVector(way, -d), along = (a * a - b * b + d * d) / (2 * d), off = Math.sqrt(Math.max(0, a * a - along * along));
    const out = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), elbow = from.clone().addScaledVector(way, along).addScaledVector(out, off);
    const up = elbow.clone().sub(from), down = wrist.clone().sub(elbow), inner = out.negate();
    frame(up, inner, q.upper).multiply(rest.upper);
    // Half of the turn of the hand is the forearm's.
    frame(down, inner, q.lower).multiply(rest.lower);
    const palmward = new Vector3(0, 0, 1).applyQuaternion(hand), still = palmward.clone().addScaledVector(down, -palmward.dot(down) / down.lengthSq());
    if (still.length() > 0.2) q.lower.slerp(frame(down, still, q.t).multiply(rest.lower), 0.6);

    const parent = this.bone('Brazo').parent;
    q.parent.identity();
    if (parent && (parent as Bone).isBone) q.parent.copy(this.outer).invert();
    this.bone('Brazo').quaternion.copy(q.parent).multiply(q.upper);
    this.bone('Antebrazo').quaternion.copy(q.upper).invert().multiply(q.lower);
    this.bone('Mano').quaternion.copy(q.lower).invert().multiply(hand);
    this.origin.copy(from);
    this.fingers(g);
  }
  /** How the bone the arm hangs from is turned, in the space given to `hold`. */
  readonly outer = new Quaternion();
  /** Where the shoulder ended up. */
  readonly origin = new Vector3();

  /** Bend the fingers, and nothing else. */
  fingers(g: Pick<Grip, 'bends' | 'thumb'>): void {
    const { q } = this, [across = 0, close = 0, curl = 0] = g.thumb ?? [];
    FINGERS.forEach((f, i) => { for (let k = 0; k < 3; k++) this.bone(`${f}${k + 1}`).quaternion.setFromAxisAngle(this.bend, g.bends?.[i]?.[k] ?? 0); });
    this.bone('Pulgar1').quaternion.setFromAxisAngle(this.across, across).multiply(q.t.setFromAxisAngle(this.bend, close));
    for (const k of [2, 3]) this.bone(`Pulgar${k}`).quaternion.setFromAxisAngle(this.bend, curl);
  }
}

/** The triangles of a skinned mesh that belong to an arm, one list a side, and the rest. */
export const partArms = (m: SkinnedMesh): Record<Side | 'rest', number[]> => {
  const side = m.skeleton.bones.map((b) => PART.exec(b.name)?.[2] as Side | undefined), { skinIndex, skinWeight } = m.geometry.attributes as Record<string, BufferAttribute>;
  const of: (Side | undefined)[] = [];
  for (let v = 0; v < skinIndex!.count; v++) {
    let best = 0;
    for (let k = 1; k < 4; k++) if (skinWeight!.getComponent(v, k) > skinWeight!.getComponent(v, best)) best = k;
    of.push(side[skinIndex!.getComponent(v, best)]);
  }
  const out: Record<Side | 'rest', number[]> = { L: [], R: [], rest: [] }, ix = m.geometry.index!;
  for (let i = 0; i < ix.count; i += 3) {
    const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], s = of[t[0]!] ?? of[t[1]!];
    out[s && t.filter((v) => of[v] === s).length > 1 ? s : 'rest'].push(...t);
  }
  return out;
};

/** The same vertices, and only some of the triangles. */
export const withOnly = (g: BufferGeometry, triangles: number[]): BufferGeometry => {
  const out = g.clone();
  out.attributes = g.attributes;
  out.setIndex(triangles);
  return out;
};
