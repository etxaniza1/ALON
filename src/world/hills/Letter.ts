import { Mesh, MeshLambertMaterial, Vector3, type CanvasTexture } from 'three';
import type { AssetLoader } from '../../assets/AssetLoader.ts';
import type { AudioEngine } from '../../audio/AudioEngine.ts';
import { LETTERS, type LetterId, type StringId } from '../../config/strings.ts';
import type { EventBus } from '../../core/EventBus.ts';
import type { Interactable } from '../../interactions/InteractionSystem.ts';
import { LETTER_SPOT, START_YAW } from '../../player/Opening.ts';
import { createLetterTexture } from '../../rendering/textures.ts';
import type { HeightField } from './HeightField.ts';

/** The white sheet at the player's feet. */
export class Letter implements Interactable {
  readonly mesh: Mesh;
  readonly position = new Vector3();
  readonly size = 0.22;
  /** What it says today. */
  text: LetterId = 'first';
  private readonly material: MeshLambertMaterial;
  private readonly sheets = new Map<LetterId, CanvasTexture>();
  private readonly audio: AudioEngine;
  private readonly events: EventBus;

  constructor(assets: AssetLoader, audio: AudioEngine, events: EventBus, field: HeightField) {
    this.audio = audio;
    this.events = events;
    // A little self-lit, so that it reads as the whitest thing on the hill.
    this.material = new MeshLambertMaterial({ color: 0xc4c4c4, emissive: 0x3a3a3a });
    this.mesh = new Mesh(assets.mesh('landmarks', 'letter').geometry, this.material);
    const { x, z } = LETTER_SPOT;
    this.mesh.position.set(x, field.height(x, z) + 0.1, z);
    this.mesh.scale.setScalar(1.25);
    const dx = field.height(x + 0.5, z) - field.height(x - 0.5, z), dz = field.height(x, z + 0.5) - field.height(x, z - 0.5);
    this.mesh.rotation.set(Math.atan(dz) + 0.06, START_YAW + 0.12, -Math.atan(dx), 'XZY');
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.position.copy(this.mesh.position);
    this.write('first');
  }

  /** It has always said this. */
  write(id: LetterId): void {
    let sheet = this.sheets.get(id);
    if (!sheet) this.sheets.set(id, (sheet = createLetterTexture(LETTERS[id])));
    this.text = id;
    this.material.map = this.material.emissiveMap = sheet;
    this.material.needsUpdate = true;
  }

  label(): StringId { return 'read'; }

  use(): void {
    this.audio.play('paper', { bus: 'player', volume: 0.6, echo: 0 });
    this.events.emit('letter:read', { lines: [...LETTERS[this.text]], id: this.text });
  }
}
