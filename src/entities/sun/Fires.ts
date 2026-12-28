import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial, Sprite, SpriteMaterial, Vector3 } from 'three';
import { CONFIG } from '../../config/gameConfig.ts';
import { smoothstep } from '../../core/math.ts';
import { smear } from '../../rendering/smear.ts';

const F = CONFIG.stalker.fires;

interface Fire { group: Group; flame: Mesh<PlaneGeometry, ShaderMaterial>; glow: Sprite; at: Vector3; /** Seconds that it has burnt, and none when it does not. */ t: number | null }

/** Where one of its rays has come down, for as long as that burns. Nobody can stand there meanwhile. */
export class Fires {
  readonly group = new Group();
  private readonly all: Fire[] = [];
  private since = 0;

  constructor() {
    const plane = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
    for (let i = 0; i < F.most; i++) {
      const group = new Group(), flame = new Mesh(plane, new ShaderMaterial({
        uniforms: { uT: { value: 0 }, uHow: { value: 0 }, uWhich: { value: i * 3.7 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
        vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv;
          // It stands up, and turns to whoever looks at it.
          vec4 foot = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 to = cameraPosition - foot.xyz; vec2 side = normalize(vec2(to.z, -to.x) + 1e-5);
          vec2 size = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
          gl_Position = projectionMatrix * viewMatrix * vec4(foot.xyz + vec3(side.x * position.x * size.x, position.y * size.y, side.y * position.x * size.x), 1.0); }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uT, uHow, uWhich;
          float wave(vec2 p) { return 0.5 + 0.25 * sin(p.x * 9.0 + uWhich + sin(p.y * 7.0 - uT * 6.1) * 1.3) + 0.25 * sin(p.x * 17.0 - uWhich * 2.0 + sin(p.y * 11.0 - uT * 9.3)); }
          void main() { float x = vUv.x * 2.0 - 1.0, y = vUv.y; x += 0.16 * y * sin(uT * 4.7 + y * 6.0 + uWhich);
            float top = uHow * (0.35 + 0.65 * wave(vec2(x, y))) * (1.0 - x * x * 1.1), a = smoothstep(top, top * 0.35, y) * smoothstep(1.0, 0.7, abs(x)) * smoothstep(0.0, 0.05, y);
            gl_FragColor = vec4(mix(vec3(1.0, 0.22, 0.03), vec3(1.0, 0.78, 0.36), smoothstep(0.55, 0.05, y / max(top, 0.01))) * a * 0.9, 1.0); }`,
      })), glow = new Sprite(new SpriteMaterial({ map: smear(), depthWrite: false, fog: false, toneMapped: false }));
      flame.scale.set(F.wide * 2, F.tall, 1);
      flame.frustumCulled = false;
      glow.position.y = 0.3;
      group.add(flame, glow);
      group.visible = false;
      this.group.add(group);
      this.all.push({ group, flame, glow, at: group.position, t: null });
    }
  }

  /** There, on the ground. The oldest gives way. */
  light(x: number, y: number, z: number): void {
    const one = this.all.find((f) => f.t === null) ?? this.all.reduce((a, b) => (b.t! > a.t! ? b : a));
    one.at.set(x, y, z);
    one.t = 0;
  }
  clear(): void { for (const f of this.all) { f.t = null; f.group.visible = false; } }
  shift(dx: number, dz: number): void { for (const f of this.all) { f.at.x += dx; f.at.z += dz; } }

  /** The one nearest to somewhere, and how much of it there is. */
  nearest(p: Vector3): { at: Vector3; how: number } | null {
    let best: Fire | null = null;
    for (const f of this.all) if (f.t !== null && (!best || f.at.distanceToSquared(p) < best.at.distanceToSquared(p))) best = f;
    return best && { at: best.at, how: this.how(best.t!) };
  }
  private how(t: number): number { return smoothstep(0, F.takes, t) * (1 - smoothstep(F.lasts - 1.2, F.lasts, t)); }

  /** Whether whoever stands there has just been burnt. */
  update(dt: number, player: Vector3): Vector3 | null {
    let burnt: Vector3 | null = null;
    this.since += dt;
    for (const f of this.all) {
      if (f.t === null) continue;
      f.t += dt;
      if (f.t > F.lasts) { f.t = null; f.group.visible = false; continue; }
      const how = this.how(f.t), u = f.flame.material.uniforms;
      f.group.visible = true;
      u.uT!.value = f.t; u.uHow!.value = how;
      f.glow.scale.setScalar(F.wide * 3 * (0.8 + 0.2 * how));
      f.glow.material.opacity = 0.5 * how;
      if (how > 0.6 && this.since > F.every && Math.hypot(player.x - f.at.x, player.z - f.at.z) < F.wide && Math.abs(player.y - f.at.y) < 0.7) burnt = f.at;
    }
    if (burnt) this.since = 0;
    return burnt;
  }
}
