import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, TextureLoader, UnsignedByteType } from 'three';
import { isTouchDevice } from '../config/settings.ts';
import { assetUrl } from '../assets/AssetLoader.ts';
import { shared } from './shared.ts';

/** What the laboratory is lined with, as `tools/blender/skins.py` photographed it, in the order `skins_pack.py` numbers them; and how many metres each is across. */
export const LAYERS = { tile: 1.2, chipped: 1.2, plaster: 2.4, bare: 2.4, concrete: 2.4, terrazzo: 1.2, lino: 1.5384, turf: 1.2, path: 1.2, rubber: 1, boards: 1.2, enamel: 1.2, cloth: 0.16, leaves: 0.8, sky: 12.2 } as const;
export type Layer = keyof typeof LAYERS;
const NAMES = Object.keys(LAYERS) as Layer[];
/** The painted day goes round once in so many metres, and is so high. */
export const DAY_WIDE = 24.4, DAY_HIGH = 4.8;

const picture = async (name: string, size: number): Promise<ImageBitmap> => {
  const r = await fetch(assetUrl(`textures/lab/${name}.webp`));
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return createImageBitmap(await r.blob(), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
};

let job: Promise<void> | null = null;
/** All of them, in one: colour, and in the fourth channel how each shines or how firmly its paint holds. Half as large on a small screen. */
export const fetchSkins = (): Promise<void> => (job ??= (async () => {
  const touch = isTouchDevice(), n = touch ? 512 : 1024, data = new Uint8Array(n * n * 4 * NAMES.length), canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const c = canvas.getContext('2d', { willReadFrequently: true })!, read = (b: ImageBitmap, ...at: [number, number, number, number]): Uint8ClampedArray => { c.drawImage(b, ...at, 0, 0, n, n); return c.getImageData(0, 0, n, n).data; };
  const [day, shine] = await Promise.all([new TextureLoader().loadAsync(assetUrl('textures/lab/day.webp')), picture('shine', 2048)]);
  await Promise.all(NAMES.map(async (name, i) => {
    const b = await picture(name, n), rgb = read(b, 0, 0, n, n), at = i * n * n * 4;
    b.close();
    // Its first row is the lowest.
    for (let y = 0; y < n; y++) data.set(rgb.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), at + y * n * 4);
    const a = read(shine, (i % 4) * 512, Math.floor(i / 4) * 512, 512, 512);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data[at + (y * n + x) * 4 + 3] = a[((n - 1 - y) * n + x) * 4]!;
  }));
  shine.close();
  const t = new DataArrayTexture(data, n, n, NAMES.length);
  t.format = RGBAFormat; t.type = UnsignedByteType; t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = touch ? 2 : 8; t.needsUpdate = true;
  day.colorSpace = NoColorSpace; day.wrapS = RepeatWrapping; day.minFilter = LinearMipmapLinearFilter; day.anisotropy = touch ? 2 : 8;
  shared.uSkins.value = t; shared.uDay.value = day;
})().catch((e: unknown) => { job = null; throw e; }));

const f = (n: number): string => n.toFixed(4);
/** `skin(where, which)`: colour, not yet squared off for the eye, and what is kept beside it. */
export const GLSL_SKINS = /* glsl */ `
  uniform sampler2DArray uSkins; uniform sampler2D uDay;
  ${NAMES.map((n, i) => `#define K_${n.toUpperCase()} ${i.toFixed(1)}\n  #define M_${n.toUpperCase()} ${f(1 / LAYERS[n])}`).join('\n  ')}
  vec4 skin(vec2 q, float k) { vec4 c = texture(uSkins, vec3(q, k)); return vec4(c.rgb * c.rgb, c.a); }
  /** The same, one of its eight by eight squares at a time, none of them where it was. */
  vec4 dealt(vec2 t, float k, vec2 dx, vec2 dy, float r) { vec2 c = floor(vec2(fract(r * 91.7), fract(r * 57.3)) * 8.0); vec4 s = textureGrad(uSkins, vec3((c + clamp(fract(t), 0.004, 0.996)) / 8.0, k), dx, dy); return vec4(s.rgb * s.rgb, s.a); }
  /** Laid on whichever side of a thing one looks at. */
  vec2 onto(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy; }
`;
