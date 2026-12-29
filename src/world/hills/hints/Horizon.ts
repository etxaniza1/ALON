import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { HORIZON } from '../../../config/hills.ts';
import { TAU, lerp, smoothstep } from '../../../core/math.ts';
import { range, type Rng } from '../../../core/rng.ts';
import type { Observer } from '../../../entities/Entity.ts';
import { GLSL_AIR, shared } from '../../../rendering/shared.ts';
import type { HeightField } from '../HeightField.ts';
import { HOUSE } from '../houseSite.ts';

const { hills: H, stair: S, town: T, window: W } = HORIZON;
type P3 = readonly [number, number, number];

/** Corners, normals and colours of something so far away that it is only its outline. */
class Shape {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly c: number[] = [];
  private readonly colour = new Color();
  /** Round where the eye is: `at` from north to east, `away`, and turned to face it. */
  place = { at: 0, away: 0, y: 0, size: 1 };

  private put(q: P3, n: P3): void {
    const { at, away, y, size } = this.place, s = Math.sin(at), c = Math.cos(at), turn = (x: number, z: number): [number, number] => [x * c - z * s, x * s + z * c];
    const [x, z] = turn(q[0] * size, q[2] * size - away), [nx, nz] = turn(n[0], n[2]);
    this.p.push(x, q[1] * size + y, z); this.n.push(nx, n[1], nz); this.c.push(this.colour.r, this.colour.g, this.colour.b);
  }
  /** Anticlockwise, seen from where it is seen from. */
  face(colour: string, ...q: P3[]): this {
    this.colour.set(colour);
    const [a, b, d] = [q[0]!, q[1]!, q[q.length - 1]!], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]] as const;
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const, l = Math.hypot(...n) || 1, k: P3 = [n[0] / l, n[1] / l, n[2] / l];
    for (let i = 1; i < q.length - 1; i++) for (const r of [q[0]!, q[i]!, q[i + 1]!]) this.put(r, k);
    return this;
  }
  /** All of it but its underside. */
  box(colour: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, under = false): this {
    this.face(colour, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]).face(colour, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    this.face(colour, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]).face(colour, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]).face(colour, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    return under ? this.face(colour, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]) : this;
  }
  get geometry(): BufferGeometry {
    const g = new BufferGeometry();
    for (const [name, a] of [['position', this.p], ['normal', this.n], ['color', this.c]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(a), 3));
    return g;
  }
}

/** How high the last hills are, in that direction and that far off. */
export const farHeight = (at: number, away: number): number => {
  const rough = 34 + 26 * Math.sin(at * 5 + 1.3 + away / 900) + 17 * Math.sin(at * 11 + away / 520) + 9 * Math.sin(at * 23 + 2.1 - away / 300);
  let d = (at - T.at) % TAU;
  if (d > Math.PI) d -= TAU;
  // Under the houses there is one long ridge.
  const ridge = Math.exp(-((d / 0.34) ** 2)), wild = rough + 0.022 * (away - H.from);
  return lerp(-70, lerp(wild, 66 + 0.13 * (away - T.away), ridge), smoothstep(H.near, H.from, away));
};

