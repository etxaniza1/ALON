/** Below 0 inside a spade, one unit from its middle to its tip. */
export const SPADE = /* glsl */ `
  float spade(vec2 p) {
    p.x = abs(p.x);
    // A heart upside down, on a foot.
    float lobe = length(p - vec2(0.36, -0.2)) - 0.38;
    float a = clamp((p.y + 0.02) / 1.02, 0.0, 1.0);
    float leaf = p.y < -0.02 ? 1.0 : p.x - 0.7 * pow(1.0 - a, 1.25);
    leaf = max(leaf, p.y - 1.0);
    float foot = max(p.x - 0.07 - 0.3 * pow(clamp((-0.45 - p.y) / 0.45, 0.0, 1.0), 2.0), max(p.y + 0.1, -0.9 - p.y));
    return min(min(lobe, leaf), foot);
  }`;
