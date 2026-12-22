import { Euler, MathUtils, Vector3, type PerspectiveCamera } from 'three';
import { CONFIG } from '../config/gameConfig.ts';
import type { Settings } from '../config/settings.ts';
import { clamp, damp } from '../core/math.ts';
import type { PlayerController } from './PlayerController.ts';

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
  private readonly euler = new Euler(0, 0, 0, 'YXZ');
  readonly camera: PerspectiveCamera;
  readonly forward = new Vector3();

  constructor(camera: PerspectiveCamera) {
    this.camera = camera;
  }

  face(yaw: number, pitch: number): void {
    this.yaw = this.smoothYaw = yaw;
    this.pitch = this.smoothPitch = pitch;
    this.eyeY = NaN;
  }

  shift(): void {
    this.eyeY = NaN;
  }

  land(speed: number): void {
    this.dipSpeed -= Math.min(2.2, speed * 0.28);
  }

  look(dx: number, dy: number, settings: Settings): void {
    this.yaw -= dx * settings.sensitivity;
    this.pitch = clamp(this.pitch - dy * settings.sensitivity * (settings.invertY ? -1 : 1), -1.52, 1.52);
  }

  update(dt: number, player: PlayerController, settings: Settings): void {
    const k = CONFIG.camera.smoothing;
    this.smoothYaw = damp(this.smoothYaw, this.yaw, k, dt);
    this.smoothPitch = damp(this.smoothPitch, this.pitch, k, dt);

    const speed = player.speed, moving = player.grounded && speed > 0.3 ? 1 : 0;
    this.bob = damp(this.bob, moving * Math.min(1, speed / CONFIG.player.walk) * settings.headBob, 7, dt);
    const run = clamp((speed - CONFIG.player.walk) / (CONFIG.player.run - CONFIG.player.walk), 0, 1);
    this.step += (dt * speed * Math.PI) / (CONFIG.player.stride.walk + (CONFIG.player.stride.run - CONFIG.player.stride.walk) * run);
    const amp = this.bob * (1 + run * 0.7);

    // Knees: a damped spring that takes the landing.
    this.dipSpeed += (-this.dip * 130 - this.dipSpeed * 16) * dt;
    this.dip += this.dipSpeed * dt;

    const sideways = player.velocity.x * Math.cos(this.smoothYaw) - player.velocity.z * Math.sin(this.smoothYaw);
    this.roll = damp(this.roll, -sideways * 0.0035 * settings.headBob, 6, dt);
    this.kick = damp(this.kick, run * 5, 4, dt);

    // Small vertical steps (stairs, door sills) are eased; falls and jumps are not.
    const target = player.position.y + player.height - CONFIG.player.eyeDrop;
    if (Number.isNaN(this.eyeY) || Math.abs(target - this.eyeY) > 0.6) this.eyeY = target;
    else this.eyeY = player.grounded ? damp(this.eyeY, target, 22, dt) : target;

    const sway = Math.sin(this.step) * 0.02 * amp, lift = -Math.abs(Math.sin(this.step)) * 0.036 * amp;
    const c = this.camera;
    c.position.set(player.position.x + Math.cos(this.smoothYaw) * sway, this.eyeY + lift + this.dip, player.position.z - Math.sin(this.smoothYaw) * sway);
    this.euler.set(this.smoothPitch + Math.sin(this.step * 2) * 0.0022 * amp, this.smoothYaw, this.roll + Math.sin(this.step) * 0.0028 * amp);
    c.quaternion.setFromEuler(this.euler);
    const fov = this.verticalFov(settings.fieldOfView + this.kick);
    if (Math.abs(fov - c.fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
    c.getWorldDirection(this.forward);
  }

  /** On a phone held upright, keep enough of the view sideways. */
  verticalFov(fov: number): number {
    const aspect = this.camera.aspect;
    if (aspect >= 1) return fov;
    const h = MathUtils.degToRad(fov * 0.82);
    return Math.min(100, MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / Math.max(aspect, 0.55))));
  }
}
