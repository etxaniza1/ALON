import { chromium, type Browser, type Page } from 'playwright-core';
import { preview } from 'vite';

/** Shared start-up for the browser checks: serves the build, opens a page, collects console problems. */
export interface Session { browser: Browser; page: Page; problems: string[]; close(): Promise<void> }

const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';

/** Serve `dist` on the first free port. */
export const serve = async (): Promise<{ url: string; stop(): Promise<void> }> => {
  const server = await preview({ preview: { port: 4180, strictPort: false }, logLevel: 'error' });
  return { url: server.resolvedUrls!.local[0]!, stop: () => server.close() };
};

export const open = async (options: { url?: string; width?: number; height?: number; touch?: boolean; agent?: string; quality?: string; headed?: boolean }): Promise<Session> => {
  const server = options.url ? null : await serve();
  const browser = await chromium.launch({ executablePath: CHROME, headless: !options.headed, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const context = await browser.newContext({
    ...(options.headed ? { viewport: null } : { viewport: { width: options.width ?? 960, height: options.height ?? 540 }, deviceScaleFactor: 1 }),
    hasTouch: options.touch ?? false, isMobile: (options.touch ?? false) && !options.agent, ...(options.agent ? { userAgent: options.agent } : {}), locale: 'es-ES',
  });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`exception: ${e.message} ${(e.stack ?? '').split('\n').slice(1, 6).join(' <')}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`${options.url ?? server!.url}?debug${process.env.CLOTHES ? `&clothes=${process.env.CLOTHES}` : ''}`);
  await page.waitForFunction(() => 'alon' in window, undefined, { timeout: 90_000 });
  // Step by hand from here: the software renderer is far too slow to run live.
  await page.evaluate(async (q) => {
    const { game } = (window as any).alon;
    await game.company;
    game.manual = true;
    if (q) { game.settings.quality = q; game.applySettings(); }
  }, options.quality);
  return {
    browser, page, problems,
    close: async () => { await browser.close(); await server?.stop(); },
  };
};
