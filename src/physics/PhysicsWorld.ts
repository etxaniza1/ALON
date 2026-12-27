import RAPIER, {
  type Collider, type KinematicCharacterController, type RigidBody, type World as RapierWorld,
} from '@dimforge/rapier3d-compat';
import type { Quaternion, Vector3 } from 'three';

/** Thin layer over Rapier: static meshes, moving doors and one character capsule. */
export class PhysicsWorld {
  readonly world: RapierWorld;

  private constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  }

  static async create(): Promise<PhysicsWorld> {
    await RAPIER.init();
    return new PhysicsWorld();
  }

  addMesh(vertices: Float32Array, indices: Uint32Array, offset: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }): Collider {
    const desc = RAPIER.ColliderDesc.trimesh(vertices, indices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES)
      .setTranslation(offset.x, offset.y, offset.z);
    return this.world.createCollider(desc);
  }

  addCylinder(x: number, y: number, z: number, halfHeight: number, radius: number): Collider {
    return this.world.createCollider(RAPIER.ColliderDesc.cylinder(halfHeight, radius).setTranslation(x, y, z));
  }

  /** Something upright that walks about and is not walked through. */
  move(c: Collider, x: number, y: number, z: number): void { c.setTranslation({ x, y, z }); }

  /** The same one, thicker or taller. */
  reshape(c: Collider, halfHeight: number, radius: number): void { c.setHalfHeight(halfHeight); c.setRadius(radius); }

  /** Height of the first solid thing under a point, or null. */
  below(x: number, y: number, z: number, reach: number): number | null {
    const hit = this.world.castRay(new RAPIER.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), reach, true);
    return hit ? y - hit.timeOfImpact : null;
  }

  /** How far off the first solid thing is in a level direction, or null. */
  ahead(x: number, y: number, z: number, dx: number, dz: number, reach: number): number | null {
    return this.world.castRay(new RAPIER.Ray({ x, y, z }, { x: dx, y: 0, z: dz }), reach, true, RAPIER.QueryFilterFlags.ONLY_FIXED)?.timeOfImpact ?? null;
  }

  /** Does nothing that stays where it is stand between an eye and something on a wall? `short`: how much of the way there does not count. */
  clear(a: Vector3, b: Vector3, short = 0.15): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    return l < short + 0.05 || !this.world.castRay(new RAPIER.Ray(a, { x: dx / l, y: dy / l, z: dz / l }), l - short, true, RAPIER.QueryFilterFlags.ONLY_FIXED);
  }

  addBox(x: number, y: number, z: number, hx: number, hy: number, hz: number, yaw = 0): Collider {
    return this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }),
    );
  }

  /** A box that is moved by the game, hung from a pivot. */
  addHingedBox(pivot: Vector3, centre: [number, number, number], half: [number, number, number]): RigidBody {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pivot.x, pivot.y, pivot.z));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...centre), body);
    return body;
  }

  /** Something loose, that flies, falls and comes to rest: some boxes about its middle, and a weight. */
  addLoose(at: Vector3, turn: Quaternion, boxes: readonly { at: readonly [number, number, number]; half: readonly [number, number, number] }[], weight: number): RigidBody {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(turn).setCcdEnabled(true).setLinearDamping(0.15).setAngularDamping(0.6));
    for (const b of boxes) this.world.createCollider(RAPIER.ColliderDesc.cuboid(...b.half).setTranslation(...b.at).setMass(weight / boxes.length).setRestitution(0.28).setFriction(0.7), body);
    return body;
  }

  solid(body: RigidBody, on: boolean): void { for (let i = 0; i < body.numColliders(); i++) body.collider(i).setEnabled(on); }

  rotate(body: RigidBody, q: Quaternion): void {
    body.setNextKinematicRotation(q);
  }

  remove(c: Collider): void {
    this.world.removeCollider(c, false);
  }

  removeBody(b: RigidBody): void { this.world.removeRigidBody(b); }

  createCapsule(halfHeight: number, radius: number): { body: RigidBody; collider: Collider } {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    const collider = this.world.createCollider(RAPIER.ColliderDesc.capsule(halfHeight, radius), body);
    return { body, collider };
  }

  createCharacter(): KinematicCharacterController {
    const c = this.world.createCharacterController(0.02);
    c.setUp({ x: 0, y: 1, z: 0 });
    c.enableAutostep(0.28, 0.12, false);
    c.enableSnapToGround(0.35);
    c.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    c.setMinSlopeSlideAngle((56 * Math.PI) / 180);
    c.setSlideEnabled(true);
    // What lies about loose is pushed out of the way.
    c.setApplyImpulsesToDynamicBodies(true);
    c.setCharacterMass(60);
    return c;
  }

  /** Whether somebody upright fits there, over a floor at `y`: what is lower than a step does not count, nor what is loose. */
  fits(x: number, y: number, z: number, height: number, radius: number, self: Collider): boolean {
    const from = 0.32, half = (height - from) / 2 - radius;
    if (this.world.intersectionWithShape({ x, y: y + from + half + radius, z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(half, radius), RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, self)) return false;
    const under = this.world.castRay(new RAPIER.Ray({ x, y: y + 0.4, z }, { x: 0, y: -1, z: 0 }), 0.8, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, undefined, self);
    return !!under;
  }

  /** How far a ball could fall before it lies on something, up to `reach`. */
  footing(x: number, y: number, z: number, radius: number, reach: number, exclude: Collider): number {
    return this.world.castShape({ x, y, z }, { x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: -1, z: 0 }, new RAPIER.Ball(radius), 0, reach, true, undefined, undefined, exclude)?.time_of_impact ?? reach;
  }

  /** Free height above a point, up to `max`. Used to know whether there is room to stand up. */
  headroom(x: number, y: number, z: number, radius: number, max: number, self: Collider): number {
    const hit = this.world.castShape(
      { x, y, z }, { x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: 1, z: 0 }, new RAPIER.Ball(radius), 0, max, true,
      undefined, undefined, self,
    );
    return hit ? hit.time_of_impact : max;
  }

  step(dt: number): void {
    this.world.timestep = dt;
    this.world.step();
  }
}
