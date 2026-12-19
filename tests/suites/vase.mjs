// Slice Forge vase mode (one wall climbing in a spiral on a solid bottom) and the panel search box.
export default async ({ rec, load, ev, page }) => {
  await load('tshape.stl');
  // ── Search ──
  const before = await ev(() => [...document.querySelectorAll('#ui .pb')].filter(b => !b.classList.contains('hi')).length);
  await page.fill('#srch', 's'); await ev(() => window.srh('s'));
  const one = await ev(() => ({ open: [...document.querySelectorAll('#ui .pb')].filter(b => !b.classList.contains('hi')).length, boxShown: getComputedStyle(document.getElementById('srch').closest('.pnl')).display !== 'none' }));
  rec('Search: one letter keeps the search box and does not open every menu', one.boxShown && one.open === before, { before, ...one });
  await page.fill('#srch', 'vase'); await ev(() => window.srh('vase'));
  const vs = await ev(() => { const cb = document.getElementById('cbSlVase'), s = document.getElementById('srch');
    return { boxShown: getComputedStyle(s.closest('.pnl')).display !== 'none', width: s.getBoundingClientRect().width, vaseShown: !!cb && cb.getBoundingClientRect().width > 0,
      shownPanels: [...document.querySelectorAll('#ui .pnl')].filter(p => getComputedStyle(p).display !== 'none' && !p.contains(s)).map(p => p.id) }; });
  rec('Search: typing "vase" keeps the search box and shows the vase mode switch', vs.boxShown && vs.width > 0 && vs.vaseShown && vs.shownPanels.length === 1 && vs.shownPanels[0] === 'pSlice', vs);
  await page.fill('#srch', ''); await ev(() => window.srh(''));
  const after = await ev(() => [...document.querySelectorAll('#ui .pb')].filter(b => !b.classList.contains('hi')).length);
  rec('Search: clearing it puts the menus back the way they were', after === before, { before, after });

  // ── Vase mode on a closed cylinder (40 mm tall) ──
  await ev(() => { const T = window.T, g = new T.CylinderGeometry(20, 14, 40, 24).translate(0, 20, 0).toNonIndexed(); g.computeVertexNormals(); g.computeBoundingBox();
    window.msh.geometry.dispose(); window.msh.geometry = g; window.msh.position.set(0, 0, 0); window.msh.rotation.set(0, 0, 0); window.msh.scale.set(1, 1, 1); window.msh.updateMatrixWorld(true); });
  const slice = async (x) => {
    await ev((x) => { for (const [k, v] of Object.entries(x)) { const e = document.getElementById(k); if (e.type === 'checkbox') e.checked = v; else e.value = v; } window.SLICE.gcode = null; return window.sliceRun(); }, x);
    for (let i = 0; i < 600; i++) { if (await ev(() => !window.SLICE.busy)) break; await page.waitForTimeout(250); }
    return ev(() => { const g = window.SLICE.gcode || '', st = document.getElementById('slSt').textContent; if (!g) return { ok: false, st };
      const L = g.split('\n'), k = L.findIndex(l => /spiral starts here/.test(l)); let prev = 0, drops = 0, zs = new Set(), maxZ = 0, firstLap = [], inLap = false, bottomE = 0;
      for (let i = 0; i < L.length; i++) { const l = L[i], m = l.match(/^G1 .*Z([\d.]+).*E([\d.]+)/);
        if (i < k && /^G1 X.*E\d/.test(l)) bottomE += +l.match(/E([\d.]+)/)[1];
        if (k >= 0 && i > k && m) { const z = +m[1]; if (z < prev - 1e-6) drops++; prev = z; zs.add(z); maxZ = Math.max(maxZ, z); if (firstLap.length < 6) firstLap.push(+m[2]); } }
      return { ok: true, st, k, drops, distinctZ: zs.size, maxZ, firstLap, bottomE: +bottomE.toFixed(1), name: window.SLICE.name, waveOff: document.getElementById('bSlWave').disabled,
        nan: /NaN|Infinity|undefined/.test(g), dupUnretract: /G1 E0\.8000 F1800\nG1 E0\.8000 F1800/.test(g) }; });
  };

  await ev(() => { document.getElementById('SL_PR').value = 'n4'; window.slicePrinter('n4'); });
  const flat = await slice({ cbSlVase: false, SL_SUP: 'off', SL_NC: '1' });
  const v = await slice({ cbSlVase: true });
  rec('Vase mode: slices, and the status says vase mode', v.ok && /vase mode/.test(v.st) && !v.nan, { st: v.st, nan: v.nan });
  rec('Vase mode: one continuous climb with no step down after the bottom', v.ok && v.k > 0 && v.drops === 0 && v.distinctZ > 500, { k: v.k, drops: v.drops, distinctZ: v.distinctZ });
  rec('Vase mode: the spiral reaches the top of the part', v.ok && v.maxZ > 39 && v.maxZ <= 40.01, { maxZ: v.maxZ });
  rec('Vase mode: solid bottom layers come first (at least 80% of a solid 28 mm disc, 0.6 mm thick)', v.ok && v.bottomE > 0.8 * Math.PI * 14 * 14 * 0.6 / (Math.PI * 0.875 * 0.875), { bottomE: v.bottomE });
  rec('Vase mode: the first lap starts with almost no flow and builds up', v.ok && v.firstLap.length > 3 && v.firstLap[0] < v.firstLap[v.firstLap.length - 1], { firstLap: v.firstLap });
  rec('Vase mode: no double unretract where the spiral starts', v.ok && !v.dupUnretract, { dup: v.dupUnretract });
  rec('Vase mode: file name says vase, Wave Forge is off', v.ok && flat.ok && /-vase$/.test(v.name) && v.waveOff && !flat.waveOff, { name: v.name, waveOff: v.waveOff, flatWaveOff: flat.waveOff });
  const rs = await slice({ cbSlVase: true, SL_SUP: 'tree' });
  rec('Vase mode: refuses supports with a clear message', !rs.ok && /Vase mode prints with no supports/.test(rs.st), { st: rs.st });
  await ev(() => { document.getElementById('SL_SUP').value = 'off'; document.getElementById('SL_PR').value = 'cc2'; window.slicePrinter('cc2'); });
  const rc = await slice({ cbSlVase: true, SL_NC: '2' });
  rec('Vase mode: refuses more than one color', !rc.ok && /Vase mode prints one color/.test(rc.st), { st: rc.st });
  const cc = await slice({ cbSlVase: true, SL_NC: '1' });
  rec('Vase mode: works on the Centauri Carbon 2 with Elegoo\'s start G-code', cc.ok && cc.drops === 0 && /CC2_START_GCODE/.test(await ev(() => window.SLICE.gcode)), { st: cc.st, drops: cc.drops });
  await ev(() => { document.getElementById('cbSlVase').checked = false; document.getElementById('SL_PR').value = 'n4'; window.slicePrinter('n4'); });
  // ── Demo: a fresh visit (no ?nodemo) opens the low-poly rose vase ──
  await page.goto('http://app.local/', { waitUntil: 'load' });
  let demo = null;
  for (let i = 0; i < 240; i++) { demo = await ev(() => ({ tris: window.msh ? window.msh.geometry.attributes.position.count / 3 : 0, sts: document.getElementById('sts').textContent }));
    if (demo.tris && /DEMO/.test(demo.sts)) break; await page.waitForTimeout(250); }
  rec('Demo: a fresh visit opens the low-poly rose vase (988 triangles) and says so', demo.tris === 988 && /DEMO: LOW-POLY ROSE VASE/.test(demo.sts), demo);
  const dv = await slice({ cbSlVase: true, SL_SUP: 'off', SL_NC: '1' });
  rec('Demo: the rose vase slices in vase mode with one climb to about 120 mm', dv.ok && dv.drops === 0 && dv.maxZ > 118 && dv.maxZ < 121, { st: dv.st, drops: dv.drops, maxZ: dv.maxZ });
  await ev(() => { document.getElementById('cbSlVase').checked = false; });
  // ── The switch itself, on a phone-size screen with the default tree supports ──
  await page.goto('http://app.local/', { waitUntil: 'load' });
  for (let i = 0; i < 240; i++) { if (await ev(() => /DEMO/.test(document.getElementById('sts').textContent))) break; await page.waitForTimeout(250); }
  await page.setViewportSize({ width: 412, height: 915 }); await page.waitForTimeout(500);
  await ev(() => { const p = document.getElementById('pSlice'), pb = p.querySelector('.pb'); if (pb.classList.contains('hi')) p.querySelector('.ph').click(); document.getElementById('SL_PR').value = 'n4'; window.slicePrinter('n4'); });
  await page.waitForTimeout(300);
  const sup0 = await ev(() => document.getElementById('SL_SUP').value);
  await ev(() => document.getElementById('cbSlVase').scrollIntoView({ block: 'center' })); await page.waitForTimeout(200);
  await page.click('#cbSlVase');
  const on = await ev(() => ({ checked: document.getElementById('cbSlVase').checked, sup: document.getElementById('SL_SUP').value, wallsOff: document.getElementById('SL_W').disabled, infillOff: document.getElementById('SL_IN').disabled, st: document.getElementById('slSt').textContent }));
  rec('Vase switch: ticking it with tree supports sets supports to none and turns off walls and infill', sup0 === 'tree' && on.checked && on.sup === 'off' && on.wallsOff && on.infillOff && /Vase mode/.test(on.st), { sup0, ...on });
  await ev(() => window.sliceRun());
  for (let i = 0; i < 600; i++) { if (await ev(() => !window.SLICE.busy)) break; await page.waitForTimeout(250); }
  await page.waitForTimeout(500);
  const ph = await ev(() => { const st = document.getElementById('slSt').textContent, G = window.WAVE?.group; if (!G) return { st };
    const cam = window.cm || null; const geo = G.userData.geo, c = geo.attributes.color.array; let teal = 0; for (let i = 0; i < c.length; i += 3) if (c[i] === 0 && c[i + 1] > .8) teal++;
    return { st, teal: teal / (c.length / 3) }; });
  rec('Vase switch: after ticking it on the phone, the vase slices and shows its spiral as the outer wall', /vase mode/.test(ph.st) && ph.teal > .5, ph);
  const fit = await page.evaluate(() => { const T = window.T, G = window.WAVE.group, cam = window.cm; if (!cam) return { noCam: true };
    const bb = new T.Box3().setFromObject(G), pts = []; for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) pts.push(new T.Vector3(x, y, z).project(cam));
    return { minX: Math.min(...pts.map(p => p.x)), maxX: Math.max(...pts.map(p => p.x)) }; });
  rec('Vase switch: the sliced vase fits across a phone screen', fit.noCam || (fit.minX > -1 && fit.maxX < 1), fit);
  await page.selectOption('#SL_SUP', 'tree');
  const off = await ev(() => ({ checked: document.getElementById('cbSlVase').checked, wallsOff: document.getElementById('SL_W').disabled, st: document.getElementById('slSt').textContent }));
  rec('Vase switch: picking tree supports turns vase mode off and says why', !off.checked && !off.wallsOff && /no supports/.test(off.st), off);
  await page.click('#cbSlVase'); await page.click('#cbSlVase');
  const back = await ev(() => ({ checked: document.getElementById('cbSlVase').checked, sup: document.getElementById('SL_SUP').value, wallsOff: document.getElementById('SL_W').disabled }));
  rec('Vase switch: unticking it puts your supports back', !back.checked && back.sup === 'tree' && !back.wallsOff, back);
  await page.setViewportSize({ width: 1400, height: 900 });
};
