import { Group, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, TextureLoader, type Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MANIFEST, type ModelKey, type TextureKey } from './manifest.ts';

/** The fingerprint changes with the files, so that a cached model never meets newer code. */
declare const __ASSETS__: string;
const url = (path: string): string => `${import.meta.env.BASE_URL}${path}?v=${__ASSETS__}`;

/** Loads everything the current build needs, relative to wherever the game is hosted. */
export class AssetLoader {
  private readonly models = new Map<ModelKey, Group>();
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
