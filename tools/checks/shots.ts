/** Pictures of the game in known situations: `node tools/checks/shots.ts [name...]`. Output in .shots/ */
import { mkdirSync } from 'node:fs';
import { MESSAGES, type MessageSpec } from '../../src/config/messages.ts';
import { open } from './browser.ts';

const begin = `alon.game.begin(); alon.run(21); `;
const den = (x: number, z: number, yaw: number, pitch = 0, more = ''): string => `${begin} await alon.below(); alon.den(${x}, ${z}, ${yaw}, ${pitch}); alon.game.director.quietUntil = 1e9; ${more} alon.run(1.2)`;
const SHOTS: Record<string, string> = {
  title: `alon.run(2)`,
  wake11: `alon.game.begin(); alon.run(11.4)`, wake15: `alon.game.begin(); alon.run(15.2)`, wake16: `alon.game.begin(); alon.run(16.6)`,
  body: `${begin} alon.go(20, 100, 0.7, -0.75); alon.run(0.6)`, bodydown: `${begin} alon.go(20, 100, 0.7, -1.5); alon.run(0.6)`,
  bodywalk: `${begin} alon.go(20, 100, 0.7, -0.95); alon.game.input.moveY = 1; alon.run(1.5)`, bodyrun: `${begin} alon.go(20, 100, 0.7, -0.8); alon.game.input.moveY = 1; alon.game.input.run = true; alon.run(2.1)`,
  bodyside: `${begin} alon.go(20, 100, 0.7, -1.0); alon.game.input.moveX = 1; alon.run(1.5)`, bodycrouch: `${begin} alon.go(20, 100, 0.7, -0.9); alon.game.input.crouch = true; alon.run(1.5)`, bodycreep: `${begin} alon.go(20, 100, 0.7, -0.9); alon.game.input.crouch = true; alon.game.input.moveY = 1; alon.run(1.5)`,
  bodyjump: `${begin} alon.go(20, 100, 0.7, -0.9); alon.game.input.pressJump(); alon.run(0.35)`, bodysofa: `${begin} alon.game.events.emit('station:taken', { id: 'sofa' }); alon.run(1.5); alon.game.rig.face(0, -0.8); alon.run(0.3)`,
  bodylow: `${begin} alon.go(20, 100, 0.7, -1.35); alon.game.input.crouch = true; alon.run(1.5)`, bodyread: `${begin} alon.go(20, 100, 0.7, -0.9); alon.game.mode = 'reading'; alon.run(1)`, bodyreach: `${begin} alon.go(20, 100, 0.7, -0.45); alon.game.body.reach(); alon.run(0.45)`, bodyden: den(0, 4.3, 0, -1.1), bodytorch: den(13.6, -29.6, 0, -1.1, "alon.game.tools.take('torch'); alon.run(0.8); alon.game.tools.use();"),
  bodyindoors: `${begin} alon.go(-1.6, 2.4, 0.4, -0.95, 6.25); alon.run(0.5)`, bodyshadow: `${begin} alon.go(20, 100, 3.8, -0.45); alon.game.input.moveY = 1; alon.run(1.5)`,
  saywhere: `alon.game.begin(); alon.run(14); alon.draw()`, sayletter: `${begin} alon.game.hills.letter.use(); alon.run(6); alon.draw()`, basin: `${begin} alon.go(2.9, -2.9, 0, -0.02, 6.25); alon.run(0.6); alon.draw()`, basinside: `${begin} alon.go(3.5, -2.3, 0.45, 0, 6.25); alon.run(0.6); alon.draw()`, handmirror: `${begin} alon.go(20, 100, 0.7, -0.05); alon.game.tools.take('mirror'); alon.run(1); alon.game.tools.use(); alon.run(1); alon.draw()`,
  // From outside, which nobody in the game ever is.
  ...Object.fromEntries((Object.entries({ stand: '', walk: 'i.moveY = 1;', run: 'i.moveY = 1; i.run = true;', side: 'i.moveX = 1;', back: 'i.moveY = -1;', crouch: 'i.crouch = true;', jump: 'i.pressJump();' }) as [string, string][]).map(([n, keys]) => [`zen_${n}`, `${begin} alon.go(20, 100, 3.9, 0); { const i = alon.game.input; ${keys} } alon.run(${n === 'jump' ? 0.3 : 1.6}); { const c = alon.game.renderer.camera, y = alon.game.rig.yaw, r = alon.game.renderer.render.bind(alon.game.renderer); alon.game.renderer.render = () => { const p = alon.game.player.position; c.layers.enable(6); c.position.set(p.x - Math.sin(y + 0.8) * 2.6, p.y + 1.1, p.z - Math.cos(y + 0.8) * 2.6); c.lookAt(p.x, p.y + 0.9, p.z); c.updateMatrixWorld(); r(); c.layers.disable(6); }; }`])),
  lying: `alon.game.begin(); alon.run(9)`,
  sitting: `alon.game.begin(); alon.run(13)`,
  letter: `alon.game.begin(); alon.run(18)`,
  standing: begin,
  hills: `${begin} alon.go(11, 122, 2.4, 0.02)`,
  house: `${begin} alon.go(3, 22, 0.13, 0.04)`,
  near: `${begin} alon.go(-7, 13, -0.55, 0.1)`,
  side: `${begin} alon.go(15, 9, 1.05, 0.06)`,
  behind: `${begin} alon.go(-11, -13, 3.85, 0.08)`,
  door: `${begin} alon.go(0, 7.2, 0, -0.05)`,
  dooropen: `${begin} alon.game.hills.house.frontDoor.set(1); alon.go(0.1, 6.2, 0, -0.05)`,
  living: `${begin} alon.go(0.75, 3.3, 1.0, -0.12, 6.25)`,
  livingback: `${begin} alon.go(-4.6, 0.3, -2.5, -0.1, 6.25)`,
  sofa: `${begin} alon.game.events.emit('station:taken', { id: 'sofa' }); alon.run(1)`,
  kitchen: `${begin} alon.go(0.9, 1.6, -1.57, -0.12, 6.25)`,
  kitchenin: `${begin} alon.go(1.9, 3.5, -0.85, -0.2, 6.25)`,
  hall: `${begin} alon.go(0.05, 0.2, 0, -0.08, 6.25)`,
  pictures: `${begin} alon.go(0.3, -2.5, 1.2, 0, 6.25)`,
  bedroom: `${begin} alon.go(-1.1, -1.1, 0.85, -0.2, 6.25)`,
  bedroomback: `${begin} alon.go(-4.6, -1.2, -0.85, -0.2, 6.25)`,
  note: `${begin} alon.go(-3.3, -4, 0.35, -0.9, 6.25)`,
  bathroom: `${begin} alon.go(1.2, -1.1, -1.0, -0.2, 6.25)`,
  smalldoor: `${begin} alon.go(0, -3.6, -0.75, -0.1, 6.25)`,
  stairs: `${begin} alon.game.hills.house.smallDoor.set(1); alon.go(0.6, -4.45, -1.57, -0.45, 6.25)`,
  stairsup: `${begin} alon.game.hills.house.smallDoor.set(1); alon.go(4.8, -4.4, 1.57, 0.5, 3.55)`,
  cellar: `${begin} alon.go(4.8, -3.2, 2.4, -0.12, 3.55)`,
  cellarwest: `${begin} await alon.below(); alon.go(4.3, -0.4, 1.75, -0.08, 3.55)`,
  cellareast: `${begin} await alon.below(); alon.go(0.9, -0.6, -1.35, -0.12, 3.55)`,
  gate: `${begin} await alon.below(); alon.go(2.2, -1.3, 1.57, -0.05, 3.55); alon.game.bends.gate.set(1); alon.run(0.5)`,
  hatch: `${begin} await alon.below(); alon.game.bends.hatch.set(1); alon.go(3.6, -1.6, -1.57, -0.4, 3.55); alon.run(0.5)`,
  hatchin: `${begin} await alon.below(); alon.game.bends.hatch.set(1); alon.game.input.crouch = true; alon.go(6.6, -1.6, 1.57, 0, 3.55); alon.run(1); alon.game.input.crouch = false`,
  gatein: `${begin} await alon.below(); alon.game.bends.gate.set(1); alon.go(-2.6, -1.3, -1.57, 0, 3.55); alon.run(0.5)`,
  far: `${begin} alon.go(-60, 40, -0.95, 0.03)`,
  tv: `${begin} alon.game.hills.house.television.set(true, true); alon.go(-3.3, 2.1, 0, -0.18, 6.25); alon.run(2); alon.draw(); alon.draw()`,
  second: `${begin} alon.game.hills.house.setSecondPlace(true); alon.go(1.9, 3.5, -0.85, -0.2, 6.25)`,
  grass: `${begin} alon.go(40, 90, 1.2, -0.25)`,
  shadows: `${begin} alon.go(20, 100, 0.7, -0.5); alon.game.second.join(30); alon.run(1)`,
  letterclose: `${begin} alon.go(10.93, 121.2, 0.09, -1.35, alon.game.hills.field.height(11,121)-0.75)`,
  den_sleeper: den(12.4, 70.4, 1.5, 0.12), den_sleeper2: den(5.4, 73.4, 0.9, 0.18),
  letterui: `${begin} alon.game.events.emit('letter:read', { lines: ['Population: 1', '...'], id: 'first' }); alon.run(1)`,
  settings: `alon.game.leave(); alon.game.menu.go('settings')`,
  pause: `${begin} alon.game.pause()`,
  den_parlour: den(0, 4.3, 0, -0.08), den_parlour2: den(3.6, -2.6, 2.4, -0.1), den_kitchen: den(9.6, -0.6, -1.3, -0.1), den_beds: den(-9.4, -1, 1.5, -0.12), den_hub: den(0, -10, 0, 0),
  den_sets: den(-7.2, -13.6, 1.5, -0.1, 'alon.game.burrows.screens.slice(1).forEach((t) => t.set(true, false));'), den_shop: den(7.6, -13.4, -1.6, -0.1), den_garden: den(0, -19, 0, 0.02), den_portraits: den(18.4, -18.6, -2.1, 0),
  den_studio: den(-13.4, -25.6, 1.57, 0.02, 'alon.game.burrows.setStage(true); alon.run(4);'), den_studiodark: den(-13.4, -25.6, 1.57, 0.02), den_bare: den(16.6, -29.8, 0.9, 0), den_vast: den(12.6, 70.3, 1.57, 0.12), den_way: den(0, 6.4, 2.6, 0), den_bend: den(6.4, 8.6, 2.9, 0),
  den_sill: den(0, -8.8, 0, -0.75), den_vast2: den(5.2, 70, 0, 0), den_vast3: den(5.2, 76, 0, 0.1), den_bend2: den(4.6, 8.5, -1.57, 0), den_bend3: den(6.5, 10.4, 0, 0),
  ...Object.fromEntries(['torch', 'binoculars', 'camera', 'radio', 'music', 'mirror', 'eraser'].flatMap((t) => [[`tool_${t}`, `${begin} alon.go(20, 100, 0.7, -0.05); alon.game.tools.take('${t}'); alon.run(1)`], [`use_${t}`, den(0, 4.3, 0, -0.08, `alon.game.tools.take('${t}'); alon.run(1); alon.game.tools.use(); alon.run(${t === 'camera' ? 6 : 0.6});`)]])),
  den_bed: den(-11.6, -3, 2.4, -0.2, "alon.game.burrows.setExtraBed(true);"), den_moved: den(3.4, 1.4, 1.2, -0.12, "alon.game.burrows.setMoved(true);"), den_dolls: den(10.4, -14.4, 2.0, -0.05, "alon.game.burrows.setDolls(true);"),
  den_view: den(2.4, -2.4, 2.4, 0, "alon.game.burrows.light.view.value = 1;"), den_view3: den(9.6, -0.6, -1.9, 0, "alon.game.burrows.light.view.value = 3;"), den_visitor: den(21.2, -20.4, -0.6, 0, "alon.game.burrows.portraits.forEach((p, i) => p.setVisitor(i % 4));"), den_visitor2: den(21.2, -20.4, -2.2, 0, "alon.game.burrows.portraits.forEach((p, i) => p.setVisitor(i % 4));"),
  den_torch: den(13.6, -29.6, 0, -0.05, "alon.game.tools.take('torch'); alon.run(0.8); alon.game.tools.use();"), den_flowers: den(0, 4.2, 0, -0.2, "Object.assign(alon.game.contamination.levels, { chairs: 6, flowers: 6 }); alon.game.burrows.spread(alon.game.contamination.levels, null);"), den_grass: den(0, -19.4, 0.4, -0.15, "Object.assign(alon.game.contamination.levels, { chairs: 6, flowers: 6 }); alon.game.burrows.spread(alon.game.contamination.levels, null);"),
  den_feed: den(-1.75, -1.75, 0.785, -0.25, "{ const b = alon.game.burrows; b.screens[0].set(true, true); b.televised.visible = true; } alon.run(1); alon.draw(); alon.draw();"),
  film: `${begin} await alon.below(); alon.den(-20.6, -25.5, -1.57, 0.02); alon.game.tools.take('camera'); alon.run(0.8); alon.game.tools.use(); alon.run(8)`,
  sun: `${begin} alon.go(11, 122, 3.8, 0.2)`,
  // What is written: by torch, with the naked eye or through a lens, from where it can be read.
  ...Object.fromEntries((Object.entries(MESSAGES) as [string, MessageSpec][]).map(([id, m]) => [`msg_${id}`, `${begin} ${m.zone === 'burrows' ? 'await alon.below(); alon.den(0, 4.3, 0);' : ''} { const g = alon.game; g.context.visited.add('den:studio'); g.visited?.add?.('x'); alon.run(4); const m = g.messages.all.find((k) => k.id === '${id}'), y = m.spec.yaw, d = ${id === 'front' ? 5 : id === 'stairs' ? 0.75 : Math.min(m.width * 1.1, 2.6)}, x = m.middle.x - Math.sin(y) * d, z = m.middle.z - Math.cos(y) * d; ${m.zone === 'burrows' ? 'alon.den(x, z, y + Math.PI, 0.02)' : `alon.go(x, z, y + Math.PI, 0.02, ${id === 'front' ? 6.05 : id === 'stairs' ? 5.1 : 'm.middle.y - m.spec.y + 0.05'})`}; ${m.how === 'torch' ? "g.tools.take('torch'); alon.run(0.8); g.tools.use();" : ''} alon.run(1); ${m.how === 'lens' ? 'g.renderer.camera.layers.enable(3);' : ''} }`])),
};

const names = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const quality = process.argv.find((a) => a.startsWith('--quality='))?.slice(10) ?? 'high';
mkdirSync('.shots', { recursive: true });
const s = await open({ quality });
for (const name of names.length ? names : Object.keys(SHOTS)) {
  const started = Date.now();
  await s.page.evaluate(`(async () => { alon.game.save.openingSeen = false; ${SHOTS[name]}; if (alon.game.burrows.state === 'coming') await alon.below(); for (let i = 0; i < 100 && alon.game.burrows.state === 'ready' && !alon.game.warm; i++) await new Promise((r) => setTimeout(r, 50)); alon.draw(); alon.draw(); })()`);
  if (/glass|letterui/.test(name)) await s.page.waitForTimeout(500);
  await s.page.screenshot({ path: `.shots/${name}.jpg`, type: 'jpeg', quality: 88 });
  console.log(name, `${Date.now() - started} ms`);
}
for (const p of new Set(s.problems)) console.log(p.slice(0, 1200));
await s.close();
process.exit(0);
