import { BufferAttribute, Group, Mesh, PlaneGeometry, Vector3, type BufferGeometry, type Color } from 'three';
import type { AssetLoader } from '../assets/AssetLoader.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import type { StringId } from '../config/strings.ts';
import type { EventBus } from '../core/EventBus.ts';
import type { Rng } from '../core/rng.ts';
import type { Interactable, InteractionSystem } from '../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { createCorridorMaterial, type CorridorLighting } from '../rendering/corridorMaterial.ts';
import { pip } from '../rendering/pip.ts';
import { createToolMaterial } from '../rendering/toolMaterial.ts';
import { CORRIDOR_Y, GATE, LEGS } from './corridor/layout.ts';
import { Door } from './hills/Door.ts';
import { HOUSE, WAY_ON } from './hills/houseSite.ts';
import { SITE } from './hills/site.ts';
import type { ZoneId } from './Zone.ts';

/** What to add to a point here to find the same point there. */
export interface Shift { to: ZoneId; dx: number; dy: number; dz: number }

/**
 * Where the key lies, in house space, always on the floor and always under something. The first is
 * where it is in the first run; later on it may be in any of them.
 */
export const KEY_SPOTS = [
  { x: -4.22, z: -3.35, floor: HOUSE.upper, yaw: 0.7, place: 'bedroom' },
  { x: 3.13, z: -3.52, floor: HOUSE.upper, yaw: 2.2, place: 'bathroom' },
  { x: 3.35, z: 0.84, floor: HOUSE.cellar, yaw: -0.9, place: 'cellar' },
] as const;

/** Where the passage stops for now, seen from the blue door: just short of where it is cut off. */
const STOP = { x: LEGS.lead.to[0] + 0.05, lamp: { x: LEGS.lead.from[0] - 2.4, y: LEGS.lead.h - 0.22 } } as const;

/** A wall across the passage, papered like the rest, with the light the last lamp throws on it. */
const wallAcross = (): PlaneGeometry => {
  const { h, w, from: [, z] } = LEGS.lead, g = new PlaneGeometry(w * 2 + 0.02, h, 10, 18).rotateY(Math.PI / 2).translate(STOP.x, h / 2, z);
  const p = g.attributes.position as BufferAttribute, light = new Float32Array(p.count * 4), look = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    // As it was baked into the walls beside it: what comes straight from the lamp, and what the rest gives back.
    const dx = STOP.lamp.x - p.getX(i), d2 = dx * dx + (STOP.lamp.y - p.getY(i)) ** 2 + (z - p.getZ(i)) ** 2;
    light[i * 4] = Math.sqrt((0.16 + (0.4 * dx) / d2 ** 1.5) / 4);
    look[i * 4 + 2] = 1 / 255;
  }
  g.setAttribute('_tint', new BufferAttribute(new Float32Array(p.count * 4).fill(1), 4));
  g.setAttribute('_misc', new BufferAttribute(look, 4));
  g.setAttribute('_light', new BufferAttribute(light, 4));
  return g;
};

/** 0 it is still where it was, 1 in the player's pocket, 2 it has opened the door. */
export type KeyState = 0 | 1 | 2;

/**
 * The blue door in the cellar, its key, and the bent passage behind it. The passage exists in both
 * worlds, the same to the last shadow. In its middle neither end can be seen, and that is where one
 * world is exchanged for the other: nothing fades, nothing loads, nobody is told. While there is no
 * other world built, one simply walks on, and round the last corner there is a wall.
 */
export class WayOn {
  readonly group = new Group();
  readonly gate: Door;
  /** The door only opens if there is somewhere for it to lead. For now that is a wall, and it is always there. */
  ready: () => boolean = () => true;
  /** The key has changed hands. */
  onKey: () => void = () => {};
  /** Somebody turned the key and there is nothing behind the door yet. */
  onWaiting: () => void = () => {};
  /** Is there still something they have to do before a key is any good to them? */
  missing: () => boolean = () => false;
  key: KeyState = 0;
  spot = 0;
  readonly thing: Interactable & { mesh: Mesh };
  private readonly origin = new Vector3(WAY_ON.x - WAY_ON.deep, SITE.base + HOUSE.cellar, WAY_ON.z);

