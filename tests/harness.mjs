// Opens the app in a headless browser with every CDN request served from node_modules,
// so tests run offline and never touch p3dk.com.
// BROWSER=chromium|firefox|webkit (default chromium). CHROME_PATH overrides the Chromium binary.
// SPARTICUZ=1 uses @sparticuz/chromium (SwiftShader WebGL) where Playwright's browsers can't be installed.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
export const TESTS = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(TESTS, '..');
export const FIX = path.join(TESTS, 'fixtures');
const NM = path.join(TESTS, 'node_modules');
let pw; try { pw = await import('playwright'); } catch { pw = await import(process.env.PW_PATH || '/opt/node22/lib/node_modules/playwright/index.mjs'); }
const map = (url) => {
  const m = url.match(/^https:\/\/(?:cdn\.jsdelivr\.net\/npm|unpkg\.com)\/(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/);
  return m ? path.join(NM, m[1], m[2]) : null;
};
const type = f => f.endsWith('.html') ? 'text/html' : (f.endsWith('.js') || f.endsWith('.mjs')) ? 'application/javascript' : f.endsWith('.wasm') ? 'application/wasm' : undefined;
export const BROWSER = process.env.BROWSER || 'chromium';
export async function open() {
  const opts = { headless: !process.env.HEADED }; // HEADED=1 runs a visible window (under xvfb on CI) for real software WebGL
  if (BROWSER === 'chromium') {
    opts.args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
    if (process.env.SPARTICUZ) { const c = (await import('@sparticuz/chromium')).default; opts.executablePath = await c.executablePath(); opts.args = c.args.filter(a => !a.startsWith('--headless')); }
    if (process.env.CHROME_PATH) opts.executablePath = process.env.CHROME_PATH;
  }
  if (BROWSER === 'firefox') opts.firefoxUserPrefs = { 'webgl.force-enabled': true, 'webgl.disabled': false };
  const browser = await pw[BROWSER].launch(opts);
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true, deviceScaleFactor: 1 });
  await ctx.route('**/*', async route => {
    const u = route.request().url();
    if (u.startsWith('http://app.local/')) {
      let p = decodeURIComponent(new URL(u).pathname); if (p === '/') p = '/index.html';
      const f = path.join(REPO, p);
      return fs.existsSync(f) ? route.fulfill({ path: f, contentType: type(f) }) : route.fulfill({ status: 404, body: 'nf' });
    }
    if (u.startsWith('http://assets.local/')) return route.fulfill({ path: path.join(FIX, new URL(u).pathname.slice(1)), headers: { 'access-control-allow-origin': '*' } });
    const f = map(u);
    if (f) return fs.existsSync(f) ? route.fulfill({ path: f, contentType: type(f), headers: { 'access-control-allow-origin': '*' } }) : route.fulfill({ status: 404, body: 'missing ' + f });
    if (u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    return route.abort();
  });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://app.local/?nodemo', { waitUntil: 'load' }); // ?nodemo: start empty, without the rose vase demo
  return { browser, ctx, page, logs };
}
