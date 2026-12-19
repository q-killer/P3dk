// Runs exported files through a real slicer (PrusaSlicer's command line) to prove they slice.
// Checks the slicer sees a manifold part of the right size and writes G-code with real moves.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
export default async ({ rec, load, loadPath, ev, page, exp, downloads, DL }) => {
  const bin = process.env.SLICER || 'prusa-slicer';
  try { execFileSync(bin, ['--help'], { stdio: 'pipe' }); } catch { return rec('Slicer: ' + bin + ' is installed', null, 'not installed, slicer checks skipped'); }
  const info = f => { try { return execFileSync(bin, ['--info', f], { stdio: 'pipe', timeout: 120000 }).toString(); } catch (e) { return 'FAILED ' + (e.stdout || '') + (e.stderr || ''); } };
  const slice = (f, size) => {
    const out = f + '.gcode'; let err = null;
    try { execFileSync(bin, ['--export-gcode', '--center', '100,100', '--output', out, f], { stdio: 'pipe', timeout: 300000 }); } catch (e) { err = (e.stderr || e.message).toString().slice(0, 400); }
    const g = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    const moves = (g.match(/^G1 /gm) || []).length; const fil = +(g.match(/filament used \[mm\] = ([\d.]+)/) || [])[1] || 0;
    const inf = info(f); const man = /manifold = yes/.test(inf); const sz = (inf.match(/size_x = ([\d.]+)\s+size_y = ([\d.]+)\s+size_z = ([\d.]+)/) || []).slice(1).map(Number);
    const sizeOk = !size || (sz.length === 3 && size.every((s, i) => Math.abs(s - sz[i]) < 0.1));
    return { ok: !err && moves > 100 && fil > 0 && man && sizeOk, moves, filamentMm: fil, manifold: man, slicerSize: sz, err };
  };
  const cases = [
    ['cube40.stl', 'stl', null, [40, 40, 40]], ['cube40.stl', '3mf', null, [40, 40, 40]], ['cube40.stl', 'obj', null, [40, 40, 40]],
    ['tshape.stl', 'stl', null, [40, 10, 35]], ['tshape.stl', '3mf', null, [40, 10, 35]],
    ['sphere.stl', 'stl', () => { document.getElementById('TWT').value = 60; window.applyTwist(); }, null],
    ['sphere.stl', '3mf', () => { document.getElementById('HLW').value = 2; return window.hollowMesh(); }, [20, 20, 20]],
    ['cube.stl', 'stl', () => { window.elongateAxis = 'y'; window.elongateMode = 'stretch'; document.getElementById('elOMM').value = 12; document.getElementById('EL_O').value = 12; document.getElementById('EL_N').value = 3; return window.elongateDo(); }, [20, 20, 56]],
  ];
  const labels = ['plain', 'plain', 'plain', 'upright T', 'upright T', 'after twist', 'after hollow', 'after elongate ×3'];
  for (let i = 0; i < cases.length; i++) {
    const [src, fmt, edit, size] = cases[i]; await load(src); if (edit) { await ev(edit); await page.waitForTimeout(900); }
    const f = await exp(fmt); if (!f) { rec('Slicer: ' + src + ' ' + labels[i] + ' as ' + fmt.toUpperCase(), false, 'no download'); continue; }
    const r = slice(f, size); rec('Slicer: ' + src + ' ' + labels[i] + ' as ' + fmt.toUpperCase() + ' slices cleanly', r.ok, r);
  }
  // Pattern cut and cleaver halves are the riskiest outputs for slicers.
  await load('cube40.stl'); await ev(() => window.snapCam('front')); await page.waitForTimeout(900); await ev(() => window.__openLoom()); await page.mouse.click(840, 450); await page.waitForTimeout(400);
  await ev(() => { const s = document.getElementById('PT'); s.value = 'voronoi'; s.dispatchEvent(new Event('change')); document.getElementById('XV').value = 3; return window.exeC(); }); await page.waitForTimeout(1200);
  let f = await exp('stl'); let r = slice(f, [40, 40, 40]); rec('Slicer: Voronoi pattern cut cube slices cleanly', r.ok, r);
  await load('cube40.stl'); const n = downloads.length;
  await ev(() => { document.getElementById('SLY').value = 50; window.prvSlice(); document.getElementById('cbPins').checked = true; return window.applySlice(); });
  for (let k = 0; k < 40 && downloads.length < n + 2; k++) await page.waitForTimeout(200);
  for (const h of downloads.slice(n)) { r = slice(h); rec('Slicer: cleaver half ' + path.basename(h).replace(/^\d+-/, '') + ' slices cleanly', r.ok, r); }
};
