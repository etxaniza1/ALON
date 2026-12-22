import { Group, Mesh, type Object3D } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import { angleDelta, clamp, damp } from '../../core/math.ts';
import { createFigureMaterial } from '../../rendering/materials.ts';

const PARTS = ['body', 'head', 'arm_l', 'arm_r', 'leg_l', 'leg_r'] as const;
type Part = (typeof PARTS)[number];

/** The body of the far figure, posed by hand every frame. It knows how to stand, look, and walk away. */
export class Figure {
  readonly root = new Group();
  /** 0 arm down, 1 arm up. */
  wave = 0;
  headTurn = 0;
  headTilt = 0;
  walk = 0;
  private stride = 0;
  private time = Math.random() * 100;
  private readonly parts = {} as Record<Part, Object3D>;

  constructor(assets: AssetLoader, layer = 0) {
    const material = createFigureMaterial();
    for (const name of PARTS) {
      const m = assets.mesh('distant', name).clone() as Mesh;
      m.material = material;
      m.castShadow = layer === 0;
      m.layers.set(layer);
      this.parts[name] = m;
      this.root.add(m);
    }
    this.root.visible = false;
  }

  place(x: number, y: number, z: number, yaw: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, yaw, 0);
  }

  /** Turn the head towards a world point, no further than a neck should. Then a little further. */
  lookAt(x: number, z: number, dt: number): void {
    const want = Math.atan2(x - this.root.position.x, z - this.root.position.z);
    this.headTurn = damp(this.headTurn, clamp(angleDelta(this.root.rotation.y, want), -1.9, 1.9), 0.8, dt);
  }

  update(dt: number): void {
    this.time += dt;
    this.stride += dt * this.walk * 2.6;
    const s = Math.sin(this.stride) * Math.min(1, this.walk), t = this.time, p = this.parts;
    p.leg_l.rotation.x = s * 0.5;
    p.leg_r.rotation.x = -s * 0.5;
    p.body.rotation.z = Math.sin(t * 0.43) * 0.012 + s * 0.025;
    p.head.rotation.set(0.05 + Math.sin(t * 0.31) * 0.015, this.headTurn, this.headTilt);
    p.arm_l.rotation.set(-s * 0.12, 0, Math.sin(t * 0.37) * 0.012);
    // The raised arm stops short of a wave, and does not move once it is up.
    p.arm_r.rotation.set(s * 0.12, 0, this.wave * 2.55 - Math.sin(t * 0.41) * 0.012 * (1 - this.wave));
  }
}
