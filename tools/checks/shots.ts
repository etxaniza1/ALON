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
  doorway: `${begin} alon.go(34, -181, -0.5, 0.0)`,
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
  letterui: `${begin} alon.game.events.emit('letter:read', {}); alon.run(1)`,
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
  await s.page.screenshot({ path: `.shots/${name}.jpg`, type: 'jpeg', quality: 88 });
  console.log(name, `${Date.now() - started} ms`);
}
for (const p of new Set(s.problems)) console.log(p.slice(0, 1200));
await s.close();
process.exit(0);
