import {
  LinearFilter, PerspectiveCamera, ShaderMaterial, Vector3, WebGLRenderTarget, type Color, type Mesh,
} from 'three';
import type { AudioEngine, Bus, Voice } from '../../audio/AudioEngine.ts';
import { comfort } from '../../config/comfort.ts';
import type { StringId } from '../../config/strings.ts';
import { damp } from '../../core/math.ts';
import type { Interactable } from '../../interactions/InteractionSystem.ts';
import type { Renderer } from '../../rendering/Renderer.ts';

/** Things drawn only for the television's camera live on this layer. */
export const TV_LAYER = 2;

/**
 * The set in the living room. Turned on by hand it shows a painted programme card.
 * It can also show what a camera outside sees, which is not something it should be able to do.
 */
export class Television implements Interactable {
  readonly position: Vector3;
  readonly size = 0.45;
  readonly camera = new PerspectiveCamera(38, 4 / 3, 0.2, 1500);
  on = false;
  live = false;
  /** Set by the zone: prepares outdoor scenery for the feed's viewpoint, and puts it back. */
  beforeFeed: (() => void) | null = null;
  afterFeed: (() => void) | null = null;
  private readonly target: WebGLRenderTarget;
  private readonly material: ShaderMaterial;
  private readonly screen: Mesh;
  readonly glow: Color;
  private readonly audio: AudioEngine;
  private readonly bus: Bus;
  /** Turned on by hand it already shows somewhere real. */
  private readonly liveByHand: boolean;
  /** Something else that can be heard under the programme. */
  tune = false;
  private tuneVoice: Voice | null = null;
  /** What is on: 0 hills, 1 an empty stage with somebody on it, 2 a face, 3 nothing. */
  programme = 0;
  private voice: Voice | null = null;
  private power = 0;
  private time = 0;
  private sinceFrame = 1;

