import type { Collider } from '@dimforge/rapier3d-compat';
import { Vector3, type Mesh } from 'three';
import { seat } from '../../../interactions/Station.ts';
import type { HorrorSight } from './sight.ts';
import { CHAIR_SPOTS } from './layout.ts';
import type { Stage } from './Stage.ts';

const COUNT = 7, RADIUS = 2.7;

/** Small chairs. They have a place of their own, and do not always stay in it. */
export class Chairs {
  readonly centre: Vector3;
  private readonly circle: { mesh: Mesh; angle: number }[] = [];
  private readonly strays: { mesh: Mesh; box: Collider; at: Vector3; yaw: number }[] = [];
  private shown = 0;
  turned = false;

  constructor(stage: Stage) {
    const { physics, field, events } = stage.s, home = stage.at('circle');
    this.centre = home.position.clone();
    for (let i = 0; i < COUNT; i++) {
      const angle = (i / COUNT) * Math.PI * 2 + 0.2, x = Math.sin(angle) * RADIUS, z = Math.cos(angle) * RADIUS;
      const mesh = stage.part(home, 'chair'), y = field.height(home.position.x + x, home.position.z + z) - home.position.y;
      mesh.position.set(x, y, z);
      this.circle.push({ mesh, angle });
      physics.addBox(home.position.x + x, home.position.y + y + 0.18, home.position.z + z, 0.15, 0.17, 0.15, angle);
    }
    // One of them is the right height after all.
    const first = this.circle[0]!, p = stage.point(home, first.mesh.position.x, first.mesh.position.y + 0.34, first.mesh.position.z);
    stage.station(seat(events, 'circle_chair', p, first.angle, home.position.y, 0.3));
    CHAIR_SPOTS.forEach(({ x, z, yaw }, i) => {
      const y = field.height(x, z), node = stage.stand(x, y, z), mesh = stage.part(node, 'chair');
      mesh.rotation.y = yaw;
      const box = physics.addBox(x, y + 0.18, z, 0.15, 0.17, 0.15, yaw), at = new Vector3(x, y + 0.4, z);
      this.strays.push({ mesh, box, at, yaw });
      stage.station(seat(events, `chair_${i}`, new Vector3(x, y + 0.34, z), yaw + Math.PI, y, 0.3)).o.free = () => mesh.visible;
    });
    this.reset();
  }

  reset(): void {
    this.turn(false);
    this.shown = 0;
    for (const s of this.strays) { s.mesh.visible = false; s.box.setEnabled(false); }
  }

  /** Towards each other, or all with their backs to the middle. */
  turn(outwards: boolean): void {
    this.turned = outwards;
    for (const c of this.circle) c.mesh.rotation.y = c.angle + (outwards ? 0 : Math.PI);
  }

  get strayCount(): number { return this.shown; }

  /** One more has got out. Only where nobody is looking. */
  spread(count: number, sight: HorrorSight | null): void {
    const next = this.strays[this.shown];
    if (!next || this.shown >= count) return;
    if (sight && (sight.facing(next.at) || sight.eye.distanceTo(next.at) < 9)) return;
    next.mesh.visible = true;
    next.box.setEnabled(true);
    this.shown++;
  }

}
