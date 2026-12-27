import type { Collider, KinematicCharacterController, RigidBody } from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import { CONFIG } from '../config/gameConfig.ts';
import type { EventBus } from '../core/EventBus.ts';
import { clamp01, damp, lerp } from '../core/math.ts';
import type { InputState } from '../input/InputState.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import type { Surface } from '../world/Zone.ts';

const P = CONFIG.player;

/** How far apart the feet land at a given speed. */
export const strideLength = (speed: number, crouching: boolean): number => {
  const { stroll, walk, run, crouch } = P.stride;
  if (crouching) return crouch;
  return speed < P.walk ? lerp(stroll, walk, clamp01((speed - P.stroll) / (P.walk - P.stroll))) : lerp(walk, run, clamp01((speed - P.walk) / (P.run - P.walk)));
};

/**
 * Walking, running, crouching and jumping. Runs at a fixed step; `position` is the interpolated
 * foot position to draw from, `feet` the exact simulated one.
 */
export class PlayerController {
  /** Interpolated foot position. */
  readonly position = new Vector3();
  readonly feet = new Vector3();
  readonly velocity = new Vector3();
  yaw = 0;
  /** Current body height; follows crouching smoothly. */
  height: number = P.standHeight;
  grounded = true;
  crouching = false;
  /** Distance walked, drives footsteps and head movement. */
  travelled = 0;
  /** Where in a pair of steps the body is: the left foot lands at whole numbers, the right one half way. */
  phase = 0;
  surface: Surface = 'grass';
  private readonly previous = new Vector3();
  private readonly physics: PhysicsWorld;
  private readonly events: EventBus;
  private readonly body: RigidBody;
  private readonly collider: Collider;
  private readonly character: KinematicCharacterController;
  private sinceGround = 0;
  private fall = 0;
  /** Seconds left of taking the ground for a slope that goes up. */
  private climbing = 0;
  private jumpWish = 0;

  constructor(physics: PhysicsWorld, events: EventBus) {
    this.physics = physics;
    this.events = events;
    ({ body: this.body, collider: this.collider } = physics.createCapsule(P.standHeight / 2 - P.radius, P.radius));
    this.character = physics.createCharacter();
  }

  teleport(x: number, y: number, z: number): void {
    this.feet.set(x, y, z);
    this.previous.copy(this.feet);
    this.position.copy(this.feet);
    this.velocity.set(0, 0, 0);
    this.sync();
  }

  /** Whether they would fit there, standing, on a floor at `y`. */
  fits(x: number, y: number, z: number): boolean { return this.physics.fits(x, y, z, P.standHeight, P.radius + 0.03, this.collider); }

  /** Move without breaking interpolation or momentum. */
  shift(dx: number, dz: number, dy = 0): void {
    for (const v of [this.feet, this.previous, this.position]) { v.x += dx; v.y += dy; v.z += dz; }
    this.sync();
  }

