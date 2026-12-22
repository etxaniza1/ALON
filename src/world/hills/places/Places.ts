import { Color, Mesh, Vector3, type Texture } from 'three';
import type { StringId } from '../../../config/strings.ts';
import { smoothstep } from '../../../core/math.ts';
import type { Rng } from '../../../core/rng.ts';
import type { Traces } from '../../../contamination/Contamination.ts';
import { Station, seat } from '../../../interactions/Station.ts';
import { createPropMaterial } from '../../../rendering/materials.ts';
import { SUN_DIRECTION, shared } from '../../../rendering/shared.ts';
import type { Voice } from '../../../audio/AudioEngine.ts';
import type { Surface } from '../../Zone.ts';
import type { Landmarks } from '../Landmarks.ts';
import { SITE } from '../site.ts';
import { Television } from '../Television.ts';
import { Chairs } from './Chairs.ts';
import { Flowers } from './Flowers.ts';
import { PLACES, PLACE_IDS, POND, TUNNEL, soil, type PlaceId } from './layout.ts';
import { Pond } from './Pond.ts';
import type { HorrorSight } from './sight.ts';
import { Stage, type StageServices } from './Stage.ts';
import { WhiteDoor } from './WhiteDoor.ts';
import { YellowHouse } from './YellowHouse.ts';

/** Length of the ropes of the big swing, and of the ones in the park. */
const ROPE = 5.45;

/** Shadows seen from far off: offset from the place, radius. */
const FAR_SHADOWS: readonly (readonly [PlaceId, number, number, number, number])[] = [
  ['tree', 0, 0, 7.5, 9], ['bus', 0, 0, 2.6, 1.5], ['yellow', 0, 0, 4.6, 2], ['tower', 0, 0, 3, 7], ['door', 0, 0, 0.9, 1.2], ['tv', 0, 0, 0.7, 0.5],
];

/** The places of The Hills, and what can be done in each. */
export class Places {
  readonly stage: Stage;
  readonly yellow: YellowHouse;
  readonly pond: Pond;
  readonly flowers: Flowers;
  readonly chairs: Chairs;
  readonly television: Television;
  /** The one on the hill, and the one that is wherever it is. */
  readonly door: WhiteDoor;
  readonly wandering: WhiteDoor;
  /** Middle of the tunnel, at ear height. */
  readonly tunnel: Vector3;
  /** Where its floor is. */
  readonly tunnelFloor: Vector3;
  readonly treeSwing = new Vector3();
  readonly bus: Vector3;
  private readonly swing: Mesh;
  private readonly roundabout: Mesh;
  private readonly seesaw: Mesh;
  private readonly swingEye = new Vector3();
  private swingAngle = 0;
  private swingSpeed = 0;
  private swingTarget = 0;
  private spin = 0;
  private tilt = 0.2;
  private tiltTarget = 0.2;

