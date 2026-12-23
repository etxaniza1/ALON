import type { Collider } from '@dimforge/rapier3d-compat';
import { Color, Group, Mesh, Vector3, type BufferGeometry, type Scene } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../audio/AudioEngine.ts';
import { comfort } from '../../config/comfort.ts';
import type { StringId } from '../../config/strings.ts';
import type { Traces } from '../../contamination/Contamination.ts';
import type { EventBus } from '../../core/EventBus.ts';
import { damp } from '../../core/math.ts';
import type { InteractionSystem } from '../../interactions/InteractionSystem.ts';
import { seat, type Station } from '../../interactions/Station.ts';
import type { PhysicsWorld } from '../../physics/PhysicsWorld.ts';
import { CorridorLighting, createCorridorMaterial } from '../../rendering/corridorMaterial.ts';
import { createToolMaterial } from '../../rendering/toolMaterial.ts';
import type { HorrorSight } from '../hills/places/sight.ts';
import type { Television } from '../hills/Television.ts';
import type { Passage, Surface, Zone } from '../Zone.ts';
import { CORRIDOR_Y, END, FIRST_OUT, LAMPS, LEGS, LENGTH, TURNS, at, inSight, legAt, walked, wall } from './layout.ts';

export interface CorridorServices { scene: Scene; assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem }

/** Where what comes from the hills takes hold: small chairs along the wall, and flowers in front of the last doors. */
const CHAIRS = [[21.6, -1], [31.9, -1], [44.6, 1], [55, 1], [75.4, 1]] as const;
const FLOWERS = [[-0.9, -0.5], [0.8, -0.35], [-0.35, -0.3], [1.25, -0.9], [-1.3, -1.2], [0.25, -0.8]] as const;

/** A lamp goes out this far behind whoever has passed it, and comes back this near to whoever returns. */
const OUT = { behind: 7, back: 3.5 } as const;
/** From here on, once, something rings that nobody has rung. */
const BELL = 63;

/**
 * World 02: the hall of the house, for too long, and the school it turns into. At its end there are
 * doors to a place that does not exist yet, and they are locked.
 */
export class CorridorZone implements Zone {
  readonly id = 'corridor' as const;
  readonly passages: readonly Passage[] = [
    { id: 'blue', to: 'hills', position: new Vector3(-3.6, CORRIDOR_Y + 1, 2.6) }, { id: 'last', to: 'school', position: new Vector3(END.x, CORRIDOR_Y + 1, END.z) },
  ];
  /** Always there, because the first of it is drawn under the house with it too. */
  readonly light = new CorridorLighting();
  readonly root = new Group();
  readonly screens: readonly Television[] = [];
  /** Built, and on the graphics card. */
  ready = false;
  /** It is there: time to put it on the graphics card. */
  onBuilt: () => Promise<void> = () => Promise.resolve();
  private readonly s: CorridorServices;
  private readonly stations = new Map<string, Station>();
  private readonly voices: { voice: Voice; s: number; volume: number }[] = [];
  private readonly chairs: { mesh: Mesh; box: Collider | null; x: number; z: number; yaw: number }[] = [];
  private readonly flowers: Mesh[] = [];
  private job: Promise<boolean> | null = null;
  /** Lamps that have gone out, counted from the first that can. */
  private dark = 0;
  private rung = false;

  constructor(s: CorridorServices) { this.s = s; }

