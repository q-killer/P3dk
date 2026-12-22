// Snapping, measuring, lay on face, pick the cut, the right-click menu, the tool keys and the regrouped panels (Dec 22, 2026).
// Points are found from the part's own box and turned into screen positions, so the checks don't depend on the window size.
import path from 'path';
export default async ({ rec, load, ev, page, logs, OUT, BROWSER }) => {
  const pic = name => page.screenshot({ path: path.join(OUT, 'preview-' + BROWSER + '-' + name + '.png') }).catch(() => {}); // pictures for review, kept with the CI results
  const w = ms => page.waitForTimeout(ms);
  const safe = async (name, fn) => { try { await fn(); } catch (e) { rec(name, false, { threw: e.message }); } };
  const blur = () => ev(() => { document.activeElement?.blur?.(); document.body.focus(); });
  // World point -> screen point; the part's box in the scene
  await ev(() => { const T = window.T;
    window.__scr = (x, y, z) => { const v = new T.Vector3(x, y, z).project(window.__cm); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
    window.__box = () => { window.msh.updateMatrixWorld(true); const b = new T.Box3().setFromObject(window.msh); return { min: b.min.toArray(), max: b.max.toArray() }; }; });
  const box = () => ev(() => window.__box());
  const scr = (p) => ev(q => window.__scr(...q), p);
  const snap = async (p, dx = 0, dy = 0, alt = false) => { const s = await scr(p); return ev(([x, y, a]) => { const r = window.snapAt(x, y, a); return r && { t: r.t, p: r.p.toArray(), r: r.r || 0, fc: !!r.fc }; }, [s[0] + dx, s[1] + dy, alt]); };
  const near3 = (a, b, tol = 0.05) => a && b && a.every((v, i) => Math.abs(v - b[i]) < tol);
  const iso = async () => { await ev(() => window.snapCam('iso')); await w(900); };
  const front = async () => { await ev(() => window.snapCam('front')); await w(900); };

  // ── Regrouped panels ───────────────────────────────────────────────────────────────────
  await safe('Panels', async () => {
    const p = await ev(() => { const has = (pid, ids) => ids.every(id => document.getElementById(pid)?.contains(document.getElementById(id)));
      const order = [...document.querySelectorAll('#ui .pnl[id]')].map(x => x.id);
      return { order, shape: has('pShape', ['TWT', 'HLW', 'bOpenF', 'MK_R', 'LT_T', 'RND']), cleaver: has('pAdv', ['SLX', 'SLY', 'SLZ', 'bCutPick', 'CONN_T', 'BED_W']),
        cleaverOnly: !['TWT', 'HLW', 'MK_R', 'LT_T', 'RND'].some(id => document.getElementById('pAdv').contains(document.getElementById(id))),
        view: has('pVis', ['snapF', 'cbSnapOn', 'cbSnap', 'bMeasure', 'bLayFlat']), elongCam: !!document.querySelector('#pElong [onclick*="snapCam"]'),
        bar: ['tbSnap', 'tbMeasure', 'tbLay', 'tbCut', 'tbKeys'].every(id => document.getElementById('fh').contains(document.getElementById(id))) }; });
    rec('Panels: SHAPE holds twist, hollow, round, lattice and smooth', p.shape, p);
    rec('Panels: Occam Cleaver keeps only cuts, connectors and bed fit, plus the cut pick', p.cleaver && p.cleaverOnly, p);
    rec('Panels: VIEW + SNAP holds the camera views, snap filter, grid snap, measure and lay on face; Elongate lost its camera row', p.view && !p.elongCam, p);
    rec('Panels: order is open, view, loom, shape, elongate, cleaver, pin', p.order.join() .startsWith('pSys,pVis,pMesh,pShape,pElong,pAdv,pCyl'), p.order);
    rec('Tool bar next to undo and redo: snap, measure, lay on face, cut, keys', p.bar);
  });

  // ── Snap types on a 40 mm cube ─────────────────────────────────────────────────────────
  await safe('Snap types', async () => {
    await load('cube40.stl'); await iso(); const b = await box(); const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    let r = await snap([x1, y1, z1], -4, 3); rec('Snap: a corner snaps to the VERTEX', r?.t === 'vertex' && near3(r.p, [x1, y1, z1]), r);
    r = await snap([cx, y1, z1], 3, 3); rec('Snap: the middle of an edge snaps to MID', r?.t === 'mid' && near3(r.p, [cx, y1, z1]), r);
    const q = [x0 + (x1 - x0) * .25, y1, z1]; r = await snap(q, 0, 3); rec('Snap: elsewhere on a sharp edge snaps onto the EDGE', r?.t === 'edge' && Math.abs(r.p[1] - y1) < .05 && Math.abs(r.p[2] - z1) < .05, r);
    r = await snap([cx, y1, cz], 4, 2); rec('Snap: near the middle of a flat face snaps to its CENTER', r?.t === 'center' && r.fc && near3(r.p, [cx, y1, cz]), r);
    r = await snap([cx + 9, y1, cz + 7]); rec('Snap: open face area is a plain FACE point', r?.t === 'face' && Math.abs(r.p[1] - y1) < .05, r);
    r = await snap([x1, y1, z1], -4, 3, true); rec('Snap: holding Alt gives a plain surface point', r?.t === 'face', r);
    await ev(() => window.snapSet('v')); r = await snap([x1, y1, z1], -4, 3); await ev(() => window.snapSet('v'));
    rec('Snap: turning VERTEX off in the filter stops corner snaps', r && r.t !== 'vertex', r);
    await ev(() => window.snapSet('on', false)); r = await snap([x1, y1, z1], -4, 3); await ev(() => window.snapSet('on', true));
    rec('Snap: snap OFF places plain surface points', r?.t === 'face', r);
    const kept = await ev(() => JSON.parse(localStorage.getItem('p3dk.snap') || 'null')); rec('Snap: the settings are kept in this browser', kept && kept.on === true && kept.f.v === 1, kept);
  });

  // ── Hole centers ───────────────────────────────────────────────────────────────────────
  await safe('Hole center', async () => {
    await load('cube40.stl'); await front();
    await ev(() => window.startDrag({}, 'hole')); await page.mouse.click(840, 450); await w(200); await page.mouse.move(850, 450); await page.mouse.click(850, 450); await w(200);
    await ev(() => { window.cD1 = 6; window.cD2 = 10; window.updateCylPrv(); return window.runCylCut(); }); await w(700);
    const b = await box(); const c = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, b.max[2]];
    await ev(() => window.snapTool('measure')); { const s0 = await scr([c[0] + 3, c[1], c[2]]); await page.mouse.move(s0[0] + 1, s0[1]); await w(250); await pic('hole-center'); } await ev(() => window.snapTool('measure'));
    let r = await snap([c[0] + 3, c[1], c[2]], 1, 0); rec('Snap: the rim of a 6 mm hole snaps to its CENTER and reads Ø6', r?.t === 'center' && !r.fc && Math.abs(r.r * 2 - 6) < 0.1 && near3(r.p, c, 0.1), r);
    // A second hole snaps onto the first one's center (concentric), so the hole tool can follow existing holes
    await ev(() => window.startDrag({}, 'hole')); const s = await scr([c[0] + 3, c[1], c[2]]); await page.mouse.move(s[0] + 1, s[1]); await w(150);
    const hs = await ev(() => window.__cylSnap && window.__cylSnap.toArray()); await page.keyboard.press('Escape');
    rec('Hole tool: hovering a hole rim puts the new hole on that center', near3(hs, c, 0.1), { hs, c });
  });

  // ── Measure ───────────────────────────────────────────────────────────────────────────
  await safe('Measure', async () => {
    await load('cube40.stl'); await iso(); const b = await box(); const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max;
    await blur(); await page.keyboard.press('m'); await w(100); const on = await ev(() => window.__snapState().tool);
    let s = await scr([x0, y1, z1]); await page.mouse.click(s[0] + 3, s[1] + 3); s = await scr([x1, y1, z1]); await page.mouse.click(s[0] - 4, s[1] + 3); await w(200);
    const m = await ev(() => window.__snapState().m); const lab = await ev(() => !document.getElementById('msr').classList.contains('hi') && document.getElementById('msr').textContent);
    rec('Measure: M turns it on; two corners of the 40 mm cube measure 40.00 mm, all along X', on === 'measure' && m && Math.abs(m.d - 40) < .05 && Math.abs(m.dx - 40) < .05 && m.dy < .05 && m.dz < .05, { on, m, lab });
    await ev(() => { document.querySelector('#pVis .pb').classList.remove('hi'); }); await pic('measure');
    rec('Measure: the result shows in a label on the part', !!lab && /40\.00 mm/.test(lab), { lab });
    s = await scr([x0 + 12, y1, z0 + 9]); await page.mouse.click(s[0], s[1]); s = await scr([x0 + 12, y0 + 14, z1]); await page.mouse.click(s[0], s[1]); await w(200);
    const a = await ev(() => window.__snapState().m); rec('Measure: two faces give the angle between them (top and front: 90°)', a && Math.abs(a.ang - 90) < .1, a);
    // drag to turn the view while measuring: no point is added
    const before = await ev(() => window.__snapState());
    await page.mouse.move(840, 300); await page.mouse.down(); await page.mouse.move(900, 330, { steps: 5 }); await page.mouse.up(); await w(150);
    const after = await ev(() => window.__snapState()); rec('Measure: turning the view does not drop a point', before.a === after.a && before.b === after.b, { before, after });
    await page.keyboard.press('Escape'); await w(100); const off = await ev(() => ({ tool: window.__snapState().tool, lab: document.getElementById('msr').classList.contains('hi') }));
    rec('Measure: Escape ends it and clears the label', off.tool === null && off.lab, off);
  });

  // ── Lay on face ───────────────────────────────────────────────────────────────────────
  await safe('Lay on face', async () => {
    await load('tshape.stl'); await iso();
    const t0 = await ev(() => { const b = window.__box(); return b.max[1] - b.min[1]; });
    // The T stands on its post; lay it on the end of its cap: the 40 mm cap then stands upright, so the part is 40 mm tall
    const b = await box(); const s = await scr([b.max[0], b.max[1] - 2.5, (b.min[2] + b.max[2]) / 2 + 2]);
    await ev(() => window.snapTool('lay')); await w(100); await page.mouse.move(s[0], s[1]); await w(150);
    const lit = await ev(() => !!window.msh.children.find(o => o.isMesh)); await pic('lay-on-face-hover');
    await page.mouse.click(s[0], s[1]); await w(500);
    const r = await ev(() => { const b = window.__box(), g = window.msh.geometry, P = g.attributes.position; let low = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - b.min[1]) < 1e-3) low++;
      return { h: +(b.max[1] - b.min[1]).toFixed(3), minY: +b.min[1].toFixed(4), low, undo: !document.getElementById('bU').disabled, an: window.__an(), sts: window.__sts() }; });
    rec('Lay on face: hovering lights up the flat face it would put down', lit);
    rec('Lay on face: the picked face goes down on the bed and the part stays whole', Math.abs(r.minY) < 1e-3 && r.low >= 3 && Math.abs(r.h - t0) > 1 && r.an.watertight, { before: t0, ...r, an: undefined, watertight: r.an.watertight });
    await ev(() => window.doU()); await w(200); const u = await ev(() => { const b = window.__box(); return +(b.max[1] - b.min[1]).toFixed(3); });
    rec('Lay on face: undo puts the part back the way it stood', Math.abs(u - t0) < .01, { before: t0, afterUndo: u, laid: r.h });
  });

  // ── Pick the cut ──────────────────────────────────────────────────────────────────────
  await safe('Pick the cut', async () => {
    await load('cube40.stl'); await front(); const b = await box(); const yC = b.min[1] + 10;
    await ev(() => { document.getElementById('cbPins').checked = false; window.snapTool('cut'); }); await w(100);
    const s = await scr([(b.min[0] + b.max[0]) / 2 + 6, yC, b.max[2]]); await page.mouse.click(s[0], s[1]); await w(300);
    const r = await ev(() => ({ sly: +document.getElementById('SLY').value, slx: +document.getElementById('SLX').value, ex: window._cutExact, prv: !!window.slicePrv, open: !document.querySelector('#pAdv .pb').classList.contains('hi'), sts: window.__sts() }));
    rec('Pick the cut: a click 10 mm up the side sets a flat cut there and opens the Occam Cleaver', r.ex?.ax === 'y' && Math.abs(r.ex.f - .25) < .01 && r.sly === 25 && r.slx === 100 && r.prv && r.open, r);
    await ev(() => window.applySlice(true)); await w(800); const a = await ev(() => window.__an());
    rec('Pick the cut: KEEP A keeps the bottom 10 mm (16,000 mm³, give or take a pixel of the click)', a.watertight && Math.abs(a.vol - 16000) < 200, { vol: a.vol, sts: await ev(() => window.__sts()) });
    await ev(() => { document.getElementById('cbPins').checked = true; });
  });

  // ── Right-click menu ───────────────────────────────────────────────────────────────────
  await safe('Right-click menu actions', async () => {
    await load('cube40.stl'); await iso(); const b = await box(); const s = await scr([(b.min[0] + b.max[0]) / 2 + 5, (b.min[1] + b.max[1]) / 2, b.max[2]]);
    await page.mouse.click(s[0], s[1], { button: 'right' }); await w(200);
    const btn = await page.$('#ctx button:has-text("ALIGN VIEW")'); await btn.click(); await w(800);
    const dir = await ev(() => { const T = window.T, c = window.__cm, d = new T.Vector3(); c.getWorldDirection(d); return d.toArray().map(v => +v.toFixed(3)); });
    rec('Right-click menu: ALIGN VIEW looks straight at the clicked face', Math.abs(dir[2] + 1) < .02, { dir });
    const s2 = await scr([(b.min[0] + b.max[0]) / 2 + 5, (b.min[1] + b.max[1]) / 2, b.max[2]]); await page.mouse.click(s2[0], s2[1], { button: 'right' }); await w(200); const m = await page.$('#ctx button:has-text("MEASURE")'); await m.click(); await w(200);
    const st = await ev(() => window.__snapState()); await ev(() => window.snapTool('measure'));
    rec('Right-click menu: MEASURE FROM HERE starts a measurement at that point', st.tool === 'measure' && st.a, st);
  });

  // ── Keys and commands ──────────────────────────────────────────────────────────────────
  await safe('Keys', async () => {
    await load('cube40.stl'); await blur(); const s0 = await ev(() => window.__snap.on);
    await page.keyboard.press('s'); const s1 = await ev(() => window.__snap.on); await page.keyboard.press('s');
    await page.keyboard.press('f'); const f = await ev(() => window.__snapState().tool); await page.keyboard.press('Escape');
    await page.keyboard.press('k'); const k = await ev(() => window.__snapState().tool); await page.keyboard.press('Escape');
    await page.keyboard.press('?'); const keys = await ev(() => !document.getElementById('keys').classList.contains('hi') && document.getElementById('keys').textContent.includes('Measure')); await page.keyboard.press('Escape');
    rec('Keys: S, F, K, ? and Escape', s1 === !s0 && f === 'lay' && k === 'cut' && keys, { s0, s1, f, k, keys });
    await page.fill('#srch', '/measure'); await page.press('#srch', 'Enter'); await w(200); const c = await ev(() => window.__snapState().tool); await ev(() => window.snapTool('measure'));
    rec('Command palette: /measure', c === 'measure', { c });
    const errs = logs.filter(l => l.startsWith('[pageerror]')); rec('Snap suite: no page errors', !errs.length, { errs: errs.slice(0, 3) });
  });
};
