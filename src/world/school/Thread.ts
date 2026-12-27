import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { comfort } from '../../config/comfort.ts';
import { CONFIG } from '../../config/gameConfig.ts';
import { inWorld, type StringId } from '../../config/strings.ts';
import type { EventBus } from '../../core/EventBus.ts';
import type { Observer } from '../../entities/Entity.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { createMessageMaterial, createWriting } from '../../rendering/messageMaterial.ts';
import { shared } from '../../rendering/shared.ts';
import { ABOVE, ALONE, AREAS, MAIN, RISERS, SCHOOL_Y, STAGE, STAIRS, STEPS, UP, areaAt, isLane } from './layout.ts';
import { NEST } from './hides.ts';
import { route, type Spot } from './paths.ts';
import { sewn, told } from './needlework.ts';

export interface ThreadServices { audio: AudioEngine; events: EventBus; interactions: InteractionSystem }
/** The school as it is there: its floor, and how light it is. */
export interface Ground { floor(x: number, z: number, y: number): number; light(p: Vector3, out: Color): void }

const T = CONFIG.thread, S = 0, E = Math.PI / 2, W = -Math.PI / 2;
type Point = readonly [x: number, y: number, z: number];

/** What has been sewn and left lying about, in the order the thread comes to it: where it leans, and how one gets the thread up to it. */
export const HOOPS: readonly { at: Point; yaw: number; up: readonly Point[] }[] = [
  { at: [-61.98, 0.95, 48.62], yaw: E - 0.15, up: [[-61.4, 0, 48.7], [-61.66, 0.02, 48.68], [-61.68, 0.785, 48.66], [-61.95, 0.79, 48.62]] },
  { at: [-40.1, 0.92, 72.5], yaw: -2.44, up: [[-40.3, 0, 71.7], [-40.2, 0.02, 72.16], [-40.18, 0.75, 72.18], [-40.1, 0.755, 72.48]] },
  { at: [-62.15, UP + 0.95, 48.42], yaw: 1.05, up: [[-61.6, UP, 48.7], [-61.86, UP + 0.02, 48.62], [-61.88, UP + 0.785, 48.6], [-62.12, UP + 0.79, 48.44]] },
];
export const PIECES = HOOPS.length;
/** What is written near it, and where. `flat`: on the floor. */
const WORDS: readonly { says: StringId; at: Point; yaw: number; wide: number; flat?: boolean; dark?: boolean }[] = [
  { says: 'threadFollow', at: [-47, 0.012, 40.5], yaw: W, wide: 2.3, flat: true },
  { says: 'threadLooks', at: [-60.8, 1.5, AREAS.class.z0 + 0.075], yaw: S, wide: 2.3 },
  { says: 'threadListens', at: [AREAS.canteen.x1 - 0.012, 1.6, 73.3], yaw: W, wide: 1.9, dark: true },
  { says: 'threadTalks', at: [-60.8, UP + 1.5, ABOVE.sewing.z0 + 0.075], yaw: S, wide: 2.3 },
  { says: 'threadSit', at: [STAGE.x - 0.02, 0.44, 55.8], yaw: W, wide: 2.7 },
];
/** The drawings, two and two, on either side of what faces whoever comes in. */
const DRAWN = { x: AREAS.foyer.x1 - 0.012, y: 1.86, z: [38.92, 43.88], tall: 1.44 } as const;

