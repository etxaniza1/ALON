import { Group, Mesh, Vector3, type BufferGeometry } from 'three';
import type { AssetLoader } from '../assets/AssetLoader.ts';
import type { AudioEngine } from '../audio/AudioEngine.ts';
import type { StringId } from '../config/strings.ts';
import type { EventBus } from '../core/EventBus.ts';
import type { InteractionSystem } from '../interactions/InteractionSystem.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { createDenMaterial, type DenLighting } from '../rendering/denMaterial.ts';
import { BENDS, DENS_Y, alongPath } from './burrows/layout.ts';
import { Door } from './hills/Door.ts';
import { HOUSE, WAYS_OUT } from './hills/houseSite.ts';
import { SITE } from './hills/site.ts';
import type { ZoneId } from './Zone.ts';

export type BendName = 'tunnel' | 'crawl';

/** What to add to a point here to find the same point there. */
export interface Shift { to: ZoneId; dx: number; dy: number; dz: number }

interface Copy { origin: Vector3; door: Door; group: Group }

/**
 * The two ways between The Hills and The Burrows. Each is a bent passage that exists in both worlds,
 * the same to the last shadow. In its middle neither end can be seen, and that is where one world
 * is exchanged for the other: nothing fades, nothing loads, nobody is told.
 */
export class Bends {
  readonly group = new Group();
  /** The door in the cellar works once there is somewhere for it to lead. */
  ready: () => boolean = () => false;
  /** The hatch in the cellar has no handle on the inside of the house. Once used, it stays usable. */
  known = false;
  private readonly copies: Record<BendName, Copy>;
  private readonly player = new Vector3();

  constructor(s: { assets: AssetLoader; audio: AudioEngine; events: EventBus; physics: PhysicsWorld; interactions: InteractionSystem }, light: DenLighting) {
    const { assets, physics } = s;
    const copy = (id: BendName, origin: Vector3, door: string, width: number, height: number, ...more: string[]): Copy => {
      const group = new Group(), material = createDenMaterial(light, origin);
      group.position.copy(origin);
      for (const n of [`bend_${id}`, door, ...more]) {
        const m = assets.mesh('bends', n).clone();
        m.material = material;
        group.add(m);
      }
      this.group.add(group);
      group.updateMatrixWorld(true);
      const g = assets.mesh('bends', `collider_bend_${id}`).geometry as BufferGeometry;
      physics.addMesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array), origin);
      const leaf = new Door(group.getObjectByName(door) as Mesh, physics, s.audio, s.events, { id: door, along: { x: 0, z: -1 }, swing: id === 'tunnel' ? 1.5 : 1.45, width, height, bus: 'direct', size: id === 'tunnel' ? 0.55 : 0.35 });
      const label = leaf.label.bind(leaf);
      leaf.label = (): StringId | null => (id === 'tunnel' ? (this.ready() ? label() : null) : this.known || this.inside(this.player) === 'crawl' ? label() : null);
      s.interactions.add(leaf);
      return { origin, door: leaf, group };
    };
    const { door, hatch } = WAYS_OUT, low = SITE.base + HOUSE.cellar;
    this.copies = {
      tunnel: copy('tunnel', new Vector3(door.x - 11.04, low, door.z - 13.5), 'gate', 1.72, 2.08, 'gate_frame', 'bend_lamp'),
      crawl: copy('crawl', new Vector3(hatch.x + 22.42, low, hatch.z - 1.45), 'hatch', 1.2, 1.18),
    };
    s.events.on('door:moved', ({ id, open }) => { if (id === 'hatch' && open) this.known = true; });
  }

  get gate(): Door { return this.copies.tunnel.door; }
  get hatch(): Door { return this.copies.crawl.door; }

  reset(): void {
    this.gate.set(0);
    this.hatch.set(0);
    this.known = false;
  }

  update(dt: number, player: Vector3): void {
    this.player.copy(player);
    for (const c of Object.values(this.copies)) {
      c.door.update(dt, player);
      c.group.visible = Math.hypot(player.x - c.door.position.x, player.z - c.door.position.z) < 60;
    }
    // Whatever was behind it is gone again: so is the reason for it to be open.
    if (!this.ready() && this.gate.isOpen && this.inside(player) !== 'tunnel') this.gate.move(false, false);
  }

  /** Which passage a point in the hills is in. */
  inside(p: Vector3): BendName | null {
    for (const id of ['tunnel', 'crawl'] as const) {
      const { origin } = this.copies[id], b = BENDS[id], y = p.y - origin.y;
      if (y > -0.4 && y < b.h + 0.2 && alongPath(b.points, p.x - origin.x, p.z - origin.z) < b.w + 0.1 && (id === 'tunnel' ? p.x - origin.x < 10.8 : p.x - origin.x > -22.4)) return id;
    }
    return null;
  }

  /** Past the middle of a bend, on the way out of the zone the player is in? */
  crossing(from: ZoneId, p: Vector3): Shift | null {
    if (from !== 'hills' && from !== 'burrows') return null;
    const out = from === 'hills';
    for (const id of ['tunnel', 'crawl'] as const) {
      const { origin } = this.copies[id], b = BENDS[id], ox = out ? origin.x : 0, oy = out ? origin.y : DENS_Y, oz = out ? origin.z : 0;
      const x = p.x - ox, z = p.z - oz, [bx, bz] = b.points[1], [, cz] = b.points[2], middle = (bz + cz) / 2;
      if (Math.abs(x - bx) > b.w + 0.2 || Math.abs(p.y - oy) > 1 || Math.abs(z - middle) > 1.4) continue;
      if (out ? z > middle - 0.2 : z < middle + 0.2) continue;
      const k = out ? -1 : 1;
      return { to: out ? 'burrows' : 'hills', dx: k * origin.x, dy: k * (origin.y - DENS_Y), dz: k * origin.z };
    }
    return null;
  }
}
