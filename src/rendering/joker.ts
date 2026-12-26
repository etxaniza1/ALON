/**
 * A cap with three points and a bell on each, over a cut collar, and nobody under it. It belongs to no suit.
 * Below 0 inside, about one unit from its middle to the top of it. The same twice: for shaders, and for whoever draws or measures it.
 */
export const JOKER = /* glsl */ `
  float joker(vec2 p) {
    p.x = abs(p.x);
    float curve = 0.1 * p.x * p.x;
    float mid = max(p.x - 0.46 * pow(1.0 - clamp((p.y + 0.36) / 1.14, 0.0, 1.0), 0.8), p.y - 0.78);
    // A point to each side, that goes up, over and down, and gets thinner.
    vec2 q = p - vec2(0.47, -0.06);
    float turn = atan(q.y, q.x); turn = turn < -1.9 ? turn + 6.2832 : turn;
    float k = clamp((3.3 - turn) / 3.75, 0.0, 1.0), a = 3.3 - 3.75 * k;
    float side = length(q - 0.4 * vec2(cos(a), sin(a))) - 0.27 * pow(1.0 - k, 0.8) - 0.045;
    float bells = min(length(p - vec2(0.0, 0.88)), length(p - vec2(0.87, -0.33))) - 0.12;
    float cap = max(min(mid, side), curve - 0.34 - p.y);
    float tooth = abs(fract(p.x / 0.36 + 0.5) - 0.5) * 2.0;
    float collar = 0.8 * max(max(p.y + 0.425 - curve, curve - 0.8 + 0.24 * tooth - p.y), p.x - 0.54);
    return min(min(cap, bells), collar);
  }`;

export const joker = (x: number, y: number): number => {
  const px = Math.abs(x), curve = 0.1 * px * px, mid = Math.max(px - 0.46 * (1 - Math.min(1, Math.max(0, (y + 0.36) / 1.14))) ** 0.8, y - 0.78);
  const qx = px - 0.47, qy = y + 0.06, t = Math.atan2(qy, qx), turn = t < -1.9 ? t + Math.PI * 2 : t, k = Math.min(1, Math.max(0, (3.3 - turn) / 3.75)), a = 3.3 - 3.75 * k;
  const side = Math.hypot(qx - 0.4 * Math.cos(a), qy - 0.4 * Math.sin(a)) - 0.27 * (1 - k) ** 0.8 - 0.045;
  const bells = Math.min(Math.hypot(px, y - 0.88), Math.hypot(px - 0.87, y + 0.33)) - 0.12;
  const tooth = Math.abs(((px / 0.36 + 0.5) % 1) - 0.5) * 2;
  return Math.min(Math.max(Math.min(mid, side), curve - 0.34 - y), bells, 0.8 * Math.max(y + 0.425 - curve, curve - 0.8 + 0.24 * tooth - y, px - 0.54));
};
