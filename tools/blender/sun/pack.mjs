// The .glb Blender writes -> public/models/sun.glb: lighter textures, no keys that say nothing, compressed.
// node pack.mjs in.glb out.glb   (needs @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp in $LIBS)
import { createRequire } from 'module';
const rq = createRequire(`${process.env.LIBS ?? process.cwd()}/`), im = async (n) => import(rq.resolve(n));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS, EXTTextureWebP } = await im('@gltf-transform/extensions'), { prune, dedup, resample, meshopt } = await im('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = await im('meshoptimizer'), sharp = rq('sharp');
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const [, , src, out] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), d = await io.read(src), R = d.getRoot();
for (const t of R.listTextures()) {
  const normal = /normal/.test(t.getName()), w = normal ? 1024 : 2048;
  t.setImage(new Uint8Array(await sharp(t.getImage()).resize({ width: w, withoutEnlargement: true }).webp({ quality: normal ? 88 : 86, smartSubsample: true }).toBuffer())).setMimeType('image/webp');
  console.log(t.getName(), t.getImage().length);
}
d.createExtension(EXTTextureWebP).setRequired(true);
await d.transform(resample({ tolerance: 2e-4 }), prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(out, d);
