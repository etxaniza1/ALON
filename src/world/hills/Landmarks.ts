import { Group, Mesh, Vector3, type BufferGeometry, type MeshLambertMaterial } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { createPropMaterial } from '../../rendering/materials.ts';
import { MAX_BLOBS, SUN_DIRECTION, shared } from '../../rendering/shared.ts';
import { nearestImage, type HeightField } from './HeightField.ts';

interface Placement { parts: string[]; x: number; z: number; yaw: number; scale?: number; sink?: number; shadow: number; collide: 'mesh' | 'trunk' }

/** Where everything stands. Sparse on purpose: each thing should be found, not passed. */
const LAYOUT: Placement[] = [
  { parts: ['swing_frame', 'swing_seat_a', 'swing_seat_b'], x: 104, z: 52, yaw: 0.5, shadow: 1.6, collide: 'mesh' },
  { parts: ['slide'], x: -132, z: 34, yaw: 2.2, shadow: 1.3, collide: 'mesh' },
  { parts: ['doorway'], x: 38, z: -188, yaw: 0.35, shadow: 0.8, collide: 'mesh' },
  { parts: ['ring'], x: -238, z: -150, yaw: 0.9, scale: 2.1, sink: 1.7, shadow: 4.4, collide: 'mesh' },
  { parts: ['fence'], x: -48, z: 176, yaw: 0.3, shadow: 1, collide: 'mesh' },
  { parts: ['tree_a'], x: 47, z: 34, yaw: 0, shadow: 2, collide: 'trunk' },
  { parts: ['tree_b'], x: 53, z: 27, yaw: 2, shadow: 1.5, collide: 'trunk' },
  { parts: ['tree_c'], x: -58, z: 61, yaw: 1, shadow: 1.8, collide: 'trunk' },
  { parts: ['tree_a'], x: 172, z: -76, yaw: 4, scale: 1.15, shadow: 2.2, collide: 'trunk' },
  { parts: ['tree_b'], x: 179, z: -70, yaw: 1, shadow: 1.5, collide: 'trunk' },
  { parts: ['tree_c'], x: 168, z: -68, yaw: 3, shadow: 1.8, collide: 'trunk' },
  { parts: ['tree_a'], x: -108, z: -152, yaw: 2, shadow: 2, collide: 'trunk' },
  { parts: ['tree_c'], x: -196, z: 142, yaw: 5, scale: 1.3, shadow: 2.4, collide: 'trunk' },
  { parts: ['tree_b'], x: 92, z: 236, yaw: 5, shadow: 1.5, collide: 'trunk' },
  { parts: ['tree_a'], x: 100, z: 243, yaw: 3, scale: 0.9, shadow: 1.8, collide: 'trunk' },
];

/** The objects standing about in the hills. */
export class Landmarks {
  readonly group = new Group();
  readonly swing = new Vector3();
  private readonly placed: { node: Group; home: Placement }[] = [];
  private readonly seats: Mesh[] = [];
  private readonly material: MeshLambertMaterial = createPropMaterial();
  private readonly audio: AudioEngine;
  private swingTime = 0;
  private swingEnergy = 0;
  private lastSide = 0;

  constructor(assets: AssetLoader, physics: PhysicsWorld, audio: AudioEngine, field: HeightField) {
    this.audio = audio;
    LAYOUT.forEach((p, i) => {
      const node = new Group(), y = field.height(p.x, p.z) - (p.sink ?? 0), s = p.scale ?? 1;
      node.position.set(p.x, y, p.z);
      node.rotation.y = p.yaw;
      node.scale.setScalar(s);
      for (const name of p.parts) {
        const m = assets.mesh('landmarks', name).clone();
        m.material = this.material;
        m.castShadow = m.receiveShadow = true;
        node.add(m);
        if (name.startsWith('swing_seat')) this.seats.push(m);
      }
      this.group.add(node);
      node.updateMatrixWorld(true);
      this.placed.push({ node, home: p });
      if (p.collide === 'trunk') physics.addCylinder(p.x, y + 1.2, p.z, 1.5, 0.24 * s);
      else {
        const m = node.children[0] as Mesh<BufferGeometry>;
        const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
        physics.addMesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array));
        g.dispose();
      }
      if (i < MAX_BLOBS) {
        // Far shadow: thrown away from the sun by about half the object's height.
        const lift = p.shadow * 1.1;
        shared.uBlobs.value[i]!.set(p.x - SUN_DIRECTION.x * lift, p.z - SUN_DIRECTION.z * lift, p.shadow * 1.15, 0.6);
      }
    });
    this.swing.copy(this.placed[0]!.node.position);
  }

  /** Something gives the empty swing a push. */
  push(energy: number): void {
    this.swingEnergy = Math.max(this.swingEnergy, energy);
  }

  update(dt: number, player: Vector3, wind: number): void {
    for (const { node, home } of this.placed) {
      node.position.x = nearestImage(home.x, player.x);
      node.position.z = nearestImage(home.z, player.z);
    }
    this.swingTime += dt;
    this.swingEnergy *= Math.exp(-dt / 16);
    const w = 2.05, breeze = 0.035 * wind;
    const a = Math.sin(this.swingTime * w) * (breeze + this.swingEnergy), b = Math.sin(this.swingTime * w * 0.97 + 1.2) * breeze;
    if (this.seats[0]) this.seats[0].rotation.x = a;
    if (this.seats[1]) this.seats[1].rotation.x = b;
    const side = Math.sign(Math.cos(this.swingTime * w));
    if (side !== this.lastSide && this.swingEnergy > 0.06)
      this.audio.play('far_metal', { position: { x: this.swing.x, y: this.swing.y + 2.4, z: this.swing.z }, near: 5, volume: Math.min(0.5, this.swingEnergy * 1.4), rate: 1.5 + Math.random() * 0.15, echo: 0.3 });
    this.lastSide = side;
  }
}
