import type { RigidBody } from '@dimforge/rapier3d-compat';
import { Color, Group, Quaternion, Vector3, type Mesh, type Scene } from 'three';
import type { AssetLoader } from '../assets/AssetLoader.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import { CONFIG } from '../config/gameConfig.ts';
import type { Observer } from '../entities/Entity.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { createToolMaterial } from '../rendering/toolMaterial.ts';
import type { Zone } from './Zone.ts';

/** What can be thrown, by the name of its model in `bag.glb`; that of the hall is the one of the school, years later. */
export type Loose = 'back_chair' | 'back_blue_chair' | 'back_ball' | 'back_clock' | 'school_chair' | 'hall_chair' | 'steel_ball' | 'sun_ray';
type Box = { at: readonly [number, number, number]; half: readonly [number, number, number] };
const T = CONFIG.rebound;

/** What each is like to the touch: its middle above where it stands, the boxes it is made of about that, and its weight. */
const CHAIR = { middle: 0.45, weight: 5, boxes: [{ at: [0, -0.22, 0], half: [0.2, 0.23, 0.2] }, { at: [0, 0.24, -0.19], half: [0.19, 0.24, 0.03] }] as readonly Box[], sound: 'clatter' as const, rate: 1 };
const LIKE: Record<Loose, { middle: number; weight: number; boxes: readonly Box[]; sound: 'clatter' | 'knock' | 'clank'; rate: number }> = {
  back_chair: CHAIR, back_blue_chair: CHAIR, school_chair: { ...CHAIR, middle: 0.42, rate: 1.15 }, hall_chair: { ...CHAIR, middle: 0.42, rate: 0.95 },
  back_ball: { middle: 0, weight: 0.6, boxes: [{ at: [0, 0, 0], half: [0.1, 0.1, 0.1] }], sound: 'knock', rate: 0.8 },
  back_clock: { middle: 0.21, weight: 3, boxes: [{ at: [0, 0, 0], half: [0.25, 0.2, 0.08] }], sound: 'clatter', rate: 1.3 },
  steel_ball: { middle: 0, weight: 1.4, boxes: [{ at: [0, 0, 0], half: [0.045, 0.045, 0.045] }], sound: 'clank', rate: 1 },
  sun_ray: { middle: 0, weight: 1.2, boxes: [{ at: [0, 0, 0], half: [0.09, 0.09, 0.09] }], sound: 'knock', rate: 1.5 },
};

interface One { what: Loose; group: Group; mesh: Mesh; body: RigidBody; light: Color; like: (typeof LIKE)[Loose]; by: Thrower | null; /** Given back already. */ back: boolean; age: number; /** How fast it was thrown. */ speed: number; /** And how fast it goes back, and for how much longer it goes after them. */ pace: number; homes: number; unseen: number; quiet: number; before: Vector3 }

/** Whoever throws things: where the middle of them is, and what happens when one comes back to them. */
export interface Thrower { readonly position: Vector3; /** They do not stay where they were when it is sent back. */ readonly moves?: boolean; struck(what: Loose): void | 'caught' | 'batted'; /** It has been given back, and is there in so many seconds. What `struck` says then is what becomes of it: it is in their hand, or on its way again. */ returned?(what: Loose, seconds: number): void; /** Or when it has come down on something without having been given back. */ landed?(what: Loose, at: Vector3): void }
/** What the player holds up against them, if it is up: where from and which way, and what it does when something meets it. */
export interface Guard { readonly up: boolean; readonly eye: Vector3; readonly forward: Vector3; meet(): void }

/**
 * Things in the air, thrown by somebody. With that up in front of them they go back, the wrong way
 * round, as a card that is turned over, to whoever threw them. Blows are not thrown, and it is no use against them.
 */
export class Thrown {
  readonly all: One[] = [];
  /** What does not come in `bag.glb`. */
  private readonly own = new Map<Loose, Mesh>();
  private readonly s: { scene: Scene; assets: AssetLoader; physics: PhysicsWorld; audio: AudioEngine };
  private readonly p = new Vector3();
  private readonly way = new Vector3();

  constructor(s: Thrown['s']) { this.s = s; }

  /** Something of somebody's own that can be thrown. */
  bring(what: Loose, mesh: Mesh): void { this.own.set(what, mesh); }

