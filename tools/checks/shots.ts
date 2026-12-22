/** Pictures of the game in known situations: `node tools/checks/shots.ts [name...]`. Output in .shots/ */
import { mkdirSync } from 'node:fs';
import { open } from './browser.ts';

const begin = `alon.game.begin(); alon.run(21); `;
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
  giant: `${begin} alon.game.context.observer.refresh(); alon.game.first.appear(alon.game.context.observer, alon.game.rng); { const m = alon.game.first.mesh.position, f = alon.game.player.feet; alon.game.rig.face(Math.atan2(f.x - m.x, f.z - m.z), 0.03); alon.run(9); }`,
  shadows: `${begin} alon.go(20, 100, 0.7, -0.5); alon.game.second.join(30); alon.run(1)`,
  ring: `${begin} alon.go(-222, -128, 0.65, 0.05)`,
  shadow: `${begin} alon.go(43, 24, 3.6, 0.0)`,
  letterclose: `${begin} alon.go(10.93, 121.2, 0.09, -1.35, alon.game.hills.field.height(11,121)-0.75)`,
  portrait: `${begin} alon.go(60, 122, 1.57, 0.02); { const g = alon.game, f = g.distant.figure; f.place(53, g.hills.field.height(53, 121), 121, 1.4); f.root.visible = true; f.update(0.1); }`,
  portraitwave: `${begin} alon.go(60, 122, 1.57, 0.02); { const g = alon.game, f = g.distant.figure; f.wave = 1; f.headTilt = 0.42; f.update(0.1); }`,
  figure: `${begin} alon.game.context.observer.refresh(); alon.game.distant.appear(alon.game.context.observer, 105, 200); console.info('at', JSON.stringify(alon.game.distant.position), alon.game.distant.active); { const p = alon.game.distant.position; const g = alon.game; g.rig.face(Math.atan2(11 - p.x, 122 - p.z), 0.0); g.settings.fieldOfView = 14; }`,
  sofa: `${begin} alon.go(-0.6, -1.9, 0.75, -0.3, 4.6)`,
  step: `${begin} alon.go(1.6, 12.6, 0.35, -0.55)`,
  windows: `${begin} alon.go(-7.5, 13.5, -0.55, 0.0)`,
  tv: `${begin} const b = alon.game.hills.burrow; b.television.set(true, true); alon.go(1.0, -0.1, 3.93, -0.18, 4.6); { const f = alon.game.context.televised; f.place(6.5, alon.game.hills.field.height(6.5, 19.5), 19.5, -2.6); f.root.visible = true; f.update(0.1); } alon.run(2); alon.draw(); alon.draw()`,
  tvcard: `${begin} alon.game.hills.burrow.television.set(true, false); alon.go(1.0, -0.1, 3.93, -0.18, 4.6); alon.run(2)`,
  second: `${begin} alon.game.hills.burrow.setSecondPlace(true); alon.go(5.3, -1.0, -1.6, -0.25, 4.6)`,
  letterui: `${begin} alon.game.events.emit('letter:read', { lines: ['Population: 1', '...'], id: 'first' }); alon.run(1)`,
  settings: `alon.game.leave(); alon.game.menu.go('settings')`,
  pause: `${begin} alon.game.pause()`,
  sun: `${begin} alon.go(11, 122, 3.8, 0.2)`,
};

const names = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const quality = process.argv.find((a) => a.startsWith('--quality='))?.slice(10) ?? 'high';
mkdirSync('.shots', { recursive: true });
const s = await open({ quality });
for (const name of names.length ? names : Object.keys(SHOTS)) {
  const started = Date.now();
  await s.page.evaluate(`{ alon.game.save.openingSeen = false; ${SHOTS[name]}; alon.draw(); alon.draw(); }`);
  if (/glass|letterui/.test(name)) await s.page.waitForTimeout(500);
  await s.page.screenshot({ path: `.shots/${name}.jpg`, type: 'jpeg', quality: 88 });
  console.log(name, `${Date.now() - started} ms`);
}
for (const p of new Set(s.problems)) console.log(p.slice(0, 1200));
await s.close();
process.exit(0);
