import { Group, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, Texture, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MANIFEST, type LaterKey, type LaterTexture, type ModelKey, type TextureKey } from './manifest.ts';

/** The fingerprint changes with the files, so that a cached model never meets newer code. */
declare const __ASSETS__: string;
const url = (path: string): string => `${import.meta.env.BASE_URL}${path}?v=${__ASSETS__}`;

/** A file that is not a model or a picture. */
export const fetchFile = async (path: string): Promise<ArrayBuffer> => {
  const r = await fetch(url(path));
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.arrayBuffer();
};

/** Loads everything the current build needs, relative to wherever the game is hosted. */
export class AssetLoader {
  private readonly models = new Map<ModelKey, Group>();
  private readonly textures = new Map<TextureKey, Texture>();

  async loadAll(onProgress: (fraction: number) => void): Promise<void> {
    const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), images = new TextureLoader();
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
    scene.animations = animations;
    this.models.set(key, scene);
  }

  async fetchTexture(key: LaterTexture): Promise<void> {
    if (this.textures.has(key)) return;
    const t = await new TextureLoader().loadAsync(url(MANIFEST.laterTextures[key]));
    t.minFilter = LinearMipmapLinearFilter;
    this.textures.set(key, t);
  }

  /** Forget it again, in the page and on the graphics card. Nothing may be using it any more. */
  release(key: LaterKey): void {
    this.models.get(key)?.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) { for (const v of Object.values(m)) if (v instanceof Texture) v.dispose(); m.dispose(); }
    });
    this.models.delete(key);
  }

  /** A whole figure. Clone it before use. */
  figure(key: LaterKey): Group {
    const scene = this.models.get(key);
    if (!scene) throw new Error(`"${key}" has not arrived`);
    return scene;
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
