import { Matrix3, Matrix4, PerspectiveCamera, Vector3, type Group } from 'three';

/** The round glass, in the space of the thing it is part of. */
const FACE = 0.0065, RIM = 12;
const NORMAL = new Matrix3();

/**
 * What a flat mirror in the hand shows: the player's eye on the other side of the glass, looking
 * back through it as if it were a window of exactly its size.
 */
export class Behind {
  /** How far from its middle the glass reaches. */
  radius = 0.075;
  readonly eye = new PerspectiveCamera(50, 1, 0.1, 3000);
  /** From a point of the glass to its place in the picture. */
  readonly picture = new Matrix4();
  private readonly middle = new Vector3();
  private readonly out = new Vector3();
  private readonly p = new Vector3();
  /** Of the hand, to where it covers the same of the world as it does on the screen. */
  private readonly held = new Matrix4();
  private readonly wide = new Matrix4();
  private readonly inverse = new Matrix4();

  look(camera: PerspectiveCamera, hand: Group, spread: number): void {
    const { eye, held, middle, out, p } = this;
    hand.updateMatrix();
    held.multiplyMatrices(camera.matrixWorld, this.wide.makeScale(spread, spread, 1)).multiply(hand.matrix);
    middle.set(0, 0, FACE).applyMatrix4(held);
    // A plane that has been widened keeps its slant only if its normal is worked out again.
    out.set(0, 0, 1).applyNormalMatrix(NORMAL.getNormalMatrix(held)).normalize();
    eye.position.copy(camera.position).addScaledVector(out, 2 * p.copy(middle).sub(camera.position).dot(out));
    eye.up.set(0, 1, 0);
    eye.lookAt(middle);
    eye.updateMatrixWorld();
    this.inverse.copy(eye.matrixWorld).invert();
    let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity, near = Infinity;
    for (let i = 0; i < RIM; i++) {
      const a = (i / RIM) * Math.PI * 2;
      p.set(Math.cos(a) * this.radius, Math.sin(a) * this.radius, FACE).applyMatrix4(held).applyMatrix4(this.inverse);
      const d = Math.max(0.02, -p.z);
      l = Math.min(l, p.x / d); r = Math.max(r, p.x / d); b = Math.min(b, p.y / d); t = Math.max(t, p.y / d);
      near = Math.min(near, d);
    }
    // The points taken do not quite reach the rim between them.
    const x = (r - l) * 0.02, y = (t - b) * 0.02;
    eye.projectionMatrix.makePerspective((l - x) * near, (r + x) * near, (t + y) * near, (b - y) * near, near, eye.far);
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    this.picture.multiplyMatrices(eye.projectionMatrix, this.inverse).multiply(held);
  }

  /** Is this point inside the round of the glass, seen from the player's eye? */
  shows(at: Vector3): boolean { return this.off(at) < 0.92; }

  /** How far from the middle of the glass it is seen: 1 at the rim, more outside. */
  off(at: Vector3): number {
    const { p, eye } = this;
    p.copy(at).applyMatrix4(this.inverse);
    if (-p.z < eye.near) return Infinity;
    p.applyMatrix4(eye.projectionMatrix);
    return Math.hypot(p.x, p.y);
  }
}
