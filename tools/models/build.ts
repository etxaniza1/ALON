/** Sculpts every model in the game and writes the GLB files: `npm run models`. */
import { writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { buildBag } from './bag.ts';
import { bakeLight } from './bake.ts';
import { buildBurrow } from './burrow.ts';
import { DEN_LIGHTS, buildDens } from './dens.ts';
import { buildDistant } from './distant.ts';
import { thin, writeGlb, type GlbNode } from './glb.ts';
import { buildHappy, buildShades } from './happy.ts';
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
if (!only || only === 'dens') {
  const { shells, furniture: sets, extras, bends, joined, anchors } = buildDens();
  // Things that move or come and go take light but do not stop it.
  const furniture = sets.map(thin), statics = [...shells, ...bends, ...furniture], others = [...extras, ...joined], every = [...statics, ...others];
  const light = await bakeLight(statics.map((n) => n.mesh), others.map((n) => n.mesh), {
    lights: DEN_LIGHTS.map((l) => ({ ...l, down: false })), terrain: false, doorZ: Infinity, reach: 16, rays: process.argv.includes('--draft') ? 16 : 72,
  });
  every.forEach((n, i) => { n.light = light[i]; });
  const collider = (n: GlbNode, error: number): GlbNode => ({ name: `collider_${n.name}`, mesh: n.mesh, error, positionOnly: true });
  writeGlb(`${OUT}/dens.glb`, [...shells, ...furniture, ...extras, ...shells.map((n) => collider(n, 0.03)), ...furniture.map((n) => collider(n, 0.03))]);
  writeGlb(`${OUT}/bends.glb`, [...bends, ...joined, ...bends.map((n) => collider(n, 0.03))]);
  writeFileSync('src/world/burrows/anchors.json', `${JSON.stringify(anchors)}\n`);
}
if (!only || only === 'happy') writeGlb(`${OUT}/happy.glb`, buildHappy());
if (!only || only === 'bag') writeGlb(`${OUT}/bag.glb`, [...buildBag(), ...buildShades()]);
