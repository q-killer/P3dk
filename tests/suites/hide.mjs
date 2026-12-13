export default async ({ rec, load, ev, page }) => {
  await load('cube.stl');
  const vis = id => ev(i => { const e = document.getElementById(i); return e ? e.offsetParent !== null || getComputedStyle(e).display !== 'none' && false : null; }, id);
  const shown = id => ev(i => { const e = document.getElementById(i); return !!e && getComputedStyle(e).display !== 'none'; }, id);
  for (const id of ['pSup','pTopo','pIndra','bCfdBake']) rec('hidden: ' + id, !(await shown(id)));
  for (const id of ['bSplatClose','bCfdStart','bSplatMesh']) rec('still shown: ' + id, await shown(id));
  // search should not unhide
  const box = await ev(() => { const q = document.querySelector('input[type=search],#srch,#q'); return q ? q.id || 'found' : null; });
  rec('search box exists', !!box, { box });
  if (box) { await ev(() => { const q = document.querySelector('input[type=search],#srch,#q'); q.value = 'sup'; q.dispatchEvent(new Event('input')); });
    rec('search for "sup" keeps supports hidden', !(await shown('pSup')));
    await ev(() => { const q = document.querySelector('input[type=search],#srch,#q'); q.value = ''; q.dispatchEvent(new Event('input')); });
    rec('clearing search keeps topology hidden', !(await shown('pTopo'))); }
  const n = await ev(() => document.querySelectorAll('.pnl').length - document.querySelectorAll('.pnl.off').length);
  rec('other panels remain', n > 5, { visiblePanels: n });
};
