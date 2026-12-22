import { Color, Group, Vector3, type Mesh, type Scene } from 'three';
import type { AssetLoader } from '../assets/AssetLoader.ts';
import type { StringId } from '../config/strings.ts';
import { damp } from '../core/math.ts';
import type { InputState } from '../input/InputState.ts';
import type { Interactable, InteractionSystem } from '../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { createToolMaterial } from '../rendering/toolMaterial.ts';
import { DENS_Y } from '../world/burrows/layout.ts';
import { HOLDS, LOST, LYING, TOOL_IDS, type Lying, type ToolId } from './catalogue.ts';
import type { Kit, Tool } from './Tool.ts';
import { Camera } from './uses/camera.ts';
import { Eraser, Torch } from './uses/handy.ts';
import { Binoculars, Mirror } from './uses/lenses.ts';
import { MusicBox, Radio } from './uses/sounding.ts';

interface Item extends Interactable { id: ToolId; mesh: Group; light: Color; where: Lying; owned: boolean; lost: boolean; placed: boolean }

export interface ToolboxServices { scene: Scene; assets: AssetLoader; physics: PhysicsWorld; interactions: InteractionSystem; ground(x: number, z: number): number }

/**
 * The seven things: where they lie, which ones the player carries, and the one in the hand.
 * Each is one of a kind. Lost ones are not gone, they are somewhere else.
 */
export class Toolbox {
  held: ToolId | null = null;
  /** Something changed hands. */
  onChange: () => void = () => {};
  readonly tools: Record<ToolId, Tool>;
  private readonly items: Record<ToolId, Item>;
  private readonly hand = new Group();
  private readonly light = new Color(1, 1, 1);
  private readonly target = new Color();
  private readonly kit: Kit;
  private readonly s: ToolboxServices;
  private raise = 0;
  /** 1 with something in it, on its way down to 0 while things are swapped. */
  private out = 0;
  private next: ToolId | null = null;
  private time = 0;
  private swayX = 0;
  private swayY = 0;
  private lastYaw = 0;
  private lastPitch = 0;
  private readonly probe = new Vector3();

  constructor(s: ToolboxServices, kit: Omit<Kit, 'light' | 'hand' | 'model'>) {
    this.s = s;
    const from = new Vector3(-0.45, 0.8, 0.5).normalize();
    const model = (name: string): Mesh => {
      const m = s.assets.mesh('bag', name).clone();
      m.material = createToolMaterial(this.light, from);
      return m;
    };
    this.kit = Object.create(kit, { light: { value: this.light }, hand: { value: this.hand }, model: { value: model } }) as Kit;
    const k = this.kit;
    this.tools = { torch: new Torch(k), binoculars: new Binoculars(k), camera: new Camera(k), radio: new Radio(k), music: new MusicBox(k), mirror: new Mirror(k), eraser: new Eraser(k) };
    kit.renderer.near.add(this.hand);
    this.items = Object.fromEntries(TOOL_IDS.map((id) => [id, this.item(id)])) as Record<ToolId, Item>;
  }

  private item(id: ToolId): Item {
    const mesh = new Group(), light = new Color(1, 1, 1), material = createToolMaterial(light);
    for (const part of this.tools[id].parts) {
      const m = part.clone();
      if (m.name !== 'mirror_glass') m.material = material;
      m.castShadow = true;
      mesh.add(m);
    }
    this.s.scene.add(mesh);
    const item: Item = { id, mesh, light, where: LYING[id][0], owned: false, lost: false, placed: false, position: mesh.position, size: 0.2, label: (): StringId | null => (item.owned || !item.placed ? null : 'take'), use: () => this.take(id) };
    this.s.interactions.add(item);
    return item;
  }

  get owned(): ToolId[] { return TOOL_IDS.filter((id) => this.items[id].owned); }
  where(id: ToolId): Lying { return this.items[id].where; }

  /** Everything back where it lies. `again` when the player has been here before. */
  reset(again: boolean): void {
    this.empty();
    for (const id of TOOL_IDS) {
      const i = this.items[id];
      i.owned = i.lost = false;
      this.lay(i, LYING[id][again && this.kit.rng() < 0.5 ? 1 : 0]);
    }
    this.tools.eraser.charge = 3;
  }

  private lay(i: Item, where: Lying): void { i.where = where; i.placed = false; i.mesh.visible = false; }

  /** Into the pocket and into the hand. */
  take(id: ToolId): void {
    const i = this.items[id];
    i.owned = true;
    i.lost = false;
    i.mesh.visible = false;
    this.kit.audio.play('cloth', { bus: 'player', group: 'effects', volume: 0.5, rate: 1.2 });
    this.hold(id);
  }

  /** Something the player had is no longer on them. */
  lose(): ToolId | null {
    const mine = this.owned;
    if (!mine.length) return null;
    const id = this.held && this.kit.rng() < 0.6 ? this.held : mine[Math.floor(this.kit.rng() * mine.length)]!, i = this.items[id];
    if (this.held === id) this.empty();
    i.owned = false;
    i.lost = true;
    this.lay(i, LOST(TOOL_IDS.filter((t) => this.items[t].lost).length - 1));
    return id;
  }

  hold(id: ToolId | null): void {
    if (id !== null && !this.items[id].owned) return;
    if (this.held) this.tools[this.held].stow();
    this.held = id;
    this.next = id;
    this.onChange();
  }

  private empty(): void {
    if (this.held) this.tools[this.held].stow();
    this.held = this.next = null;
    this.hand.clear();
    this.out = 0;
  }

