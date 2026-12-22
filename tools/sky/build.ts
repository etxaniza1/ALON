/**
 * Raymarches the cloud panorama once, offline: `node tools/sky/build.ts`.
 * Output is one greyscale image: the top half is cloud opacity, the bottom half is cloud brightness.
 * The blue itself is drawn by the sky shader, so it never bands and can change during play.
 */
import { spawnSync } from 'node:child_process';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRng } from '../../src/core/rng.ts';

const W = 4096, H = 1024;
const MIN_ELEVATION = -0.02, MAX_ELEVATION = Math.PI / 2;
const SUN = (() => { const v = [0.42, 0.74, 0.52], l = Math.hypot(...v); return v.map((c) => c / l) as [number, number, number]; })();

if (isMainThread) {
  const n = 4, alpha = Buffer.alloc(W * H), shade = Buffer.alloc(W * H);
  await Promise.all(Array.from({ length: n }, (_, i) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { i, n } });
    w.on('message', (m: { y: number; a: Uint8Array; s: Uint8Array }[]) => {
      for (const row of m) { alpha.set(row.a, row.y * W); shade.set(row.s, row.y * W); }
      done();
    });
    w.on('error', fail);
  })));
  const out = process.argv[2] ?? 'public/textures/clouds.webp';
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', `${W}x${H * 2}`, '-i', '-', '-c:v', 'libwebp', '-quality', '86', out],
    { input: Buffer.concat([alpha, shade]), stdio: ['pipe', 'inherit', 'inherit'] });
  process.exit(r.status ?? 1);
} else {
  const { i: offset, n: stride } = workerData as { i: number; n: number };
  const N = 64, MASK = N - 1;
  const rng = createRng(20011025);
  const lattice = new Float32Array(N * N * N).map(() => rng());
  const value = (x: number, y: number, z: number): number => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let u = x - xi, v = y - yi, w = z - zi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const a = xi & MASK, b = (xi + 1) & MASK, c = (yi & MASK) * N, d = ((yi + 1) & MASK) * N, e = (zi & MASK) * N * N, f = ((zi + 1) & MASK) * N * N;
    const L = lattice;
    const l0 = L[a + c + e]! + (L[b + c + e]! - L[a + c + e]!) * u, l1 = L[a + d + e]! + (L[b + d + e]! - L[a + d + e]!) * u;
    const l2 = L[a + c + f]! + (L[b + c + f]! - L[a + c + f]!) * u, l3 = L[a + d + f]! + (L[b + d + f]! - L[a + d + f]!) * u;
    const m0 = l0 + (l1 - l0) * v, m1 = l2 + (l3 - l2) * v;
    return m0 + (m1 - m0) * w;
  };
  const fbm = (x: number, y: number, z: number, o: number): number => {
    let s = 0, a = 0.5, t = 0;
    for (let k = 0; k < o; k++) { s += a * value(x, y, z); t += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 + 4.7; z = z * 2.03 + 7.9; }
    return s / t;
  };
  // Billows: folded noise reads as cauliflower.
  const billow = (x: number, y: number, z: number, o: number): number => {
    let s = 0, a = 0.5, t = 0;
    for (let k = 0; k < o; k++) { s += a * (1 - Math.abs(value(x, y, z) * 2 - 1)); t += a; a *= 0.52; x = x * 2.1 + 3.3; y = y * 2.1 + 9.7; z = z * 2.1 + 5.9; }
    return s / t;
  };
  const BASE = 950, TOP = 2050;
  const coverage = (x: number, z: number): number => {
    const big = fbm(x / 3900 + 5.2, 1.5, z / 3900 + 8.4, 3);
    const small = fbm(x / 1150 + 31, 7.5, z / 1150 + 3, 2);
    const c = (big * 0.62 + small * 0.38 - 0.55) / 0.17;
    // Leave the sky open straight overhead, where a panorama would smear them.
    const open = Math.min(1, Math.max(0, (Math.hypot(x, z) - 900) / 2200));
    return Math.max(0, Math.min(1, c * open));
  };
  const density = (x: number, y: number, z: number, cov: number, detail: boolean): number => {
    const h = (y - BASE) / (TOP - BASE);
    if (h <= 0 || h >= 1) return 0;
    const lid = Math.pow(cov, 0.5) * 0.85;
    const shape = Math.min(1, h * 12) * Math.min(1, (1 - h / Math.max(lid, 0.02)) * 1.5) * Math.min(1, cov * 1.8);
    if (shape <= 0) return 0;
    const d = shape - (1 - billow(x / 520, y / 430, z / 520, detail ? 5 : 3)) * 1.15;
    return Math.max(0, Math.min(1, d * 2.6));
  };
  const rows: { y: number; a: Uint8Array; s: Uint8Array }[] = [];
  for (let j = offset; j < H; j += stride) {
    const a = new Uint8Array(W), sh = new Uint8Array(W);
    const v = (j + 0.5) / H;
    // More rows near the horizon, where the clouds stack up.
    const el = MAX_ELEVATION + (MIN_ELEVATION - MAX_ELEVATION) * Math.sqrt(v);
    const dy = Math.sin(el), c = Math.cos(el);
    for (let i = 0; i < W; i++) {
      const az = ((i + 0.5) / W) * Math.PI * 2;
      const dx = Math.sin(az) * c, dz = Math.cos(az) * c;
      let trans = 1, light = 0;
      if (dy > 0.012) {
        const t0 = BASE / dy, t1 = Math.min(TOP / dy, 34000);
        const steps = 72, dt0 = (t1 - t0) / steps;
        const jitter = ((i * 73 + j * 151) % 17) / 17;
        let t = t0 + dt0 * jitter * 0.5;
        const mu = dx * SUN[0] + dy * SUN[1] + dz * SUN[2];
        const phase = 0.72 + 0.5 * Math.max(0, mu) ** 6;
        while (t < t1 && trans > 0.02) {
          const x = dx * t, y = dy * t, z = dz * t;
          const cov = coverage(x, z);
          if (cov <= 0.001) { t += dt0; continue; }
          const dt = Math.min(dt0, 130);
          const d = density(x, y, z, cov, t < 14000);
          if (d > 0.005) {
            let depth = 0;
            for (let s = 1; s <= 4; s++) {
              const q = 70 * s * s * 0.55;
              const lx = x + SUN[0] * q, ly = y + SUN[1] * q, lz = z + SUN[2] * q;
              depth += density(lx, ly, lz, cov, false) * 70 * s;
            }
            const h = (y - BASE) / (TOP - BASE);
            const sun = Math.exp(-depth * 0.0062) * 0.75 + Math.exp(-depth * 0.0016) * 0.25;
            const e = 0.62 + 0.3 * Math.min(1, h * 2.6) + 0.5 * sun * phase;
            const step = Math.exp(-d * dt * 0.0105);
            light += trans * (1 - step) * e;
            trans *= step;
          }
          t += dt;
        }
      }
      let alpha = 1 - trans, bright = alpha > 0.001 ? light / alpha : 1;
      // High, combed-out cirrus.
      if (dy > 0.03) {
        const k = 6200 / dy, cx = dx * k, cz = dz * k;
        const warp = fbm(cx / 5200, 3.1, cz / 5200, 3) * 2.4;
        const streak = fbm(cx / 1500 + warp * 2, 9.4, cz / 9000 + warp, 5);
        const patch = Math.max(0, fbm(cx / 9000 + 2, 5.5, cz / 9000, 2) - 0.46) * 4;
        const ci = Math.max(0, streak - 0.47) * 2.3 * Math.min(1, patch) * Math.min(1, dy * 5);
        const add = Math.min(0.5, ci) * (1 - alpha);
        if (add > 0) { bright = (bright * alpha + 0.97 * add) / (alpha + add); alpha += add; }
      }
      a[i] = Math.round(255 * alpha);
      sh[i] = Math.round(255 * Math.min(1, bright / 1.3));
    }
    rows.push({ y: j, a, s: sh });
  }
  parentPort!.postMessage(rows);
}
