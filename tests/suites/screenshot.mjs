// Screenshot regression: renders fixed views and compares them pixel by pixel with saved pictures.
// Pictures are kept per browser and system (fonts and WebGL differ). A missing picture is saved as the new baseline.
// UPDATE_SCREENS=1 replaces the saved pictures after a deliberate visual change.
import fs from 'fs'; import path from 'path'; import os from 'os';
import { PNG } from 'pngjs'; import pixelmatch from 'pixelmatch';
export default async ({ rec, load, ev, page, TESTS, OUT, BROWSER }) => {
  const dir = path.join(TESTS, 'golden', 'screens', BROWSER + '-' + os.platform() + (process.env.CI ? '-ci' : '')); fs.mkdirSync(dir, { recursive: true });
  const diffDir = path.join(OUT, 'screen-diffs'); fs.mkdirSync(diffDir, { recursive: true });
  const canvas = async () => { const h = await page.evaluateHandle(() => [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]); return h.asElement(); };
  const shot = async (target) => PNG.sync.read(target === 'page' ? await page.screenshot({ animations: 'disabled' }) : await (await canvas()).screenshot({ animations: 'disabled' }));
  const compare = (name, img) => {
    const f = path.join(dir, name + '.png');
    if (!fs.existsSync(f) || process.env.UPDATE_SCREENS) { fs.writeFileSync(f, PNG.sync.write(img)); return rec('Screenshot: ' + name + ' (baseline saved)', null, { file: path.relative(TESTS, f) }); }
    const base = PNG.sync.read(fs.readFileSync(f));
    if (base.width !== img.width || base.height !== img.height) return rec('Screenshot: ' + name + ' matches the saved picture', false, { saved: [base.width, base.height], now: [img.width, img.height] });
    const diff = new PNG({ width: img.width, height: img.height });
    const n = pixelmatch(base.data, img.data, diff.data, img.width, img.height, { threshold: 0.15 });
    const ratio = n / (img.width * img.height); const ok = ratio < 0.01;
    if (!ok) fs.writeFileSync(path.join(diffDir, BROWSER + '-' + name + '-diff.png'), PNG.sync.write(diff));
    rec('Screenshot: ' + name + ' matches the saved picture', ok, { changedPixels: n, percent: +(ratio * 100).toFixed(3) });
  };
  const view = async (file, cam, extra) => { await load(file); if (extra) await ev(extra); await ev(c => window.snapCam(c), cam); await page.waitForTimeout(1500); };
  // The app picks light or dark by the hour (light 7 AM to 8 PM), so pin it to light for repeatable pictures.
  const theme = light => ev(l => { window.tMO = true; window.apT(l); }, light); await theme(true);
  // The same view twice must render identically, or screenshot tests would flicker.
  await view('tshape.stl', 'iso'); const a1 = await shot(); await page.waitForTimeout(800); const a2 = await shot();
  const same = pixelmatch(a1.data, a2.data, null, a1.width, a1.height, { threshold: 0.15 });
  rec('Screenshot: the 3D view is steady (two frames match)', same / (a1.width * a1.height) < 0.001, { changedPixels: same });
  compare('tshape-iso', a2);
  await view('cube40.stl', 'front'); compare('cube-front', await shot());
  await view('sphere.stl', 'top', () => window.tog('w')); compare('sphere-wire-top', await shot()); await ev(() => window.tog('w'));
  await theme(false); await view('tshape.stl', 'front'); compare('tshape-dark-theme', await shot()); await theme(true);
  await view('cube40.stl', 'iso'); compare('whole-page', await shot('page'));
};
