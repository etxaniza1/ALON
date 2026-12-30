// Other pictures into a .glb of the game, and nothing else in it: node swap.mjs model.glb name=picture.png...
// (needs @gltf-transform/{core,extensions}, meshoptimizer and sharp in $LIBS)
import { createRequire } from 'module';
const rq = createRequire(`${process.env.LIBS ?? process.cwd()}/`), im = async (n) => import(rq.resolve(n));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS } = await im('@gltf-transform/extensions'), { MeshoptDecoder, MeshoptEncoder } = await im('meshoptimizer'), sharp = rq('sharp');
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const [, , file, ...put] = process.argv, io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), d = await io.read(file);
for (const p of put) {
  const [name, picture] = p.split('='), t = d.getRoot().listTextures().find((k) => k.getName() === name);
  t.setImage(new Uint8Array(await sharp(picture).webp({ quality: 88, smartSubsample: true }).toBuffer())).setMimeType('image/webp');
  console.log(name, t.getImage().length);
}
await io.write(file, d);
