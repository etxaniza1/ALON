import type { Vector3 } from 'three';

/** Whether somebody could stand there. */
export type Fits = (x: number, z: number) => boolean;
const STEP = 0.24, FAR = 1.5, REACH = 1.7;

/** Whether whoever stands there can also walk away: over floor where they fit, some way off. */
export const leads = (x: number, z: number, fits: Fits): boolean => {
  if (!fits(x, z)) return false;
  const seen = new Set(['0,0']), next: (readonly [number, number])[] = [[0, 0]];
  while (next.length) {
    const [i, j] = next.pop()!;
    if (Math.hypot(i, j) * STEP >= FAR) return true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const u = i + a, v = j + b, key = `${u},${v}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (fits(x + u * STEP, z + v * STEP)) next.push([u, v]);
    }
  }
  return false;
};

/** The nearest place to `exit` that they can get up to and leave from, or null if there is none about. `open`: nothing as tall as they are is in between. */
export const wayOut = (exit: Vector3, fits: Fits, open: Fits): { x: number; z: number } | null => {
  for (let r = 0; r <= REACH; r += 0.17) {
    const n = r === 0 ? 1 : Math.max(8, Math.round(r * 18));
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, x = exit.x + Math.sin(a) * r, z = exit.z + Math.cos(a) * r; if (fits(x, z) && (r === 0 || open(x, z)) && leads(x, z, fits)) return { x, z }; }
  }
  return null;
};
