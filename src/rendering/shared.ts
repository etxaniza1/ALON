import { Color, Vector2, Vector3, Vector4 } from 'three';

/** How many far, painted-on ground shadows the terrain shader can hold. */
export const MAX_BLOBS = 20;

/** Direction towards the sun. The model baker and the cloud panorama use the same one. */
export const SUN_DIRECTION = new Vector3(0.42, 0.74, 0.52).normalize();

/**
 * Uniforms every outdoor material shares, updated once per frame.
 * They are passed by reference, so writing `.value` here reaches all of them.
 */
export const shared = {
  uTime: { value: 0 },
  /** Distance the air has travelled: stops dead when the wind does. */
  uWindTravel: { value: new Vector2() },
  uWindStrength: { value: 1 },
  uSunDirection: { value: SUN_DIRECTION },
  uHaze: { value: new Color(0.42, 0.66, 0.93) },
  uHazeDensity: { value: 0.00034 },
  uCloudShade: { value: 0.42 },
  uPlayer: { value: new Vector3() },
  uBlobs: { value: Array.from({ length: MAX_BLOBS }, () => new Vector4(0, 0, 0, 0)) },
};

export const GLSL_NOISE = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
  }
`;

export const GLSL_AIR = /* glsl */ `
  uniform vec3 uHaze;
  uniform float uHazeDensity;
  vec3 applyAir(vec3 color, float dist) {
    float h = 1.0 - exp(-pow(dist * uHazeDensity, 1.25));
    return mix(color, uHaze, h);
  }
`;

/** Slow shadows of clouds sliding over the hills. Returns 1 in full sun. */
export const GLSL_CLOUD_SHADE = /* glsl */ `
  uniform vec2 uWindTravel;
  uniform float uCloudShade;
  float cloudShade(vec2 p) {
    vec2 q = (p - uWindTravel * 1.6) / 210.0;
    float n = vnoise(q) * 0.62 + vnoise(q * 2.3 + 7.7) * 0.38;
    return 1.0 - uCloudShade * smoothstep(0.52, 0.72, n);
  }
`;
