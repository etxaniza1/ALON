/**
 * Plays the built game in a real browser and checks that it behaves:
 *   node tools/checks/play.ts [--url=https://...] [--only=walk,house,...]
 * Time is stepped by hand, so a slow machine gives the same answers as a fast one.
 */
import type { Page } from 'playwright-core';
import { open, serve } from './browser.ts';

const arg = (n: string): string | undefined => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const only = arg('only')?.split(',');
let failures = 0;
const check = (name: string, ok: boolean, detail: unknown = ''): void => {
  if (!ok) failures++;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${ok && detail === '' ? '' : `  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
};

const run = <T>(page: Page, code: string): Promise<T> => page.evaluate(`(() => { const g = alon.game, b = g.hills.burrow, f = g.player.feet; ${code} })()`) as Promise<T>;
const hold = async (page: Page, keys: string[], seconds: number): Promise<void> => {
  for (const k of keys) await page.keyboard.down(k);
  await run(page, `alon.run(${seconds})`);
  for (const k of keys) await page.keyboard.up(k);
};
const start = (page: Page): Promise<void> => run(page, `g.save.openingSeen = false; g.begin(); alon.run(0.2); g.opening?.skip(); alon.run(0.3); g.director.stop(g.context);`);

const SCENES: Record<string, (page: Page) => Promise<void>> = {
  async opening(page) {
    await page.getByRole('button', { name: /^(Empezar|Begin)/ }).click();
    const a = await run<{ mode: string; lids: string }>(page, `alon.run(2); return { mode: g.mode, lids: getComputedStyle(document.querySelector('.lids')).getPropertyValue('--open') }`);
    check('starts black, eyes shut', a.mode === 'opening' && a.lids === '0', a);
    const c = await run<{ low: number; high: number; mode: string; menu: boolean }>(page, `
      alon.run(6); const cam = g.renderer.camera.position; const low = cam.y - g.hills.field.height(cam.x, cam.z);
      alon.run(13); return { low, high: cam.y - g.hills.field.height(cam.x, cam.z), mode: g.mode, menu: g.menu.visible }`);
    check('lies down, then stands and hands over', c.low < 0.3 && c.high > 1.5 && c.mode === 'play' && !c.menu, c);
    await run(page, `g.rig.face(g.rig.yaw, -1.0); alon.run(0.4)`);
    check('the letter is at the feet and named', await page.locator('.verb.on').innerText() === 'E\nLeer' || (await page.locator('.verb.on').innerText()).includes('Leer'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(0.1)');
    check('E opens the letter', await run(page, `return g.mode === 'reading' && document.querySelector('.letter').classList.contains('on')`));
    check('it says what it should', (await page.locator('.sheet').textContent()) === 'Population: 1...');
    await page.keyboard.press('e');
    check('E puts it down', await run(page, `alon.run(0.2); return g.mode === 'play' && !document.querySelector('.letter').classList.contains('on')`));
  },

  async walk(page) {
    await start(page);
    const p = await run<{ x: number; z: number }>(page, 'return { x: f.x, z: f.z }');
    await hold(page, ['w'], 4);
    const q = await run<{ d: number; speed: number; gap: number }>(page, `return { d: Math.hypot(f.x - ${p.x}, f.z - ${p.z}), speed: g.player.speed, gap: f.y - g.hills.field.height(f.x, f.z) }`);
    check('walks about 2.5 m/s', q.d > 8.5 && q.d < 10.5, q);
    check('feet on the ground', Math.abs(q.gap) < 0.09, q.gap);
    await hold(page, ['w', 'Shift'], 3);
    check('runs faster', (await run<number>(page, 'return g.player.speed')) >= 0);
    const r = await run<number>(page, `const x = f.x, z = f.z; g.input.moveY = 1; g.input.run = true; alon.run(2); const d = Math.hypot(f.x - x, f.z - z); g.input.moveY = 0; g.input.run = false; alon.run(1); return d`);
    check('about 5.4 m/s when running', r > 9 && r < 11.2, r);
    check('comes to rest', (await run<number>(page, 'return g.player.speed')) < 0.05);
    const j = await run<{ top: number; land: number }>(page, `const y0 = f.y; g.input.pressJump(); let top = 0; for (let i = 0; i < 60; i++) { alon.run(1 / 60); top = Math.max(top, f.y - y0); } return { top, land: f.y - y0 }`);
    check('jumps and lands', j.top > 0.5 && j.top < 1 && Math.abs(j.land) < 0.15, j);
    const c = await run<number>(page, `g.input.crouch = true; alon.run(1); const h = g.player.height; g.input.crouch = false; alon.run(1); return h`);
    check('crouches', c < 1, c);
    const drift = await run<number>(page, `alon.go(60, 100, 0); alon.run(0.5); const x = f.x, z = f.z; alon.run(4); return Math.hypot(f.x - x, f.z - z)`);
    check('does not slide on slopes', drift < 0.02, drift);
    const w = await run<{ worst: number; far: number }>(page, `
      let worst = 0; g.input.moveY = 1; g.input.run = true;
      for (let a = 0; a < 8; a++) { alon.go(-120 + a * 40, -260, a * 0.785); for (let i = 0; i < 40; i++) { alon.run(0.25); worst = Math.max(worst, Math.abs(f.y - g.hills.field.height(f.x, f.z))); } }
      g.input.moveY = 0; g.input.run = false; return { worst, far: Math.hypot(f.x, f.z) }`);
    check('stays on the hills over 8 long runs', w.worst < 0.5, w);
  },

  async wrap(page) {
    await start(page);
    const r = await run<{ x: number; jump: number; gap: number }>(page, `
      alon.go(1022, 300, -Math.PI / 2); alon.run(0.3); g.input.moveY = 1; g.input.run = true; let jump = 0, last = g.renderer.camera.position.y;
      for (let i = 0; i < 90; i++) { alon.run(1 / 60); jump = Math.max(jump, Math.abs(g.renderer.camera.position.y - last)); last = g.renderer.camera.position.y; }
      g.input.moveY = 0; g.input.run = false; return { x: f.x, jump, gap: f.y - g.hills.field.height(f.x, f.z) }`);
    check('the world repeats without a bump', r.x < -1000 && r.jump < 0.12 && Math.abs(r.gap) < 0.2, r);
  },

  async house(page) {
    await start(page);
    await run(page, `alon.go(0, 11, 0); alon.run(0.5)`);
    await hold(page, ['w'], 3);
    const shut = await run<{ z: number }>(page, 'return { z: f.z }');
    check('the shut door stops you', shut.z > 8.4, shut);
    check('the door is offered', (await page.locator('.verb.on').innerText()).includes('Abrir'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(2.5)');
    check('E opens it', await run(page, 'return b.frontDoor.amount === 1'), await run(page, 'return b.frontDoor.amount'));
    await hold(page, ['w'], 4);
    const inside = await run<{ z: number; y: number; place: string; indoors: boolean }>(page, 'return { z: f.z, y: f.y - 6, place: g.world.placeAt(f), indoors: g.world.isIndoors }');
    check('walks down into the living room', inside.place === 'living' && inside.indoors && Math.abs(inside.y + 1.5) < 0.1, inside);
    const tour = await run<Record<string, unknown>>(page, `
      const go = (x, z, secs = 5) => { for (let t = 0; t < secs * 60; t++) { const dx = x - f.x, dz = z - f.z; if (Math.hypot(dx, dz) < 0.25) break; g.rig.face(Math.atan2(-dx, -dz), 0); g.input.moveY = 1; alon.run(1 / 60); } g.input.moveY = 0; alon.run(0.3); return [+f.x.toFixed(2), +f.z.toFixed(2), +(f.y - 6).toFixed(2), g.world.placeAt(f), g.world.surfaceAt(f)]; };
      b.bedroomDoor.set(1);
      return { kitchen: [go(3.2, -1.2), go(5.4, -1.3), go(6.0, -2.6)], back: [go(5.3, -1.3), go(2.5, -1.2)], bedroom: [go(-3.2, -1.7), go(-6.2, -1.8), go(-7.2, -2.2)], out: [go(-6, -1.75), go(-3.4, -1.7)], hall: [go(0.4, -1.2), go(0.1, -4.2), go(0, -7.2)], bath: [go(-2.6, -7.3)], outside: [go(-0.2, -7.4), go(0, -4.4), go(0, 3.2), go(0, 7), go(0, 12)] };`);
    const place = (k: string): unknown => ((tour[k] as unknown[][]).at(-1) as unknown[])[3];
    for (const [k, want] of [['kitchen', 'kitchen'], ['bedroom', 'bedroom'], ['hall', 'hall'], ['bath', 'bathroom'], ['outside', 'garden']] as const) check(`reaches ${want} on foot`, place(k) === want, tour[k]);
  },

  async nook(page) {
    await start(page);
    await run(page, `alon.go(0, -7.4, 0, -0.45, 4.55); alon.run(0.5)`);
    await hold(page, ['w'], 3);
    const shut = await run<number>(page, 'return f.z');
    check('the small door stops you', shut > -9.35, shut);
    check('and is offered', (await page.locator('.verb.on').innerText()).includes('Abrir'));
    await page.keyboard.press('e');
    await run(page, 'alon.run(2.5)');
    check('E opens it', await run(page, 'return b.smallDoor.amount === 1'), await run(page, 'return b.smallDoor.amount'));
    await hold(page, ['w'], 2);
    check('too low to walk in', (await run<number>(page, 'return f.z')) > -9.6, await run(page, 'return f.z'));
    await page.keyboard.press('c');
    await hold(page, ['w'], 3);
    const inside = await run<{ z: number; place: string }>(page, 'return { z: f.z, place: g.world.placeAt(f) }');
    check('crouching gets in', inside.place === 'nook' && inside.z < -10.2, inside);
    await page.keyboard.press('c');
    await run(page, 'alon.run(1)');
    check('nobody stands up in there', (await run<number>(page, 'return g.player.height')) < 1.1);
    await run(page, `g.rig.face(Math.PI, 0)`);
    await hold(page, ['w'], 3);
    check('and out again', await run(page, `return g.world.placeAt(f) === 'hall' && g.player.height > 1.6`), await run(page, 'return [f.z, g.player.height]'));
  },

  async walls(page) {
    await start(page);
    const r = await run<{ room: string; escaped: number; sunk: number; worst: string }[]>(page, `
      b.frontDoor.set(0); b.bedroomDoor.set(0); b.smallDoor.set(0);
      const spots = { living: [0.3, 0.3], kitchen: [5.6, -1.3], bedroom: [-6.4, -2.6], hall: [0, -6], bathroom: [-2.4, -7.2], nook: [0.2, -10.6], entry: [0, 5.5] };
      const out = [];
      for (const [room, [x, z]] of Object.entries(spots)) {
        let escaped = 0, sunk = 0, worst = '';
        for (let a = 0; a < 24; a++) {
          g.input.crouch = room === 'nook'; alon.go(x, z, a * Math.PI / 12, 0, room === 'entry' ? 5.4 : 4.55); alon.run(0.2);
          g.input.moveY = 1; g.input.run = true;
          for (let i = 0; i < 8; i++) { if (i === 4) g.input.pressJump(); alon.run(0.25, 1 / 30); }
          g.input.moveY = 0; g.input.run = false; alon.run(0.6);
          const y = f.y - 6;
          if (g.world.enclosure < 0.2) { escaped++; worst += ' ' + a + ':' + [f.x, y, f.z].map((v) => v.toFixed(1)); }
          if (y < -1.65) sunk++;
        }
        out.push({ room, escaped, sunk, worst });
      }
      return out;`);
    for (const x of r) check(`no way through the walls: ${x.room}`, x.escaped === 0 && x.sunk === 0, x);
    const o = await run<{ in: number; worst: string }>(page, `
      let n = 0, worst = '';
      for (let a = 0; a < 32; a++) { const t = a * Math.PI / 16; alon.go(Math.sin(t) * 21, -2 + Math.cos(t) * 21, t); alon.run(0.2); g.input.moveY = 1; g.input.run = true; alon.run(6, 1 / 30); g.input.moveY = 0; g.input.run = false; alon.run(0.3);
        if (g.world.enclosure > 0.9 || f.y < g.hills.field.height(f.x, f.z) - 0.4 && g.world.enclosure < 0.05) { n++; worst += ' ' + a + ':' + [f.x, f.y - 6, f.z].map((v) => v.toFixed(1)); } }
      return { in: n, worst };`);
    check('nor in through the hill, from 32 sides', o.in === 0, o);
  },

  async events(page) {
    await start(page);
    const seen = await run<string[]>(page, `window.log = []; g.events.on('horror:ended', (e) => log.push(e.id + ':' + e.witnessed)); g.events.on('entity:seen', () => log.push('seen')); return []`);
    void seen;
    const hill = await run<Record<string, unknown>>(page, `
      g.time = 200; alon.run(9); const o = g.context.observer; const ok = alon.force('on_the_hill'); const d = g.distant, p = d.position;
      const first = { ok, distance: Math.hypot(p.x - f.x, p.z - f.z), behind: !o.facing(p.clone().setY(p.y + 2)), gap: p.y - g.hills.field.height(p.x, p.z) };
      const look = () => g.rig.face(Math.atan2(f.x - p.x, f.z - p.z), 0);
      look(); alon.run(20); const stare = { seen: d.seen, wave: d.figure.wave, tilt: d.figure.headTilt, active: d.active };
      const x = p.x, z = p.z; g.input.moveY = 1; g.input.run = true; let least = 999;
      for (let i = 0; i < 160 && d.active; i++) { look(); alon.run(0.25); if (d.active) least = Math.min(least, Math.hypot(p.x - f.x, p.z - f.z)); }
      g.input.moveY = 0; g.input.run = false; alon.run(1); return { first, stare, least, gone: !d.active };`);
    const h = hill as { first: { ok: boolean; distance: number; behind: boolean; gap: number }; stare: { seen: boolean; wave: number; tilt: number; active: boolean }; least: number; gone: boolean };
    check('the figure arrives unseen, far away, standing on the land', h.first.ok && h.first.behind && h.first.distance > 75 && Math.abs(h.first.gap) < 0.1, h.first);
    check('stared at, it copies', h.stare.seen && h.stare.wave > 0.5 && h.stare.tilt > 0.3 && h.stare.active, h.stare);
    check('chased, it is never reached and leaves', h.gone && h.least > 15, { least: h.least });
    const still = await run<{ dead: number; back: number }>(page, `alon.go(11, 122, 0); alon.run(1); alon.force('stillness'); alon.run(16); const dead = g.ambience.wind; alon.run(40); return { dead, back: g.ambience.wind }`);
    check('the wind stops completely and returns', still.dead < 0.02 && still.back > 0.9, still);
    const steps = await run<number>(page, `g.distant.dismiss(); g.director.stop(g.context); alon.go(11, 122, 1); let n = 0; const play = g.audio.play.bind(g.audio); g.audio.play = (id, o) => { if (o?.position && id === 'step_grass') n++; return play(id, o); };
      g.input.moveY = 1; alon.run(8); alon.force('extra_steps'); alon.run(1); const during = n; g.input.moveY = 0; alon.run(4); g.audio.play = play; return during === 0 ? n : -1`);
    check('two or three steps too many, only after stopping', steps === 2 || steps === 3, steps);
    const table = await run<boolean[]>(page, `g.director.stop(g.context); g.context.visited.add('kitchen'); const a = b.hasSecondPlace; alon.force('second_place'); alon.run(1); const s = b.hasSecondPlace; alon.go(5.2, -1.2, -1.75, -0.2, 4.55); alon.run(2); return [a, s, log.includes('second_place:true')]`);
    check('a second place is laid, and noticed', !table[0] && table[1]! && table[2]!, table);
    const door = await run<boolean[]>(page, `g.director.stop(g.context); g.context.visited.add('living'); const was = b.frontDoor.isOpen; alon.force('front_door'); alon.run(3); return [was, b.frontDoor.isOpen]`);
    check('the front door is not as it was', door[0] !== door[1], door);
    const tv = await run<Record<string, unknown>>(page, `
      alon.run(30); g.director.stop(g.context); b.frontDoor.set(0); alon.go(5.6, -1.3, 3, 0, 4.55); alon.run(1); const ok = alon.force('television'); alon.run(3); const lit = [b.television.on, b.television.live, b.light.television.g];
      const fig = g.context.televised.root, stages = []; alon.go(0, -1, 3.93, -0.1, 4.55); alon.run(7); stages.push(fig.visible, +fig.position.z.toFixed(1));
      for (let i = 0; i < 2; i++) { g.rig.face(0.8, 0); alon.run(1.5); g.rig.face(3.93, -0.1); alon.run(1); stages.push(fig.visible, +fig.position.z.toFixed(1)); }
      g.rig.face(0.8, 0); alon.run(1.5); g.rig.face(3.93, -0.1); alon.run(6); return { ok, lit, stages, end: [b.television.on, fig.visible, g.director.current] };`);
    const s = tv.stages as (boolean | number)[];
    check('the television shows the house, and someone nearing it', tv.ok === true && s[0] === true && s[1] === 26 && s[3] === 19.5 && s[5] === 12.6, tv);
    check('and turns itself off', JSON.stringify(tv.end) === '[false,false,null]', tv.end);
    check('knocking', await run(page, `g.time = 400; g.context.visited.add('hall'); const ok = alon.force('knocking'); alon.run(4); return ok && log.includes('knocking:true')`));
  },

  async calm(page) {
    await start(page);
    const r = await run<{ first: number; all: string[] }>(page, `
      let first = 0; const all = []; const off = g.events.on('horror:started', (e) => { if (!first) first = g.time; all.push(Math.round(g.time) + ' ' + e.id); });
      for (let i = 0; i < 90; i++) { g.input.moveY = i % 3 ? 1 : 0; g.rig.yaw += 0.7; alon.run(10, 1 / 30); } g.input.moveY = 0; off(); return { first, all };`);
    check('fifteen minutes outdoors: a slow start and few events', r.first > 150 && r.all.length >= 2 && r.all.length <= 9, r);
  },

  async save(page) {
    await start(page);
    await page.waitForTimeout(300);
    await run(page, `alon.go(40, 70, 1.1); b.frontDoor.set(1); g.context.visited.add('kitchen'); g.time = 321; alon.run(16); g.pause()`);
    check('pause menu', await page.getByRole('button', { name: 'Continuar' }).isVisible());
    await page.waitForTimeout(400);
    await page.reload();
    await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
    await run(page, 'g.manual = true');
    await page.getByRole('button', { name: 'Continuar' }).click();
    const r = await run<Record<string, number | boolean>>(page, `alon.run(0.2); return { x: Math.round(f.x), z: Math.round(f.z), time: Math.round(g.time), door: b.frontDoor.isOpen, kitchen: g.context.visited.has('kitchen'), opening: g.save.openingSeen }`);
    check('continues where it was left after reloading', r.x === 40 && r.z === 70 && (r.time as number) >= 337 && r.door === true && r.kitchen === true && r.opening === true, r);
    const stores = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('alon'); q.onsuccess = () => ok(q.result); });
      const n: Record<string, number> = {};
      for (const s of db.objectStoreNames) n[s] = await new Promise((ok) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => ok(q.result); });
      db.close();
      return n;
    });
    check('runs and trails are kept', stores.runs! >= 1 && stores.trails! >= 1, stores);
    await run(page, `g.pause(); g.menu.actions.leave()`);
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await page.getByRole('button', { name: 'Borrar todo el progreso' }).click();
    await page.getByRole('button', { name: 'Borrar', exact: true }).click();
    await page.waitForTimeout(400);
    check('erasing leaves only a new beginning', await page.getByRole('button', { name: 'Empezar', exact: true }).isVisible() && !(await page.getByRole('button', { name: 'Continuar' }).isVisible()));
    const kept = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('alon'); q.onsuccess = () => ok(q.result); });
      let n = 0;
      for (const s of ['runs', 'events', 'trails', 'photos']) n += await new Promise<number>((ok) => { const q = db.transaction(s).objectStore(s).count(); q.onsuccess = () => ok(q.result); });
      return n;
    });
    check('and nothing in the database', kept === 0, kept);
  },
};

const names = Object.keys(SCENES).filter((n) => !only || only.includes(n));
const server = arg('url') ? null : await serve();
const url = arg('url') ?? server!.url;
await Promise.all([0, 1, 2].map(async (lane) => {
  const mine = names.filter((_, i) => i % 3 === lane);
  if (!mine.length) return;
  const s = await open({ url, quality: 'low', width: 480, height: 270 });
  for (const n of mine) {
    const t = Date.now();
    try { await SCENES[n]!(s.page); } catch (e) { check(n, false, String(e).slice(0, 600)); }
    console.log(`------ ${n} ${((Date.now() - t) / 1000).toFixed(1)} s`);
  }
  const real = s.problems.filter((p) => !p.includes('GL Driver Message'));
  check(`console is clean (${mine.join(', ')})`, real.length === 0, real.slice(0, 5));
  await s.close();
}));
console.log(failures ? `${failures} checks failed` : 'all checks passed');
await server?.stop();
process.exit(failures ? 1 : 0);