  private sync(): void {
    const c = { x: this.feet.x, y: this.feet.y + this.height / 2, z: this.feet.z };
    this.body.setTranslation(c, true);
    this.body.setNextKinematicTranslation(c);
  }

  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  step(dt: number, input: InputState, surface: Surface): void {
    this.surface = surface;
    this.previous.copy(this.feet);
    if (input.takeJump()) this.jumpWish = 0.12;
    else this.jumpWish -= dt;

    // Crouch when asked; stand only when there is room.
    let wantCrouch = input.crouch;
    if (!wantCrouch && this.height < P.standHeight - 0.02) {
      const room = this.physics.headroom(this.feet.x, this.feet.y + this.height - P.radius, this.feet.z, P.radius * 0.9, P.standHeight - this.height + 0.05, this.collider);
      if (room < P.standHeight - this.height) wantCrouch = true;
    }
    this.crouching = wantCrouch;
    const before = this.height;
    this.height = damp(this.height, wantCrouch ? P.crouchHeight : P.standHeight, 11, dt);
    if (Math.abs(this.height - before) > 1e-4) this.collider.setHalfHeight(Math.max(0.02, this.height / 2 - P.radius));

    const running = input.run && !this.crouching && input.moveY > 0.1;
    const top = this.crouching ? P.crouch : running ? P.run : P.walk;
    const back = input.moveY < 0 ? 0.78 : 1;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const wx = (c * input.moveX - s * input.moveY) * top * back, wz = (-s * input.moveX - c * input.moveY) * top * back;
    const asking = Math.hypot(input.moveX, input.moveY) > 0.01;
    const rate = this.grounded ? (asking ? P.grip : P.release) : P.airControl;
    this.velocity.x = damp(this.velocity.x, wx, rate, dt);
    this.velocity.z = damp(this.velocity.z, wz, rate, dt);

    if (this.jumpWish > 0 && this.sinceGround < 0.1 && !this.crouching) {
      this.velocity.y = P.jumpSpeed;
      this.jumpWish = 0;
      this.sinceGround = 1;
      this.grounded = false;
      this.events.emit('player:jump', { surface });
    } else if (this.grounded) this.velocity.y = this.climbing > 0 ? -0.2 : -1; // What pulls down is taken off the climb.
    else this.velocity.y -= P.gravity * dt;

    const wish = { x: this.velocity.x * dt, y: this.velocity.y * dt, z: this.velocity.z * dt };
    this.body.setTranslation({ x: this.feet.x, y: this.feet.y + this.height / 2, z: this.feet.z }, true);
    if (this.velocity.y > 0) this.character.disableSnapToGround();
    else this.character.enableSnapToGround(0.35);
    this.character.computeColliderMovement(this.collider, wish);
    const m = this.character.computedMovement();
    this.feet.x += m.x;
    this.feet.y += m.y;
    this.feet.z += m.z;

    // Lose the speed that went into a wall, so there is no sticking and no sudden release.
    // What a slope takes is not lost, or a steep one would end up stopping whoever climbs it.
    this.climbing = this.grounded && m.y > 1e-4 && Math.hypot(m.x, m.z) > m.y * 0.8 ? 0.15 : Math.max(0, this.climbing - dt);
    if (dt > 0 && this.climbing === 0) {
      const ax = m.x / dt, az = m.z / dt;
      if (Math.abs(ax) < Math.abs(this.velocity.x)) this.velocity.x = damp(this.velocity.x, ax, 25, dt);
      if (Math.abs(az) < Math.abs(this.velocity.z)) this.velocity.z = damp(this.velocity.z, az, 25, dt);
    }
    if (this.velocity.y > 0 && m.y < wish.y * 0.4) this.velocity.y = 0;

    const was = this.grounded;
    this.grounded = this.character.computedGrounded() && this.velocity.y <= 0;
    if (this.velocity.y <= 0) {
      // On stairs as steep as those of the house, up or down, the controller now and then forgets that there is something underfoot,
      // or hangs over the edge of the first step and then drops all at once.
      const under = this.physics.footing(this.feet.x, this.feet.y + P.radius, this.feet.z, P.radius * 0.85, 0.5, this.collider);
      if (under < (was ? P.keepFooting : P.footing)) {
        this.grounded = true;
        this.feet.y -= Math.max(0, under - P.footing);
        // Whoever was standing comes down no faster than they walk.
        if (was) this.feet.y = Math.max(this.feet.y, this.previous.y - Math.hypot(m.x, m.z) - P.settle * dt);
      }
    }
    if (wish.y < 0 && m.y > wish.y * 0.5 && (this.grounded || this.sinceGround > 0.1)) {
      // Pressed against something upright, the controller can take it for the ground, or for nothing at all, and one would hang from a door.
      const free = this.physics.footing(this.feet.x, this.feet.y + P.radius, this.feet.z, P.radius * 0.85, 0.5, this.collider);
      if (free > (this.grounded ? 0.3 : 0.02)) { this.grounded = false; this.velocity.y = Math.max(this.velocity.y, -4); this.feet.y -= Math.min(free, -wish.y, 0.1); }
    }
    if (this.grounded) {
      if (!was && this.fall > 1.8) {
        this.events.emit('player:land', { surface, speed: this.fall });
        this.phase = Math.ceil(this.phase * 2) / 2;
      }
      this.sinceGround = 0;
      this.fall = 0;
    } else {
      this.sinceGround += dt;
      this.fall = Math.max(this.fall, -this.velocity.y);
    }

    const walked = Math.hypot(m.x, m.z);
    if (this.grounded && walked / Math.max(dt, 1e-4) > 0.25) {
      this.travelled += walked;
      const before = this.phase;
      this.phase += walked / (2 * strideLength(this.speed, this.crouching));
      if (Math.floor(this.phase * 2) > Math.floor(before * 2)) {
        this.events.emit('player:step', { surface, running, crouching: this.crouching, x: this.feet.x, y: this.feet.y, z: this.feet.z });
      }
    } else if (this.grounded) this.phase = Math.floor(this.phase * 2) / 2 + 0.3; // The first step is heard soon after setting off.
    this.body.setNextKinematicTranslation({ x: this.feet.x, y: this.feet.y + this.height / 2, z: this.feet.z });
  }

  /** `alpha`: how far we are between the last two fixed steps. */
  interpolate(alpha: number): void {
    this.position.lerpVectors(this.previous, this.feet, alpha);
  }
}
