import { Color, Group, Mesh, MeshLambertMaterial, PlaneGeometry, Vector3 } from 'three';
import { NOTE_LINES, type StringId } from '../../../config/strings.ts';
import { clamp01, smoothstep } from '../../../core/math.ts';
import type { Rng } from '../../../core/rng.ts';
import { seat } from '../../../interactions/Station.ts';
import { createPropMaterial } from '../../../rendering/materials.ts';
import { createLetterTexture } from '../../../rendering/textures.ts';
import { Door } from '../Door.ts';
import { PLACES } from './layout.ts';
import { Picture, choose } from './pictures.ts';
import type { Stage } from './Stage.ts';

const HX = 3.4, HZ = 2.9, { x: X, z: Z } = PLACES.yellow;

/** A house for one, a long way from the other. Somebody has hung photographs. */
export class YellowHouse {
  readonly door: Door;
  readonly wardrobe: Door;
  readonly pictures: readonly Picture[];
  readonly floor: number;
  private readonly leaves: [Mesh, Mesh];
  private readonly lamp: MeshLambertMaterial;
  private readonly lampOn = { value: 1 };
  private lit = true;

  constructor(stage: Stage) {
    const { s } = stage, home = stage.at('yellow');
    this.floor = home.position.y + 0.06;
    const { x, y, z } = home.position, inside = createPropMaterial({ centre: new Vector3(x, y + 1.42, z), half: new Vector3(HX + 0.02, 1.42, HZ + 0.02), lamp: new Vector3(x + 2.5, y + 1.48, z - 2.2), on: this.lampOn });
    for (const m of stage.build(home, 'yellow_walls', 'yellow_furniture')) m.material = inside;

    const hinge = new Group(), a = stage.part(home, 'yellow_door_a'), b = stage.part(home, 'yellow_door_b');
    hinge.position.copy(a.position);
    for (const m of [a, b]) { m.position.set(0, 0, 0); hinge.add(m); }
    home.add(hinge);
    a.material = b.material = inside;
    this.leaves = [a, b];
    this.door = new Door(hinge, s.physics, s.audio, s.events, { id: 'yellow', along: { x: 1, z: 0 }, swing: 1.5, width: 1.1, height: 2.03, bus: 'direct' });
    const wardrobe = stage.part(home, 'wardrobe_door');
    wardrobe.material = inside;
    this.wardrobe = new Door(wardrobe, s.physics, s.audio, s.events, { id: 'wardrobe', along: { x: 1, z: 0 }, swing: -1.7, width: 1.14, height: 1.95, bus: 'indoor', size: 0.4 });
    s.interactions.add(this.door);
    s.interactions.add(this.wardrobe);

    this.lamp = createPropMaterial();
    const lamp = stage.part(home, 'yellow_lamp');
    lamp.material = this.lamp;
    s.interactions.add({
      position: stage.point(home, 2.5, 1.48, -2.2), size: 0.25,
      label: (): StringId => (this.lit ? 'turnOff' : 'turnOn'),
      use: () => { s.audio.play('switch', { bus: 'indoor', position: lamp.getWorldPosition(new Vector3()), volume: 0.4 }); this.setLamp(!this.lit); },
    });

    this.pictures = [0, 1, 2].map((i) => new Picture(i + 1));
    this.pictures.forEach((p, i) => {
      const m = new Mesh(new PlaneGeometry(0.56, 0.42), new MeshLambertMaterial({ map: p.texture, emissiveMap: p.texture, emissive: 0x2a2a2a }));
      m.position.set(-0.55 + i * 0.9, 1.55, -HZ + 0.085);
      home.add(m);
      s.interactions.add({
        position: stage.point(home, m.position.x, 1.55, -HZ + 0.1), size: 0.3, label: (): StringId => 'look',
        use: () => { s.audio.play('cloth', { bus: 'player', volume: 0.3 }); s.events.emit('picture:looked', { index: i }); },
      });
    });

    // Left at the bottom of the wardrobe, for whoever opens it.
    const map = createLetterTexture(NOTE_LINES), note = new Mesh(new PlaneGeometry(0.2, 0.28).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x444444 }));
    note.position.set(-2.28, 0.155, -2.3);
    note.rotation.y = 0.3;
    home.add(note);
    s.interactions.add({
      position: stage.point(home, -2.28, 0.17, -2.25), size: 0.22,
      label: (): StringId | null => (this.wardrobe.amount > 0.5 ? 'read' : null),
      use: () => { s.audio.play('paper', { bus: 'player', volume: 0.6, echo: 0.2 }); s.events.emit('letter:read', { lines: [...NOTE_LINES], id: 'note' }); },
    });

    stage.station(seat(s.events, 'yellow_chair', stage.point(home, -1.7, 0.54, -0.18), Math.PI, this.floor, 0.3));
    stage.station(seat(s.events, 'yellow_bed', stage.point(home, 2.1, 0.56, 0.9), Math.PI / 2, this.floor, 0.45));
    this.reset();
  }

  reset(): void {
    this.door.set(0);
    this.wardrobe.set(0);
    this.setColour(0);
    this.setLamp(true);
  }

  /** Which of the two doors this has always been. */
  get colour(): number { return this.leaves[1].visible ? 1 : 0; }
  setColour(n: number): void { this.leaves[0].visible = n === 0; this.leaves[1].visible = n === 1; }

  private setLamp(on: boolean): void {
    this.lit = on;
    this.lampOn.value = on ? 1 : 0;
    this.lamp.emissive = on ? new Color(0.95, 0.6, 0.26) : new Color(0, 0, 0);
  }

  /** Change what hangs on the wall for things the player has stood in front of. */
  async hang(images: readonly Blob[], rng: Rng): Promise<void> {
    const chosen = choose(rng, images, this.pictures.length);
    await Promise.all(this.pictures.map((p, i) => (chosen[i] ? p.show(chosen[i]).catch(() => p.paint(i + 1)) : p.paint(i + 1))));
  }

  update(dt: number, player: Vector3): void {
    this.door.update(dt, player);
    this.wardrobe.update(dt, player);
  }

  enclosure(p: Vector3): number {
    const x = Math.abs(p.x - X), z = p.z - Z, y = p.y - this.floor;
    if (y < -0.5 || y > 2.8 || x > HX + 0.1 || z < -HZ - 0.1) return 0;
    return 1 - smoothstep(HZ - 0.4, HZ + 0.4, z);
  }

  opening(p: Vector3): number {
    return clamp01(this.door.amount * (1 - smoothstep(4, 14, Math.hypot(p.x - X, p.z - Z - HZ))));
  }
}
