// What Blender wrote (near.py, far.py) -> one model of the game: its two pictures as WebP, and compressed. Sizes and places stay as they are.
// node pack.mjs dir/near.glb public/models/hints.glb [quality] [flat: only the colours, for what is far away]   (needs @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp in $LIBS)
import { createRequire } from 'module';
import { dirname } from 'path';
const rq = createRequire(`${process.env.LIBS ?? process.cwd()}/`), im = async (n) => import(rq.resolve(n));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS, EXTTextureWebP, EXTMeshoptCompression } = await im('@gltf-transform/extensions'), { prune, dedup, weld, weldPrimitive, simplifyPrimitive, reorder, quantize } = await im('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = await im('meshoptimizer'), sharp = (await im('sharp')).default;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const [, , src, out, quality = '88', flat] = process.argv, relief = !flat, io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), d = await io.read(src), R = d.getRoot();
const picture = async (name, q) => { const b = await sharp(`${dirname(src)}/${name}.png`).webp({ quality: q, smartSubsample: true, effort: 6 }).toBuffer(); console.log(name, b.length); return d.createTexture(name).setImage(new Uint8Array(b)).setMimeType('image/webp'); };
const m = d.createMaterial('hints').setBaseColorTexture(await picture('colour', Number(quality)));
if (relief) m.setNormalTexture(await picture('normal', Number(quality)));
for (const mesh of R.listMeshes()) for (const p of mesh.listPrimitives()) p.setMaterial(m);
// The posts of the line that are far off, with a fifth of their triangles.
const post = R.listNodes().find((n) => n.getName() === 'post');
if (post) {
  await MeshoptSimplifier.ready;
  const q = post.getMesh().listPrimitives()[0].clone(); weldPrimitive(q);
  simplifyPrimitive(q, { simplifier: MeshoptSimplifier, ratio: 0.2, error: 0.02 });
  R.listScenes()[0].addChild(d.createNode('post_far').setMesh(d.createMesh('post_far').addPrimitive(q))); console.log('post_far', q.getIndices().getCount() / 3, 'triangles');
}
d.createExtension(EXTTextureWebP).setRequired(true);
await d.transform(prune({ keepAttributes: true }), dedup(), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD_0)$/, quantizeNormal: 10, quantizeTexcoord: 14 }));
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(out, d);
