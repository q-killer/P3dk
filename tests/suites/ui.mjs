// Controls that had no test before Dec 15, 2026: keyboard shortcuts, every slash command,
// the size lock, part rotation, the right-click menu, camera feed, about box, material sliders,
// theme, CFD controls, closing a splat, the gear page, site files, and the saved session.
import fs from 'fs'; import path from 'path';
export default async ({ rec, load, ev, near, page, downloads, logs, FIX, TESTS }) => {
  const REPO = path.resolve(TESTS, '..');
  const w = ms => page.waitForTimeout(ms);
  const sts = async () => { await w(200); return ev(() => window.__sts()); }; // the status line updates on the next frame
  const safe = async (name, fn) => { try { await fn(); } catch (e) { rec(name, false, { threw: e.message }); } };
  const blur = () => ev(() => { document.activeElement?.blur?.(); document.body.focus(); });
  const vol = async () => Math.abs((await ev(() => window.__an())).vol);

  // ── Keyboard shortcuts ──────────────────────────────────────────────────────────────────
  await safe('Keyboard: Ctrl+Z / Ctrl+Y', async () => {
    await load('cube40.stl'); await ev(() => { document.getElementById('HLW').value = 2; return window.hollowMesh(); }); await w(600);
    const h = await vol(); await blur(); await page.keyboard.press('Control+z'); await w(300); const u = await vol();
    await page.keyboard.press('Control+y'); await w(300); const r = await vol();
    rec('Keyboard: Ctrl+Z undoes and Ctrl+Y redoes', near(u, 64000) && near(r, h) && h < 40000, { hollow: h, undo: u, redo: r });
  });
  await safe('Keyboard: Ctrl+F', async () => {
    await blur(); await page.keyboard.press('Control+f'); await w(100);
    rec('Keyboard: Ctrl+F jumps to the search box', await ev(() => document.activeElement?.id === 'srch'));
    await page.keyboard.press('Escape'); await w(100);
    rec('Keyboard: Escape in the search box clears it and leaves it', await ev(() => document.activeElement?.id !== 'srch' && document.getElementById('srch').value === ''));
  });
  await safe('Keyboard: Space cuts', async () => {
    await load('cube40.stl'); await ev(() => window.snapCam('front')); await w(1200); await ev(() => window.__openLoom()); await page.mouse.click(840, 450); await w(400);
    await ev(() => { const s = document.getElementById('PT'); s.value = 'hex'; s.dispatchEvent(new Event('change')); document.getElementById('XV').value = 2; document.getElementById('C').value = 10; document.getElementById('W').value = 2; });
    await blur(); await page.keyboard.press(' '); await w(1200); const s = await sts(); const v = await vol();
    rec('Keyboard: Space runs the pattern cut on the selected face', v < 64000 - 50 && /COMPLETE|SAVED/.test(s), { vol: v, sts: s });
  });
  await safe('Keyboard: Escape', async () => {
    await load('cube40.stl'); await ev(() => window.startDrag({}, 'hole')); await blur(); await page.keyboard.press('Escape'); await w(100);
    rec('Keyboard: Escape cancels a hole or boss in progress', /CANCELLED/.test(await sts()), { sts: await sts() });
  });
  await safe('Mouse back/forward', async () => {
    await load('cube40.stl'); await ev(() => { document.getElementById('HLW').value = 2; return window.hollowMesh(); }); await w(600); const h = await vol();
    await ev(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 3 }))); await w(300); const u = await vol();
    await ev(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 4 }))); await w(300); const r = await vol();
    rec('Mouse back and forward buttons undo and redo', near(u, 64000) && near(r, h), { hollow: h, back: u, forward: r });
  });

  // ── Slash commands ──────────────────────────────────────────────────────────────────────
  const cmd = async c => { await page.fill('#srch', c); await page.press('#srch', 'Enter'); await w(700); };
  const dlAfter = async (c, ext) => { const n = downloads.length; await cmd(c); for (let i = 0; i < 40 && downloads.length === n; i++) await w(200); return downloads.length > n && downloads[downloads.length - 1].endsWith(ext); };
  await safe('Commands: hint', async () => {
    await page.fill('#srch', '/s'); await ev(() => window.srh('/s')); const hint = await ev(() => document.getElementById('srch').placeholder);
    rec('Commands: typing "/s" lists the matching commands', ['/slice', '/stars', '/stl', '/step'].every(k => hint.includes(k)), { hint });
    await page.fill('#srch', ''); await ev(() => window.srh(''));
  });
  await safe('Commands: export', async () => {
    await load('cube.stl'); const got = {};
    for (const [c, ext] of [['/stl', '.stl'], ['/glb', '.glb'], ['/obj', '.obj'], ['/3mf', '.3mf'], ['/step', '.step']]) got[c] = await dlAfter(c, ext);
    rec('Commands: /stl /glb /obj /3mf /step each download that format', Object.values(got).every(Boolean), got);
  });
  await safe('Commands: view toggles', async () => {
    await load('cube.stl'); const st = () => ev(() => ({ wire: window.msh.material.wireframe, ghost: window.msh.material.transparent, grid: document.getElementById('bGr').classList.contains('on'), stars: document.getElementById('bSt').classList.contains('on'), light: document.getElementById('R')?.classList.contains('lm') }));
    const a = await st(); for (const c of ['/wire', '/ghost', '/grid', '/stars', '/theme']) await cmd(c); const b = await st();
    for (const c of ['/wire', '/ghost', '/grid', '/stars', '/theme']) await cmd(c); const c2 = await st();
    rec('Commands: /wire /ghost /grid /stars /theme each flip their setting, and again flips it back', Object.keys(a).every(k => a[k] !== b[k] && a[k] === c2[k]), { before: a, after: b, again: c2 });
  });
  await safe('Commands: edits', async () => {
    await load('cube40.stl'); await ev(() => { document.getElementById('HLW').value = 2; }); await cmd('/hollow'); await w(500); const h = await vol();
    await cmd('/undo'); const u = await vol(); await cmd('/redo'); const r = await vol(); await cmd('/restore'); const o = await vol();
    rec('Commands: /hollow, /undo, /redo and /restore', h < 40000 && near(u, 64000) && near(r, h) && near(o, 64000), { hollow: h, undo: u, redo: r, restore: o });
    await load('cube40.stl'); await ev(() => { document.getElementById('MK_R').value = 1; }); await cmd('/round'); await w(500); const rd = await vol();
    rec('Commands: /round rounds the edges', rd < 63995 && rd > 63800, { vol: rd, sts: await sts() });
    await load('cube40.stl'); await cmd('/lattice'); await w(500); const lt = await vol();
    rec('Commands: /lattice fills the part with lattice', lt < 64000 * 0.9 && lt > 0, { vol: lt, sts: await sts() });
    await load('fuzz/flipped.stl'); await cmd('/heal'); await w(500); const a = await ev(() => window.__an());
    rec('Commands: /heal repairs a part', a.watertight && a.vol > 7900, { vol: a.vol, watertight: a.watertight, sts: await sts() });
    await load('cube.stl'); await cmd('/fit'); for (let i = 0; i < 30 && !/FITS|PIECE|SPLIT/i.test(await sts()); i++) await w(100);
    rec('Commands: /fit checks the part against the bed', /FITS|PIECE|SPLIT/i.test(await sts()), { sts: await sts() });
  });
  await safe('Commands: panels', async () => {
    await ev(() => document.querySelectorAll('#pSlice .pb,#pWave .pb').forEach(b => b.classList.add('hi')));
    await cmd('/slice'); const s = await ev(() => !document.querySelector('#pSlice .pb').classList.contains('hi'));
    await cmd('/wave'); const v = await ev(() => !document.querySelector('#pWave .pb').classList.contains('hi'));
    rec('Commands: /slice and /wave open their panels', s && v, { slice: s, wave: v });
  });
  await safe('Commands: CFD', async () => {
    await load('sphere.stl'); const e0 = logs.length; await cmd('/cfd'); await w(1000); const run = await ev(() => document.getElementById('bCfdStop').disabled === false);
    await cmd('/stop'); const stop = await ev(() => document.getElementById('bCfdStart').disabled === false); await cmd('/reset');
    const errs = logs.slice(e0).filter(l => l.startsWith('[pageerror]'));
    rec('Commands: /cfd starts the wind tunnel, /stop pauses it, /reset clears it', run && stop && !errs.length, { run, stop, errs });
  });
  await safe('Commands: hidden tools', async () => {
    const e0 = logs.length; await load('tshape.stl'); for (const c of ['/scan', '/xr', '/bake']) await cmd(c);
    const errs = logs.slice(e0).filter(l => l.startsWith('[pageerror]')); const hidden = await ev(() => ['pSup', 'pIndra'].every(id => getComputedStyle(document.getElementById(id)).display === 'none'));
    rec('Commands: /scan /xr /bake (hidden tools) do nothing harmful and keep their panels hidden', !errs.length && hidden, { errs, hidden, sts: await sts() });
  });
  await safe('Search by option text', async () => {
    await page.fill('#srch', 'gyroid'); await ev(() => window.srh('gyroid')); const vis = await ev(() => [...document.querySelectorAll('.pnl')].filter(p => p.style.display !== 'none').map(p => p.id));
    rec('Search finds a word inside a drop-down ("gyroid" shows the lattice and slicer panels)', vis.includes('pShape') && vis.includes('pSlice'), { visiblePanels: vis });
    const box = await ev(() => { const s = document.getElementById('srch'), p = s.closest('.pnl'); return { panelHidden: !!p && getComputedStyle(p).display === 'none', width: s.getBoundingClientRect().width }; });
    rec('Search: the search box stays on screen while you type a word', !box.panelHidden && box.width > 0, box);
    await ev(() => { const s = document.getElementById('srch'); s.value = ''; window.srh(''); });
  });

  // ── Size lock ───────────────────────────────────────────────────────────────────────────
  await safe('Size lock', async () => {
    await load('cube.stl'); const set = (id, v) => ev(([i, x]) => { const e = document.getElementById(i); e.value = x; e.dispatchEvent(new Event('input')); }, [id, v]);
    const locked = await ev(() => document.getElementById('bLk').textContent === '🔒');
    await set('X', 150); const a = await ev(() => ({ s: window.msh.scale.toArray(), y: document.getElementById('Y').value, z: document.getElementById('Z').value }));
    rec('Size: locked (default) resizes all three sides together', locked && a.s.every(v => near(v, 1.5)) && a.y === '150' && a.z === '150', { locked, ...a });
    await ev(() => window.togLock()); await set('X', 200); const b = await ev(() => ({ s: window.msh.scale.toArray(), icon: document.getElementById('bLk').textContent }));
    rec('Size: unlocked resizes one side only', b.icon === '🔓' && near(b.s[0], 2) && near(b.s[1], 1.5) && near(b.s[2], 1.5), b);
    const an = await ev(() => window.__an()); await ev(() => window.togLock());
    rec('Size: the new size is what the part measures', !!an.scale && near(an.scale[0], 2), { scale: an.scale });
  });

  // ── Part rotation ───────────────────────────────────────────────────────────────────────
  await safe('Part rotation', async () => {
    await load('tshape.stl'); await ev(() => window.togPR()); const on = await ev(() => document.getElementById('vca').classList.contains('on'));
    await page.mouse.move(760, 450); await page.mouse.down(); await page.mouse.move(800, 470, { steps: 5 }); await page.mouse.move(860, 470, { steps: 5 }); await page.mouse.up(); await w(200);
    const q = await ev(() => window.msh.quaternion.toArray()); const turned = Math.abs(q[3]) < 0.9999;
    await ev(() => window.togPR()); await w(100);
    const r = await ev(() => { const e = window.msh.rotation; return [e.x, e.y, e.z].map(a => +(a / (Math.PI / 2)).toFixed(4)); });
    rec('Part rotation: the anchor button lets you drag the part round', on && turned, { on, q });
    rec('Part rotation: turning it off snaps the part to the nearest quarter turn', r.every(v => Math.abs(v - Math.round(v)) < 1e-3), { quarterTurns: r });
  });

  // ── Right-click menu ────────────────────────────────────────────────────────────────────
  await safe('Right-click menu', async () => {
    await load('cube40.stl'); await page.mouse.click(840, 450, { button: 'right' }); await w(200);
    const shown = await ev(() => getComputedStyle(document.getElementById('ctx')).display !== 'none');
    rec('Right-click menu opens over the part', shown);
    const wired = await ev(() => typeof window.ctxAct === 'function');
    rec('Right-click menu: ALIGN VIEW and HEAL FLUSH are connected to code', wired, { ctxAct: wired ? 'function' : 'missing, so both buttons do nothing' });
    await page.mouse.click(300, 880); await w(100);
  });

  // ── Camera feed, about box, material, theme ─────────────────────────────────────────────
  await safe('Camera feed', async () => {
    const e0 = logs.length; await ev(() => window.togCam('environment')); await w(1500);
    const r = await ev(() => ({ note: document.getElementById('camPermNote').textContent, noteShown: getComputedStyle(document.getElementById('camPermNote')).display !== 'none', sts: window.__sts() }));
    const errs = logs.slice(e0).filter(l => l.startsWith('[pageerror]')); await ev(() => window.togCam('environment')); await w(300);
    rec('Camera feed: with no camera the panel explains why, without a crash', !errs.length && (/CAM/i.test(r.sts) || r.noteShown), { ...r, errs });
  });
  await safe('About box', async () => {
    const a = await ev(() => { window.togA(); const o = !document.getElementById('ab').classList.contains('hi'); window.togA(); return { opened: o, closed: document.getElementById('ab').classList.contains('hi') }; });
    rec('About box opens from the title and closes again', a.opened && a.closed, a);
  });
  await safe('Material sliders', async () => {
    await load('cube.stl'); await ev(() => { document.getElementById('MN').value = 0.1; document.getElementById('RG').value = 0.9; document.getElementById('MC').value = '#336699'; window.syM(); });
    const m = await ev(() => ({ metal: window.msh.material.metalness, rough: window.msh.material.roughness, color: window.msh.material.color.getHexString() }));
    rec('Visuals: color, metalness and roughness change the part', near(m.metal, 0.1) && near(m.rough, 0.9) && m.color === '336699', m);
    await ev(() => { document.getElementById('MN').value = 0.6; document.getElementById('RG').value = 0.4; document.getElementById('MC').value = '#00e5ff'; window.syM(); });
  });
  await safe('Theme', async () => {
    const t = await ev(() => { const r = document.getElementById('R'), a = r.classList.contains('lm'); window.togT(); const b = r.classList.contains('lm'); window.togT(); return { a, b, c: r.classList.contains('lm'), icon: document.getElementById('thT').textContent }; });
    rec('Theme button switches day and night and back', t.a !== t.b && t.a === t.c, t);
  });

  // ── CFD controls ────────────────────────────────────────────────────────────────────────
  await safe('CFD controls', async () => {
    await load('sphere.stl'); const e0 = logs.length; await ev(() => window.cfdStart()); await w(800);
    const d = await ev(() => { window.cfdSetDir(0, 1, 0); const y = document.getElementById('cfdDY').classList.contains('on'); window.cfdSetDir(0, 0, 1); const z = document.getElementById('cfdDZ').classList.contains('on') && !document.getElementById('cfdDY').classList.contains('on'); window.cfdSetSpeed(3); window.cfdSetOpacity(0.3); return { y, z }; });
    await w(600); await ev(() => { window.cfdStop(); window.cfdReset(); window.cfdSetDir(1, 0, 0); }); const errs = logs.slice(e0).filter(l => l.startsWith('[pageerror]') || /Shader Error/.test(l));
    rec('CFD Tunnel: wind direction buttons, speed, opacity, pause and reset', d.y && d.z && !errs.length, { ...d, errs: errs.slice(0, 3) });
  });

  // ── Splat close ─────────────────────────────────────────────────────────────────────────
  await safe('Splat close', async () => {
    await page.setInputFiles('#F', path.join(FIX, 'blob.splat')); await w(3000);
    const open = await ev(() => !document.getElementById('bSplatClose').disabled);
    await ev(() => window.closeSplatViewer()); await w(500);
    const c = await ev(() => ({ closeOff: document.getElementById('bSplatClose').disabled, meshOff: document.getElementById('bSplatMesh').disabled }));
    rec('Splat Forge: CLOSE removes the splat and turns its buttons off', open && c.closeOff && c.meshOff, { open, ...c });
    const r = await load('cube.stl'); rec('Splat Forge: a mesh loads normally after a splat is closed', !!r.an && r.an.tris === 12, { sts: r.sts });
  });

  // ── Gear page and site files ────────────────────────────────────────────────────────────
  await safe('Gear page', async () => {
    const p = await page.context().newPage(); await p.goto('http://app.local/gear.html', { waitUntil: 'load' });
    const g = await p.evaluate(() => { const a = [...document.querySelectorAll('a[href]')]; return { title: document.title, links: a.map(x => ({ href: x.getAttribute('href'), rel: x.rel, target: x.target })) }; }); await p.close();
    const shop = g.links.filter(l => /amazon\./.test(l.href)); const placeholders = g.links.filter(l => /^AFF_/.test(l.href)); const back = g.links.some(l => l.href === '/' || /p3dk\.com\/?$/.test(l.href));
    rec('Gear page: every shop link carries the p3dk-20 tag, opens in a new tab and is marked sponsored', shop.length > 0 && shop.every(l => /tag=p3dk-20/.test(l.href) && l.target === '_blank' && /sponsored/.test(l.rel)), { shopLinks: shop.length, bad: shop.filter(l => !/tag=p3dk-20/.test(l.href) || l.target !== '_blank' || !/sponsored/.test(l.rel)) });
    const impact = g.links.filter(l => /\.sjv\.io\//.test(l.href)); const brands = ['elegoo.sjv.io', 'crealityofficialstore.sjv.io'];
    rec('Gear page: ELEGOO and Creality Impact links are live, open in a new tab and are marked sponsored noopener', brands.every(b => impact.some(l => l.href.includes(b))) && impact.every(l => /^https:\/\//.test(l.href) && l.target === '_blank' && /sponsored/.test(l.rel) && /noopener/.test(l.rel)), { impact });
    const deep = g.links.filter(l => /^https:\/\/elegoo\.sjv\.io\/DW2nG5\?u=/.test(l.href)).map(l => decodeURIComponent(l.href.split('?u=')[1]));
    rec('Gear page: the Giga, H1 dryer and vacuum kit cards go through the ELEGOO Impact link to their own product pages', ['orangestorm-giga', 'h1ht-filament-dryer-box', 'filament-vacuum-storage-bags-kit'].every(s => deep.includes('https://www.elegoo.com/products/' + s)), { deep });
    const cdeep = g.links.filter(l => /^https:\/\/crealityofficialstore\.sjv\.io\/rE7Orj\?u=/.test(l.href)).map(l => decodeURIComponent(l.href.split('?u=')[1]));
    rec('Gear page: the K2 Plus, Ferret Pro and Pika cards go through the Creality Impact link to their own product pages', ['creality-k2-plus-combo-3d-printer', 'cr-scan-ferret-pro-3d-scanner', 'creality-pika-3d-scanner'].every(s => cdeep.includes('https://store.creality.com/products/' + s)), { cdeep });
    const stores = g.links.filter(l => /^\/go\/polymaker$|tidd\.ly\//.test(l.href));
    rec('Gear page: Polymaker and Anycubic store links are live, open in a new tab and are marked sponsored noopener', stores.length >= 2 && ['/go/polymaker', 'tidd.ly'].every(b => stores.some(l => l.href.includes(b))) && stores.every(l => /^(https:\/\/|\/go\/)/.test(l.href) && l.target === '_blank' && /sponsored/.test(l.rel) && /noopener/.test(l.rel)), { stores });
    const cards = await (async () => { const q = await page.context().newPage(); await q.goto('http://app.local/gear.html', { waitUntil: 'load' }); const c = await q.evaluate(() => [...document.querySelectorAll('.card')].map(x => ({ name: x.querySelector('h3')?.textContent, thumb: !!x.querySelector('.th svg[aria-label]'), drawn: (() => { const v = x.querySelector('.th svg'); const els = v ? [...v.querySelectorAll('*')] : []; return els.length > 0 && els.every(e => e.parentNode === v && ![...e.attributes].some(a => /\/$/.test(a.value))); })(), cta: x.querySelectorAll('a.cta[rel~=sponsored]').length }))); await q.close(); return c; })();
    rec('Gear page: every product card has a thumbnail and one sponsored buy button', cards.length >= 20 && cards.every(c => c.thumb && c.cta === 1), { cards });
    rec('Gear page: every thumbnail parses whole, so no shape is swallowed by a broken self-closing tag', cards.length >= 20 && cards.every(c => c.drawn), { broken: cards.filter(c => !c.drawn).map(c => c.name) });
    rec('Gear page: no unfinished AFF_ placeholder links are live, and there is a link back to the workbench', placeholders.length === 0 && back, { placeholders, back, title: g.title });
  });
  await safe('Site files', async () => {
    const read = f => { try { return fs.readFileSync(path.join(REPO, f), 'utf8'); } catch { return ''; } };
    const red = read('_redirects'), robots = read('robots.txt'), map = read('sitemap.xml'), hdr = read('_headers'), ign = read('.assetsignore');
    rec('Site: old /p3dk7.html links send people to the workbench', /^\/p3dk7\.html\s+\/\s+301/m.test(red), { _redirects: red });
    rec('Site: /go/polymaker forwards to the Polymaker ambassador link', /^\/go\/polymaker\s+https:\/\/shop\.polymaker\.com\/JONHINMAN\s+302/m.test(red), { _redirects: red });
    rec('Site: robots.txt and sitemap.xml point at p3dk.com', /sitemap/i.test(robots) && /https:\/\/p3dk\.com\//.test(map) && /p3dk\.com\/gear/.test(map), { robots, sitemap: map.slice(0, 300) });
    rec('Site: camera allowed for the page itself only, microphone and location blocked', /camera=\(self\)/.test(hdr) && /microphone=\(\)/.test(hdr) && /geolocation=\(\)/.test(hdr), { _headers: hdr });
    rec('Site: tests and CI files are kept off p3dk.com', /^tests$/m.test(ign) && /^\.github$/m.test(ign), {});
  });

  // ── Saved session (run last: it reloads the page) ───────────────────────────────────────
  await safe('Session', async () => {
    await load('cube40.stl'); await ev(() => { document.getElementById('HLW').value = 2; return window.hollowMesh(); }); await w(500);
    const before = await ev(() => window.__an()); await w(11500); // autosave runs every 10 s
    const saved = await sts();
    await page.reload(); await page.waitForFunction(() => document.getElementById('sts').textContent.includes('ENGINE READY'), null, { timeout: 60000 });
    await page.addScriptTag({ content: fs.readFileSync(path.join(TESTS, 'helpers.js'), 'utf8') }); await w(2500);
    const after = await ev(() => window.msh ? window.__an() : null);
    rec('Saved session: after a reload the last part comes back', !!after && after.tris === before.tris && near(Math.abs(after.vol), Math.abs(before.vol), 0.001), { before: { tris: before.tris, vol: before.vol }, after: after && { tris: after.tris, vol: after.vol }, statusBeforeReload: saved, statusAfterReload: await sts() });
  });
};
