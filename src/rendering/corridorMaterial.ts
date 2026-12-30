import { Color, ShaderMaterial, Vector2, Vector3 } from 'three';
import { isTouchDevice } from '../config/settings.ts';
import { CORRIDOR_Y, END, LEGS, LEG_IDS, ROOM, TURNS } from '../world/corridor/layout.ts';
import { AREAS as LAB, BASIN, DOME, DOWN, FORT, HOLLOW, PIT, ROUND, SEESAW, STEPS, SWINGS } from '../world/lab/layout.ts';
import { JOKER } from './joker.ts';
import { AREAS, LANES, PANES, STAIRS, UP } from '../world/school/layout.ts';
import { DAY_HIGH, DAY_WIDE, GLSL_SKINS } from './skins.ts';
import { WORN, worn } from './worn.ts';
import { glslMeadow } from './meadow.ts';
import { GLSL_NOISE, GLSL_SURFACES, GLSL_TORCH, SUN_DIRECTION, shared } from './shared.ts';

const f = (n: number): string => n.toFixed(3);

/** The parts of the light behind the blue door. Baked apart, so each can be changed without the others. */
export class CorridorLighting {
  readonly lamps = new Color(1.62, 1.3, 0.93);
  readonly tubes = new Color(1.02, 1.16, 1.1);
  readonly outside = new Color(1.0, 1.08, 1.12);
  readonly beyond = new Color(1.7, 1.52, 1.2);
  /** The lamps are out from the beginning up to here, in metres walked, and over how many they fade. */
  readonly out = { value: new Vector2(-10, 1.2) };
  /** Somebody going past behind the last doors: where they are across them, and how much of them there is. */
  readonly passing = { value: new Vector2(0, 0) };
}

/** The same for the school. `lamps` are the ones of its tables and its way in, `beyond` is the sun in the yard. */
export class SchoolLighting extends CorridorLighting {
  override readonly lamps = new Color(1.5, 1.26, 0.95);
  override readonly tubes = new Color(0.9, 0.98, 0.93);
  override readonly outside = new Color(1.0, 1.06, 1.1);
  override readonly beyond = new Color(1.75, 1.6, 1.3);
  /** How long nobody has been there: 0 not at all, 1 for years. And whether it is looked at from inside. */
  readonly dry = { value: 0 };
  readonly within = { value: 1 };
  /** How much is left of the light in the hall. */
  readonly hall = { value: 1 };
  /** Nothing is lit but by the day, and that is white; and one lamp, over the stage. */
  age(dry: boolean): void {
    this.dry.value = dry ? 1 : 0;
    if (dry) { this.lamps.setRGB(1.5, 1.2, 0.85); this.tubes.setRGB(0, 0, 0); this.outside.setRGB(1.25, 1.225, 1.17); this.beyond.setRGB(0.92, 0.92, 0.9); }
    else { this.lamps.setRGB(1.5, 1.26, 0.95); this.tubes.setRGB(0.9, 0.98, 0.93); this.outside.setRGB(1, 1.06, 1.1); this.beyond.setRGB(1.75, 1.6, 1.3); }
  }
}

const { yard: Y } = AREAS;
const { class: ROOM_, foyer: IN, hall: HALL, south: SO, north: NO } = AREAS;
/** What years without anybody do to a place: the colour goes, the paint comes off, and the plain gets in. */
const YEARS = /* glsl */ `${WORN}
  uniform float uDry, uWithin, uHall;
  float shed(vec2 q) { return cloudy(q * 0.9 + 13.0); }
  // Dead leaves, one by one, thicker where \`much\` is more.
  vec4 fallen(vec2 q, float much) {
    vec4 o = vec4(0.0);
    for (int k = 0; k < 3; k++) {
      vec2 r = q * (5.2 + float(k) * 1.3) + float(k) * 17.3, c = floor(r); float id = hash12(c + 5.0);
      if (id > much) continue;
      float a = hash12(c + 9.0) * 6.283; vec2 d = fract(r) - 0.5 - 0.22 * (vec2(hash12(c + 21.0), hash12(c + 33.0)) - 0.5); d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
      float w = 0.13 * (1.0 - pow(abs(d.x) / 0.3, 2.0)) * (0.8 + 0.4 * sin(d.x * 60.0) * 0.4), in_ = smoothstep(0.0, 0.03 + fwidth(r.x), w - abs(d.y)) * step(abs(d.x), 0.3);
      if (in_ > 0.0) o = vec4(mix(vec3(0.17, 0.1, 0.055), vec3(0.32, 0.21, 0.12), hash12(c + 41.0)) * (0.75 + 0.5 * smoothstep(0.0, 0.02, abs(d.y))), max(o.a, in_));
    }
    return o;
  }
  vec3 years(vec3 a, vec3 p, vec3 n, int kind, inout float gloss) {
    float l = dot(a, vec3(0.3, 0.6, 0.1));
    // What was green is straw.
    float green = smoothstep(0.0, 0.07, a.g - max(a.r, a.b));
    float blue = smoothstep(0.0, 0.05, a.b - a.r); a = mix(mix(vec3(l), a, 0.5 - 0.3 * blue) * (1.0 - 0.25 * blue), vec3(1.2, 0.98, 0.7) * l * 1.1, green * 0.85) * vec3(1.0, 0.965, 0.9);
    if (kind == 14) a = vec3(0.33, 0.275, 0.18) * (0.55 + 1.6 * l) * (0.85 + 0.3 * soft(p.xz * 0.9));
    if (kind == 28) {
      // What the old way in was filled with.
      vec2 q = vec2(abs(n.x) > abs(n.z) ? p.z : p.x, p.y) / vec2(0.24, 0.078); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 e = abs(fract(q) - 0.5);
      a = mix(mix(vec3(0.23, 0.115, 0.075), vec3(0.34, 0.18, 0.12), hash12(floor(q))) * (0.8 + 0.4 * soft(p.xy * 3.0 + p.z)), vec3(0.33, 0.3, 0.26), max(smoothstep(0.46, 0.48, e.x), smoothstep(0.4, 0.46, e.y)));
    }
    bool built = kind == 1 || kind == 2 || kind == 4 || kind == 5;
    if (built && abs(n.y) < 0.6) {
      float u = abs(n.x) > abs(n.z) ? p.z : p.x, h = p.y, side = dot(n.xz, vec2(3.0, 7.0)); vec2 q = vec2(u + side, h);
      float off = shed(q) + 0.09 * smoothstep(0.9, 0.0, h) + 0.05 * smoothstep(2.2, 3.4, h), gone = smoothstep(0.62, 0.626, off), lip = smoothstep(0.605, 0.62, off) * (1.0 - gone);
      float run = soft(vec2(q.x * 2.6, h * 0.25 + 4.0)) * 0.65 + soft(vec2(q.x * 9.0, h * 0.6)) * 0.35;
      a *= mix(vec3(1.0), vec3(0.62, 0.52, 0.4), smoothstep(0.55, 0.85, run + 0.1 * smoothstep(1.5, 3.2, h)) * 0.8);
      a = mix(a * (1.0 - 0.35 * lip), vec3(0.47, 0.43, 0.36) * (0.75 + 0.35 * soft(q * 14.0)), gone);
      if (gone < 1.0) a *= 1.0 - 0.6 * cracks(q * 0.75, 0.5) * (1.0 - gone);
      // The earth has come up it as high as a hand.
      a = mix(a, vec3(0.3, 0.25, 0.19), smoothstep(0.35, 0.0, h - 0.18 * soft(vec2(q.x * 1.7, 3.0))) * 0.6);
      gloss *= 0.15;
    } else if (n.y > 0.6 && kind != 14) {
      vec2 q = p.xz; float dust = 0.42 + 0.35 * soft(q * 1.1) + 0.2 * soft(q * 5.3);
      if (built) {
        // Deeper by the way in, under the windows, and along the walls.
        float door = exp(-length((q - vec2(${f(IN.x0)}, 41.4)) * vec2(0.28, 0.42))), yard = exp(-max(0.0, max(max(${f(Y.x0)} - q.x, q.x - ${f(Y.x1)}), max(${f(Y.z0)} - q.y, q.y - ${f(Y.z1)}))) * 1.1) * step(q.y, ${f(NO.z1)}) * step(${f(SO.z0)}, q.y);
        float panes = step(q.x, ${f(ROOM_.x1)}) * exp((${f(ROOM_.x0)} - q.x) * 0.7), much = door + 0.35 * yard + 0.5 * panes, drift = smoothstep(0.62, 0.95, soft(q * 0.7 + 50.0) * 0.6 + 0.3 * soft(q * 2.3) + much * 0.55);
        a = mix(a, vec3(0.36, 0.31, 0.245) * (0.8 + 0.35 * soft(q * 23.0)), clamp(dust * 0.75 + drift, 0.0, 0.95));
        vec4 leaf = fallen(q, 0.03 + 0.12 * smoothstep(0.55, 0.8, soft(q * 0.5 + 7.0)) + 0.5 * much); a = mix(a, leaf.rgb, leaf.a);
        gloss *= 0.12;
      } else { a = mix(a, vec3(0.4, 0.36, 0.3), dust * 0.62); gloss *= 0.25; }
    } else { a *= 0.9 + 0.1 * soft(p.xz * 3.0 + p.y); gloss *= 0.5; }
    return a;
  }`;