  constructor(s: StageServices, clouds: Texture, landmarks: Landmarks) {
    const stage = (this.stage = new Stage(s, landmarks.material)), { audio, events, interactions, physics, field } = s;

    const tree = stage.at('tree');
    stage.build(tree, 'tree_trunk');
    stage.part(tree, 'tree_crown');
    this.swing = stage.part(tree, 'tree_swing');
    this.treeSwing.copy(stage.point(tree, 4.7, 0.6, 0.45));
    const under = field.height(this.treeSwing.x, this.treeSwing.z);
    stage.station(new Station(events, {
      id: 'tree_swing', label: 'sit', target: this.treeSwing.clone(), size: 0.5, yaw: Math.PI, exit: new Vector3(this.treeSwing.x, under, this.treeSwing.z + 1.1),
      eye: (out) => {
        const p = tree.position, a = this.swingAngle;
        out.copy(this.swingEye.set(p.x + 4.7, p.y + 6 - Math.cos(a) * (ROPE - 0.78), p.z + 0.45 - Math.sin(a) * (ROPE - 0.78)));
      },
    }));

    this.roundabout = stage.build(stage.at('park', -6.2, 3.4), 'roundabout')[0]!;
    this.seesaw = stage.part(stage.at('park', 0.4, -6.4, 0.7), 'seesaw');
    const turn = this.roundabout.getWorldPosition(new Vector3()), rock = this.seesaw.getWorldPosition(new Vector3());
    physics.addCylinder(rock.x, rock.y + 0.3, rock.z, 0.35, 0.3);
    interactions.add({ position: turn.clone().setY(turn.y + 0.8), size: 1.1, label: (): StringId => 'push', use: () => {
      this.spin = Math.min(3.2, this.spin + 1.5);
      audio.play('far_metal', { position: turn, near: 2, volume: 0.35, rate: 1.25, echo: 0.1 });
    } });
    interactions.add({ position: rock.clone().setY(rock.y + 0.6), size: 0.9, label: (): StringId => 'push', use: () => {
      this.tiltTarget = -this.tiltTarget;
      audio.play('far_thud', { position: rock, near: 2, volume: 0.4, rate: 2.2, delay: 0.35 });
      audio.play('far_metal', { position: rock, near: 1.5, volume: 0.2, rate: 1.7 });
    } });

    const bus = stage.at('bus');
    stage.build(bus, 'bus_stop');
    this.bus = stage.point(bus, 0, 1.2, 3.6);
    stage.station(seat(events, 'bus', stage.point(bus, -0.35, 0.54, -0.75), Math.PI, bus.position.y + 0.1, 0.8));

    this.yellow = new YellowHouse(stage);

    const tunnel = stage.at('tunnel');
    stage.build(tunnel, 'tunnel')[0]!.material = createPropMaterial(null, true);
    this.tunnel = stage.point(tunnel, 0, 1.4, 0);
    this.tunnelFloor = stage.point(tunnel, 0, 0, 0);

    const tower = stage.at('tower');
    stage.build(tower, 'tower');
    stage.part(tower, 'tower_stairs');
    const ramp = stage.part(tower, 'tower_ramp');
    ramp.visible = false;
    stage.solid(ramp);
    // Stout enough to keep people off the steep inner end of the treads.
    physics.addCylinder(tower.position.x, tower.position.y + 3.6, tower.position.z, 3.7, 0.44);
    const deck = tower.position.y + 7.2;
    stage.station(new Station(events, {
      id: 'binoculars', label: 'look', target: stage.point(tower, -2.3, 8.56, 0.9), size: 0.3, yaw: Math.PI / 2, zoom: 11,
      exit: stage.point(tower, -2.1, 7.23, 0.35), eye: (out) => { out.set(tower.position.x - 2.5, deck + 1.4, tower.position.z + 0.98); },
    }));

    this.pond = new Pond(clouds, field);
    stage.group.add(this.pond.group);
    this.flowers = new Flowers(stage);
    this.chairs = new Chairs(stage);

    const tv = stage.at('tv');
    stage.build(tv, 'field_tv');
    this.television = new Television(stage.part(tv, 'field_tv_screen'), stage.point(tv, -0.08, 0.62, 0.24), new Color(), audio, s.quality.televisionSize, { bus: 'outdoor', liveByHand: true });
    interactions.add(this.television);

    this.door = this.whiteDoor(s);
    this.wandering = this.whiteDoor(s);
    // From the sofa one sees the set, which is the only thing it can be for.
    stage.station(seat(events, 'sofa', new Vector3(-2.2, SITE.base + SITE.floorY + 0.5, -3.0), Math.PI * 1.25, SITE.base + SITE.floorY, 0.55)).o.exit.set(-1.25, SITE.base + SITE.floorY + 0.05, -2.05);

    const far = shared.uBlobs.value, first = far.findIndex((b) => b.z === 0);
    FAR_SHADOWS.forEach(([id, dx, dz, r, lift], i) => {
      const p = PLACES[id];
      far[first + i]?.set(p.x + dx - SUN_DIRECTION.x * lift, p.z + dz - SUN_DIRECTION.z * lift, r, 0.6);
    });
    this.reset();
  }

  private whiteDoor(s: StageServices): WhiteDoor {
    const d = new WhiteDoor(s.assets, this.stage.material, s.physics, s.audio);
    this.stage.group.add(d.group);
    s.interactions.add(d);
    return d;
  }

  reset(): void {
    this.yellow.reset();
    this.pond.reset();
    this.flowers.reset();
    this.chairs.reset();
    this.television.set(false, false);
    const p = PLACES.door;
    this.door.place(p.x, this.stage.s.field.height(p.x, p.z) + 0.04, p.z, 0.35);
    this.wandering.hide();
    this.swingTarget = this.swingAngle = this.swingSpeed = this.spin = 0;
    this.tilt = this.tiltTarget = 0.2;
  }

  /** Set the big swing going by this much, or stop it dead with 0. */
  rock(amount: number): void {
    this.swingTarget = amount;
    this.swingAngle = amount * 0.8;
    this.swingSpeed = 0;
  }
  get rocking(): number { return this.swingTarget; }

