// Fuzzing: broken, hostile and extreme inputs must never crash or hang the app,
// and the app must still work normally afterwards.
import fs from 'fs'; import path from 'path';
export default async ({ rec, loadPath, load, ev, page, logs, FIX, OUT }) => {
  const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('HANG: ' + what + ' took over ' + ms + ' ms')), ms))]);
  const errCount = () => logs.filter(l => l.startsWith('[pageerror]')).length;
  const healthy = async () => { const r = await load('cube.stl'); return !!r.an && r.an.tris === 12 && r.an.watertight; };
  const check = async (name, fn, accept) => {
    const e0 = errCount(); let out, err = null;
    try { out = await withTimeout(fn(), 30000, name); } catch (e) { err = e.message; }
    const newErrs = logs.filter(l => l.startsWith('[pageerror]')).slice(e0);
    let ok = !err && newErrs.length === 0;
    if (ok && accept) ok = accept(out);
    const recovers = err && err.startsWith('HANG') ? false : await healthy();
    rec('Fuzz: ' + name, ok && recovers, { out, err, pageErrors: newErrs.slice(0, 3), recoversAfter: recovers });
  };
  // 1. Hand-made broken files: each must either load as a real, finite mesh or be refused with ERR.
  const realOrRefused = r => r && (/ERR/.test(r.sts) || (/LOADED/.test(r.sts) && r.an && r.an.tris > 0 && r.an.size.every(Number.isFinite)));
  for (const f of fs.readdirSync(path.join(FIX, 'fuzz')).sort())
    await check('load ' + f, () => loadPath(path.join(FIX, 'fuzz', f), 900), realOrRefused);
  // 2. Repair: the result must be printable (watertight, manifold, positive volume),
  //    or the status must say plainly that it couldn't be fixed. "WATERTIGHT" must never be claimed for a broken result.
  const printable = a => a && a.tris > 0 && a.watertight && a.manifold?.ok && a.vol > 0 && a.size.every(Number.isFinite);
  const honest = r => r.an && (printable(r.an) ? !/NOT MANIFOLD|ERR/.test(r.sts) : !/WATERTIGHT/.test(r.sts) || /NOT|ERR/.test(r.sts));
  const repaired = (min) => r => honest(r) && (!min || (printable(r.an) && r.an.vol > min));
  const heal = f => async () => { await loadPath(f, 700); await ev(() => window.healMesh && window.healMesh()); await page.waitForTimeout(500); return ev(() => ({ an: window.msh ? window.__an() : null, sts: window.__sts() })); };
  const F = f => path.join(FIX, 'fuzz', f);
  await check('repair flipped.stl (half the triangles face inward) gives a 20 mm cube', heal(F('flipped.stl')), repaired(7900));
  await check('repair inside_out.stl (all triangles face inward) gives positive volume', heal(F('inside_out.stl')), repaired(7900));
  await check('repair degenerate.stl removes zero-area triangles', heal(F('degenerate.stl')), repaired(7900));
  await check('repair duplicate.stl removes the doubled triangles', heal(F('duplicate.stl')), repaired(7900));
  await check('repair holes.stl fills 12 missing triangles', heal(F('holes.stl')), repaired(4000));
  await check('repair gaps.stl (0.0001 mm cracks) closes the cracks', heal(F('gaps.stl')), repaired(4000));
  await check('repair soup.stl (loose triangles) is honest about the result', heal(F('soup.stl')), repaired(0));
  await check('repair nan.stl is honest about the result', heal(F('nan.stl')), repaired(0));
  // 3. Random meshes (seeded so failures can be replayed). Kind 0: missing triangles. Kind 1: flipped triangles.
  //    Kind 2: every corner moved up to 0.15 mm, so no triangle shares corners (closer to a scan than a CAD file).
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const base = fs.readFileSync(path.join(FIX, 'sphere.stl')); const n = base.readUInt32LE(80);
  const rdir = path.join(OUT, 'fuzz-random'); fs.mkdirSync(rdir, { recursive: true });
  const kinds = ['missing triangles', 'flipped triangles', 'unwelded corners'];
  for (let k = 0; k < 15; k++) {
    const kind = k % 3; const keep = []; for (let i = 0; i < n; i++) if (kind !== 0 || rnd() > 0.03 + 0.02 * (k % 5)) keep.push(i);
    const b = Buffer.alloc(84 + 50 * keep.length); b.writeUInt32LE(keep.length, 80);
    keep.forEach((t, j) => { base.copy(b, 84 + 50 * j, 84 + 50 * t, 84 + 50 * t + 50);
      if (kind === 1 && rnd() < 0.2) { const o = 84 + 50 * j + 24; const tmp = Buffer.from(b.subarray(o, o + 12)); b.copy(b, o, o + 12, o + 24); tmp.copy(b, o + 12); }
      if (kind === 2) for (let c = 0; c < 9; c++) { const o = 84 + 50 * j + 12 + 4 * c; b.writeFloatLE(b.readFloatLE(o) + (rnd() - 0.5) * 0.3, o); } });
    const f = path.join(rdir, 'random-' + k + '.stl'); fs.writeFileSync(f, b);
    await check('random sphere #' + k + ' (' + kinds[kind] + ') repairs to a printable part, or says it can\'t', heal(f), kind === 2 ? repaired(0) : repaired(3500));
  }
  // 4. Extreme settings on every tool: the result must be a sensible part, or the status must say ERR.
  const setRun = (sets, fn) => async () => { await load('sphere.stl'); await ev(([s, f]) => { for (const [id, v] of Object.entries(s)) { const el = document.getElementById(id); if (el) el.value = v; } return window[f](); }, [sets, fn]); await page.waitForTimeout(800); return ev(() => ({ an: window.__an(), sts: window.__sts() })); };
  const sane = (more = () => true) => r => r.an && r.an.tris > 0 && r.an.size.every(Number.isFinite) && (/ERR/.test(r.sts) || (printable(r.an) && more(r.an)));
  for (const v of [0, -90, 720, 100000, 'abc']) await check('twist ' + v, setRun({ TWT: v }, 'applyTwist'), sane());
  await check('smooth 3 passes keeps the size within 5%', setRun({ RND: 3 }, 'applyRounding'), sane(a => a.size.every(x => x > 19)));
  for (const v of [0, 25, -3]) await check('smooth ' + v + ' passes', setRun({ RND: v }, 'applyRounding'), sane());
  for (const v of [0, 0.01, -2]) await check('hollow wall ' + v + ' mm', setRun({ HLW: v }, 'hollowMesh'), sane(a => a.vol < 4047));
  for (const v of [15, 500]) await check('hollow wall ' + v + ' mm on a 20 mm ball (thicker than the ball) is refused', setRun({ HLW: v }, 'hollowMesh'), sane(a => a.vol < 4000));
  const el = (mode, v) => async () => { await load('sphere.stl'); await ev(([m, x]) => { window.elongateAxis = 'y'; window.elongateMode = m; for (const id of ['elOMM', 'EL_O']) document.getElementById(id).value = x; document.getElementById('EL_N').value = 1; return window.elongateDo(); }, [mode, v]); await page.waitForTimeout(800); return ev(() => ({ an: window.__an(), sts: window.__sts() })); };
  await check('elongate stretch 0 mm leaves the part as it is', el('stretch', 0), sane(a => Math.abs(a.size[1] - 20) < 0.01));
  await check('elongate stretch 5000 mm', el('stretch', 5000), sane(a => Math.abs(a.size[1] - 5020) < 1));
  await check('compress 25 mm on a 20 mm ball is refused or makes it shorter', el('compress', 25), sane(a => a.size[1] < 20));
  await check('compress -5 mm', el('compress', -5), sane(a => a.size[1] <= 20));
  const cut = v => async () => { await load('sphere.stl'); await ev(x => { document.getElementById('SLY').value = x; window.prvSlice(); return window.applySlice(true); }, v); await page.waitForTimeout(800); return ev(() => ({ an: window.msh ? window.__an() : null, sts: window.__sts() })); };
  for (const v of [-50, 0]) await check('cleaver at ' + v + '% is refused (nothing below the cut)', cut(v), r => /ERR|LOADED/.test(r.sts));
  for (const v of [100, 150]) await check('cleaver at ' + v + '% is refused or keeps the whole ball', cut(v), r => /ERR|LOADED/.test(r.sts) || (r.an && r.an.vol > 4000));
  for (const v of ['0', '-100', '']) await check('resize to ' + (v || 'blank') + '% is refused or kept above zero', async () => { await load('cube.stl'); await ev(x => { const e = document.getElementById('X'); e.value = x; e.dispatchEvent(new Event('input')); }, v); await page.waitForTimeout(500); return ev(() => ({ scale: window.msh.scale.toArray(), sts: window.__sts() })); }, r => r.scale.every(x => Number.isFinite(x) && x > 0));
  await check('resize to 1e9%', async () => { await load('cube.stl'); await ev(() => { const e = document.getElementById('X'); e.value = '1e9'; e.dispatchEvent(new Event('input')); }); await page.waitForTimeout(500); return ev(() => ({ scale: window.msh.scale.toArray() })); }, r => r.scale.every(Number.isFinite));
  // 5. Rapid repeated clicks: the same tool fired 10 times without waiting.
  await check('twist fired 10 times in a row', async () => { await load('sphere.stl'); await ev(() => { document.getElementById('TWT').value = 30; for (let i = 0; i < 10; i++) window.applyTwist(); }); await page.waitForTimeout(1500); return ev(() => ({ an: window.__an(), sts: window.__sts() })); }, sane());
  await check('load 5 files back to back', async () => { for (const f of ['cube.stl', 'sphere.stl', 'cube.3mf', 'cube.glb', 'tshape.stl']) await page.setInputFiles('#F', path.join(FIX, f)); await page.waitForTimeout(1500); return ev(() => ({ an: window.__an(), sts: window.__sts() })); }, r => r.an && r.an.tris === 28);
};
