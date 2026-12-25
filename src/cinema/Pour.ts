import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector2, Vector3 } from 'three';
import { GIFT as G } from '../config/gift.ts';
import { clamp01, smoothstep, TAU } from '../core/math.ts';
import { createRng, range } from '../core/rng.ts';
import { SPADE } from '../rendering/bodyMaterial.ts';
import { MIRROR } from '../world/hills/houseSite.ts';
import { createInkMaterial, NOISE } from './ink.ts';

const FRONT = new Vector3(0, 0, 1), RUNNING = 280, SHED = 90, GRAVITY = 9.8;
/** Half of the square on the floor that the pool is drawn on. Metres. */
const FLOOR = 0.85;

/** A drop that falls: from where and when, how fast, and for how long. The seconds are those of the scene. */
interface Drop { from: Vector3; speed: Vector3; at: number; lasts: number; size: number }

/**
 * How he comes: a spade blots the glass on the wall and runs, the ink of it falls to the floor and
 * gathers, and he gets up out of that. What he flings off him when he opens his arms falls round about.
 */
export class Pour {
  readonly group = new Group();
  private readonly light = { value: new Color(1, 1, 1) };
  private readonly blot: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly pool: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly drops: InstancedMesh;
  private readonly all: Drop[] = [];
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly v = new Vector3();
  private readonly size = new Vector3();

