// Tools that had no test before Dec 15, 2026: round edges, fillet corners, grow, shrink,
// TPMS lattices, STEP export, welded exports, glTF import, large-mesh decimation,
// Fibonacci Loom sliders, curve wrap and exclusion zones.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
export default async ({ rec, load, loadPath, ev, near, page, exp, OUT, FIX }) => {
  const w = ms => page.waitForTimeout(ms);
  const an = async () => { await w(150); return ev(() => ({ an: window.msh ? window.__an() : null, sts: window.__sts() })); }; // the status line updates on the next frame
  const printable = a => !!a && a.tris > 0 && a.watertight && !!a.manifold?.ok && a.vol > 0 && a.size.every(Number.isFinite) && a.flipped === 0;
  const safe = async (name, fn) => { try { await fn(); } catch (e) { rec(name, false, { threw: e.message }); } };
  const work = path.join(OUT, 'tools-work'); fs.mkdirSync(work, { recursive: true });

  // ── Round edges, fillet corners, grow, shrink (Manifold Minkowski) ─────────────────────────
  const mk = async (file, mode, r) => { await load(file); await ev(([m, x]) => { document.getElementById('MK_R').value = x; return window.minkowskiOp(m); }, [mode, r]); await w(300); return an(); };
  await safe('Round edges: 40 mm cube, 1 mm radius', async () => {
    const r = await mk('cube40.stl', 'round', 1); const a = r.an;
    rec('Round edges: 40 mm cube, 1 mm radius keeps the size and trims the edges', printable(a) && a.size.every(s => Math.abs(s - 40) < 0.1) && a.vol < 63995 && a.vol > 63800 && /DONE|SAVED/.test(r.sts), { vol: a?.vol, size: a?.size, expected: '≈63,898 (a perfect 1 mm round)', sts: r.sts });
  });
  await safe('Fillet corners: T-shape', async () => {
    const o = (await load('tshape.stl')).an; const r = await mk('tshape.stl', 'fillet', 1); const a = r.an;
    rec('Fillet corners: T-shape keeps its size and fills the two inside corners', printable(a) && a.size.every((s, i) => Math.abs(s - o.size[i]) < 0.1) && a.vol > o.vol + 1 && a.vol < o.vol + 30 && /DONE|SAVED/.test(r.sts), { before: o.vol, after: a?.vol, size: a?.size, expectedGain: '≈4.3 mm³ (two 10 mm corners)', sts: r.sts });
  });
  await safe('Grow', async () => {
    const r = await mk('cube40.stl', 'out', 1); const a = r.an;
    rec('Grow: 40 mm cube by 1 mm becomes 42 mm', printable(a) && a.size.every(s => Math.abs(s - 42) < 0.15) && a.vol > 73500 && a.vol < 73990, { vol: a?.vol, size: a?.size, expected: '≈73,981', sts: r.sts });
  });
  await safe('Shrink', async () => {
    const r = await mk('cube40.stl', 'in', 1); const a = r.an;
    rec('Shrink: 40 mm cube by 1 mm becomes 38 mm', printable(a) && a.size.every(s => Math.abs(s - 38) < 0.1) && near(a.vol, 54872, 0.005), { vol: a?.vol, size: a?.size, expected: 54872, sts: r.sts });
  });
  await safe('Round: radius too big', async () => {
    await load('cube.stl'); // MK_R is a slider capped at 5 mm, so lift the cap to ask for 12 mm on a 20 mm cube
    const r2 = await ev(() => { const e = document.getElementById('MK_R'); e.max = 20; e.value = 12; return window.minkowskiOp('in').then(() => ({ an: window.__an() })); });
    await page.waitForTimeout(300); r2.sts = await ev(() => window.__sts()); // the status line updates on the next frame
    rec('Shrink: a radius bigger than the part is refused with a message and the part is kept', /ERR/.test(r2.sts) && r2.an.tris === 12 && near(Math.abs(r2.an.vol), 8000), { sts: r2.sts, tris: r2.an.tris, vol: r2.an.vol });
    await ev(() => { const e = document.getElementById('MK_R'); e.max = 5; e.value = 1; });
  });
  // a dense part (≈74,000 triangles) for the size limits
  const dense = () => ev(() => { const T = window.T; const g = new T.IcosahedronGeometry(10, 60); g.deleteAttribute('uv'); window.msh.geometry.dispose(); window.msh.geometry = g; window.msh.scale.set(1, 1, 1); window.msh.updateMatrixWorld(true); return g.attributes.position.count / 3; });
  await safe('Round: too many triangles', async () => {
    await load('cube.stl'); const n = await dense(); await ev(() => window.minkowskiOp('round')); await w(200);
    const r = await ev(() => ({ sts: window.__sts(), tris: window.msh.geometry.attributes.position.count / 3 }));
    rec('Round: a part over 8,000 triangles is refused with a message and left as it was', /TOO MANY/.test(r.sts) && r.tris === n, { ...r, n });
  });

  // ── TPMS lattices ─────────────────────────────────────────────────────────────────────────
  const types = ['gyroid', 'schwarzP', 'diamond', 'neovius', 'iwp', 'lidinoid', 'fischerKoch', 'splitP'];
  for (const t of types) await safe('Lattice infill ' + t, async () => {
    await load('cube40.stl'); const t0 = Date.now();
    await ev(tp => { document.getElementById('LT_T').value = tp; document.getElementById('LT_C').value = 10; document.getElementById('LT_W').value = 1.2; document.getElementById('LT_S').value = 1.6; return window.latticeOp('infill'); }, t); await w(300);
    const r = await an(); const a = r.an;
    rec('Lattice infill: ' + t + ' keeps a 40 mm skin, is lighter and stays printable', printable(a) && a.size.every(s => Math.abs(s - 40) < 0.1) && a.vol < 64000 * 0.9 && a.vol > 64000 * 0.2 && /DONE|SAVED/.test(r.sts), { vol: a?.vol, tris: a?.tris, size: a?.size, watertight: a?.watertight, open: a?.open, nonman: a?.nonman, flipped: a?.flipped, degen: a?.degen, manifold: a?.manifold, ms: Date.now() - t0, sts: r.sts });
  });
  await safe('Lattice whole part', async () => {
    await load('cube40.stl');
    await ev(() => { document.getElementById('LT_T').value = 'gyroid'; document.getElementById('LT_C').value = 10; document.getElementById('LT_W').value = 1.2; return window.latticeOp('whole'); }); await w(300);
    const r = await an(); const a = r.an;
    rec('Lattice whole part: gyroid turns the cube into open lattice that stays printable', printable(a) && a.vol < 64000 * 0.5 && a.vol > 0, { vol: a?.vol, tris: a?.tris, genus: a?.manifold?.genus, sts: r.sts });
  });
  await safe('Lattice: skin too thick', async () => {
    await load('cube.stl'); await ev(() => { document.getElementById('LT_S').value = 6; document.getElementById('LT_C').value = 30; return window.latticeOp('infill'); }); await w(300);
    const r = await an(); rec('Lattice: settings that leave nothing (6 mm skin, 30 mm cells on a 20 mm cube) give a message or a printable part', /ERR/.test(r.sts) || printable(r.an), { sts: r.sts, vol: r.an?.vol });
    await ev(() => { document.getElementById('LT_S').value = 1.6; document.getElementById('LT_C').value = 10; });
  });

  // ── STEP export ────────────────────────────────────────────────────────────────────────────
  // A STEP solid is a closed shell: every edge is used by exactly two faces, once in each direction.
  const stepCheck = f => {
    const t = fs.readFileSync(f, 'utf8'); const ent = new Map();
    for (const m of t.matchAll(/^#(\d+)=([A-Z_0-9]+)\((.*)\);$/gm)) ent.set(+m[1], { type: m[2], args: m[3] });
    const count = ty => [...ent.values()].filter(e => e.type === ty).length;
    const use = new Map(); for (const e of ent.values()) if (e.type === 'ORIENTED_EDGE') { const m = e.args.match(/#(\d+),\.([TF])\.\s*$/); if (m) { const u = use.get(m[1]) || { T: 0, F: 0 }; u[m[2]]++; use.set(m[1], u); } }
    const badEdges = [...use.values()].filter(u => u.T !== 1 || u.F !== 1).length;
    const pts = [...ent.values()].filter(e => e.type === 'CARTESIAN_POINT').map(e => (e.args.match(/\(([-\d.eE+]+),([-\d.eE+]+),([-\d.eE+]+)\)/) || []).slice(1).map(Number)).filter(p => p.length === 3);
    const vp = [...ent.values()].filter(e => e.type === 'VERTEX_POINT').map(e => +e.args.match(/#(\d+)/)[1]).map(id => (ent.get(id).args.match(/\(([-\d.eE+]+),([-\d.eE+]+),([-\d.eE+]+)\)/) || []).slice(1).map(Number));
    const size = [0, 1, 2].map(i => +(Math.max(...vp.map(p => p[i])) - Math.min(...vp.map(p => p[i]))).toFixed(2));
    return { header: t.startsWith('ISO-10303-21;') && /END-ISO-10303-21;\s*$/.test(t) && /AUTOMOTIVE_DESIGN/.test(t), faces: count('ADVANCED_FACE'), shells: count('CLOSED_SHELL'), solids: count('MANIFOLD_SOLID_BREP'), edges: use.size, badEdges, vertices: vp.length, size, points: pts.length };
  };
  const stepFiles = {};
  for (const [file, faces, size] of [['cube.stl', 6, [20, 20, 20]], ['tshape.stl', null, [40, 10, 35]], ['sphere.stl', null, null]]) await safe('STEP ' + file, async () => {
    await load(file); const f = await exp('step'); if (!f) return rec('STEP export: ' + file, false, 'no download');
    stepFiles[file] = f; const s = stepCheck(f); const sts = await ev(() => window.__sts());
    const ok = s.header && s.shells === 1 && s.solids === 1 && s.badEdges === 0 && s.edges > 0 && (faces === null || s.faces === faces) && (size === null || size.every((v, i) => Math.abs(v - s.size[i]) < 0.05)) && f.endsWith('.step'); // the status line can already read SAVED (autosave), so the .step file is the proof
    rec('STEP export: ' + file + ' is one closed solid' + (faces ? ' with ' + faces + ' flat faces' : '') + (size ? ', ' + size.join('×') + ' mm Z-up' : ''), ok, { ...s, sts });
  });
  await safe('STEP: too many triangles', async () => {
    await load('cube.stl'); const n = await dense(); const f = await exp('step'); const sts = await ev(() => window.__sts());
    rec('STEP export: a part over 60,000 triangles is refused with a message', !f?.endsWith('.step') && /TOO MANY/.test(sts), { n, sts, file: f });
  });
  await safe('STEP: slicer', async () => {
    const bin = process.env.SLICER || 'prusa-slicer'; let have = true; try { execFileSync(bin, ['--help'], { stdio: 'pipe' }); } catch { have = false; }
    if (!have || !stepFiles['tshape.stl']) return rec('STEP export: PrusaSlicer reads the T-shape STEP as a 40×10×35 mm manifold part', null, have ? 'no STEP file' : 'PrusaSlicer not installed here');
    let out; try { out = execFileSync(bin, ['--info', stepFiles['tshape.stl']], { stdio: 'pipe', timeout: 120000 }).toString(); } catch (e) { out = 'FAILED ' + (e.stdout || '') + (e.stderr || ''); }
    const sz = (out.match(/size_x = ([\d.]+)\s+size_y = ([\d.]+)\s+size_z = ([\d.]+)/) || []).slice(1).map(Number);
    rec('STEP export: PrusaSlicer reads the T-shape STEP as a 40×10×35 mm manifold part', /manifold = yes/.test(out) && sz.length === 3 && [40, 10, 35].every((v, i) => Math.abs(v - sz[i]) < 0.1), { size: sz, info: out.slice(0, 400) });
  });

  // ── Welded exports: a 20 mm cube is 8 corners, not 36 ─────────────────────────────────────
  for (const fmt of ['obj', 'ply', '3mf']) await safe('Welded ' + fmt, async () => {
    await load('cube.stl'); const f = await exp(fmt); if (!f) return rec('Export ' + fmt.toUpperCase() + ' shares corners', false, 'no download');
    const b = fs.readFileSync(f); const t = b.toString('latin1');
    const nv = fmt === 'obj' ? (t.match(/^v /gm) || []).length : fmt === 'ply' ? +(t.match(/element vertex (\d+)/) || [])[1] : (t.match(/<vertex /g) || []).length;
    rec('Export ' + fmt.toUpperCase() + ' shares corners between triangles (cube has 8 vertices)', nv === 8, { vertices: nv });
  });

  // ── glTF (text) import ─────────────────────────────────────────────────────────────────────
  await safe('glTF import', async () => {
    const s = 10, V = [[-s,-s,-s],[s,-s,-s],[s,s,-s],[-s,s,-s],[-s,-s,s],[s,-s,s],[s,s,s],[-s,s,s]];
    const I = [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
    const pb = Buffer.alloc(96); V.flat().forEach((v, i) => pb.writeFloatLE(v, i * 4)); const ib = Buffer.alloc(72); I.forEach((v, i) => ib.writeUInt16LE(v, i * 2));
    const bin = Buffer.concat([pb, ib]);
    const gl = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
      buffers: [{ byteLength: bin.length, uri: 'data:application/octet-stream;base64,' + bin.toString('base64') }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 96, target: 34962 }, { buffer: 0, byteOffset: 96, byteLength: 72, target: 34963 }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 8, type: 'VEC3', min: [-s,-s,-s], max: [s,s,s] }, { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' }] };
    const f = path.join(work, 'cube.gltf'); fs.writeFileSync(f, JSON.stringify(gl));
    const r = await loadPath(f, 1200); const a = r.an;
    rec('Import cube.gltf (text glTF with an embedded buffer)', !!a && a.tris === 12 && a.watertight && near(Math.abs(a.vol), 8000), { an: a, sts: r.sts });
  });

  // ── Large mesh: over 500,000 corners gets welded and a warning shows ───────────────────────
  await safe('Large mesh', async () => {
    const N = 120, S = 20, tris = []; // a 20 mm cube with each face split into a 120×120 grid: 172,800 triangles
    const P = (ax, u, v, side) => { const p = [0, 0, 0]; const o = [(ax + 1) % 3, (ax + 2) % 3]; p[ax] = side * S; p[o[0]] = u; p[o[1]] = v; return p; };
    for (let ax = 0; ax < 3; ax++) for (const side of [0, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const u0 = i * S / N, u1 = (i + 1) * S / N, v0 = j * S / N, v1 = (j + 1) * S / N;
      const a = P(ax, u0, v0, side), b = P(ax, u1, v0, side), c = P(ax, u1, v1, side), d = P(ax, u0, v1, side);
      if (side) { tris.push([a, b, c], [a, c, d]); } else { tris.push([a, c, b], [a, d, c]); } }
    const buf = Buffer.alloc(84 + 50 * tris.length); buf.writeUInt32LE(tris.length, 80);
    tris.forEach((t, k) => t.forEach((p, m) => p.forEach((x, n) => buf.writeFloatLE(x, 84 + 50 * k + 12 + 12 * m + 4 * n))));
    const f = path.join(work, 'big-cube.stl'); fs.writeFileSync(f, buf);
    const r = await loadPath(f, 4000); const warn = await ev(() => !document.getElementById('mWarn').classList.contains('hi'));
    rec('Large mesh (172,800 triangles) loads, shows the LARGE MESH note and stays watertight', warn && !!r.an && r.an.watertight && near(Math.abs(r.an.vol), 8000, 0.01), { warn, tris: r.an?.tris, watertight: r.an?.watertight, vol: r.an?.vol, sts: r.sts });
    await load('cube.stl'); const gone = await ev(() => document.getElementById('mWarn').classList.contains('hi'));
    rec('Large mesh note goes away for a small part', gone);
  });

  // ── Fibonacci Loom: density, rotation, curve wrap, exclusion zones, mouse wheel ────────────
  const clickFront = async () => { await ev(() => window.snapCam('front')); await w(1200); await ev(() => window.__openLoom()); await page.mouse.click(840, 450); await w(400); return ev(() => window.selFaces.length); };
  const cut = (o) => ev(x => { const s = document.getElementById('PT'); s.value = x.pt || 'hex'; s.dispatchEvent(new Event('change')); for (const [k, v] of Object.entries(x)) if (k !== 'pt') document.getElementById(k).value = v; return window.exeC(); }, o);
  let plainVol = null;
  await safe('Loom sliders', async () => {
    await load('cube40.stl'); if (!(await clickFront())) return rec('Fibonacci Loom: density and rotation change the cut', false, 'face not selected');
    await cut({ XV: 2, C: 10, W: 2, DN: 1, RV: 0, E: 2 }); await w(400); const a = (await an()).an; plainVol = a.vol;
    await load('cube40.stl'); await clickFront(); await cut({ XV: 2, C: 10, W: 2, DN: 2, RV: 45, E: 2 }); await w(400); const r = await an(); const b = r.an;
    await ev(() => { document.getElementById('DN').value = 1; document.getElementById('RV').value = 0; });
    rec('Fibonacci Loom: density 2 and rotation 45° give a different cut that stays printable', printable(a) && printable(b) && Math.abs(a.vol - b.vol) > 50, { plain: a.vol, denseRotated: b.vol, sts: r.sts });
  });
  await safe('Exclusion zone', async () => {
    await load('cube40.stl'); if (!(await clickFront())) return rec('Exclusion zone', false, 'face not selected');
    const on = await ev(() => { window.togExcl(); return { on: document.getElementById('bExcl').classList.contains('on'), sts: window.__sts() }; });
    await page.mouse.move(790, 400); await page.mouse.down(); await page.mouse.move(830, 440, { steps: 4 }); await page.mouse.move(890, 500, { steps: 4 }); await page.mouse.up(); await w(300);
    const z = await ev(() => ({ zones: (window.selFaces[0]?.excl || []).length, clr: document.getElementById('bClrExcl').style.display !== 'none' }));
    rec('Exclusion zone: DRAW EXCL lets you drag a box on the face and shows CLEAR EXCL', on.on && z.zones > 0 && z.clr, { ...on, ...z });
    await ev(() => window.togExcl());
    await cut({ XV: 2, C: 10, W: 2 }); await w(400); const a = (await an()).an;
    rec('Exclusion zone: the cut leaves the boxed area solid (more volume than a plain cut)', printable(a) && plainVol !== null && a.vol > plainVol + 50, { withZone: a?.vol, plain: plainVol });
    await load('cube40.stl'); await clickFront(); await ev(() => window.togExcl()); await page.mouse.move(790, 400); await page.mouse.down(); await page.mouse.move(890, 500, { steps: 6 }); await page.mouse.up(); await w(200);
    const c = await ev(() => { window.clrExcl(); return { zones: (window.selFaces[0]?.excl || []).length, clrShown: document.getElementById('bClrExcl').style.display !== 'none' }; });
    rec('Exclusion zone: CLEAR EXCL removes the boxes', c.zones === 0 && !c.clrShown, c); await ev(() => { if (window.exclMode) window.togExcl(); });
  });
  await safe('Curve wrap', async () => {
    await load('sphere.stl'); await ev(() => { document.getElementById('cbCurv').checked = true; });
    const n = await clickFront(); if (!n) { await ev(() => { document.getElementById('cbCurv').checked = false; }); return rec('Curve wrap: hex pattern on a ball', false, 'face not selected'); }
    const v0 = (await an()).an.vol; await cut({ XV: 1, C: 4, W: 1 }); await w(600); const r = await an();
    await ev(() => { document.getElementById('cbCurv').checked = false; });
    rec('Curve wrap: hex pattern cut into a 20 mm ball stays printable and removes material', printable(r.an) && r.an.vol < v0 && /COMPLETE|SAVED/.test(r.sts), { before: v0, after: r.an?.vol, sts: r.sts });
  });
  await safe('Mouse wheel', async () => {
    await load('cube.stl'); const i0 = await ev(() => { const s = document.getElementById('PT'); s.selectedIndex = 0; return s.selectedIndex; });
    await page.mouse.move(840, 450); await ev(() => { document.activeElement?.blur?.(); document.body.focus(); });
    const z0 = await ev(() => window.__cm.position.distanceTo(window.__ct ? window.__ct.target : new window.T.Vector3()));
    await page.mouse.wheel(0, 240); await w(500);
    const iz = await ev(() => document.getElementById('PT').selectedIndex), z1 = await ev(() => window.__cm.position.distanceTo(window.__ct ? window.__ct.target : new window.T.Vector3()));
    await page.keyboard.down('p'); await page.mouse.wheel(0, 120); await w(200); await page.keyboard.up('p');
    const i1 = await ev(() => document.getElementById('PT').selectedIndex);
    await page.fill('#srch', 'p'); await page.focus('#srch'); await page.keyboard.down('p'); await page.mouse.move(840, 450); await page.mouse.wheel(0, 120); await w(200); await page.keyboard.up('p');
    const typed = await ev(() => document.getElementById('PT').selectedIndex); await page.fill('#srch', ''); await ev(() => { window.srh(''); document.activeElement?.blur?.(); });
    const d0 = await ev(() => window.__cm.position.distanceTo(new window.T.Vector3()));
    await page.keyboard.down('Control'); await page.mouse.wheel(0, 120); await page.keyboard.up('Control'); await w(200);
    const d1 = await ev(() => window.__cm.position.distanceTo(new window.T.Vector3()));
    rec('Mouse wheel over the 3D view zooms and leaves the pattern alone', iz === i0 && Math.abs(z1 - z0) > 1, { before: i0, after: iz, dist: [+z0.toFixed(1), +z1.toFixed(1)] });
    rec('P + mouse wheel steps to the next pattern', i1 === i0 + 1, { before: i0, after: i1 });
    rec('Typing p in the search box does not turn the wheel into pattern switching', typed === i1, { before: i1, after: typed });
    rec('Ctrl + mouse wheel zooms the 3D view', Math.abs(d1 - d0) > 1, { before: +d0.toFixed(1), after: +d1.toFixed(1) });
    await ev(() => { document.getElementById('PT').value = 'hex'; });
  });
};
