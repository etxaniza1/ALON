import { CLIMB, HOUSE, ROOMS } from '../world/hills/houseSite.ts';

const f = (v: number): string => v.toFixed(3);

/** How the house in the meadow is painted, by position. `p` is in house space. */
export const HOUSE_LOOK = {
  key: 'house',
  /** 1 in the open air. */
  outside: `(p.y > -0.05 && (max(abs(p.x + n.x * 0.05) - ${f(HOUSE.x - 0.12)}, max(p.z + n.z * 0.05 - ${f(HOUSE.front - 0.12)}, ${f(HOUSE.back + 0.12)} - p.z - n.z * 0.05)) > 0.0 || p.y > ${f(HOUSE.upperTop + 0.12)}) ? 1.0 : 0.0)`,
  glsl: /* glsl */ `
    vec3 shellColor(vec3 p, vec3 n) {
      const vec3 PAPER = vec3(0.8, 0.7, 0.47), PAINT = vec3(0.84, 0.8, 0.68);
      float grime = vnoise(p.xy * 1.7 + p.z * 1.3);
      vec3 m = p + n * 0.07;
      bool out_ = OUTSIDE > 0.5;
      if (out_) {
        // Painted boards, one over the next. Far away they are only a colour.
        float row = p.y / 0.17, w = fwidth(row), lap = fract(row), near = 1.0 - smoothstep(0.12, 0.5, w);
        float along = abs(n.x) > 0.5 ? p.z : p.x, butt = hash12(vec2(floor(row), 3.0)) * 3.6, joint = abs(fract((along + butt) / 3.6) - 0.5) * 3.6;
        vec3 c = vec3(0.86, 0.82, 0.7) * (0.93 + 0.1 * hash12(vec2(floor(row), floor((along + butt) / 3.6))) * near);
        c *= mix(1.0, mix(0.52, 1.0, smoothstep(0.0, 0.1 + w, lap)) * (0.95 + 0.07 * lap), near);
        c *= mix(1.0, 0.75, near * (1.0 - smoothstep(0.004, 0.01 + w * 0.1, joint)));
        // Rain has run down it for years.
        c *= 0.86 + 0.2 * vnoise(vec2(along * 2.3, p.y * 0.5)) ;
        c = mix(vec3(0.5, 0.47, 0.4) * (0.8 + 0.3 * grime), c, smoothstep(0.17, 0.2, p.y));
        return mix(c * vec3(0.72, 0.8, 0.66), c, smoothstep(0.1, 0.75, p.y + 0.3 * grime));
      }
      if (m.y < -0.12 || (m.x > ${f(ROOMS.stairs[0])} && m.z < ${f(ROOMS.foot[2] - 0.08)} && m.y < ${f(HOUSE.floor)} + ${f((HOUSE.upper - HOUSE.floor) / (CLIMB.from - CLIMB.to))} * (${f(CLIMB.from)} - m.x) - 0.2)) {
        // Below, and on the way down: bare walls, laid by one person.
        float row = floor(p.y / 0.2), side = abs(n.x) > 0.5 ? p.z : p.x;
        vec2 b = vec2(fract((side + mod(row, 2.0) * 0.2) / 0.4), fract(p.y / 0.2));
        float mortar = min(smoothstep(0.0, 0.035, b.x) * smoothstep(0.0, 0.035, 1.0 - b.x), smoothstep(0.0, 0.07, b.y) * smoothstep(0.0, 0.07, 1.0 - b.y));
        vec3 brick = mix(vec3(0.46, 0.43, 0.37), vec3(0.62, 0.58, 0.49), hash12(vec2(floor((side + mod(row, 2.0) * 0.2) / 0.4), row))) * (0.8 + 0.3 * vnoise(vec2(side, p.y) * 18.0));
        vec3 slab = vec3(0.44, 0.42, 0.38) * (0.72 + 0.4 * vnoise(p.xz * 1.6) + 0.12 * vnoise(p.xz * 23.0));
        vec3 c = abs(n.y) > 0.6 ? slab : brick * mix(0.62, 1.0, mortar);
        // It has been damp down here.
        return c * mix(0.62, 1.0, smoothstep(${f(HOUSE.cellar)}, ${f(HOUSE.cellar + 0.9)}, p.y + 0.5 * grime));
      }
      bool back_ = m.z < -0.4, up_ = m.y > ${f((HOUSE.ceiling + HOUSE.upper) / 2)};
      bool kitchen = !up_ && !back_ && m.x > 1.3, long_ = up_ && !back_, west = back_ && m.x < -0.7, bed = up_ && west, study = !up_ && west, bath = up_ && back_ && m.x > 0.8 && m.z > ${f(ROOMS.bathroom[2] - 0.08)};
      float h = p.y - (up_ ? ${f(HOUSE.upper)} : ${f(HOUSE.floor)}), u = abs(n.x) > 0.5 ? p.z : p.x;
      // Between the floors, on the stairs, there is no skirting.
      if (up_ && m.x > ${f(ROOMS.climb[0])} && m.z < ${f(ROOMS.bathroom[2] - 0.08)}) h = max(h, 0.2);
      if (n.y < -0.6) return vec3(0.84, 0.81, 0.72) * (0.95 + 0.07 * grime);
      if (n.y > 0.6) {
        vec2 q = west ? p.zx : p.xz;
        if (kitchen) { vec2 t = floor(p.xz * 2.5), j = abs(fract(p.xz * 2.5) - 0.5); float gap = smoothstep(0.488, 0.496, max(j.x, j.y)); shine = 0.55 * (1.0 - gap) * (0.6 + 0.5 * vnoise(p.xz * 3.0)); return (1.0 - 0.4 * gap) * mix(vec3(0.8, 0.76, 0.64), vec3(0.24, 0.4, 0.37), mod(t.x + t.y, 2.0)) * (0.86 + 0.2 * vnoise(p.xz * 5.0)); }
        if (bath) { vec2 t = abs(fract(p.xz * 5.0) - 0.5); shine = 0.6 * (1.0 - smoothstep(0.44, 0.47, max(t.x, t.y))); return (0.93 + 0.12 * hash12(floor(p.xz * 5.0))) * mix(vec3(0.76, 0.79, 0.75), vec3(0.42, 0.5, 0.5), smoothstep(0.45, 0.48, max(t.x, t.y))); }
        vec2 b = vec2(q.x * 7.0, q.y * 0.5 + hash12(vec2(floor(q.x * 7.0), 1.0)) * 7.0);
        float seam = min(smoothstep(0.0, 0.05, fract(b.x)), smoothstep(0.0, 0.006, fract(b.y)));
        shine = 0.32 * seam;
        float one = hash12(floor(b));
        return mix(vec3(0.4, 0.21, 0.09), vec3(0.56, 0.32, 0.15), one * 0.8 + 0.1) * woodGrain(q.y + one * 9.0, vec2(q.x + floor(b.x) * 0.31, one * 2.0)) * mix(0.45, 1.0, seam);
      }
      vec3 c;
      if (kitchen) {
        vec2 t = abs(fract(vec2(u, h) * 7.0) - 0.5);
        shine = h < 1.42 ? 0.75 * (1.0 - smoothstep(0.42, 0.45, max(t.x, t.y))) : 0.0;
        c = h < 1.42 ? (0.95 + 0.08 * hash12(floor(vec2(u, h) * 7.0))) * mix(vec3(0.8, 0.8, 0.7), vec3(0.52, 0.56, 0.5), smoothstep(0.44, 0.47, max(t.x, t.y))) : vec3(0.72, 0.74, 0.58);
      } else if (bath) {
        vec2 t = abs(fract(vec2(u, h) * 6.0) - 0.5);
        shine = h < 1.5 ? 0.75 * (1.0 - smoothstep(0.43, 0.46, max(t.x, t.y))) : 0.0;
        c = h < 1.5 ? (0.93 + 0.12 * hash12(floor(vec2(u, h) * 6.0))) * mix(vec3(0.6, 0.76, 0.76), vec3(0.8, 0.8, 0.74), smoothstep(0.455, 0.475, max(t.x, t.y))) : PAINT;
      } else if (study) {
        // Green, over boards as high as a table.
        float board = abs(fract(u * 8.0) - 0.5);
        shine = h < 1.0 ? 0.25 : 0.0;
        c = h < 0.95 ? vec3(0.76, 0.73, 0.62) * mix(0.62, 1.0, 1.0 - smoothstep(0.455, 0.485, board)) : h < 1.0 ? vec3(0.8, 0.77, 0.67) : vec3(0.45, 0.55, 0.42) * (0.9 + 0.16 * vnoise(vec2(u, h) * 1.3));
      } else if (long_) {
        // The same paper as downstairs, gone pale, but for where something hung or stood against it.
        float stripe = smoothstep(0.42, 0.44, abs(fract(u * 5.5) - 0.5)), kept = 0.0;
        if (n.z > 0.5) {
          vec2 a = abs(vec2(u + 3.4, h - 1.5)) - vec2(0.34, 0.26), b = abs(vec2(u + 2.35, h - 1.56)) - vec2(0.2, 0.27), d = abs(vec2(u - 2.6, h - 0.95)) - vec2(0.75, 0.95);
          kept = 1.0 - smoothstep(-0.004, 0.012, min(max(a.x, a.y), min(max(b.x, b.y), max(d.x, d.y))));
        }
        c = mix(mix(vec3(0.84, 0.79, 0.64), vec3(0.76, 0.68, 0.51), stripe), mix(PAPER, vec3(0.66, 0.5, 0.29), stripe), kept) * (0.9 + 0.14 * vnoise(vec2(u, h) * 1.3));
      } else {
        // Paper. Where the light has always fallen it has gone pale.
        float stripe = smoothstep(0.42, 0.44, abs(fract(u * 5.5) - 0.5));
        vec2 k = vec2(u * 5.5, h * 5.5 + floor(u * 5.5) * 0.5);
        float dot_ = 1.0 - smoothstep(0.09, 0.12, length(fract(k) - 0.5));
        c = bed ? mix(vec3(0.5, 0.53, 0.66), vec3(0.76, 0.74, 0.72), dot_) : mix(PAPER, vec3(0.66, 0.5, 0.29), max(stripe * 0.75, dot_ * 0.5));
        c *= 0.87 + 0.2 * vnoise(vec2(u, h) * 1.3);
      }
      // Skirting board.
      return mix(vec3(0.8, 0.77, 0.67), c, smoothstep(0.1, 0.107, h));
    }
    vec3 rug(vec3 p) {
      vec2 q = abs(p.xz - vec2(-3.3, 1.575)) / vec2(1.3, 0.725);
      float edge = max(1.3 * (1.0 - q.x), 0.0), rim = min(edge, 0.725 * (1.0 - q.y));
      vec3 c = rim < 0.06 ? vec3(0.62, 0.16, 0.1) : rim < 0.12 ? vec3(0.8, 0.68, 0.44) : mix(vec3(0.24, 0.32, 0.42), vec3(0.62, 0.16, 0.1), step(q.x + q.y, 0.62));
      return c * (0.78 + 0.34 * vnoise(p.xz * 70.0));
    }`,
} as const;
