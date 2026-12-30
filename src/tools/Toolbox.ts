import { Color, Euler, Group, Object3D, Quaternion, Vector3, type Mesh, type Scene, type ShaderMaterial, type Texture } from 'three';
import type { AssetLoader } from '../assets/AssetLoader.ts';
import { POINT } from '../config/power.ts';
import type { Clothes } from '../config/settings.ts';
import type { StringId } from '../config/strings.ts';
import { damp, lerp } from '../core/math.ts';
import type { InputState } from '../input/InputState.ts';
import type { Interactable, InteractionSystem } from '../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { HEAD_LAYER } from '../rendering/layers.ts';
import { createHandMaterial, createToolMaterial } from '../rendering/toolMaterial.ts';
import type { Body, Holding, LooseArm } from '../player/Body.ts';
import { BARE, BURDEN, GRIPS, HOLDS, IN_PLAY, LYING, SHOULDER, TOOL_IDS, type Lying, type ToolId } from './catalogue.ts';
import type { Kit, Tool } from './Tool.ts';
import { Camera } from './uses/camera.ts';
import { Eraser, Torch } from './uses/handy.ts';
import { Binoculars, Mirror } from './uses/lenses.ts';
import { MusicBox, Radio } from './uses/sounding.ts';

interface Item extends Interactable { id: ToolId; mesh: Group; light: Color; where: Lying; owned: boolean; placed: boolean }

export interface ToolboxServices { scene: Scene; assets: AssetLoader; physics: PhysicsWorld; interactions: InteractionSystem; ground(x: number, z: number): number }

/**
 * The seven things: where they lie, which ones the player carries, and the one in the hand.
 * Each is one of a kind. Only those of `IN_PLAY` can be found.
 */
