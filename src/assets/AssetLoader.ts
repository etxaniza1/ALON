import { Group, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, Texture, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MANIFEST, type LaterKey, type LaterTexture, type ModelKey, type TextureKey } from './manifest.ts';

/** The fingerprint changes with the files, so that a cached model never meets newer code. */
declare const __ASSETS__: string;
export const assetUrl = (path: string): string => `${import.meta.env.BASE_URL}${path}?v=${__ASSETS__}`;

/** A file that is not a model or a picture. */
export const fetchFile = async (path: string): Promise<ArrayBuffer> => {
  const r = await fetch(assetUrl(path));
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.arrayBuffer();
};

/** Unpacking a whole building takes a second: it is done to one side, so that whoever is playing does not notice. */
MeshoptDecoder.useWorkers(2);

/** Loads everything the current build needs, relative to wherever the game is hosted. */
export class AssetLoader {
  private readonly models = new Map<ModelKey, Group>();
  private readonly textures = new Map<TextureKey, Texture>();

  async loadAll(onProgress: (fraction: number) => void, most = Infinity): Promise<void> {
    const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), images = new TextureLoader();
    const models = Object.entries(MANIFEST.models) as [ModelKey, string][];
    const textures = Object.entries(MANIFEST.textures) as [TextureKey, string][];
    const total = models.length + textures.length;
    let done = 0;
    const tick = (): void => onProgress(++done / total);
    await Promise.all([
      ...models.map(async ([key, path]) => {
        const { scene } = await gltf.loadAsync(assetUrl(path));
        await this.shrink(scene, most);
        this.models.set(key, scene);
        tick();
      }),
      ...textures.map(async ([key, path]) => {
        const t = await images.loadAsync(assetUrl(path));
        t.colorSpace = NoColorSpace;
        t.minFilter = LinearMipmapLinearFilter;
        t.magFilter = LinearFilter;
        this.textures.set(key, t);
        tick();
      }),
    ]);
  }

  /** Bring in a model that does not come with the rest. With `most`, no picture on it is larger than that. */
  async fetch(key: LaterKey, most = Infinity): Promise<void> {
    if (this.models.has(key)) return;
    const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(assetUrl(MANIFEST.later[key]));
    scene.animations = animations;
    await this.shrink(scene, most);
    this.models.set(key, scene);
  }

  /** Half as large is a quarter of the memory, and on a small screen nobody can tell. */
  private async shrink(model: Group, most: number): Promise<void> {
    const all = new Set<Texture>();
    model.traverse((o) => { if (o instanceof Mesh) for (const m of [o.material].flat()) for (const v of Object.values(m)) if (v instanceof Texture) all.add(v); });
    await Promise.all([...all].map(async (t) => {
      const image: unknown = t.image;
      if (!(image instanceof ImageBitmap) || Math.max(image.width, image.height) <= most) return;
      const k = most / Math.max(image.width, image.height);
      t.image = await createImageBitmap(image, { resizeWidth: Math.round(image.width * k), resizeHeight: Math.round(image.height * k), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      t.needsUpdate = true;
      image.close();
    }));
  }

  async fetchTexture(key: LaterTexture): Promise<void> {
    if (this.textures.has(key)) return;
    const t = await new TextureLoader().loadAsync(assetUrl(MANIFEST.laterTextures[key]));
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
