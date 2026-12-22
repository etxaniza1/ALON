/** Sculpts every model in the game and writes the GLB files: `npm run models`. */
import { writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { bakeLight } from './bake.ts';
import { buildBurrow } from './burrow.ts';
import { buildDistant } from './distant.ts';
import { writeGlb, type GlbNode } from './glb.ts';
import { buildLandmarks } from './landmarks.ts';
import { buildPlaces } from './places.ts';

await MeshoptSimplifier.ready;
const only = process.argv.slice(2).find((a) => !a.startsWith('-'));
const OUT = 'public/models';

if (!only || only === 'distant') writeGlb(`${OUT}/distant.glb`, buildDistant());
if (!only || only === 'landmarks') writeGlb(`${OUT}/landmarks.glb`, buildLandmarks());
if (!only || only === 'places') writeGlb(`${OUT}/places.glb`, buildPlaces());
if (!only || only === 'burrow') {
  const { nodes, anchors } = buildBurrow();
  const statics = nodes.slice(0, 3), extras = nodes.slice(3);
  const light = await bakeLight(statics.map((n) => n.mesh), extras.map((n) => n.mesh));
  nodes.forEach((n, i) => { n.light = light[i]; });
  const colliders: GlbNode[] = [
    { name: 'collider_shell', mesh: nodes[0]!.mesh, error: 0.03, positionOnly: true },
    { name: 'collider_furniture', mesh: nodes[1]!.mesh, error: 0.03, positionOnly: true },
    { name: 'collider_fittings', mesh: nodes[2]!.mesh, error: 0.04, positionOnly: true },
  ];
  writeGlb(`${OUT}/burrow.glb`, [...nodes, ...colliders]);
  writeFileSync('src/world/hills/burrowAnchors.json', `${JSON.stringify(anchors, null, 2)}\n`);
}
