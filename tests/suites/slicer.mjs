// Slice Forge: slicing in the browser with three-slicer. Checks the G-code homes, stays on the bed,
// is as tall as the part, has supports when asked, and hands over to Wave Forge.
export default async ({ rec, load, ev, page }) => {
  const slice = async (sup, extra) => {
    await ev(([s, x]) => { document.getElementById('SL_SUP').value = s; if (x) for (const [k, v] of Object.entries(x)) document.getElementById(k).value = v; window.SLICE.gcode = null; return window.sliceRun(); }, [sup, extra || null]);
    for (let i = 0; i < 600; i++) { const done = await ev(() => !window.SLICE.busy); if (done) break; await page.waitForTimeout(250); }
    return ev(() => {
      const g = window.SLICE.gcode || '', st = document.getElementById('slSt').textContent; if (!g) return { ok: false, st };
      const L = g.split('\n'); let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, mxz = 0, e = 0, z = 0, inPart = false;
      for (const l of L) { if (l.startsWith(';LAYER_CHANGE')) inPart = true; if (!inPart) continue; const c = l.split(';')[0]; if (!/^G[01] /.test(c)) continue; const X = c.match(/X(-?[\d.]+)/), Y = c.match(/Y(-?[\d.]+)/), Z = c.match(/Z(-?[\d.]+)/), E = c.match(/E(-?[\d.]+)/);
        if (Z) z = +Z[1]; if (E && +E[1] > 0 && X) { const x = +X[1], y = Y ? +Y[1] : null; mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); if (y !== null) { mny = Math.min(mny, y); mxy = Math.max(mxy, y); } mxz = Math.max(mxz, z); e += +E[1]; } }
      return { ok: true, st, homes: /^G28/m.test(g), layers: (g.match(/^;LAYER_CHANGE/gm) || []).length, x: [mnx, mxx], y: [mny, mxy], maxZ: mxz, e: +e.toFixed(1), len: g.length,
        nan: /NaN|Infinity/.test(g), mode: window.SLICE.modeUsed, waveLoaded: !!window.__waveSrc?.(), sup: (g.match(/^; support(?!=)/gm) || []).length };
    });
  };
  await ev(() => { window.__waveSrc = () => document.getElementById('bWaveClose') && !document.getElementById('bWaveClose').disabled; });
  await load('tshape.stl');
  const size = await ev(() => { const b = new window.T.Box3().setFromObject(window.msh), s = b.getSize(new window.T.Vector3()); return [s.x, s.y, s.z].map(v => +v.toFixed(2)); });
  const h = await ev(() => { const g = window.zUpGeo(window.msh.geometry, window.msh.matrixWorld); g.computeBoundingBox(); return +(g.boundingBox.max.z - g.boundingBox.min.z).toFixed(2); });
  const t0 = Date.now(); const a = await slice('off'); const ms = Date.now() - t0;
  rec('Slice Forge: slices the T-shape with no supports', a.ok && a.homes && a.layers > 20 && a.e > 10 && !a.nan, { ...a, ms, size, h });
  rec('Slice Forge: G-code stays on the 235 mm bed and is centred', a.ok && a.x[0] > 0 && a.x[1] < 235 && a.y[0] > 0 && a.y[1] < 235 && Math.abs((a.x[0] + a.x[1]) / 2 - 117.5) < 25, { x: a.x, y: a.y });
  rec('Slice Forge: G-code is as tall as the part', a.ok && Math.abs(a.maxZ - h) <= 0.25, { maxZ: a.maxZ, h });
  rec('Slice Forge: result opens in the Wave Forge preview', a.ok && a.waveLoaded, { waveLoaded: a.waveLoaded });
  rec('Slice Forge: engine ran in a worker', a.mode === 'worker' ? true : null, { mode: a.mode });
  const b = await slice('tree');
  rec('Slice Forge: tree supports add support toolpaths under the overhangs', b.ok && b.sup > 0 && b.e > a.e, { sup: b.sup, e: b.e, noSupE: a.e, st: b.st });
  const c = await slice('grid', { SL_PR: 'a1m', SL_LH: '0.28', SL_MAT: 'PETG' });
  rec('Slice Forge: grid supports on a smaller printer with thicker layers', c.ok && c.sup > 0 && c.layers < a.layers && c.x[1] < 180 && c.y[1] < 180 && /M104 S240|M109 S240/.test(await ev(() => window.SLICE.gcode.slice(0, 3000))), { layers: c.layers, x: c.x, y: c.y, st: c.st });
  const w = await slice('waves', { SL_PR: 'n4', SL_LH: '0.2', SL_MAT: 'PLA' });
  const wv = await ev(() => { const t = document.getElementById('waveSt')?.textContent || ''; return { st: t, out: (window.WAVE_OUT_LEN = (document.getElementById('bWaveDl') && !document.getElementById('bWaveDl').disabled)) }; });
  rec('Slice Forge: WAVES mode slices without supports and runs Wave Forge', w.ok && w.sup === 0 && wv.out, { sup: w.sup, wave: wv });
  // too big for the bed: refuses with a message and writes nothing
  await ev(() => { window.msh.scale.multiplyScalar(10); window.msh.updateMatrixWorld(true); });
  const big = await slice('off');
  rec('Slice Forge: refuses a part that is too big for the bed', !big.ok && /too big/i.test(big.st), { st: big.st });
  await ev(() => { window.msh.scale.multiplyScalar(0.1); window.msh.updateMatrixWorld(true); });
  const src = await ev(() => { const a = document.getElementById('srcL'); return a ? { href: a.href, target: a.target, shown: a.getBoundingClientRect().width > 0 } : null; });
  rec('Source link: header links to the public source code', !!src && src.href === 'https://github.com/q-killer/p3dk' && src.target === '_blank' && src.shown, src);
};
