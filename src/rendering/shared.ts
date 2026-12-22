import { Color, Vector2, Vector3, Vector4, type Texture } from 'three';

/** How many far, painted-on ground shadows the terrain shader can hold. */
export const MAX_BLOBS = 26;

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
  /** What grows near the origin: red = bare of grass, green = open soil. Written once by the zone. */
  uSoil: { value: null as Texture | null },
  /** Height of the ground at the mouth in the tunnel's side. */
  uMouth: { value: -1e4 },
  /** The torch in the hand: where it is, where it points, and how bright (0 when it is off). */
  uTorchAt: { value: new Vector3() },
  uTorchTo: { value: new Vector3(0, 0, -1) },
  uTorch: { value: 0 },
};

/** A soft cone from the hand. Materials that light themselves add it to their own light. */
export const GLSL_TORCH = /* glsl */ `
  uniform vec3 uTorchAt, uTorchTo; uniform float uTorch;
  vec3 torchLight(vec3 at, vec3 n) {
    if (uTorch <= 0.0) return vec3(0.0);
    vec3 to = uTorchAt - at; float d2 = dot(to, to); to *= inversesqrt(d2);
    float along = dot(-to, uTorchTo), cone = smoothstep(0.86, 0.965, along) * (0.72 + 0.28 * smoothstep(0.985, 0.995, along));
    return vec3(1.0, 0.93, 0.76) * uTorch * cone * max(0.08, dot(n, to)) * 9.0 / (1.6 + d2);
  }
`;

/** Side of the square around the origin that the soil texture covers, and its resolution. */
export const SOIL_SPAN = 512;

/** `size` is how often the world repeats. */
export const glslSoil = (size: number): string => /* glsl */ `
  uniform sampler2D uSoil;
  vec2 soil(vec2 p) {
    vec2 q = (mod(p + ${(size / 2).toFixed(1)}, ${size.toFixed(1)}) - ${(size / 2).toFixed(1)}) / ${SOIL_SPAN.toFixed(1)} + 0.5;
    vec2 inside = step(vec2(0.002), q) * step(q, vec2(0.998));
    return textureLod(uSoil, q, 0.0).rg * inside.x * inside.y;
  }
`;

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
