/**
 * Full screen and Ctrl+W, with a visible browser and real key presses (page-level ones never reach the browser's shortcuts).
 * Needs xvfb, openbox and xdotool:  xvfb-run -s "-screen 0 960x600x24" node tools/checks/fullscreen.ts
 */
import { execFileSync, spawn } from 'node:child_process';
import { open } from './browser.ts';

const wm = spawn('openbox', { stdio: 'ignore' });
const s = await open({ quality: 'low', headed: true });
const { page } = s;
let failures = 0;
const check = (name: string, ok: boolean, detail: unknown = ''): void => { if (!ok) failures++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}  ${JSON.stringify(detail)}`); };
const x = (...a: string[]): void => { execFileSync('xdotool', a); };
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const state = (): Promise<{ full: boolean; mode: string; locked: boolean; crouch: boolean }> => page.evaluate(`({ full: !!document.fullscreenElement, mode: alon.game.mode, locked: !!document.pointerLockElement, crouch: alon.game.input.crouch })`);
const button = (name: string) => page.getByRole('button', { name, exact: true });
const ctrlW = async (): Promise<Awaited<ReturnType<typeof state>>> => {
  x('keydown', 'ctrl'); x('keydown', 'w'); await wait(300);
  const now = page.isClosed() ? { full: false, mode: 'closed', locked: false, crouch: false } : await state();
  x('keyup', 'w'); x('keyup', 'ctrl'); await wait(200);
  return now;
};

await button('Pantalla completa').click();
await wait(1200);
check('the menu enters full screen', (await state()).full);
// The change is announced with the next frame, which takes a while without a graphics card.
await button('Salir de pantalla completa').waitFor({ timeout: 15_000 });
const hint = await page.locator('.hint').innerText();
check('and says Ctrl can be used', hint.includes('Ctrl o C'), hint);
await button('Empezar').click();
await wait(500);
await page.evaluate('alon.game.opening?.skip(); alon.run(0.5)');
check('playing in full screen with the mouse held', await state().then((a) => a.full && a.mode === 'play' && a.locked), await state());
const a = await ctrlW();
check('Ctrl+W crouches and walks, the page stays', a.mode === 'play' && a.crouch && a.full, a);
x('key', 'Escape'); await wait(700);
check('Esc pauses', (await state()).mode === 'paused', await state());
await button('Continuar').click(); await wait(1200);
check('continuing goes on in full screen', await state().then((b) => b.full && b.mode === 'play' && b.locked), await state());
x('key', 'f'); await wait(1200);
check('F leaves it without pausing', await state().then((b) => !b.full && b.mode === 'play'), await state());
x('key', 'f'); await wait(1200);
check('F enters it without pausing', await state().then((b) => b.full && b.mode === 'play' && b.locked), await state());
x('key', 'f'); await wait(1200);
let asked = false;
page.on('dialog', (d) => { asked = d.type() === 'beforeunload'; void d.dismiss(); });
x('keydown', 'ctrl'); await wait(200);
check('in a window Ctrl does not crouch', !(await state()).crouch);
x('key', '--clearmodifiers', 'c'); x('keydown', 'ctrl'); x('keydown', 'w'); await wait(700); x('keyup', 'w'); x('keyup', 'ctrl');
check('in a window Ctrl+W asks before closing', asked && !page.isClosed(), { asked, closed: page.isClosed() });
const real = s.problems.filter((p) => !p.includes('GL Driver Message'));
check('console is clean', real.length === 0, real);
await s.close();
wm.kill();
process.exit(failures ? 1 : 0);
