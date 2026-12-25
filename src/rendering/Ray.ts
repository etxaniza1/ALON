import { AdditiveBlending, Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { comfort } from '../config/comfort.ts';
import { CONFIG } from '../config/gameConfig.ts';
import { smoothstep } from '../core/math.ts';
import { shared } from './shared.ts';

const R = CONFIG.giveBack.ray;

/** The light a mirror gives back, all of it in one direction. Where it falls it lights what a torch would. */
export class Ray {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly glare: Mesh;
  private left = 0;
  private bright = 0;
  private readonly from = new Vector3();

  constructor() {
    // A strip along its length that always shows its broad side, wider the further it goes.
    this.mesh = new Mesh(new PlaneGeometry(2, 1, 1, 24), new ShaderMaterial({
      name: 'ray', transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      uniforms: { uOn: { value: 0 }, uTint: { value: new Color(1, 0.9, 0.66) }, uTo: { value: new Vector3() } },
      vertexShader: /* glsl */ `
        varying vec2 vAt; uniform vec3 uTo;
        void main() {
          float along = (position.y + 0.5) * (position.y + 0.5);
          vec3 at = modelMatrix[3].xyz + uTo * along, side = normalize(cross(uTo, cameraPosition - at));
          vAt = vec2(position.x, along);
          gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.x * (0.08 + 0.06 * length(uTo) * along), 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt; uniform float uOn; uniform vec3 uTint;
        void main() {
          float off = vAt.x * vAt.x, body = exp(-off * 5.0) * (1.0 - off) + 0.9 * exp(-off * 60.0);
          gl_FragColor = vec4(uTint * uOn * body * mix(1.0, 0.3, vAt.y) * smoothstep(0.0, 0.004, vAt.y) * smoothstep(1.0, 0.8, vAt.y), 1.0);
        }`,
    }));
    // Where it lands, a glare that always faces whoever looks.
    this.glare = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      name: 'glare', transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, uniforms: this.mesh.material.uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vAt; uniform vec3 uTo;
        void main() { vAt = position.xy; vec4 v = viewMatrix * vec4(modelMatrix[3].xyz + uTo * 0.985, 1.0); v.xy += position.xy * (0.25 + 0.085 * length(uTo)); gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */ `
        varying vec2 vAt; uniform float uOn; uniform vec3 uTint;
        void main() { float d = length(vAt); gl_FragColor = vec4(uTint * uOn * (exp(-d * d * 7.0) + 0.8 * exp(-d * d * 60.0)) * smoothstep(1.0, 0.7, d), 1.0); }`,
    }));
    this.glare.frustumCulled = false;
    this.mesh.add(this.glare);

    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get on(): boolean { return this.left > 0; }

  fire(sun: boolean): void {
    this.left = R.lasts + R.goes;
    this.bright = sun ? R.sun : R.lamp;
    this.mesh.material.uniforms.uTint!.value.setRGB(1, sun ? 0.9 : 0.78, sun ? 0.66 : 0.45);
  }

  /** `eye` and `forward` are those of whoever holds the mirror, and `far` how much there is in front of them. */
  update(dt: number, eye: Vector3, forward: Vector3, far: number): void {
    if (!this.on) return;
    this.left -= dt;
    const gone = R.lasts + R.goes - this.left, up = comfort.noFlashes ? smoothstep(0, 0.6, gone) * 0.4 : smoothstep(0, 0.05, gone), k = Math.max(0, up * smoothstep(0, R.goes, this.left)), { mesh, from } = this;
    // Out of the glass, which is a little to the right.
    from.copy(eye).addScaledVector(forward, 0.5);
    from.x -= forward.z * 0.13;
    from.z += forward.x * 0.13;
    from.y -= 0.03;
    mesh.visible = this.on;
    mesh.position.copy(from);
    mesh.material.uniforms.uTo!.value.copy(forward).multiplyScalar(far);
    mesh.material.uniforms.uOn!.value = k * (0.25 + 0.08 * this.bright);
    // As bright on whatever it falls on, near or far.
    shared.uTorch.value = (k * this.bright * (1.6 + far * far)) / 9;
    shared.uTorchAt.value.copy(from);
    shared.uTorchTo.value.copy(forward);
    if (!this.on) this.stop();
  }

  stop(): void { if (this.mesh.visible) shared.uTorch.value = 0; this.left = 0; this.mesh.visible = false; }
}
