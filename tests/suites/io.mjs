export default async ({ rec, load, ev, near, page }) => {
  for (const f of ['cube.stl','cube_ascii.stl','cube.obj','cube.ply','cube.3mf','cube.glb']) {
    const r = await load(f); const a = r.an;
    rec('Import ' + f, !!a && a.tris === 12 && a.watertight && near(Math.abs(a.vol), 8000) && a.manifold?.ok, { a, sts: r.sts });
  }
  await ev(() => window.loadURL('http://assets.local/sphere.stl')); await page.waitForTimeout(1200);
  const u = await ev(() => ({ a: window.__an(), sts: window.__sts() }));
  rec('Load from URL', u.a.tris === 320 && u.a.watertight, u);
  // drag & drop
  const dd = await page.evaluate(async () => { const buf = await (await fetch('http://assets.local/cube40.stl')).arrayBuffer(); const dt = new DataTransfer(); dt.items.add(new File([buf], 'cube40.stl')); const c = [...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0]; c.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 700)); return { a: window.__an(), sts: window.__sts() }; });
  rec('Drag and drop onto the 3D view', dd.a.size[0] === 40 && dd.a.watertight, dd);
  // bad file
  const bad = await page.evaluate(async () => { const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array([1,2,3,4,5])], 'junk.stl')); [...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0].dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 700)); return window.__sts(); });
  rec('Corrupt file shows an error, not a crash', /ERR/i.test(bad), { sts: bad });
};