/** On the stairs it goes from the edge of one step to the edge of the next, and not through them. */
const noses = (x: number, z: number, y: number): number => {
  const id = areaAt(x, z, 0.05, y);
  if (!isLane(id)) return 0;
  const { along, foot, turn } = STAIRS[id.startsWith('south') ? 'south' : 'west'], v = along === 'z' ? z : x, k = (v - foot) / (turn - foot), first = id.endsWith('first'), up = first ? k : 1 - k, flight = UP / 2;
  return up < 0 || up > 1 ? 0 : Math.min(flight * (1 - up), flight / RISERS) + 0.012;
};
/** The way of each stretch of it: from where they come in to the first, from each to the next, to the chair where the light is, and from there to where somebody slept. */
const ways = (floor: Ground['floor']): Point[][] => {
  const door: Point[] = [[AREAS.foyer.x0 + 0.1, 0, MAIN.z - 0.1], [-48.4, 0, MAIN.z], [-46.2, 0, 42.6], [-45.3, 0, 44.6], [-45, 0, 46.4]];
  const stage: Point[] = [[-24.4, 0, 60.4], [STEPS[0]!.x0 - 0.35, 0, STEPS[0]!.z], ...STEPS.flatMap((s, i): Point[] => [[s.x0 - 0.012, i * 0.17, s.z], [s.x0 - 0.008, s.y + 0.004, s.z]]), [STAGE.x - 0.012, STEPS[3]!.y, 59], [STAGE.x - 0.006, STAGE.y, 59], [STAGE.x + 0.8, STAGE.y, 58.7], [ALONE.x - 0.7, STAGE.y, ALONE.z + 0.9], [ALONE.x - 0.35, STAGE.y, ALONE.z + 0.1], [ALONE.x - 0.2, STAGE.y, ALONE.z]];
  const back = (p: readonly Point[]): Point[] => [...p].reverse(), spot = (p: Point): Spot => ({ x: p[0], z: p[2], y: p[1] });
  /** On foot from one to the other, always over the floor. */
  const between = (a: Point, b: Point, first: readonly Point[] = []): Point[] => {
    const path = [...first.map(spot), spot(a), ...route(spot(a), spot(b))], many: [number, number, number][] = [];
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1]!, q = path[i]!, l = Math.hypot(q.x - p.x, q.z - p.z), n = Math.max(1, Math.round(l / 0.14));
      for (let k = 0; k < n; k++) many.push([p.x + ((q.x - p.x) * k) / n, p.y + ((q.y - p.y) * k) / n, p.z + ((q.z - p.z) * k) / n]);
    }
    many.push([b[0], b[1], b[2]]);
    // Nobody lays it with a ruler: it cuts the corners, and it wavers.
    return many.map((p, i) => {
      const w = Math.min(5, i, many.length - 1 - i), some = many.slice(i - w, i + w + 1), loose = Math.min(1, w / 5), s = i * 0.14;
      const x = some.reduce((n, q) => n + q[0], 0) / some.length + 0.07 * loose * Math.sin(s * 1.9) + 0.03 * loose * Math.sin(s * 5.3 + 1), z = some.reduce((n, q) => n + q[2], 0) / some.length + 0.07 * loose * Math.sin(s * 1.6 + 2) + 0.03 * loose * Math.sin(s * 4.7);
      return [x, floor(x, z, p[1] + 0.3) + noses(x, z, p[1]), z];
    });
  };
  const [eye, ear, mouth] = HOOPS as [(typeof HOOPS)[0], (typeof HOOPS)[0], (typeof HOOPS)[0]], slept: Point = [NEST.x - 0.9, UP, NEST.z - 0.2];
  return [
    [...between(door.at(-1)!, eye.up[0]!, door.slice(0, -1)), ...eye.up],
    [...back(eye.up), ...between(eye.up[0]!, ear.up[0]!), ...ear.up],
    [...back(ear.up), ...between(ear.up[0]!, mouth.up[0]!), ...mouth.up],
    [...back(mouth.up), ...between(mouth.up[0]!, stage[0]!), ...stage],
    [...back(stage), ...between(stage[0]!, slept), slept],
  ];
};

