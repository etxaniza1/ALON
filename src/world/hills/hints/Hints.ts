import { Group, InstancedMesh, Matrix4, Mesh, Vector3, type MeshLambertMaterial } from 'three';
import type { AssetLoader } from '../../../assets/AssetLoader.ts';
import type { AudioEngine, Voice } from '../../../audio/AudioEngine.ts';
import { HINTS } from '../../../config/hills.ts';
import { LABEL_LINES, SIGN_LINES, type StringId } from '../../../config/strings.ts';
import type { EventBus } from '../../../core/EventBus.ts';
import { damp } from '../../../core/math.ts';
import type { InteractionSystem } from '../../../interactions/InteractionSystem.ts';
import { seat, type Station } from '../../../interactions/Station.ts';
import type { PhysicsWorld } from '../../../physics/PhysicsWorld.ts';
import { createHintMaterial } from '../../../rendering/hintMaterial.ts';
import { boards, numeral, suitPlate } from '../../../rendering/lettering.ts';
import { pip } from '../../../rendering/pip.ts';
import { Wires } from '../../../rendering/wire.ts';
import type { HeightField } from '../HeightField.ts';
import type { Television } from '../Television.ts';
import { CHAIR, LABELLED, OPENED, PHONE, SIGN, STAKES, VENTS, postAt, stakeAt } from './layout.ts';
import { Phone } from './Phone.ts';
import { Posts } from './Posts.ts';

interface Services { assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem; field: HeightField }
const { plates: PLATES } = HINTS;

/** The few things to be found round the house. None of them is explained, by anybody. */
export class Hints {
  readonly group = new Group();
  readonly phone: Phone;
  readonly chair: Station;
  readonly posts: Posts;
  /** How many of the numbers on the sign are up. */
  lifted = 0;
  private sinceLift = 0;
  private inFront = true;
  private readonly plates: Group[];
  private readonly s: Services;
  private readonly voices: Voice[] = [];
  private seated = 0;
  /** The set in the house: as it was, on, on and showing that chair's view, or done with. */
  private set: 'off' | 'on' | 'live' | 'done' = 'off';
  private sinceLive = 0;

  constructor(s: Services) {
    this.s = s;
    const { assets, physics, field, interactions, events, audio } = s, material = createHintMaterial(assets.mesh('hints', 'post'));
    const part = (name: string, x: number, y: number, z: number, yaw = 0): Mesh => {
      const m = assets.mesh('hints', name).clone();
      m.material = material;
      m.castShadow = m.receiveShadow = true;
      m.position.set(x, y, z);
      m.rotation.y = yaw;
      this.group.add(m);
      return m;
    };

    this.posts = new Posts(assets.mesh('hints', 'post').geometry, assets.mesh('hints', 'post_far').geometry, material, physics, field);
    this.group.add(this.posts.group);
    const by = postAt(PHONE.post), side = by.z + 0.155, up = field.height(by.x, by.z) + PHONE.y;
    part('box', by.x, up, side);
    this.phone = new Phone(part('handset', by.x, up + 0.01, side + 0.17), new Vector3(by.x, up, side + 0.17), audio);
    interactions.add(this.phone);

    this.plates = this.sign(part, material);
    this.stakes(material);

    // Somebody has sat here often enough for nothing to grow. The house is right in front.
    const y = field.height(CHAIR.x, CHAIR.z), yaw = Math.atan2(CHAIR.x, CHAIR.z - 4);
    part('chair', CHAIR.x, y, CHAIR.z, yaw);
    physics.addBox(CHAIR.x, y + 0.23, CHAIR.z, 0.19, 0.23, 0.19, yaw);
    this.chair = seat(events, 'lawn_chair', new Vector3(CHAIR.x, y + CHAIR.seat, CHAIR.z), yaw, y, 0.35);
    interactions.add(this.chair);

    for (const v of VENTS) {
      const open = v.suit === OPENED, ground = field.height(v.x, v.z);
      if (open) part('opened', v.x, ground, v.z);
      else { part('collar', v.x, ground, v.z); part('flue', v.x, ground + 0.1, v.z); }
      physics.addBox(v.x, ground, v.z, 0.45, 0.16, 0.45);
      if (!open) physics.addCylinder(v.x, ground + 0.5, v.z, 0.5, 0.2);
      const plate = suitPlate(v.suit, 0.13);
      plate.position.set(v.x, ground + 0.163, v.z + 0.355);
      plate.rotation.x = -Math.PI / 2;
      this.group.add(plate);
    }
  }

