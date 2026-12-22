import { BackSide, Mesh, ShaderMaterial, SphereGeometry, type Texture } from 'three';
import { shared } from './shared.ts';

/** Drawn first, always centred on the camera. Clouds come from the offline panorama. */
export class SkyDome {
  readonly mesh: Mesh;
  private readonly drift = { value: 0 };

  constructor(clouds: Texture) {
    const material = new ShaderMaterial({
      name: 'sky',
      side: BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: { uClouds: { value: clouds }, uDrift: this.drift, uSunDirection: shared.uSunDirection, uHaze: shared.uHaze },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform sampler2D uClouds;
        uniform float uDrift;
        uniform vec3 uSunDirection, uHaze;
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 sky = mix(vec3(0.33, 0.62, 0.96), vec3(0.035, 0.17, 0.68), pow(smoothstep(0.0, 0.85, h), 0.62));
          sky = mix(uHaze * 1.12, sky, smoothstep(-0.02, 0.11, d.y));
          float mu = max(0.0, dot(d, uSunDirection));
          sky += vec3(1.0, 0.93, 0.78) * (pow(mu, 900.0) * 9.0 + pow(mu, 42.0) * 0.2 + pow(mu, 6.0) * 0.07);
          float el = asin(clamp(d.y, -1.0, 1.0));
          float t = (1.5707963 - el) / 1.5907963;
          vec2 uv = vec2(fract(atan(d.x, d.z) / 6.2831853 + uDrift), clamp(t * t, 0.0, 0.998) * 0.5);
          // Derivatives by hand: the seam behind the wrap would otherwise pick the smallest mip.
          vec2 dx = dFdx(uv), dy = dFdy(uv);
          dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
          float a = textureGrad(uClouds, vec2(uv.x, 1.0 - uv.y), dx, dy).g;
          float s = textureGrad(uClouds, vec2(uv.x, 0.5 - uv.y), dx, dy).g * 1.3;
          a *= smoothstep(-0.015, 0.02, d.y);
          vec3 cloud = mix(vec3(0.36, 0.52, 0.78), vec3(1.16, 1.13, 1.07), smoothstep(0.55, 1.22, s));
          cloud = mix(uHaze * 1.25, cloud, smoothstep(0.0, 0.16, d.y) * 0.65 + 0.35);
          sky = mix(sky, cloud, a);
          gl_FragColor = vec4(sky, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(new SphereGeometry(10, 48, 32), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -100;
  }

  /** `wind` 0 freezes the sky as well. */
  update(dt: number, wind: number): void {
    this.drift.value = (this.drift.value + dt * wind * 0.00022) % 1;
  }
}
