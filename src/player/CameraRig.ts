import { Euler, MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { CONFIG } from '../config/gameConfig.ts';
import { comfort } from '../config/comfort.ts';
import type { Settings } from '../config/settings.ts';
import { clamp, damp, smoothstep } from '../core/math.ts';
import { strideLength, type PlayerController } from './PlayerController.ts';

/** Turns look input and the walking body into a camera that feels carried by a person. */
export class CameraRig {
  yaw = 0;
  pitch = 0;
  private smoothYaw = 0;
  private smoothPitch = 0;
  private bob = 0;
  private dip = 0;
  private dipSpeed = 0;
  private roll = 0;
  private kick = 0;
  private step = 0;
  private eyeY = NaN;
  /** Left over from moving into or out of a seat; fades away. */
  private readonly ease = new Vector3();
  private easeFrom: Vector3 | null = null;
  /** Fixed place for the eyes while settled somewhere, and what is being looked through. */
  held: Vector3 | null = null;
  zoom: number | null = null;
  private turning: { yaw: number; pitch: number } | null = null;
  private readonly euler = new Euler(0, 0, 0, 'YXZ');
  readonly camera: PerspectiveCamera;
  readonly forward = new Vector3();

  constructor(camera: PerspectiveCamera) {
    this.camera = camera;
  }

  face(yaw: number, pitch: number): void {
    this.yaw = this.smoothYaw = yaw;
    this.pitch = this.smoothPitch = pitch;
    this.turning = null;
    this.eyeY = NaN;
    this.ease.set(0, 0, 0);
  }

  /** The next change of place is a movement, not a cut. */
  glide(): void { if (!comfort.stillCamera) this.easeFrom = this.camera.position.clone(); }

  /** Turn there without haste. Looking around by hand takes over. */
  turnTo(yaw: number, pitch: number): void { this.turning = { yaw: this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)), pitch }; }

  /** For how long they have been looking somewhere else by hand. */
  private astray = 9;
  /** Their eyes go after somebody who will not keep still, unless they would rather look elsewhere. */
  follow(dt: number, x: number, y: number, z: number, how: number): void {
    const c = this.camera.position, dx = c.x - x, dz = c.z - z, flat = Math.hypot(dx, dz), F = CONFIG.camera.follows;
    this.astray += dt;
    if (flat < 0.6 || this.astray < F.waits) return;
    const off = Math.atan2(Math.sin(Math.atan2(dx, dz) - this.yaw), Math.cos(Math.atan2(dx, dz) - this.yaw));
    // Turned right away from them, they are going.
    if (Math.abs(off) > F.side) return;
    const k = 1 - Math.exp(-F.quick * how * smoothstep(0, 0.6, this.astray - F.waits) * dt);
    this.yaw += off * k;
    this.pitch += (clamp(Math.atan2(y - c.y, flat), -0.9, 0.9) - this.pitch) * k;
  }

  shift(): void {
    this.eyeY = NaN;
  }

  land(speed: number): void {
    if (comfort.stillCamera) return;
    this.dipSpeed -= Math.min(2.2, speed * 0.28);
  }

  look(dx: number, dy: number, settings: Settings): void {
    if (Math.abs(dx) + Math.abs(dy) > 0.004) { this.turning = null; this.astray = 0; }
    const k = settings.sensitivity * (this.zoom === null ? 1 : this.zoom / 60);
    this.yaw -= dx * k;
    this.pitch = clamp(this.pitch - dy * k * (settings.invertY ? -1 : 1), -1.52, 1.52);
  }

  update(dt: number, player: PlayerController, settings: Settings): void {
    const k = CONFIG.camera.smoothing;
    if (this.turning) {
      this.yaw = damp(this.yaw, this.turning.yaw, 5, dt);
      this.pitch = damp(this.pitch, this.turning.pitch, 5, dt);
      if (Math.abs(this.yaw - this.turning.yaw) < 0.004) this.turning = null;
    }
    this.smoothYaw = damp(this.smoothYaw, this.yaw, k, dt);
    this.smoothPitch = damp(this.smoothPitch, this.pitch, k, dt);

    const carried = comfort.stillCamera ? 0 : settings.headBob;
    const speed = player.speed, moving = player.grounded && speed > 0.3 ? 1 : 0;
    this.bob = damp(this.bob, moving * Math.min(1, speed / CONFIG.player.walk) * carried, 7, dt);
    const run = clamp((speed - CONFIG.player.walk) / (CONFIG.player.run - CONFIG.player.walk), 0, 1);
    // In step with the feet: lowest while the weight is on one of them.
    this.step += (dt * speed * Math.PI) / strideLength(speed, player.crouching);
    const off = player.phase * Math.PI * 2 + 0.5 - this.step;
    this.step += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, dt * 6);
    const amp = this.bob * (1 + run * 0.7);

    // Knees: a damped spring that takes the landing. In short steps, or on a very slow device it would swing further each time.
    for (let left = dt; left > 1e-6; left -= 1 / 30) {
      const h = Math.min(left, 1 / 30);
      this.dipSpeed += (-this.dip * 130 - this.dipSpeed * 16) * h;
      this.dip += this.dipSpeed * h;
    }

    const sideways = player.velocity.x * Math.cos(this.smoothYaw) - player.velocity.z * Math.sin(this.smoothYaw);
    this.roll = damp(this.roll, -sideways * 0.0035 * carried, 6, dt);
    this.kick = damp(this.kick, comfort.stillCamera ? 0 : run * 5, 4, dt);

    // Small vertical steps (stairs, door sills) are eased; falls and jumps are not.
    const target = player.position.y + player.height - CONFIG.player.eyeDrop;
    if (Number.isNaN(this.eyeY) || Math.abs(target - this.eyeY) > 0.6) this.eyeY = target;
    else this.eyeY = player.grounded ? damp(this.eyeY, target, 22, dt) : target;

    const sway = Math.sin(this.step) * 0.02 * amp, lift = -Math.abs(Math.sin(this.step)) * 0.036 * amp;
    const c = this.camera;
    c.position.set(player.position.x + Math.cos(this.smoothYaw) * sway, this.eyeY + lift + this.dip, player.position.z - Math.sin(this.smoothYaw) * sway);
    if (this.held) c.position.copy(this.held);
    if (this.easeFrom) { this.ease.subVectors(this.easeFrom, c.position); this.easeFrom = null; }
    this.ease.multiplyScalar(Math.exp(-dt * 6));
    if (this.ease.lengthSq() > 1e-6) c.position.add(this.ease);
    this.euler.set(this.smoothPitch + Math.sin(this.step * 2) * 0.0022 * amp, this.smoothYaw, this.roll + Math.sin(this.step) * 0.0028 * amp);
    c.quaternion.setFromEuler(this.euler);
    const fov = this.zoom ?? this.verticalFov(settings.fieldOfView + this.kick);
    if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
    c.getWorldDirection(this.forward);
  }

  /** The ground under the feet, as smooth as the eyes take it. */
  floor(player: PlayerController): number { return Number.isNaN(this.eyeY) ? player.position.y : this.eyeY - player.height + CONFIG.player.eyeDrop; }

  /** From side to side with the steps, for what is being carried. */
  get sway(): number { return Math.sin(this.step) * 0.03 * this.bob; }

  /** On a phone held upright, keep enough of the view sideways. */
  verticalFov(fov: number): number {
    const aspect = this.camera.aspect;
    if (aspect >= 1) return fov;
    const h = MathUtils.degToRad(fov * 0.82);
    return Math.min(100, MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / Math.max(aspect, 0.55))));
  }
}