  private sign(part: (name: string, x: number, y: number, z: number, yaw?: number) => Mesh, material: MeshLambertMaterial): Group[] {
    const { assets, physics, field, interactions, audio } = this.s, { x, z, half, y0, y1 } = SIGN, y = field.height(x, z), middle = (y0 + y1) / 2;
    part('sign', x, y, z);
    physics.addBox(x, y + (y1 + 0.1) / 2, z - 0.02, half, (y1 + 0.1) / 2, 0.02);
    const words = boards(SIGN_LINES, half * 2, y1 - y0);
    words.position.set(x, y + middle, z + 0.02);
    this.group.add(words);
    const top = y + y0 + 0.445;
    // The one that shows is the last to have been hung.
    const all = PLATES.says.map((n, i) => {
      const g = new Group(), tin = new Mesh(assets.mesh('hints', 'plate').geometry, material), number = numeral(n, 0.58, 0.32);
      tin.castShadow = tin.receiveShadow = true;
      number.position.set(0, -0.18, 0.0075);
      g.add(tin, number);
      g.position.set(x + 0.012 * Math.sin(i * 7), top, z + 0.024 + 0.011 * (PLATES.says.length - 1 - i));
      this.group.add(g);
      return g;
    });
    interactions.add({
      position: new Vector3(x, top - 0.18, z + 0.05), size: 0.3, label: (): StringId | null => (this.lifted < PLATES.says.length && this.inFront ? 'lift' : null),
      use: () => { this.lifted++; this.sinceLift = 0; audio.play('clank', { bus: 'outdoor', position: { x, y: top, z }, volume: 0.22, rate: 1.7, near: 1.5 }); },
    });
    return all;
  }

  private stakes(material: MeshLambertMaterial): void {
    const { assets, field, interactions, events, audio } = this.s, { n, h } = STAKES, at = Array.from({ length: n }, (_, i) => { const p = stakeAt(i); return { ...p, y: field.height(p.x, p.z) }; });
    const stakes = new InstancedMesh(assets.mesh('hints', 'stake').geometry, material, n), m = new Matrix4(), lean = new Matrix4(), string = new Wires(n - 1, 0.0028, '#d8cfb4');
    at.forEach((p, i) => stakes.setMatrixAt(i, m.makeRotationY(p.a).multiply(lean.makeRotationX(0.09 * Math.sin(i * 3.7))).setPosition(p.x, p.y, p.z)));
    stakes.castShadow = stakes.receiveShadow = true;
    stakes.computeBoundingSphere();
    for (let i = 1; i < n; i++) { const a = at[i - 1]!, b = at[i]!; string.hang(i - 1, new Vector3(a.x, a.y + h - 0.1, a.z), new Vector3(b.x, b.y + h - 0.1, b.z), 0.05 + 0.05 * (i % 3)); }
    this.group.add(stakes, string.mesh);

    // It hangs on the inside, towards whoever was lying there.
    const p = at[LABELLED]!, label = new Group(), paper = new Mesh(assets.mesh('hints', 'label').geometry, material), mark = pip(0.075, '#26262c', 0.85);
    paper.castShadow = paper.receiveShadow = true;
    mark.position.set(0, -0.085, 0.002);
    label.add(paper, mark);
    label.position.set(p.x - Math.sin(p.a) * 0.045, p.y + h - 0.1, p.z - Math.cos(p.a) * 0.045);
    label.rotation.y = p.a + Math.PI;
    this.group.add(label);
    interactions.add({
      position: new Vector3(label.position.x, label.position.y - 0.08, label.position.z), size: 0.2, label: (): StringId => 'read',
      use: () => { audio.play('paper', { bus: 'player', volume: 0.5, echo: 0 }); events.emit('letter:read', { lines: [...LABEL_LINES], id: 'note' }); },
    });
  }

  /** Air comes up through three of them. */
  startSounds(): void {
    if (this.voices.length) return;
    for (const [i, v] of VENTS.entries()) if (v.suit !== OPENED) this.voices.push(this.s.audio.play('room', { bus: 'outdoor', group: 'ambience', position: { x: v.x, y: this.s.field.height(v.x, v.z) + 0.6, z: v.z }, loop: true, volume: 0.5, near: 0.8, rate: 1.3 + i * 0.12 }));
  }

  reset(): void {
    this.lifted = 0;
    this.phone.reset();
    for (const p of this.plates) p.rotation.x = 0;
    this.seated = 0;
    this.set = 'off';
  }

  update(dt: number, player: Vector3): void {
    this.phone.update(dt, player);
    this.inFront = player.z > SIGN.z;
    if (this.lifted > 0 && (this.sinceLift += dt) > PLATES.stays) {
      this.lifted--;
      this.sinceLift = PLATES.stays - 0.16;
      this.s.audio.play('clank', { bus: 'outdoor', position: { x: SIGN.x, y: this.plates[0]!.position.y, z: SIGN.z }, volume: 0.3, rate: 1.5, near: 1.5 });
    }
    this.plates.forEach((p, i) => { p.rotation.x = damp(p.rotation.x, i < this.lifted ? -PLATES.up - 0.06 * (this.plates.length - i) : 0, i < this.lifted ? PLATES.quick : 16, dt); });
  }

  /** Whoever sits out there for a while sees something come on in the house. It shows what is seen from the chair. */
  attend(dt: number, station: string | null, indoors: boolean, tv: Television): void {
    if (this.set === 'off') {
      this.seated = station === this.chair.id ? this.seated + dt : 0;
      if (this.seated < HINTS.chair) return;
      this.set = tv.on ? 'done' : 'on';
      if (!tv.on) tv.set(true, false);
    } else if (this.set !== 'done') {
      if (!tv.on) { this.set = 'done'; return; }
      // Nobody needs the picture until they are in there.
      if (this.set === 'on' && indoors) { this.set = 'live'; this.sinceLive = 0; tv.set(true, true); }
      else if (this.set === 'live' && (!indoors || (this.sinceLive += dt) > 90)) { this.set = 'done'; tv.set(false, false); }
    }
  }
}