  constructor(screen: Mesh, position: Vector3, glow: Color, audio: AudioEngine, size: [number, number], o: { bus?: Bus; liveByHand?: boolean } = {}) {
    this.bus = o.bus ?? 'indoor';
    this.liveByHand = o.liveByHand ?? false;
    this.position = position;
    this.screen = screen;
    this.glow = glow;
    this.audio = audio;
    this.target = new WebGLRenderTarget(size[0], size[1], { minFilter: LinearFilter, magFilter: LinearFilter });
    this.camera.layers.enable(TV_LAYER);
    this.material = new ShaderMaterial({
      name: 'television',
      uniforms: { uFeed: { value: this.target.texture }, uLive: { value: 0 }, uPower: { value: 0 }, uTime: { value: 0 }, uProgramme: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        void main() {
          vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0);
          vN = mat3(modelMatrix) * normal; vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vW;
        uniform sampler2D uFeed;
        uniform float uLive, uPower, uTime, uProgramme;
        float n1(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        // Somebody of clay before a curtain, very still, with nothing where a face goes.
        vec3 sitter(vec2 p, float k) {
          float fold = sin(p.x * 46.0 + 1.6 * sin(p.x * 9.0));
          vec3 c = vec3(0.3, 0.34, 0.33) * (0.8 + 0.2 * fold) * (0.62 + 0.5 * p.y);
          vec2 q = (p - vec2(0.5 + 0.004 * sin(uTime * 0.7), 0.52 + 0.004 * sin(uTime * 1.1))) * vec2(1.33, 1.0) / k;
          float lump = 0.006 * sin(q.x * 31.0 + q.y * 17.0) + 0.004 * sin(q.y * 53.0 - q.x * 21.0);
          float head = length(q * vec2(1.16, 0.92)) - 0.2 + lump, neck = max(abs(q.x) - 0.075 - 0.25 * max(0.0, -q.y - 0.24), q.y), shoulder = length((q + vec2(0.0, 0.74)) * vec2(0.86, 1.0)) - 0.4 + lump;
          float d = min(min(head, max(neck, -q.y - 0.5)), shoulder), side = smoothstep(-0.24, 0.26, q.x + 0.25 * q.y);
          vec3 clay = mix(vec3(0.72, 0.64, 0.55), vec3(0.3, 0.25, 0.22), side) * (1.0 + 7.0 * lump);
          // Two thumbs were pressed there once, and that was as far as it went.
          for (int i = 0; i < 2; i++) { vec2 e = (q - vec2(i == 0 ? -0.07 : 0.066, 0.035)) * vec2(1.0, 0.8); clay *= 1.0 - 0.4 * smoothstep(0.05, 0.012, length(e)); }
          clay *= 1.0 - 0.45 * smoothstep(-0.15, -0.24, q.y) * step(shoulder, head + 0.3) * smoothstep(-0.42, -0.3, q.y);
          return mix(clay, c * (1.0 - 0.35 * smoothstep(0.09, 0.0, d)), smoothstep(0.0, 0.008, d));
        }
        vec3 card(vec2 p) {
          vec3 c = mix(vec3(0.5, 0.78, 0.95), vec3(0.16, 0.42, 0.86), p.y);
          float sun = length((p - vec2(0.74, 0.72)) * vec2(1.33, 1.0));
          c = mix(c, vec3(1.0, 0.85, 0.25), 1.0 - smoothstep(0.1, 0.108, sun));
          c = mix(c, vec3(0.35, 0.68, 0.2), 1.0 - smoothstep(0.0, 0.008, p.y - 0.4 - 0.09 * sin(p.x * 5.0 + 0.4)));
          c = mix(c, vec3(0.18, 0.52, 0.13), 1.0 - smoothstep(0.0, 0.008, p.y - 0.24 - 0.07 * sin(p.x * 4.0 + 2.6)));
          return c;
        }
        void main() {
          vec2 q = vUv * 2.0 - 1.0;
          vec2 p = vUv + q * dot(q, q) * 0.012;
          float hold = 0.0016 * sin(p.y * 40.0 + uTime * 3.0);
          vec3 c;
          if (uLive > 0.5) {
            vec2 u = vec2(p.x + hold, p.y);
            c = vec3(texture2D(uFeed, u + vec2(0.0025, 0.0)).r, texture2D(uFeed, u).g, texture2D(uFeed, u - vec2(0.0025, 0.0)).b);
            c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.62);
          } else if (uProgramme < 0.5) c = card(p + vec2(hold, 0.0));
          else if (uProgramme < 1.5) c = sitter(p + vec2(hold, 0.0), 0.62);
          else if (uProgramme < 2.5) c = sitter(p + vec2(hold, 0.0), 1.9);
          else c = vec3(0.16, 0.18, 0.2) + 0.16 * n1(floor(p * vec2(160.0, 120.0)) + floor(uTime * 12.0));
          c *= 0.86 + 0.14 * sin(p.y * 520.0);
          c *= 1.0 - 0.1 * smoothstep(0.0, 0.2, fract(p.y * 0.5 - uTime * 0.11)) * step(fract(p.y * 0.5 - uTime * 0.11), 0.2);
          float edge = smoothstep(1.02, 0.9, max(abs(q.x), abs(q.y)));
          // Coming on: a line that opens into a picture.
          float open = smoothstep(uPower * 1.4 - 0.2, uPower * 1.4 - 0.25, abs(q.y)) * step(0.02, uPower);
          vec3 toEye = normalize(cameraPosition - vW);
          float glass = pow(1.0 - max(0.0, dot(normalize(vN), toEye)), 3.0);
          vec3 off = vec3(0.014, 0.017, 0.02) + vec3(0.1, 0.12, 0.14) * glass;
          gl_FragColor = vec4(off + c * edge * open * (0.7 + 0.3 * uPower) * 1.25, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    screen.material = this.material;
  }

  label(): StringId { return this.on ? 'turnOff' : 'turnOn'; }

  use(): void { this.set(!this.on, !this.on && this.liveByHand); }

  set(on: boolean, live: boolean): void {
    if (on === this.on && live === this.live) return;
    if (on !== this.on) {
      this.audio.play('tv_click', { bus: this.bus, position: this.position, volume: 0.5 });
      if (on) this.voice = this.audio.play('tv', { bus: this.bus, position: this.position, loop: true, volume: 0.42, near: 1.6, echo: 0.35 });
      if (on && this.tune) this.tuneVoice = this.audio.play('melody', { bus: this.bus, position: this.position, loop: true, volume: 0.13, near: 1.6, lowpass: 1500, rate: 0.84, echo: 0.3 });
      if (!on) { this.voice?.stop(0.08); this.tuneVoice?.stop(0.08); this.voice = this.tuneVoice = null; }
    }
    this.on = on;
    this.live = on && live;
    this.sinceFrame = 1;
  }

  update(dt: number): void {
    this.time += dt;
    this.power = damp(this.power, this.on ? 1 : 0, this.on ? 3.2 : 16, dt);
    if (this.power < 0.002) this.power = 0;
    const flicker = comfort.noFlashes ? 0.92 : 0.88 + 0.07 * Math.sin(this.time * 13.1) + 0.05 * Math.sin(this.time * 31.7);
    if (this.live) this.glow.setRGB(0.95, 1.15, 0.95).multiplyScalar(this.power * flicker);
    else this.glow.setRGB(0.75, 1.05, 1.25).multiplyScalar(this.power * flicker);
    const u = this.material.uniforms;
    u.uLive!.value = this.live ? 1 : 0;
    u.uPower!.value = this.power;
    u.uProgramme!.value = this.programme;
    u.uTime!.value = this.time % 1000;
  }

  dispose(): void {
    this.set(false, false);
    this.voice?.stop();
    this.target.dispose();
    this.material.dispose();
  }

  /** Refresh the picture a few times a second. An old camera, and a cheap one to run. */
  renderFeed(dt: number, renderer: Renderer): void {
    if (!this.live) return;
    this.sinceFrame += dt;
    if (this.sinceFrame < 1 / 9) return;
    this.sinceFrame = 0;
    this.beforeFeed?.();
    // The set must not appear in its own picture.
    this.screen.visible = false;
    renderer.renderTo(this.target, this.camera);
    this.screen.visible = true;
    this.afterFeed?.();
  }
}
