// Memory: use a tool several times and check that nothing piles up. Counts what the page can count exactly (GPU geometries and
// textures, download links, workers, the engine's heap), not process size, which depends on when the browser collects garbage.
export default async ({ rec, load, ev, page }) => {
  const w = ms => page.waitForTimeout(ms), st = () => ev(() => window.memStat());
  // Download links live for a minute, then go; here that minute is a second
  await ev(() => { const st = window.setTimeout.bind(window); window.setTimeout = (f, t, ...a) => st(f, t === 60000 && /revokeObjectURL/.test(f) ? 1000 : t, ...a); const L = window.__urls = new Set(), c = URL.createObjectURL.bind(URL), r = URL.revokeObjectURL.bind(URL); URL.createObjectURL = b => { const u = c(b); L.add(u); return u; }; URL.revokeObjectURL = u => { L.delete(u); r(u); }; });
  const panel = id => ev(id => window.tP(document.querySelector('#' + id + ' .ph')), id);
  // cycle: one warm-up, then n more; the counts may not grow
  const cycle = async (name, setup, once, n = 4) => { try { await setup(); await once(); await w(300); const a = await st(), u = await ev(() => window.__urls.size); for (let i = 0; i < n; i++) await once(); await w(300); const b = await st(), v = await ev(() => window.__urls.size);
    rec(`Memory: ${name}, ${n} times over, leaves nothing behind`, b.geometries <= a.geometries && b.textures <= a.textures && v <= u && b.engine <= 64, { geometries: [a.geometries, b.geometries], textures: [a.textures, b.textures], links: [u, v], engine: b.engine }); }
    catch (e) { rec(`Memory: ${name}`, false, { threw: e.message }); } };
  const cube = () => load('cube40.stl'), front = async () => { await cube(); await ev(() => window.snapCam('front')); await w(1100); await ev(() => window.__openLoom()); };
  await cycle('opening a part', cube, cube);
  await cycle('a Loom pattern preview', front, async () => { await page.mouse.click(840, 450); await w(200); for (const v of [8, 10, 12]) await ev(v => { document.getElementById('C').value = v; window.uPrv(); }, v); await page.mouse.click(840, 450); await w(150); });
  await cycle('a Loom cut and undo', front, async () => { await page.mouse.click(840, 450); await w(200); await ev(() => window.exeC()); await w(300); await ev(() => window.doU()); await w(100); }, 3);
  await cycle('split to fit the bed', cube, async () => { await ev(() => { for (const k of ['BED_W', 'BED_D', 'BED_H']) document.getElementById(k).value = 30; return window.fitBed(); }); await w(2500); }, 2);
  await cycle('twist and cut previews', cube, () => ev(() => { for (const v of [30, 0]) { document.getElementById('TWT').value = v; window.prvTwist(); } for (const v of [40, 100]) { document.getElementById('SLY').value = v; window.prvSlice(); } }));
  await cube(); await ev(() => window.latticeOp('infill')); await w(1500);
  const lat = await st(); rec('Memory: after a lattice the engine is back under 64 MB', lat.engine <= 64 && lat.swaps > 0, lat);
  const after = await ev(() => { window.doU(); return window.__an().vol; }); rec('Memory: the engine still works after the swap (undo, then a cut)', Math.abs(after - 64000) < 1 && await ev(() => window.withManifold(m => m.track(window.geo2manifold(window.msh.geometry)).volume())) > 63999, { after });
  await cube(); for (let i = 0; i < 12; i++) await ev(() => { document.getElementById('EL_O').value = 2; window.elongateAxis = 'x'; window.elongateMode = 'stretch'; return window.elongateDo(); });
  const un = await st(); for (let i = 0; i < 9; i++) await ev(() => window.doU());
  rec('Memory: undo keeps at most 10 steps and still goes back', un.steps <= 10 && un.undo < 192 && await ev(() => window.__an().watertight), un);
  await cube(); await panel('pSlice'); await ev(() => window.sliceRun()); for (let i = 0; i < 240 && await ev(() => window.SLICE.busy); i++) await w(250);
  const s1 = await st(); await panel('pSlice'); await w(200); const s2 = await st();
  rec('Memory: closing Slice Forge ends its worker', s1.slicer && !s2.slicer, { open: s1.slicer, closed: s2.slicer });
  await ev(() => window.waveClose()); await panel('pSlice'); await ev(() => { window.SLICE.gcode = null; return window.sliceRun(); }); for (let i = 0; i < 240 && await ev(() => window.SLICE.busy); i++) await w(250);
  rec('Memory: Slice Forge starts again after that', (await ev(() => (window.SLICE.gcode || '').length)) > 1000); await ev(() => window.waveClose()); await panel('pSlice');
  await load('blob40.splat', 4000); const p1 = await st(); await ev(() => window.closeSplatViewer()); await w(500); const p2 = await st();
  rec('Memory: closing a splat frees its renderer', !p2.splats, { open: p1.splats, closed: p2.splats });
  await load('sphere.stl'); await panel('pCfd'); await ev(() => window.cfdStart()); await w(500); const t1 = await st(); await ev(() => window.cfdStop()); await panel('pCfd'); await w(100); const t2 = await st();
  rec('Memory: closing the wind tunnel after STOP frees its air', t1.tunnel && !t2.tunnel, { running: t1.tunnel, closed: t2.tunnel });
  await cycle('Flex Foundry opened, played and closed', cube, async () => { await panel('pFlex'); await page.waitForFunction(() => window.FX.info, null, { timeout: 60000 }); await w(300); await panel('pFlex'); });
};
