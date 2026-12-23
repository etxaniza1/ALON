import { AnimationClip, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, Texture, TextureLoader, VectorKeyframeTrack } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MANIFEST, type LaterKey, type ModelKey, type TextureKey } from './manifest.ts';

/** The fingerprint changes with the files, so that a cached model never meets newer code. */
declare const __ASSETS__: string;
const url = (path: string): string => `${import.meta.env.BASE_URL}${path}?v=${__ASSETS__}`;

/** Something that walks in its own file walks away. Here it stays, and the ground goes by. */
const inPlace = (clip: AnimationClip): AnimationClip => {
  for (const t of clip.tracks) {
    if (!(t instanceof VectorKeyframeTrack) || !t.name.endsWith('.position')) continue;
    const { values: v, times } = t, last = v.length - 3, whole = times[times.length - 1]! || 1;
    const gone = [0, 1, 2].map((k) => v[last + k]! - v[k]!);
    for (let i = 0; i < times.length; i++) for (let k = 0; k < 3; k++) v[i * 3 + k]! -= gone[k]! * (times[i]! / whole);
  }
  return clip;
};

/** Loads everything the current build needs, relative to wherever the game is hosted. */
export class AssetLoader {
  private readonly models = new Map<ModelKey, Group>();
  private readonly clips = new Map<ModelKey, AnimationClip[]>();
  private readonly textures = new Map<TextureKey, Texture>();

  async loadAll(onProgress: (fraction: number) => void): Promise<void> {
    const gltf = new GLTFLoader(), images = new TextureLoader();
    const models = Object.entries(MANIFEST.models) as [ModelKey, string][];
    const textures = Object.entries(MANIFEST.textures) as [TextureKey, string][];
    const total = models.length + textures.length;
    let done = 0;
    const tick = (): void => onProgress(++done / total);
    await Promise.all([
      ...models.map(async ([key, path]) => {
        this.models.set(key, (await gltf.loadAsync(url(path))).scene);
        tick();
      }),
      ...textures.map(async ([key, path]) => {
        const t = await images.loadAsync(url(path));
        t.colorSpace = NoColorSpace;
        t.minFilter = LinearMipmapLinearFilter;
        t.magFilter = LinearFilter;
        this.textures.set(key, t);
        tick();
      }),
    ]);
  }

  /** Bring in a model that does not come with the rest. */
  async fetch(key: LaterKey): Promise<void> {
    if (this.models.has(key)) return;
    const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url(MANIFEST.later[key]));
    this.models.set(key, scene);
    this.clips.set(key, animations.map(inPlace));
  }

  /** Forget it again, in the page and on the graphics card. Nothing may be using it any more. */
  release(key: LaterKey): void {
    this.models.get(key)?.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) { for (const v of Object.values(m)) if (v instanceof Texture) v.dispose(); m.dispose(); }
    });
    this.models.delete(key);
    this.clips.delete(key);
  }

  /** A whole body and what it can do. Clone it before use. */
  creature(key: LaterKey): { scene: Group; clips: AnimationClip[] } {
    const scene = this.models.get(key);
    if (!scene) throw new Error(`"${key}" has not arrived`);
    return { scene, clips: this.clips.get(key) ?? [] };
  }

  names(key: ModelKey): string[] { return this.models.get(key)?.children.map((c) => c.name) ?? []; }

  texture(key: TextureKey): Texture {
    const t = this.textures.get(key);
    if (!t) throw new Error(`Texture "${key}" is not loaded`);
    return t;
  }

  /** A named mesh from a model file. Meshes are shared; clone them to place several. */
  mesh(model: ModelKey, name: string): Mesh {
    const found = this.models.get(model)?.getObjectByName(name);
    if (!(found instanceof Mesh)) throw new Error(`"${name}" is missing from model "${model}"`);
    return found;
  }
}