  constructor() {
    const flat = (half: readonly [number, number], shape: string): Mesh<PlaneGeometry, ShaderMaterial> => new Mesh(new PlaneGeometry(half[0] * 2, half[1] * 2), new ShaderMaterial({
      name: 'pour', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uLight: this.light, uK: { value: 0 }, uGone: { value: 0 }, uTime: { value: 0 }, uStir: { value: 0 }, uHalf: { value: new Vector2(...half) } },
      vertexShader: /* glsl */ `
        uniform vec2 uHalf; varying vec2 vP; varying vec3 vW, vX, vY, vZ;
        void main() { vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vX = normalize(modelMatrix[0].xyz); vY = normalize(modelMatrix[1].xyz); vZ = normalize(modelMatrix[2].xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uLight; uniform vec2 uHalf; uniform float uK, uGone, uTime, uStir; varying vec2 vP; varying vec3 vW, vX, vY, vZ;
        ${SPADE} ${NOISE}
        // Below 0 where there is ink, in metres.
        ${shape}
        void main() {
          float d = ink(vP), w = max(fwidth(d), 0.0006) * 1.2, there = 1.0 - smoothstep(-w, w, d);
          if (there <= 0.0) discard;
          // It stands a little above what it lies on, and shivers.
          float e = 0.006; vec2 slope = vec2(ink(vP + vec2(e, 0.0)) - d, ink(vP + vec2(0.0, e)) - d) / e * smoothstep(-0.035, 0.0, d) * 0.9;
          float far = length(vP), wave = cos(far * 70.0 - uTime * 16.0) * uStir * smoothstep(0.75, 0.1, far);
          slope += (far > 0.001 ? vP / far : vec2(0.0)) * wave * 0.35 + 0.1 * (vec2(cloud(vP * 9.0 + uTime * 0.4), cloud(vP * 9.0 - uTime * 0.4 + 5.0)) - 0.5);
          vec3 n = normalize(vZ + vX * slope.x + vY * slope.y), v = normalize(cameraPosition - vW), h = normalize(normalize(vec3(-0.35, 0.85, 0.4)) + v);
          float rim = pow(1.0 - max(0.0, dot(n, v)), 3.0);
          gl_FragColor = vec4(vec3(0.004, 0.003, 0.006) + uLight * (0.55 * pow(max(0.0, dot(n, h)), 50.0) + 0.2 * rim), there);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.blot = flat(MIRROR.half, /* glsl */ `
      float ink(vec2 p) {
        // A spade, that swells and then runs down in threads until there is nothing of it.
        float run = uGone, thread = cloud(vec2(p.x * 26.0, 1.0)) * 0.75 + cloud(vec2(p.x * 9.0, 4.0)) * 0.45, size = 0.23 * uK * (1.0 + 0.25 * run);
        float up = run * (0.12 + 0.62 * thread), d = 1.0;
        for (int i = 0; i < 7; i++) d = min(d, spade((p + vec2(0.0, up * float(i) / 6.0 - 0.015)) / max(size, 0.001)) * size);
        d += 0.012 * (cloud(p * 22.0) - 0.5) * (0.4 + run);
        return d + 0.3 * smoothstep(0.45, 1.0, run) * (0.35 + 0.65 * smoothstep(-0.3, 0.3, p.y + 0.12 * thread)) + step(uK, 0.0);
      }`);
    this.pool = flat([FLOOR, FLOOR], /* glsl */ `
      float ink(vec2 p) {
        float a = atan(p.y, p.x), wide = 0.56 * uK * (1.0 - uGone), edge = 0.75 + 0.5 * cloud(vec2(cos(a), sin(a)) * 1.7 + 3.0) + 0.05 * sin(a * 5.0 + uTime);
        return length(p) - wide * edge + 0.02 * (cloud(p * 14.0) - 0.5) + step(wide, 0.001);
      }`);
    this.blot.position.z = 0.004;
    this.pool.rotation.x = -Math.PI / 2;
    this.drops = new InstancedMesh(new SphereGeometry(1, 12, 8), createInkMaterial(this.light), RUNNING + SHED);
    this.drops.instanceMatrix.setUsage(DynamicDrawUsage);
    for (const o of [this.blot, this.pool, this.drops]) o.frustumCulled = false;
    this.group.add(this.blot, this.pool, this.drops);
    this.group.visible = false;
  }

  /** Where the floor is under him. The glass is where it always is. */
  begin(him: Vector3): void {
    const rng = createRng(117), { all } = this, [w, h] = MIRROR.half, glass = him.y + MIRROR.y - this.upper(), [from, to] = G.pour;
    this.blot.position.set(MIRROR.x, glass, MIRROR.z + 0.004);
    this.pool.position.set(him.x, him.y + 0.006, him.z);
    all.length = 0;
    const falls = (y: number, up: number): number => (up + Math.sqrt(up * up + 2 * GRAVITY * Math.max(0.01, y - him.y))) / GRAVITY;
    for (let i = 0; i < RUNNING; i++) {
      // Out of the lower half of the glass, over the basin, and to about where he is going to stand.
      const at = new Vector3(MIRROR.x + range(rng, -0.4, 0.4) * w, glass - h * range(rng, 0.1, 0.9), MIRROR.z + 0.01), up = range(rng, 0.7, 1.5), lasts = falls(at.y, up), a = rng() * TAU, r = 0.3 * Math.sqrt(rng());
      all.push({ from: at, speed: new Vector3((him.x + Math.cos(a) * r - at.x) / lasts, up, (him.z + Math.sin(a) * r - at.z) / lasts), at: from + (to - from) * ((i + rng()) / RUNNING), lasts, size: range(rng, 0.006, 0.019) });
    }
    for (let i = 0; i < SHED; i++) {
      // Off his arms and the ends of his horns.
      const a = rng() * TAU, r = range(rng, 0.2, 0.55), at = new Vector3(him.x + Math.cos(a) * r, him.y + range(rng, 1, 1.95), him.z + Math.sin(a) * r * 0.6), out = range(rng, 0.6, 1.9), up = range(rng, 0.3, 2);
      all.push({ from: at, speed: new Vector3(Math.cos(a) * out, up, Math.sin(a) * out * 0.6), at: G.flung + range(rng, 0, 0.22), lasts: falls(at.y, up), size: range(rng, 0.003, 0.009) });
    }
  }
  private upper(): number { return MIRROR.y - 1.45; }

  update(t: number, light: Color): void {
    const { group, blot, pool, drops, all, m, q, p, v, size } = this;
    group.visible = t >= G.blot[0] && t < G.drained[1];
    if (!group.visible) return;
    this.light.value.copy(light);
    const b = blot.material.uniforms, f = pool.material.uniforms;
    b.uK!.value = smoothstep(...G.blot, t);
    b.uGone!.value = clamp01((t - G.pour[0]) / (G.pour[1] + 0.3 - G.pour[0]));
    blot.visible = (b.uGone!.value as number) < 1;
    f.uK!.value = Math.sqrt(smoothstep(...G.pool, t));
    f.uGone!.value = smoothstep(...G.drained, t);
    f.uStir!.value = smoothstep(G.pool[0], G.pool[0] + 0.4, t) * (1 - smoothstep(G.rise[1] - 0.2, G.rise[1] + 0.7, t));
    b.uTime!.value = f.uTime!.value = t;
    pool.visible = t > G.pool[0];
    all.forEach((d, i) => {
      const own = t - d.at, on = own > 0 && own < d.lasts;
      v.copy(d.speed).setY(d.speed.y - GRAVITY * Math.max(0, own));
      p.copy(d.from).addScaledVector(d.speed, own).setY(d.from.y + d.speed.y * own - (GRAVITY / 2) * own * own);
      const fast = 1 + Math.min(2.6, v.length() * 0.55), thin = on ? (d.size * smoothstep(0, 0.05, own)) / Math.sqrt(fast) : 0;
      if (on) q.setFromUnitVectors(FRONT, v.normalize());
      drops.setMatrixAt(i, m.compose(p, q, size.set(thin, thin, thin * fast)));
    });
    drops.instanceMatrix.needsUpdate = true;
  }

  stop(): void { this.group.visible = false; }
}