  /** Fetch and build. Asking twice is asking once; false means it could not be done, for now. */
  prepare(): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    return (this.job ??= this.come().finally(() => { this.job = null; }));
  }

  private async come(): Promise<boolean> {
    try { await this.s.assets.fetch('corridor'); } catch (e) {
      // Without a connection the blue door simply does not open.
      console.info('What is behind the blue door could not be loaded:', e);
      return false;
    }
    if (!this.root.children.length) this.build();
    await this.onBuilt();
    return (this.ready = true);
  }

  private build(): void {
    const { assets, physics, audio, events, interactions } = this.s, material = createCorridorMaterial(this.light);
    this.root.position.y = CORRIDOR_Y;
    for (const model of ['gate', 'corridor'] as const) for (const name of assets.names(model)) {
      const source = assets.mesh(model, name);
      if (name.startsWith('collider_')) {
        const g = source.geometry as BufferGeometry;
        physics.addMesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array), { x: 0, y: CORRIDOR_Y, z: 0 });
        continue;
      }
      const m = source.clone();
      m.material = material;
      this.root.add(m);
    }
    // The blue door is only drawn from this side: whoever goes back meets it in the other copy.
    physics.addBox(0, CORRIDOR_Y + 1, 0, 0.05, 1.1, 0.5);

    interactions.add({
      position: new Vector3(END.x, CORRIDOR_Y + 1.1, END.z - 0.2), size: 0.55, label: (): StringId => 'attempt',
      use: () => { audio.play('locked', { bus: 'indoor', position: { x: END.x, y: CORRIDOR_Y + 1.1, z: END.z - 0.1 }, volume: 0.9, near: 2, echo: 0.6, rate: 0.8 }); events.emit('door:tried', { id: 'last' }); },
    });
    const sit = (id: string, x: number, y: number, z: number, yaw: number, size: number): void => {
      const st = seat(events, id, new Vector3(x, CORRIDOR_Y + y, z), yaw, CORRIDOR_Y, size);
      this.stations.set(id, st);
      interactions.add(st);
    };
    for (const s of [40.4, 59, 65]) { const w = wall(s, -1, 0.24); sit(`bench_${s}`, w.x, 0.44, w.z, w.yaw + Math.PI, 0.55); }
    sit('window_chair', -45.25, 0.47, 22.3, Math.PI / 2 - 0.12, 0.35);

    CHAIRS.forEach(([s, side], i) => {
      const w = wall(s, side, 0.26), mesh = assets.mesh('house', 'chair').clone(), light = this.lightAt(new Vector3(w.x, CORRIDOR_Y + 0.4, w.z), new Color());
      mesh.material = createToolMaterial(light);
      mesh.position.set(w.x, 0, w.z);
      mesh.rotation.y = w.yaw + 0.4 * Math.sin(i * 2.3);
      mesh.visible = false;
      this.root.add(mesh);
      this.chairs.push({ mesh, box: null, x: w.x, z: w.z, yaw: mesh.rotation.y });
    });
    const petals = createToolMaterial(new Color(0.95, 0.88, 0.74));
    for (const [x, z] of FLOWERS) for (let k = 0; k < 4; k++) {
      const mesh = assets.mesh('house', 'bloom').clone();
      mesh.material = petals;
      mesh.position.set(END.x + x + Math.cos(k * 2.4) * 0.12 * k ** 0.6, -0.16, END.z + z + Math.sin(k * 2.4) * 0.12 * k ** 0.6);
      mesh.rotation.y = k * 1.7;
      mesh.scale.setScalar(0.7);
      mesh.visible = false;
      this.root.add(mesh);
      this.flowers.push(mesh);
    }
  }

  reset(): void {
    this.dark = 0;
    this.rung = false;
    this.light.out.value.x = -10;
    this.light.passing.value.set(0, 0);
    this.spread({ melody: 0, chairs: 0, flowers: 0, door: 0 }, null);
  }

  enter(): void {
    this.s.scene.add(this.root);
    for (const [s, volume, rate] of [[20, 0.05, 1], [42.4, 0.16, 1.7], [60, 0.17, 1.62], [74, 0.16, 1.75]] as const) {
      const p = at(s), voice = this.s.audio.play('hum', { bus: 'indoor', group: 'ambience', loop: true, position: { x: p.x, y: CORRIDOR_Y + p.leg.h, z: p.z }, volume, near: 1.6, rate });
      this.voices.push({ voice, s, volume });
    }
  }

  exit(): void {
    this.root.removeFromParent();
    for (const { voice } of this.voices) voice.stop(0.3);
    this.voices.length = 0;
  }

  // -------------------------------------------------------------- things that change

  /** How many of the lamps have gone out behind the player. */
  get darkened(): number { return this.dark; }

  /** The lamps that go out do so behind whoever walks on, one at a time, and wait for them to come back. */
  private lamps(dt: number, s: number): void {
    const those = LAMPS.filter((l) => l.s >= FIRST_OUT), last = those[this.dark - 1], next = those[this.dark];
    const click = (l: { s: number }, on: boolean): void => {
      const p = at(l.s);
      this.s.audio.play('switch', { bus: 'indoor', group: 'effects', position: { x: p.x, y: CORRIDOR_Y + p.leg.h, z: p.z }, volume: on ? 0.5 : 0.8, near: 2.4, rate: on ? 1.2 : 0.7, echo: 0.6 });
    };
    if (next && this.dark < those.length - 1 && s > next.s + OUT.behind) { this.dark++; click(next, false); }
    else if (last && s < last.s + OUT.back) { this.dark--; click(last, true); }
    const edge = this.dark ? those[this.dark - 1]!.s + 2.3 : -10, out = this.light.out.value;
    out.x = edge < 0 && out.x < FIRST_OUT - 6 ? edge : damp(out.x < 0 ? FIRST_OUT - 5 : out.x, edge < 0 ? FIRST_OUT - 6.5 : edge, comfort.noFlashes ? 1.6 : 26, dt);
  }

  /** What has come in from the hills, never while it is being looked at. */
  spread(t: Readonly<Traces>, sight: HorrorSight | null): void {
    const p = new Vector3(), unseen = (x: number, z: number): boolean => !sight || (Math.hypot(sight.eye.x - x, sight.eye.z - z) > 3 && !(sight.facing(p.set(x, CORRIDOR_Y + 0.4, z)) && inSight(sight.eye.x, sight.eye.z, x, z)));
    this.chairs.forEach((c, i) => {
      const want = i < t.chairs;
      if (want === c.mesh.visible || !unseen(c.x, c.z)) return;
      c.mesh.visible = want;
      if (want) c.box = this.s.physics.addBox(c.x, CORRIDOR_Y + 0.18, c.z, 0.15, 0.17, 0.15, c.yaw);
      else if (c.box) { this.s.physics.remove(c.box); c.box = null; }
    });
    if (unseen(END.x, END.z - 0.5)) this.flowers.forEach((m, i) => { m.visible = i < t.flowers * 4; });
  }

  // -------------------------------------------------------------- every frame

  update(dt: number, player: Vector3): void {
    const s = walked(player.x, player.z);
    this.lamps(dt, s);
    for (const v of this.voices) v.voice.setVolume(v.s < this.light.out.value.x ? 0 : v.volume, 0.1);
    if (!this.rung && s > BELL) {
      this.rung = true;
      this.s.audio.play('chime', { bus: 'indoor', group: 'effects', position: { x: END.x, y: CORRIDOR_Y + 3, z: END.z + 26 }, volume: 0.9, near: 16, lowpass: 1100, echo: 0.9 });
    }
  }

  lightAt(p: Vector3, out: Color): Color {
    const s = walked(p.x, p.z), school = legAt(p.x, p.z, 0.3) === 'school', on = s > this.light.out.value.x ? 1 : 0.04;
    out.copy(s < LEGS.between.s ? this.light.lamps : this.light.tubes).multiplyScalar(0.42 * on);
    if (school) { const k = Math.max(0, 1 - Math.abs(p.z - 19.5) / 13) * 0.4; out.r += k; out.g += k * 1.04; out.b += k * 1.08; }
    const near = Math.max(0, 1 - (LENGTH - s) / 7) * 0.5;
    out.r += near + 0.012; out.g += near * 0.9 + 0.013; out.b += near * 0.7 + 0.018;
    return out;
  }

  updateView(): void { /* Nothing here depends on the camera. */ }
  surfaceAt(p: Vector3): Surface { return walked(p.x, p.z) < (TURNS.from + TURNS.to) / 2 ? 'wood' : 'tile'; }
  enclosure(): number { return 1; }
  opening(): number { return 0; }
  size(p: Vector3): number { const at_ = legAt(p.x, p.z, 0.3); return at_ === 'school' ? 0.55 : at_ === 'between' ? 0.35 : 0.1; }
  placeAt(p: Vector3): string | null { const at_ = legAt(p.x, p.z, 0.3); return at_ && `corridor:${at_}`; }
  floorAt(): number { return CORRIDOR_Y; }
  clear(e: Vector3, p: Vector3): boolean { return inSight(e.x, e.z, p.x, p.z); }
  station(id: string): Station | null { return this.stations.get(id) ?? null; }
  picture(): HTMLCanvasElement | null { return null; }
  wrap(): null { return null; }
}
