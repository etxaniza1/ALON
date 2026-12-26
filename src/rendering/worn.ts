import { LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial, WebGLRenderTarget, type Texture, type WebGLRenderer } from 'three';
import { GLSL_NOISE } from './shared.ts';

/** How much of it there is before it is the same again, and in how many points it is kept. */
const TILE = 30, SIZE = 1024;

/** Stains, breaks and grain, worked out once: what would take a phone hundreds of sums for every point of every frame is looked up. */
export const worn: { value: Texture | null } = { value: null };

/**
 * For whatever is made with `uWorn: worn` among its uniforms, and has GLSL_NOISE. What is looked up inside an `if` must come to nothing
 * where the `if` begins: there the card does not know how small to look.
 */
export const WORN = /* glsl */ `
  uniform sampler2D uWorn;
  float cloudy(vec2 q) { return texture2D(uWorn, q / ${TILE}.0).r; }
  /** How far a point is from where two pieces meet: 0 on the line. */
  float pieces(vec2 q) { return texture2D(uWorn, q / ${TILE}.0).g; }
  /** Two noises at once, and one of them. */
  vec2 grain(vec2 q) { return texture2D(uWorn, q / ${TILE}.0).ba; }
  float soft(vec2 q) { return texture2D(uWorn, q / ${TILE}.0).b; }
  float cracks(vec2 q, float where_) {
    float m = smoothstep(where_, where_ + 0.1, cloudy(q * 0.45 + 23.0));
    if (m <= 0.0) return 0.0;
    vec2 w = q + 0.11 * (grain(q * 4.3) - 0.5) + 0.04 * (grain(q * 17.0) - 0.5);
    return m * (1.0 - smoothstep(0.006, 0.02 + fwidth(q.x) + fwidth(q.y), pieces(w)));
  }`;

/** Work it out. Again too, when the card has forgotten everything. */
export const wearOut = (gl: WebGLRenderer): void => {
  const target = new WebGLRenderTarget(SIZE, SIZE, { wrapS: RepeatWrapping, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false });
  const look = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 vAt; ${GLSL_NOISE}
      const float T = ${TILE}.0;
      // A lattice turned by a 3-4-5 triangle still meets itself where the tile ends: each of its points goes by where it is in the tile.
      float at(vec2 i, mat2 back, float seed) { return hash12(floor(mod(back * i + 0.004, T) * 100.0) * 0.37 + seed); }
      float layer(vec2 q, mat2 turn, mat2 back, float seed) {
        q = turn * q; vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(at(i, back, seed), at(i + vec2(1, 0), back, seed), f.x), mix(at(i + vec2(0, 1), back, seed), at(i + vec2(1, 1), back, seed), f.x), f.y);
      }
      const mat2 ONE = mat2(1.0, 0.0, 0.0, 1.0), TWO = mat2(1.6, 1.2, -1.2, 1.6), FOUR = mat2(3.2, -2.4, 2.4, 3.2), EIGHT = mat2(8.0, 0.0, 0.0, 8.0);
      float broken(vec2 q) {
        vec2 c = floor(q), f_ = fract(q); float a = 9.0, b = 9.0;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), k = mod(c + o, T), h = vec2(hash12(k), hash12(k + 47.0)); float d = length(o + 0.1 + 0.8 * h - f_); if (d < a) { b = a; a = d; } else b = min(b, d); }
        return b - a;
      }
      void main() {
        vec2 q = vAt * T;
        float one = layer(q, ONE, ONE, 3.0), cloud = one + 0.55 * layer(q, TWO, inverse(TWO), 11.0) + 0.3 * layer(q, FOUR, inverse(FOUR), 23.0) + 0.17 * layer(q, EIGHT, inverse(EIGHT), 31.0);
        gl_FragColor = vec4(cloud / 2.02, broken(q), layer(q, ONE, ONE, 57.0), layer(q, ONE, ONE, 71.0));
      }`,
  });
  const sheet = new Mesh(new PlaneGeometry(2, 2), look), scene = new Scene(), before = gl.getRenderTarget();
  sheet.frustumCulled = false;
  scene.add(sheet);
  gl.setRenderTarget(target);
  gl.render(scene, new OrthographicCamera());
  gl.setRenderTarget(before);
  sheet.geometry.dispose();
  look.dispose();
  worn.value = target.texture;
};