export class Toolbox {
  held: ToolId | null = null;
  /** Something changed hands. */
  onChange: () => void = () => {};
  readonly tools: Record<ToolId, Tool>;
  readonly mirror: Mirror;
  private readonly items: Record<ToolId, Item>;
  private readonly hand = new Group();
  private readonly light = new Color(1, 1, 1);
  /** Which way that light comes from, seen from the eye. */
  private readonly from = new Vector3(-0.45, 0.8, 0.5).normalize();
  /** Those of each way of dressing they have had on. */
  private readonly sleeves = new Map<Clothes, { right: LooseArm; left: LooseArm }>();
  private arms: { right: LooseArm; left: LooseArm } | null = null;
  /** The same things again, for the hand that mirrors show. */
  private readonly doubles = new Map<ToolId, Group>();
  private readonly holding = { at: new Vector3(), turn: new Quaternion() };
  private readonly target = new Color();
  private readonly kit: Kit;
  private readonly s: ToolboxServices;
  /** Something too big for a pocket, in both hands. */
  private burden: Mesh | null = null;
  /** Where a scene wants the thing in the hand instead, how much, */
  readonly pose = { at: new Vector3(), turn: new Euler(), k: 0, /** How much nearer than it would be, where it is, and turned how much more. */ near: 0, round: 0 };
  /** The right hand with nothing in it, held up to be looked at: how far up it is, 0 .. 1. */
  bare = 0;
  /** The same hand with its first finger up, 0 .. 1. */
  point = 0;
  /** Where that hand is in the middle of a cut, how it is turned, and how much of it is there and not where it was. */
  readonly cut = { at: new Vector3(), turn: new Quaternion(), k: 0 };
  private readonly nothing = new Object3D();
  private readonly palm = new Quaternion();
  private readonly posed = new Quaternion();
  private readonly posedAt = new Vector3();
  /** They want their hands for something else. */
  onDrop: () => void = () => {};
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
    const { from } = this;
    const model = (name: string): Mesh => {
      const m = s.assets.mesh('bag', name).clone();
      m.material = createToolMaterial(this.light, from);
      return m;
    };
    this.kit = Object.create(kit, { light: { value: this.light }, hand: { value: this.hand }, model: { value: model } }) as Kit;
    const k = this.kit;
    this.mirror = new Mirror(k);
    this.tools = { torch: new Torch(k), binoculars: new Binoculars(k), camera: new Camera(k), radio: new Radio(k), music: new MusicBox(k), mirror: this.mirror, eraser: new Eraser(k) };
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
    const item: Item = { id, mesh, light, where: LYING[id][0], owned: false, placed: false, position: mesh.position, size: 0.2, label: (): StringId | null => (item.owned || !item.placed ? null : 'take'), use: () => this.take(id) };
    this.s.interactions.add(item);
    return item;
  }

  /** From now on there are hands to hold them. */
  handOver(body: Body): void {
    if (this.arms) this.arms.right.root.visible = this.arms.left.root.visible = false;
    const had = this.sleeves.get(body.worn);
    if (had) { this.arms = had; return; }
    const made = new Map<Texture | null, ShaderMaterial>();
    const material = (map: Texture | null): ShaderMaterial => { const m = made.get(map) ?? createHandMaterial(map, this.light, this.from, body.ink); made.set(map, m); return m; };
    this.arms = { right: body.loose('R', material), left: body.loose('L', material) };
    this.sleeves.set(body.worn, this.arms);
    const { renderer } = this.kit, roots = [this.arms.right.root, this.arms.left.root];
    renderer.near.add(...roots);
    renderer.warmNear();
    for (const root of roots) root.visible = false;
    // Only mirrors show these, so nothing else would make them ready.
    for (const id of IN_PLAY) this.double(id).visible = false;
  }

  /** The light on the hands. */
  get around(): Color { return this.light; }
  /** There is nothing in their hands any more; and nor do they want both of them for something. */
  get free(): boolean { return !this.burden && !this.hand.userData.id; }
  get idle(): boolean { return !this.burden; }

  /** What the player's body has in its hand at this moment, where they see it. */
  inHand(): Holding | null {
    const id = this.hand.userData.id as ToolId | null | undefined ?? null, shown = this.kit.renderer.near.visible;
    for (const [k, d] of this.doubles) d.visible = shown && k === id;
    if (!shown || !this.arms) return null;
    const { at, turn } = this.holding, eye = this.kit.rig.camera;
    if (this.point > 0.05) {
      at.copy(this.probe).setY(this.probe.y - 0.12).applyQuaternion(eye.quaternion).add(eye.position);
      turn.copy(eye.quaternion).multiply(this.palm);
      return { grip: POINT.grip, at, turn, thing: this.nothing };
    }
    if (!id) return null;
    // A little lower than it looks, or in a mirror it would be held up to the chin. Lower still the mirror, not to hide the face it shows.
    at.copy(this.hand.position).setY(this.hand.position.y - (id === 'mirror' ? 0.42 : 0.1)).applyQuaternion(eye.quaternion).add(eye.position);
    turn.copy(eye.quaternion).multiply(this.hand.quaternion);
    return { grip: GRIPS[id], at, turn, thing: this.double(id) };
  }

  private double(id: ToolId): Group {
    let d = this.doubles.get(id);
    if (d) return d;
    d = new Group();
    const material = createToolMaterial(this.light);
    for (const part of this.tools[id].parts) {
      const m = part.clone();
      // Its own glass cannot be in the picture it shows.
      m.material = material;
      m.layers.set(HEAD_LAYER);
      d.add(m);
    }
    this.s.scene.add(d);
    this.doubles.set(id, d);
    return d;
  }

  /** The hands go where the things are. */
  private grasp(id: ToolId, narrow: number): void {
    if (!this.arms) return;
    const { right, left } = this.arms, { at, elbow } = SHOULDER, other = this.tools[id].other;
    right.root.visible = true;
    right.arm.hold(GRIPS[id], this.hand.position, this.hand.quaternion, this.probe.set(at[0] * narrow, at[1], at[2]), new Vector3(...elbow));
    right.root.children[0]!.position.copy(right.arm.origin);
    left.root.visible = other?.visible ?? false;
    if (!other || !left.root.visible) return;
    left.arm.hold(GRIPS.print, other.position, other.quaternion, this.probe.set(-at[0] * narrow, at[1], at[2]), new Vector3(-elbow[0], elbow[1], elbow[2]));
    left.root.children[0]!.position.copy(left.arm.origin);
  }

  /** Take hold of something with both hands, or let go of it with null. Whatever was in them is put away. */
  carry(thing: Mesh | null): void {
    this.burden?.removeFromParent();
    if (thing) {
      this.empty();
      this.hand.userData.id = null;
      this.onChange();
      (thing.material as ShaderMaterial | undefined)?.dispose();
      thing.material = createToolMaterial(this.light, this.from);
      this.kit.renderer.near.add(thing);
    } else if (this.arms) this.arms.left.root.visible = false;
    this.burden = thing;
    this.out = 0;
  }

  private bear(dt: number, active: boolean, thing: Mesh): void {
    const { rig, renderer } = this.kit, { at, turn } = BURDEN.hold, { at: from, elbow } = SHOULDER, step = rig.sway;
    this.out = damp(this.out, active ? 1 : 0, 7, dt);
    renderer.near.visible = active && (rig.zoom === null || this.pose.k > 0 || this.point > 0);
    thing.position.set(at[0] + step * 0.3, at[1] + Math.sin(this.time * 1.3) * 0.003 - Math.abs(step) * 0.4 - (1 - this.out) * 0.4, at[2]);
    thing.rotation.set(turn[0], turn[1], turn[2] + step * 0.3);
    if (!this.arms) return;
    for (const [arm, grip, k] of [[this.arms.right, BURDEN.right, 1], [this.arms.left, BURDEN.left, -1]] as const) {
      arm.root.visible = true;
      arm.arm.hold(grip, thing.position, thing.quaternion, this.probe.set(from[0] * k, from[1], from[2]), new Vector3(elbow[0] * k, elbow[1], elbow[2]));
      arm.root.children[0]!.position.copy(arm.arm.origin);
    }
  }

  get owned(): ToolId[] { return TOOL_IDS.filter((id) => this.items[id].owned); }
  where(id: ToolId): Lying { return this.items[id].where; }

  /** Everything back where it lies. `again` when the player has been here before. */
  reset(again: boolean): void {
    this.empty();
    for (const id of TOOL_IDS) {
      const i = this.items[id];
      i.owned = false;
      this.lay(i, LYING[id][again && this.kit.rng() < 0.5 ? 1 : 0]);
    }
    this.tools.eraser.charge = 3;
  }

  private lay(i: Item, where: Lying): void { i.where = where; i.placed = false; i.mesh.visible = false; }

  /** Into the pocket and into the hand. */
  take(id: ToolId): void {
    const i = this.items[id];
    i.owned = true;
    i.mesh.visible = false;
    this.kit.audio.play('cloth', { bus: 'player', group: 'effects', volume: 0.5, rate: 1.2 });
    this.hold(id);
  }

  hold(id: ToolId | null): void {
    if (id !== null && !this.items[id].owned) return;
    if (id !== null && this.burden) this.onDrop();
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
    // What comes out of that finger gives a little light of its own.
    if (this.point > 0) { const { target: l } = this, k = this.point; l.setRGB(Math.max(l.r, 0.34 * k), Math.max(l.g, 0.25 * k), Math.max(l.b, 0.17 * k)); }
    this.light.lerp(this.target, 1 - Math.exp(-5 * dt));
    if (this.burden) { this.bear(dt, active, this.burden); return; }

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
    renderer.near.visible = active && (inHand !== null || this.point > 0) && (rig.zoom === null || this.pose.k > 0 || this.point > 0);
    const side = Math.min(1, renderer.camera.aspect * 0.95);
    if (this.point > 0) { this.hand.visible = false; this.look(side, POINT, this.point); return; }
    if (!inHand) { if (this.arms) this.arms.right.root.visible = false; return; }
    const tool = this.tools[inHand];
    if (this.held && active) tool.update(dt);
    this.raise = damp(this.raise, tool.busy ? 1 : 0, 11, dt);

    const { rest, use } = HOLDS[inHand], k = this.raise, h = this.hand, narrow = side;
    this.swayX = damp(this.swayX, Math.max(-0.05, Math.min(0.05, (rig.yaw - this.lastYaw) * 0.6)), 9, dt);
    this.swayY = damp(this.swayY, Math.max(-0.04, Math.min(0.04, (rig.pitch - this.lastPitch) * -0.5)), 9, dt);
    this.lastYaw = rig.yaw;
    this.lastPitch = rig.pitch;
    const mixed = (i: 0 | 1 | 2, of: 'at' | 'turn'): number => rest[of][i] + (use[of][i] - rest[of][i]) * k;
    const breathe = Math.sin(this.time * 1.3) * 0.0022, step = rig.sway * (1 - k * 0.6);
    // On an upright phone there is little room at the side: further in, and further away.
    h.position.set(mixed(0, 'at') * narrow - (1 - narrow) * 0.045 + this.swayX + step * 0.35, mixed(1, 'at') + breathe + this.swayY - Math.abs(step) * 0.3 - (1 - this.out) * 0.3, mixed(2, 'at') - (1 - narrow) * 0.12);
    h.rotation.set(mixed(0, 'turn') + (1 - this.out) * 0.5, mixed(1, 'turn') - this.swayX * 1.5, mixed(2, 'turn') + step * 0.5);
    const { pose } = this;
    h.position.multiplyScalar(1 - pose.near);
    h.rotation.y += pose.round;
    if (pose.k > 0) { h.position.lerp(pose.at, pose.k); h.quaternion.slerp(this.posed.setFromEuler(pose.turn), pose.k); }
    h.visible = this.bare <= 0;
    if (this.bare > 0) this.look(narrow, BARE, this.bare); else this.grasp(inHand, narrow);
  }

  /** Their own hand, back towards them, so far up. */
  private look(narrow: number, how: typeof BARE, k: number): void {
    if (!this.arms) return;
    const { right, left } = this.arms, { at, turn, from, turned } = how, { elbow } = SHOULDER;
    this.probe.set(lerp(from[0], at[0], k) * narrow, lerp(from[1], at[1], k) + Math.sin(this.time * 1.3) * 0.002, lerp(from[2], at[2], k) - (1 - narrow) * 0.13);
    this.palm.setFromEuler(new Euler(lerp(turned[0], turn[0], k), lerp(turned[1], turn[1], k) + Math.sin(this.time * 0.9) * 0.03, lerp(turned[2], turn[2], k)));
    if (this.cut.k > 0) { const { cut } = this; this.probe.lerp(this.posedAt.set(cut.at.x * narrow, cut.at.y, cut.at.z - (1 - narrow) * 0.13), cut.k); this.palm.slerp(cut.turn, cut.k); }
    right.root.visible = true;
    left.root.visible = false;
    right.arm.hold(how.grip, this.probe, this.palm, new Vector3(SHOULDER.at[0] * narrow, SHOULDER.at[1] - 0.06, SHOULDER.at[2]), new Vector3(...elbow));
    right.root.children[0]!.position.copy(right.arm.origin);
    right.root.updateMatrixWorld(true);
  }

  /** Where the middle of that hand is, */
  get palmAt(): Vector3 { return this.probe; }
  /** How the pointing hand is turned at this moment. */
  get pointing(): Quaternion { return this.palm; }

  /** Where the first knuckle of that hand is, seen from the eye. */
  knuckle(out: Vector3): Vector3 { return this.arms ? this.arms.right.arm.knuckle(out) : out.set(0, -0.1, -0.3); }

  /** And the tip of its first finger. */
  fingertip(out: Vector3): Vector3 { return this.arms ? this.arms.right.arm.tip(out) : out.set(0.1, -0.05, -0.35); }

  /** Drop each thing onto whatever is under it, the first time its world is there. */
  private lying(): void {
    const zone = this.kit.world.current.id;
    for (const id of IN_PLAY) {
      const i = this.items[id], here = i.where.zone === zone && !i.owned;
      if (!here) { i.mesh.visible = false; if (i.where.zone !== zone) i.placed = false; continue; }
      if (!i.placed) {
        const { x, z, from, yaw } = i.where, floor = zone === 'hills' ? this.s.ground(x, z) : this.kit.world.current.floorAt(x, z);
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
      into[`tool:${id}`] = i.owned ? 1 : i.where === LYING[id][1] ? 3 : 0;
    }
    into.held = this.held ? TOOL_IDS.indexOf(this.held) : -1;
    into.eraser = this.tools.eraser.charge!;
  }

  restore(from: Readonly<Record<string, number>>): void {
    for (const id of TOOL_IDS) {
      const i = this.items[id], state = from[`tool:${id}`] ?? 0;
      // A game kept from when there were others goes on without them.
      i.owned = state === 1 && IN_PLAY.includes(id);
      this.lay(i, LYING[id][state === 3 ? 1 : 0]);
    }
    this.tools.eraser.charge = from.eraser ?? 3;
    const held = TOOL_IDS[from.held ?? -1];
    this.hold(held && this.items[held].owned ? held : null);
  }
}

/** How high its middle is when it lies down, and how it is tipped. */
const REST: Record<ToolId, readonly [number, number]> = {
  torch: [0.04, 0], binoculars: [0.045, 0], camera: [0.06, 0], radio: [0.06, 0], music: [0.046, 0], mirror: [0.014, -Math.PI / 2], eraser: [0.018, 0],
};
