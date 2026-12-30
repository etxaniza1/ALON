/** Sculpts every model in the game and writes the GLB files: `npm run models`. */
import { writeFileSync } from 'node:fs';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { HOUSE } from '../../src/world/hills/houseSite.ts';
import { buildBag } from './bag.ts';
import { RAYS, bakeLight } from './bake.ts';
import { buildBurrow } from './burrow.ts';
import { buildClimb } from './climb.ts';
import { buildCorridor } from './corridor.ts';
import { thin, writeGlb, type GlbNode } from './glb.ts';
import { HOUSE_LAMPS, HOUSE_TV, buildHouse, buildMeadow } from './house.ts';
import { buildHome, softBall } from './home.ts';
import { buildLab } from './lab.ts';
import { buildLandmarks } from './landmarks.ts';
import { buildPlaces } from './places.ts';
import { chair } from './schoolThings.ts';
import { AREAS } from '../../src/world/school/layout.ts';
import { buildSchool } from './school.ts';
import { buildSearch } from './search.ts';
import { buildRift } from './rift.ts';
import { buildTrial } from './trial.ts';
import { buildShades } from './shades.ts';

await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
const only = process.argv.slice(2).find((a) => !a.startsWith('-'));
const OUT = 'public/models';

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
if (!only || only === 'house') {
  const { nodes, statics, colliders, anchors } = buildHouse(), parts = nodes.map((n) => (n.name === 'shell' ? n : thin(n)));
  const light = await bakeLight(parts.slice(0, statics).map((n) => n.mesh), parts.slice(statics).map((n) => n.mesh), {
    ground: 'lawn', doorZ: HOUSE.doorZ, reach: 11, rays: Math.round(RAYS * 1.4), house: true,
    lights: [...HOUSE_LAMPS.map((l) => ({ ...l, channel: 1, down: false })), { ...HOUSE_TV, channel: 2, down: false }],
  });
  parts.forEach((n, i) => { n.light = light[i]; });
  writeGlb(`${OUT}/house.glb`, [...parts, ...colliders, ...buildMeadow()], true);
  writeFileSync('src/world/hills/houseAnchors.json', `${JSON.stringify(anchors, null, 2)}\n`);
}
if (!only || only === 'corridor') {
  const { shells, sets, moving, solids, twice, gate, lights } = buildCorridor(), [walls, things] = twice as [GlbNode, GlbNode];
  const statics = [...shells, walls, ...sets.map(thin), thin(things)], every = [...statics, ...moving.map(thin), thin(gate)];
  const light = await bakeLight(statics.map((n) => n.mesh), every.slice(statics.length).map((n) => n.mesh), { lights, ground: 'none', doorZ: Infinity, reach: 16, rays: process.argv.includes('--draft') ? 16 : 72 });
  every.forEach((n, i) => { n.light = light[i]; });
  const collider = (n: GlbNode): GlbNode => ({ name: `collider_${n.name}`, mesh: n.mesh, error: 0.03, positionOnly: true });
  const near = every.filter((n) => n.name.startsWith('twice') || n.name === 'gate'), far = every.filter((n) => !near.includes(n));
  writeGlb(`${OUT}/gate.glb`, [...near, ...near.slice(0, 2).map(collider)]);
  writeGlb(`${OUT}/corridor.glb`, [...far, ...far.filter((n) => /shell/.test(n.name)).map(collider), ...solids.map((n) => ({ ...n, name: `collider_${n.name}`, error: 0, positionOnly: true }))], true);
}
if (!only || only === 'school') {
  const { statics, moving, solids, lights } = buildSchool(), still = statics.map((n) => (n.error ? thin(n) : n)), every = [...still, ...moving.map((n) => (n.error ? thin(n) : n))];
  const light = await bakeLight(still.map((n) => n.mesh), every.slice(still.length).map((n) => n.mesh), { lights, ground: 'none', doorZ: Infinity, reach: 16, rays: process.argv.includes('--draft') ? 16 : 72, yard: AREAS.yard });
  every.forEach((n, i) => { n.light = light[i]; });
  writeGlb(`${OUT}/school.glb`, [...every, ...solids.map((n) => ({ ...n, name: `collider_${n.name}`, error: 0, positionOnly: true }))], true);
}
if (!only || only === 'lab') {
  const { statics, moving, solids, lights } = buildLab(), slim = (n: GlbNode): GlbNode => (n.error ? thin(n) : n), still = statics.map(slim), every = [...still, ...moving.map(slim)];
  const light = await bakeLight(still.map((n) => n.mesh), every.slice(still.length).map((n) => n.mesh), { lights, ground: 'none', doorZ: Infinity, reach: 16, rays: process.argv.includes('--draft') ? 16 : 72 });
  every.forEach((n, i) => { n.light = light[i]; });
  writeGlb(`${OUT}/lab.glb`, [...every, ...buildClimb(), ...solids.map((n) => ({ ...n, name: `collider_${n.name}`, error: 0, positionOnly: true }))], true);
}
if (!only || only === 'search') {
  const { statics, moving, solids, lights } = buildSearch(), slim = (n: GlbNode): GlbNode => (n.error ? thin(n) : n), still = statics.map(slim), every = [...still, ...moving.map(slim)];
  const light = await bakeLight(still.map((n) => n.mesh), every.slice(still.length).map((n) => n.mesh), { lights, ground: 'none', doorZ: Infinity, reach: 22, rays: process.argv.includes('--draft') ? 16 : 72 });
  every.forEach((n, i) => { n.light = light[i]; });
  writeGlb(`${OUT}/search.glb`, [...every, ...solids.map((n) => ({ ...n, name: `collider_${n.name}`, error: 0, positionOnly: true }))], true);
}
if (!only || only === 'home') {
  const { statics, moving, solids, lights } = buildHome(), slim = (n: GlbNode): GlbNode => (n.error ? thin(n) : n), still = statics.map(slim), every = [...still, ...moving.map(slim)];
  const light = await bakeLight(still.map((n) => n.mesh), every.slice(still.length).map((n) => n.mesh), { lights, ground: 'none', doorZ: Infinity, reach: 16, rays: process.argv.includes('--draft') ? 16 : 72 });
  every.forEach((n, i) => { n.light = light[i]; });
  writeGlb(`${OUT}/home.glb`, [...every, ...solids.map((n) => ({ ...n, name: `collider_${n.name}`, error: 0, positionOnly: true }))], true);
}
if (!only || only === 'trial') {
  const { statics, moving, solids, lights } = buildTrial(), slim = (n: GlbNode): GlbNode => (n.error ? thin(n) : n), still = statics.map(slim), every = [...still, ...moving.map(slim)];
  const light = await bakeLight(still.map((n) => n.mesh), every.slice(still.length).map((n) => n.mesh), { lights, ground: 'none', doorZ: Infinity, reach: 20, rays: process.argv.includes('--draft') ? 16 : 72 });
  every.forEach((n, i) => { n.light = light[i]; });
  writeGlb(`${OUT}/trial.glb`, [...every, ...solids.map((n) => ({ ...n, name: `collider_${n.name}`, error: 0, positionOnly: true }))], true);
}
if (!only || only === 'rift') {
  const { statics, moving, solids, lights } = buildRift(), slim = (n: GlbNode): GlbNode => (n.error ? thin(n) : n), still = statics.map(slim), every = [...still, ...moving.map(slim)];
  const light = await bakeLight(still.map((n) => n.mesh), every.slice(still.length).map((n) => n.mesh), { lights, ground: 'none', doorZ: Infinity, reach: 20, rays: process.argv.includes('--draft') ? 16 : 72 });
  every.forEach((n, i) => { n.light = light[i]; });
  writeGlb(`${OUT}/rift.glb`, [...every, ...solids.map((n) => ({ ...n, name: `collider_${n.name}`, error: 0, positionOnly: true }))], true);
}
if (!only || only === 'bag') writeGlb(`${OUT}/bag.glb`, [...buildBag(), ...buildShades(), { name: 'school_chair', mesh: chair, error: 0.001 }, { name: 'soft_ball', mesh: softBall }], 32768);