/** And for what is under the cellar. `outside` is the light where nothing is heard, and in the garden; `beyond`, the red lamp at the bottom. The lamps are those of the passage. */
export class LabLighting extends CorridorLighting {
  override readonly tubes = new Color(0.86, 1.0, 0.95);
  override readonly outside = new Color(1.12, 1.2, 1.26);
  override readonly beyond = new Color(1.5, 0.16, 0.1);
}

/** What the laboratory is lined with. The fifth cell has not been left as long as the rest. */
const LINED = /* glsl */ `${JOKER}
  /** The floor that a wall stands on. */
  float under(vec3 p) { return p.x > ${f(LAB.play.x0 - 0.1)} && p.z > ${f(LAB.play.z0 - 0.1)} ? ${f(HOLLOW)} : p.y < ${f(DOWN - 0.05)} || (p.z > 13.9 && p.x < ${f(LAB.lane.x0 - 0.1)}) || p.z > 40.9 ? ${f(PIT)} : ${f(DOWN)}; }
  float spotless(vec3 p) { return 0.75 * step(${f(LAB.fifth.x0 - 0.02)}, p.x) * step(p.x, ${f(LAB.fifth.x1 + 0.02)}) * step(${f(LAB.fifth.z0 - 0.02)}, p.z); }
  float wall(vec3 p, vec3 n) { return abs(n.x) > abs(n.z) ? p.z : p.x; }
  /** One wall is not the next. */
  float which(vec3 p, vec3 n) { return floor((abs(n.x) > abs(n.z) ? p.x : p.z) * 2.0 + 0.5) * 3.71 + (abs(n.x) > abs(n.z) ? 5.3 : 0.0); }
  vec3 concrete(vec3 p, vec3 n) {
    vec2 q = abs(n.y) > 0.6 ? p.xz : vec2(wall(p, n) + which(p, n), p.y); vec3 a = skin(q * M_CONCRETE, K_CONCRETE).rgb * 2.9;
    // The same again, larger and turned, so that no eye finds where it begins anew.
    a *= 0.62 + 0.42 * smoothstep(0.1, 0.55, skin(q.yx * M_CONCRETE * 0.31 + 0.37, K_CONCRETE).g);
    float run = vnoise(vec2(q.x * 3.0, q.y * 0.5)); return a * mix(vec3(1.0), vec3(0.72, 0.66, 0.56), smoothstep(0.62, 0.9, run) * 0.5);
  }
  /** Paint on plaster: \`tint\` where it holds, and what is under it where it does not. \`much\` from 0 to 1. */
  vec3 painted(vec3 tint, vec2 q, float much, out float gone) {
    vec4 s = skin(q * M_PLASTER, K_PLASTER); float wide = 0.42 * (vnoise(q * 0.43 + 3.0) - 0.5) + 0.12 * (vnoise(q * 1.1 + 9.0) - 0.5), line = 0.235 + 0.12 * much, w = fwidth(s.a) * 0.7 + 0.004;
    float hold = s.a + wide; gone = smoothstep(line + w, line - w, hold) * step(0.001, much);
    float over = skin((q + vec2(-0.004, 0.006)) * M_PLASTER, K_PLASTER).a + wide, shade_ = smoothstep(line - 0.004, line + 0.012, over);
    vec3 under = skin(q * M_BARE + 0.21, K_BARE).rgb * 1.55 * mix(1.0, 0.5, shade_), a = tint * s.rgb * 4.0 * (1.0 + 0.16 * smoothstep(line + 0.035, line, hold) * step(0.001, much));
    return mix(a, under, gone);
  }
  /** Where water has stood for years, and what is painted under it. */
  vec3 drowned(vec3 a, vec3 p, vec3 n) {
    if (p.x > ${f(LAB.tank.x1)} || p.z < ${f(LAB.tank.z0 - 0.1)} || p.z > ${f(LAB.tank.z1 + 0.1)}) return a;
    float u = abs(n.x) > abs(n.z) ? p.z : p.x, line = ${f(PIT - 0.1)} + 0.05 * vnoise(vec2(u * 2.0, 1.0)), deep = smoothstep(line + 0.02, line - 0.05, p.y);
    if (n.x > 0.5 && p.x < ${f(LAB.tank.x0 + 0.1)}) {
      // As high as the wall, by hand, and more than once.
      vec2 q = vec2(${f(22)} - p.z, p.y - ${f(BASIN + 2.75)}) / 2.35; q += 0.012 * (vec2(vnoise(q * 9.0), vnoise(q * 9.0 + 7.0)) - 0.5);
      float w = fwidth(q.y) + 0.004, on = smoothstep(w, -w, joker(q)), brush = 0.7 + 0.45 * vnoise(vec2(q.x * 3.0 + q.y * 2.0, q.y * 38.0)), left = smoothstep(0.22, 0.34, vnoise(q * 11.0 + 3.0) * 0.6 + 0.4 * vnoise(q * 31.0));
      float run = smoothstep(0.62, 0.8, vnoise(vec2(q.x * 26.0, q.y * 1.1))) * smoothstep(-1.25, -0.4, q.y) * step(q.y, -0.35) * step(abs(q.x), 0.6);
      a = mix(a, vec3(0.42, 0.045, 0.03) * brush, max(on * left, run * 0.6));
    }
    vec3 slime = mix(vec3(0.42, 0.5, 0.36), vec3(0.6, 0.62, 0.5), vnoise(vec2(u, p.y) * 2.2));
    a *= mix(vec3(1.0), slime, deep * 0.85); a *= 1.0 - 0.5 * smoothstep(0.05, 0.0, abs(p.y - line));
    return a;
  }
  /** Cut down through all of it: five, one under the other, and nobody has drawn the last three. */
  vec3 chart(vec3 p) {
    vec2 q = vec2(27.4 - p.z, p.y - ${f(PIT + 2)}); vec3 paper = vec3(0.78, 0.74, 0.62) * (0.9 + 0.14 * vnoise(q * 3.0)), ink = vec3(0.13, 0.13, 0.16); float w = fwidth(q.y) * 0.8 + 0.002, a = 0.0;
    q += 0.006 * (vec2(vnoise(q * 11.0), vnoise(q * 11.0 + 5.0)) - 0.5);
    #define LINE(d) a = max(a, 1.0 - smoothstep(0.005, 0.005 + w, abs(d)))
    #define FILL(d) a = max(a, 1.0 - smoothstep(0.0, w, d))
    float round_ = 0.17 * q.x * q.x * 0.5, y = q.y + round_, inside = step(abs(q.x), 1.45);
    // The first is all hills, from one side to the other. The house is no larger than a full stop.
    float hills = 0.86 + 0.05 * sin(q.x * 9.0) + 0.035 * sin(q.x * 21.0 + 1.0);
    if (inside > 0.5) {
      LINE(y - hills); if (y < hills && y > 0.62) a = max(a, 0.35 * (1.0 - smoothstep(0.1, 0.1 + 12.0 * w, abs(fract((q.x + y) * 14.0) - 0.5))));
      FILL(max(abs(q.x - 0.31) - 0.016, abs(y - hills - 0.018) - 0.02));
      for (int i = 0; i < 5; i++) LINE(y - (0.62 - 0.36 * float(i)));
      // A way down from it, that somebody has gone over again and again.
      if (y < hills && y > 0.44) LINE(q.x - 0.31 - 0.012 * sin(y * 60.0));
      // The second: this, trees, something with windows, and a place left empty.
      FILL(max(abs(q.x - 0.31) - 0.13, abs(y - 0.41) - 0.05)); FILL(max(abs(q.x - 0.31) - 0.05, abs(y - 0.34) - 0.05));
      vec2 t = vec2(abs(fract((q.x + 0.35) * 14.0) - 0.5) / 14.0, y - 0.3); if (abs(q.x + 0.12) < 0.24) FILL(max(t.x - 0.028 * (1.0 - t.y / 0.22), abs(t.y - 0.1) - 0.1));
      vec2 b = vec2(q.x + 0.78, y - 0.36); LINE(max(abs(b.x) - 0.2, abs(b.y) - 0.07)); if (abs(b.x) < 0.18) FILL(max(abs(fract(b.x * 18.0) - 0.5) / 18.0 - 0.012, abs(b.y) - 0.025));
      float dash = step(0.5, fract((q.x + y) * 16.0)); vec2 e = vec2(q.x + 1.2, y - 0.4); if (dash > 0.5) LINE(max(abs(e.x) - 0.14, abs(e.y) - 0.1));
      // And from there on.
      if (y < 0.26 && y > -0.82) { float k = floor((0.26 - y) / 0.36), h = vnoise(q * vec2(3.0, 9.0) + k * 5.0); a = max(a, (0.45 + 0.25 * k) * smoothstep(0.25, 0.6, h + 0.18 * k) * (0.6 + 0.4 * vnoise(vec2(q.x * 60.0 + y * 90.0, y * 8.0)))); }
      if (y < -0.82) a *= 0.0;
    }
    return mix(paper, ink, a * 0.88);
  }
  vec3 lined(vec3 p, vec3 n, inout float gloss) {
    float u = wall(p, n), h = p.y - under(p), kept = spotless(p), id = which(p, n), top = 2.1;
    vec2 q = vec2(u + id, h), t = vec2(u, h) / 0.15, c = floor(t), dx = dFdx(t) / 8.0, dy = dFdy(t) / 8.0; float r = hash12(c + 3.0 + id);
    float grime = (1.0 - kept) * (0.5 * smoothstep(0.55, 0.95, vnoise(vec2(q.x * 3.4, h * 0.5 + 9.0))) + 0.5 * smoothstep(0.7, 0.0, h) * vnoise(vec2(q.x * 2.0, h * 3.0)) + 0.2 * vnoise(q * 1.2)), gone = 0.0; vec3 a;
    if (h < top) {
      float bad = (1.0 - kept) * smoothstep(0.52, 0.86, vnoise(q * 0.55 + 20.0) + 0.16 * (vnoise(c * 0.6 + id) - 0.5)); vec4 s = r < bad * 0.8 ? dealt(t, K_CHIPPED, dx, dy, r) : dealt(t, K_TILE, dx, dy, r);
      a = s.rgb * 0.98; gloss = s.a * mix(1.0, 0.3, clamp(grime * 1.6, 0.0, 1.0));
    } else { a = painted(vec3(0.6, 0.65, 0.61), q, (1.0 - kept) * 0.75, gone); gloss = 0.08 * (1.0 - gone); }
    a = mix(a, vec3(0.1, 0.13, 0.13), step(abs(h - top), 0.018));
    return a * mix(vec3(1.0), vec3(0.46, 0.4, 0.31), clamp(grime, 0.0, 0.85));
  }
  /** Painted for somebody to live in: a colour as high as a table, cream above it, and years of hands. */
  vec3 lived(vec3 tint, vec3 p, vec3 n, inout float gloss) {
    float u = wall(p, n), h = p.y - under(p), gone; vec2 q = vec2(u + which(p, n), h);
    vec3 paint_ = mix(tint * 0.45, mix(tint, vec3(0.7, 0.67, 0.56), step(1.05, h)), smoothstep(0.014, 0.018, abs(h - 1.05))), a = painted(paint_, q, 0.62 + 0.3 * smoothstep(0.6, 0.0, h), gone);
    float run = smoothstep(0.6, 0.95, vnoise(vec2(q.x * 3.1, h * 0.4 + 9.0))), foot = smoothstep(0.5, 0.0, h) * vnoise(q * vec2(2.3, 4.0));
    a *= mix(vec3(1.0), vec3(0.6, 0.53, 0.42), clamp(0.35 * run + 0.7 * foot, 0.0, 0.85));
    gloss = 0.22 * step(h, 1.05) * (1.0 - gone); return mix(vec3(0.2, 0.19, 0.17) * skin(vec2(u, h) * M_BOARDS, K_BOARDS).rgb * 4.0, a, smoothstep(0.09, 0.095, h));
  }
  vec3 timber(vec2 q, vec3 tint) { return tint * skin(q * M_BOARDS, K_BOARDS).rgb * 4.0; }
  /** A day out of doors, by somebody who had been told about one: on boards, side by side. It has come off in places. */
  vec3 day(vec3 p, vec3 n, inout float gloss) {
    bool up = n.y < -0.5; float h = p.y - under(p); vec2 q = up ? p.xz : vec2(abs(n.x) > abs(n.z) ? p.z + 40.0 : p.x, h), board = up ? vec2(2.44, 1.22) : vec2(1.22, 2.44), e = abs(fract((q + vec2(0.0, 0.05)) / board) - 0.5) * board;
    vec3 a = up ? skin(q * M_SKY, K_SKY).rgb : texture2D(uDay, q / vec2(${f(DAY_WIDE)}, ${f(DAY_HIGH)})).rgb; if (!up) a *= a;
    vec4 s = skin(q * M_PLASTER + 0.13, K_PLASTER); a *= 0.55 + 1.8 * s.g;
    float wide = 0.36 * (vnoise(q * 0.37 + 11.0) - 0.5) + 0.1 * (vnoise(q * 1.3) - 0.5), edge_ = min(board.x * 0.5 - e.x, board.y * 0.5 - e.y), hold = s.a + wide + 0.10 * smoothstep(0.0, 0.12, edge_) - 0.05, w = fwidth(s.a) * 0.7 + 0.004, gone = smoothstep(0.235 + w, 0.235 - w, hold);
    a = mix(a * (1.0 + 0.2 * smoothstep(0.27, 0.235, hold)), timber(q.yx, vec3(0.42, 0.29, 0.17)) * mix(1.0, 0.55, smoothstep(0.231, 0.247, skin((q + vec2(-0.004, 0.006)) * M_PLASTER + 0.13, K_PLASTER).a + wide)), gone);
    float wet = vnoise(q * 0.7 + 30.0) + 0.1 * vnoise(q * 6.0); if (up) a *= mix(vec3(1.0), vec3(0.72, 0.62, 0.46), smoothstep(0.8, 0.84, wet) * (1.0 - 0.6 * smoothstep(0.85, 0.93, wet)));
    float seam = smoothstep(0.0025, 0.0045 + fwidth(edge_), edge_); a *= mix(0.32, 1.0, seam);
    // What holds each of them up.
    vec2 k = abs(fract(vec2(q.x / board.x, (q.y + 0.05) / 0.61) + vec2(0.5, 0.0)) - 0.5) * vec2(board.x, 0.61); float nail = length(vec2(abs(k.x) - 0.035, k.y - 0.02)); a *= mix(0.45, 1.0, smoothstep(0.004, 0.006, nail));
    gloss = 0.05; return a;
  }
  float along(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
  /** It comes on a roll. */
  vec3 lawn(vec2 q) {
    vec3 a = skin(q * M_TURF, K_TURF).rgb, b = skin(q.yx * M_TURF * 0.73 + 0.4, K_TURF).rgb; a = mix(a, b, 0.4) * 1.5; a *= (0.9 + 0.2 * step(0.5, fract(q.x / 2.4))) * (0.8 + 0.4 * vnoise(q * 0.7));
    float seam = abs(fract(q.x / 1.2) - 0.5) * 1.2, bald = smoothstep(0.7, 0.86, vnoise(q * 0.8 + 4.0) + 0.6 * (a.g - 0.12)); a = mix(a, vec3(0.2, 0.19, 0.11) * (0.5 + 4.0 * b.g), bald * 0.7); return a * mix(0.5, 1.0, smoothstep(0.6, 0.592, seam));
  }
  /** Where they played: grass by the metre, a way trodden by nobody that was laid out in one afternoon, and something softer wherever one might fall. */
  vec3 ground(vec3 p) {
    vec2 q = p.xz; float wob = 0.16 * (vnoise(q * 0.9) - 0.5), way = 1e3;
    way = min(way, along(q, vec2(8.2, 17.45), vec2(12.0, 18.1))); way = min(way, along(q, vec2(12.0, 18.1), vec2(20.4, 18.7))); way = min(way, along(q, vec2(20.4, 18.7), vec2(24.4, 22.8))); way = min(way, along(q, vec2(24.4, 22.8), vec2(26.6, 23.7)));
    way = min(way, along(q, vec2(5.0, 24.7), vec2(24.6, 24.5))); way = min(way, along(q, vec2(12.0, 18.1), vec2(11.8, 24.5))); way = min(way, along(q, vec2(9.6, 17.6), vec2(7.4, 13.8))); way = min(way, along(q, vec2(20.4, 18.7), vec2(20.6, 13.0)));
    way = min(way - 0.72, max(q.x - 9.4, max(${f(STEPS.landing.z0)} - q.y, q.y - ${f(STEPS.landing.z1)}))) + wob;
    vec2 w = abs(q - vec2(${f(SWINGS.x + SWINGS.step * 1.5)}, ${f(SWINGS.z)})) - vec2(2.0, 0.9); float soft_ = length(max(w, 0.0)) - 0.6;
    soft_ = min(soft_, min(length(q - vec2(${f(ROUND.x)}, ${f(ROUND.z)})) - 2.05, length(q - vec2(${f(DOME.x)}, ${f(DOME.z)})) - 2.1));
    w = abs(q - vec2(${f(FORT.x)}, ${f(FORT.z)})) - vec2(3.0, 1.0); soft_ = min(soft_, length(max(w, 0.0)) - 0.7); w = abs(q - vec2(${f(SEESAW.x)}, ${f(SEESAW.z)})) - vec2(1.5, 0.1); soft_ = min(soft_, length(max(w, 0.0)) - 0.7);
    vec3 a = lawn(q), sand_ = skin(q * M_PATH, K_PATH).rgb * (0.85 + 0.3 * vnoise(q * 0.6)), rubber = skin(q * M_RUBBER, K_RUBBER).rgb * 1.7 * (0.88 + 0.2 * vnoise(q * 1.1));
    // A kerb of boards on edge, and what the feet have carried over it.
    float grass_ = 0.05 * (skin(q * M_TURF * 1.7, K_TURF).g - 0.1); vec3 kerb = timber(q * vec2(1.0, 0.9), vec3(0.36, 0.29, 0.21)); a = mix(a, sand_ * 0.8, 0.5 * smoothstep(0.45, 0.1, way + 0.3 * vnoise(q * 9.0))); a *= mix(0.55, 1.0, smoothstep(0.04, 0.11, way + grass_)); a = mix(a, kerb, smoothstep(0.045, 0.04, way)); a = mix(a, sand_ * mix(0.6, 1.0, smoothstep(0.0, -0.07, way)), smoothstep(0.004, 0.0, way));
    vec2 t = abs(fract(q) - 0.5); rubber *= mix(0.5, 1.0, smoothstep(0.5, 0.492, max(t.x, t.y))); a *= mix(0.6, 1.0, smoothstep(0.0, 0.06, soft_)); return mix(a, rubber, smoothstep(0.006, 0.0, soft_));
  }
  vec3 poured(vec3 p, inout float gloss) {
    vec2 q = p.xz; float kept = spotless(p), seam = abs(fract(q.x / 1.4) - 0.5) * 1.4; vec4 s = skin(q * M_TERRAZZO, K_TERRAZZO); vec3 a = s.rgb * 0.95; a *= mix(0.55, 1.0, smoothstep(0.7, 0.695, seam));
    float stain = (1.0 - kept) * smoothstep(0.52, 0.85, vnoise(q * 0.8 + 3.0) * 0.7 + 0.35 * vnoise(q * 3.1)), wet = (1.0 - kept) * smoothstep(0.6, 0.72, vnoise(q * 0.55 + 14.0));
    a *= mix(vec3(1.0), vec3(0.42, 0.36, 0.28), stain * 0.75) * mix(1.0, 0.62, wet);
    gloss = mix(s.a * mix(1.0, 0.4, stain), 0.95, wet); return a;
  }
  /** Sawn from a trunk that lay along the first of three: its sides, and where it was cut across. */
  vec3 sawn(vec3 p, vec3 n) { vec3 a = abs(n); vec2 q = a.x > a.y && a.x > a.z ? p.yz * vec2(0.35, 1.0) + 0.3 : a.y > a.z ? p.xz : p.xy; q += vec2(0.31, 0.17) * floor(dot(p.yz, vec2(3.0, 5.0)) * 0.7); return skin(q * M_BOARDS, K_BOARDS).rgb * (a.x > a.y && a.x > a.z ? 2.8 : 4.0); }`;

