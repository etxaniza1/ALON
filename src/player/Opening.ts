import { Euler, type PerspectiveCamera } from 'three';
import { START } from '../world/hills/HeightField.ts';
import type { HeightField } from '../world/hills/HeightField.ts';
import { lerp, smoothstep } from '../core/math.ts';

type Keys = readonly (readonly [number, number, number, number, number])[];

/** Keyframes: seconds, eye height above the ground, pitch, yaw offset, roll. */
const KEYS: Keys = [
  [0, 0.2, 1.12, 0.35, 0.16],
  [5.6, 0.2, 1.12, 0.35, 0.16],
  [9.2, 0.21, 0.92, -0.16, -0.06],
  [10.4, 0.24, 0.72, -0.12, -0.04],
  [12.9, 0.78, 0.02, 0.1, 0.05],
  [14.3, 0.82, -0.05, 0.06, 0.0],
  [16.6, 1.6, -0.72, 0.0, -0.02],
  [18.0, 1.6, -0.86, -0.01, 0],
  [20.2, 1.6, -0.03, 0, 0],
];

/** How far behind the letter's reader the head is: that of a body lying on its back, sitting up, leaning forward and rising. */
const BACK: readonly (readonly [number, number])[] = [
  [0, 1.16], [10.2, 1.14], [11.1, 1], [11.8, 0.81], [12.5, 0.6], [12.9, 0.56], [14.2, 0.54], [14.7, 0.2], [14.95, -0.02], [15.2, -0.21], [15.5, -0.32], [16.05, -0.38], [16.3, -0.26], [16.6, -0.12], [17, 0], [20.2, 0],
];

/** How much higher than the keyframes the eyes are lying down and sitting up: without it the chest comes up through them. */
const LIFT: readonly (readonly [number, number])[] = [[0, 0.09], [10.2, 0.09], [10.7, 0.13], [11.1, 0.2], [11.5, 0.19], [11.9, 0.17], [12.3, 0.1], [12.8, 0.045], [13.5, 0], [20.2, 0]];

/** How open the eyes are over time: a first attempt, a second, then awake. */
const LIDS: readonly (readonly [number, number])[] = [[0, 0], [4.6, 0], [5.3, 0.3], [5.8, 0.05], [6.5, 0], [7.4, 0.62], [7.75, 0.5], [8.5, 1], [10.1, 1], [10.2, 0.1], [10.4, 1]];

export const START_YAW = Math.atan2(START.x, START.z);
/** The letter lies just in front of the feet. */
export const LETTER_SPOT = { x: START.x - Math.sin(START_YAW) * 0.95, z: START.z - Math.cos(START_YAW) * 0.95 };

/** One of those at a time, with its corners rounded. */
const along = (keys: readonly (readonly [number, number])[], time: number): number => {
  let sum = 0;
  for (let s = -2; s <= 2; s++) {
    const t = Math.max(0, time + s * 0.12);
    let i = 1;
    while (i < keys.length - 1 && t > keys[i]![0]) i++;
    const [t0, b0] = keys[i - 1]!, [t1, b1] = keys[i]!;
    sum += lerp(b0, b1, Math.min(1, (t - t0) / (t1 - t0)));
  }
  return sum / 5;
};

/** Between the last of these that is past and the next. */
export const lidsAt = (lids: readonly (readonly [number, number])[], time: number): number => {
  for (let i = 1; i < lids.length; i++) {
    const [t1, v1] = lids[i]!, [t0, v0] = lids[i - 1]!;
    if (time < t1) return lerp(v0, v1, smoothstep(t0, t1, time));
  }
  return 1;
};

const euler = new Euler(0, 0, 0, 'YXZ');
/** The eyes of somebody who gets up from lying on their back, to stand at `x`, `z` facing `yaw`. The body has its own way of doing it, and these go with it. */
export const getUp = (camera: PerspectiveCamera, keys: Keys, time: number, x: number, z: number, yaw: number, ground: (x: number, z: number) => number): void => {
  let i = 1;
  while (i < keys.length - 1 && time > keys[i]![0]) i++;
  const a = keys[i - 1]!, b = keys[i]!, k = smoothstep(a[0], b[0], time), breath = Math.sin(time * 1.5) * 0.004, back = along(BACK, time);
  const at = { x: x + Math.sin(yaw) * back, z: z + Math.cos(yaw) * back };
  camera.position.set(at.x, ground(at.x, at.z) + lerp(a[1], b[1], k) + along(LIFT, time) + breath, at.z);
  euler.set(lerp(a[2], b[2], k) + breath, yaw + lerp(a[3], b[3], k), lerp(a[4], b[4], k));
  camera.quaternion.setFromEuler(euler);
  camera.updateMatrixWorld();
};

/** Waking up. Drives the camera until the player is standing, then hands over. */
export class Opening {
  time = 0;
  readonly duration = KEYS[KEYS.length - 1]![0];
  private readonly field: HeightField;

  constructor(field: HeightField) {
    this.field = field;
  }

  get done(): boolean {
    return this.time >= this.duration;
  }

  skip(): void {
    this.time = Math.max(this.time, this.duration);
  }

  get eyelids(): number { return lidsAt(LIDS, this.time); }

  update(dt: number, camera: PerspectiveCamera): void {
    this.time += dt;
    getUp(camera, KEYS, this.time, START.x, START.z, START_YAW, (x, z) => this.field.height(x, z));
  }
}
