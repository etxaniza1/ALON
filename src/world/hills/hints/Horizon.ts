import {
  BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3,
  type MeshStandardMaterial, type Texture,
} from 'three';
import type { AssetLoader } from '../../../assets/AssetLoader.ts';
import { HORIZON } from '../../../config/hills.ts';
import { TAU, lerp, smoothstep } from '../../../core/math.ts';
import { range, type Rng } from '../../../core/rng.ts';
import type { Observer } from '../../../entities/Entity.ts';
import { GLSL_AIR, shared } from '../../../rendering/shared.ts';
import type { HeightField } from '../HeightField.ts';

const { hills: H, stair: S, town: T, window: W } = HORIZON;
/** How high the last hills are, in that direction and that far off. */
export const farHeight = (at: number, away: number): number => {
  const rough = 34 + 26 * Math.sin(at * 5 + 1.3 + away / 900) + 17 * Math.sin(at * 11 + away / 520) + 9 * Math.sin(at * 23 + 2.1 - away / 300);
  let d = (at - T.at) % TAU;
  if (d > Math.PI) d -= TAU;
  // Under the houses there is one long ridge.
  const ridge = Math.exp(-((d / 0.34) ** 2)), wild = rough + 0.022 * (away - H.from);
  return lerp(-70, lerp(wild, 66 + 0.13 * (away - T.away), ridge), smoothstep(H.near, H.from, away));
};

const UP = new Vector3(0, 1, 0);

