// The .glb files Blender writes -> public/models/wood.glb: one file, lighter textures, compressed.
// node pack.mjs out.glb in.glb [in.glb ...]   (needs @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp in $LIBS)
import { createRequire } from 'module';
const rq = createRequire(`${process.env.LIBS ?? process.cwd()}/`), im = async (n) => import(rq.resolve(n));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS, EXTTextureWebP } = await im('@gltf-transform/extensions'), { mergeDocuments, unpartition, prune, dedup, meshopt, weld, simplify } = await im('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await im('meshoptimizer'), sharp = (await im('sharp')).default;
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const [, , out, ...src] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), d = await io.read(src[0]);
for (const f of src.slice(1)) mergeDocuments(d, await io.read(f));
const [scene, ...more] = d.getRoot().listScenes();
for (const s of more) { for (const c of s.listChildren()) scene.addChild(c); s.dispose(); }
for (const t of d.getRoot().listTextures()) {
  const normal = /normal/.test(t.getName()), { width } = await sharp(t.getImage()).metadata();
  t.setImage(new Uint8Array(await sharp(t.getImage()).resize({ width: normal ? width / 2 : width }).webp({ quality: normal ? 86 : 84, smartSubsample: true }).toBuffer())).setMimeType('image/webp');
  console.log(t.getName(), width, t.getImage().length);
}
d.createExtension(EXTTextureWebP).setRequired(true);
await d.transform(unpartition(), prune({ keepLeaves: true }), dedup(), weld(), /* what no one can tell: a few millimetres of a house */ simplify({ simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.0004 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(out, d);
