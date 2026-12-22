import { Color, Mesh, MeshBasicMaterial, ShaderMaterial, Vector3 } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import { damp, smoothstep } from '../../core/math.ts';
import type { Rng } from '../../core/rng.ts';
import { shared } from '../../rendering/shared.ts';
import type { Entity, Observer, Provocation } from '../Entity.ts';

const FAR = 1150, SCALE = 150;

/**
 * Behind the horizon, and larger than it. Never whole: the hills cover all but the head and part of
 * the shoulders, and the air has nearly taken its colour. Watched for long, it goes down.
 */
export class First implements Entity {
  readonly id = 'first' as const;
  readonly mesh: Mesh;
  seen = false;
  private readonly opacity = { value: 0 };
  private readonly height: (x: number, z: number) => number;
  private readonly face = new Vector3();
  private state: 'absent' | 'there' | 'sinking' = 'absent';
  private stare = 0;
  private time = 0;

  constructor(assets: AssetLoader, height: (x: number, z: number) => number) {
    this.height = height;
    const material = new ShaderMaterial({
      name: 'giant', transparent: true,
      uniforms: { uOpacity: this.opacity, uSunDirection: shared.uSunDirection, uTint: { value: new Color(0.2, 0.4, 0.68) }, uHaze: shared.uHaze },
      vertexShader: 'varying vec3 vN; void main() { vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 vN; uniform float uOpacity; uniform vec3 uSunDirection, uTint, uHaze;
        void main() {
          float l = 0.5 + 0.5 * dot(normalize(vN), uSunDirection);
          gl_FragColor = vec4(mix(uTint, uHaze * 1.05, l * 0.6), uOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(assets.mesh('places', 'giant').geometry, material);
    this.mesh.scale.setScalar(SCALE);
    // Depth first, so that it is one pale shape and not a glass one.
    const solid = new Mesh(this.mesh.geometry, new MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 16 }));
    solid.renderOrder = 1;
    this.mesh.renderOrder = 2;
    solid.frustumCulled = false;
    this.mesh.add(solid);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get active(): boolean { return this.state !== 'absent'; }

  /** Rise in a direction the player is not looking in. False when the hills would hide it, or show too much. */
  appear(o: Observer, rng: Rng): boolean {
    const base = Math.atan2(o.forward.x, o.forward.z);
    for (let i = 0; i < 14; i++) {
      const a = base + (rng() < 0.5 ? 1 : -1) * (1.15 + rng() * 1.7), dx = Math.sin(a), dz = Math.cos(a);
      let skyline = -Infinity;
      for (let d = 40; d < FAR; d += 14) skyline = Math.max(skyline, (this.height(o.eye.x + dx * d, o.eye.z + dz * d) - o.eye.y) / d);
      if (skyline > 0.13) continue;
      this.mesh.position.set(o.eye.x + dx * FAR, o.eye.y + skyline * FAR + SCALE * 0.3, o.eye.z + dz * FAR);
      this.mesh.rotation.y = a + Math.PI + 0.5;
      this.state = 'there';
      this.stare = this.time = 0;
      this.seen = false;
      this.opacity.value = 0;
      this.mesh.visible = true;
      return true;
    }
    return false;
  }

  update(dt: number, o: Observer): void {
    this.time += dt;
    const p = this.mesh.position, facing = !o.indoors && o.facing(this.face.copy(p));
    this.opacity.value = 0.74 * smoothstep(0, 9, this.time);
    if (facing) this.stare += dt;
    if (this.stare > 1.2) this.seen = true;
    // The head comes round, slowly enough to doubt.
    const want = Math.atan2(o.eye.x - p.x, o.eye.z - p.z);
    this.mesh.rotation.y = damp(this.mesh.rotation.y, this.mesh.rotation.y + Math.atan2(Math.sin(want - this.mesh.rotation.y), Math.cos(want - this.mesh.rotation.y)), 0.06, dt);
    if (this.state === 'there' && (this.stare > 11 || this.time > 95)) { this.state = 'sinking'; this.time = Math.max(this.time, 9); this.stare = 0; this.life = 0; }
    if (this.state === 'sinking') {
      this.life += dt;
      p.y -= dt * 9;
      if (this.life > 26 || (!facing && this.life > 4)) this.dismiss();
    }
  }
  private life = 0;

  /** The hills come out very well. */
  onFilm(taking: boolean): void { this.mesh.visible = !taking; }
  react(to: Provocation): boolean { if (to !== 'erase' || this.state !== 'there') return false; this.state = 'sinking'; this.life = 14; return true; }
  shift(dx: number, dz: number): void { this.mesh.position.x += dx; this.mesh.position.z += dz; }
  dismiss(): void { this.state = 'absent'; this.mesh.visible = false; }
}
