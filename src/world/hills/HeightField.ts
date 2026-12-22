import { lerp, smoothstep } from '../../core/math.ts';
import { createRng } from '../../core/rng.ts';
import { shapePlaces } from './places/layout.ts';
import { SITE, moundHeight } from './site.ts';

/** The hills repeat every WORLD_SIZE metres: walk far enough in any direction and you come back. */
export const WORLD_SIZE = 2048;
const MASK = WORLD_SIZE - 1;
const COARSE = 4;
const COARSE_SIZE = WORLD_SIZE / COARSE;

export const START = { x: 11, z: 122, hill: 9.5, radius: 44 } as const;

/** Gradient noise on a wrapping lattice with `cells` cells across the world. */
const octave = (cells: number, seed: number): ((x: number, z: number) => number) => {
  const rng = createRng(seed);
  const gx = new Float32Array(cells * cells), gz = new Float32Array(cells * cells);
  for (let i = 0; i < gx.length; i++) {
    const a = rng() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gz[i] = Math.sin(a);
  }
  const k = cells / WORLD_SIZE;
  return (x, z) => {
    const u = x * k, v = z * k;
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    const i0 = i % cells, i1 = (i + 1) % cells, j0 = (j % cells) * cells, j1 = ((j + 1) % cells) * cells;
    const s = f * f * f * (f * (f * 6 - 15) + 10), t = g * g * g * (g * (g * 6 - 15) + 10);
    const a = gx[i0 + j0]! * f + gz[i0 + j0]! * g;
    const b = gx[i1 + j0]! * (f - 1) + gz[i1 + j0]! * g;
    const c = gx[i0 + j1]! * f + gz[i0 + j1]! * (g - 1);
    const d = gx[i1 + j1]! * (f - 1) + gz[i1 + j1]! * (g - 1);
    return lerp(lerp(a, b, s), lerp(c, d, s), t);
  };
};

/**
 * One height per metre for the whole world. Terrain mesh, physics, grass, footsteps and entities
 * all read this same table, so nothing ever floats or sinks relative to anything else.
 */
export class HeightField {
  readonly data: Float32Array;

  private constructor(data: Float32Array) {
    this.data = data;
  }

  static generate(): HeightField {
    const layers: [ReturnType<typeof octave>, number][] = [
      [octave(6, 11), 46], [octave(11, 23), 25], [octave(24, 37), 8.5], [octave(56, 41), 1.9], [octave(128, 53), 0.42],
    ];
    const n = COARSE_SIZE;
    const coarse = new Float32Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let h = 0;
        for (const [f, a] of layers) h += f(i * COARSE, j * COARSE) * a;
        coarse[j * n + i] = h;
      }
    // Catmull-Rom up to one metre, a row direction at a time.
    const w = Array.from({ length: COARSE }, (_, k) => {
      const t = k / COARSE, t2 = t * t, t3 = t2 * t;
      return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2] as const;
    });
    const m = n - 1;
    const wide = new Float32Array(WORLD_SIZE * n);
    for (let j = 0; j < n; j++)
      for (let x = 0; x < WORLD_SIZE; x++) {
        const i = x >> 2, c = w[x & 3]!, r = j * n;
        wide[j * WORLD_SIZE + x] = coarse[r + ((i - 1) & m)]! * c[0] + coarse[r + i]! * c[1] + coarse[r + ((i + 1) & m)]! * c[2] + coarse[r + ((i + 2) & m)]! * c[3];
      }
    const data = new Float32Array(WORLD_SIZE * WORLD_SIZE);
    for (let z = 0; z < WORLD_SIZE; z++) {
      const j = z >> 2, c = w[z & 3]!;
      const a = ((j - 1) & m) * WORLD_SIZE, b = j * WORLD_SIZE, d = ((j + 1) & m) * WORLD_SIZE, e = ((j + 2) & m) * WORLD_SIZE;
      for (let x = 0; x < WORLD_SIZE; x++)
        data[z * WORLD_SIZE + x] = wide[a + x]! * c[0] + wide[b + x]! * c[1] + wide[d + x]! * c[2] + wide[e + x]! * c[3];
    }
    const field = new HeightField(data);
    field.shapeStart();
    shapePlaces((x, z) => field.height(x, z), (x, z, r, f) => field.edit(x, z, r, f));
    field.shapeSite();
    return field;
  }

  private edit(cx: number, cz: number, radius: number, f: (x: number, z: number, h: number) => number): void {
    for (let z = Math.floor(cz - radius); z <= cz + radius; z++)
      for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
        const i = (z & MASK) * WORLD_SIZE + (x & MASK);
        this.data[i] = f(x, z, this.data[i]!);
      }
  }

  /** A broad, friendly hill to wake up on, and a shallow dip between it and the house. */
  private shapeStart(): void {
    const { x: sx, z: sz, radius, hill } = START;
    this.edit(sx, sz, radius * 2.4, (x, z, h) => {
      const r = Math.hypot(x - sx, z - sz) / radius;
      const k = Math.exp(-r * r * 1.4);
      return lerp(h, SITE.base + hill, k * 0.96);
    });
    this.edit(6, 66, 50, (x, z, h) => {
      const k = Math.exp(-(((x - 6) / 24) ** 2) - ((z - 66) / 22) ** 2);
      return lerp(h, Math.min(h, SITE.base - 1.5), k * 0.9);
    });
  }

  private shapeSite(): void {
    this.edit(0, 0, SITE.flatOuter + 1, (x, z, h) => {
      const k = 1 - smoothstep(SITE.flatInner, SITE.flatOuter, Math.hypot(x, z));
      return lerp(h, SITE.base, k) + moundHeight(x, z);
    });
  }

  /** Height at whole-metre grid points. */
  at(ix: number, iz: number): number {
    return this.data[(iz & MASK) * WORLD_SIZE + (ix & MASK)]!;
  }

  /** Height anywhere, matching the triangles that are drawn and collided with. */
  height(x: number, z: number): number {
    const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j;
    const b = this.at(i + 1, j), c = this.at(i, j + 1);
    if (f + g < 1) {
      const a = this.at(i, j);
      return a + (b - a) * f + (c - a) * g;
    }
    const d = this.at(i + 1, j + 1);
    return d + (c - d) * (1 - f) + (b - d) * (1 - g);
  }

  /** Steepness as rise over run. */
  slope(x: number, z: number): number {
    return Math.hypot(this.height(x + 1, z) - this.height(x - 1, z), this.height(x, z + 1) - this.height(x, z - 1)) / 2;
  }

  /** True when nothing but air lies between two points. */
  clearLine(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 1.5);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.height(ax + (bx - ax) * t, az + (bz - az) * t) > ay + (by - ay) * t) return false;
    }
    return true;
  }
}

/** The copy of `home` nearest to `near`, given that the world repeats. */
export const nearestImage = (home: number, near: number): number =>
  home + Math.round((near - home) / WORLD_SIZE) * WORLD_SIZE;
