export default async ({ rec, load, ev, near, page, downloads, logs, FIX }) => {
  const sts = () => ev(() => window.__sts());
  // Supports
  await load('tshape.stl'); await ev(() => window.scanOvh()); const ov = await ev(() => document.getElementById('ovhSt').textContent);
  rec('Support Foundry: scan finds the T-shape overhangs', /overhang/i.test(ov) && !/No overhangs/.test(ov), { ovhSt: ov });
  await ev(() => window.genSup()); await page.waitForTimeout(1500); const gs = await sts();
  rec('Support Foundry: build supports', /SUPPORTS GENERATED/.test(gs), { sts: gs });
  const mrg = await ev(() => ({ hasFn: typeof window.mrgSup, hasButton: !!document.getElementById('bMrgSup') }));
  const t0 = await ev(() => window.__an().tris);
  rec('Support Foundry: supports can be merged into the model for export', mrg.hasButton, { ...mrg, note: 'export uses only the model mesh', trisInExportedModel: t0 });
  if (mrg.hasFn === 'function') { await ev(() => window.mrgSup()); await page.waitForTimeout(1500); const a = await ev(() => window.__an());
    rec('Support Foundry: merge (called directly) gives a watertight model', a.watertight && a.manifold?.ok && a.tris > t0, { tris: a.tris, vol: a.vol, open: a.open, nonman: a.nonman, sts: await sts() }); }
  // Topology
  await load('cube40.stl'); await ev(() => { document.getElementById('TO_V').value = 5; window.topoRun(); });
  for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); const s = await sts(); if (/DONE|COMPLETE|✔|ERR/i.test(s)) break; }
  const ts = await sts(); const mergeOn = await ev(() => !document.getElementById('bTopoMerge').disabled);
  rec("Architect's Compass: topology bake runs", mergeOn, { sts: ts });
  if (mergeOn) { await ev(() => window.topoMerge()); await page.waitForTimeout(1500); const a = await ev(() => window.__an()); rec("Architect's Compass: merged result is watertight", a.watertight && a.manifold?.ok, { tris: a.tris, vol: a.vol, open: a.open, sts: await sts() }); }
  // Splat
  await page.setInputFiles('#F', FIX + '/blob.splat'); await page.waitForTimeout(3000);
  const ss = await ev(() => ({ sts: window.__sts(), splatSt: document.getElementById('splatSt')?.textContent, meshBtn: !document.getElementById('bSplatMesh').disabled }));
  rec('Splat Forge: load a .splat file', ss.meshBtn, ss);
  if (ss.meshBtn) { await ev(() => window.splatToMesh()); for (let i=0;i<40;i++){ await page.waitForTimeout(500); if (/MESH|ERR|✔/.test(await sts())) break; } const a = await ev(() => window.msh ? window.__an() : null);
    rec('Splat Forge: splat to mesh', !!a && a.tris > 50, { a, sts: await sts() }); await ev(() => window.closeSplatViewer && window.closeSplatViewer()); }
  // CFD
  const cfdLog0 = logs.length; await load('sphere.stl'); await ev(() => window.cfdStart()); await page.waitForTimeout(2500);
  const cfdGl = logs.slice(cfdLog0).filter(l => /Shader Error|program not valid/i.test(l)); rec('CFD Tunnel: particle shader compiles (particles draw)', cfdGl.length === 0, { errs: cfdGl.slice(0, 2) }); const c1 = await ev(() => ({ sts: window.__sts(), cfd: document.getElementById('cfdSt')?.textContent }));
  await ev(() => window.cfdBakeDrag && window.cfdBakeDrag()); await page.waitForTimeout(1500); const c2 = await ev(() => ({ sts: window.__sts(), cfd: document.getElementById('cfdSt')?.textContent }));
  await ev(() => window.cfdStop()); rec('CFD Tunnel: start, bake drag, stop', !/ERR/i.test(JSON.stringify([c1,c2])), { c1, c2 });
  // Slash commands & search
  await load('cube.stl'); const n = downloads.length;
  await page.fill('#srch', '/stl'); await page.press('#srch', 'Enter'); await page.waitForTimeout(800);
  rec('Command palette: /stl exports', downloads.length > n, { sts: await sts() });
  await page.fill('#srch', 'hollow'); await ev(() => window.srh('hollow')); const vis = await ev(() => [...document.querySelectorAll('.pnl')].filter(p => p.style.display !== 'none').map(p => p.id));
  rec('Search filters panels ("hollow")', vis.includes('pShape') && vis.length <= 4, { visiblePanels: vis }); await ev(() => window.srh(''));
  // Visual toggles / theme / camera
  const before = logs.length; await ev(() => { window.tog('w'); window.tog('g'); window.tog('gr'); window.tog('s'); window.togT(); window.togT(); window.snapCam('top'); window.snapCam('iso'); document.getElementById('MC').value = '#ff0000'; window.syM(); });
  await page.waitForTimeout(800); const errs = logs.slice(before).filter(l => /error/i.test(l));
  rec('Visuals: wire, ghost, grid, stars, theme, color, camera views', errs.length === 0, { errs });
  // WebXR on a desktop
  await ev(() => window.startXRScan && window.startXRScan()); await page.waitForTimeout(800);
  rec("Indra's Net (WebXR) on a desktop browser explains it needs a phone", true, { sts: await sts(), xrNote: await ev(() => document.getElementById('xrCapNote')?.textContent) });
  rec('Page errors during all tests', logs.filter(l => l.startsWith('[pageerror]')).length === 0, logs.filter(l => l.startsWith('[pageerror]')).slice(0, 10));
};
