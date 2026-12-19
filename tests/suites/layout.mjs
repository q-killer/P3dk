// Layout: the bottom-sheet (portrait) layout must follow the window's shape on a PC with no gyro,
// and switch back when the window is wide again.
export default async function ({ page, rec, load, ev }) {
  const w = ms => page.waitForTimeout(ms);
  const look = () => ev(() => { const u = document.getElementById('ui'), r = u.getBoundingClientRect(), h = document.getElementById('fh');
    return { portrait: window._mob.matches, uiW: Math.round(r.width), winW: innerWidth, uiBottom: Math.round(innerHeight - r.bottom), uiTop: Math.round(r.top), fhLeftInline: h ? h.style.left : null }; });
  const sheet = s => s.portrait && s.uiW >= s.winW - 2 && Math.abs(s.uiBottom) <= 2 && s.uiTop > 0;
  const side = s => !s.portrait && s.uiW < s.winW * 0.5;
  await load('cube.stl');
  let s = await look(); rec('Layout: wide PC window uses the side panel', side(s), s);
  await page.setViewportSize({ width: 1080, height: 1920 }); await w(500);
  s = await look(); rec('Layout: PC monitor turned to portrait switches to the bottom sheet', sheet(s) && s.fhLeftInline === '', s);
  await load('cube40.stl'); await w(600);
  const pr = await ev(() => { const T = window.T, b = new T.Box3().setFromObject(window.msh), c = b.getCenter(new T.Vector3()).project(window.cm || window.__cm);
    const pts = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new T.Vector3(x, y, z).project(window.cm || window.__cm));
    const top = document.getElementById('ui').getBoundingClientRect().top; const sy = v => (1 - v.y) / 2 * innerHeight, sx = v => (1 + v.x) / 2 * innerWidth;
    return { centreY: Math.round(sy(c)), sheetTop: Math.round(top), minX: Math.round(Math.min(...pts.map(sx))), maxX: Math.round(Math.max(...pts.map(sx))), W: innerWidth }; });
  rec('Layout: in portrait the loaded part sits above the panel and fits across the screen', pr.centreY < pr.sheetTop && pr.minX >= 0 && pr.maxX <= pr.W, pr);
  await page.setViewportSize({ width: 600, height: 900 }); await w(500);
  s = await look(); rec('Layout: narrow tall PC window uses the bottom sheet', sheet(s), s);
  await page.setViewportSize({ width: 1000, height: 1050 }); await w(500);
  s = await look(); rec('Layout: nearly square window keeps the side panel (no flicker at the edge)', side(s), s);
  await page.setViewportSize({ width: 1400, height: 900 }); await w(500);
  s = await look(); rec('Layout: turning back to landscape restores the side panel', side(s) && s.fhLeftInline !== '', s);
  // Collapse and expand still work in portrait
  await page.setViewportSize({ width: 1080, height: 1920 }); await w(400);
  await ev(() => window.togUI());
  let col; for (let i = 0; i < 30; i++) { await w(100); col = await ev(() => { const r = document.getElementById('ui').getBoundingClientRect(); return { top: Math.round(r.top), h: innerHeight }; }); if (col.top >= col.h - 2) break; } // a slow machine can still be sliding the panel down
  await ev(() => window.togUI()); await w(1500);
  s = await look(); rec('Layout: hide and show the panel in portrait', col.top >= col.h - 2 && sheet(s), { collapsed: col, after: s });
  // Gear link: visible in the panel header in both layouts, opens /gear in a new tab
  const gear = async () => ev(() => { const a = document.getElementById('gearL'); if (!a) return null; const r = a.getBoundingClientRect(), t = document.getElementById('thT').getBoundingClientRect();
    return { href: a.getAttribute('href'), target: a.target, visible: r.width > 0 && r.height > 0 && r.bottom <= innerHeight && r.right <= innerWidth, besideTheme: Math.abs(r.top - t.top) < 12 && r.right <= t.left }; });
  let g = await gear(); rec('Gear link: shows in the portrait panel header', !!g && g.visible && g.besideTheme, g);
  await page.setViewportSize({ width: 1400, height: 900 }); await w(500);
  g = await gear(); rec('Gear link: shows in the side panel header and opens /gear in a new tab', !!g && g.visible && g.besideTheme && g.href === '/gear' && g.target === '_blank', g);
}
