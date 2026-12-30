import { Color, Vector2, Vector3, Vector4, type DataArrayTexture, type Texture } from 'three';

/** How many far, painted-on ground shadows the terrain shader can hold. */
export const MAX_BLOBS = 26;

/** Direction towards the sun. The model baker and the cloud panorama use the same one. */
export const SUN_DIRECTION = new Vector3(0.42, 0.74, 0.52).normalize();

/** How much is left of each thing when the sky is dark: what comes from all of it, the air far away, and the day in a house. */
export const NIGHT = { sky: 0.02, air: 0.005, house: 0.02 } as const;
const DAY = new Color(0.42, 0.66, 0.93);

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
  uHaze: { value: DAY.clone() },
  /** What colour the white over the wood is, where it is white. */
  uAir: { value: new Color(1, 1, 1) },
  /** 1 when there is nothing in the sky, not even the day. */
  uNight: { value: 0 },
  uHazeDensity: { value: 0.00034 },
  uCloudShade: { value: 0.42 },
  uPlayer: { value: new Vector3() },
  uBlobs: { value: Array.from({ length: MAX_BLOBS }, () => new Vector4(0, 0, 0, 0)) },
  /** What grows near the origin: red = bare of grass, green = open soil. Written once by the zone. */
  uSoil: { value: null as Texture | null },
  /** What is outside the windows behind the blue door, and the clouds over everything. Put here once they are loaded. */
  uMeadow: { value: null as Texture | null },
  uLawn: { value: null as Texture | null },
  uClouds: { value: null as Texture | null },
  /** What the laboratory is lined with, and the day that is painted there (`skins.ts`). */
  uSkins: { value: null as DataArrayTexture | null },
  uDay: { value: null as Texture | null },
  /** The torch in the hand: where it is, where it points, and how bright (0 when it is off). */
  uTorchAt: { value: new Vector3() },
  uTorchTo: { value: new Vector3(0, 0, -1) },
  uTorch: { value: 0 },
};

/** Day or night, all at once. */
export const setNight = (night: number): void => {
  if (night === shared.uNight.value) return;
  shared.uNight.value = night;
  shared.uHaze.value.copy(DAY).multiplyScalar(1 + (NIGHT.air - 1) * night);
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

/** What things are made of, for the materials whose light was computed offline. Needs GLSL_NOISE. */
export const GLSL_SURFACES = /* glsl */ `
/** Sawn from a trunk that lay along 'along'. */
float woodGrain(float along, vec2 across) {
  float bow = vnoise(vec2(along * 1.1, across.x * 3.0 + across.y * 2.0)), wide = vnoise(across * 7.0 + 5.0);
  float ring = length(across + vec2(0.37, 0.61)) * 30.0 + bow * 5.0 + wide * 3.2 + along * 0.5, w = fwidth(ring), f = fract(ring);
  float late = smoothstep(0.2, 0.9, f) * (1.0 - smoothstep(0.9, 1.0, f)) * (0.35 + 0.9 * hash12(vec2(floor(ring), 7.0)));
  vec2 t = vec2(along * 9.0, (across.x + across.y * 1.3) * 340.0);
  float fibre = (vnoise(t) - 0.5) * (1.0 - smoothstep(0.4, 1.4, fwidth(t.y)));
  return 1.05 - 0.2 * mix(late, 0.38, smoothstep(0.35, 1.0, w)) + 0.24 * fibre + 0.12 * (bow - 0.5);
}
/** The same bumps whichever way a thing is turned. */
float pebbles(vec3 p) { float k = floor(p.z), f = p.z - k; return mix(vnoise(p.xy + k * 37.0), vnoise(p.xy + (k + 1.0) * 37.0), f * f * (3.0 - 2.0 * f)); }
/** A small picture of a window, with its cross, held by whatever is polished. */
float windowIn(vec3 r) {
  vec2 pane = abs(r.xz / max(0.12, r.y + 0.35) - vec2(0.55, 0.5));
  return (1.0 - smoothstep(0.26, 0.32, pane.x)) * (1.0 - smoothstep(0.34, 0.4, pane.y)) * smoothstep(0.012, 0.03, min(pane.x, pane.y)) * step(0.0, r.y);
}
/** Metal has no colour but that of what it reflects: the light above, the dark under it. */
float metalSees(vec3 r, float polish, float picture) {
  return mix(0.18, 0.95, smoothstep(-0.35, 0.8, r.y)) - 0.35 * smoothstep(0.3, 0.0, abs(r.y - 0.62)) * polish + 0.35 * smoothstep(0.8, 0.98, r.y) * polish + 0.9 * picture;
}`;
