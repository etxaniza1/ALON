import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3, Vector4, type Texture } from 'three';
import { CONFIG } from '../config/gameConfig.ts';
import { damp } from '../core/math.ts';
import { SUN_DIRECTION, shared } from './shared.ts';

const CLEAR = shared.uHaze.value.clone(), PALE = new Color(0.62, 0.65, 0.68);

/** Drawn last of what is solid, only where there is nothing else; always centred on the camera. Clouds come from the offline panorama. */
export class SkyDome {
  readonly mesh: Mesh;
  private readonly drift = { value: 0 };
  /** Direction of the patch of sky that has stopped, and how firmly it holds. */
  private readonly held = { value: new Vector4(0, 1, 0, 0) };
  private readonly heldAt = { value: 0 };
  /** Where the sun is drawn. The light goes on coming from where it always does. */
  private readonly sun = { value: SUN_DIRECTION.clone() };
  /** x: it hangs somewhere it should not be, and no cloud covers it. y: it has a face. z: how far its head is tilted. */
  private readonly sunIs = { value: new Vector3() };
  /** Whether it is all one white cloud. */
  private readonly covered = { value: 0 };
  /** And what colour that is. */
  private readonly air = shared.uAir;
  private pace = 1;
  private paceTarget = 1;
  private hold = 0;

