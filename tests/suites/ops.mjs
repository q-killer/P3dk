export default async ({ rec, load, ev, near, page, downloads }) => {
  // Repair
  for (const f of ['open_cube.stl','nonmanifold.stl']) { const b = await load(f); await ev(() => window.healMesh()); await page.waitForTimeout(300); const a = await ev(() => window.__an());
    rec('Heal / repair ' + f + ' into a watertight mesh', a.watertight && a.manifold?.ok, { before: b.an, after: a }); }
  // Undo / redo / restore
  await load('cube.stl'); await ev(() => { document.getElementById('TWT').value = 90; window.applyTwist(); }); await page.waitForTimeout(400);
  const tw = await ev(() => window.__an()); await ev(() => window.doU()); await page.waitForTimeout(200); const u = await ev(() => window.__an()); await ev(() => window.doD()); await page.waitForTimeout(200); const d = await ev(() => window.__an()); await ev(() => window.rstM()); await page.waitForTimeout(200); const rs = await ev(() => window.__an());
  rec('Undo, redo and restore original', near(u.vol,8000) && JSON.stringify(d.size)===JSON.stringify(tw.size) && near(rs.vol,8000), { twisted: tw.size, undo: u.size, redo: d.size, restore: rs.size });
  // Twist
  await load('cube40.stl'); await ev(() => { document.getElementById('TWT').value = 45; window.applyTwist(); }); await page.waitForTimeout(500); let a = await ev(() => window.__an());
  rec('Twist 45° (cube)', a.watertight, { a, note: 'cube has only 8 corners so twist barely bends it' });
  await load('sphere.stl'); await ev(() => { document.getElementById('TWT').value = 90; window.applyTwist(); }); await page.waitForTimeout(500); a = await ev(() => window.__an());
  rec('Twist 90° (sphere) stays watertight', a.watertight && a.manifold?.ok, a);
  // Smooth
  await load('sphere.stl'); await ev(() => { document.getElementById('RND').value = 3; window.applyRounding(); }); await page.waitForTimeout(500); a = await ev(() => window.__an());
  rec('Smooth 3 passes stays watertight', a.watertight && a.manifold?.ok, a);
  // Hollow
  for (const f of ['cube40.stl','sphere.stl']) { await load(f); const v0 = (await ev(() => window.__an())).vol; await ev(() => { document.getElementById('HLW').value = 2; return window.hollowMesh(); }); await page.waitForTimeout(800); const s = await ev(() => window.__sts()); a = await ev(() => window.__an());
    rec('Hollow ' + f + ' with 2 mm walls', /SHELL|SAVED/.test(s) && a.watertight && a.vol < v0*0.6 && a.vol > 0, { sts: s, before: v0, after: a }); }
  // Elongate
  await load('cube.stl'); await ev(() => { window.elongateAxis='y'; window.elongateMode='stretch'; document.getElementById('elOMM').value=10; document.getElementById('EL_O').value=10; document.getElementById('EL_N').value=1; document.getElementById('EL_P').value=50; return window.elongateDo(); }); await page.waitForTimeout(800);
  a = await ev(() => window.__an()); rec('Elongate +10 mm on Y (20 mm cube → 30 mm, volume 12000)', a.watertight && near(a.size[1],30) && near(Math.abs(a.vol),12000), { a, sts: await ev(() => window.__sts()) });
  await load('cube.stl'); await ev(() => { window.elongateAxis='x'; window.elongateMode='compress'; document.getElementById('elOMM').value=5; document.getElementById('EL_O').value=5; document.getElementById('EL_N').value=1; return window.elongateDo(); }); await page.waitForTimeout(800);
  a = await ev(() => window.__an()); rec('Compress −5 mm on X (20 → 15 mm)', a.watertight && near(a.size[0],15) && near(Math.abs(a.vol),6000), { a, sts: await ev(() => window.__sts()) });
  await load('cube.stl'); await ev(() => { window.elongateAxis='z'; window.elongateMode='stretch'; document.getElementById('elOMM').value=12; document.getElementById('EL_O').value=12; document.getElementById('EL_N').value=3; return window.elongateDo(); }); await page.waitForTimeout(800);
  a = await ev(() => window.__an()); rec('Elongate 12 mm × 3 copies on Z (20 → 56 mm, volume 22400)', a.watertight && near(a.size[2],56) && near(Math.abs(a.vol),22400), { a, sts: await ev(() => window.__sts()) });
};
