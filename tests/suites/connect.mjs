// Connectors: the Occam Cleaver's ways of joining cut pieces (pins, push-fit plugs, loose tenons, magnet sockets),
// round or square, with a fit gap. Every piece must be watertight, sockets must be the right size, and when the
// exported halves are put back together nothing may overlap (the fit gap is real).
import fs from 'fs'; import path from 'path'; import { execSync } from 'child_process';
const unzip = (file, dir) => {
  const b = fs.readFileSync(file), out = []; let o = 0; fs.mkdirSync(dir, { recursive: true });
  while (o + 30 <= b.length && b.readUInt32LE(o) === 0x04034b50) {
    const size = b.readUInt32LE(o + 18), nl = b.readUInt16LE(o + 26), xl = b.readUInt16LE(o + 28);
    const name = b.toString('utf8', o + 30, o + 30 + nl), data = b.subarray(o + 30 + nl + xl, o + 30 + nl + xl + size);
    const f = path.join(dir, path.basename(name)); fs.writeFileSync(f, data); out.push(f); o += 30 + nl + xl + size;
  }
  return out;
};
// Area of the 32-sided (round) or square cross-section the app builds, for a radius or half side r
const area = (r, sq) => sq ? 4 * r * r : 16 * r * r * Math.sin(2 * Math.PI / 32);
export default async ({ rec, load, ev, page, downloads, DL, TESTS }) => {
  const set = o => ev(o => {
    if (o.type) window.connType(o.type);
    const s = (id, v) => { if (v !== undefined) document.getElementById(id).value = v; };
    s('CONN_S', o.shape); s('PIN_D', o.d); s('CONN_L', o.l); s('PIN_N', o.n); s('CONN_F', o.fit);
    document.getElementById('cbPins').checked = o.on !== false; window.connSave();
  }, o);
  const wait = async (k, n) => { for (let i = 0; i < 60 && downloads.length < k + n; i++) await page.waitForTimeout(200); await page.waitForTimeout(300); return downloads.slice(k); };
  const slice = async (n) => { const k = downloads.length; await ev(() => { document.getElementById('SLY').value = 50; window.prvSlice(); return window.applySlice(); }); return wait(k, n); };
  // Loads a file and keeps a world-space copy of its geometry under window.__g[key]
  const grab = async (f, key) => { await page.setInputFiles('#F', f); await page.waitForTimeout(600);
    return ev(k => { window.__g = window.__g || {}; const g = window.msh.geometry.clone(); window.msh.updateMatrixWorld(true); g.applyMatrix4(window.msh.matrixWorld); window.__g[k] = g; return window.__an(g); }, key); };
  // Importing re-centres a part, so the overlap check reads the exported files (which keep their positions) in Node
  const W = await (await import('manifold-3d')).default(); W.setup();
  const stlMf = f => { const d = fs.readFileSync(f), n = d.readUInt32LE(80), key = new Map(), vp = [], tv = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const o = 84 + 50 * i + 12 + 12 * k, p = [0, 4, 8].map(q => d.readFloatLE(o + q)), s = p.map(v => Math.round(v * 1e4)).join();
      if (!key.has(s)) { key.set(s, key.size); vp.push(...p); } tv.push(key.get(s)); }
    return new W.Manifold(new W.Mesh({ numProp: 3, vertProperties: new Float32Array(vp), triVerts: new Uint32Array(tv) })); };
  // Overlap of the two exported halves with B slid sideways by dx mm (across the cut, so only connectors can collide)
  const overlap = (fa, fb, dx = 0) => { const a = stlMf(fa), b0 = stlMf(fb), b = b0.translate([dx, 0, 0]), i = a.intersect(b), v = +i.volume().toFixed(4); [a, b0, b, i].forEach(x => x.delete()); return v; };
  const sts = () => ev(() => window.__sts());
  const bbox = f => JSON.parse(execSync('python3 ' + TESTS + '/bbox.py ' + f).toString());

  // Each type, round and square, on a 40 mm cube cut in half (32000 mm³ per side)
  const cases = [
    { type: 'pin', d: 4, l: 15, fit: 0.2, n: 2 },
    { type: 'plug', d: 6, l: 12, fit: 0.2, n: 2 },
    { type: 'tenon', d: 5, l: 16, fit: 0.2, n: 2 },
    { type: 'magnet', d: 6, l: 3, fit: 0.2, n: 3 },
  ];
  for (const shape of ['round', 'square']) for (const c of cases) {
    const sq = shape === 'square', tag = `${c.type} ${shape}`;
    await load('cube40.stl'); await set({ ...c, shape });
    const files = await slice(c.type === 'tenon' ? 3 : 2);
    const last = await ev(() => window.__connLast), s = await sts();
    rec(`Connectors (${tag}): slice makes ${c.type === 'tenon' ? 'two halves and a tenons file' : 'two halves'}, all ${c.n} placed`,
      files.length === (c.type === 'tenon' ? 3 : 2) && last?.placed === c.n && last.skipped === 0, { files: files.map(f => path.basename(f)), last, sts: s });
    if (files.length < 2) continue;
    const a = await grab(files[0], 'A'), b = await grab(files[1], 'B');
    rec(`Connectors (${tag}): both halves watertight and manifold`, a.watertight && a.manifold?.ok && b.watertight && b.manifold?.ok, { a: { open: a.open, nonman: a.nonman, vol: a.vol }, b: { open: b.open, nonman: b.nonman, vol: b.vol } });
    const r = c.d / 2, f = c.fit; let eA, eB;
    if (c.type === 'pin') { eA = 32000 + c.n * area(r, sq) * c.l / 2; eB = 32000 - c.n * area(r + f, sq) * (c.l / 2 + f); }
    if (c.type === 'tenon') { eA = eB = 32000 - c.n * area(r + f, sq) * (c.l / 2 + f); }
    if (c.type === 'magnet') { eA = eB = 32000 - c.n * area(r + f, sq) * (c.l + f); }
    if (eA) rec(`Connectors (${tag}): socket and connector volumes are right`, Math.abs(a.vol - eA) < 2 && Math.abs(b.vol - eB) < 2, { volA: a.vol, expA: +eA.toFixed(2), volB: b.vol, expB: +eB.toFixed(2) });
    else rec(`Connectors (${tag}): plug adds to A and its socket takes from B`, a.vol > 32000 + c.n * 60 && b.vol < 32000 - c.n * 60, { volA: a.vol, volB: b.vol });
    const ov = overlap(files[0], files[1]);
    rec(`Connectors (${tag}): halves put back together don't overlap`, ov < 0.01, { overlap: ov });
    if (c.type === 'pin' || c.type === 'plug') { // the side gap is the fit (half the fit for plugs): sliding B by less than that clears, by more collides
      const g = c.type === 'plug' ? f / 2 : f, lo = overlap(files[0], files[1], g * 0.7), hi = overlap(files[0], files[1], g * 1.3);
      rec(`Connectors (${tag}): the side gap between ${c.type} and socket is the fit setting`, lo < 0.01 && hi > 0.01, { gap: g, slide70: lo, slide130: hi });
    }
    if (c.type === 'tenon') {
      const t = await grab(files[2], 'T'), bb = bbox(files[2]);
      const one = area(r, sq) * c.l * (sq ? 1 : 0.94); // round tenons lose about 5% to their flat
      rec(`Connectors (${tag}): tenons file holds ${c.n} watertight tenons ${c.l} mm long, lying flat`, t.watertight && t.manifold?.ok && Math.abs(bb.size[0] - c.l) < 0.01 && t.vol > c.n * one * 0.98 && t.vol < c.n * area(r, sq) * c.l + 0.5 && bb.size[2] <= c.d + 0.01,
        { vol: t.vol, size: bb.size, genus: t.manifold?.genus });
    }
    if (c.type === 'magnet') rec(`Connectors (${tag}): status says how many magnets to glue in`, new RegExp(`GLUE IN ${c.n * 2} MAGNETS`).test(s), { sts: s });
  }

  // Fit setting: a bigger fit makes bigger holes
  const holeVol = async fit => { await load('cube40.stl'); await set({ type: 'pin', shape: 'round', d: 4, l: 15, n: 2, fit }); const f = await slice(2); return (await grab(f[1], 'B')).vol; };
  const v1 = await holeVol(0.1), v4 = await holeVol(0.4);
  const dv = v1 - v4, edv = 2 * (area(2.4) * 7.9 - area(2.1) * 7.6);
  rec('Connectors: fit 0.4 cuts bigger pin holes than fit 0.1 by the right amount', Math.abs(dv - edv) < 1, { v1, v4, diff: +dv.toFixed(2), expected: +edv.toFixed(2) });

  // Each type remembers its own size; the labels follow the type; settings survive a reload
  await set({ type: 'pin', d: 4, l: 15, fit: 0.2, n: 2, shape: 'round' });
  let ui = await ev(() => { window.connType('magnet'); return { d: +document.getElementById('PIN_D').value, l: +document.getElementById('CONN_L').value, dl: document.getElementById('pinDL').textContent, ll: document.getElementById('connLL').textContent }; });
  rec('Connectors: switching to magnets sets a 6×3 mm magnet and relabels the sliders', ui.d === 6 && ui.l === 3 && /MAGNET Ø/.test(ui.dl) && /THICKNESS/.test(ui.ll), ui);
  ui = await ev(() => { document.getElementById('PIN_D').value = 10; window.connSave(); window.connType('pin'); const p = { d: +document.getElementById('PIN_D').value, l: +document.getElementById('CONN_L').value }; window.connType('magnet'); return { pin: p, mag: +document.getElementById('PIN_D').value, saved: JSON.parse(localStorage.getItem('p3dk.conn') || '{}') }; });
  rec('Connectors: each type keeps its own size, and the choice is saved', ui.pin.d === 4 && ui.pin.l === 15 && ui.mag === 10 && ui.saved.type === 'magnet' && ui.saved.sizes?.magnet?.d === 10, ui);
  await page.reload(); await page.waitForFunction(() => document.getElementById('sts').textContent.includes('ENGINE READY'), null, { timeout: 60000 });
  await page.addScriptTag({ content: fs.readFileSync(path.join(TESTS, 'helpers.js'), 'utf8') });
  ui = await ev(() => ({ t: document.getElementById('CONN_T').value, d: +document.getElementById('PIN_D').value, hint: document.getElementById('connSt').textContent }));
  rec('Connectors: the saved type and size come back after a reload', ui.t === 'magnet' && ui.d === 10 && /magnet/i.test(ui.hint), ui);

  // Keep A with magnet sockets
  await load('cube40.stl'); await set({ type: 'magnet', d: 6, l: 3, n: 2, fit: 0.2, shape: 'round' });
  await ev(() => { document.getElementById('SLY').value = 50; window.prvSlice(); return window.applySlice(true); }); await page.waitForTimeout(600);
  let h = await ev(() => window.__an()), e = 32000 - 2 * area(3.2) * 3.2;
  rec('Connectors: KEEP A with magnet sockets is watertight with 2 pockets', h.watertight && h.manifold?.ok && Math.abs(h.vol - e) < 2, { vol: h.vol, exp: +e.toFixed(2), sts: await sts() });

  // No room: magnets wider than a thin wall are skipped, not cut through the side
  await load('cube40.stl'); await set({ type: 'magnet', d: 12, l: 5, n: 6, fit: 0.2, shape: 'round' });
  const thin = await slice(2), tl = await ev(() => window.__connLast);
  rec('Connectors: sockets with no room are skipped and reported', tl?.skipped > 0 && tl.placed + tl.skipped === 6 && /SKIPPED, NO ROOM/.test(await sts()), { last: tl, sts: await sts() });
  if (thin.length === 2) { const t1 = await grab(thin[0], 'A'); rec('Connectors: a part with skipped sockets is still watertight', t1.watertight && t1.manifold?.ok, { open: t1.open }); }

  // Split to fit bed: tenons and magnets stick out of nothing, so pieces can use the whole bed
  const setBed = (w, d, hh, g) => ev(([w, d, hh, g]) => { const s = (id, v) => { document.getElementById(id).value = v; }; s('BED_W', w); s('BED_D', d); s('BED_H', hh); s('BED_G', g); window.bedSet(); }, [w, d, hh, g]);
  for (const type of ['tenon', 'magnet', 'plug']) {
    await load('cube40.stl'); await set({ type, ...{ tenon: { d: 5, l: 16 }, magnet: { d: 6, l: 3 }, plug: { d: 6, l: 12 } }[type], n: 2, fit: 0.2, shape: 'round' }); await setBed(60, 30, 60, 2);
    const k = downloads.length; await ev(() => window.fitBed()); const got = await wait(k, 1); const fl = await ev(() => window.__fitLast);
    const want = 2; // 26 mm usable: 2 pieces of 20 mm (plugs stick out 6 mm, which still fits; 7.5 mm pins would need 3)
    rec(`Connectors: split to fit bed with ${type}s makes ${want} pieces, connectors on every cut`, !!got.length && fl?.pieces.length === want && fl.fits && fl.conn === type && fl.pins === (want - 1) * 2 && fl.skipped === 0, { grid: fl?.grid, pins: fl?.pins, skipped: fl?.skipped, sts: await sts() });
    if (!got.length) continue;
    const files = unzip(got[0], path.join(DL, 'fit-' + type)); let ok = 0; const bad = [];
    for (const f of files) { const q = await grab(f, 'Z'); if (q.watertight && q.manifold?.ok) ok++; else bad.push(path.basename(f)); }
    rec(`Connectors: bed-fit ZIP with ${type}s is all watertight` + (type === 'tenon' ? ' and holds the tenons' : ''), ok === files.length && files.length === want + (type === 'tenon' ? 1 : 0) && (type !== 'tenon' || files.some(f => /tenons-x2\.stl$/.test(f))), { files: files.map(f => path.basename(f)), bad });
  }

  // Put the shared settings back the way other suites expect them
  await set({ type: 'pin', d: 4, l: 15, n: 2, fit: 0.2, shape: 'round', on: false });
  await ev(() => { try { localStorage.removeItem('p3dk.conn'); localStorage.removeItem('p3dk.bed'); } catch (e) {} });
};