  /** Let what has spread show itself, a piece at a time and never in plain sight. */
  spread(t: Traces, sight: HorrorSight | null): void {
    this.chairs.spread(t.chairs, sight);
    if (this.flowers.rows < t.flowers && (!sight || Math.hypot(sight.eye.x, sight.eye.z - 20) > 42)) this.flowers.setSpread(t.flowers);
  }

  update(dt: number, player: Vector3, wind: number, seated: string | null): void {
    this.stage.update(player);
    this.yellow.update(dt, player);
    this.flowers.update(player);
    this.door.update(dt, player);
    this.wandering.update(dt, player);
    this.television.update(dt);

    // A pendulum kept going by whoever is on it, or by whoever is not.
    const goal = seated === 'tree_swing' ? 0.2 : Math.max(this.swingTarget, 0.018 * wind), energy = this.swingAngle ** 2 + (this.swingSpeed / 1.34) ** 2;
    if (goal > 0) {
      if (energy < 1e-6) this.swingSpeed += 0.01;
      this.swingSpeed += (-1.8 * this.swingAngle + this.swingSpeed * 0.5 * Math.max(-1, Math.min(1, (goal ** 2 - energy) / goal ** 2))) * dt;
      this.swingAngle += this.swingSpeed * dt;
    }
    this.swing.rotation.x = this.swingAngle;

    this.spin *= Math.exp(-dt / 5);
    this.roundabout.rotation.y += this.spin * dt;
    this.tilt += (this.tiltTarget - this.tilt) * Math.min(1, dt * 3.2);
    this.seesaw.rotation.z = this.tilt + 0.2;
  }

  /** The tune in the tunnel. It is the caller's to stop. */
  sing(): Voice {
    return this.stage.s.audio.play('melody', { position: this.tunnel, loop: true, near: 9, volume: 0.5, lowpass: 3200, echo: 0.55, rate: 0.93 });
  }

  /** In the pipe: roofed, but open at both ends. */
  inTunnel(p: Vector3): number {
    const { x, z } = PLACES.tunnel;
    if (Math.abs(p.x - x) > TUNNEL.inner + 0.1 || p.y > this.tunnel.y + 2) return 0;
    return 1 - smoothstep(TUNNEL.half - 3, TUNNEL.half + 0.5, Math.abs(p.z - z));
  }

  enclosure(p: Vector3): number { return Math.max(this.yellow.enclosure(p), this.inTunnel(p) * 0.6); }
  opening(p: Vector3): number { return Math.max(this.yellow.opening(p), this.inTunnel(p) > 0 ? 0.7 : 0); }

  placeAt(p: Vector3): PlaceId | null {
    for (const id of PLACE_IDS) {
      const { x, z, near } = PLACES[id], d = Math.hypot(p.x - x, p.z - z);
      if (id === 'yellow' ? this.yellow.enclosure(p) > 0.5 : id === 'tunnel' ? this.inTunnel(p) > 0.3 : d < near) return id;
    }
    return null;
  }

  surface(p: Vector3): Surface | null {
    const at = (id: PlaceId): [number, number] => [p.x - PLACES[id].x, p.z - PLACES[id].z];
    if (this.yellow.enclosure(p) > 0.3) return 'wood';
    if (this.inTunnel(p) > 0.05) return 'stone';
    const [bx, bz] = at('bus');
    if (Math.abs(bx) < 3.6 && Math.abs(bz) < 2.1) return 'stone';
    const [tx, tz] = at('tower');
    if (Math.hypot(tx, tz) < 3.1 && p.y > this.stage.s.field.height(p.x, p.z) + 0.15) return 'wood';
    const [px, pz] = at('pond');
    if (Math.hypot(px, pz) < POND.edge && p.y < this.pond.level - 0.03) return 'water';
    return soil(p.x, p.z)[1] > 0.5 ? 'sand' : null;
  }

  /** Point the field set's camera at the player from behind, where there is nothing. */
  aim(player: Vector3): void {
    const c = this.television.camera, t = this.television.position, dx = player.x - t.x, dz = player.z - t.z, k = Math.hypot(dx, dz) || 1;
    const x = player.x + (dx / k) * 9 + (dz / k) * 2.5, z = player.z + (dz / k) * 9 - (dx / k) * 2.5;
    c.position.set(x, Math.max(this.stage.s.field.height(x, z) + 1.5, player.y + 2.6), z);
    c.lookAt(player.x, player.y + 0.9, player.z);
    c.updateMatrixWorld();
  }

  /** Photographs for the wall: change them while nobody is near. */
  hang(images: readonly Blob[], rng: Rng): void { void this.yellow.hang(images, rng); }
}
