import { Matrix4, Quaternion, Vector3 } from 'three';
import { CONFIG } from '../../config/gameConfig.ts';
import { smoothstep } from '../../core/math.ts';
import type { CameraRig } from '../../player/CameraRig.ts';
import { House } from '../../world/hills/House.ts';
import { HOUSE, MIRROR, ROOMS } from '../../world/hills/houseSite.ts';
import { SITE } from '../../world/hills/site.ts';
import type { Zone } from '../../world/Zone.ts';

const T = CONFIG.twice, UP = new Vector3(0, 1, 0);

/** Where the hand mirror looks back from when there is another glass behind: past their head, into it. */
export class Twice {
  /** 0 when there is nothing of the kind, 1 with their back squarely to it. */
  amount = 0;
  readonly at = new Vector3();
  readonly turn = new Quaternion();
  readonly fov = T.fov;
  /** What the middle of the glass shows from there, as far beyond the player as somebody would stand. On the floor. */
  readonly spot = new Vector3();
  private side: 1 | -1 = 1;
  private readonly glass = new Vector3(MIRROR.x, SITE.base + MIRROR.y, MIRROR.z);
  private readonly head = new Vector3();
  private readonly to = new Vector3();
  private readonly m = new Matrix4();

  update(rig: CameraRig, zone: Zone): void {
    this.amount = 0;
    const { glass, head, to, at } = this, from = rig.camera.position, d = from.z - glass.z;
    if (zone.id !== 'hills' || House.room(from) !== 'bathroom') return;
    const amount = smoothstep(0.78, 0.93, rig.forward.z) * smoothstep(T.near, T.near + 0.15, d) * (1 - smoothstep(T.far - 0.25, T.far, d))
      * (1 - smoothstep(T.aside - 0.3, T.aside, Math.abs(from.x - glass.x))) * (1 - smoothstep(0.25, 0.4, Math.abs(from.y - 0.15 - glass.y)));
    if (amount <= 0) return;
    const ahead = Math.min(T.ahead, ROOMS.bathroom[3] - 0.2 - from.z), k = ahead / (ahead + d);
    // The line from there to the glass goes by their head on one side or the other: the nearer one, without changing for nothing.
    const x = (side: number): number => (from.x + side * T.past - glass.x * k) / (1 - k);
    if (Math.abs(x(-this.side) - from.x) < Math.abs(x(this.side) - from.x) - 0.15) this.side = this.side === 1 ? -1 : 1;
    at.set(x(this.side), from.y - 0.04, from.z + ahead);
    if (!zone.clear(from, at)) return;
    head.copy(from).setY(from.y - 0.05).sub(at).normalize();
    to.copy(glass).sub(at).normalize().multiplyScalar(1.5).add(head).add(at);
    this.turn.setFromRotationMatrix(this.m.lookAt(at, to, UP));
    const depth = d + T.beyond;
    this.spot.set(glass.x - ((at.x - glass.x) * depth) / (ahead + d) - this.side * 0.1, SITE.base + HOUSE.upper, glass.z + depth);
    this.amount = amount;
  }
}
