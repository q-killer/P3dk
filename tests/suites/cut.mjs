import { execSync } from 'child_process';
export default async ({ rec, load, ev, near, page, downloads, TESTS }) => {
  const clickFront = async () => { await ev(() => { window.snapCam('front'); }); await page.waitForTimeout(900); await ev(() => window.__openLoom()); await page.mouse.click(840, 450); await page.waitForTimeout(400); return ev(() => ({ n: window.selFaces.length, xct: document.getElementById('XCT').disabled })); };
  const pats = ['hex','tri','hypTri','sq','brick','diamond','moroccan','herringbone','circuit','islamic','voronoi','char'];
  for (const p of pats) {
    await load('cube40.stl'); const sel = await clickFront();
    if (!sel.n) { rec('Pattern cut: ' + p, false, { err: 'face not selected', sel }); continue; }
    const t0 = Date.now();
    await ev(pt => { const s = document.getElementById('PT'); s.value = pt; s.dispatchEvent(new Event('change')); document.getElementById('XV').value = 3; document.getElementById('C').value = 10; document.getElementById('W').value = 2; return window.exeC(); }, p);
    // the status line updates on the next animation frame, which can lag on a slow machine: wait for it, up to 5 s
    await page.waitForTimeout(500); let s = ''; for (let i = 0; i < 25 && !/COMPLETE|SAVED|ERR/.test(s); i++) { s = await ev(() => window.__sts()); if (!/COMPLETE|SAVED|ERR/.test(s)) await page.waitForTimeout(200); } const a = await ev(() => window.__an());
    rec('Pattern cut: ' + p, /COMPLETE|SAVED/.test(s) && a.watertight && a.manifold?.ok && a.vol < 64000 && a.vol > 50000, { sts: s, vol: a.vol, tris: a.tris, genus: a.manifold?.genus, ms: Date.now()-t0 });
  }
  // emboss (negative depth)
  await load('cube40.stl'); await clickFront();
  await ev(() => { document.getElementById('PT').value='hex'; document.getElementById('XV').value = -2; return window.exeC(); }); await page.waitForTimeout(500);
  let a = await ev(() => window.__an()); rec('Pattern emboss (raised, depth −2)', a.watertight && a.vol > 64000, { vol: a.vol, sts: await ev(() => window.__sts()) });
  // Skin deep
  await load('cube40.stl'); await clickFront();
  await ev(() => { document.getElementById('cbSkin').checked = true; window.togSkin(); document.getElementById('PT').value='sq'; return window.exeC(); }); await page.waitForTimeout(800);
  a = await ev(() => window.__an()); rec('Skin Deep (pattern through whole part)', a.watertight && a.vol < 64000, { vol: a.vol, genus: a.manifold?.genus, sts: await ev(() => window.__sts()) });
  await ev(() => { document.getElementById('cbSkin').checked = false; window.togSkin(); });
  // Cleaver
  const exp = async (fn) => { const n = downloads.length; await ev(fn); for (let i=0;i<40 && downloads.length<n+2;i++) await page.waitForTimeout(200); return downloads.slice(n); };
  await load('cube40.stl');
  const files = await exp(() => { document.getElementById('SLY').value = 50; window.prvSlice(); document.getElementById('cbPins').checked = true; return window.applySlice(); });
  const parts = files.map(f => ({ f: f.split('/').pop(), b: JSON.parse(execSync('python3 ' + TESTS + '/bbox.py ' + f).toString()) }));
  rec('Occam Cleaver: slice into 2 halves with pins (downloads)', files.length === 2, { parts, sts: await ev(() => window.__sts()) });
  for (const f of files) { await page.setInputFiles('#F', f); await page.waitForTimeout(600); const h = await ev(() => window.__an()); rec('Cleaver half ' + f.split('/').pop() + ' is watertight', h.watertight && h.manifold?.ok, { vol: h.vol, size: h.size, genus: h.manifold?.genus }); }
  await load('sphere.stl');
  await ev(() => { document.getElementById('cbPins').checked = false; document.getElementById('SLY').value = 50; window.prvSlice(); return window.applySlice(true); }); await page.waitForTimeout(600);
  a = await ev(() => window.__an()); rec('Occam Cleaver: keep half A only (sphere)', a.watertight && a.vol < 2200 && a.vol > 1500, { a, sts: await ev(() => window.__sts()) });
  // Pin tool (hole + boss)
  for (const mode of ['hole','boss']) {
    await load('cube40.stl'); await ev(() => window.snapCam('front')); await page.waitForTimeout(900);
    await ev(m => window.startDrag({}, m), mode); await ev(() => window.__openLoom()); await page.mouse.click(840, 450); await page.waitForTimeout(200);
    await page.mouse.move(850, 450); await page.mouse.click(850, 450); await page.waitForTimeout(200);
    await ev(() => { window.cD1 = 6; window.cD2 = 10; window.updateCylPrv(); return window.runCylCut(); }); await page.waitForTimeout(600);
    a = await ev(() => window.__an()); const expV = 64000 + (mode==='hole' ? -1 : 1) * Math.PI*9*10;
    rec('Hephaestus pin: ' + mode + ' 6 mm × 10 mm', a.watertight && Math.abs(a.vol - expV) < 60, { vol: a.vol, expected: +expV.toFixed(1), sts: await ev(() => window.__sts()) });
  }
};
