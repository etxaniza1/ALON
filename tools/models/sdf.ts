/** Signed distance shapes. Every solid in ALON is sculpted from these, which is what makes it all look moulded. */
export type Sdf = (x: number, y: number, z: number) => number;

const { abs, max, min, hypot, sqrt, cos, sin, pow } = Math;

export const sphere = (cx: number, cy: number, cz: number, r: number): Sdf => (x, y, z) =>
  hypot(x - cx, y - cy, z - cz) - r;

export const ellipsoid = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Sdf => (x, y, z) => {
  const px = x - cx, py = y - cy, pz = z - cz;
  const k0 = hypot(px / rx, py / ry, pz / rz);
  const k1 = hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

/** Box given by centre and half sizes, with rounded edges that stay inside those sizes. */
export const box = (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, r = 0.02): Sdf => (x, y, z) => {
  const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};

/** Upright cylinder with rounded rims. */
export const cylinder = (cx: number, cy: number, cz: number, radius: number, hy: number, r = 0.02): Sdf => (x, y, z) => {
  const dx = hypot(x - cx, z - cz) - radius + r, dy = abs(y - cy) - hy + r;
  return min(max(dx, dy), 0) + hypot(max(dx, 0), max(dy, 0)) - r;
};

/** Cylinder whose axis runs along Z. */
export const cylinderZ = (cx: number, cy: number, cz: number, radius: number, hz: number, r = 0.02): Sdf => {
  const c = cylinder(0, 0, 0, radius, hz, r);
  return (x, y, z) => c(x - cx, z - cz, y - cy);
};

/** Tapered capsule between two points. */
export const limb = (
  ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb = ra,
): Sdf => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const dd = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az;
    const t = min(1, max(0, (px * dx + py * dy + pz * dz) / dd));
    return hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
  };
};

/** Ring standing upright, facing Z. */
export const torusZ = (cx: number, cy: number, cz: number, R: number, r: number): Sdf => (x, y, z) =>
  hypot(hypot(x - cx, y - cy) - R, z - cz) - r;

/** Ring lying flat. */
export const torusY = (cx: number, cy: number, cz: number, R: number, r: number): Sdf => (x, y, z) =>
  hypot(hypot(x - cx, z - cz) - R, y - cy) - r;

export const union = (...s: Sdf[]): Sdf => (x, y, z) => {
  let d = Infinity;
  for (const f of s) d = min(d, f(x, y, z));
  return d;
};

const smin = (a: number, b: number, k: number): number => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};

export const blend = (k: number, ...s: Sdf[]): Sdf => (x, y, z) => {
  let d = 1e9;
  for (const f of s) d = smin(d, f(x, y, z), k);
  return d;
};

export const cut = (a: Sdf, b: Sdf, k = 0): Sdf => (x, y, z) => {
  const da = a(x, y, z), db = -b(x, y, z);
  return k > 0 ? -smin(-da, -db, k) : max(da, db);
};

export const both = (a: Sdf, b: Sdf): Sdf => (x, y, z) => max(a(x, y, z), b(x, y, z));

export const inflate = (a: Sdf, r: number): Sdf => (x, y, z) => a(x, y, z) - r;

export const move = (a: Sdf, dx: number, dy: number, dz: number): Sdf => (x, y, z) => a(x - dx, y - dy, z - dz);

/** Rotate about the vertical axis through the origin. Positive turns +Z towards +X, like three.js. */
export const turnY = (a: Sdf, angle: number): Sdf => {
  const c = cos(angle), s = sin(angle);
  return (x, y, z) => a(c * x - s * z, y, s * x + c * z);
};

export const turnX = (a: Sdf, angle: number): Sdf => {
  const c = cos(angle), s = sin(angle);
  return (x, y, z) => a(x, c * y + s * z, -s * y + c * z);
};

export const turnZ = (a: Sdf, angle: number): Sdf => {
  const c = cos(angle), s = sin(angle);
  return (x, y, z) => a(c * x + s * y, -s * x + c * y, z);
};

export const displace = (a: Sdf, f: (x: number, y: number, z: number) => number): Sdf => (x, y, z) =>
  a(x, y, z) + f(x, y, z);

/** A profile (radius at height) spun about a vertical axis. */
export const lathe = (cx: number, cz: number, y0: number, y1: number, radius: (t: number) => number, r = 0.01): Sdf =>
  (x, y, z) => {
    const t = min(1, max(0, (y - y0) / (y1 - y0)));
    const dr = (hypot(x - cx, z - cz) - radius(t)) * 0.8;
    const dy = max(y0 - y, y - y1);
    return min(max(dr + r, dy + r), 0) + hypot(max(dr + r, 0), max(dy + r, 0)) - r;
  };

/** Domed room or arch cross-section: superellipse in (distance to a spine, height above the floor). */
export const vault = (dist: number, height: number, w: number, h: number, n: number): number => {
  const q = pow(pow(abs(dist) / w, n) + pow(max(height, 0) / h, n), 1 / n);
  return (q - 1) * min(w, h);
};

/**
 * Everything a door goes through on its way open, and a little more. Cut from a wall it leaves room
 * for the leaf. `along` points from hinge to handle; `swing` turns like the door in the game does.
 */
export const swept = (hinge: readonly [number, number, number], along: readonly [number, number], swing: number, w: number, h: number, room = 0.05): Sdf => (x, y, z) => {
  const dx = x - hinge[0], dz = z - hinge[2], u = dx * along[0] + dz * along[1], v = (dx * along[1] - dz * along[0]) * Math.sign(swing);
  const a = Math.min(abs(swing), max(0, Math.atan2(v, u))), r = u * Math.cos(a) + v * Math.sin(a), off = abs(v * Math.cos(a) - u * Math.sin(a));
  return max(vault(r - w, y - hinge[1], w + room, h + room, 2.6), off - 0.05 - room, hinge[1] - 0.3 - y);
};

export const segmentDistance = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax, dz = bz - az;
  const t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return sqrt((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2);
};