  /** From one point so that it falls on another, at about so many metres a second. Where it is, from then on. */
  toss(what: Loose, from: Vector3, to: Vector3, speed: number, zone: Zone, by: Thrower | null): Vector3 {
    const { physics, scene, assets } = this.s, like = LIKE[what], group = new Group(), light = new Color(), mine = this.own.get(what), mesh: Mesh = (mine ?? assets.mesh('bag', what === 'hall_chair' ? 'school_chair' : what)).clone();
    if (!mine) mesh.material = createToolMaterial(light, undefined, what === 'hall_chair');
    mesh.castShadow = true;
    mesh.position.y = -like.middle;
    group.add(mesh);
    group.position.copy(from);
    group.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(to.x - from.x, to.z - from.z));
    zone.lightAt(from, light);
    scene.add(group);
    const one: One = { what, group, mesh, body: physics.addLoose(from, group.quaternion, like.boxes, like.weight), light, like, by, back: false, age: 0, speed, unseen: 0, quiet: 0.1, before: new Vector3(), pace: speed, homes: 0 };
    this.send(one, to, speed);
    this.all.push(one);
    if (this.all.length > T.most) this.drop(this.all[0]!);
    return group.position;
  }

  /** Over and over, and as much upwards as it is going to fall on the way. */
  private send(one: One, to: Vector3, speed: number): number {
    const { way } = this, { body, before } = one;
    way.copy(to).sub(body.translation() as Vector3);
    const takes = Math.max(0.05, way.length() / speed), level = Math.hypot(way.x, way.z) || 1;
    before.copy(way).multiplyScalar((1 + 0.075 * takes) / takes);
    before.y += (9.81 / 2) * takes;
    body.setLinvel(before, true);
    body.setAngvel({ x: (way.z / level) * 5, y: 1.5, z: (-way.x / level) * 5 }, true);
    return takes;
  }

  /** Coming at them, near enough, and from where that is. */
  private meets(one: One, guard: Guard): boolean {
    if (!guard.up || one.back) return false;
    const v = one.body.linvel(), speed = Math.hypot(v.x, v.y, v.z), { way } = this;
    way.copy(one.group.position).sub(guard.eye);
    way.y += 0.25;
    const far = way.length();
    if (speed < T.fast || far > T.near || way.x * v.x + way.z * v.z >= 0) return false;
    return way.x * guard.forward.x + way.z * guard.forward.z > Math.cos((T.side * Math.PI) / 180) * Math.hypot(way.x, way.z) * Math.hypot(guard.forward.x, guard.forward.z);
  }

  private giveBack(one: One, guard: Guard): void {
    const v = one.body.linvel(), speed = Math.max(T.least, Math.hypot(v.x, v.y, v.z) * T.harder);
    one.back = true;
    one.age = 0;
    one.mesh.scale.x = -1;
    // Nobody threw it: it only goes back where it came from.
    const takes = this.send(one, one.by?.position ?? this.p.copy(one.group.position).addScaledVector(v as Vector3, -0.6), speed);
    one.pace = speed; one.homes = takes + 0.4;
    one.by?.returned?.(one.what, takes);
    guard.meet();
  }

  private drop(one: One): void {
    this.s.physics.removeBody(one.body);
    one.group.removeFromParent();
    if (!this.own.has(one.what)) one.group.traverse((o) => ((o as Mesh).material as { dispose(): void } | undefined)?.dispose());
    this.all.splice(this.all.indexOf(one), 1);
  }

  clear(): void { while (this.all.length) this.drop(this.all[0]!); }

  update(dt: number, zone: Zone, observer: Observer, guard: Guard): void {
    for (const one of [...this.all]) {
      const { body, group, before, like } = one, at = body.translation(), v = body.linvel(), hit = Math.hypot(v.x - before.x, v.y - before.y, v.z - before.z) - 9.81 * dt;
      group.position.copy(at as Vector3);
      group.quaternion.copy(body.rotation() as Quaternion);
      one.age += dt;
      if (this.meets(one, guard)) { this.giveBack(one, guard); continue; }
      if (one.back && one.by && group.position.distanceTo(one.by.position) < T.hit) {
        const { by } = one, then = by.struck(one.what);
        if (then === 'caught') { this.drop(one); continue; }
        // From hand to hand, and harder each time.
        if (then === 'batted') { one.back = false; one.age = 0; one.mesh.scale.x = 1; this.send(one, this.p.copy(guard.eye).setY(guard.eye.y - 0.25), (one.speed *= T.harder)); continue; }
        one.by = null;
      }
      // Whoever goes from side to side is still who it is going back to.
      if (one.back && one.homes > 0 && one.by?.moves) { one.homes -= dt; if (hit > 0.9) one.homes = 0; else this.send(one, one.by.position, one.pace); }
      one.quiet -= dt;
      if (hit > 0.9 && one.quiet <= 0) {
        if (!one.back && one.by) { const { by } = one; one.by = null; one.back = true; by.landed?.(one.what, group.position); }
        one.quiet = 0.13;
        this.s.audio.play(like.sound, { bus: zone.enclosure(group.position) > 0.5 ? 'indoor' : 'outdoor', group: 'effects', position: group.position, volume: Math.min(1, hit / 6), rate: like.rate, near: 2, echo: 0.5 });
      }
      before.copy(v as Vector3);
      zone.lightAt(group.position, this.colour);
      one.light.lerp(this.colour, 1 - Math.exp(-6 * dt));
      one.unseen = observer.sees(group.position) ? 0 : one.unseen + dt;
      if ((one.age > T.fades.after && one.unseen > T.fades.unseen) || at.y < zone.floorAt(at.x, at.z) - 12) this.drop(one);
    }
  }
  private readonly colour = new Color();
}
