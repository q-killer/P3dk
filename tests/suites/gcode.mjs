// Wave Forge from a G-code file the user opens (.gcode and .gco), and the Slice Forge settings
// that had no test before Dec 15, 2026: download, brim, infill, walls, pattern and printer presets.
import fs from 'fs'; import path from 'path';
export default async ({ rec, load, loadPath, ev, page, downloads, OUT }) => {
  const W = path.join(OUT, 'gcode-work'); fs.mkdirSync(W, { recursive: true });
  const w = ms => page.waitForTimeout(ms);
  const sts = async () => { await w(200); return ev(() => window.__sts()); }; // the status line updates on the next frame
  const safe = async (name, fn) => { try { await fn(); } catch (e) { rec(name, false, { threw: e.message }); } };
  const slice = async (set) => {
    await ev(x => { for (const [k, v] of Object.entries(x || {})) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = v; else e.value = v; } window.SLICE.gcode = null; return window.sliceRun(); }, set);
    for (let i = 0; i < 600; i++) { if (await ev(() => !window.SLICE.busy)) break; await w(250); }
    return ev(() => {
      const g = window.SLICE.gcode || ''; let e = 0, inPart = false, walls = 0;
      for (const l of g.split('\n')) { if (l.startsWith(';LAYER_CHANGE')) inPart = true; if (!inPart) continue; if (/^;TYPE:.*(wall|perimeter)/i.test(l)) walls++; const c = l.split(';')[0], E = c.match(/^G1 .*E(-?[\d.]+)/); if (E && +E[1] > 0) e += +E[1]; }
      return { ok: g.length > 200, len: g.length, e: +e.toFixed(1), walls, brim: /brim|skirt/i.test(g), st: document.getElementById('slSt').textContent };
    });
  };
  const dlAfter = async (fn) => { const n = downloads.length; await ev(fn); for (let i = 0; i < 40 && downloads.length === n; i++) await w(200); return downloads.length > n ? downloads[downloads.length - 1] : null; };
  const defaults = { SL_PR: 'n4', SL_MAT: 'PLA', SL_SUP: 'off', SL_LH: '0.2', SL_W: '2', SL_IN: '15', SL_PAT: 'gyroid', cbSlBrim: false };

  // ── Slice Forge settings ────────────────────────────────────────────────────────────────
  await load('tshape.stl');
  const base = await slice(defaults);
  rec('Slice Forge: slices with the default settings', base.ok, base);
  await safe('Slice download', async () => {
    const f = await dlAfter(() => window.sliceDownload()); const txt = f ? fs.readFileSync(f, 'utf8') : '';
    rec('Slice Forge: G-CODE button downloads the sliced file', !!f && /\.gcode$/.test(f) && txt.length > 200 && /^G28/m.test(txt), { file: f && path.basename(f), bytes: txt.length });
  });
  await safe('Slice infill', async () => {
    const r = await slice({ ...defaults, SL_IN: '40' });
    rec('Slice Forge: more infill uses more filament', r.ok && r.e > base.e * 1.05, { infill15: base.e, infill40: r.e });
  });
  await safe('Slice walls', async () => {
    const r = await slice({ ...defaults, SL_W: '4' });
    rec('Slice Forge: more walls uses more filament', r.ok && r.e > base.e, { walls2: base.e, walls4: r.e });
  });
  await safe('Slice brim', async () => {
    const r = await slice({ ...defaults, cbSlBrim: true });
    rec('Slice Forge: brim adds filament around the first layer', r.ok && r.e > base.e, { noBrim: base.e, brim: r.e });
  });
  await safe('Slice pattern', async () => {
    const out = {}; for (const p of ['grid', 'honeycomb', 'cubic', 'rectilinear']) { const r = await slice({ ...defaults, SL_PAT: p }); out[p] = r.ok ? r.e : r.st; }
    rec('Slice Forge: every infill pattern slices', Object.values(out).every(v => typeof v === 'number' && v > 10), out);
  });
  await safe('Slice materials', async () => {
    const out = {}; for (const m of ['PETG', 'ABS', 'TPU']) { const r = await slice({ ...defaults, SL_MAT: m }); out[m] = r.ok ? await ev(() => (window.SLICE.gcode.match(/M10[49] S(\d+)/) || [])[1] || '') : r.st; }
    rec('Slice Forge: each material sets its own nozzle temperature', Object.values(out).every(v => /^\d{3}$/.test(v)) && new Set(Object.values(out)).size >= 2, out);
  });
  await safe('Printer presets', async () => {
    const bed = await ev(() => { const s = document.getElementById('SL_PR'), r = {}; for (const o of s.options) { s.value = o.value; s.dispatchEvent(new Event('change')); r[o.value] = document.getElementById('slBed').textContent; } s.value = 'n4'; s.dispatchEvent(new Event('change')); return r; });
    rec('Slice Forge: each printer shows its own bed size', Object.keys(bed).length >= 8 && Object.values(bed).every(t => /\d+×\d+×\d+ mm/.test(t)) && new Set(Object.values(bed)).size >= 4, bed);
  });

  // ── Wave Forge from a file ──────────────────────────────────────────────────────────────
  const src = await (async () => { await slice(defaults); return ev(() => window.SLICE.gcode); })();
  const gfile = path.join(W, 'tshape.gcode'), gcofile = path.join(W, 'tshape.gco'); fs.writeFileSync(gfile, src || ''); fs.writeFileSync(gcofile, src || '');
  const state = async () => { await w(200); return ev(() => ({ sts: window.__sts(), wave: !document.getElementById('bWave').disabled, dl: !document.getElementById('bWaveDl').disabled, close: !document.getElementById('bWaveClose').disabled, st: document.getElementById('waveSt').textContent, lv: document.getElementById('wvLv').textContent, max: +document.getElementById('WV_L').max })); };
  await safe('Wave open', async () => {
    await ev(() => window.waveClose()); await loadPath(gfile, 1500); const a = await state();
    rec('Wave Forge: opening a .gcode file loads it for preview', /G-CODE LOADED/.test(a.sts) && a.wave && !a.dl && a.close && a.max > 20, a);
    await ev(() => window.waveClose()); await loadPath(gcofile, 1500); const b = await state();
    rec('Wave Forge: opening a .gco file works too', /G-CODE LOADED/.test(b.sts) && b.wave, b);
  });
  await safe('Wave run', async () => {
    await ev(() => window.waveRun()); for (let i = 0; i < 120; i++) { if (!/FINDING/.test(await sts())) break; await w(250); }
    const a = await state();
    rec('Wave Forge: ADD WAVES finds the T-shape overhangs and turns them into waves', a.dl && /wave/i.test(a.st) && !/ERR/.test(a.sts), a);
    const f = await dlAfter(() => window.waveDownload()); const txt = f ? fs.readFileSync(f, 'utf8') : '';
    rec('Wave Forge: download gives a -waves.gcode file with the waves in it', !!f && /-waves\.gcode$/.test(f) && txt.length > (src || '').length * 0.5 && /Wave/i.test(txt), { file: f && path.basename(f), bytes: txt.length, srcBytes: (src || '').length });
  });
  await safe('Wave layers', async () => {
    await ev(() => window.waveLayer(5)); const a = await state();
    rec('Wave Forge: the layer slider shows only the first layers', a.lv === '5', { shown: a.lv, max: a.max });
  });
  await safe('Wave close', async () => {
    await ev(() => window.waveClose()); const a = await state(); const vis = await ev(() => window.msh ? window.msh.visible : null);
    rec('Wave Forge: CLOSE removes the preview, turns its buttons off and shows the part again', !a.wave && !a.dl && !a.close && /CLOSED/.test(a.sts) && vis !== false, { ...a, partVisible: vis });
  });
  await safe('Wave G91', async () => {
    const bad = path.join(W, 'relative.gcode'); fs.writeFileSync(bad, 'G28\nG90\nG1 Z0.2\n;LAYER_CHANGE\n;Z:0.2\nG91\nG1 X10 Y0 E1\nG1 X0 Y10 E1\n');
    await loadPath(bad, 800); const a = await state();
    rec('Wave Forge: a file with relative moves (G91) is refused with a message', /G-CODE ERR/.test(a.sts) && /G91/.test(a.sts) && !a.wave, a);
  });
  await safe('Wave without file', async () => {
    await ev(() => window.waveClose()); await ev(() => window.waveRun()); const s = await sts();
    rec('Wave Forge: ADD WAVES with no file asks for one', /OPEN A \.GCODE/.test(s), { sts: s });
  });
};
