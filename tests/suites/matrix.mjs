// Every operation × several shapes. After each one the part must still be printable
// (watertight, manifold, positive volume, no broken triangles), and the result is compared
// with a saved fingerprint so any change to an operation's output is caught.
// UPDATE_GOLDEN=1 rewrites golden/golden.json after a deliberate change.
import fs from 'fs'; import path from 'path';
export default async ({ rec, load, ev, page, TESTS }) => {
  const GOLD = path.join(TESTS, 'golden', 'golden.json');
  const gold = fs.existsSync(GOLD) && !process.env.UPDATE_GOLDEN ? JSON.parse(fs.readFileSync(GOLD, 'utf8')) : null; const fresh = {};
  const w = ms => page.waitForTimeout(ms);
  const set = (vals) => ev(v => { for (const [k, x] of Object.entries(v)) { if (k.startsWith('w.')) window[k.slice(2)] = x; else document.getElementById(k).value = x; } }, vals);
  const clickFront = async () => { await ev(() => window.snapCam('front')); await w(1500); await ev(() => window.__openLoom()); await page.mouse.click(840, 450); await w(400); return ev(() => window.selFaces.length); };
  const ops = {
    heal: async () => ev(() => window.healMesh()),
    'twist 45°': async () => { await set({ TWT: 45 }); return ev(() => window.applyTwist()); },
    'smooth 2': async () => { await set({ RND: 2 }); return ev(() => window.applyRounding()); },
    'hollow 2 mm': async () => { await set({ HLW: 2 }); return ev(() => window.hollowMesh()); },
    'elongate Y +10': async () => { await set({ 'w.elongateAxis': 'y', 'w.elongateMode': 'stretch', elOMM: 10, EL_O: 10, EL_N: 1, EL_P: 50 }); return ev(() => window.elongateDo()); },
    'compress X −4': async () => { await set({ 'w.elongateAxis': 'x', 'w.elongateMode': 'compress', elOMM: 4, EL_O: 4, EL_N: 1, EL_P: 50 }); return ev(() => window.elongateDo()); },
    'cleaver keep A': async () => { await set({ SLY: 50 }); await ev(() => { window.prvSlice(); return window.applySlice(true); }); },
    'pattern hex 2 mm': async () => { if (!(await clickFront())) throw new Error('front face not selected'); await ev(() => { const s = document.getElementById('PT'); s.value = 'hex'; s.dispatchEvent(new Event('change')); document.getElementById('XV').value = 2; document.getElementById('C').value = 8; document.getElementById('W').value = 2; return window.exeC(); }); },
  };
  for (const shape of ['cube40.stl', 'sphere.stl', 'tshape.stl']) for (const [name, fn] of Object.entries(ops)) {
    if (name.startsWith('pattern') && shape !== 'cube40.stl') continue;
    const key = shape.replace('.stl', '') + ' / ' + name;
    await load(shape); await ev(() => { const p = document.getElementById('cbPins'); if (p) p.checked = false; }); let err = null; try { await fn(); } catch (e) { err = e.message; } await w(900);
    const a = await ev(() => window.__an()); const sts = await ev(() => window.__sts());
    const inv = { watertight: a.watertight, manifold: !!a.manifold?.ok, positive: a.vol > 0, finite: a.size.every(Number.isFinite), noFlipped: a.flipped === 0, noDegenerate: a.degen === 0, volumesAgree: !!a.manifold?.ok && Math.abs(a.manifold.vol - a.vol) <= Math.max(0.5, a.vol * 0.005), noError: !err && !/ERR/.test(sts) };
    const bad = Object.entries(inv).filter(([, v]) => !v).map(([k]) => k);
    rec('Invariant: ' + key + ' stays printable', bad.length === 0, { failed: bad, err, sts, an: a });
    const fp = { tris: a.tris, vol: +a.vol.toFixed(1), size: a.size }; fresh[key] = fp;
    if (gold && gold[key]) { const g = gold[key]; const loose = name.startsWith('pattern'); // the pattern lands where the test clicks, which shifts by a pixel between runs
      const ok = (loose ? Math.abs(g.tris - fp.tris) <= g.tris * 0.02 : g.tris === fp.tris) && Math.abs(g.vol - fp.vol) <= Math.max(0.2, Math.abs(g.vol) * (loose ? 0.002 : 0.001)) && g.size.every((s, i) => Math.abs(s - fp.size[i]) <= 0.02);
      rec('Golden: ' + key + ' output unchanged', ok, { saved: g, now: fp }); }
    else rec('Golden: ' + key + ' fingerprint ' + (gold ? 'missing from golden file' : 'saved'), gold ? false : null, fp);
  }
  if (!gold) { fs.mkdirSync(path.dirname(GOLD), { recursive: true }); fs.writeFileSync(GOLD, JSON.stringify(fresh, null, 1)); }
};