const SUN = SUN_DIRECTION;
/** The sun comes over the walls of the yard, and through the panes round it onto the floor behind them. */
const SUNSHINE = /* glsl */ `
  // How high the floor is there: paint and dirt begin again on each, and go up with the stairs.
  float storey(vec3 p) {
    if (p.x > ${f(LANES.south_last.x0 - 0.02)} && p.x < ${f(LANES.south_first.x1 + 0.02)} && p.z > ${f(LANES.south_first.z0 - 0.02)} && p.z < ${f(LANES.south_first.z1 + 0.02)}) { float k = ${f(UP / 2)} * clamp((${f(STAIRS.south.foot)} - p.z) / ${f(STAIRS.south.foot - STAIRS.south.turn)}, 0.0, 1.0); return p.x > ${f((LANES.south_first.x0 + LANES.south_last.x1) / 2)} ? k : ${f(UP)} - k; }
    if (p.x > ${f(LANES.west_first.x0 - 0.02)} && p.x < ${f(LANES.west_first.x1 + 0.02)} && p.z > ${f(LANES.west_last.z0 - 0.02)} && p.z < ${f(LANES.west_first.z1 + 0.02)}) { float k = ${f(UP / 2)} * clamp((${f(STAIRS.west.foot)} - p.x) / ${f(STAIRS.west.foot - STAIRS.west.turn)}, 0.0, 1.0); return p.z > ${f((LANES.west_first.z0 + LANES.west_last.z1) / 2)} ? k : ${f(UP)} - k; }
    return p.y > ${f(UP - 0.1)} && p.x < ${f(AREAS.south.x1 + 0.05)} ? ${f(UP)} : 0.0;
  }
  float past(float d) { return smoothstep(-0.02, 0.02 + fwidth(d), d); }
  float pane(float u, float y) { return past(y - ${f(PANES.y0 + 0.05)}) * past(${f(PANES.y1 - 0.05)} - y) * past(abs(u) - 0.024) * past(${f(PANES.half - 0.05)} - abs(u)); }
  float sunny(vec3 p, vec3 n) {
    const vec3 S = vec3(${f(SUN.x)}, ${f(SUN.y)}, ${f(SUN.z)});
    float d = max(0.0, dot(n, S));
    if (d <= 0.0) return 0.0;
    if (p.x > ${f(Y.x0 - 0.15)} && p.x < ${f(Y.x1 + 0.15)} && p.z > ${f(Y.z0 - 0.15)} && p.z < ${f(Y.z1 + 0.15)} && p.y < 9.0) {
      vec2 t = max(vec2(0.0), vec2(${f(Y.x1)} - p.x, ${f(Y.z1)} - p.z)) / S.xz;
      return d * past(p.y + S.y * min(t.x, t.y) - ${f(Y.h + 0.09)});
    }
    vec3 q = vec3(0.0);
    if (p.x < ${f(Y.x0)} && p.x > ${f(AREAS.west.x0 - 0.02)}) {
      q = p + S * ((${f(Y.x0 - 0.1)} - p.x) / S.x);
      float u = 9.0; ${PANES.z.map((z) => `u = min(u, abs(q.z - ${f(z)}));`).join(' ')}
      if (q.z > ${f(Y.z0)} && q.z < ${f(Y.z1)}) return d * pane(u, q.y);
    }
    if (p.z < ${f(Y.z0)} && p.z > ${f(AREAS.south.z0 - 0.02)} && p.x > ${f(AREAS.south.x0 - 0.02)} && p.x < ${f(AREAS.south.x1 + 0.02)}) {
      q = p + S * ((${f(Y.z0 - 0.1)} - p.z) / S.z);
      float u = 9.0; ${PANES.x.map((x) => `u = min(u, abs(q.x - ${f(x)}));`).join(' ')}
      if (q.x > ${f(Y.x0)} && q.x < ${f(Y.x1)}) return d * pane(u, q.y);
    }
    return 0.0;
  }`;