  constructor(clouds: Texture, face: Texture) {
    const material = new ShaderMaterial({
      name: 'sky',
      defines: { RAYS: Math.sin(CONFIG.windowSun.rays * Math.PI / 180).toFixed(5) },
      side: BackSide,
      depthWrite: false,
      uniforms: { uAir: this.air, uClouds: { value: clouds }, uDrift: this.drift, uHeld: this.held, uHeldAt: this.heldAt, uSun: this.sun, uSunDirection: shared.uSunDirection, uSunIs: this.sunIs, uFace: { value: face }, uHaze: shared.uHaze, uCovered: this.covered, uNight: shared.uNight },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
          // As far away as there is anything.
          gl_Position.z = gl_Position.w * 0.9999999;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform sampler2D uClouds, uFace;
        uniform float uDrift, uHeldAt, uCovered, uNight;
        uniform vec4 uHeld;
        uniform vec3 uSun, uSunIs, uSunDirection, uHaze, uAir;
        vec2 clouds(vec2 uv) {
          // Derivatives by hand: the seam behind the wrap would otherwise pick the smallest mip.
          vec2 dx = dFdx(uv), dy = dFdy(uv);
          dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
          return vec2(textureGrad(uClouds, vec2(uv.x, 1.0 - uv.y), dx, dy).g, textureGrad(uClouds, vec2(uv.x, 0.5 - uv.y), dx, dy).g);
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 sky = mix(vec3(0.33, 0.62, 0.96), vec3(0.035, 0.17, 0.68), pow(smoothstep(0.0, 0.85, h), 0.62));
          sky = mix(uHaze * 1.12, sky, smoothstep(-0.02, 0.11, d.y));
          float mu = max(0.0, dot(d, uSun));
          sky += vec3(1.0, 0.93, 0.78) * ((pow(mu, 900.0) * 9.0 + pow(mu, 42.0) * 0.2) * (1.0 - uSunIs.y) + pow(max(0.0, dot(d, uSunDirection)), 6.0) * 0.07);
          float el = asin(clamp(d.y, -1.0, 1.0));
          float t = (1.5707963 - el) / 1.5907963;
          float around = atan(d.x, d.z) / 6.2831853, down = clamp(t * t, 0.0, 0.998) * 0.5;
          vec2 both_ = clouds(vec2(fract(around + uDrift), down)), stopped = clouds(vec2(fract(around + uHeldAt), down));
          // One part of the sky may stay where it was while the rest goes on.
          both_ = mix(both_, stopped, uHeld.w * smoothstep(0.93, 0.965, dot(d, uHeld.xyz)));
          float a = both_.x, s = both_.y * 1.3;
          a *= smoothstep(-0.015, 0.02, d.y) * (1.0 - uSunIs.x * (1.0 - uSunIs.y) * smoothstep(0.985, 0.9945, mu));
          vec3 cloud = mix(vec3(0.36, 0.52, 0.78), vec3(1.16, 1.13, 1.07), smoothstep(0.55, 1.22, s));
          cloud = mix(uHaze * 1.25, cloud, smoothstep(0.0, 0.16, d.y) * 0.65 + 0.35);
          sky = mix(sky, cloud, a);
          // Right under everything, where it is when there is none, no side is its left: some cards make a black sky of that.
          vec3 side = abs(uSun.y) > 0.9999 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), uSun));
          vec2 on = vec2(-dot(d, side), dot(d, cross(uSun, side))) / RAYS;
          on = mat2(cos(uSunIs.z), -sin(uSunIs.z), sin(uSunIs.z), cos(uSunIs.z)) * on;
          vec4 face = texture2D(uFace, clamp(on * 0.5 + 0.5, 0.0, 1.0));
          face.a *= uSunIs.y * step(0.0, dot(d, uSun)) * step(max(abs(on.x), abs(on.y)), 1.0);
          sky = mix(sky, mix(vec3(dot(pow(face.rgb, vec3(2.2)), vec3(0.3, 0.6, 0.1))), pow(face.rgb, vec3(2.2)), 0.72) * vec3(1.2, 1.24, 1.3), face.a);
          vec3 white = mix(uHaze * 1.12, mix(vec3(0.72, 0.75, 0.78), vec3(dot(sky, vec3(0.33))), 0.2) * uAir, smoothstep(0.0, 0.6, h));
          sky = mix(sky, white, uCovered * (1.0 - face.a));
          // Dark, and hardly darker where there are clouds.
          sky = mix(sky, vec3(0.0011, 0.0013, 0.0019) * (1.0 - 0.45 * a) + vec3(0.0012, 0.0014, 0.002) * smoothstep(0.3, 0.0, d.y), uNight);
          gl_FragColor = vec4(sky, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(new SphereGeometry(10, 48, 32), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 100;
  }

  /** The clouds hurry, except for the ones in this direction. Pass null to let them go. */
  keep(direction: Vector3 | null): void {
    this.paceTarget = direction ? 16 : 1;
    this.hold = direction ? 1 : 0;
    if (!direction) return;
    this.held.value.set(direction.x, direction.y, direction.z, this.held.value.w);
    this.heldAt.value = this.drift.value;
  }

  /** Draw the sun in this direction, or back in its place if null. */
  hang(direction: Vector3 | null, tilt = 0): void {
    this.sun.value.copy(direction ?? SUN_DIRECTION);
    this.sunIs.value.x = direction ? 1 : 0;
    this.sunIs.value.z = tilt;
  }
  get sunAt(): Vector3 { return this.sun.value; }
  set face(on: boolean) { this.sunIs.value.y = on ? 1 : 0; }
  get face(): boolean { return this.sunIs.value.y > 0; }

  /** Over the wood there is no blue in it, nor in the air under it. */
  get white(): boolean { return this.covered.value > 0; }
  set white(on: boolean) { this.covered.value = on ? 1 : 0; this.air.value.setRGB(1, 1, 1); shared.uHaze.value.copy(on ? PALE : CLEAR); }
  /** What is left of that white. */
  stain(air: Color): void { this.air.value.copy(air); shared.uHaze.value.copy(PALE).multiply(air); }

  /** `wind` 0 freezes the sky as well. */
  update(dt: number, wind: number): void {
    this.pace = damp(this.pace, this.paceTarget, 0.4, dt);
    this.held.value.w = damp(this.held.value.w, this.hold, this.hold ? 6 : 0.35, dt);
    this.drift.value = (this.drift.value + dt * wind * this.pace * 0.00022) % 1;
  }
}
