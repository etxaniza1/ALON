import { Color, ShaderMaterial, Vector3, Vector4 } from 'three';
import { DENS_Y, DEN_IDS, ROOMS } from '../world/burrows/layout.ts';
import { GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

/** How many rooms can have their own idea of how bright they are at once. */
export const DIMS = 3;

/** The parts of the light under the ground. Baked apart, so each can be changed without the others. */
export class DenLighting {
  readonly lamps = new Color(1.62, 1.3, 0.93);
  readonly screens = new Color(0, 0, 0);
  /** The set in the parlour has a colour of its own; the wall of them shares the other. */
  readonly parlour = new Color(0, 0, 0);
  readonly outside = new Color(0.75, 0.9, 1.1);
  readonly stage = new Color(0, 0, 0);
  /** Which outside the painted windows show: 0 hills by day, 1 hills by night, 2 a street, 3 water. */
  readonly view = { value: 0 };
  /** x, z, radius, and how much of the lamps is left there. */
  readonly dims = { value: Array.from({ length: DIMS }, () => new Vector4(0, 0, 0, 1)) };
  /** 0 floor of plastic, 1 real grass coming through. */
  readonly grass = { value: 0 };
}

const f = (n: number): string => n.toFixed(2);
const INDEX = Object.fromEntries(DEN_IDS.map((id, i) => [id, i])) as Record<(typeof DEN_IDS)[number], number>;

const VERTEX = /* glsl */ `
  attribute vec4 _tint; attribute vec4 _misc; attribute vec4 _light;
  varying vec3 vTint; varying vec4 vMisc; varying vec4 vLight; varying vec3 vWorld; varying vec3 vN; varying vec3 vP;
  uniform vec3 uShift;
  void main() {
    vTint = _tint.rgb * _tint.rgb; vMisc = _misc; vLight = _light;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz; vP = w.xyz - uShift; vN = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/**
 * Everything built into The Burrows. `shift` is where their origin is: the bends are drawn a second
 * time in the hills, and have to look exactly the same there.
 */
export const createDenMaterial = (light: DenLighting, shift = new Vector3(0, DENS_Y, 0)): ShaderMaterial =>
  new ShaderMaterial({
    name: 'den',
    uniforms: {
      ...shared, uShift: { value: shift }, uLamps: { value: light.lamps }, uScreens: { value: light.screens }, uParlour: { value: light.parlour }, uOutside: { value: light.outside }, uStage: { value: light.stage },
      uView: light.view, uDims: light.dims, uGrass: light.grass,
    },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      varying vec3 vTint; varying vec4 vMisc; varying vec4 vLight; varying vec3 vWorld; varying vec3 vN; varying vec3 vP;
      uniform vec3 uLamps, uScreens, uParlour, uOutside, uStage; uniform float uView, uGrass, uTime; uniform vec4 uDims[${DIMS}];
      ${GLSL_NOISE} ${GLSL_TORCH}
      const vec4 ROOMS[${DEN_IDS.length}] = vec4[${DEN_IDS.length}](${DEN_IDS.map((id) => `vec4(${f(ROOMS[id].x)}, ${f(ROOMS[id].z)}, ${f(ROOMS[id].r)}, ${f(ROOMS[id].h)})`).join(', ')});

      int roomAt(vec2 p) {
        for (int i = 0; i < ${DEN_IDS.length}; i++) if (length(p - ROOMS[i].xy) < ROOMS[i].z + 0.04) return i;
        return -1;
      }
      float edge(float d) { return smoothstep(0.0, 0.012 + fwidth(d), d); }
      vec3 hills(vec3 c, float a, float y, vec3 far, vec3 near) {
        float brush = (vnoise(vec2(a * 22.0, y * 9.0)) - 0.5) * 0.03;
        c = mix(far, c, edge(y + brush - 0.95 - 0.18 * sin(a * 3.0 + 0.6) - 0.07 * sin(a * 7.0)));
        return mix(near, c, edge(y + brush - 0.62 - 0.14 * sin(a * 4.0 + 2.2) - 0.05 * sin(a * 9.0 + 1.0)));
      }
      vec3 cloudsOn(vec3 c, float a, float y, float at) {
        float cell = floor(a * 1.6), g = fract(a * 1.6) - 0.5, cy = at + 0.35 * hash12(vec2(cell, 3.0));
        float puff = min(min(length(vec2(g * 1.9, y - cy)) - 0.15, length(vec2(g * 1.9 - 0.17, y - cy + 0.04)) - 0.1), length(vec2(g * 1.9 + 0.18, y - cy + 0.045)) - 0.095);
        return mix(vec3(0.95, 0.93, 0.88), c, max(edge(puff), step(hash12(vec2(cell, 9.0)), 0.3)));
      }
      // Tufted cloth: a height and its slope, in diamonds with a button at each corner.
      vec3 tuft(vec2 q) {
        vec2 d = vec2(q.x + q.y, q.x - q.y) * 2.2, c = fract(d) - 0.5;
        float h = cos(c.x * 3.1416) * cos(c.y * 3.1416);
        vec2 s = -vec2(sin(c.x * 3.1416) * cos(c.y * 3.1416), cos(c.x * 3.1416) * sin(c.y * 3.1416));
        return vec3(h, s.x + s.y, s.x - s.y);
      }
      vec3 planks(vec2 q, vec3 a, vec3 b) {
        vec2 k = vec2(q.x * 5.2, q.y * 0.55 + hash12(vec2(floor(q.x * 5.2), 1.0)) * 7.0);
        float seam = min(smoothstep(0.0, 0.05, fract(k.x)), smoothstep(0.0, 0.006, fract(k.y)));
        return mix(a, b, hash12(floor(k)) * 0.7 + 0.3 * vnoise(vec2(q.x * 30.0, q.y * 2.0))) * mix(0.45, 1.0, seam);
      }
      vec3 tiles(vec2 q, float n, vec3 a, vec3 b) { vec2 c = floor(q * n); return mix(a, b, mod(c.x + c.y, 2.0)); }
      // Furniture that has only been drawn so far. The pencil shows when a light is held close to it.
      float sketch(float a, float y) {
        float u = fract(a * 0.64) * 3.2 - 1.6, d = 9.0; float id = floor(a * 0.64);
        vec2 q = vec2(u, y); float w = (vnoise(vec2(a * 9.0, y * 8.0)) - 0.5) * 0.03; q += w;
        if (mod(id, 3.0) < 0.5) { vec2 b = abs(q - vec2(0.0, 0.75)) - vec2(0.75, 0.5); d = abs(max(b.x, b.y)); d = min(d, abs(length((q - vec2(0.0, 0.78)) * vec2(0.8, 1.0)) - 0.36)); }
        else if (mod(id, 3.0) < 1.5) { d = abs(length(q - vec2(0.0, 1.45)) - 0.5); d = min(d, max(abs(q.x), abs(q.y - 1.45) - 0.5)); d = min(d, max(abs(q.y - 1.45), abs(q.x) - 0.5)); }
        // A person, or the space for one.
        else { d = abs(length(q - vec2(0.0, 1.62)) - 0.21); vec2 b = abs(q - vec2(0.0, 0.92)) - vec2(0.24, 0.42); d = min(d, abs(max(b.x, b.y))); d = min(d, max(abs(abs(q.x) - 0.12), abs(q.y - 0.25) - 0.25)); }
        return 1.0 - smoothstep(0.006, 0.02, d);
      }

      void main() {
        vec3 n = normalize(vN), toEye = normalize(cameraPosition - vWorld), albedo = vTint, p = vP;
        int kind = int(vMisc.z * 255.0 + 0.5);
        vec4 L = vLight * vLight * 4.0;
        float relief = 1.0, pencil = 0.0, dim = 1.0;
        for (int i = 0; i < ${DIMS}; i++) dim *= mix(1.0, uDims[i].w, 1.0 - smoothstep(uDims[i].z, uDims[i].z + 1.2, length(p.xz - uDims[i].xy)));
        if (kind == 1) {
          int r = roomAt(p.xz);
          vec4 room = r < 0 ? vec4(0.0) : ROOMS[r];
          float a = r < 0 ? 0.0 : atan(p.z - room.y, p.x - room.x) + 3.1416, y = p.y, along = r < 0 ? (abs(n.x) > abs(n.z) ? p.z : p.x) : a * room.z;
          vec3 cream = vec3(0.86, 0.76, 0.57), wall = cream, dado = vec3(0.8, 0.3, 0.22), fl = planks(p.xz, vec3(0.42, 0.2, 0.075), vec3(0.58, 0.31, 0.13));
          float dadoTop = 0.92, padded = 1.0;
          if (r == ${INDEX.parlour}) { wall = cloudsOn(hills(vec3(0.42, 0.68, 0.86), a, y - 0.4, vec3(0.38, 0.62, 0.2), vec3(0.2, 0.47, 0.12)), a, y, 2.05); }
          else if (r == ${INDEX.kitchen}) { wall = mix(vec3(0.5, 0.78, 0.62), vec3(0.9, 0.87, 0.78), step(0.5, fract(along * 1.3))); dado = vec3(0.9, 0.87, 0.78); padded = 0.0; vec2 t = abs(fract(vec2(along, y) * 5.0) - 0.5); dado = mix(dado, vec3(0.45, 0.66, 0.58), smoothstep(0.45, 0.47, max(t.x, t.y))); dadoTop = 1.2; fl = tiles(p.xz, 2.4, vec3(0.86, 0.82, 0.73), vec3(0.42, 0.7, 0.56)); }
          else if (r == ${INDEX.beds}) { wall = hills(vec3(0.46, 0.4, 0.68), a, y - 0.25, vec3(0.34, 0.3, 0.58), vec3(0.24, 0.22, 0.47)); vec2 s = vec2(a * 5.0, y * 2.6), c = floor(s); vec2 g = fract(s) - 0.5; wall = mix(vec3(0.96, 0.86, 0.5), wall, max(step(y, 1.75), edge(length(g * vec2(1.0, 1.0)) - 0.09 * step(0.45, hash12(c))))); dado = vec3(0.5, 0.42, 0.7); fl = vec3(0.4, 0.34, 0.6) * (0.82 + 0.3 * vnoise(p.xz * 60.0)); }
          else if (r == ${INDEX.hub}) { wall = mix(vec3(0.92, 0.72, 0.22), cream, step(0.5, fract(a * 2.546))); dado = vec3(0.32, 0.6, 0.78); }
          else if (r == ${INDEX.sets}) { wall = vec3(0.16, 0.36, 0.42); vec2 g = fract(vec2(along * 1.6, y * 1.6)) - 0.5; wall = mix(vec3(0.83, 0.56, 0.2), wall, edge(abs(length(g) - 0.3) - 0.05)); dado = vec3(0.13, 0.28, 0.33); fl = vec3(0.5, 0.2, 0.13) * (0.8 + 0.3 * vnoise(p.xz * 55.0)); }
          else if (r == ${INDEX.shop}) { float k = fract(along * 0.75 + y * 0.0) * 4.0; wall = k < 1.0 ? vec3(0.46, 0.7, 0.86) : k < 2.0 ? cream : k < 3.0 ? vec3(0.9, 0.62, 0.64) : cream; dado = vec3(0.9, 0.7, 0.2); padded = 0.0; dadoTop = 0.35; vec2 c = floor(p.xz * 1.4); float q = mod(c.x + c.y * 2.0, 5.0); fl = q < 1.0 ? vec3(0.76, 0.24, 0.17) : q < 2.0 ? vec3(0.9, 0.68, 0.16) : q < 3.0 ? vec3(0.32, 0.58, 0.8) : vec3(0.88, 0.83, 0.72); }
          else if (r == ${INDEX.garden}) {
            wall = cloudsOn(hills(mix(vec3(0.62, 0.82, 0.95), vec3(0.24, 0.52, 0.86), smoothstep(0.8, 4.6, y)), a, y - 0.1, vec3(0.42, 0.66, 0.26), vec3(0.25, 0.52, 0.16)), a, y, 2.5);
            // Sheets of sky, pasted a little out of line.
            float sheet_ = fract(along / 1.7); wall *= mix(0.84, 1.0, smoothstep(0.0, 0.012, sheet_)) * (0.96 + 0.05 * hash12(vec2(floor(along / 1.7), 2.0)));
            dadoTop = 0.0; padded = 0.0;
            float strip = floor(p.x / 1.1), nap = 0.86 + 0.16 * mod(strip, 2.0), blade = vnoise(vec2(p.x * 90.0, p.z * 34.0)) * 0.6 + vnoise(p.xz * 140.0) * 0.4;
            vec3 plastic = vec3(0.1, 0.5, 0.13) * nap * (0.55 + 0.8 * blade) * smoothstep(0.0, 0.02, fract(p.x / 1.1));
            vec3 real = mix(vec3(0.05, 0.19, 0.02), vec3(0.24, 0.42, 0.05), blade) * (0.7 + 0.5 * vnoise(p.xz * 3.0));
            fl = mix(plastic, real, smoothstep(1.0 - uGrass, 1.25 - uGrass, vnoise(p.xz * 0.9) * 0.9 + 0.1 * blade));
          }
          else if (r == ${INDEX.portraits}) { vec2 s = vec2(along * 1.5, y * 1.5); s.x += 0.5 * mod(floor(s.y), 2.0); vec2 g = fract(s) - 0.5; float petal = length(g) - 0.17 - 0.06 * cos(atan(g.y, g.x) * 5.0); wall = mix(vec3(0.78, 0.36, 0.4), vec3(0.9, 0.66, 0.66), edge(petal)); dado = vec3(0.74, 0.44, 0.47); }
          else if (r == ${INDEX.studio}) { float fold = sin(along * 9.0 + sin(along * 2.3) * 2.0); wall = vec3(0.2, 0.08, 0.1) * (0.75 + 0.45 * fold); relief = 0.9 + 0.12 * fold; dadoTop = 0.0; padded = 0.0; if (y > 3.6) { wall = vec3(0.055, 0.055, 0.07); relief = 1.0; } fl = vec3(0.2, 0.22, 0.25) * (0.85 + 0.25 * vnoise(p.xz * 14.0)); fl = mix(vec3(0.75, 0.68, 0.3), fl, edge(min(abs(length(p.xz - room.xy) - 4.4) - 0.03, max(abs(fract(p.x * 1.2) - 0.5) - 0.2, abs(p.z - room.y) - 0.025)))); }
          else if (r == ${INDEX.bare}) { wall = vec3(0.72, 0.7, 0.66) * (0.9 + 0.14 * vnoise(vec2(along * 2.0, y * 2.0))); dadoTop = 0.0; padded = 0.0; float done = smoothstep(0.0, 0.05, sin(along * 0.7 + 1.0) * 0.8 + 1.15 - y + 0.2 * vnoise(vec2(along * 5.0, y * 6.0))); wall = mix(wall, vec3(0.42, 0.68, 0.86) * (0.92 + 0.1 * vnoise(vec2(along * 30.0, y * 3.0))), done * step(along, 7.5)); pencil = y < 2.3 ? sketch(along * 0.62, y) : 0.0; fl = vec3(0.6, 0.58, 0.54) * (0.82 + 0.26 * vnoise(p.xz * 6.0)); }
          else if (r == ${INDEX.vast}) { wall = cloudsOn(hills(vec3(0.42, 0.68, 0.86), a, y * 0.3 - 0.4, vec3(0.38, 0.62, 0.2), vec3(0.2, 0.47, 0.12)), a, y * 0.3, 2.05); dadoTop = 0.0; padded = 0.0; fl = planks(p.xz / 4.4, vec3(0.42, 0.2, 0.075), vec3(0.58, 0.31, 0.13)); }
          else { float band = y * 7.0; wall = mix(cream, band < 7.0 ? vec3(0.8, 0.3, 0.22) : band < 7.35 ? cream : band < 8.1 ? vec3(0.9, 0.68, 0.18) : cream, step(6.4, band) * step(band, 8.1)); dadoTop = 0.0; padded = 0.0; vec3 t = tuft(vec2(along, y)); relief = y < 0.88 ? 0.86 + 0.16 * t.x + 0.1 * t.y : 1.0; if (y < 0.88) wall = cream * 0.94; fl = vec3(0.6, 0.24, 0.17) * (0.8 + 0.3 * vnoise(p.xz * 55.0)); }
          if (dadoTop > 0.0) {
            if (padded > 0.5 && y < dadoTop) { vec3 t = tuft(vec2(along, y)); relief = 0.82 + 0.2 * t.x + 0.12 * t.y; dado *= 0.94 + 0.08 * t.x; }
            wall = mix(dado, wall, step(dadoTop, y));
            wall = mix(wall, vec3(0.93, 0.89, 0.8), (1.0 - smoothstep(0.02, 0.028, abs(y - dadoTop))));
          }
          if (r != ${INDEX.garden} && r != ${INDEX.studio} && r != ${INDEX.bare}) wall = mix(wall, vec3(0.9, 0.82, 0.66), smoothstep(0.5, 0.58, -n.y));
          float floor_ = smoothstep(0.62, 0.8, n.y);
          albedo = mix(wall * (0.93 + 0.1 * vnoise(p.xy * 5.0 + p.z * 4.0)), fl, floor_);
          relief = mix(relief, 1.0, floor_); pencil *= 1.0 - floor_;
        } else if (kind == 2) {
          int r = roomAt(p.xz); vec2 c = r < 0 ? vec2(0.0) : ROOMS[r].xy; float k = r == ${INDEX.vast} ? 1.0 : 3.2, d = length(p.xz - c - (r == ${INDEX.vast} ? vec2(-0.6, 0.6) : vec2(0.0)));
          albedo = mix(vTint, vec3(0.9, 0.84, 0.68), step(1.0, mod(d * k, 2.0))) * (0.8 + 0.32 * vnoise(p.xz * 70.0));
        } else if (kind == 3) {
          int r = roomAt(p.xz); vec2 c = r < 0 ? vec2(0.0) : ROOMS[r].xy; float a = atan(p.z - c.y, p.x - c.x) * 4.0, y = p.y - 1.55;
          if (uView < 0.5) { albedo = mix(vec3(0.62, 0.82, 0.98), vec3(0.16, 0.42, 0.88), smoothstep(-0.2, 0.55, y)); albedo = mix(vec3(0.15, 0.5, 0.06), albedo, edge(y + 0.1 - 0.06 * sin(a * 3.0))); }
          else if (uView < 1.5) { albedo = vec3(0.012, 0.02, 0.06); albedo = mix(vec3(0.5, 0.52, 0.5), albedo, edge(length(vec2(fract(a * 0.5) - 0.4, y - 0.28)) - 0.075)); albedo = mix(vec3(0.004, 0.01, 0.012), albedo, edge(y + 0.05 - 0.09 * sin(a * 2.0 + 1.0))); }
          else if (uView < 2.5) { // One street, all its houses the same, all their windows lit.
            float h = a * 1.6, hx = fract(h) - 0.5; albedo = vec3(0.1, 0.12, 0.2); float roof = 0.22 - abs(hx) * 0.5; albedo = mix(vec3(0.05, 0.05, 0.07), albedo, edge(y - roof)); vec2 w = abs(vec2(hx, y + 0.12)) - vec2(0.13, 0.08); albedo = mix(vec3(0.95, 0.62, 0.22), albedo, edge(max(w.x, w.y))); albedo = mix(vec3(0.03), albedo, edge(y + 0.36)); }
          else { albedo = mix(vec3(0.02, 0.16, 0.2), vec3(0.12, 0.5, 0.55), smoothstep(-0.6, 0.6, y) + 0.12 * sin(a * 6.0 + y * 9.0 + uTime * 0.6)); vec2 t = abs(fract(vec2(a * 1.4, y * 3.0)) - 0.5); albedo *= mix(1.0, 0.8, smoothstep(0.46, 0.48, max(t.x, t.y))); }
        } else if (kind == 4) { albedo = mix(albedo, albedo * 0.45 + 0.42, step(0.5, fract((p.x + p.z) * 2.6))) * (0.86 + 0.22 * vnoise(p.xz * 40.0)); }
        else if (kind == 5) { albedo = mix(albedo, vec3(0.92, 0.87, 0.75), step(0.5, fract(atan(vN.z, vN.x) * 0.955 + 0.25))); }
        else if (kind == 6) { albedo *= 0.8 + 0.34 * vnoise(vec2(p.x * 3.0 + p.z * 5.0, p.y * 14.0)); }
        else if (kind == 8) { float plank = abs(fract((abs(n.x) > 0.7 ? p.z : p.x) * 4.6 + 0.5) - 0.5); albedo *= mix(0.55, 1.0, smoothstep(0.0, 0.05, plank)) * (0.92 + 0.12 * vnoise(vec2(p.x * 40.0 + p.z * 40.0, p.y * 3.0))); }
        else if (kind == 9) { albedo *= 0.75 + 0.5 * vnoise(p.xy * 8.0 + p.z * 6.0); }

        vec3 light = (uLamps * L.r * dim + (p.x > -5.6 ? uParlour : uScreens) * L.g + uOutside * L.b * (uView > 0.5 && uView < 2.5 ? 0.12 : 0.55) + uStage * L.a) * relief + vec3(0.006, 0.007, 0.011);
        vec3 held = torchLight(vWorld, n);
        albedo = mix(albedo, vec3(0.1, 0.1, 0.13), pencil * clamp(held.g * 3.0, 0.0, 0.85));
        light += held;
        vec3 color = albedo * light;
        float fres = pow(1.0 - max(0.0, dot(n, toEye)), 4.0);
        color += light * vMisc.w * (fres * 0.32 + 0.16 * smoothstep(0.82, 0.97, reflect(-toEye, n).y));
        color += vTint * vMisc.x * uLamps * 0.95 * mix(0.03, 1.0, dim);
        color += albedo * vMisc.y * (uView > 0.5 && uView < 2.5 ? 0.9 : 1.1);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