/**
 * Everything built behind the blue door. `shift` is where its origin is: the first of it is drawn a
 * second time under the house, and has to look exactly the same there.
 */
export const createCorridorMaterial = (light: CorridorLighting, shift = new Vector3(0, CORRIDOR_Y, 0), place: 'corridor' | 'school' | 'lab' = 'corridor'): ShaderMaterial => {
  const school = place === 'school', lab = place === 'lab';
  return new ShaderMaterial({
    name: place,
    ...(school ? { defines: { SCHOOL: '' } } : lab ? { defines: { LAB: '' } } : {}),
    uniforms: {
      ...shared, uShift: { value: shift }, uLamps: { value: light.lamps }, uTubes: { value: light.tubes }, uOutside: { value: light.outside }, uBeyond: { value: light.beyond }, uOut: light.out, uPassing: light.passing, ...(light instanceof SchoolLighting && { uDry: light.dry, uWithin: light.within, uHall: light.hall, uWorn: worn }),
    },
    vertexShader: /* glsl */ `
      attribute vec4 _tint; attribute vec4 _misc; attribute vec4 _light;
      varying vec3 vTint; varying vec4 vMisc; varying vec4 vLight; varying vec3 vWorld; varying vec3 vN; varying vec3 vP; varying vec3 vO; varying vec3 vNo;
      uniform vec3 uShift;
      void main() {
        // In metres of its own, whichever way it has been turned since.
        vO = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vNo = normal;
        vTint = _tint.rgb * _tint.rgb; vMisc = _misc; vLight = _light;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vP = w.xyz - uShift; vN = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint; varying vec4 vMisc; varying vec4 vLight; varying vec3 vWorld; varying vec3 vN; varying vec3 vP; varying vec3 vO; varying vec3 vNo;
      uniform vec3 uShift, uLamps, uTubes, uOutside, uBeyond; uniform vec2 uOut, uPassing;
      ${GLSL_NOISE} ${GLSL_SURFACES} ${GLSL_TORCH} ${glslMeadow(isTouchDevice())}
      ${school ? SUNSHINE + YEARS : ''}

      // Metres walked from the blue door.
      float walked(vec2 p) {
        float s = 0.0;
        ${LEG_IDS.map((id) => {
          const { from: [ax, az], to: [bx, bz], w, s } = LEGS[id], along = az === bz;
          const lo = [Math.min(ax, bx) - w, Math.min(az, bz) - w], hi = [Math.max(ax, bx) + w, Math.max(az, bz) + w], n = Math.abs(bx - ax) + Math.abs(bz - az);
          return `if (p.x > ${f(lo[0]! - 0.5)} && p.y > ${f(lo[1]! - 0.5)} && p.x < ${f(hi[0]! + 0.5)} && p.y < ${f(hi[1]! + 0.5)}) s = max(s, ${f(s)} + clamp((${along ? `p.x - ${f(ax)}` : `p.y - ${f(az)}`}) * ${f(Math.sign(along ? bx - ax : bz - az))}, 0.0, ${f(n)}));`;
        }).join('\n        ')}
        if (p.x > ${f(ROOM.x0 - 0.25)} && p.y > ${f(ROOM.z0 - 0.3)} && p.y < ${f(ROOM.z1 + 0.3)}) s = ${f(ROOM.s)};
        #ifdef SCHOOL
        s = 100.0;
        #endif
        return s;
      }
      // Joints between tiles, that melt away before they are too thin to draw.
      float joint(vec2 t, float thick) { vec2 e = abs(fract(t) - 0.5); float f = max(fwidth(t.x), fwidth(t.y)); return mix(smoothstep(0.5 - thick - f, 0.5 - thick + f * 0.5 + 0.004, max(e.x, e.y)), thick * 4.0, smoothstep(0.12, 0.5, f)); }
      float edge(float d) { return smoothstep(0.0, 0.004 + fwidth(d), d); }

      ${lab ? GLSL_SKINS + LINED : ''}
      // The hall upstairs, as it is upstairs.
      vec3 paper(float u, float h) {
        float stripe = smoothstep(0.42, 0.44, abs(fract(u * 5.5) - 0.5));
        vec2 k = vec2(u * 5.5, h * 5.5 + floor(u * 5.5) * 0.5);
        float spot = 1.0 - smoothstep(0.09, 0.12, length(fract(k) - 0.5));
        vec3 c = mix(vec3(0.8, 0.7, 0.47), vec3(0.66, 0.5, 0.29), max(stripe * 0.75, spot * 0.5));
        return mix(vec3(0.8, 0.77, 0.67), c * (0.87 + 0.2 * vnoise(vec2(u, h) * 1.3)), smoothstep(0.1, 0.107, h));
      }
      vec3 paint(float u, float h) {
        vec3 low = vec3(0.32, 0.44, 0.38), high = vec3(0.76, 0.74, 0.63);
        // Shoulders and satchels have gone along here for years. Nobody's.
        low *= 0.86 + 0.2 * vnoise(vec2(u * 1.7, h * 5.0)); high *= 0.9 + 0.13 * vnoise(vec2(u * 0.8, h * 1.1));
        high = mix(high * 0.82, high, smoothstep(0.0, 0.5, h - 1.25 + 0.25 * vnoise(vec2(u * 2.6, 4.0))));
        vec3 c = mix(low, high, step(1.2, h));
        c = mix(vec3(0.2, 0.27, 0.25), c, smoothstep(0.018, 0.022, abs(h - 1.2)));
        return mix(vec3(0.17, 0.17, 0.16), c, smoothstep(0.12, 0.125, h));
      }
      vec3 boards(vec2 q) {
        vec2 b = vec2(q.x * 7.0, q.y * 0.5 + hash12(vec2(floor(q.x * 7.0), 1.0)) * 7.0);
        float seam = min(smoothstep(0.0, 0.05, fract(b.x)), smoothstep(0.0, 0.006, fract(b.y)));
        return mix(vec3(0.4, 0.21, 0.09), vec3(0.56, 0.32, 0.15), hash12(floor(b)) * 0.7 + 0.3 * vnoise(vec2(q.x * 30.0, q.y * 2.0))) * mix(0.45, 1.0, seam);
      }
      vec3 lino(vec2 q) {
        vec2 t = q * 2.0, c = floor(t);
        vec3 a = mix(vec3(0.5, 0.52, 0.44), vec3(0.42, 0.46, 0.4), mod(c.x + c.y, 2.0)) * (0.93 + 0.1 * hash12(c));
        a = mix(a, vec3(0.62, 0.6, 0.5), step(0.8, vnoise(q * 75.0)) * 0.5);
        return a * mix(1.0, 0.72, joint(t, 0.01)) * (0.86 + 0.18 * vnoise(q * 1.3));
      }
      /** What children draw. All of them have drawn the same. */
      vec3 drawing(vec2 q, float id) {
        q += 0.02 * (vec2(vnoise(q * 9.0 + id), vnoise(q * 9.0 - id)) - 0.5) + 0.05 * (vec2(hash12(vec2(id, 3.0)), hash12(vec2(id, 5.0))) - 0.5);
        float wax = 0.72 + 0.4 * vnoise(q * vec2(26.0, 90.0) + id * 7.0), top = -0.18 + 0.3 * exp(-pow((q.x - 0.1) * 2.6, 2.0));
        vec3 c = vec3(0.9, 0.86, 0.75);
        c = mix(c, vec3(0.42, 0.62, 0.84), 0.55 * wax * step(0.52, q.y + 0.08 * vnoise(q * 14.0 + id)));
        c = mix(c, vec3(0.2, 0.46, 0.1) * wax, smoothstep(0.02, 0.0, q.y - top));
        vec2 h = q - vec2(0.1, top - 0.01);
        c = mix(c, vec3(0.62, 0.2, 0.14) * wax, step(abs(h.x), 0.19 - max(0.0, h.y - 0.17) * 1.3) * step(0.17, h.y) * step(h.y, 0.32));
        c = mix(c, vec3(0.2, 0.17, 0.16), step(abs(max(abs(h.x) - 0.14, abs(h.y - 0.085) - 0.085)), 0.008));
        c = mix(c, vec3(0.16, 0.34, 0.6), step(abs(h.x), 0.03) * step(abs(h.y - 0.05), 0.05));
        // In one there is somebody in the doorway.
        if (id == 6.0) c = mix(c, vec3(0.05), step(length(h - vec2(0.24, 0.07)), 0.022) + step(abs(h.x - 0.24), 0.008) * step(abs(h.y - 0.02), 0.04));
        return c;
      }
      vec3 parquet(vec2 q) {
        vec2 c = floor(q * 2.5), l = fract(q * 2.5); if (mod(c.x + c.y, 2.0) > 0.5) l = l.yx;
        float k = floor(l.x * 5.0), seam = smoothstep(0.0, 0.06, fract(l.x * 5.0)) * smoothstep(0.0, 0.012, l.y);
        return mix(vec3(0.46, 0.26, 0.11), vec3(0.6, 0.37, 0.18), hash12(c * 7.0 + k)) * (0.86 + 0.2 * vnoise(vec2(l.x * 40.0, l.y * 5.0) + c)) * mix(0.55, 1.0, seam);
      }
      vec3 tiles(float u, float h) {
        vec2 t = vec2(u, h) * 6.667;
        vec3 c = mix(vec3(0.8, 0.8, 0.73), vec3(0.72, 0.75, 0.69), hash12(floor(t)));
        c = mix(c, vec3(0.62, 0.42, 0.16), step(abs(h - 1.575), 0.075));
        c = mix(c * mix(1.0, 0.66, joint(t, 0.028)), vec3(0.78, 0.74, 0.6) * (0.92 + 0.1 * vnoise(vec2(u, h) * 1.3)), step(1.65, h));
        return c;
      }

      void main() {
        vec3 n = normalize(vN), toEye = normalize(cameraPosition - vWorld), albedo = vTint, p = vP;
        int kind = int(vMisc.z * 255.0 + 0.5);
        vec4 L = vLight * vLight * 4.0;
        #ifdef SCHOOL
          p.y -= storey(p);
        #endif
        float s = walked(p.xz), on = smoothstep(uOut.x - uOut.y, uOut.x + uOut.y, s), gloss = vMisc.w;
        float turned = smoothstep(${f(TURNS.from)}, ${f(TURNS.to)}, s);
        if (kind == 1) {
          float u = abs(n.x) > abs(n.z) ? p.z : p.x, h = p.y;
          if (n.y > 0.6) {
            // Board by board, and tile by tile.
            float is = step(hash12(floor(p.xz * 2.0) + 7.0) * 0.98 + 0.01, turned);
            albedo = mix(boards(s > 3.6 && s < 8.8 || s > 50.2 ? p.xz : p.zx), lino(p.xz), is);
            gloss = 0.35 * is;
          } else if (n.y < -0.6) {
            vec2 e = abs(fract(p.xz * vec2(0.8333)) - 0.5);
            albedo = vec3(0.84, 0.81, 0.72) * (0.92 + 0.09 * vnoise(p.xz * 1.6));
            albedo *= mix(1.0, 0.72, smoothstep(0.488, 0.492, max(e.x, e.y)) * step(31.2, s));
          } else {
            // Strips of paper that have been taken down, or have not been put up.
            float torn = 0.02 * (vnoise(vec2(h * 9.0, floor(u * 1.1))) - 0.5), strip = floor((u + torn) * 1.1), at_ = fract((u + torn) * 1.1);
            float side = dot(n.xz, vec2(1.0, 2.0)), is = step(hash12(vec2(strip, side * 3.0 + 11.0)) * 0.98 + 0.01, turned);
            float next = step(hash12(vec2(strip + 1.0, side * 3.0 + 11.0)) * 0.98 + 0.01, turned);
            albedo = mix(paper(u, h), paint(u, h), is);
            if (is != next) albedo *= mix(0.6, 1.0, smoothstep(0.0, 0.02, 1.0 - at_));
            gloss = 0.25 * is * step(h, 1.2);
          }
        }
        else if (kind == 2) {
          albedo = parquet(p.xz); gloss = 0.5;
          // Where a ball has been, for years: lines for a game nobody is playing.
          vec2 q = abs(p.xz - vec2(-28.4, 55.8)); float line = min(abs(length(p.xz - vec2(-28.4, 55.8)) - 1.8), min(abs(max(q.x - 4.6, q.y - 6.6)), q.x));
          albedo = mix(vec3(0.75, 0.7, 0.58), albedo, 0.35 + 0.65 * smoothstep(0.025, 0.03, line));
        }
        else if (kind == 4) { if (n.y > 0.6) { vec2 t = p.xz * 3.333; vec2 c = floor(t); albedo = mix(vec3(0.62, 0.58, 0.48), vec3(0.34, 0.2, 0.15), mod(c.x + c.y, 2.0)) * (0.9 + 0.12 * hash12(c)) * mix(1.0, 0.7, joint(t, 0.015)); gloss = 0.5; } else { albedo = tiles(abs(n.x) > abs(n.z) ? p.z : p.x, p.y); gloss = 0.3 * step(p.y, 1.65); } }
        // Outside, plaster that rain has run down.
        else if (kind == 5) { float u = abs(n.x) > abs(n.z) ? p.z : p.x; albedo *= 0.8 + 0.16 * vnoise(vec2(u * 3.0, p.y * 0.7)) + 0.1 * vnoise(p.xy * 11.0 + p.z * 11.0); albedo = mix(albedo * vec3(0.55, 0.6, 0.5), albedo, smoothstep(0.0, 0.9, p.y - 0.5 * vnoise(vec2(u * 1.4, 2.0)))); }
        else if (kind == 14) { float blade = vnoise(p.xz * vec2(23.0, 31.0)), patch_ = vnoise(p.xz * 1.1); albedo *= 0.62 * mix(vec3(0.72, 0.78, 0.6), vec3(1.12, 1.1, 0.95), patch_) * (0.7 + 0.5 * blade); }
        else if (kind == 21) { albedo *= 0.82 + 0.3 * vnoise(vec2(p.x * 1.4 + p.z, p.y * 2.2)) + 0.5 * smoothstep(0.62, 0.95, vnoise(vec2(p.x * 0.9 + p.y * 1.7, p.y * 2.6 - p.x))); }
        else if (kind == 22) { float k = fract(p.z * 55.0); albedo *= mix(0.75, 1.0, smoothstep(0.0, 0.12, k)); albedo = mix(albedo, vec3(0.1, 0.12, 0.24), step(0.35, k) * step(k, 0.75) * step(0.45, vnoise(vec2(p.x * 160.0, floor(p.z * 55.0) * 3.0))) * step(p.z, 16.83)); }
        else if (kind == 23) { float a = abs(p.z - 5.2), z = min(abs(a - 0.36), abs(a - 0.33)); albedo *= 0.8 + 0.3 * vnoise(p.xz * 60.0); albedo = mix(vec3(0.62, 0.52, 0.3), albedo, smoothstep(0.004, 0.008, z)); vec2 k = abs(fract(vec2(p.x * 2.4, a * 2.4 + 0.5)) - 0.5); albedo = mix(albedo, vec3(0.12, 0.16, 0.2), step(k.x + k.y, 0.2) * step(a, 0.28)); }
        #ifdef LAB
        else if (kind == 40) albedo = lived(vTint, p, n, gloss);
        else if (kind == 41) { vec4 s_ = skin(p.xz * M_LINO, K_LINO); float worn_ = smoothstep(0.55, 0.85, vnoise(p.xz * 0.9 + 5.0)); albedo = vTint * s_.rgb * 4.0 * mix(vec3(1.0), vec3(0.7, 0.64, 0.54), worn_ * 0.6); gloss = s_.a * (1.0 - 0.7 * worn_); }
        else if (kind == 42) albedo *= day(p, n, gloss);
        else if (kind == 44) albedo = ground(p);
        else if (kind == 43) albedo *= lawn(p.xz);
        // Painted, metal and wood; a hedge, or what passes for one; and everything the house had, as it looks from nearer by.
        else if (kind == 45) { vec4 s_ = skin(onto(vO, vNo) * M_ENAMEL, K_ENAMEL); albedo *= s_.rgb * 4.0; gloss *= s_.a * 1.8; }
        else if (kind == 46) { vec3 b_ = sawn(vO.xyz, vNo); albedo *= mix(vec3(1.0), b_, 0.45) * mix(vec3(1.0), skin(onto(vO, vNo) * M_ENAMEL + 0.4, K_ENAMEL).rgb * 4.0, 0.7); }
        else if (kind == 47) { vec4 s_ = skin(onto(vO, vNo) * M_LEAVES, K_LEAVES); albedo *= s_.rgb * 4.2; gloss = s_.a * 0.5; }
        else if (kind == 16) albedo *= sawn(vO, vNo);
        else if (kind == 19) albedo *= sawn(vO.yxz, vNo.yxz);
        else if (kind == 20) albedo *= sawn(vO.zyx, vNo.zyx);
        else if (kind == 17) albedo *= skin(onto(vO, vNo) * M_CLOTH, K_CLOTH).rgb * 4.0 * (0.9 + 0.2 * vnoise(vO.xy * 5.0 + vO.z * 4.0));
        #endif
        // Where on the sheet it is, is told by its colour.
        else if (kind >= 30) albedo = drawing(vTint.rg - 0.5, float(kind - 30));
        else if (kind == 6) { albedo *= (n.y > 0.6 ? woodGrain(p.x, p.zy) : woodGrain(p.y, p.xz)) * (0.9 + 0.16 * vnoise(p.xz * 3.0 + p.y)); }
        // As the house has them: sawn along x, y or z, cloth, hide, and a worktop with specks in it.
        else if (kind == 16) albedo *= woodGrain(p.x, p.yz) * (0.92 + 0.12 * vnoise(p.xz * 2.0 + p.y));
        else if (kind == 19) albedo *= woodGrain(p.y, p.xz) * (0.92 + 0.12 * vnoise(p.xz * 2.0 + p.y));
        else if (kind == 20) albedo *= woodGrain(p.z, p.xy) * (0.92 + 0.12 * vnoise(p.xz * 2.0 + p.y));
        else if (kind == 17) { vec2 t = vec2(p.x + p.z, p.y + p.z * 0.31) * 900.0; albedo *= mix(0.8 + 0.35 * abs(sin(t.x) * sin(t.y)), 0.94, smoothstep(0.6, 2.4, max(fwidth(t.x), fwidth(t.y)))) * (0.92 + 0.14 * vnoise(p.xy * 9.0 + p.z * 7.0)); }
        else if (kind == 24) { vec3 t = mod(p, 8.0) * 520.0; albedo *= 0.94 + 0.12 * vnoise(p.xy * 14.0 + p.z * 11.0) + 0.45 * (1.0 - smoothstep(0.5, 1.6, length(fwidth(t)))) * (pebbles(t) - 0.5); }
        else if (kind == 26) { vec2 t = p.xz * 130.0; float near = 1.0 - smoothstep(0.35, 1.2, max(fwidth(t.x), fwidth(t.y))); albedo *= 1.0 - near * 0.16 * smoothstep(0.62, 0.8, vnoise(t)) + near * 0.06 * smoothstep(0.6, 0.8, vnoise(t * 1.7 + 9.0)); }
        #ifdef LAB
        else if (kind == 7) albedo = lined(p, n, gloss);
        else if (kind == 8) albedo = poured(p, gloss);
        else if (kind == 10) albedo = drowned(albedo * concrete(p, n), p, n);
        else if (kind == 28) albedo = chart(p);
        else if (kind == 11) { float clod = vnoise(p.xz * 9.0 + p.y * 7.0); albedo *= 0.55 + 0.5 * clod + 0.35 * vnoise(p.xz * 37.0 + p.y * 31.0); }
        // Light goes in, and some of it does not come out again where it should.
        else if (kind == 27) albedo *= 0.45 + 1.1 * pebbles(p * 9.0 + n * 3.0) + 1.3 * smoothstep(0.62, 0.75, pebbles(p * 17.0 + reflect(-toEye, n) * 2.5));
        #endif
        else if (kind == 9) { albedo *= 0.72 + 0.42 * vnoise(p.xy * 6.0 + p.z * 5.0); }

        #ifdef SCHOOL
        if (uDry > 0.5) {
          // Real windows look out at what there really is.
          if (kind == 3) discard;
          albedo = years(albedo, p, n, kind, gloss);
          // Of all the lamps, one.
          on = step(${f(HALL.x0)}, p.x) * uHall;
        }
        #endif
        vec3 light = (uLamps * L.r + uTubes * L.g) * on + uOutside * L.b + uBeyond * L.a + vec3(0.006, 0.007, 0.011);
        #ifdef SCHOOL
        light += uBeyond * 1.75 * (uDry > 0.5 ? 0.3 * step(${f(Y.x0 - 0.15)}, p.x) * step(p.x, ${f(Y.x1 + 0.15)}) * step(${f(Y.z0 - 0.15)}, p.z) * step(p.z, ${f(Y.z1 + 0.15)}) * (0.6 + 0.4 * n.y) : sunny(p, n));
        #endif
        #ifdef SCHOOL
        // An even grey day: nothing burns out by the windows, and it gets to every corner.
        if (uDry > 0.5) { light += 0.045; light /= 1.0 + 0.45 * max(0.0, dot(light, vec3(0.3, 0.6, 0.1)) - 0.7); light *= mix(1.0, max(uHall, 0.3 * smoothstep(${f(HALL.x0 + 5)}, ${f(HALL.x0)}, p.x)), step(${f(HALL.x0 - 0.05)}, p.x)); }
        #endif
        light += torchLight(vWorld, n);
        vec3 color = albedo * light;
        float fres = pow(1.0 - max(0.0, dot(n, toEye)), 4.0);
        vec3 r = reflect(-toEye, n);
        float picture = windowIn(r);
        if (kind == 18) color = light * mix(albedo, vec3(1.0), fres * 0.6) * (0.14 + metalSees(r, gloss, picture));
        else color += light * gloss * (fres * 0.32 + 0.16 * smoothstep(0.82, 0.97, r.y) + (kind == 1 ? 0.0 : 0.4 * gloss * picture));
        ${lab ? `vec3 own = vTint.b > vTint.r * 0.8 ? (p.z > 31.15 && p.x > ${f(LAB.fifth.x0 - 0.1)} ? uOutside : uTubes) * 1.2 : vTint.g > 0.2 ? (p.z > ${f(LAB.garden.z0)} && p.z < ${f(LAB.garden.z1)} && p.x > ${f(LAB.garden.x0)} || p.x > ${f(LAB.play.x0)} && p.z < ${f(LAB.play.z1)} && p.y > ${f(HOLLOW + 3.6)} ? uOutside * 1.3 : uLamps * 0.95) : p.z > 22.0 && p.y < ${f(DOWN - 1)} ? uBeyond * 1.6 : vec3(1.7);
        if (kind == 27) color += vTint * (0.035 + 0.25 * fres);` : ''}
        color += vTint * vMisc.x * ${lab ? 'own' : school ? '(vTint.b < vTint.r * 0.8 ? uLamps * 1.1 : uTubes * 1.15)' : '(s > 31.2 ? uTubes * 1.15 : uLamps * 0.95)'} * mix(0.02, 1.0, on);
        if (kind == 3) color = meadow(p, cameraPosition - uShift);
        else if (kind == 12) {
          // Glass with a wire in it, and too much light behind.
          vec2 w = vec2(p.x + p.z + p.y, p.x + p.z - p.y) * 14.0, g = abs(fract(w) - 0.5);
          float fine = max(fwidth(w.x), fwidth(w.y)), wire = 1.0 - 0.3 * mix(smoothstep(0.44 - fine, 0.48, max(g.x, g.y)), 0.12, smoothstep(0.15, 0.5, fine));
          vec3 e = cameraPosition - uShift, d = -toEye; float t = (${f(END.z + 1.6)} - e.z) / max(d.z, 0.05); vec2 q = vec2(e.x + d.x * t - ${f(END.x)}, e.y + d.y * t);
          float who = length(vec2((q.x - uPassing.x) / 0.26, max(0.0, q.y - 1.25) / 0.45));
          float glow = 0.82 + 0.18 * vnoise(q * vec2(1.2, 0.7) + 3.0);
          #ifdef SCHOOL
          // Frosted, with nothing but daylight on the other side.
          color = uOutside * (0.8 + 0.12 * vnoise(vec2(p.x + p.z, p.y) * 0.9) + 0.1 * smoothstep(0.5, 3.0, p.y)) * wire;
          if (uDry > 0.5) {
            // With years of dust on it. From outside it only gives back the sky.
            float dirt = shed(vec2(p.x + p.z, p.y) * 1.3) + 0.25 * smoothstep(1.0, 0.0, abs(fract(p.y) - 0.5));
            color = uWithin > 0.5 ? color * mix(vec3(0.78, 0.76, 0.7), vec3(0.42, 0.37, 0.29), smoothstep(0.35, 0.8, dirt)) : mix(vec3(0.05, 0.05, 0.048), vec3(0.24, 0.225, 0.195), smoothstep(0.3, 0.8, dirt)) + uHaze * 0.35 * fres;
          }
          #else
          color = uBeyond * glow * wire * mix(1.0, 0.45 + 0.55 * smoothstep(0.55, 1.5, who), uPassing.y) * 0.72;
          // From the other side there is only a corridor behind it.
          if (e.z > ${f(END.z)}) color *= 0.22;
          #endif
        }
        else if (kind == 13) color += vec3(0.02, 0.026, 0.028) + fres * light * 0.4;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
};
