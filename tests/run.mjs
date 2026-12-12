// node run.mjs <suite>   runs tests/suites/<suite>.mjs and writes results/<browser>-<suite>.json
import { open, TESTS, FIX, BROWSER } from './harness.mjs';
import fs from 'fs'; import path from 'path';
const suite = (process.argv[2] || 'io').replace(/\.mjs$/, '');
const helpers = fs.readFileSync(path.join(TESTS, 'helpers.js'), 'utf8');
const OUT = path.join(TESTS, 'results'); fs.mkdirSync(OUT, { recursive: true });
const DL = path.join(OUT, 'downloads', BROWSER + '-' + suite); fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
const results = [];
const rec = (feature, pass, detail) => { results.push({ feature, pass, detail }); console.log((pass === null ? 'SKIP' : pass ? 'PASS' : 'FAIL') + ' | ' + feature + ' | ' + String(JSON.stringify(detail)).slice(0, 400)); };
const { browser, page, logs } = await open();
try { await page.waitForFunction(() => document.getElementById('sts').textContent.includes('ENGINE READY'), null, { timeout: 60000 }); }
catch (e) { // say why the app never started, so a CI log is enough to debug it
  const st = await page.evaluate(() => ({ sts: document.getElementById('sts')?.textContent, webgl: !!document.createElement('canvas').getContext('webgl2') || !!document.createElement('canvas').getContext('webgl') })).catch(x => ({ evalErr: String(x) }));
  console.log('APP NEVER READY | ' + JSON.stringify(st) + '\n' + logs.slice(-25).join('\n')); await browser.close(); throw e; }
await page.addScriptTag({ content: helpers });
const downloads = [];
page.on('download', async d => { const f = path.join(DL, downloads.length + '-' + d.suggestedFilename()); await d.saveAs(f); downloads.push(f); });
const loadPath = async (abs, wait = 700) => { await page.setInputFiles('#F', abs); await page.waitForTimeout(wait); return page.evaluate(() => ({ an: window.msh ? window.__an() : null, sts: window.__sts() })); };
const load = (file, wait) => loadPath(path.join(FIX, file), wait);
const an = () => page.evaluate(() => window.__an());
const ev = (fn, arg) => page.evaluate(fn, arg);
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * tol);
const exp = async (fmt) => { const n = downloads.length; await ev(f => window.doX(f), fmt); for (let i = 0; i < 40 && downloads.length === n; i++) await page.waitForTimeout(200); await page.waitForTimeout(300); return downloads.length > n ? downloads[downloads.length - 1] : null; };
const ctx = { page, logs, rec, load, loadPath, an, ev, near, exp, downloads, DL, FIX, TESTS, OUT, BROWSER, results, browser };
const t0 = Date.now();
try { await (await import('./suites/' + suite + '.mjs')).default(ctx); } catch (e) { rec('HARNESS ' + suite, false, e.stack); }
const pageErrors = logs.filter(l => l.startsWith('[pageerror]'));
rec(suite + ': no uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 10));
fs.writeFileSync(path.join(OUT, BROWSER + '-' + suite + '.json'), JSON.stringify({ suite, browser: BROWSER, ms: Date.now() - t0, results, logs: logs.filter(l => /error|warn|ERR/i.test(l)).slice(0, 80) }, null, 1));
await browser.close();
