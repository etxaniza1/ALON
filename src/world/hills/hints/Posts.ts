import { Group, InstancedMesh, Matrix4, Vector3, type BufferGeometry, type Material, type Mesh } from 'three';
import { HINTS } from '../../../config/hills.ts';
import type { PhysicsWorld } from '../../../physics/PhysicsWorld.ts';
import { numeral } from '../../../rendering/lettering.ts';
import { Wires } from '../../../rendering/wire.ts';
import { nearestImage, type HeightField } from '../HeightField.ts';
import { SITE } from '../site.ts';
import { EAVES, POST, POSTS, SPACING, postAt } from './layout.ts';

/** From a post it can be read from about this far. */
const LEGIBLE = 30;
/** So many of them, the nearest, are drawn with everything there is on them, and with their shadows. */
const WHOLE = 5;

/** A line of posts from one side of the world to the other. It comes from somewhere and goes on to somewhere, and gives the house its light on the way. */
export class Posts {
  readonly group = new Group();
  private readonly posts: InstancedMesh;
  private readonly rest: InstancedMesh;
  private readonly wires = new Wires(POSTS * 2 + 2, 0.009, '#1b1c1e');
  private readonly feet: Vector3[];
  private readonly plate = new Group();
  private readonly numbers = new Map<number, Mesh[]>();
  private at = NaN;
  private shown = -1;

  constructor(geometry: BufferGeometry, simple: BufferGeometry, material: Material, physics: PhysicsWorld, field: HeightField) {
    this.feet = Array.from({ length: POSTS }, (_, i) => { const { x, z } = postAt(i); return new Vector3(x, field.height(x, z), z); });
    this.posts = new InstancedMesh(geometry, material, WHOLE);
    this.rest = new InstancedMesh(simple, material, POSTS - WHOLE);
    this.posts.castShadow = this.posts.receiveShadow = true;
    this.posts.frustumCulled = this.rest.frustumCulled = false;
    for (const f of this.feet) physics.addCylinder(f.x, f.y + 3, f.z, 3.2, 0.17);
    this.group.add(this.posts, this.rest, this.wires.mesh, this.plate);
    const top = this.feet[0]!;
    for (const s of [0, 1]) this.wires.hang(POSTS * 2 + s, new Vector3(top.x, top.y + POST.wire, top.z + POST.arm), new Vector3(EAVES.x + s * 0.12, SITE.base + EAVES.y, EAVES.z), 0.25);
    this.follow(0, 0);
  }

  /** The number on it: they go up towards the east. */
  static number(i: number): number { return HINTS.post + ((i + POSTS / 2) % POSTS) - POSTS / 2; }

  /** The world repeats, and so does the line. */
  follow(x: number, z: number): void {
    const cell = Math.round(x / SPACING);
    if (cell !== this.at) {
      this.at = cell;
      const m = new Matrix4(), near = this.feet.map((f, i) => ({ i, d: Math.abs(nearestImage(f.x, x) - x) })).sort((p, q) => p.d - q.d).map((q) => q.i), a = new Vector3(), b = new Vector3();
      this.feet.forEach((f, i) => {
        const next = this.feet[(i + 1) % POSTS]!, px = nearestImage(f.x, x);
        const k = near.indexOf(i), mesh = k < WHOLE ? this.posts : this.rest;
        mesh.setMatrixAt(k < WHOLE ? k : k - WHOLE, m.makeRotationZ(0.022 * Math.sin(i * 5.3)).setPosition(px, f.y, f.z));
        for (const s of [0, 1]) { const arm = (s * 2 - 1) * POST.arm; this.wires.hang(i * 2 + s, a.set(px, f.y + POST.wire, f.z + arm), b.set(px + SPACING, next.y + POST.wire, next.z + arm), 1.15 + 0.12 * s); }
      });
      this.posts.instanceMatrix.needsUpdate = this.rest.instanceMatrix.needsUpdate = true;
    }
    let best = -1, far = LEGIBLE;
    this.feet.forEach((f, i) => { const d = Math.hypot(nearestImage(f.x, x) - x, f.z - z); if (d < far) { far = d; best = i; } });
    if (best === this.shown) return;
    this.shown = best;
    for (const [i, faces] of this.numbers) for (const face of faces) face.visible = i === best;
    if (best < 0) return;
    const f = this.feet[best]!;
    this.plate.position.set(nearestImage(f.x, x), f.y + POST.plate, f.z);
    if (!this.numbers.has(best)) this.numbers.set(best, [-1, 1].map((side) => {
      const face = numeral(String(Posts.number(best)), 0.17, 0.0935);
      face.position.x = side * 0.163;
      face.rotation.y = (side * Math.PI) / 2;
      this.plate.add(face);
      return face;
    }));
  }
}
