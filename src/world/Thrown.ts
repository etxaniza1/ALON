import type { RigidBody } from '@dimforge/rapier3d-compat';
import { Color, Group, Quaternion, Vector3, type Mesh, type Scene } from 'three';
import type { AssetLoader } from '../assets/AssetLoader.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import { CONFIG } from '../config/gameConfig.ts';
import type { Observer } from '../entities/Entity.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { createToolMaterial } from '../rendering/toolMaterial.ts';
import type { Loose } from './returns.ts';
import type { Zone } from './Zone.ts';

type Box = { at: readonly [number, number, number]; half: readonly [number, number, number] };
const T = CONFIG.giveBack;

/** What each is like to the touch: its middle above where it stands, the boxes it is made of about that, and its weight. */
const CHAIR = { middle: 0.45, weight: 5, boxes: [{ at: [0, -0.22, 0], half: [0.2, 0.23, 0.2] }, { at: [0, 0.24, -0.19], half: [0.19, 0.24, 0.03] }] as readonly Box[], sound: 'clatter' as const, rate: 1 };
const LIKE: Record<Loose, { middle: number; weight: number; boxes: readonly Box[]; sound: 'clatter' | 'knock'; rate: number }> = {
  back_chair: CHAIR, back_blue_chair: CHAIR, school_chair: { ...CHAIR, middle: 0.42, rate: 1.15 },
  back_ball: { middle: 0, weight: 0.6, boxes: [{ at: [0, 0, 0], half: [0.1, 0.1, 0.1] }], sound: 'knock', rate: 0.8 },
  back_clock: { middle: 0.21, weight: 3, boxes: [{ at: [0, 0, 0], half: [0.25, 0.2, 0.08] }], sound: 'clatter', rate: 1.3 },
};

interface One { group: Group; body: RigidBody; light: Color; like: (typeof LIKE)[Loose]; age: number; unseen: number; quiet: number; before: Vector3 }

/**
 * What the mirror has given back. It is the reflection that leaves it, so every copy is the wrong way
 * round, and none of them stays for long once nobody is looking.
 */
export class Thrown {
  readonly all: One[] = [];
  private readonly s: { scene: Scene; assets: AssetLoader; physics: PhysicsWorld; audio: AudioEngine };
  private readonly p = new Vector3();

  constructor(s: Thrown['s']) { this.s = s; }

  toss(what: Loose, from: Vector3, forward: Vector3, zone: Zone): void {
    const { physics, scene, assets } = this.s, like = LIKE[what], group = new Group(), light = new Color(), mesh: Mesh = assets.mesh('bag', what).clone();
    mesh.material = createToolMaterial(light);
    mesh.castShadow = true;
    mesh.scale.x = -1;
    mesh.position.y = -like.middle;
    group.add(mesh);
    const level = Math.hypot(forward.x, forward.z) || 1, wall = physics.ahead(from.x, from.y - 0.1, from.z, forward.x / level, forward.z / level, 1.4) ?? 1.4;
    // Out of the glass in front of them, and not into the wall behind that.
    this.p.copy(from).addScaledVector(forward, Math.max(0.15, Math.min(0.75, wall - 0.35)));
    this.p.y -= 0.12;
    group.position.copy(this.p);
    group.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(forward.x, forward.z));
    const body = physics.addLoose(this.p, group.quaternion, like.boxes, like.weight), { speed, up, spin } = T.throw;
    body.setLinvel({ x: forward.x * speed, y: forward.y * speed + up, z: forward.z * speed }, true);
    // Over and over, as anything thrown with one hand.
    body.setAngvel({ x: (forward.z / level) * spin, y: spin * 0.3, z: (-forward.x / level) * spin }, true);
    zone.lightAt(this.p, light);
    scene.add(group);
    this.all.push({ group, body, light, like, age: 0, unseen: 0, quiet: 0.1, before: new Vector3().copy(body.linvel() as Vector3) });
    if (this.all.length > T.throw.most) this.drop(this.all[0]!);
  }

  private drop(one: One): void {
    this.s.physics.removeBody(one.body);
    one.group.removeFromParent();
    one.group.traverse((o) => ((o as Mesh).material as { dispose(): void } | undefined)?.dispose());
    this.all.splice(this.all.indexOf(one), 1);
  }

  clear(): void { while (this.all.length) this.drop(this.all[0]!); }

  update(dt: number, zone: Zone, observer: Observer): void {
    for (const one of [...this.all]) {
      const { body, group, before, like } = one, at = body.translation(), v = body.linvel(), hit = Math.hypot(v.x - before.x, v.y - before.y, v.z - before.z) - 9.81 * dt;
      group.position.copy(at as Vector3);
      group.quaternion.copy(body.rotation() as Quaternion);
      one.age += dt;
      one.quiet -= dt;
      if (hit > 0.9 && one.quiet <= 0) {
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
