import { Line3, Vector3 } from 'three';
import { CONFIG } from '../../config/gameConfig.ts';
import { MIRROR } from '../../world/hills/houseSite.ts';
import { SITE } from '../../world/hills/site.ts';
import type { Zone } from '../../world/Zone.ts';
import type { Behind } from './behind.ts';

const T = CONFIG.twice, ACROSS = 5, UP = 5;
/** How high the glass hangs above the floor it is over. */
const HANGS = 1.45;

/** How much of the glass above the basin can be seen in the hand mirror. */
export class Twice {
  /** The share of it that is in there, and that the player's own head does not hide. */
  amount = 0;
  /** Is any of it in there, hidden or not? */
  within = false;
  /** Behind the player, where the glass shows it to the hand mirror. On the floor. */
  readonly spot = new Vector3();
  private readonly glass = new Vector3(MIRROR.x, SITE.base + MIRROR.y, MIRROR.z);
  private readonly head = new Vector3();
  private readonly p = new Vector3();
  private readonly seen = new Vector3();
  private readonly near = new Vector3();
  private readonly line = new Line3();

  update(from: Vector3, behind: Behind, zone: Zone): void {
    this.amount = 0;
    this.within = false;
    const { glass, head, p, seen, near, line } = this, eye = behind.eye.position, d = from.z - glass.z;
    if (zone.id !== 'hills' || d < 0.2 || d > T.far || eye.z <= glass.z || Math.abs(from.y - glass.y) > 1 || !zone.clear(from, p.copy(glass).setZ(glass.z + 0.1))) return;
    head.copy(from).setY(from.y + 0.02).z -= 0.08;
    let count = 0;
    seen.set(0, 0, 0);
    for (let i = 0; i < ACROSS; i++) for (let j = 0; j < UP; j++) {
      p.set(glass.x + MIRROR.half[0] * 0.9 * (i / (ACROSS - 1) * 2 - 1), glass.y + MIRROR.half[1] * 0.9 * (j / (UP - 1) * 2 - 1), glass.z);
      if (!behind.shows(p)) continue;
      this.within = true;
      line.set(eye, p).closestPointToPoint(head, true, near);
      if (near.distanceTo(head) < T.head) continue;
      count++;
      seen.add(p);
    }
    this.amount = count / (ACROSS * UP);
    if (!count) return;
    // From the eye to what is seen of the glass, and on from there the way it sends it back.
    seen.divideScalar(count);
    const depth = Math.max(0.35, d - T.behind), on = depth / (eye.z - glass.z);
    this.spot.set(seen.x + (seen.x - eye.x) * on, glass.y - HANGS, glass.z + depth);
  }
}