  constructor(s: { assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem }, light: CorridorLighting) {
    const { assets, physics, audio } = s, { origin, group } = this, material = createCorridorMaterial(light, origin);
    group.position.copy(origin);
    for (const n of assets.names('gate')) {
      const source = assets.mesh('gate', n);
      if (n.startsWith('collider_')) {
        const g = source.geometry as BufferGeometry;
        physics.addMesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array), origin);
        continue;
      }
      const m = source.clone();
      m.material = material;
      group.add(m);
    }
    group.add(new Mesh(wallAcross(), material));
    physics.addBox(origin.x + STOP.x - 0.1, origin.y + LEGS.lead.h / 2, origin.z + LEGS.lead.from[1], 0.1, LEGS.lead.h / 2, LEGS.lead.w + 0.1);
    group.updateMatrixWorld(true);
    this.gate = new Door(group.getObjectByName('gate') as Mesh, physics, audio, s.events, { id: 'gate', along: { x: 0, z: 1 }, swing: -1.52, width: GATE.half * 2, height: GATE.h, bus: 'indoor', leaf: 0.03 });
    // On the leaf, on the side of the cellar, no higher than a child would reach.
    const mark = pip(0.11, '#05070f', 0.85), leaf = group.getObjectByName('gate') as Mesh;
    leaf.geometry.computeBoundingBox();
    mark.position.set(leaf.geometry.boundingBox!.max.x + 0.002, 1.32, GATE.half * 1.02);
    mark.rotation.y = Math.PI / 2;
    leaf.add(mark);
    s.interactions.add(this.gate);

    const mesh = assets.mesh('bag', 'key').clone();
    mesh.material = createToolMaterial();
    mesh.scale.setScalar(1.35);
    this.thing = {
      mesh, position: mesh.position, size: 0.14, label: (): StringId | null => (this.key === 0 ? 'take' : null),
      use: () => { audio.play('key', { bus: 'player', group: 'effects', volume: 0.6 }); this.set(1); },
    };
    s.interactions.add(this.thing);
    this.lock(audio);
    this.reset(null);
  }

  /** Without the key it can only be tried. */
  private lock(audio: AudioEngine): void {
    const sound = (id: 'locked' | 'unlock'): void => { audio.play(id, { bus: 'indoor', position: this.gate.position, volume: 0.9, near: 2, echo: 0.4 }); };
    const lock = {
      label: (): StringId => (this.key === 1 && !this.missing() ? 'useKey' : 'attempt'),
      use: (): boolean => {
        if (this.key === 0 || this.missing()) { sound('locked'); return false; }
        if (!this.ready()) { sound('locked'); this.onWaiting(); return false; }
        sound('unlock');
        this.set(2);
        return true;
      },
    };
    this.locks = lock;
  }
  private locks: Door['lock'] = null;

  /** Change what has happened to the key, and all that follows from it. */
  set(key: KeyState): void {
    this.key = key;
    this.gate.lock = key === 2 ? null : this.locks;
    this.thing.mesh.visible = key === 0;
    this.onKey();
  }

  /** `rng` once the player has been here before. */
  reset(rng: Rng | null): void {
    this.hide(rng ? Math.floor(rng() * KEY_SPOTS.length) : 0);
    this.gate.set(0);
    this.set(0);
  }

  hide(spot: number): void {
    this.spot = KEY_SPOTS[spot] ? spot : 0;
    const { x, z, floor, yaw } = KEY_SPOTS[this.spot]!;
    this.thing.mesh.position.set(x, SITE.base + floor + 0.008, z);
    this.thing.mesh.rotation.y = yaw;
  }

  update(dt: number, player: Vector3, lightAt: (p: Vector3, out: Color) => void): void {
    this.gate.update(dt, player);
    this.group.visible = Math.hypot(player.x, player.z) < 60;
    const { mesh } = this.thing;
    mesh.visible = this.key === 0 && this.group.visible;
    if (mesh.visible) lightAt(mesh.position, (mesh as Mesh & { material: ReturnType<typeof createToolMaterial> }).material.uniforms.uAround!.value as Color);
  }

  /** Past the middle of the bend, on the way out of the zone the player is in? */
  crossing(from: ZoneId, p: Vector3): Shift | null {
    if (from !== 'hills' && from !== 'corridor') return null;
    const { origin } = this, out = from === 'hills', { from: [bx, az], to: [, bz], w } = LEGS.bend, middle = (az + bz) / 2;
    const x = p.x - (out ? origin.x : 0), y = p.y - (out ? origin.y : CORRIDOR_Y), z = p.z - (out ? origin.z : 0);
    if (Math.abs(x - bx) > w + 0.2 || Math.abs(y) > 1 || Math.abs(z - middle) > 1.4 || (out ? z < middle + 0.2 : z > middle - 0.2)) return null;
    const k = out ? -1 : 1;
    return { to: out ? 'corridor' : 'hills', dx: k * origin.x, dy: k * (origin.y - CORRIDOR_Y), dz: k * origin.z };
  }

  /** Is a point of the hills behind the door, in the first of the passage? */
  behind(p: Vector3): boolean { return p.y < SITE.base - 0.3 && p.x < this.origin.x; }
}