/** So far away that light is all there is to it. With a picture, or the colours of its points. */
const far = (map: Texture | null): ShaderMaterial => new ShaderMaterial({
  name: 'horizon', vertexColors: map === null, defines: map ? { PAINTED: '' } : {},
  uniforms: { uMap: { value: map }, uSunDirection: shared.uSunDirection, uHaze: shared.uHaze, uHazeDensity: shared.uHazeDensity, uNight: shared.uNight },
  vertexShader: /* glsl */ `
    varying vec3 vN, vC; varying vec2 vAt; varying float vDist;
    void main() {
      vec4 at = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        at = instanceMatrix * at; n = mat3(instanceMatrix) * n;
      #endif
      #ifdef PAINTED
        vC = vec3(1.0);
      #else
        vC = color;
      #endif
      vN = mat3(modelMatrix) * n; vAt = uv; vec4 w = modelMatrix * at; vDist = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vN, vC; varying vec2 vAt; varying float vDist;
    uniform sampler2D uMap; uniform vec3 uSunDirection; uniform float uNight;
    ${GLSL_AIR}
    void main() {
      vec3 n = normalize(vN), base = vC;
      #ifdef PAINTED
        base = texture2D(uMap, vAt).rgb;
      #endif
      vec3 light = vec3(1.0, 0.955, 0.86) * 1.46 * max(0.0, dot(n, uSunDirection)) + mix(vec3(0.21, 0.33, 0.11), vec3(0.37, 0.5, 0.67), n.y * 0.5 + 0.5);
      // The air is a little clearer up there, or there would be nothing left of it.
      gl_FragColor = vec4(applyAir(base * light * (1.0 - 0.985 * uNight), vDist * 0.62), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/**
 * What there is of The Hills further off than anybody walks: more hills, a stair to where nothing is, and
 * more houses, that nobody has finished. It goes with whoever looks, as the sky does.
 */
export class Horizon {
  readonly group = new Group();
  /** How many of the houses are whole. */
  whole = 0;
  /** Which has somebody in it, at night; -1 while none has. */
  lit = -1;
  private readonly town: InstancedMesh[];
  private readonly lamp = new Mesh(new PlaneGeometry(9, 11), new MeshBasicMaterial({ color: new Color(7, 4.2, 1.6) }));
  private readonly homes: readonly { at: number; away: number; y: number }[];
  private readonly field: HeightField;
  private readonly rng: Rng;
  private watched = 0;
  private dark = 4;
  private readonly to = new Vector3();

  constructor(field: HeightField, rng: Rng, assets: AssetLoader) {
    this.field = field;
    this.rng = rng;
    this.homes = Array.from({ length: T.rows * T.each }, (_, i) => {
      const row = Math.floor(i / T.each), k = (i % T.each) - (T.each - 1) / 2 + row * 0.5, away = T.away + row * T.deep, at = T.at + (k * T.apart) / T.away;
      return { at, away, y: farHeight(at, away) };
    });
    const { map } = assets.mesh('horizon', 'stair').material as MeshStandardMaterial, painted = far(map), stair = new Mesh(assets.mesh('horizon', 'stair').geometry, painted);
    // It goes up from behind the hills towards the left, and stops.
    stair.position.set(Math.sin(S.at) * S.away, farHeight(S.at, S.away), -Math.cos(S.at) * S.away);
    stair.rotation.y = -S.at;
    stair.scale.setScalar(S.size);
    this.town = [0, 1, 2, 3].map((k) => new InstancedMesh(assets.mesh('horizon', `house${k}`).geometry, painted, this.homes.length));
    for (const m of [new Mesh(this.land(), far(null)), stair, ...this.town, this.lamp]) { m.frustumCulled = false; this.group.add(m); }
    this.lamp.visible = false;
    this.grow(0);
  }

  private land(): BufferGeometry {
    const around = 288, away = [H.near, 1900, H.from, 2450, 2600, 2770, 2950, 3200, 3500, 3780, H.to], g = new BufferGeometry(), p: number[] = [], c: number[] = [], index: number[] = [], w = around + 1, colour = new Color();
    away.forEach((r, j) => { for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU, broad = 0.5 + 0.5 * Math.sin(a * 17 + r / 210) * Math.sin(a * 6 - r / 400);
      p.push(Math.sin(a) * r, farHeight(a, r), -Math.cos(a) * r);
      colour.setRGB(lerp(0.052, 0.17, broad), lerp(0.19, 0.36, broad), lerp(0.02, 0.035, broad));
      c.push(colour.r, colour.g, colour.b);
      if (j && i) { const q = j * w + i; index.push(q - w - 1, q - w, q, q - w - 1, q, q - 1); }
    } });
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  /** Each time somebody begins here, there is a little more of it than the last time. */
  grow(runs: number): void {
    this.whole = Math.min(3 + runs, T.each + 4);
    for (const m of this.town) m.count = 0;
    const turn = new Quaternion(), size = new Vector3(T.size, T.size, T.size), at = new Matrix4();
    this.homes.forEach((h, i) => {
      // From the left, front and back alike: whole ones, some without a roof, some that are only timber, and where the rest were going to be.
      const rank = (i % T.each) * T.rows + Math.floor(i / T.each) - this.whole, m = this.town[rank < 0 ? 3 : rank < 4 ? 2 : rank < 10 ? 1 : 0]!;
      m.setMatrixAt(m.count++, at.compose(new Vector3(Math.sin(h.at) * h.away, h.y, -Math.cos(h.at) * h.away), turn.setFromAxisAngle(UP, -h.at), size));
      m.instanceMatrix.needsUpdate = true;
    });
  }

  reset(): void { this.lit = -1; this.watched = 0; this.dark = 4; this.lamp.visible = false; }

  follow(eye: Vector3): void { this.group.position.set(eye.x, 0, eye.z); }

  /** At night there is a light in one of them. Whoever looks straight at it for a while sees it go out. */
  attend(dt: number, o: Observer): void {
    if (shared.uNight.value < 0.5) { if (this.lit >= 0) this.reset(); return; }
    if (this.lit < 0) {
      if ((this.dark -= dt) > 0) return;
      const i = Math.floor(this.rng() * Math.min(this.homes.length, this.whole + 4)), n = this.homes[i % T.each]!;
      // Only one that can be seen from here, and not while they are looking there.
      this.towards(n, o.eye);
      if (o.forward.dot(this.to) > 0.93 || !this.field.clearLine(o.eye.x, o.eye.y, o.eye.z, o.eye.x + this.to.x * 1450, o.eye.y + this.to.y * 1450, o.eye.z + this.to.z * 1450)) { this.dark = 1; return; }
      this.lit = i % T.each;
      this.watched = 0;
      this.lamp.position.set(Math.sin(n.at) * (n.away - 32), n.y + 4.6 * T.size, -Math.cos(n.at) * (n.away - 32));
      this.lamp.rotation.y = -n.at;
      this.lamp.visible = true;
      return;
    }
    this.towards(this.homes[this.lit]!, o.eye);
    this.watched = Math.acos(Math.min(1, o.forward.dot(this.to))) < W.near && !o.indoors ? this.watched + dt : Math.max(0, this.watched - dt * 0.5);
    if (this.watched < W.seen) return;
    this.lit = -1;
    this.lamp.visible = false;
    this.dark = range(this.rng, ...W.again);
  }
  private towards(n: { at: number; away: number; y: number }, eye: Vector3): void { this.to.set(Math.sin(n.at) * n.away, n.y + 4.6 * T.size - eye.y, -Math.cos(n.at) * n.away).normalize(); }
}
