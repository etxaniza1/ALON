import { RepeatWrapping, type Texture } from 'three';
import { MEADOW as M } from '../config/meadow.ts';
import { shared } from './shared.ts';

/** Both go on for ever: the lawn everywhere, what stands in it from side to side. */
export const setMeadow = (meadow: Texture, lawn: Texture, clouds: Texture, anisotropy: number): void => {
  meadow.wrapS = lawn.wrapS = lawn.wrapT = RepeatWrapping;
  lawn.anisotropy = anisotropy;
  shared.uMeadow.value = meadow; shared.uLawn.value = lawn; shared.uClouds.value = clouds;
};

const f = (n: number): string => n.toFixed(4);
const part = ([top, rows]: readonly [number, number]): string => `${f(1 - (top + rows) / 1024)} + ${f(rows / 1024)} *`;

/**
 * A meadow, a hill, and one house on it. Pictures rendered in Blender, each of them put at its own distance, so that they
 * move apart from each other as one goes by; the sky is the one over The Hills.
 *
 * `few` leaves out every other row of grass. Needs GLSL_NOISE, and `uMeadow`, `uLawn`, `uClouds`, `uHaze` and `uTime` of the shared uniforms.
 */
export const glslMeadow = (few: boolean): string => /* glsl */ `
  uniform sampler2D uMeadow, uLawn, uClouds; uniform vec3 uHaze; uniform float uTime;
  vec3 plain(vec3 c) { return pow(c, vec3(2.2)); }

  vec2 cloudsAt(vec2 uv, vec2 dx, vec2 dy) { return vec2(textureGrad(uClouds, vec2(uv.x, 1.0 - uv.y), dx, dy).g, textureGrad(uClouds, vec2(uv.x, 0.5 - uv.y), dx, dy).g); }
  /** As src/rendering/SkyDome.ts draws it, with the sun behind the building. */
  vec3 skyOver(vec3 d) {
    vec3 sky = mix(vec3(0.33, 0.62, 0.96), vec3(0.035, 0.17, 0.68), pow(smoothstep(0.0, 0.85, max(d.y, 0.0)), 0.62));
    sky = mix(uHaze * 1.12, sky, smoothstep(-0.02, 0.11, d.y));
    float t = (1.5707963 - asin(clamp(d.y, -1.0, 1.0))) / 1.5907963;
    vec2 uv = vec2(atan(d.z, d.x) / 6.2831853 + 0.31 + uTime * 0.00022, clamp(t * t, 0.0, 0.998) * 0.5);
    vec2 both_ = cloudsAt(vec2(fract(uv.x), uv.y), dFdx(uv), dFdy(uv));
    vec3 cloud = mix(vec3(0.36, 0.52, 0.78), vec3(1.16, 1.13, 1.07), smoothstep(0.55, 1.22, both_.y * 1.3));
    cloud = mix(uHaze * 1.25, cloud, smoothstep(0.0, 0.16, d.y) * 0.65 + 0.35);
    return mix(sky, cloud, both_.x * smoothstep(-0.015, 0.02, d.y));
  }

  /** \`at\` is the point of the pane that is looked through and \`eye\` who looks. The same one on either side of the building. */
  vec3 meadow(vec3 at, vec3 eye) {
    // From here on x goes away from the window.
    vec3 e = vec3(-abs(at.x - eye.x), eye.y - (${f(M.lawn)}), eye.z), d = normalize(vec3(-e.x, at.y - eye.y, at.z - eye.z)); d.x = max(d.x, 0.01);
    vec3 far = skyOver(d);

    // The hills at the end of it all.
    vec2 r = vec2(0.5 - atan(d.z, d.x) / 3.1415927, (degrees(asin(clamp(d.y, -1.0, 1.0))) - (${f(M.ridge.low)})) / ${f(M.ridge.high - M.ridge.low)});
    vec4 ridge = texture2D(uMeadow, vec2(r.x, ${part(M.sheet.ridge)} clamp(r.y, 0.0, 1.0)));
    far = mix(far, plain(ridge.rgb), ridge.a * step(r.y, 1.0));

    // The lawn, as far as it goes, and then the hill, which was looked at from the middle of it.
    float down = min(d.y, -0.0004), t = -e.y / down;
    vec2 g = vec2(e.x + d.x * t, e.z + d.z * t);
    bool low = d.y < -0.0004 && g.x < ${f(M.hill.far)};
    float s = (${f(M.hill.far)} - e.x) / d.x;
    vec3 q = low ? vec3(g.x, 0.0, g.y) : vec3(${f(M.hill.far)}, e.y + d.y * s, e.z + d.z * s);
    float near = ${f(M.hill.far)} / max(q.x, 4.0);
    vec2 h = vec2((${f(M.hill.z)} - q.z) * near / ${f(M.hill.wide)} + 0.5, ((q.y - ${f(M.eye)}) * near - (${f(M.hill.low)})) / ${f(M.hill.high - M.hill.low)});
    vec4 hill = texture2D(uMeadow, vec2(clamp(h.x, 0.0, 1.0), ${part(M.sheet.hill)} clamp(h.y, 0.0, 1.0)));
    hill.a *= step(h.y, 1.0) * smoothstep(0.0, 0.05, h.x) * (1.0 - smoothstep(0.95, 1.0, h.x));
    vec3 lawn = plain(texture2D(uLawn, g / ${f(M.patch)}).rgb) * vec3(2.3, 1.95, 2.4) * (0.86 + 0.3 * vnoise(g * 0.045));
    // From near, blade by blade: the same lawn again, smaller.
    lawn *= mix(vec3(1.0), 0.2 + 0.85 * texture2D(uLawn, g.yx / ${f(M.patch / 7)}).rgb / vec3(0.198, 0.363, 0.089), 0.75 * (1.0 - smoothstep(3.0, 16.0, g.x)));
    lawn = mix(lawn, vec3(0.19, 0.39, 0.10), smoothstep(70.0, 330.0, g.x));
    far = mix(far, lawn, smoothstep(-0.0004, -0.0016, d.y));
    far = mix(far, plain(hill.rgb), hill.a * (low ? smoothstep(24.0, 38.0, g.x) : 1.0));

    // The grass under the window, a row at a time, the nearest first.
    vec4 front = vec4(0.0); vec3 pane = vec3(0.0, at.y - (${f(M.lawn)}), at.z);
    ${M.grass.rows.filter((_, i) => i % 2 === 0 || !few).map(([away, size], i) => `{
      vec3 p = pane + d * (${f(away)} / d.x); p.y /= ${f(size)} * (0.55 + 0.75 * vnoise(vec2(p.z * ${f(0.9 / size)}, ${f(i * 5.1)}))); float y = p.y / ${f(M.grass.tall)};
      float gust = vnoise(vec2(p.z * 0.35 + uTime * 0.55, ${f(i * 3.7)} + uTime * 0.12)) - 0.35;
      vec4 blade = texture2D(uMeadow, vec2(${f(i * 0.377)} - (p.z + gust * 0.16 * max(p.y, 0.0) * p.y) / ${f(M.grass.wide * size)}, ${part(M.sheet.grass)} clamp(y, 0.0, 1.0)));
      float a = smoothstep(0.22, 0.62, blade.a) * step(0.0, y) * step(y, 1.0) * smoothstep(0.0, ${f(0.4 + i * 0.03)}, y) * (1.0 - front.a);
      front += vec4(plain(blade.rgb) * ${f(1.08 + i * 0.02)} * a, a);
    }`).join('\n    ')}
    return far * (1.0 - front.a) + front.rgb;
  }
`;
