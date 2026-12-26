/** Half of a card's width and height, in metres. He has large hands. */
export const CARD_HALF = [0.052, 0.074] as const;

/** `cardEdge(p)`: below 0 inside a card whose half height is 1. `cardBack(p, edge, paper)`: his own lozenges. */
export const CARD_BACK = /* glsl */ `
  const vec2 CARD = vec2(${(CARD_HALF[0] / CARD_HALF[1]).toFixed(4)}, 1.0);
  float cardEdge(vec2 p) { vec2 q = abs(p) - CARD + 0.09; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.09; }
  vec3 cardBack(vec2 p, float edge, vec3 paper) {
    vec2 z = p * vec2(5.2, 3.0); vec2 cell = vec2(z.x + z.y, z.x - z.y);
    float dark = mod(floor(cell.x) + floor(cell.y), 2.0); vec2 f = abs(fract(cell) - 0.5);
    float line = smoothstep(0.44, 0.47, max(f.x, f.y)), dot_ = 1.0 - smoothstep(0.05, 0.08, length(fract(cell) - 0.5));
    vec3 c = mix(vec3(0.02, 0.016, 0.026), vec3(0.3, 0.012, 0.02), dark);
    c = mix(c, vec3(0.55, 0.36, 0.1), max(line, dot_));
    c = mix(c, paper, smoothstep(-0.075, -0.068, edge));
    return mix(c, vec3(0.55, 0.36, 0.1), smoothstep(0.008, 0.004, abs(edge + 0.09)));
  }`;
