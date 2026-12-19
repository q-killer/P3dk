// Readable text on both themes, Stars, the demo part framed in the free part of the window, Fibonacci Loom face picks,
// HOLLOW / VASE with an open face, and files exported on an iPhone opening again.
export default async ({ rec, load, ev, page, browser, near }) => {
  const w = ms => page.waitForTimeout(ms);

  // ── Text contrast and size, light and dark theme, every panel open ──
  const audit = async light => {
    await ev(l => { window.apT(l); document.querySelectorAll('#ui .pb.hi').forEach(b => b.classList.remove('hi')); document.querySelectorAll('*').forEach(e => { e.style.transition = 'none'; }); }, light);
    await w(400);
    return ev(light => {
      const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
      const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      const base = light ? [230, 233, 237] : [5, 5, 8];
      const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) st.push(c); } let col = base.slice(); for (let i = st.length - 1; i >= 0; i--) { const c = st[i]; col = col.map((v, k) => v * (1 - c[3]) + c[k] * c[3]); } return col; };
      const low = [], small = [];
      for (const el of document.querySelectorAll('#ui *, #hud *, #hnt, #sts')) {
        const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ').trim(); if (!txt) continue;
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el); if (!r.width || cs.visibility === 'hidden' || el.closest('.off,.hi')) continue;
        if (el.closest('button:disabled')) continue; // disabled controls are exempt from contrast rules
        let op = 1; for (let e = el; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
        const c = parse(cs.color); if (!c) continue; const bg = bgOf(el), a = c[3] * op, fg = c.slice(0, 3).map((v, k) => v * a + bg[k] * (1 - a));
        const L1 = lum(fg), L2 = lum(bg), cr = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
        if (cr < 4.5) low.push(txt.slice(0, 30) + ' ' + cs.color + ' ' + cr.toFixed(2));
        if (parseFloat(cs.fontSize) < 9) small.push(txt.slice(0, 30) + ' ' + cs.fontSize);
      }
      return { low, small };
    }, light);
  };
  await load('cube40.stl');
  for (const light of [true, false]) {
    const a = await audit(light);
    rec(`Text: every label, note and button is readable on the ${light ? 'light' : 'dark'} theme (contrast 4.5:1 or better)`, a.low.length === 0, a.low.slice(0, 12));
    rec(`Text: nothing is smaller than 9 px on the ${light ? 'light' : 'dark'} theme`, a.small.length === 0, a.small.slice(0, 12));
  }
  // Status messages set by code (Slice Forge, bed fit, notes) use theme colors, not fixed neon
  const dyn = await ev(() => { window.apT(true); const e = document.getElementById('bedSt'); return { css: getComputedStyle(document.documentElement.querySelector('#R') || document.documentElement).getPropertyValue('--warn').trim(), src: [...document.scripts].map(s => s.textContent).join('').match(/(slStatus|slMcStatus|bedSt)\([^;]*?,\s*'#(fc0|f55|0f9)'\)/g) || [] }; });
  rec('Text: code-set status colors follow the theme (none hard-coded to neon yellow, red or green)', dyn.src.length === 0 && dyn.css === '#7a5000', dyn);
  await ev(() => { document.querySelectorAll('#ui .pb').forEach(b => b.classList.add('hi')); document.querySelectorAll('#ui .ph').forEach(h => h.classList.add('cl')); });

  // ── Stars: visible dots on both themes ──
  const starPix = async () => { await w(300); const png = await page.screenshot({ clip: { x: 300, y: 10, width: 400, height: 140 } });
    return ev(async b64 => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
      const lum = i => (d[i] + d[i + 1] + d[i + 2]) / 3; const L = []; for (let i = 0; i < d.length; i += 4) L.push(lum(i)); const s = [...L].sort((a, b) => a - b), med = s[s.length >> 1]; return L.filter(v => Math.abs(v - med) > 60).length; }, png.toString('base64')); };
  await ev(() => { window.msh.visible = false; window.snapCam('front'); }); await w(600);
  for (const light of [false, true]) {
    await ev(l => window.apT(l), light);
    const off = await starPix(); await ev(() => window.tog('s')); const on = await starPix(); await ev(() => window.tog('s'));
    rec(`Stars: turning Stars on shows stars on the ${light ? 'light' : 'dark'} theme`, on > off + 15 && on > 15, { off, on });
  }
  await ev(() => { window.msh.visible = true; window.apT(true); });

  // ── Demo framing: the whole rose vase shows, centred in the part of the window the menu doesn't cover ──
  for (const [vw, vh] of [[1400, 900], [1366, 768], [768, 1024], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width: vw, height: vh });
    await page.goto('http://app.local/', { waitUntil: 'load' });
    for (let i = 0; i < 240; i++) { if (await ev(() => !!window.msh && /DEMO/.test(document.getElementById('sts').textContent))) break; await w(250); }
    await w(800);
    const f = await ev(() => { const T = window.T, cm = window.__cm, m = window.msh; m.updateMatrixWorld(true); const b = new T.Box3().setFromObject(m), ui = document.getElementById('ui').getBoundingClientRect();
      const W = innerWidth, H = innerHeight, mob = window._mob.matches; const free = mob ? { l: 0, r: W, t: 0, b: Math.max(ui.top, H * .45) } : { l: ui.right, r: W, t: 0, b: H };
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { const v = new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(cm); const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      return { free, box: [x0, y0, x1, y1].map(Math.round), cx: Math.round((x0 + x1) / 2 - (free.l + free.r) / 2), cy: Math.round((y0 + y1) / 2 - (free.t + free.b) / 2), fill: +((y1 - y0) / (free.b - free.t)).toFixed(2) }; });
    const inside = f.box[0] >= f.free.l - 2 && f.box[2] <= f.free.r + 2 && f.box[1] >= f.free.t - 2 && f.box[3] <= f.free.b + 2;
    const fw = f.free.r - f.free.l, fh = f.free.b - f.free.t;
    rec(`Demo framing ${vw}×${vh}: the whole vase shows, centred in the free area, not too small`, inside && Math.abs(f.cx) < fw * .08 && Math.abs(f.cy) < fh * .08 && f.fill > .35, f);
  }
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://app.local/?nodemo', { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('sts').textContent.includes('ENGINE READY'), null, { timeout: 60000 });
  await page.addScriptTag({ path: new URL('../helpers.js', import.meta.url).pathname });

  // ── Fibonacci Loom: picks only with its panel open, only on a click, clearly outlined ──
  await load('cube40.stl'); await ev(() => window.snapCam('front')); await w(1200);
  const sel = () => ev(() => ({ n: window.selFaces.length, xct: document.getElementById('XCT').disabled, ol: !!window.selFaces[0]?.ol, vis: window.selFaces[0]?.fM?.visible, st: document.getElementById('loomSt').textContent }));
  const centre = await ev(() => { const T = window.T, v = new T.Vector3(0, 20, 20).project(window.__cm); return { x: Math.round((v.x + 1) / 2 * innerWidth), y: Math.round((1 - v.y) / 2 * innerHeight) }; });
  const s0 = await sel();
  rec('Loom: EXECUTE CUT stays off after opening a part, until a face is picked', s0.xct === true && s0.n === 0, s0);
  await page.mouse.click(centre.x, centre.y); await w(300);
  const s1 = await sel();
  rec('Loom: a click on the part picks nothing while the Fibonacci Loom panel is closed', s1.n === 0, s1);
  await ev(() => window.__openLoom());
  await page.mouse.move(centre.x, centre.y); await page.mouse.down(); await page.mouse.move(centre.x + 60, centre.y + 20, { steps: 6 }); await page.mouse.up(); await w(300);
  const s2 = await sel();
  rec('Loom: dragging to turn the view picks nothing', s2.n === 0, s2);
  await ev(() => window.snapCam('front')); await w(1200);
  await page.mouse.click(centre.x, centre.y); await w(300);
  const s3 = await sel();
  rec('Loom: with the panel open, one click picks the face, outlines it and says so', s3.n === 1 && s3.ol && s3.xct === false && /1 face picked/.test(s3.st), s3);
  await page.mouse.move(centre.x, centre.y); await page.mouse.down(); await page.mouse.move(centre.x - 50, centre.y + 30, { steps: 6 }); await page.mouse.up(); await w(300);
  const s4 = await sel();
  rec('Loom: dragging from a picked face keeps the pick (no on/off flicker)', s4.n === 1, s4);
  await ev(() => window.snapCam('front')); await w(1200);
  await ev(() => window.tP(document.querySelector('#pMesh .ph'))); await w(100);
  const s5 = await sel();
  rec('Loom: closing the panel hides the picked face', s5.n === 1 && s5.vis === false, s5);
  await ev(() => window.__openLoom()); await w(100);
  const s6 = await sel();
  rec('Loom: opening it again shows the pick again', s6.vis === true, s6);
  await page.mouse.click(centre.x, centre.y); await w(300);
  const s7 = await sel();
  rec('Loom: clicking the picked face again drops it', s7.n === 0 && s7.xct === true, s7);
  await ev(() => window.tP(document.querySelector('#pMesh .ph')));

  // ── HOLLOW / VASE: pick the face to leave open ──
  const topPt = async () => ev(() => { const T = window.T, m = window.msh; m.updateMatrixWorld(true); const b = new T.Box3().setFromObject(m), c = b.getCenter(new T.Vector3()); const v = new T.Vector3(c.x, b.max.y, c.z).project(window.__cm); return { x: Math.round((v.x + 1) / 2 * innerWidth), y: Math.round((1 - v.y) / 2 * innerHeight) }; });
  await load('cube40.stl'); await ev(() => { window.snapCam('iso'); }); await w(1200);
  await ev(() => { document.getElementById('HLW').value = 2; return window.hollowMesh(); }); await w(500);
  const closed = await ev(() => window.__an());
  rec('Hollow: with no face picked it still makes a closed shell (40 mm cube, 2 mm walls)', closed.watertight && near(closed.vol, 40 ** 3 - 36 ** 3, .03), { vol: closed.vol, watertight: closed.watertight });
  await load('cube40.stl'); await ev(() => window.snapCam('iso')); await w(1200);
  await ev(() => window.pickOpen()); const tp = await topPt(); await page.mouse.click(tp.x, tp.y); await w(300);
  const pk = await ev(() => ({ face: !!window.openFace, area: window.openFace?.area, n: window.openFace?.n?.toArray().map(v => +v.toFixed(3)), st: document.getElementById('openSt').textContent }));
  rec('Hollow: PICK OPEN FACE then a click picks the whole flat top (1600 mm²) and says so', pk.face && near(pk.area, 1600, .01) && pk.n[1] > .99 && /Open face picked/.test(pk.st), pk);
  await ev(() => { document.getElementById('HLW').value = 2; return window.hollowMesh(); }); await w(600);
  const op = await ev(() => { const a = window.__an(), T = window.T, m = window.msh; m.updateMatrixWorld(true); const b = new T.Box3().setFromObject(m), r = new T.Raycaster(new T.Vector3(0, 100, 0), new T.Vector3(0, -1, 0)), h = r.intersectObject(m); return { ...a, firstHitY: h.length ? +h[0].point.y.toFixed(2) : null, height: +(b.max.y - b.min.y).toFixed(2), sts: window.__sts() }; });
  rec('Hollow: with the top picked, the result is an open box (cup): watertight, full 40 mm height, the top is gone', op.watertight && near(op.vol, 40 ** 3 - 36 ** 3 - 36 * 36 * 2, .03) && near(op.height, 40, .01) && op.firstHitY !== null && op.firstHitY < 3, { vol: op.vol, height: op.height, firstHitY: op.firstHitY, sts: op.sts });
  // Vase mode uses the same picker and turns the picked face to the top
  await ev(() => { const T = window.T, g = new T.CylinderGeometry(15, 15, 60, 32).rotateZ(Math.PI / 2).translate(0, 15, 0).toNonIndexed(); g.computeVertexNormals(); g.computeBoundingBox();
    window.msh.geometry.dispose(); window.msh.geometry = g; window.msh.position.set(0, 0, 0); window.msh.rotation.set(0, 0, 0); window.msh.scale.set(1, 1, 1); window.msh.updateMatrixWorld(true); window.fitView(); });
  await w(600);
  await ev(() => { const cb = document.getElementById('cbSlVase'); cb.checked = true; cb.dispatchEvent(new Event('change')); });
  const shown = await ev(() => { const b = document.getElementById('bVaseTop'); document.querySelector('#pSlice .pb').classList.remove('hi'); return b.getBoundingClientRect().width > 0; });
  await ev(() => window.snapCam('iso')); await w(1200);
  await ev(() => window.pickOpen('vase'));
  const endPt = await ev(() => { const T = window.T, v = new T.Vector3(30, 15, 0).project(window.__cm); return { x: Math.round((v.x + 1) / 2 * innerWidth), y: Math.round((1 - v.y) / 2 * innerHeight) }; });
  await page.mouse.click(endPt.x, endPt.y); await w(400);
  const vt = await ev(() => { const T = window.T, m = window.msh; m.updateMatrixWorld(true); const b = new T.Box3().setFromObject(m), s = b.getSize(new T.Vector3()); return { size: [s.x, s.y, s.z].map(v => +v.toFixed(1)), minY: +b.min.y.toFixed(2), st: document.getElementById('openSt').textContent }; });
  rec('Vase mode: the PICK THE OPEN FACE button shows when vase mode is on', shown, { shown });
  rec('Vase mode: picking the end of a lying cylinder stands it up with that end on top, resting on the bed', near(vt.size[1], 60, .02) && Math.abs(vt.minY) < .01 && /on top for vase mode/.test(vt.st), vt);
  await ev(() => { const cb = document.getElementById('cbSlVase'); cb.checked = false; cb.dispatchEvent(new Event('change')); document.querySelector('#pSlice .pb').classList.add('hi'); });

  // ── iPhone and iPad: exported files open again ──
  rec('iPhone: the desktop file picker keeps its list of file types', await ev(() => !!document.getElementById('F').getAttribute('accept')), {});
  for (const [name, ua, extra] of [['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1', {}],
    ['iPad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15', { platform: 'MacIntel', touch: 5 }]]) {
    const ctx = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } });
    if (extra.platform) await ctx.addInitScript(([p, t]) => { Object.defineProperty(navigator, 'platform', { get: () => p }); Object.defineProperty(navigator, 'maxTouchPoints', { get: () => t }); }, [extra.platform, extra.touch]);
    await ctx.route('**/*', r => r.request().url().startsWith('http://app.local/') ? r.fulfill({ path: new URL('../../index.html', import.meta.url).pathname, contentType: 'text/html' }) : r.abort());
    const p2 = await ctx.newPage(); await p2.goto('http://app.local/?nodemo', { waitUntil: 'domcontentloaded' }); await p2.waitForTimeout(300);
    const acc = await p2.evaluate(() => ({ ios: window.__iOS, accept: document.getElementById('F').getAttribute('accept') }));
    rec(`${name}: the file picker has no type list, so Safari doesn't grey out .stl, .obj, .ply or .3mf`, acc.ios === true && acc.accept === null, acc);
    await ctx.close();
  }
  await load('cube40.stl');
  const types = {};
  for (const f of ['stl', 'obj', 'ply', '3mf', 'glb', 'step']) { await ev(f => { window.__lastSave = null; return window.doX(f); }, f); for (let i = 0; i < 20 && !(await ev(() => window.__lastSave)); i++) await w(150); types[f] = await ev(() => window.__lastSave); }
  const okT = Object.entries(types).every(([f, t]) => t && t.name.endsWith('.' + f) && t.type === (f === 'glb' ? 'model/gltf-binary' : 'application/octet-stream') && t.size > 0);
  rec('Export: every format downloads under its exact name as plain binary (Safari adds no .txt), .glb as glTF', okT, types);
  // A file Safari renamed (part.obj.txt) still opens
  await page.setInputFiles('#F', { name: 'part-p3dk.obj.txt', mimeType: 'text/plain', buffer: Buffer.from('v 0 0 0\nv 10 0 0\nv 0 10 0\nv 0 0 10\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n') }); await w(700);
  const ren = await ev(() => ({ tris: window.msh?.geometry.attributes.position.count / 3, sts: window.__sts(), name: window.srcFN }));
  rec('Import: a file renamed part.obj.txt by Safari still opens as an OBJ', ren.tris === 4 && ren.name === 'part-p3dk', ren);
};
