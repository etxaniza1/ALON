/** Look at a creature before it goes into the game: `node tools/creatures/view.ts file.glb [clip] [frames]`. Output in .shots/ */
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { basename } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const [file, clip = '0', frames = '7'] = process.argv.slice(2);
if (!file) throw new Error('Which file?');
const name = basename(file, '.glb'), temporary = `tools/creatures/_${name}-${clip}.glb`;
mkdirSync('.shots', { recursive: true });
copyFileSync(file, temporary);
const server = await createServer({ logLevel: 'error', server: { port: 4290, strictPort: false } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 260 * Number(frames), height: 660 } });
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`${server.resolvedUrls!.local[0]}tools/creatures/view.html`);
  await page.waitForFunction('window.ready');
  console.log(JSON.stringify(await page.evaluate(`window.show('./_${name}-${clip}.glb', ${Number(clip)}, ${Number(frames)})`)));
  await page.screenshot({ path: `.shots/creature-${name}-${clip}.jpg`, type: 'jpeg', quality: 85 });
} finally {
  await browser.close();
  await server.close();
  rmSync(temporary);
}