/** The same house as the one there is, as far as somebody got with it: 3 all of it, 2 no roof, 1 only its timbers, 0 where it was going to be. */
const house = (s: Shape, done: number): void => {
  const { x, eaves, ridge, front, back } = HOUSE, wood = '#a98f68', wall = '#f1ece0', dark = '#39424c';
  if (done >= 2) {
    s.box(wall, -x, x, -2, eaves, back, front);
    for (const [cx, y, hx, hy] of [[-2.9, 1.7, 0.75, 0.6], [3.2, 1.7, 0.75, 0.6], [-2.9, 4.6, 0.75, 0.6], [3.2, 4.6, 0.75, 0.6]] as const) s.box(dark, cx - hx, cx + hx, y - hy, y + hy, front, front + 0.05);
    s.box('#3d78b8', -0.6, 0.6, 0, 2.1, front, front + 0.05);
  }
  if (done === 3) {
    const o = 0.35, low = eaves - o * 0.7;
    s.face(wall, [-x, eaves, front], [x, eaves, front], [0, ridge, front]);
    s.face('#9c4636', [-x - o, low, front + o], [0, ridge + 0.1, front + o], [0, ridge + 0.1, back - o], [-x - o, low, back - o]).face('#9c4636', [x + o, low, back - o], [0, ridge + 0.1, back - o], [0, ridge + 0.1, front + o], [x + o, low, front + o]);
  }
  if (done === 1) {
    const t = 0.24;
    for (const px of [-x, -x / 3, x / 3, x]) for (const pz of [back, front]) s.box(wood, px - t, px + t, -2, eaves, pz - t, pz + t);
    for (const y of [HOUSE.upper, eaves]) for (const pz of [back, front]) s.box(wood, -x, x, y - t, y + t, pz - t, pz + t, true);
    for (const pz of [back, -0.5, front]) for (const k of [-1, 1]) s.face(wood, [k * x, eaves, pz], [k * x - k * 0.6, eaves, pz], [0, ridge - 0.5, pz], [0, ridge, pz]).face(wood, [0, ridge, pz], [0, ridge - 0.5, pz], [k * x - k * 0.6, eaves, pz], [k * x, eaves, pz]);
  }
  if (done === 0) for (const px of [-x, x]) for (const pz of [back, front]) s.box(wood, px - 0.2, px + 0.2, -2, 1.7, pz - 0.2, pz + 0.2);
};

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
  private readonly material = new ShaderMaterial({
    name: 'horizon', vertexColors: true,
    uniforms: { uSunDirection: shared.uSunDirection, uHaze: shared.uHaze, uHazeDensity: shared.uHazeDensity, uNight: shared.uNight },
    vertexShader: /* glsl */ `
      varying vec3 vN, vC; varying float vDist;
      void main() { vN = normal; vC = color; vec4 w = modelMatrix * vec4(position, 1.0); vDist = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN, vC; varying float vDist;
      uniform vec3 uSunDirection; uniform float uNight;
      ${GLSL_AIR}
      void main() {
        vec3 n = normalize(vN), light = vec3(1.0, 0.955, 0.86) * 1.46 * max(0.0, dot(n, uSunDirection)) + mix(vec3(0.21, 0.33, 0.11), vec3(0.37, 0.5, 0.67), n.y * 0.5 + 0.5);
        // The air is a little clearer up there, or there would be nothing left of it.
        gl_FragColor = vec4(applyAir(vC * light * (1.0 - 0.985 * uNight), vDist * 0.62), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  private readonly town: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly lamp = new Mesh(new PlaneGeometry(9, 11), new MeshBasicMaterial({ color: new Color(7, 4.2, 1.6) }));
  private readonly homes: readonly { at: number; away: number; y: number }[];
  private readonly field: HeightField;
  private readonly rng: Rng;
  private watched = 0;
  private dark = 4;
  private readonly to = new Vector3();

  constructor(field: HeightField, rng: Rng) {
    this.field = field;
    this.rng = rng;
    this.homes = Array.from({ length: T.rows * T.each }, (_, i) => {
      const row = Math.floor(i / T.each), k = (i % T.each) - (T.each - 1) / 2 + row * 0.5, away = T.away + row * T.deep, at = T.at + (k * T.apart) / T.away;
      return { at, away, y: farHeight(at, away) };
    });
    const land = new Mesh(this.land(), this.material), stair = new Mesh(this.stair(), this.material);
    this.town = new Mesh(new BufferGeometry(), this.material);
    for (const m of [land, stair, this.town, this.lamp]) { m.frustumCulled = false; this.group.add(m); }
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

  /** It goes up from behind the hills towards the left, on piers, and stops. */
  private stair(): BufferGeometry {
    const s = new Shape(), stone = '#d8cfba', ground = farHeight(S.at, S.away) - 40, half = S.wide / 2, joined = S.steps - S.loose;
    s.place = { at: S.at, away: S.away, y: 0, size: 1 };
    for (let i = 0; i < S.steps; i++) {
      const x1 = 300 - i * S.tread, x0 = x1 - S.tread, top = ground + 60 + (i + 1) * S.rise, off = i < joined ? 0 : 26 + 22 * (i - joined);
      s.box(stone, x0 - off, x1 - off + (off ? 0 : 0.5), top - (off ? S.rise * 0.7 : S.rise * 1.9), top + off * 0.5, -half, half, true);
      if (i % 5 === 3 && i < joined) s.box(stone, x0 + 3, x1 - 3, ground - 60, top - S.rise * 1.8, -half * 0.8, half * 0.8);
    }
    return s.geometry;
  }

  /** Each time somebody begins here, there is a little more of it than the last time. */
  grow(runs: number): void {
    const s = new Shape();
    this.whole = Math.min(3 + runs, T.each + 4);
    this.homes.forEach(({ at, away, y }, i) => {
      s.place = { at, away, y, size: T.size };
      // From the left, front and back alike.
      const rank = (i % T.each) * T.rows + Math.floor(i / T.each) - this.whole;
      house(s, rank < 0 ? 3 : rank < 4 ? 2 : rank < 10 ? 1 : 0);
    });
    this.town.geometry.dispose();
    this.town.geometry = s.geometry;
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
