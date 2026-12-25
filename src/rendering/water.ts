import { ShaderMaterial, Vector4, type Texture } from 'three';
import { GLSL_AIR, GLSL_NOISE, shared } from './shared.ts';

export interface WaterMaterial { material: ShaderMaterial; ghost: { value: Vector4 } }

/** Flat water: sky above, green depth below. `ghost` is a standing figure that only the reflection has (xyz feet, w strength). */
export const createWaterMaterial = (clouds: Texture): WaterMaterial => {
  const ghost = { value: new Vector4() };
  const material = new ShaderMaterial({
    name: 'water', transparent: true,
    uniforms: { ...shared, uClouds: { value: clouds }, uGhost: ghost },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      uniform sampler2D uClouds;
      uniform vec4 uGhost;
      uniform vec3 uSunDirection;
      uniform vec2 uWindTravel;
      uniform float uWindStrength, uNight;
      ${GLSL_NOISE} ${GLSL_AIR}
      float wave(vec2 p) { return vnoise(p * 1.7 - uWindTravel * 0.5) * 0.6 + vnoise(p * 4.3 + uWindTravel * 0.35) * 0.4; }
      float capsule(vec2 p, vec2 a, vec2 b, float r) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
      void main() {
        vec2 p = vWorld.xz; float e = 0.08, k = 0.011 * uWindStrength / (1.0 + distance(vWorld, cameraPosition) * 0.06);
        float h = wave(p);
        vec3 n = normalize(vec3((h - wave(p + vec2(e, 0.0))) / e * k, 1.0, (h - wave(p + vec2(0.0, e))) / e * k));
        vec3 view = normalize(vWorld - cameraPosition), r = reflect(view, n);
        r.y = abs(r.y);
        vec3 sky = mix(uHaze * 1.1, mix(vec3(0.33, 0.62, 0.96), vec3(0.035, 0.17, 0.68), pow(smoothstep(0.0, 0.85, r.y), 0.62)), smoothstep(-0.02, 0.11, r.y));
        float t = (1.5707963 - asin(clamp(r.y, 0.0, 1.0))) / 1.5907963;
        float a = textureLod(uClouds, vec2(fract(atan(r.x, r.z) / 6.2831853), 1.0 - clamp(t * t, 0.0, 0.998) * 0.5), 1.0).g;
        sky = mix(sky, vec3(1.0, 0.99, 0.96), a * 0.85);
        sky += vec3(1.0, 0.93, 0.78) * pow(max(0.0, dot(r, uSunDirection)), 400.0) * 3.0;
        sky *= 1.0 - 0.99 * uNight;
        // The far bank, then whoever is on it.
        sky = mix(vec3(0.06, 0.17, 0.03), sky, smoothstep(0.03, 0.09, r.y));
        if (uGhost.w > 0.0) {
          vec2 to = normalize(uGhost.xz - cameraPosition.xz);
          float along = dot(r.xz, to);
          float d = dot(uGhost.xz - vWorld.xz, to) / max(along, 0.001);
          vec3 at = vWorld + r * d;
          vec2 q = vec2(dot(at.xz - uGhost.xz, vec2(-to.y, to.x)), at.y - uGhost.y);
          float body = min(min(capsule(q, vec2(0.0, 1.9), vec2(0.0, 1.1), 0.2), length((q - vec2(0.0, 2.45)) * vec2(1.0, 0.85)) - 0.17),
            min(capsule(q, vec2(-0.09, 1.0), vec2(-0.1, 0.0), 0.08), capsule(q, vec2(0.09, 1.0), vec2(0.1, 0.0), 0.08)));
          body = min(body, min(capsule(q, vec2(-0.2, 1.95), vec2(-0.32, 0.95), 0.055), capsule(q, vec2(0.2, 1.95), vec2(0.32, 0.95), 0.055)));
          if (along > 0.0 && d > 0.0) sky = mix(sky, vec3(0.018, 0.022, 0.035), (1.0 - smoothstep(-0.01, 0.05, body)) * uGhost.w);
        }
        float fres = 0.1 + 0.9 * pow(1.0 - max(0.0, dot(-view, n)), 3.0);
        vec3 c = mix(vec3(0.02, 0.09, 0.075) * (1.0 - 0.96 * uNight), sky, clamp(fres + 0.25, 0.0, 1.0));
        gl_FragColor = vec4(applyAir(c, distance(vWorld, cameraPosition)), 0.86 + 0.14 * fres);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return { material, ghost };
};
