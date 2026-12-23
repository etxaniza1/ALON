import { BufferAttribute, Mesh, PlaneGeometry, Vector3, type CanvasTexture, type Group, type ShaderMaterial } from 'three';
import { MESSAGES, READING, type MessageId, type MessageSpec } from '../config/messages.ts';
import { inWorld, type StringId } from '../config/strings.ts';
import type { Entity, Observer, Provocation } from '../entities/Entity.ts';
import type { PhysicsWorld } from '../physics/PhysicsWorld.ts';
import { HIDDEN_LAYER } from '../rendering/layers.ts';
import { createMessageMaterial, createWriting } from '../rendering/messageMaterial.ts';
import { shared } from '../rendering/shared.ts';

/** 0 as it was, 1 read, 2 it has been written over, 3 rubbed out, 4 rubbed out and answered. */
type Stage = 0 | 1 | 2 | 3 | 4;
interface Message { id: MessageId; spec: MessageSpec; mesh: Mesh<PlaneGeometry, ShaderMaterial> | null; middle: Vector3; stage: Stage; shown: Stage; since: number; left: boolean; wait: number }

export interface MessagePlaces {
  physics: PhysicsWorld;
  /** What each zone's messages are part of, or null while it is not there. Its origin is that zone's. */
  root(zone: MessageSpec['zone']): Group | null;
  floor(of: MessageSpec['floor']): number;
}

/** How something is being looked through at the moment, if at all. */
export type Lens = 'ahead' | 'behind' | null;

const COLUMNS = 14, ROWS = 4;

/**
 * Somebody else is awake. All there is of them is what they have written: small, out of the way,
 * and most of it not for bare eyes. It is only ever changed while nobody is there.
 */
export class Messages implements Entity {
  readonly id = 'messages' as const;
  /** Part of the place, not a visit. */
  readonly still = true;
  readonly active = true;
  /** Something has been read, and which words they were. */
  onRead: (id: MessageId, words: StringId | null) => void = () => {};
  /** Set by the game every frame. */
  lens: Lens = null;
  zone: MessageSpec['zone'] = 'hills';
  /** How many times somebody has begun here, this one included. */
  runs = 0;
  private readonly all: Message[];
  private readonly places: MessagePlaces;
  private visited: ReadonlySet<string> = new Set();
  private place: string | null = null;
  private filming = false;

  constructor(places: MessagePlaces) {
    this.places = places;
    this.all = (Object.entries(MESSAGES) as [MessageId, MessageSpec][]).map(([id, spec]) => ({ id, spec, mesh: null, middle: new Vector3(), stage: 0, shown: 0, since: 0, left: false, wait: 0 }));
  }

  // -------------------------------------------------------------- what is written

  private words(m: Message): string | number | null {
    const { says, then } = m.spec;
    if (m.stage === 3) return null;
    if (m.stage === 4) return inWorld('msgNoUse');
    if (says === 'count') return Math.max(1, this.runs);
    return inWorld(m.stage === 2 && then ? then : says);
  }