  /** Put everything down for now: a pause, a seat, the end. */
  rest(): void { if (this.held) this.tools[this.held].stow(); }
  use(): boolean { if (!this.held || this.out < 0.5) return false; this.tools[this.held].use(); return true; }

  control(input: InputState): void {
    const mine = this.owned, slot = input.takeSlot(), turn = input.takeCycle();
    // By number: the same thing always has the same place, and its number again puts it away.
    if (slot !== null && mine[slot]) this.hold(this.held === mine[slot] ? null : mine[slot]!);
    else if (turn !== 0 && mine.length) {
      const ring: (ToolId | null)[] = [null, ...mine], at = ring.indexOf(this.held);
      this.hold(ring[(at + turn + ring.length) % ring.length]!);
    }
  }

  update(dt: number, active: boolean): void {
    this.time += dt;
    const { rig, world, renderer } = this.kit, eye = rig.camera.position;
    this.lying();
    world.current.lightAt(eye, this.target);
    this.light.lerp(this.target, 1 - Math.exp(-5 * dt));

    // The old thing goes down before the new one comes up.
    const inHand = this.hand.userData.id as ToolId | null | undefined ?? null;
    if (this.next !== inHand) {
      this.out = inHand === null ? 0 : damp(this.out, 0, 16, dt);
      if (this.out < 0.08) {
        this.hand.clear();
        this.hand.userData.id = this.next;
        if (this.next) this.hand.add(...this.tools[this.next].parts);
        this.raise = this.out = 0;
      }
    } else this.out = damp(this.out, this.next && active ? 1 : 0, 9, dt);
    renderer.near.visible = active && inHand !== null && rig.zoom === null;
    if (!inHand) return;
    const tool = this.tools[inHand];
    if (this.held && active) tool.update(dt);
    this.raise = damp(this.raise, tool.busy ? 1 : 0, 11, dt);

    const { rest, use } = HOLDS[inHand], k = this.raise, h = this.hand, narrow = Math.min(1, renderer.camera.aspect * 0.95);
    this.swayX = damp(this.swayX, Math.max(-0.05, Math.min(0.05, (rig.yaw - this.lastYaw) * 0.6)), 9, dt);
    this.swayY = damp(this.swayY, Math.max(-0.04, Math.min(0.04, (rig.pitch - this.lastPitch) * -0.5)), 9, dt);
    this.lastYaw = rig.yaw;
    this.lastPitch = rig.pitch;
    const mixed = (i: 0 | 1 | 2, of: 'at' | 'turn'): number => rest[of][i] + (use[of][i] - rest[of][i]) * k;
    const breathe = Math.sin(this.time * 1.3) * 0.0022, step = rig.sway * (1 - k * 0.6);
    h.position.set(mixed(0, 'at') * narrow + this.swayX + step * 0.35, mixed(1, 'at') + breathe + this.swayY - Math.abs(step) * 0.3 - (1 - this.out) * 0.3, mixed(2, 'at'));
    h.rotation.set(mixed(0, 'turn') + (1 - this.out) * 0.5, mixed(1, 'turn') - this.swayX * 1.5, mixed(2, 'turn') + step * 0.5);
  }

  /** Drop each thing onto whatever is under it, the first time its world is there. */
  private lying(): void {
    const zone = this.kit.world.current.id;
    for (const id of TOOL_IDS) {
      const i = this.items[id], here = i.where.zone === zone && !i.owned;
      if (!here) { i.mesh.visible = false; if (i.where.zone !== zone) i.placed = false; continue; }
      if (!i.placed) {
        const { x, z, from, yaw } = i.where, floor = zone === 'hills' ? this.s.ground(x, z) : DENS_Y;
        const y = this.s.physics.below(x, floor + from, z, from + 0.5) ?? floor;
        i.mesh.position.set(x, Math.max(y, floor) + REST[id][0], z);
        i.mesh.rotation.set(REST[id][1], yaw, 0, 'YXZ');
        i.mesh.scale.setScalar(1.15);
        this.kit.world.current.lightAt(this.probe.set(x, i.mesh.position.y + 0.2, z), i.light);
        i.placed = true;
      }
      i.mesh.visible = i.mesh.position.distanceTo(this.kit.rig.camera.position) < 45;
    }
  }

  // -------------------------------------------------------------- keeping it

  save(into: Record<string, number>): void {
    for (const id of TOOL_IDS) {
      const i = this.items[id];
      into[`tool:${id}`] = i.owned ? 1 : i.lost ? 2 : i.where === LYING[id][1] ? 3 : 0;
    }
    into.held = this.held ? TOOL_IDS.indexOf(this.held) : -1;
    into.eraser = this.tools.eraser.charge!;
  }

  restore(from: Readonly<Record<string, number>>): void {
    let lost = 0;
    for (const id of TOOL_IDS) {
      const i = this.items[id], state = from[`tool:${id}`] ?? 0;
      i.owned = state === 1;
      i.lost = state === 2;
      this.lay(i, state === 2 ? LOST(lost++) : LYING[id][state === 3 ? 1 : 0]);
    }
    this.tools.eraser.charge = from.eraser ?? 3;
    this.hold(TOOL_IDS[from.held ?? -1] ?? null);
  }
}

/** How high its middle is when it lies down, and how it is tipped. */
const REST: Record<ToolId, readonly [number, number]> = {
  torch: [0.04, 0], binoculars: [0.045, 0], camera: [0.06, 0], radio: [0.06, 0], music: [0.046, 0], mirror: [0.014, -Math.PI / 2], eraser: [0.018, 0],
};
