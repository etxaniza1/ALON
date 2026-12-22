import type { Collider } from '@dimforge/rapier3d-compat';
import { Group, Mesh, Vector3, type Material } from 'three';
import type { AssetLoader } from '../../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../../audio/AudioEngine.ts';
import type { StringId } from '../../../config/strings.ts';
import { damp } from '../../../core/math.ts';
import type { Interactable } from '../../../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../../../physics/PhysicsWorld.ts';

const SWING = 1.75;

/** A white door in its frame, with the same hill on both sides. Walking through it is another matter. */
export class WhiteDoor implements Interactable {
  readonly group = new Group();
  readonly position = new Vector3();
  readonly size = 0.5;
  /** Someone has just stepped through. */
  onCross: () => void = () => {};
  private readonly leaf: Mesh;
  private readonly leafBox: Collider;
  private readonly posts: Collider[];
  private readonly audio: AudioEngine;
  private target = 0;
  private amount = 0;
  private side = 0;

  constructor(assets: AssetLoader, material: Material, physics: PhysicsWorld, audio: AudioEngine) {
    this.audio = audio;
    const part = (name: string): Mesh => {
      const m = assets.mesh('places', name).clone();
      m.material = material;
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      return m;
    };
    part('white_frame');
    this.leaf = part('white_leaf');
    this.leafBox = physics.addBox(0, -50, 0, 0.58, 1.02, 0.09);
    this.posts = [physics.addBox(0, -50, 0, 0.11, 1.1, 0.12), physics.addBox(0, -50, 0, 0.11, 1.1, 0.12)];
    this.hide();
  }

  get present(): boolean { return this.group.visible; }
  get isOpen(): boolean { return this.target === 1; }

  place(x: number, y: number, z: number, yaw: number): void {
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
    this.group.visible = true;
    this.position.set(x, y + 1.1, z);
    this.shut();
    const q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
    this.leafBox.setTranslation({ x, y: y + 1.02, z });
    this.leafBox.setRotation(q);
    this.posts.forEach((p, i) => {
      const o = i ? 0.7 : -0.7;
      p.setTranslation({ x: x + Math.cos(yaw) * o, y: y + 1.1, z: z - Math.sin(yaw) * o });
      p.setRotation(q);
      p.setEnabled(true);
    });
  }

  hide(): void {
    this.group.visible = false;
    this.leafBox.setEnabled(false);
    for (const p of this.posts) p.setEnabled(false);
  }

  shut(): void {
    this.target = this.amount = 0;
    this.leaf.rotation.y = 0;
    this.leafBox.setEnabled(this.group.visible);
    this.side = 0;
  }

  label(): StringId | null { return this.present ? (this.isOpen ? 'close' : 'open') : null; }

  use(): void {
    this.target = this.isOpen ? 0 : 1;
    this.leafBox.setEnabled(!this.isOpen);
    this.audio.play(this.isOpen ? 'door_open' : 'door_close', { position: this.position, near: 2.4, volume: 0.7, echo: 0.3 });
  }

  update(dt: number, player: Vector3): void {
    if (!this.present) return;
    this.amount = damp(this.amount, this.target, 2.6, dt);
    this.leaf.rotation.y = this.amount * SWING;
    const g = this.group.position, a = this.group.rotation.y, dx = player.x - g.x, dz = player.z - g.z;
    const x = Math.cos(a) * dx - Math.sin(a) * dz, z = Math.sin(a) * dx + Math.cos(a) * dz;
    const side = Math.abs(x) < 0.62 && Math.abs(z) < 1 && Math.abs(player.y - g.y) < 1 ? Math.sign(z) : 0;
    if (this.side !== 0 && side === -this.side && this.amount > 0.4) this.onCross();
    this.side = side;
  }
}