  /** A sheet that lies on the wall wherever the wall goes. Null where there turns out to be none. */
  private lay(m: Message): Mesh<PlaneGeometry, ShaderMaterial> | null {
    const { spec } = m, root = this.places.root(spec.zone), words = this.words(m);
    if (!root || words === null) return null;
    const { width, yaw, from: [x, z] } = spec, height = width / 4, y = this.places.floor(spec.floor) + spec.y, dx = Math.sin(yaw), dz = Math.cos(yaw);
    const g = new PlaneGeometry(1, 1, COLUMNS, ROWS), p = g.attributes.position as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      // Seen from the room, right is on the other side of forward.
      const u = p.getX(i) * width, v = y + p.getY(i) * height, ox = x - dz * u, oz = z + dx * u, d = this.places.physics.ahead(ox, v, oz, dx, dz, 14);
      if (d === null) { g.dispose(); return null; }
      p.setXYZ(i, ox + dx * (d - 0.02) - root.position.x, v - root.position.y, oz + dz * (d - 0.02) - root.position.z);
    }
    g.computeVertexNormals();
    g.computeBoundingSphere();
    m.middle.copy(g.boundingSphere!.center).add(root.position);
    const mesh = new Mesh(g, createMessageMaterial(createWriting(words, m.id.length * 31 + spec.y * 100, spec.mirrored), spec.ink ?? 'chalk', spec.how === 'torch'));
    mesh.name = `message_${m.id}`;
    if (spec.how === 'lens') mesh.layers.set(HIDDEN_LAYER);
    mesh.renderOrder = 1;
    root.add(mesh);
    return mesh;
  }

  private take(m: Message): void {
    if (!m.mesh) return;
    (m.mesh.material.uniforms.uMap!.value as CanvasTexture).dispose();
    m.mesh.material.dispose();
    m.mesh.geometry.dispose();
    m.mesh.removeFromParent();
    m.mesh = null;
  }

  // -------------------------------------------------------------- every frame

  /** Where the player is and has been. */
  know(visited: ReadonlySet<string>, place: string | null): void { this.visited = visited; this.place = place; }

  private legible(m: Message, o: Observer): boolean {
    const { how, width } = m.spec, far = o.eye.distanceTo(m.middle), at = m.middle;
    if (!m.mesh || far > width * READING.near * (this.lens === 'ahead' ? 13 : 1)) return false;
    const dx = at.x - o.eye.x, dy = at.y - o.eye.y, dz = at.z - o.eye.z, l = far || 1;
    if (how === 'lens') return this.places.physics.clear(o.eye, at) && (this.lens === 'ahead' || this.filming ? (dx * o.forward.x + dy * o.forward.y + dz * o.forward.z) / l > 0.9 : this.lens === 'behind' && -(dx * o.forward.x + dz * o.forward.z) / l > 0.85);
    if (!o.sees(at) || !this.places.physics.clear(o.eye, at)) return false;
    return how === 'plain' || (shared.uTorch.value > 0.5 && (dx * shared.uTorchTo.value.x + dy * shared.uTorchTo.value.y + dz * shared.uTorchTo.value.z) / l > 0.93);
  }

  update(dt: number, o: Observer): void {
    // One at a time. Where it could not be laid, it is a while before it is tried again.
    let laid = false;
    for (const m of this.all) {
      if (m.spec.zone !== this.zone) { if (!this.places.root(m.spec.zone)) this.take(m); continue; }
      const { after } = m.spec;
      if (after && !m.left) { if (this.visited.has(after) && this.place !== after) m.left = true; else continue; }
      const away = o.eye.distanceTo(m.middle) > READING.away && !(m.mesh && o.sees(m.middle));
      if (!m.mesh && m.stage !== 3) { if ((m.wait -= dt) <= 0 && !laid && (!after || away)) { laid = true; m.mesh = this.lay(m); m.shown = m.stage; m.wait = m.mesh ? 0 : 1; } }
      if ((m.stage === 0 || m.stage === 2) && m.since === 0 && this.legible(m, o)) {
        const { says, then } = m.spec;
        this.onRead(m.id, m.stage === 2 && then ? then : says === 'count' ? null : says);
        m.since = 1e-3;
        if (m.stage === 0) m.stage = 1;
      }
      else if (m.since > 0) m.since += dt;
      // Written over, or answered, once there has been nobody near for a while.
      if (!away) continue;
      if (m.stage === 1 && m.spec.then && m.since > READING.changes) { m.stage = 2; m.since = 0; }
      if (m.stage === 3 && m.since > READING.answer) m.stage = 4;
      if (m.shown !== m.stage && m.stage !== 1) this.take(m);
    }
  }

  // -------------------------------------------------------------- what can be done to it

  react(to: Provocation, o: Observer): boolean {
    if (to !== 'erase') return false;
    const m = this.all.find((k) => k.spec.zone === this.zone && k.stage !== 3 && k.spec.how !== 'lens' && o.eye.distanceTo(k.middle) < 3 && this.legible(k, o));
    if (!m) return false;
    this.take(m);
    // An answer that is rubbed out too is not given again.
    m.since = m.stage === 4 ? -Infinity : 1e-3;
    m.stage = 3;
    return true;
  }

  onFilm(taking: boolean): void { this.filming = taking; }
  shift(): void { /* It is written on things, and those are where they were. */ }
  dismiss(): void { /* It stays. */ }

  // -------------------------------------------------------------- between runs

  /** A new run. What was read in an earlier one has not been forgotten by whoever wrote it. */
  reset(read: Readonly<Record<string, number>>): void {
    for (const m of this.all) { this.take(m); m.stage = read[`message:${m.id}`] && m.spec.then ? 2 : 0; m.since = 0; m.left = false; }
  }

  save(changes: Record<string, number>): void { for (const m of this.all) if (m.stage || m.left) changes[`message:${m.id}`] = m.stage + (m.left ? 10 : 0); }
  restore(changes: Readonly<Record<string, number>>): void {
    for (const m of this.all) {
      const v = changes[`message:${m.id}`] ?? 0;
      this.take(m);
      m.stage = (v % 10) as Stage;
      m.left = v >= 10;
      m.since = m.stage === 1 || m.stage === 3 ? 1e-3 : 0;
    }
  }
}