/** It lies on what is under it, a little proud of it, and has as much light as there is there. */
const strand = (way: readonly Point[], light: Ground['light']): { geometry: BufferGeometry; long: number; tip: (s: number, out: Vector3) => Vector3 } => {
  const at: Vector3[] = [], far: number[] = [], p: number[] = [], a: number[] = [], c: number[] = [], index: number[] = [], shade = new Color(), v = new Vector3();
  for (const [x, y, z] of way) { v.set(x, y + 0.006, z); const last = at.at(-1); if (last && last.distanceTo(v) < 0.004) continue; far.push(last ? far.at(-1)! + last.distanceTo(v) : 0); at.push(v.clone()); }
  const side = new Vector3(), on = new Vector3();
  at.forEach((q, i) => {
    on.subVectors(at[Math.min(at.length - 1, i + 1)]!, at[Math.max(0, i - 1)]!);
    side.set(on.z, 0, -on.x);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0); else side.normalize();
    light(v.copy(q).setY(q.y + SCHOOL_Y), shade);
    for (const [u, h] of [[-1, 0], [0, 1], [1, 0]] as const) { p.push(q.x + side.x * u * T.half, q.y + h * T.half * 0.9, q.z + side.z * u * T.half); a.push(far[i]!, u, side.x, side.z); c.push(shade.r, shade.g, shade.b); }
    if (i) { const k = i * 3; for (const j of [0, 1]) index.push(k - 3 + j, k + j, k - 2 + j, k - 2 + j, k + j, k + 1 + j); }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); geometry.setAttribute('along', new BufferAttribute(new Float32Array(a), 4)); geometry.setAttribute('shade', new BufferAttribute(new Float32Array(c), 3)); geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return { geometry, long: far.at(-1)!, tip: (s, out) => { let i = far.findIndex((f) => f >= s); if (i < 0) i = at.length - 1; return out.copy(at[i]!); } };
};
const createThreadMaterial = (): ShaderMaterial => new ShaderMaterial({
  name: 'thread', side: DoubleSide,
  uniforms: { uTime: shared.uTime, uFrom: { value: 0 }, uTo: { value: 0 }, uTug: { value: 1 } },
  vertexShader: /* glsl */ `
    attribute vec4 along; attribute vec3 shade; uniform float uTime, uTug; varying vec4 vAlong; varying vec3 vShade; varying float vTug;
    void main() {
      vAlong = along; vShade = shade;
      // Every so often somebody pulls at the other end of it.
      float s = along.x - fract(uTime / ${T.every.toFixed(2)}) * ${(T.every * T.quick).toFixed(2)};
      s = mod(s + ${(T.every * T.quick * 0.5).toFixed(2)}, ${(T.every * T.quick).toFixed(2)}) - ${(T.every * T.quick * 0.5).toFixed(2)};
      vTug = exp(-s * s * 5.0) * uTug;
      vec3 p = position + vec3(along.z, 0.0, along.w) * sin(s * 9.0) * vTug * 0.03 + vec3(0.0, 0.012 * vTug, 0.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      gl_Position.z -= 0.0004 * gl_Position.w;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uFrom, uTo; varying vec4 vAlong; varying vec3 vShade; varying float vTug;
    void main() {
      if (vAlong.x < uFrom || vAlong.x > uTo) discard;
      float twist = 0.72 + 0.28 * sin((vAlong.x * 170.0) + vAlong.y * 2.4), round = 1.0 - 0.45 * abs(vAlong.y);
      vec3 c = vec3(0.62, 0.028, 0.04) * twist * round * (vShade * 1.25 + 0.06);
      c += vec3(0.55, 0.05, 0.05) * vTug * (0.35 + 0.65 * round);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

interface Strand { mesh: Mesh<BufferGeometry, ShaderMaterial>; long: number; tip: (s: number, out: Vector3) => Vector3; from: number; to: number }
interface Hoop { group: Group; canvas: HTMLCanvasElement }

/**
 * Whoever was here before laid a thread behind them, and it is still there. It goes from the way in to one thing that
 * they sewed after another, and each is what one of the three has not got. Nobody of the three is about until
 * somebody has what it wants. It never says anything itself.
 */
export class Thread {
  readonly root = new Group();
  /** How many of what was sewn they have on them. */
  pieces = 0;
  onTake: (piece: number) => void = () => {};
  onRead: (words: StringId, index: number) => void = () => {};
  /** They have come upon it, and later upon where it ends. */
  onFound: () => void = () => {};
  onEnd: () => void = () => {};
  private readonly s: ThreadServices;
  private readonly strands: readonly Strand[];
  private readonly hoops: readonly Hoop[];
  private readonly words: { says: StringId; at: Vector3 }[] = [];
  private readonly read = new Set<number>();
  private readonly at = new Vector3();
  private now = 0;
  private slid = 0;

  constructor(s: ThreadServices, ground: Ground) {
    this.s = s;
    this.strands = ways((x, z, y) => ground.floor(x, z, y + SCHOOL_Y) - SCHOOL_Y).map((w) => { const { geometry, long, tip } = strand(w, ground.light), mesh = new Mesh(geometry, createThreadMaterial()); this.root.add(mesh); return { mesh, long, tip, from: 0, to: 0 }; });
    this.hoops = HOOPS.map((h, i) => this.hoop(i, h.at, h.yaw, ground));
    const put = (m: Mesh, [x, y, z]: Point, yaw: number, flat = false): void => { m.position.set(x, y, z); m.rotation.set(flat ? -Math.PI / 2 : 0, yaw, 0, 'YXZ'); m.renderOrder = 1; this.root.add(m); };
    WORDS.forEach((w, i) => { const mesh = new Mesh(new PlaneGeometry(w.wide, w.wide / 4), createMessageMaterial(createWriting(inWorld(w.says), 41 + i * 7), w.dark ? 'pencil' : 'chalk', false)); mesh.name = w.says; put(mesh, w.at, w.yaw, w.flat); this.words.push({ says: w.says, at: new Vector3(w.at[0], SCHOOL_Y + w.at[1], w.at[2]) }); });
    const ink = createMessageMaterial(told(), 'pencil', false);
    DRAWN.z.forEach((z, i) => { const g = new PlaneGeometry(DRAWN.tall * 2, DRAWN.tall), uv = g.attributes.uv!; for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / 2); put(new Mesh(g, ink), [DRAWN.x, DRAWN.y, z], W); });
    this.settle(0);
  }
  private hoop(i: number, [x, y, z]: Point, yaw: number, ground: Ground): Hoop {
    const group = new Group(), shade = new Color(1, 1, 1), { canvas, map } = sewn(i), face = new Mesh(new PlaneGeometry(T.hoop * 2, T.hoop * 2), new MeshBasicMaterial({ map, alphaTest: 0.5 })), rim = new Mesh(new CylinderGeometry(T.hoop * 0.93, T.hoop * 0.93, 0.018, 40, 1, true), new MeshBasicMaterial({ color: '#5b3b20', side: DoubleSide })), back = face.clone();
    rim.rotation.x = Math.PI / 2; rim.position.z = -0.009;
    back.rotation.y = Math.PI; back.position.z = -0.018;
    group.add(face, rim, back);
    group.position.set(x, y, z); group.rotation.set(-0.2, yaw, 0, 'YXZ');
    this.root.add(group);
    const at = new Vector3(x, SCHOOL_Y + y, z);
    ground.light(at, shade);
    face.material.color.copy(shade.multiplyScalar(1.1).addScalar(0.05)); rim.material.color.multiply(shade);
    this.s.interactions.add({ position: at, size: 0.3, label: () => (group.visible && this.root.parent?.parent ? 'take' : null), use: () => this.take(i) });
    return { group, canvas };
  }

  /** What it looks like close to. */
  picture(i: number): HTMLCanvasElement | null { return this.hoops[i]?.canvas ?? null; }
  private take(i: number): void {
    if (this.pieces !== i) return;
    this.pieces = i + 1;
    this.s.audio.play('cloth', { bus: 'player', volume: 0.6, rate: 1.2, echo: 0 });
    this.s.events.emit('picture:looked', { index: i });
    this.onTake(i);
  }
  /** Everything as it is by now, without anybody having seen it change. */
  private settle(stage: number): void { this.now = stage; this.strands.forEach((q, i) => { q.from = 0; q.to = i === stage ? q.long : 0; this.show(q); }); this.hoops.forEach((h, i) => { h.group.visible = i === this.pieces; }); }
  private show(q: Strand): void { const u = q.mesh.material.uniforms; u.uFrom!.value = q.from; u.uTo!.value = q.to; u.uTug!.value = comfort.calm ? 0.4 : 1; q.mesh.visible = q.to > q.from; }

  update(dt: number, player: Vector3, o: Observer, over: boolean): void {
    const stage = over ? PIECES + 1 : this.pieces;
    if (stage !== this.now) { this.now = stage; this.slid = 0; }
    this.strands.forEach((q, i) => {
      // The next one runs away over the floor, and what they have followed goes after it.
      if (i === stage) { if (q.to >= q.long && q.from === 0) { this.show(q); return; } if (q.from) q.from = q.to = 0; q.to = Math.min(q.long, q.to + T.runs * dt); this.slide(q, dt, player); } else if (q.to > q.from) { q.from += T.goes * dt; if (q.from >= q.to) q.from = q.to = 0; } else return;
      this.show(q);
    });
    this.hoops.forEach((h, i) => { h.group.visible = i === this.pieces && !over; });
    const high = player.y - SCHOOL_Y > 3.9, seen = (p: Vector3, far: number): boolean => Math.abs(p.y - player.y - 1) < 2.4 && Math.hypot(p.x - player.x, p.z - player.z) < far && o.sees(p);
    this.words.forEach((w, i) => { if (!this.read.has(i) && seen(w.at, 4.6)) { this.read.add(i); this.onRead(w.says, i); } });
    const id = areaAt(player.x, player.z, 0, high ? 5 : 0);
    if (!this.read.has(FOUND) && this.pieces === 0 && id === 'foyer' && player.x > AREAS.foyer.x0 + 1.4) { this.read.add(FOUND); this.onFound(); }
    if (!this.read.has(END) && this.pieces === PIECES && !over && id === 'hall' && o.sees(this.at.set(ALONE.x, SCHOOL_Y + STAGE.y + 0.8, ALONE.z))) { this.read.add(END); this.onEnd(); }
  }
  private slide(q: Strand, dt: number, player: Vector3): void {
    if ((this.slid -= dt) > 0) return;
    this.slid = 0.22;
    q.tip(q.to, this.at).y += SCHOOL_Y;
    if (this.at.distanceTo(player) < 14) this.s.audio.play('rub', { bus: 'indoor', group: 'effects', position: { x: this.at.x, y: this.at.y, z: this.at.z }, volume: 0.35, near: 2, rate: 1.7, echo: 0.3 });
  }

  save(into: Record<string, number>): void { into['school:pieces'] = this.pieces; into['school:thread'] = [...this.read].reduce((n, i) => n + 2 ** i, 0); }
  restore(from: Readonly<Record<string, number>>, over: boolean): void { this.reset(); this.pieces = over ? PIECES : Math.min(PIECES, from['school:pieces'] ?? 0); const n = from['school:thread'] ?? 0; for (let i = 0; i <= END; i++) if (n & (2 ** i)) this.read.add(i); this.settle(over ? PIECES + 1 : this.pieces); }
  reset(): void { this.pieces = 0; this.read.clear(); this.settle(0); }
}
const FOUND = WORDS.length, END = FOUND + 1;
