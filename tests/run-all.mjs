// Runs every suite, prints a summary, and exits with 1 if anything fails that isn't on the known list.
// node run-all.mjs [suite ...]      BROWSER=firefox node run-all.mjs      node run-all.mjs --write-known
import { spawnSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const TESTS = path.dirname(fileURLToPath(import.meta.url)); const BROWSER = process.env.BROWSER || 'chromium';
const args = process.argv.slice(2); const writeKnown = args.includes('--write-known');
const ALL = ['io', 'export', 'orient', 'roundtrip', 'ops', 'cut', 'fit', 'connect', 'matrix', 'fuzz', 'misc', 'layout', 'hide', 'slice', 'slicer', 'multicolor', 'vase', 'tools', 'ui', 'gcode', 'snap', 'sliders', 'memory', 'flex', 'display', 'guides', 'screenshot'];
const suites = args.filter(a => !a.startsWith('--')).length ? args.filter(a => !a.startsWith('--')) : ALL;
const KF = path.join(TESTS, 'known-failures.json'); const known = fs.existsSync(KF) ? JSON.parse(fs.readFileSync(KF, 'utf8')) : {};
const rows = []; let fresh = [];
for (const s of suites) {
  const t0 = Date.now(); const r = spawnSync(process.execPath, [path.join(TESTS, 'run.mjs'), s], { cwd: TESTS, env: process.env, stdio: ['ignore', 'pipe', 'inherit'], timeout: 40 * 60000 });
  process.stdout.write('\n── ' + s + ' ──\n' + (r.stdout || '').toString()); // every PASS/FAIL line shows in the CI log
  const f = path.join(TESTS, 'results', BROWSER + '-' + s + '.json');
  if (!fs.existsSync(f) || r.status !== 0) { rows.push({ suite: s, pass: 0, fail: 1, skip: 0 }); fresh.push({ suite: s, feature: 'suite crashed or timed out', detail: (r.stdout || '').toString().slice(-500) }); continue; }
  const j = JSON.parse(fs.readFileSync(f, 'utf8')); const res = j.results;
  const fails = res.filter(x => x.pass === false); rows.push({ suite: s, pass: res.filter(x => x.pass === true).length, fail: fails.length, skip: res.filter(x => x.pass === null).length, seconds: Math.round((Date.now() - t0) / 1000) });
  for (const x of fails) if (!known[x.feature]) fresh.push({ suite: s, feature: x.feature, detail: String(JSON.stringify(x.detail)).slice(0, 300) });
}
console.log('\n' + BROWSER + ' results'); console.table(rows);
const tot = rows.reduce((a, r) => ({ pass: a.pass + r.pass, fail: a.fail + r.fail, skip: a.skip + r.skip }), { pass: 0, fail: 0, skip: 0 });
console.log(`Total: ${tot.pass} passed, ${tot.fail} failed (${tot.fail - fresh.length} known), ${tot.skip} skipped`);
if (writeKnown) { for (const x of fresh) known[x.feature] = 'found ' + new Date().toISOString().slice(0, 10) + ', not fixed yet'; fs.writeFileSync(KF, JSON.stringify(known, null, 1)); console.log('Wrote ' + fresh.length + ' new known failures'); process.exit(0); }
const fixed = Object.keys(known).filter(k => rows.length === ALL.length && !fresh.some(x => x.feature === k)).filter(k => { for (const s of suites) { const f = path.join(TESTS, 'results', BROWSER + '-' + s + '.json'); if (fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8')).results.some(x => x.feature === k && x.pass === true)) return true; } return false; });
if (fixed.length) console.log('\nNow passing, can come off known-failures.json:\n  ' + fixed.join('\n  '));
fs.writeFileSync(path.join(TESTS, 'results', BROWSER + '-summary.json'), JSON.stringify({ rows, tot, newFailures: fresh, nowPassing: fixed }, null, 1));
if (fresh.length) { console.log('\nNEW FAILURES:'); for (const x of fresh) console.log('  [' + x.suite + '] ' + x.feature + '  ' + x.detail); process.exit(1); }
console.log('\nNo new failures.');
