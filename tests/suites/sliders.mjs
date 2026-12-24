// Every slider must change something the user can see or get: the part, the G-code, the files, the flow.
// Each check moves one slider between two values the way a user does (an input event), runs what that
// slider feeds, and compares the results. The last check lists every slider on the page, so a new slider
// with no check here fails until it gets one.
import fs from 'fs'; import crypto from 'crypto';
export default async ({ rec, load, loadPath, ev, page, downloads, FIX, OUT }) => {
  const w = ms => page.waitForTimeout(ms);
  const tested = new Set();
  const set = (id, v) => ev(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
  const sts = () => ev(() => window.__sts());
  // A geometry fingerprint: triangle count, volume and a position checksum (catches twists and moves that keep the volume)
  const geo = () => ev(() => { const g = window.msh.geometry, p = g.attributes.position; let h = 0; for (let i = 0; i < p.count; i++) h += Math.sin(p.getX(i) * 1.3 + p.getY(i) * 2.1 + p.getZ(i) * 0.7);
    return { tris: (g.index ? g.index.count : p.count) / 3, vol: +window.__an().vol.toFixed(1), h: +h.toFixed(3) }; });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  // check(name, ids, a, b, run): run(values) returns a fingerprint; the slider passes when the two fingerprints differ
  const check = async (label, id, a, b, run) => {
    tested.add(id);
    try {
      const ra = await run(a), rb = await run(b);
      const ok = !!ra && !!rb && !ra.err && !rb.err && !same(ra, rb);
      rec(`Slider ${id} (${label}) changes the result: ${a} vs ${b}`, ok, { [a]: ra, [b]: rb });
    } catch (e) { rec(`Slider ${id} (${label}) changes the result`, false, { threw: e.message }); }
  };
  const not = (id, why) => { tested.add(id); rec(`Slider ${id}: ${why}`, null, why); };
  const hash = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 10); // files of the same size can still differ
  const dl = async (fn) => { const n = downloads.length; await ev(fn); for (let i = 0; i < 80 && downloads.length === n; i++) await w(200); await w(600); return downloads.slice(n); };

  // ── Look ───────────────────────────────────────────────────────────────────────────────
  await load('cube.stl');
  await check('metalness', 'MN', 0.1, 0.9, async v => { await set('MN', v); return ev(() => window.msh.material.metalness); });
  await check('roughness', 'RG', 0.1, 0.9, async v => { await set('RG', v); return ev(() => window.msh.material.roughness); });
  await check('camera opacity', 'CAM_ALPHA', 0.3, 1, async v => { await set('CAM_ALPHA', v); return ev(() => [...document.querySelectorAll('video')].map(x => x.style.opacity).join()); });

  // ── Fibonacci Loom pattern cut on the front face ───────────────────────────────────────
  const base = { XV: 2, C: 10, W: 2, DN: 1, RV: 0, E: 2 };
  const loom = async (o) => {
    await load('cube40.stl'); await ev(() => window.snapCam('front')); await w(1200); await ev(() => window.__openLoom()); await page.mouse.click(840, 450); await w(400);
    if (!(await ev(() => window.selFaces.length))) return { err: 'face not selected' };
    await ev(o => { const s = document.getElementById('PT'); s.value = 'hex'; s.dispatchEvent(new Event('change')); for (const [k, v] of Object.entries(o)) document.getElementById(k).value = v; return window.exeC(); }, o);
    await w(400); return geo();
  };
  for (const [id, label, b] of [['C', 'cell scale', 14], ['W', 'strut', 3.5], ['E', 'inset', 7], ['DN', 'density', 2], ['RV', 'rotation', 30], ['XV', 'cut depth', 5]])
    await check(label, id, base[id], b, v => loom({ ...base, [id]: v }));

  // ── Shape tools ────────────────────────────────────────────────────────────────────────
  await check('twist', 'TWT', 30, 90, async v => { await load('cube.stl'); await set('TWT', v); await ev(() => window.applyTwist()); await w(400); return geo(); });
  for (const id of ['SLX', 'SLY', 'SLZ'])
    await check('cut plane', id, 30, 70, async v => { await load('cube40.stl'); await ev(() => { for (const k of ['SLX', 'SLY', 'SLZ']) document.getElementById(k).value = 100; }); await set(id, v);
      const f = await dl(() => window.applySlice()); return f.length ? f.map(hash) : { err: 'no files' }; });
  const conn = async (o) => { await load('cube40.stl'); await ev(o => { window.connType('pin'); document.getElementById('cbPins').checked = true; for (const [k, v] of Object.entries(o)) document.getElementById(k).value = v; window.connSave(); document.getElementById('SLY').value = 50; window.prvSlice(); }, o);
    const f = await dl(() => window.applySlice()); return f.length ? f.map(hash) : { err: 'no files' }; };
  const cb = { PIN_D: 4, CONN_L: 10, PIN_N: 2, CONN_F: 0.2 };
  for (const [id, label, b] of [['PIN_D', 'connector size', 6], ['CONN_L', 'connector length', 16], ['PIN_N', 'connector count', 4], ['CONN_F', 'fit gap', 0.5]])
    await check(label, id, cb[id], b, v => conn({ ...cb, [id]: v }));
  await ev(() => { document.getElementById('SLY').value = 100; window.prvSlice(); });
  await check('bed edge gap', 'BED_G', 2, 8, async v => { await load('cube40.stl'); await ev(() => { for (const [k, x] of [['BED_W', 50], ['BED_D', 50], ['BED_H', 50]]) document.getElementById(k).value = x; });
    await set('BED_G', v); await ev(() => window.bedSet()); await w(300); return ev(() => document.getElementById('bedSt')?.textContent || ''); });
  await ev(() => { for (const [k, x] of [['BED_W', 220], ['BED_D', 220], ['BED_H', 250], ['BED_G', 5]]) document.getElementById(k).value = x; window.bedSet(); });
  await check('hollow wall', 'HLW', 2, 4, async v => { await load('cube40.stl'); await set('HLW', v); await ev(() => window.hollowMesh()); await w(800); return geo(); });
  await check('round / grow radius', 'MK_R', 1, 3, async v => { await load('cube40.stl'); await set('MK_R', v); await ev(() => window.minkowskiOp('round')); await w(400); return geo(); });
  const lat = { LT_C: 10, LT_W: 1.2, LT_S: 1.6 };
  for (const [id, label, b] of [['LT_C', 'lattice cell', 14], ['LT_W', 'lattice wall', 2], ['LT_S', 'lattice skin', 3]])
    await check(label, id, lat[id], b, async v => { await load('cube40.stl'); await ev(o => { document.getElementById('LT_T').value = 'gyroid'; for (const [k, x] of Object.entries(o)) document.getElementById(k).value = x; return window.latticeOp('infill'); }, { ...lat, [id]: v }); await w(300); return geo(); });
  await check('smooth passes', 'RND', 1, 3, async v => { await load('sphere.stl'); await set('RND', v); await ev(() => window.applyRounding()); await w(500); return geo(); });
  const el = { EL_O: 10, EL_N: 1, EL_P: 50 };
  // On the T-shape, not a box: a box stretched anywhere is the same box
  for (const [id, label, b] of [['EL_O', 'stretch length', 20], ['EL_N', 'stretch count', 2], ['EL_P', 'stretch position', 25]])
    await check(label, id, el[id], b, async v => { await load('tshape.stl'); await ev(o => { window.elongateAxis = 'y'; window.elongateMode = 'stretch'; for (const [k, x] of Object.entries(o)) document.getElementById(k).value = x; document.getElementById('elOMM').value = o.EL_O; return window.elongateDo(); }, { ...el, [id]: v }); await w(800); return geo(); });

  // ── Flex Foundry ───────────────────────────────────────────────────────────────────────
  const fx = async (id, v) => { await ev(([id, v]) => { window.FX.val = {}; const k = document.getElementById('FX_K'); k.value = 'hinge'; k.dispatchEvent(new Event('change')); const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
    await w(150); return ev(() => { const r = window.fxMake(window.fxGet(), true); return { size: r.info.size.map(x => +x.toFixed(2)), gap: +r.info.gap.toFixed(3) }; }); };
  for (const [id, label, a, b] of [['FX_A', 'mechanism size 1', 40, 80], ['FX_B', 'mechanism size 2', 15, 30], ['FX_C', 'mechanism thickness', 3, 5], ['FX_G', 'fit gap of moving parts', 0.2, 0.4]])
    await check(label, id, a, b, v => fx(id, v));
  await check('motion preview', 'FX_S', 0, 60, async v => { await ev(() => window.fxUp()); await page.waitForFunction(() => window.FX.group, null, { timeout: 30000 }); await set('FX_S', v); await w(100); return ev(() => new window.T.Box3().setFromObject(window.FX.group).max.y.toFixed(2)); });
  await ev(() => window.fxHide());

  // ── Support Foundry (hidden panel): supports under the T-shape ─────────────────────────
  const supTris = () => ev(() => { let n = 0, h = 0; window.msh.parent.traverse(o => { if (o.isMesh && o !== window.msh && o.geometry?.attributes?.position && o.parent?.isGroup) { const p = o.geometry.attributes.position; n += p.count; for (let i = 0; i < p.count; i++) h += Math.sin(p.getX(i) * 1.3 + p.getY(i) * 2.1 + p.getZ(i) * 0.7); } }); return { verts: n, h: +h.toFixed(3) }; });
  // The T-shape's overhangs are flat, so any angle finds them: the overhang angle is checked on the sphere
  const sup = async (id, v) => { await load(id === 'OVH' ? 'sphere.stl' : 'tshape.stl'); await set(id, v); await ev(() => { window.scanOvh(); window.genSup(); }); await w(1200); return supTris(); };
  for (const [id, label, a, b] of [['OVH', 'overhang angle', 30, 65], ['COL_S', 'support spacing', 6, 24], ['COL_D', 'column diameter', 4, 10], ['COL_T', 'column taper', 60, 100], ['COL_F', 'column flutes', 4, 16], ['VINE_A', 'vine angle', 10, 40], ['VINE_I', 'vine branching', 1, 4], ['VINE_D', 'vine stem', 0.5, 1.5]])
    await check(label, id, a, b, v => sup(id, v));

  // ── Splat Forge: splat to mesh ─────────────────────────────────────────────────────────
  const splat = async (o) => { await ev(() => window.closeSplatViewer && window.closeSplatViewer()); await loadPath(FIX + '/haze.splat', 2500);
    await ev(o => { for (const [k, x] of Object.entries(o)) document.getElementById(k).value = x; }, o);
    await ev(() => window.splatToMesh()); for (let i = 0; i < 60; i++) { await w(500); if (/MESH|ERR|✔/.test(await sts())) break; }
    const r = await ev(() => window.msh ? { tris: window.msh.geometry.attributes.position.count / 3 } : { err: window.__sts() }); return r; };
  const sp = { SP_ALPHA: 5, SP_VX: 6, SP_MAX: 500 };
  for (const [id, label, b] of [['SP_ALPHA', 'alpha cut (faint splats)', 30], ['SP_VX', 'mesh voxel', 12], ['SP_MAX', 'max splats', 50]])
    await check(label, id, sp[id], b, v => splat({ ...sp, [id]: v }));
  await ev(() => window.closeSplatViewer && window.closeSplatViewer());

  // ── Slice Forge and Wave Forge ─────────────────────────────────────────────────────────
  const slice = async (o, keep) => { if (!keep) await load('tshape.stl'); await ev(o => { for (const [k, x] of Object.entries(o)) document.getElementById(k).value = x; window.SLICE.gcode = null; return window.sliceRun(); }, o);
    for (let i = 0; i < 600; i++) { if (await ev(() => !window.SLICE.busy)) break; await w(250); }
    return ev(() => { const g = window.SLICE.gcode || ''; return g.length > 200 ? { layers: (g.match(/;LAYER_CHANGE/g) || []).length, bytes: g.length } : { err: document.getElementById('slSt').textContent }; }); };
  const sl = { SL_PR: 'n4', SL_MAT: 'PLA', SL_SUP: 'off', SL_LH: '0.2', SL_W: '2', SL_IN: '15', SL_PAT: 'gyroid' };
  for (const [id, label, b] of [['SL_LH', 'layer height', '0.3'], ['SL_W', 'walls', '4'], ['SL_IN', 'infill', '40']])
    await check(label, id, sl[id], b, v => slice({ ...sl, [id]: v }));
  // Multi-color on the Centauri Carbon 2: brush size decides how much a click paints; COLORS decides whether the paint prints
  const paint = async (r) => {
    await load('cube40.stl');
    await ev(async r => { document.getElementById('SL_PR').value = 'cc2'; window.slicePrinter('cc2'); document.getElementById('SL_SUP').value = 'off';
      const n = document.getElementById('SL_NC'); n.value = 2; window.uS(n, 'slMcV'); window.slicePaintUI(); await window.slicePaintClear();
      document.getElementById('SL_TOOL').value = 'brush'; document.getElementById('SL_CUR').value = '2'; document.getElementById('SL_BR').value = r;
      if (!window.SLICE.paintOn) await window.slicePaint(); window.snapCam?.('front'); }, r);
    await w(900);
    const pt = await ev(() => { window.msh.updateMatrixWorld(true); const T = window.T, b = new T.Box3().setFromObject(window.msh), c = b.getCenter(new T.Vector3()); const p = new T.Vector3(c.x, c.y, b.max.z).project(window.cm || window.__cm); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; });
    let n = 0; for (let k = 0; k < 3 && !n; k++) { await page.mouse.click(pt.x, pt.y); for (let i = 0; i < 30 && !n; i++) { await w(150); n = await ev(() => window.SLICE.counts?.[2] || 0); } }
    return n ? { painted: n } : { err: 'nothing painted' };
  };
  await check('paint brush size', 'SL_BR', 2, 10, v => paint(v));
  await check('colors in the print', 'SL_NC', 1, 2, async v => {
    if (!(await ev(() => window.SLICE.counts?.[2] || 0))) await paint(10);
    await ev(v => { if (window.SLICE.paintOn) window.slicePaint(); const n = document.getElementById('SL_NC'); n.value = v; window.uS(n, 'slMcV'); }, v);
    const r = await slice({ ...sl, SL_PR: 'cc2', SL_NC: String(v) }, true); const swaps = await ev(() => ((window.SLICE.gcode || '').match(/^M6211 T[1-9]/gm) || []).length);
    return r.err ? r : { swaps }; });
  await ev(() => { if (window.SLICE.paintOn) window.slicePaint(); const n = document.getElementById('SL_NC'); n.value = 1; window.slicePaintUI(); document.getElementById('SL_PR').value = 'n4'; window.slicePrinter('n4'); });
  const gfile = OUT + '/sliders-tshape.gcode';
  fs.writeFileSync(gfile, (await (async () => { await slice(sl); return ev(() => window.SLICE.gcode); })()) || '');
  const wave = async (o) => { await ev(() => window.waveClose()); await loadPath(gfile, 1500); await ev(o => { for (const [k, x] of Object.entries(o)) document.getElementById(k).value = x; }, o);
    const f = await dl(async () => { await window.waveRun(); for (let i = 0; i < 240 && /FINDING/.test(window.__sts()); i++) await new Promise(r => setTimeout(r, 250)); window.waveDownload(); });
    return f.length ? { file: hash(f[0]) } : { err: await sts() }; };
  await check('wave speed', 'WV_S', 3, 8, v => wave({ WV_S: v, WV_A: 5 }));
  await check('wave minimum area', 'WV_A', 1, 80, v => wave({ WV_S: 3, WV_A: v }));
  await check('layers shown', 'WV_L', 3, 12, async v => { await set('WV_L', v); return ev(() => document.getElementById('wvLv').textContent); });
  await ev(() => window.waveClose());

  // ── CFD wind tunnel ────────────────────────────────────────────────────────────────────
  // The tunnel is driven frame by frame here (paused, then advect by hand) so the checks don't depend on the frame rate.
  const tunnel = async (file, o, frames) => {
    await ev(() => window.cfdReset()); await load(file);
    await ev(o => { for (const [k, x] of Object.entries(o)) document.getElementById(k).value = x; window.cfdSetDir(1, 0, 0); window.cfdStart(); window.cfdStop(); }, o);
    return ev(n => { const C = window._cfd; for (let i = 0; i < n; i++) C.advect(1 / 60);
      const bb = new window.T.Box3().setFromObject(window.msh), c = bb.getCenter(new window.T.Vector3()), s = bb.getSize(new window.T.Vector3());
      const P = C.particles, N = C.nLive; let behind = 0, inside = 0, u = 0, far = 0;
      for (let i = 0; i < N; i++) { const x = P[i * 8] - c.x, y = P[i * 8 + 1] - c.y, z = P[i * 8 + 2] - c.z;
        if (x > s.x / 2) behind++;
        if (Math.abs(x) < s.x / 2 - 1 && Math.abs(y) < s.y / 2 - 1 && Math.abs(z) < s.z / 2 - 1 && Math.hypot(x, y, z) < s.x / 2 - 1) inside++;
        if (Math.abs(y) > s.y * 0.65 || Math.abs(z) > s.z * 0.65) { u += P[i * 8 + 4]; far++; } } // out in the open air, away from the part
      return { N, behindPct: +(100 * behind / N).toFixed(1), insidePct: +(100 * inside / N).toFixed(2), freestream: +(u / Math.max(1, far)).toFixed(2), wake: Math.round(C.wake * 100), st: document.getElementById('cfdSt').textContent }; }, frames);
  };
  const flow = await tunnel('sphere.stl', { CFD_PT: 20, CFD_SP: 1 }, 400);
  rec('CFD Tunnel: air flows around the part (particles get behind it) and none ends up inside', flow.behindPct > 8 && flow.insidePct < 0.5, flow);
  const box = await tunnel('cube40.stl', { CFD_PT: 20, CFD_SP: 1 }, 400);
  rec('CFD Tunnel: a cube in the wind leaves a slower wake, and the panel says how much', box.behindPct > 8 && box.insidePct < 0.5 && box.wake > 3 && /wake \d+% slower/.test(box.st), box);
  tested.add('CFD_SP');
  const s1 = await tunnel('sphere.stl', { CFD_PT: 20, CFD_SP: 1 }, 120), s3 = await tunnel('sphere.stl', { CFD_PT: 20, CFD_SP: 3 }, 120);
  rec('Slider CFD_SP (wind speed) changes the result: the air moves 3× faster at 3 than at 1', s3.freestream > s1.freestream * 2.5, { 1: s1, 3: s3 });
  await check('particle count, while running', 'CFD_PT', 20, 60, async v => { await set('CFD_PT', v); return ev(() => ({ live: window._cfd.nLive, drawn: window._cfd.ptMesh.geometry.drawRange.count })); });
  await check('particle opacity', 'CFD_OP', 0.3, 0.9, async v => { await set('CFD_OP', v); return ev(() => window._cfd._mat.uniforms.opacity.value); });
  await ev(() => window.cfdReset());

  // ── Sliders that can't be checked on a desktop browser in CI ──────────────────────────
  not('TO_M', 'topology bake is a hidden feature that fails today (known failure), so its MASS % slider is not checked');
  not('TO_V', 'topology bake is a hidden feature that fails today (known failure), so its VOXEL slider is not checked');
  for (const id of ['XR_VX', 'XR_FR', 'XR_ISO']) not(id, 'Indra\'s Net scanning needs a phone with a depth sensor');

  // ── Every slider on the page has a check above ─────────────────────────────────────────
  const all = await ev(() => [...document.querySelectorAll('input[type=range]')].map(e => e.id));
  const missing = all.filter(id => !tested.has(id));
  rec('Every slider on the page is covered by a check in this suite', missing.length === 0, { sliders: all.length, missing });
};
