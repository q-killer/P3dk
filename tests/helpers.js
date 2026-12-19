window.__an = (g) => {
  g = g || window.msh.geometry;
  const T = window.T;
  let geo = g.index ? g.toNonIndexed() : g;
  const p = geo.attributes.position, Q = 1000, ids = new Map(); const vid = [];
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i)*Q)+','+Math.round(p.getY(i)*Q)+','+Math.round(p.getZ(i)*Q); if (!ids.has(k)) ids.set(k, ids.size); vid.push(ids.get(k)); }
  const und = new Map(), dir = new Map(); let degen = 0, vol = 0;
  for (let i = 0; i < p.count; i += 3) {
    const a = vid[i], b = vid[i+1], c = vid[i+2]; if (a===b||b===c||a===c) { degen++; continue; }
    for (const [u, v] of [[a,b],[b,c],[c,a]]) { const k = u<v?u+'_'+v:v+'_'+u; und.set(k,(und.get(k)||0)+1); const dk=u+'_'+v; dir.set(dk,(dir.get(dk)||0)+1); }
    const ax=p.getX(i),ay=p.getY(i),az=p.getZ(i),bx=p.getX(i+1),by=p.getY(i+1),bz=p.getZ(i+1),cx=p.getX(i+2),cy=p.getY(i+2),cz=p.getZ(i+2);
    vol += (ax*(by*cz-bz*cy) - ay*(bx*cz-bz*cx) + az*(bx*cy-by*cx))/6;
  }
  let open = 0, nonman = 0; for (const c of und.values()) { if (c === 1) open++; else if (c > 2) nonman++; }
  let flipped = 0; for (const c of dir.values()) if (c > 1) flipped++;
  geo.computeBoundingBox(); const bb = geo.boundingBox; const s = bb.getSize(new T.Vector3());
  let mstat = null; try { mstat = window.withManifold(m => { const mf = m.track(window.geo2manifold(geo)); const vol = mf.getProperties ? mf.getProperties().volume : mf.volume(); return { ok: !mf.isEmpty(), vol: +vol.toFixed(2), genus: mf.genus() }; }); } catch (e) { mstat = { err: e.message }; }
  return { tris: p.count/3, open, nonman, flipped, degen, watertight: open===0 && nonman===0, vol: +vol.toFixed(2), size: [s.x,s.y,s.z].map(v=>+v.toFixed(2)), manifold: mstat, scale: window.msh ? [window.msh.scale.x, window.msh.scale.y, window.msh.scale.z] : null };
};
window.__sts = () => document.getElementById('sts').textContent;
// Opens the Fibonacci Loom panel (face picks only happen while it is open)
window.__openLoom = () => { const b = document.querySelector('#pMesh .pb'); if (b && b.classList.contains('hi')) window.tP(b.previousElementSibling); };
