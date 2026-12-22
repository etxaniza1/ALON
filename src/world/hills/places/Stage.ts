import type { Collider } from '@dimforge/rapier3d-compat';
import { Group, Mesh, Vector3, type BufferGeometry, type MeshLambertMaterial } from 'three';
import type { AssetLoader } from '../../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../../audio/AudioEngine.ts';
import type { QualityProfile } from '../../../config/quality.ts';
import type { EventBus } from '../../../core/EventBus.ts';
import type { InteractionSystem } from '../../../interactions/InteractionSystem.ts';
import type { Station } from '../../../interactions/Station.ts';
import type { PhysicsWorld } from '../../../physics/PhysicsWorld.ts';
import { nearestImage, type HeightField } from '../HeightField.ts';
import { PLACES, groundOf, type PlaceId } from './layout.ts';

export interface StageServices {
  assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; field: HeightField; quality: QualityProfile;
}

/** What every place is built with: models on levelled ground, colliders, and things to use. */
export class Stage {
  readonly group = new Group();
  readonly stations = new Map<string, Station>();
  readonly material: MeshLambertMaterial;
  readonly s: StageServices;
  private readonly homes: { node: Group; x: number; z: number }[] = [];

  constructor(s: StageServices, material: MeshLambertMaterial) {
    this.s = s;
    this.material = material;
  }

  /** An empty group standing on the ground of a place. */
  at(id: PlaceId, dx = 0, dz = 0, yaw = 0): Group {
    const p = PLACES[id], height = (x: number, z: number): number => this.s.field.height(x, z);
    return this.stand(p.x + dx, dx || dz ? height(p.x + dx, p.z + dz) : groundOf(id, height), p.z + dz, yaw);
  }

  stand(x: number, y: number, z: number, yaw = 0): Group {
    const node = new Group();
    node.position.set(x, y, z);
    node.rotation.y = yaw;
    this.group.add(node);
    node.updateMatrixWorld(true);
    this.homes.push({ node, x, z });
    return node;
  }

  part(parent: Group, name: string): Mesh {
    const m = this.s.assets.mesh('places', name).clone();
    m.material = this.material;
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    m.updateWorldMatrix(true, false);
    return m;
  }

  /** Give a placed mesh its exact shape in the physics. */
  solid(m: Mesh): Collider {
    const g = (m.geometry as BufferGeometry).clone().applyMatrix4(m.matrixWorld);
    const c = this.s.physics.addMesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array));
    g.dispose();
    return c;
  }

  /** Both seen and touched. */
  build(parent: Group, ...names: string[]): Mesh[] {
    return names.map((n) => { const m = this.part(parent, n); this.solid(m); return m; });
  }

  point(parent: Group, x: number, y: number, z: number): Vector3 {
    return parent.localToWorld(new Vector3(x, y, z));
  }

  station(s: Station): Station {
    this.stations.set(s.id, s);
    this.s.interactions.add(s);
    return s;
  }

  /** The world repeats: draw each thing where it is nearest. */
  update(player: Vector3): void {
    for (const h of this.homes) {
      h.node.position.x = nearestImage(h.x, player.x);
      h.node.position.z = nearestImage(h.z, player.z);
    }
  }
}
