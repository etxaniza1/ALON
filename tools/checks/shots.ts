/** Pictures of the game in known situations: `node tools/checks/shots.ts [name...]`. Output in .shots/ */
import { mkdirSync } from 'node:fs';
import { open } from './browser.ts';

const begin = `alon.game.begin(); alon.run(21); `;
const den = (x: number, z: number, yaw: number, pitch = 0, more = ''): string => `${begin} await alon.below(); alon.den(${x}, ${z}, ${yaw}, ${pitch}); alon.game.director.quietUntil = 1e9; ${more} alon.run(1.2)`;
const SHOTS: Record<string, string> = {
  title: `alon.run(2)`,
  lying: `alon.game.begin(); alon.run(9)`,
  sitting: `alon.game.begin(); alon.run(13)`,
  letter: `alon.game.begin(); alon.run(18)`,
  standing: begin,
  hills: `${begin} alon.go(11, 122, 2.4, 0.02)`,
  grass: `${begin} alon.go(40, 90, 1.2, -0.25)`,
  porch: `${begin} alon.go(4, 24, 0.17, 0.02)`,
  door: `${begin} alon.go(0, 11.6, 0, -0.05)`,
  entry: `${begin} alon.game.hills.burrow.frontDoor.set(1); alon.go(0, 7.6, 0, -0.25, 6)`,
  living: `${begin} alon.game.hills.burrow.frontDoor.set(1); alon.go(0.2, 2.9, 0.12, -0.12, 4.6)`,
  livingback: `${begin} alon.game.hills.burrow.frontDoor.set(1); alon.go(-1.9, -3.2, 3.9, -0.05, 4.6)`,
  kitchen: `${begin} alon.go(5.2, -1.2, -1.75, -0.2, 4.6)`,
  bedroom: `${begin} alon.go(-5.6, -1.7, 1.25, -0.2, 4.6)`,
  hall: `${begin} alon.go(0, -4.6, 0, -0.1, 4.6)`,
  smalldoor: `${begin} alon.go(0, -7.6, 0, -0.35, 4.6)`,
  smallopen: `${begin} alon.game.hills.burrow.smallDoor.set(1); alon.go(0, -7.9, 0, -0.35, 4.6)`,
  nook: `${begin} alon.game.hills.burrow.smallDoor.set(1); alon.game.input.crouch = true; alon.go(0.1, -9.9, 0, -0.1, 4.6); alon.run(1); alon.game.input.crouch = false`,
  nookback: `${begin} alon.game.hills.burrow.smallDoor.set(1); alon.game.input.crouch = true; alon.go(0.2, -10.8, 3.14, 0, 4.6); alon.run(1); alon.game.input.crouch = false`,
  bathroom: `${begin} alon.go(-1.7, -7.5, 1.3, -0.2, 4.6)`,
  swing: `${begin} alon.go(96, 60, -0.8, 0.02)`,
  slide: `${begin} alon.go(-126, 42, 0.75, 0.0)`,
  trees: `${begin} alon.go(36, 46, -0.75, 0.05)`,
  far: `${begin} alon.go(-9, 40, 0.9, 0.03)`,
  bigtree: `${begin} alon.go(-46, 132, 0.75, 0.12)`,
  pond: `${begin} alon.go(74, 112, 0.1, -0.12)`,
  sand: `${begin} alon.game.hills.places.pond.setPrints(true); alon.go(62.8, 99.5, -2.6, -0.7)`,
  reflection: `${begin} alon.go(74, 108, 0, -0.12); alon.game.context.observer.refresh(); alon.game.second.reflect(alon.game.context.observer, { x: 74, z: 92 }, 14.5, 60); alon.run(4)`,
  park: `${begin} alon.go(98, 66, -0.25, -0.05)`,
  bus: `${begin} alon.go(-83, 17, 0.42, -0.04)`,
  yellow: `${begin} alon.go(-121, -48, 0.42, 0.02)`,
  yellowin: `${begin} alon.game.hills.places.yellow.door.set(1); alon.go(-126.6, -59.8, 0.35, -0.12); alon.run(0.5)`,
  yellowback: `${begin} alon.game.hills.places.yellow.wardrobe.set(1); alon.go(-126.4, -62.8, 1.0, -0.2)`,
  tunnel: `${begin} alon.go(103, -6, 0.2, 0.05)`,
  tunnelin: `${begin} alon.go(98, -19, 0, 0)`,
  tower: `${begin} alon.go(-18, -78, 0.5, 0.2)`,
  towertop: `${begin} const p = alon.game.hills.places.stage.stations.get('binoculars').o.exit; alon.go(p.x + 1, p.z, 1.4, -0.12, p.y + 0.05)`,
  glass: `${begin} alon.game.events.emit('station:taken', { id: 'binoculars' }); alon.game.rig.face(1.14, -0.02); alon.run(1)`,
  fieldtv: `${begin} alon.go(-19, 84, 0.2, -0.2)`,
  fieldtvon: `${begin} alon.go(-19.6, 82.6, 0.2, -0.35); alon.game.hills.places.television.set(true, true); alon.run(2); alon.draw(); alon.draw()`,
  fieldtvclose: `${begin} alon.go(-20.08, 81.2, 0, -0.1, alon.game.hills.field.height(-20, 81) - 0.75); alon.game.hills.places.television.set(true, true); alon.run(2); alon.draw(); alon.draw()`,
  prints: `${begin} const w = alon.game.hills.places.pond; w.setPrints(true); alon.go(w.printsAt.x - 1.5, w.printsAt.z + 0.7, -2.0 + 3.14159, -0.6); alon.run(0.1); alon.game.rig.face(-1.13, -0.55)`,
  note: `${begin} alon.game.hills.places.yellow.wardrobe.set(1); alon.go(-130, -63.4, 0.3, -0.8)`,
  whitedoor: `${begin} alon.go(50, -118, 0.4, 0.08)`,
  flowers: `${begin} alon.go(140, 133, 0, -0.12)`,
  circle: `${begin} alon.go(-166, 121, 0.9, -0.1)`,
  spread: `${begin} alon.game.hills.places.flowers.setSpread(6); for (let i = 0; i < 6; i++) alon.game.hills.places.chairs.spread(6, null); alon.go(0, 32, 0, -0.05)`,
  shadows: `${begin} alon.go(20, 100, 0.7, -0.5); alon.game.second.join(30); alon.run(1)`,
  ring: `${begin} alon.go(-222, -128, 0.65, 0.05)`,
  shadow: `${begin} alon.go(43, 24, 3.6, 0.0)`,
  letterclose: `${begin} alon.go(10.93, 121.2, 0.09, -1.35, alon.game.hills.field.height(11,121)-0.75)`,
  ...Object.fromEntries(([['animal', 9, 1.2], ['namer', 6, 0.35], ['namerpoint', 7, 0.35]] as const).map(([n, d, y]) => [`near_${n}`, `${begin} alon.go(60, 122, 1.57, 0.06); { const g = alon.game, w = g[${JSON.stringify(n.replace('point', ''))}], b = w.creature, x = 60 - ${d}; b.place(x, g.hills.field.height(x, 122), 122, ${y}); b.play(${JSON.stringify(n === 'namerpoint' ? 'point' : n === 'namer' ? 'stand' : 'walk')}, { fade: 0, from: 0.25 }); b.settle(); b.root.visible = true; }`])),
  near_clay: `${begin} alon.go(60, 122, 1.57, -0.05); { const g = alon.game, h = (x, z) => g.hills.field.height(x, z); [[56, 121, 1.2, null], [54.6, 123.6, 2.2, null], [55, 125.4, 0.4, 0.4]].forEach(([x, z, yaw, s]) => g.clay.put({ x, y: h(x, z), z, yaw, seat: s && h(x, z) + s })); alon.run(1); }`,
  far_animal: `${begin} alon.game.context.observer.refresh(); alon.game.animal.appear(alon.game.context.observer, 95, 160); { const p = alon.game.animal.position, f = alon.game.player.feet; alon.game.rig.face(Math.atan2(f.x - p.x, f.z - p.z), 0.02); } alon.run(1)`,
  holder: `${begin} alon.game.context.observer.refresh(); alon.game.first.appear(alon.game.context.observer, alon.game.rng); { const m = alon.game.first.mesh.position, f = alon.game.player.feet; alon.game.rig.face(Math.atan2(f.x - m.x, f.z - m.z), 0.06); } alon.run(8)`,
  den_sleeper: den(12.4, 70.4, 1.5, 0.12), den_sleeper2: den(5.4, 73.4, 0.9, 0.18),
  den_rows: den(-20.4, -25.6, -1.57, -0.05, 'alon.game.burrows.setStage(true); alon.game.burrows.setAudience(true); alon.run(3);'), den_watcher: den(-6.8, -13.4, 1.45, -0.1, 'alon.game.burrows.setWatcher(true); alon.game.burrows.screens.slice(1).forEach((t) => t.set(true, false));'),
  den_mender: den(0, 3.6, 0, 0, "{ const h = alon.game.mender; h.arrive('visit', 0, -0.6, 0.1); h.patience = 60; } alon.run(1);"), ...Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`den_mends${i}`, den(3, -7.5, 0, 0, `{ const h = alon.game.mender, rng = h.rng; h.dismiss(); { let k = ${i * 7919 + 1}; h.rng = () => ((k = (k * 48271) % 2147483647) / 2147483647); } h.mend({ eye: { x: 3, y: -198, z: -7.5 }, sees: () => false }); h.rng = rng; alon.game.mender.time = 0; const p = h.body.root.position, y = h.body.root.rotation.y; h.body.update(3); h.update = () => {}; alon.den(p.x - Math.sin(y - 0.5) * 1.5, p.z - Math.cos(y - 0.5) * 1.5, y - 0.5 + Math.PI, 0); alon.run(0.1); alon.draw(); setTimeout(() => delete h.update, 1500); }`)])),
  sofa: `${begin} alon.go(-0.6, -1.9, 0.75, -0.3, 4.6)`,
  step: `${begin} alon.go(1.6, 12.6, 0.35, -0.55)`,
  windows: `${begin} alon.go(-7.5, 13.5, -0.55, 0.0)`,
  tv: `${begin} const b = alon.game.hills.burrow; b.television.set(true, true); alon.go(1.0, -0.1, 3.93, -0.18, 4.6); { const f = alon.game.context.televised; f.place(6.5, alon.game.hills.field.height(6.5, 19.5), 19.5, -2.6); f.root.visible = true; f.update(0.1); } alon.run(2); alon.draw(); alon.draw()`,
  tvcard: `${begin} alon.game.hills.burrow.television.set(true, false); alon.go(1.0, -0.1, 3.93, -0.18, 4.6); alon.run(2)`,
  second: `${begin} alon.game.hills.burrow.setSecondPlace(true); alon.go(5.3, -1.0, -1.6, -0.25, 4.6)`,
  letterui: `${begin} alon.game.events.emit('letter:read', { lines: ['Population: 1', '...'], id: 'first' }); alon.run(1)`,
  settings: `alon.game.leave(); alon.game.menu.go('settings')`,
  pause: `${begin} alon.game.pause()`,
  den_parlour: den(0, 4.3, 0, -0.08), den_parlour2: den(3.6, -2.6, 2.4, -0.1), den_kitchen: den(9.6, -0.6, -1.3, -0.1), den_beds: den(-9.4, -1, 1.5, -0.12), den_hub: den(0, -10, 0, 0),
  den_sets: den(-7.2, -13.6, 1.5, -0.1, 'alon.game.burrows.screens.slice(1).forEach((t) => t.set(true, false));'), den_shop: den(7.6, -13.4, -1.6, -0.1), den_garden: den(0, -19, 0, 0.02), den_portraits: den(18.4, -18.6, -2.1, 0),
  den_studio: den(-13.4, -25.6, 1.57, 0.02, 'alon.game.burrows.setStage(true); alon.run(4);'), den_studiodark: den(-13.4, -25.6, 1.57, 0.02), den_bare: den(16.6, -29.8, 0.9, 0), den_vast: den(12.6, 70.3, 1.57, 0.12), den_way: den(0, 6.4, 2.6, 0), den_bend: den(6.4, 8.6, 2.9, 0),
  den_sill: den(0, -8.8, 0, -0.75), den_vast2: den(5.2, 70, 0, 0), den_vast3: den(5.2, 76, 0, 0.1), den_bend2: den(4.6, 8.5, -1.57, 0), den_bend3: den(6.5, 10.4, 0, 0),
  ...Object.fromEntries(['torch', 'binoculars', 'camera', 'radio', 'music', 'mirror', 'eraser'].flatMap((t) => [[`tool_${t}`, `${begin} alon.go(20, 100, 0.7, -0.05); alon.game.tools.take('${t}'); alon.run(1)`], [`use_${t}`, den(0, 4.3, 0, -0.08, `alon.game.tools.take('${t}'); alon.run(1); alon.game.tools.use(); alon.run(${t === 'camera' ? 6 : 0.6});`)]])),
  gate: `${begin} await alon.below(); alon.go(97.8, -25.6, 0.75, -0.1); alon.run(1)`, gateopen: `${begin} await alon.below(); alon.go(97.6, -28, 1.57, 0); alon.game.bends.gate.set(1); alon.run(1)`,
  den_counter: den(10.9, -13.5, 3.14, -0.5, "alon.game.tools.take('radio'); alon.game.tools.lose(); alon.game.tools.take('torch'); alon.game.tools.lose(); alon.game.tools.take('camera'); alon.game.tools.lose(); alon.game.tools.take('eraser'); alon.game.tools.lose();"),
  den_bed: den(-11.6, -3, 2.4, -0.2, "alon.game.burrows.setExtraBed(true);"), den_moved: den(3.4, 1.4, 1.2, -0.12, "alon.game.burrows.setMoved(true);"), den_dolls: den(10.4, -14.4, 2.0, -0.05, "alon.game.burrows.setDolls(true);"),
  den_view: den(2.4, -2.4, 2.4, 0, "alon.game.burrows.light.view.value = 1;"), den_view3: den(9.6, -0.6, -1.9, 0, "alon.game.burrows.light.view.value = 3;"), den_visitor: den(21.2, -20.4, -0.6, 0, "alon.game.burrows.portraits.forEach((p, i) => p.setVisitor(i % 4));"), den_visitor2: den(21.2, -20.4, -2.2, 0, "alon.game.burrows.portraits.forEach((p, i) => p.setVisitor(i % 4));"),
  den_torch: den(13.6, -29.6, 0, -0.05, "alon.game.tools.take('torch'); alon.run(0.8); alon.game.tools.use();"), den_flowers: den(0, 4.2, 0, -0.2, "Object.assign(alon.game.contamination.levels, { chairs: 6, flowers: 6 }); alon.game.burrows.spread(alon.game.contamination.levels, null);"), den_grass: den(0, -19.4, 0.4, -0.15, "Object.assign(alon.game.contamination.levels, { chairs: 6, flowers: 6 }); alon.game.burrows.spread(alon.game.contamination.levels, null);"),
  den_feed: den(-0.8, -0.8, 0.785, -0.05, "{ const b = alon.game.burrows, tv = b.screens[0], h = b.televised; tv.set(true, true); h.root.position.set(0.8, 0, 0.6); h.root.rotation.y = 3.9; h.root.visible = true; h.settle(); h.update(0); } alon.run(1); alon.draw(); alon.draw();"),
  film: `${begin} await alon.below(); alon.den(-20.6, -25.5, -1.57, 0.02); alon.game.tools.take('camera'); alon.run(0.8); alon.game.tools.use(); alon.run(8)`,
  hatch: `${begin} await alon.below(); alon.game.hills.burrow.smallDoor.set(1); alon.game.input.crouch = true; alon.go(-0.4, -10.6, -1.57, 0, 4.6); alon.run(1); alon.game.input.crouch = false`,
  hole: `${begin} await alon.below(); alon.go(96.6, -28, 1.57, 0.7); alon.game.bends.gate.set(1); alon.run(1)`, hole2: `${begin} await alon.below(); alon.go(95.2, -28, 1.57, 0.5); alon.game.bends.gate.set(1); alon.run(0.1)`, hole3: `${begin} await alon.below(); alon.go(94, -28, -1.57, 0.3); alon.game.bends.gate.set(1); alon.run(0.1)`,
  doorfront: `${begin} alon.game.hills.burrow.frontDoor.set(1); alon.go(0.35, 6.4, 3.3, 0, 6)`, dooroutside: `${begin} alon.game.hills.burrow.frontDoor.set(1); alon.go(0.5, 10.6, 0.15, 0)`,
  doorbed: `${begin} alon.game.hills.burrow.bedroomDoor.set(1); alon.go(-3.3, -1.9, 1.5, 0, 4.6)`, dooryellow: `${begin} alon.game.hills.places.yellow.door.set(1); alon.go(-85.6, 9.6, 0.1, 0)`,
  sun: `${begin} alon.go(11, 122, 3.8, 0.2)`,
};

const names = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const quality = process.argv.find((a) => a.startsWith('--quality='))?.slice(10) ?? 'high';
mkdirSync('.shots', { recursive: true });
const s = await open({ quality });
for (const name of names.length ? names : Object.keys(SHOTS)) {
  const started = Date.now();
  await s.page.evaluate(`(async () => { alon.game.save.openingSeen = false; ${SHOTS[name]}; alon.draw(); alon.draw(); })()`);
  if (/glass|letterui/.test(name)) await s.page.waitForTimeout(500);
  await s.page.screenshot({ path: `.shots/${name}.jpg`, type: 'jpeg', quality: 88 });
  console.log(name, `${Date.now() - started} ms`);
}
for (const p of new Set(s.problems)) console.log(p.slice(0, 1200));
await s.close();
process.exit(0);
