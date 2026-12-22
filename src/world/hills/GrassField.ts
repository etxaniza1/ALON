import {
  BufferAttribute, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, Sphere, Vector3,
  type Camera, type DataTexture, type MeshLambertMaterial,
} from 'three';
import { smoothstep } from '../../core/math.ts';
import { createRng } from '../../core/rng.ts';
import { createBladeMaterial } from '../../rendering/materials.ts';
import { WORLD_SIZE, type HeightField } from './HeightField.ts';

const TILE = 8;
const STEPS = 8;

export interface GrassOptions { reach: number; dense: number; perTile: number; flower: boolean }

/** A tuft: a few bent blades sharing one root, or a flower on its stalk. */
const tuftGeometry = (flower: boolean): { position: number[]; index: number[] } => {
  const position: number[] = [], index: number[] = [];
  if (flower) {
    const h = 0.17;
    position.push(-0.004, 0, 0, 0.004, 0, 0, 0.003, h, 0, -0.003, h, 0);
    index.push(0, 1, 2, 0, 2, 3);
    const c = 4;
    position.push(0, h + 0.022, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      position.push(Math.cos(a) * 0.026, h + 0.03, Math.sin(a) * 0.026);
      index.push(c, c + 1 + i, c + 1 + ((i + 1) % 7));
    }
    return { position, index };
  }
  const rng = createRng(5);
  for (let b = 0; b < 6; b++) {
    const a = rng() * Math.PI * 2, r = 0.02 + rng() * 0.11, turn = rng() * Math.PI;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.13 + rng() * 0.17, w = 0.006 + rng() * 0.0035;
    const lx = (rng() - 0.5) * 0.12, lz = (rng() - 0.5) * 0.12, cx = Math.cos(turn) * w, cz = Math.sin(turn) * w;
    const o = position.length / 3;
    position.push(x - cx, 0, z - cz, x + cx, 0, z + cz,
      x - cx * 0.8 + lx * 0.3, h * 0.55, z - cz * 0.8 + lz * 0.3, x + cx * 0.8 + lx * 0.3, h * 0.55, z + cz * 0.8 + lz * 0.3,
      x + lx, h, z + lz);
    index.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  return { position, index };
};

/**
 * Tiles of instanced tufts around the player. The GPU does the placing; this class only decides
 * which tiles exist, how many tufts each needs at its distance, and which are behind the camera.
 */
export class GrassField {
  readonly group = new Group();
  readonly material: MeshLambertMaterial;
  private readonly geometries: InstancedBufferGeometry[] = [];
  private readonly tiles: Mesh[] = [];
  private readonly field: HeightField;
  private readonly options: GrassOptions;
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  private readonly sphere = new Sphere(new Vector3(), 6.6);

  constructor(field: HeightField, heights: DataTexture, options: GrassOptions) {
    this.field = field;
    this.options = options;
    this.material = createBladeMaterial(heights, WORLD_SIZE, options.flower);
    const compile = this.material.onBeforeCompile;
    this.material.onBeforeCompile = (s, r) => {
      compile.call(this.material, s, r);
      s.uniforms.uReach = { value: options.reach };
      s.uniforms.uDense = { value: options.dense };
    };
    // Different reach means different uniforms, so tiers must not share a program entry.
    this.material.customProgramCacheKey = () => `blade-${options.flower}`;
    const { position, index } = tuftGeometry(options.flower);
    const p = new BufferAttribute(new Float32Array(position), 3), ix = new BufferAttribute(new Uint16Array(index), 1);
    const up = new BufferAttribute(new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3);
    const rng = createRng(options.flower ? 91 : 19);
    const seeds = new Float32Array(options.perTile * 4);
    for (let i = 0; i < options.perTile; i++) {
      // R2 sequence: even coverage at any prefix length, so thinning never leaves bald spots.
      seeds[i * 4] = (0.5 + i * 0.7548776662466927) % 1;
      seeds[i * 4 + 1] = (0.5 + i * 0.5698402909980532) % 1;
      seeds[i * 4 + 2] = i / options.perTile;
      seeds[i * 4 + 3] = rng();
    }
    const seed = new InstancedBufferAttribute(seeds, 4);
    for (let k = 1; k <= STEPS; k++) {
      const g = new InstancedBufferGeometry();
      g.setAttribute('position', p);
      g.setAttribute('normal', up);
      g.setAttribute('aSeed', seed);
      g.setIndex(ix);
      g.instanceCount = Math.ceil((options.perTile * k) / STEPS);
      this.geometries.push(g);
    }
  }

  private tile(i: number): Mesh {
    let t = this.tiles[i];
    if (!t) {
      t = new Mesh(this.geometries[0]!, this.material);
      t.frustumCulled = false;
      t.receiveShadow = true;
      this.tiles.push(t);
      this.group.add(t);
    }
    return t;
  }

  update(x: number, z: number, camera: Camera): void {
    const { reach, dense } = this.options;
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const cx = Math.floor(x / TILE), cz = Math.floor(z / TILE), n = Math.ceil(reach / TILE);
    let used = 0;
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const tx = (cx + i) * TILE, tz = (cz + j) * TILE;
        const nx = Math.max(tx - x, 0, x - tx - TILE), nz = Math.max(tz - z, 0, z - tz - TILE), d = Math.hypot(nx, nz);
        if (d > reach) continue;
        this.sphere.center.set(tx + TILE / 2, this.field.at(tx + TILE / 2, tz + TILE / 2), tz + TILE / 2);
        if (!this.frustum.intersectsSphere(this.sphere)) continue;
        const want = (1 + (0.14 - 1) * smoothstep(dense * 0.35, dense * 1.9, d)) * (1 - smoothstep(reach * 0.72, reach, d));
        if (want <= 0) continue;
        const t = this.tile(used++);
        t.visible = true;
        t.position.set(tx, 0, tz);
        t.updateMatrixWorld();
        t.geometry = this.geometries[Math.min(STEPS, Math.max(1, Math.ceil(want * STEPS))) - 1]!;
      }
    for (let i = used; i < this.tiles.length; i++) this.tiles[i]!.visible = false;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const g of this.geometries) g.dispose();
    this.material.dispose();
  }
}
