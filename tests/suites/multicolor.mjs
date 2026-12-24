// Slice Forge multi-color and the Elegoo Centauri Carbon 2 preset: Elegoo's start/end/swap G-code with every
// placeholder filled, painting by click, one color per piece, purge tower on the bed, and the refusals.
export default async ({ rec, load, ev, page }) => {
  const slice = async (extra) => {
    await ev((x) => { if (x) for (const [k, v] of Object.entries(x)) document.getElementById(k).value = v; window.SLICE.gcode = null; return window.sliceRun(); }, extra || null);
    for (let i = 0; i < 600; i++) { const done = await ev(() => !window.SLICE.busy); if (done) break; await page.waitForTimeout(250); }
    return ev(() => {
      const g = window.SLICE.gcode || '', st = document.getElementById('slSt').textContent; if (!g) return { ok: false, st };
      const L = g.split('\n'); let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, mxz = 0, z = 0, inPart = false, firstE = -1, tool = 0; const byTool = {};
      for (let i = 0; i < L.length; i++) { const l = L[i]; if (l.startsWith(';LAYER_CHANGE')) inPart = true; const c = l.split(';')[0].trim(); const t = c.match(/^T(\d+)$/); if (t) tool = +t[1];
        if (!/^G[01] /.test(c)) continue; const X = c.match(/X(-?[\d.]+)/), Y = c.match(/Y(-?[\d.]+)/), Z = c.match(/Z(-?[\d.]+)/), E = c.match(/E(-?[\d.]+)/);
        if (Z) z = +Z[1]; if (!inPart) continue; if (E && +E[1] > 0 && X) { if (firstE < 0) firstE = i; byTool[tool] = (byTool[tool] || 0) + 1; const x = +X[1], y = Y ? +Y[1] : null; mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); if (y !== null) { mny = Math.min(mny, y); mxy = Math.max(mxy, y); } mxz = Math.max(mxz, z); } }
      const idx = re => L.findIndex(l => re.test(l));
      const swapsOk = L.every((l, i) => !/^M6211 T[1-9]/.test(l) || (/^T\d$/.test(L[i + 1]) && L.slice(i + 2, i + 40).some(n => /back down to the layer after the swap/.test(n))));
      return { ok: true, st, len: g.length, layers: (g.match(/^;LAYER_CHANGE/gm) || []).length, x: [mnx, mxx], y: [mny, mxy], maxZ: mxz, byTool,
        start: idx(/CC2_START_GCODE/), end: idx(/CC2_END_GCODE/), g28: idx(/^G28/), mesh: idx(/^BED_MESH_CALIBRATE mesh_min=[\d.]+,[\d.]+ mesh_max=[\d.]+,[\d.]+ ALGORITHM=(bicubic|lagrange) PROBE_COUNT=\d+,\d+/),
        firstM109: idx(/^M109 /), firstE, load0: idx(/^M6211 A1 L200 T0 Q\d+ R\d+ S\d+$/), kernT0: idx(/start extruder/),
        swaps: (g.match(/^M6211 T[1-9]/gm) || []).length, tLines: (g.match(/^T[1-9]$/gm) || []).length, swapsOk,
        flush: (g.match(/^M6211 T\d L([\d.]+)/m) || [])[1], fan: /^M106 S255$/m.test(g), stats: (g.match(/^SET_PRINT_STATS_INFO TOTAL_LAYER=\d+ CURRENT_LAYER=\d+$/gm) || []).length,
        unfilled: (g.match(/.{0,40}(\[[a-z_]+\]|\{[a-z_]).{0,20}/) || [null])[0], nan: /NaN|Infinity|undefined/.test(g), m84: /^M84/m.test(g), name: window.SLICE.name, waveOff: document.getElementById('bSlWave').disabled };
    });
  };
  await load('tshape.stl');
  await ev(() => { document.getElementById('SL_PR').value = 'cc2'; window.slicePrinter('cc2'); document.getElementById('SL_SUP').value = 'off'; });
  const shown = await ev(() => getComputedStyle(document.getElementById('slMc')).display !== 'none' && /256×256×256/.test(document.getElementById('slBed').textContent));
  rec('Multi-color: Centauri Carbon 2 preset shows the CANVAS color controls', shown, { shown });
  const a = await slice({ SL_NC: '1', SL_MAT: 'PLA' });
  rec('CC2: one-color slice uses Elegoo\'s start and end G-code', a.ok && a.start >= 0 && a.end > a.start && a.mesh > a.start && a.g28 > a.mesh && a.load0 > a.g28 && a.m84 && a.kernT0 < 0, a);
  rec('CC2: nozzle heats fully only after homing, and nothing prints before the start G-code', a.ok && a.firstM109 > a.g28 && a.firstE > a.load0, { firstM109: a.firstM109, g28: a.g28, firstE: a.firstE });
  rec('CC2: every placeholder is filled in and the printer gets its layer counter', a.ok && !a.unfilled && !a.nan && a.stats === a.layers + 1, { unfilled: a.unfilled, nan: a.nan, stats: a.stats, layers: a.layers });
  rec('CC2: G-code stays on the 256 mm bed', a.ok && a.x[0] > 0 && a.x[1] < 256 && a.y[0] > 0 && a.y[1] < 256, { x: a.x, y: a.y });
  const pg = await ev(() => /M140 S70/.test(window.SLICE.gcode) && /M109 S250/.test(window.SLICE.gcode));
  await slice({ SL_MAT: 'PETG' });
  const petg = await ev(() => /^M140 S70$/m.test(window.SLICE.gcode) && /^M109 S250$/m.test(window.SLICE.gcode));
  rec('CC2: PETG uses Elegoo\'s CC2 temperatures (250 °C nozzle, 70 °C bed)', petg, { petg, before: pg });
  // refusal: multi-color with supports
  await ev(() => { document.getElementById('SL_NC').value = '2'; window.slicePaintUI(); });
  const ref = await slice({ SL_SUP: 'tree', SL_MAT: 'PLA' });
  rec('Multi-color: refuses supports with a clear message', !ref.ok && /supports/i.test(ref.st), { st: ref.st });
  await ev(() => { document.getElementById('SL_SUP').value = 'off'; });
  // nothing painted yet: one color, no swaps
  const np = await slice({ SL_NC: '2' });
  rec('Multi-color: with nothing painted it prints one color and says so', np.ok && np.swaps === 0 && /one color/i.test(np.st), { st: np.st, swaps: np.swaps });
  // two separate pieces -> one color each
  await ev(() => {
    const T = window.T, parts = [new T.BoxGeometry(20, 12, 20).translate(-18, 6, 0), new T.BoxGeometry(20, 12, 20).translate(18, 6, 0)].map(b => b.toNonIndexed());
    const n = parts.reduce((s, p) => s + p.attributes.position.array.length, 0), arr = new Float32Array(n); let o = 0; for (const p of parts) { arr.set(p.attributes.position.array, o); o += p.attributes.position.array.length; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(arr, 3)); g.computeVertexNormals(); g.computeBoundingBox();
    window.msh.geometry.dispose(); window.msh.geometry = g; window.msh.position.set(0, 0, 0); window.msh.rotation.set(0, 0, 0); window.msh.scale.set(1, 1, 1); window.msh.updateMatrixWorld(true);
  });
  await ev(() => window.slicePieces());
  const pc = await ev(() => ({ c2: window.SLICE.counts[2] || 0, st: document.getElementById('slMcSt').textContent, ov: window.SLICE.ovG?.children.some(m => m.userData.st === 2 && m.visible && m.geometry.attributes.position?.count > 0) }));
  rec('Multi-color: color per piece finds both pieces and paints the second one', pc.c2 > 0 && /2 pieces/.test(pc.st) && pc.ov, pc);
  const b = await slice({ SL_NC: '2', SL_FL: '280' });
  rec('Multi-color: two-color slice swaps filament with Elegoo\'s M6211 change', b.ok && b.swaps > 5 && b.swaps === b.tLines && b.swapsOk && b.byTool[0] > 0 && b.byTool[1] > 0, { swaps: b.swaps, tLines: b.tLines, swapsOk: b.swapsOk, byTool: b.byTool, st: b.st });
  const tm = (b.st.match(/(?:about|at least) (?:(\d+) h )?(\d+) min/) || []);
  rec('Multi-color: status gives a print time, the purged filament, and no raw engine warning', (+tm[1] || 0) * 60 + (+tm[2] || 0) > 0 && /purged at them/.test(b.st) && !/⚠/.test(b.st), { st: b.st });
  rec('Multi-color: purge length is the purge volume over the filament area', b.ok && Math.abs(+b.flush - 280 / (Math.PI * 0.875 * 0.875)) < 0.02, { flush: b.flush });
  rec('Multi-color: G-code homes, has fan cooling and fills every placeholder', b.ok && b.g28 > 0 && b.firstE > b.load0 && b.fan && !b.unfilled && !b.nan, { g28: b.g28, fan: b.fan, unfilled: b.unfilled });
  const tw = await ev(() => { const L = window.SLICE.gcode.split('\n'); let inT = false; const xs = [], ys = [];
    for (const l of L) { if (/WIPE_TOWER_START|CP TOOLCHANGE START/.test(l)) inT = true; if (/WIPE_TOWER_END|CP TOOLCHANGE END|; LAYER /.test(l)) inT = false; if (inT && /E[\d.]/.test(l)) { const x = l.match(/X([\d.]+)/), y = l.match(/Y([\d.]+)/); if (x) xs.push(+x[1]); if (y) ys.push(+y[1]); } }
        return xs.length ? { x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)] } : null; });
  const partX = [128 - 28, 128 + 28], partY = [128 - 10, 128 + 10];
  rec('Multi-color: purge tower is on the bed and clear of the part', !!tw && tw.x[0] > 0 && tw.x[1] < 256 && tw.y[0] > 0 && tw.y[1] < 256 && (tw.x[1] < partX[0] || tw.x[0] > partX[1] || tw.y[1] < partY[0] || tw.y[0] > partY[1]), { tw, partX, partY });
  rec('Multi-color: file name says how many colors, and Wave Forge is off for it', b.ok && /-2color$/.test(b.name) && b.waveOff, { name: b.name, waveOff: b.waveOff });
  // moving the part keeps its paint
  await ev(() => { window.msh.position.x += 7; window.msh.updateMatrixWorld(true); });
  const mv = await slice({ SL_NC: '2' });
  rec('Multi-color: moving the part keeps its paint', mv.ok && mv.swaps > 5, { swaps: mv.swaps, st: mv.st });
  // painting by clicking the part: color 3 on the first box with the whole-piece tool
  await ev(async () => { document.getElementById('SL_NC').value = '3'; window.uS(document.getElementById('SL_NC'), 'slMcV'); await window.slicePaintClear(); document.getElementById('SL_TOOL').value = 'piece'; document.getElementById('SL_CUR').value = '3'; await window.slicePaint(); window.snapCam?.('front'); });
  await page.waitForTimeout(700);
  // The view turns frame by frame, slowly on a busy machine: click only once it has stopped
  const cam = () => ev(() => (window.cm || window.__cm).position.toArray().map(v => v.toFixed(2)).join());
  for (let i = 0, a = await cam(), same = 0; i < 40 && same < 3; i++) { await page.waitForTimeout(250); const b = await cam(); same = a === b ? same + 1 : 0; a = b; }
  const pt = await ev(() => { window.msh.updateMatrixWorld(true); const T = window.T, b = new T.Box3().setFromObject(window.msh), c = b.getCenter(new T.Vector3()); const p = new T.Vector3(b.min.x + (b.max.x - b.min.x) * 0.2, c.y, b.max.z).project(window.cm || window.__cm); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; });
  await page.mouse.click(pt.x, pt.y);
  let c3 = 0; for (let i = 0; i < 40 && !c3; i++) { await page.waitForTimeout(150); c3 = await ev(() => window.SLICE.counts[3] || 0); }
  rec('Multi-color: clicking the part with paint on fills a piece with the chosen color', c3 > 0, { c3, pt });
  const c = await slice({ SL_NC: '3' });
  rec('Multi-color: painted color 3 prints as T2', c.ok && /^T2$/m.test(await ev(() => window.SLICE.gcode)) && c.byTool[2] > 0, { byTool: c.byTool, st: c.st });
  await ev(() => { if (window.SLICE.paintOn) window.slicePaint(); document.getElementById('SL_NC').value = '1'; window.slicePaintUI(); document.getElementById('SL_PR').value = 'n4'; window.slicePrinter('n4'); });
  const hid = await ev(() => getComputedStyle(document.getElementById('slMc')).display === 'none');
  rec('Multi-color: controls hide again for a printer without a filament changer', hid, { hid });
};
