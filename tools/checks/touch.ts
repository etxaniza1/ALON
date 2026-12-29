/** The phone version: layout in both orientations, stick, look, buttons. `node tools/checks/touch.ts [--url=...]` */
import { mkdirSync } from 'node:fs';
import type { CDPSession } from 'playwright-core';
import { open } from './browser.ts';

interface Box { id: string; l: number; t: number; r: number; b: number }
/** Every button in sight, and those of them that are on top of one another. */
const LAID = (): Box[] => [...document.querySelectorAll('.touch-button')].filter((b) => getComputedStyle(b).opacity !== '0' && b.getBoundingClientRect().width).map((b) => { const r = b.getBoundingClientRect(); return { id: b.className, l: r.left, t: r.top, r: r.right, b: r.bottom }; });
const clashes = (boxes: Box[]): string[] => boxes.flatMap((p, i) => boxes.slice(i + 1).filter((q) => p.l < q.r - 1 && q.l < p.r - 1 && p.t < q.b - 1 && q.t < p.b - 1).map((q) => `${p.id} / ${q.id}`));

const url = process.argv.find((a) => a.startsWith('--url='))?.slice(6);
let failures = 0;
const check = (name: string, ok: boolean, detail: unknown = ''): void => {
  if (!ok) failures++;
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}  ${JSON.stringify(detail)}`);
};
mkdirSync('.shots', { recursive: true });

for (const [label, width, height] of [['landscape', 844, 390], ['portrait', 390, 844]] as const) {
  const s = await open({ ...(url ? { url } : {}), width, height, touch: true });
  const cdp: CDPSession = await s.page.context().newCDPSession(s.page);
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', points: [number, number, number][]): Promise<void> => {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([id, x, y]) => ({ id, x, y })) });
    // Browsers hand moves to the page once per frame.
    await s.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  };
  const run = <T>(code: string): Promise<T> => s.page.evaluate(`(() => { const g = alon.game, f = g.player.feet; ${code} })()`) as Promise<T>;
  const shot = (n: string): Promise<unknown> => s.page.screenshot({ path: `.shots/${label}-${n}.jpg`, type: 'jpeg', quality: 88 });

  check(`${label}: low quality by default on phones`, await run(`return g.settings.quality === 'low'`));
  await run('alon.run(1); alon.draw()');
  await shot('title');
  await s.page.getByRole('button', { name: 'Begin' }).tap();
  await run('alon.run(21); alon.draw()');
  const a = await run<number[]>('return [f.x, f.z, g.rig.yaw]');
  check(`${label}: the stick is in sight before it is touched`, await s.page.evaluate(() => { const r = document.querySelector('.stick-knob')!.getBoundingClientRect(); return r.width >= 50 && r.left > 0 && r.bottom < innerHeight && Number(getComputedStyle(document.querySelector('.stick')!).opacity) > 0.4; }));
  await shot('resting');
  await touch('touchStart', [[1, width * 0.2, height * 0.7]]);
  await touch('touchMove', [[1, width * 0.2, height * 0.7 - 50]]);
  await run('alon.run(2); alon.draw()');
  await shot('walking');
  const b = await run<number[]>('return [f.x, f.z, g.rig.yaw, g.player.speed]');
  check(`${label}: the stick walks forward`, Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!) > 3 && b[3]! < 2.6, b);
  await touch('touchMove', [[1, width * 0.2, height * 0.7 - 95]]);
  await run('alon.run(1.5)');
  check(`${label}: pushed past the rim it runs`, (await run<number>('return g.player.speed')) > 5, await run('return g.player.speed'));
  await touch('touchStart', [[1, width * 0.2, height * 0.7 - 95], [2, width * 0.62, height * 0.35]]);
  await touch('touchMove', [[1, width * 0.2, height * 0.7 - 95], [2, width * 0.62 + 80, height * 0.35]]);
  await run('alon.run(0.3)');
  const c = await run<number>('return g.rig.yaw');
  check(`${label}: looks around while walking`, c < b[2]! - 0.3, c - b[2]!);
  await touch('touchEnd', []);
  await run('alon.run(1)');
  check(`${label}: letting go stops`, (await run<number>('return g.player.speed')) < 0.05);
  await run(`alon.go(0, 5.9, 0); alon.run(0.4); alon.draw()`);
  await shot('door');
  await s.page.locator('.touch-button.act.on').tap();
  await run('alon.run(2.5)');
  check(`${label}: the context button opens the door`, await run('return g.hills.house.frontDoor.amount === 1'));
  // Further down than the cells, a wheel, with the same button.
  await run(`const S = g.lab.search; window.was = [f.x, f.y, f.z, g.rig.yaw, g.rig.pitch]; S.fuel = S.power = true; S.settle(); alon.at('lab', -52.4, 16.2, 0, -0.25); alon.run(0.5); alon.draw()`);
  await s.page.locator('.touch-button.act.on').tap();
  check(`${label}: the same button turns a wheel under the cellar`, await run('alon.run(0.5); return g.lab.search.water === 1'));
  await run(`const [x, y, z, yaw, pitch] = window.was; g.lab.reset(); alon.go(x, z, yaw, pitch, y + 0.02); alon.run(0.5)`);
  await s.page.locator('.touch-button.jump').tap();
  check(`${label}: jump`, await run('const y = f.y; alon.run(0.3); return f.y - y > 0.3'));
  await s.page.locator('.touch-button.crouch').tap();
  check(`${label}: crouch`, await run('alon.run(1); return g.player.height < 1'));
  await run(`alon.run(0.1); const T = g.tools; for (const id of ['torch', 'camera', 'mirror']) T.take(id); T.hold('torch'); alon.run(1); alon.draw()`);
  await shot('tool');
  const boxes = await s.page.evaluate(LAID), clash = clashes(boxes);
  check(`${label}: no button on top of another, all on screen`, clash.length === 0 && boxes.every((b) => b.l >= 0 && b.t >= 0 && b.r <= width && b.b <= height), clash.length ? clash : boxes.length);
  await s.page.locator('.touch-button.tool').tap();
  check(`${label}: the tool button uses what is held`, await run('alon.run(0.5); return g.tools.held === "torch" && g.tools.tools.torch.busy'));
  await s.page.locator('.touch-button.swap').tap();
  check(`${label}: the other one changes it`, await run('alon.run(1); return g.tools.held !== "torch" && !g.tools.tools.torch.busy'));
  await run(`g.give(true); g.tools.take('mirror'); g.input.crouch = false; alon.go(20, 100, 0.7, -0.05); alon.run(1.5); alon.draw()`);
  await shot('joker');
  const more = await s.page.evaluate(LAID);
  check(`${label}: nor with the one for what the hand can do`, more.some((b) => b.id.includes('power')) && clashes(more).length === 0 && more.every((b) => b.l >= 0 && b.t >= 0 && b.r <= width && b.b <= height), clashes(more));
  await s.page.locator('.touch-button.tool').tap();
  check(`${label}: one button raises the mirror`, await run('alon.run(0.8); return g.tools.mirror.busy && !g.power.busy'));
  await s.page.locator('.touch-button.power').tap();
  check(`${label}: and another the finger`, await run('alon.run(1); alon.draw(); return g.power.guards && g.tools.held === null'));
  await shot('raised');
  await run('g.learn(true); let n = 0; g.power.onCut = () => (window.cuts = ++n); return true');
  await s.page.locator('.touch-button.power').tap();
  check(`${label}: and once they know how, the same one cuts`, await run('alon.run(0.9, 1 / 60); return window.cuts === 1 && g.power.busy'));
  await run('g.touch.setAlone(true); alon.draw()');
  check(`${label}: when he asks for it there is nothing but that one`, await s.page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.touch > *')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.className).join() === 'touch-button power'));
  await run('g.touch.setAlone(false); g.touch.setVisible(true)');
  await s.page.locator('.touch-button.pause').tap();
  await run('alon.draw()');
  check(`${label}: pause`, await s.page.getByRole('button', { name: 'Settings' }).isVisible());
  await s.page.getByRole('button', { name: 'Settings' }).tap();
  await shot('settings');
  const wide = await s.page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(`${label}: nothing hangs off the side`, !wide);
  const real = s.problems.filter((p) => !p.includes('GL Driver Message'));
  check(`${label}: console is clean`, real.length === 0, real.slice(0, 4));
  await s.close();
}
// A phone asked for the desktop site: wide window, fine pointer, and it calls itself a Linux.
{
  const s = await open({ ...(url ? { url } : {}), width: 980, height: 1900, touch: true, agent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' });
  await s.page.getByRole('button', { name: 'Begin' }).tap();
  await s.page.evaluate('alon.run(21); alon.draw()');
  await s.page.screenshot({ path: '.shots/desktopsite.jpg', type: 'jpeg', quality: 88 });
  check('desktop site: the controls are there, and big enough', (await s.page.locator('.touch-button.jump').boundingBox())!.width > 95, await s.page.locator('.touch-button.jump').boundingBox());
  check('desktop site: the mouse is not taken', await s.page.evaluate(() => document.pointerLockElement === null));
  await s.page.keyboard.press('w');
  check('a key puts them away', !(await s.page.locator('.touch').isVisible()));
  await s.page.touchscreen.tap(700, 900);
  check('a finger brings them back', await s.page.locator('.touch').isVisible());
  await s.close();
}
process.exit(failures ? 1 : 0);
