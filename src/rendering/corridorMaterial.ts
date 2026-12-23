import { Color, ShaderMaterial, Vector2, Vector3 } from 'three';
import { CORRIDOR_Y, END, LEGS, LEG_IDS, TURNS } from '../world/corridor/layout.ts';
import { GLSL_NOISE, GLSL_TORCH, shared } from './shared.ts';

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

const f = (n: number): string => n.toFixed(3);

/**
 * Everything built behind the blue door. `shift` is where its origin is: the first of it is drawn a
 * second time under the house, and has to look exactly the same there.
 */
export const createCorridorMaterial = (light: CorridorLighting, shift = new Vector3(0, CORRIDOR_Y, 0)): ShaderMaterial =>
  new ShaderMaterial({
    name: 'corridor',
    uniforms: {
      ...shared, uShift: { value: shift }, uLamps: { value: light.lamps }, uTubes: { value: light.tubes }, uOutside: { value: light.outside }, uBeyond: { value: light.beyond }, uOut: light.out, uPassing: light.passing,
    },
    vertexShader: /* glsl */ `
      attribute vec4 _tint; attribute vec4 _misc; attribute vec4 _light;
      varying vec3 vTint; varying vec4 vMisc; varying vec4 vLight; varying vec3 vWorld; varying vec3 vN; varying vec3 vP;
      uniform vec3 uShift;
      void main() {
        vTint = _tint.rgb * _tint.rgb; vMisc = _misc; vLight = _light;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz; vP = w.xyz - uShift; vN = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint; varying vec4 vMisc; varying vec4 vLight; varying vec3 vWorld; varying vec3 vN; varying vec3 vP;
      uniform vec3 uShift, uLamps, uTubes, uOutside, uBeyond; uniform vec2 uOut, uPassing;
      ${GLSL_NOISE} ${GLSL_TORCH}

      // Metres walked from the blue door.
      float walked(vec2 p) {
        float s = 0.0;
        ${LEG_IDS.map((id) => {
          const { from: [ax, az], to: [bx, bz], w, s } = LEGS[id], along = az === bz;
          const lo = [Math.min(ax, bx) - w, Math.min(az, bz) - w], hi = [Math.max(ax, bx) + w, Math.max(az, bz) + w], n = Math.abs(bx - ax) + Math.abs(bz - az);
          return `if (p.x > ${f(lo[0]! - 0.5)} && p.y > ${f(lo[1]! - 0.5)} && p.x < ${f(hi[0]! + 0.5)} && p.y < ${f(hi[1]! + 0.5)}) s = max(s, ${f(s)} + clamp((${along ? `p.x - ${f(ax)}` : `p.y - ${f(az)}`}) * ${f(Math.sign(along ? bx - ax : bz - az))}, 0.0, ${f(n)}));`;
        }).join('\n        ')}
        return s;
      }
      float edge(float d) { return smoothstep(0.0, 0.004 + fwidth(d), d); }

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
        vec2 t = q * 2.0, c = floor(t), e = abs(fract(t) - 0.5);
        vec3 a = mix(vec3(0.5, 0.52, 0.44), vec3(0.42, 0.46, 0.4), mod(c.x + c.y, 2.0)) * (0.93 + 0.1 * hash12(c));
        a = mix(a, vec3(0.62, 0.6, 0.5), step(0.8, vnoise(q * 75.0)) * 0.5);
        return a * mix(1.0, 0.72, smoothstep(0.485, 0.495, max(e.x, e.y))) * (0.86 + 0.18 * vnoise(q * 1.3));
      }
      /** A meadow, and on it, a long way off, one house. It stays where it is while the window goes by. */
      vec3 meadow(vec3 d) {
        vec3 e = cameraPosition - uShift; float t = (-150.0 - e.x) / min(d.x, -0.02);
        vec2 q = vec2(e.z + d.z * t, e.y + d.y * t), k = vec2(e.z + d.z * t * 2.2, e.y + d.y * t * 2.2);
        vec3 c = mix(vec3(0.62, 0.8, 0.95), vec3(0.2, 0.46, 0.88), smoothstep(0.0, 75.0, q.y));
        float puff = vnoise(k * vec2(0.012, 0.03)) * 0.65 + vnoise(k * vec2(0.035, 0.08)) * 0.35;
        c = mix(c, vec3(0.97, 0.97, 0.95), smoothstep(0.55, 0.7, puff) * smoothstep(4.0, 26.0, k.y));
        c = mix(vec3(0.3, 0.5, 0.28), c, edge((k.y - 7.0 - 6.0 * sin(k.x * 0.013 + 1.0) - 3.0 * sin(k.x * 0.031)) * 0.2));
        float top = 3.0 + 7.5 * exp(-pow((q.x - 20.0) / 46.0, 2.0));
        vec3 grass = mix(vec3(0.1, 0.33, 0.04), vec3(0.24, 0.5, 0.08), vnoise(q * vec2(0.12, 0.9))) * (0.75 + 0.03 * clamp(q.y, -8.0, 10.0));
        vec2 h = q - vec2(20.0, top - 0.3); float roof = 5.2 - abs(h.x) * 0.62;
        vec3 house = mix(vec3(0.42, 0.13, 0.09), vec3(0.84, 0.8, 0.68), step(h.y, 2.7));
        house = mix(house, vec3(0.2, 0.42, 0.68), step(abs(h.x), 0.45) * step(h.y, 2.0));
        house = mix(house, vec3(0.1, 0.12, 0.14), step(abs(abs(h.x) - 2.6), 0.6) * step(abs(h.y - 1.6), 0.55));
        c = mix(house, c, step(h.y < 2.7 ? 4.6 : 5.0, abs(h.x)) + step(roof, h.y) - step(h.y < 2.7 ? 4.6 : 5.0, abs(h.x)) * step(roof, h.y));
        return mix(grass, c, edge((q.y - top) * 0.6));
      }

      void main() {
        vec3 n = normalize(vN), toEye = normalize(cameraPosition - vWorld), albedo = vTint, p = vP;
        int kind = int(vMisc.z * 255.0 + 0.5);
        vec4 L = vLight * vLight * 4.0;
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
        else if (kind == 6) { albedo *= 0.8 + 0.34 * vnoise(vec2(p.x * 3.0 + p.z * 5.0, p.y * 14.0)); }
        else if (kind == 9) { albedo *= 0.72 + 0.42 * vnoise(p.xy * 6.0 + p.z * 5.0); }

        vec3 light = (uLamps * L.r + uTubes * L.g) * on + uOutside * L.b + uBeyond * L.a + vec3(0.006, 0.007, 0.011);
        light += torchLight(vWorld, n);
        vec3 color = albedo * light;
        float fres = pow(1.0 - max(0.0, dot(n, toEye)), 4.0);
        color += light * gloss * (fres * 0.32 + 0.16 * smoothstep(0.82, 0.97, reflect(-toEye, n).y));
        color += vTint * vMisc.x * (s > 31.2 ? uTubes * 1.15 : uLamps * 0.95) * mix(0.02, 1.0, on);
        if (kind == 3) color = meadow(-toEye) * 1.05;
        else if (kind == 12) {
          // Glass with a wire in it, and too much light behind.
          vec2 g = abs(fract(vec2(p.x + p.y, p.x - p.y) * 14.0) - 0.5);
          float wire = 1.0 - 0.3 * smoothstep(0.44, 0.48, max(g.x, g.y));
          vec3 e = cameraPosition - uShift, d = -toEye; float t = (${f(END.z + 1.6)} - e.z) / max(d.z, 0.05); vec2 q = vec2(e.x + d.x * t - ${f(END.x)}, e.y + d.y * t);
          float who = length(vec2((q.x - uPassing.x) / 0.26, max(0.0, q.y - 1.25) / 0.45));
          float glow = 0.82 + 0.18 * vnoise(q * vec2(1.2, 0.7) + 3.0);
          color = uBeyond * glow * wire * mix(1.0, 0.45 + 0.55 * smoothstep(0.55, 1.5, who), uPassing.y) * 0.72;
        }
        else if (kind == 13) color += vec3(0.02, 0.026, 0.028) + fres * light * 0.4;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
