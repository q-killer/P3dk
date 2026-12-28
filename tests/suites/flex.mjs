// Flex Foundry: every mechanism is built in the page and measured. Rigid checks only: what a real print does is Jon's to test.
export default async ({ rec, load, ev, page, exp }) => {
  const w = ms => page.waitForTimeout(ms);
  // Builds one mechanism and measures it: separate pieces, smallest gap, overhangs, and how far its parts run into each other while moving
  const probe = o => ev(o => {
    const K = window.FX_KINDS[o.id], m = window.FX.mats[o.mat], use = o.use || 'rep', at = q => K[q] ? (o.size === 'min' ? K[q][1] : o.size === 'max' ? K[q][2] : K[q][4]) : null;
    const p = { id: o.id, K, mat: o.mat, m, use, a: at('a'), b: at('b'), c: at('c'), g: o.g || m.fit, eps: window.fxStrain(m, use), pat: K.pat && o.pat ? o.pat : '', bare: o.bare, fold: o.fold || 'pin' };
    return window.withManifold(t => {
      const W = t.wasm.Manifold, k = window.fxKit(t), r = K.build(p, k), q = r.parts.map(x => x.q), out = { id: o.id, mat: o.mat, size: o.size || 'default', want: r.n };
      out.status = q.map(x => x.status()).filter(x => x !== 'NoError'); out.split = q.filter(x => { const d = x.decompose(); d.forEach(z => t.track(z)); return d.length !== 1; }).length;
      let gap = 9; q.forEach((x, i) => q.forEach((y, j) => { if (j < i) gap = Math.min(gap, x.minGap(y, 9)); })); out.gap = +gap.toFixed(3); out.set = o.id === 'gauge' ? .15 : p.g;
      const U = t.track(W.union(q)), dc = U.decompose(); dc.forEach(z => t.track(z)); out.pieces = dc.length; out.low = +U.boundingBox().min[2].toFixed(4); out.vol = +U.volume().toFixed(1);
      // Faces that lean out more than 48 degrees, off the bed: these would need supports
      const M = U.getMesh(), v = M.vertProperties, n = M.numProp, tr = M.triVerts; let over = 0;
      for (let i = 0; i < tr.length; i += 3) { const a = tr[i] * n, b = tr[i + 1] * n, c = tr[i + 2] * n, u = [0, 1, 2].map(j => v[b + j] - v[a + j]), e = [0, 1, 2].map(j => v[c + j] - v[a + j]);
        const x = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]], L = Math.hypot(...x); if (L > 1e-9 && x[2] / L < -.744 && Math.min(v[a + 2], v[b + 2], v[c + 2]) > .01) over += L / 2; }
      out.over = +over.toFixed(2);
      let hit = 0, hitAt = 0; const from = o.from || 0, to = o.to ?? 1, N = o.steps || 10;
      for (let i = 0; i <= N; i++) { const s = from + (to - from) * i / N, mv = r.parts.map(x => t.track(x.mv ? x.q.warp(z => x.mv(z, s)) : x.q.translate([0, 0, 0])));
        for (let a = 0; a < mv.length; a++) for (let b = 0; b < a; b++) { const c = t.track(mv[a].intersect(mv[b])).volume(); if (c > hit) { hit = c; hitAt = s; } } }
      out.hit = +hit.toFixed(2); out.hitAt = +hitAt.toFixed(3); out.eps = r.eps ? +(100 * r.eps).toFixed(2) : null; out.max = +(100 * p.eps).toFixed(2); out.warn = r.warn || ''; out.force = r.force ? +r.force.toFixed(2) : null;
      return out;
    });
  }, o);
  const kinds = await ev(() => Object.keys(window.FX_KINDS));
  rec('Flex: eight mechanisms on the list', kinds.length === 8 && await ev(() => document.getElementById('FX_K').options.length) === 8, { kinds });
  for (const [id, fold] of [...kinds.map(k => [k]), ['foldbox', 'thin']]) for (const [mat, size, pat] of [['petg', 'default', 'voronoi'], ['pla', 'min', ''], ['pla', 'max', ''], ['petg', 'min', 'hex'], ['tpu', 'default', '']]) {
    if (id === 'gauge' && size !== 'default') continue; // one size
    const bare = id === 'foldbox'; // the clips' barbs are meant to rub as they snap in (checked below)
    try { const r = await probe({ id, mat, size, pat, bare, fold });
      rec(`Flex ${id}${fold ? ' with creases' : ''}, ${mat}, ${size}: right number of pieces, gap kept, no supports, moves freely, springs within limits`,
        !r.status.length && !r.split && r.pieces === r.want && (r.want === 1 || r.gap >= r.set * .97) && r.low >= -1e-3 && r.over < 1 && r.hit < .3 && (r.eps === null || r.eps <= r.max * 1.02) && !r.warn, r);
    } catch (e) { rec(`Flex ${id}${fold ? ' with creases' : ''}, ${mat}, ${size}`, false, { threw: e.message }); }
  }
  // Latches must also hold: open them a little and the catch has to be in the way
  const fold = await probe({ id: 'foldbox', mat: 'petg', from: .9, to: 1, steps: 12 }), foldShut = await probe({ id: 'foldbox', mat: 'petg', from: 1, to: 1, steps: 1 });
  rec('Flex fold-up box: the lid clip catches on the way in and rests free once shut', fold.hit > .5 && foldShut.hit < .05, { closing: fold.hit, at: fold.hitAt, shut: foldShut.hit });
  const cr = await probe({ id: 'foldbox', fold: 'thin', mat: 'petg', from: .9, to: 1, steps: 12 }), crShut = await probe({ id: 'foldbox', fold: 'thin', mat: 'petg', from: 1, to: 1, steps: 1 });
  rec('Flex fold-up box with creases: the lid clip catches on the way in and rests free once shut', cr.hit > .5 && crShut.hit < .25, { closing: cr.hit, at: cr.hitAt, shut: crShut.hit });
  const box = await probe({ id: 'clickbox', mat: 'petg', from: .95, to: 1, steps: 25 }), boxShut = await probe({ id: 'clickbox', mat: 'petg', from: 1, to: 1, steps: 1 });
  rec('Flex click box: the latch has to click past its ridge and rests free once shut', box.hit > 2 && boxShut.hit < .05, { closing: box.hit, at: box.hitAt, shut: boxShut.hit });
  const g2 = await probe({ id: 'hinge', mat: 'pla', g: .2, steps: 1 }), g5 = await probe({ id: 'hinge', mat: 'pla', g: .5, steps: 1 });
  rec('Flex: the fit gap sets the real gap (0.20 and 0.50 mm)', Math.abs(g2.gap - .2) < .01 && Math.abs(g5.gap - .5) < .02, { g2: g2.gap, g5: g5.gap });

  // The panel, the way a person uses it
  await load('cube40.stl');
  const open = () => page.click('#pFlex .ph'), set = (id, v, t = 'input') => ev(([id, v, t]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event(t, { bubbles: true })); }, [id, v, t]);
  const ready = k => page.waitForFunction(k => window.FX.info && (!k || window.FX.key === k), k, { timeout: 60000 });
  await open(); await ready();
  const s1 = await ev(() => ({ preview: !!window.FX.group?.parent, part: window.msh.visible, playing: window.FX.play, text: document.getElementById('fxSt').textContent }));
  rec('Flex panel: opening it shows a moving preview in place of the part', s1.preview && !s1.part && s1.playing && /One solid piece/.test(s1.text), s1);
  await ev(() => window.fxPlay(false));
  const at = async v => { await set('FX_S', v); await w(80); return ev(() => new window.T.Box3().setFromObject(window.FX.group).getSize(new window.T.Vector3()).toArray().map(x => +x.toFixed(1))); };
  const flat = await at(0), up = await at(100);
  rec('Flex panel: the motion slider folds the box up', up[1] > flat[1] * 3 && up[0] < flat[0] * .8, { flat, up });
  rec('Flex panel: a creased box prints flat, no taller than its panels', Math.abs(flat[1] - 2.4) < .05, { flat });
  await set('FX_F', 'pin', 'change'); await page.waitForFunction(() => window.FX.info?.n === 6, null, { timeout: 30000 }); const flat6 = await at(0);
  await ev(() => window.fxPlace()); await w(500);
  const pl = await ev(() => ({ an: window.__an(), preview: !!window.FX.group, vis: window.msh.visible, sts: window.__sts() }));
  rec('Flex panel: TO BED makes it the part, flat and watertight', pl.an.watertight && !pl.preview && pl.vis && Math.abs(pl.an.size[0] - flat6[0]) < .3 && /ON THE BED: 6 PIECES/.test(pl.sts), pl);
  const f = await exp('stl'); await load('cube40.stl'); if (f) { await page.setInputFiles('#F', f); await w(900); }
  const n = await ev(() => window.withManifold(t => { const d = t.track(window.geo2manifold(window.msh.geometry)).decompose(); d.forEach(x => t.track(x)); return d.length; }));
  rec('Flex panel: the exported STL still holds 6 separate pieces', !!f && n === 6, { pieces: n });
  await set('FX_K', 'hinge', 'change'); await ready('hinge'); await set('FX_G', .25); await w(300);
  const gp = await ev(() => ({ gap: window.FX.info?.gap, saved: localStorage.getItem('p3dk.fit') }));
  await ready('hinge'); const gp2 = await ev(() => window.FX.info.gap);
  rec('Flex panel: a new fit gap rebuilds the part and is remembered for that filament', Math.abs(gp2 - .25) < .02 && /petg":0.25/.test(gp.saved), { ...gp, gp2 });
  await open(); await w(200);
  const c = await ev(() => ({ preview: !!window.FX.group, part: window.msh.visible, parts: window.FX.parts.length, playing: window.FX.play }));
  rec('Flex panel: closing it frees the preview and brings the part back', !c.preview && c.part && !c.parts && !c.playing, c);
};
