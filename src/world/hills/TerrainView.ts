import { BufferAttribute, BufferGeometry, Group, Mesh, type Material } from 'three';
import type { HeightField } from './HeightField.ts';

interface Level {
  cell: number;
  mesh: Mesh<BufferGeometry, Material>;
  position: Float32Array;
  normal: Float32Array;
  cx: number;
  cz: number;
}

/**
 * Nested square grids around the player, each twice as coarse as the one inside it.
 * Vertices always sit on world-aligned grid points, so the ground never swims.
 */
export class TerrainView {
  readonly group = new Group();
  private readonly levels: Level[] = [];
  private readonly holes = new Map<string, BufferAttribute>();
  private readonly field: HeightField;
  private readonly n: number;

  /** `cells` per side of every level; must be a multiple of 4. */
  constructor(field: HeightField, material: Material, cells: number, reach: number) {
    this.field = field;
    this.n = cells;
    for (let cell = 1; (cells / 2) * cell <= reach; cell *= 2) {
      const count = (cells + 1) ** 2;
      const position = new Float32Array(count * 3), normal = new Float32Array(count * 3);
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(position, 3));
      geometry.setAttribute('normal', new BufferAttribute(normal, 3));
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.receiveShadow = cell === 1;
      this.group.add(mesh);
      this.levels.push({ cell, mesh, position, normal, cx: NaN, cz: NaN });
    }
  }

  update(x: number, z: number): void {
    const moved: boolean[] = [];
    for (const l of this.levels) {
      const s = l.cell * 2, cx = Math.round(x / s) * s, cz = Math.round(z / s) * s;
      const changed = cx !== l.cx || cz !== l.cz;
      moved.push(changed);
      if (changed) this.fill(l, cx, cz);
    }
    this.levels.forEach((l, i) => {
      const inner = this.levels[i - 1];
      if (moved[i] || (inner && moved[i - 1]))
        l.mesh.geometry.setIndex(inner ? this.index((inner.cx - l.cx) / l.cell, (inner.cz - l.cz) / l.cell) : this.index(NaN, NaN));
    });
  }

  private fill(l: Level, cx: number, cz: number): void {
    const { n, field } = this, { cell, position, normal } = l;
    l.cx = cx;
    l.cz = cz;
    l.mesh.position.set(cx, 0, cz);
    const half = (n / 2) * cell;
    for (let j = 0, k = 0; j <= n; j++)
      for (let i = 0; i <= n; i++, k += 3) {
        const x = i * cell - half, z = j * cell - half, wx = cx + x, wz = cz + z;
        position[k] = x;
        position[k + 1] = field.at(wx, wz);
        position[k + 2] = z;
        const dx = field.at(wx - cell, wz) - field.at(wx + cell, wz), dz = field.at(wx, wz - cell) - field.at(wx, wz + cell);
        const y = 2 * cell, m = 1 / Math.sqrt(dx * dx + dz * dz + y * y);
        normal[k] = dx * m;
        normal[k + 1] = y * m;
        normal[k + 2] = dz * m;
      }
    // Every other vertex on the rim lies on the coarser neighbour's edge: put it exactly there.
    const w = n + 1;
    const settle = (v: number, a: number, b: number): void => {
      for (const arr of [position, normal])
        for (let c = arr === position ? 1 : 0; c < (arr === position ? 2 : 3); c++) arr[v * 3 + c] = (arr[a * 3 + c]! + arr[b * 3 + c]!) / 2;
    };
    for (let i = 1; i < n; i += 2) {
      settle(i, i - 1, i + 1);
      settle(n * w + i, n * w + i - 1, n * w + i + 1);
      settle(i * w, (i - 1) * w, (i + 1) * w);
      settle(i * w + n, (i - 1) * w + n, (i + 1) * w + n);
    }
    l.mesh.geometry.attributes.position!.needsUpdate = true;
    l.mesh.geometry.attributes.normal!.needsUpdate = true;
  }

  /** Triangles of a level, leaving out the square its finer neighbour covers. Nine variants at most. */
  private index(ox: number, oz: number): BufferAttribute {
    const key = `${ox},${oz}`;
    const known = this.holes.get(key);
    if (known) return known;
    const { n } = this, w = n + 1, q = n / 4, out: number[] = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        if (i >= n / 2 - q + ox && i < n / 2 + q + ox && j >= n / 2 - q + oz && j < n / 2 + q + oz) continue;
        const a = j * w + i;
        out.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    const index = new BufferAttribute(new Uint16Array(out), 1);
    this.holes.set(key, index);
    return index;
  }
}
