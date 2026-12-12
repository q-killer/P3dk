// Import → export → import for every format pair, plus a long chain through all formats.
// The model must come back with the same triangle count, volume, size and upright orientation.
import { execSync } from 'child_process';
export default async ({ rec, load, loadPath, ev, near, exp, TESTS }) => {
  const fmts = ['stl', 'ply', '3mf', 'glb', 'obj'];
  const same = (a, b) => a && b && a.tris === b.tris && a.watertight && near(Math.abs(a.vol), Math.abs(b.vol), 0.001) && a.vol > 0 && a.size.every((s, i) => Math.abs(s - b.size[i]) < 0.02);
  for (const src of ['cube.stl', 'cube.obj', 'cube.ply', 'cube.3mf', 'cube.glb', 'sphere.stl', 'tshape.stl']) {
    const o = (await load(src)).an;
    for (const fmt of fmts) {
      await load(src); const f = await exp(fmt);
      if (!f) { rec('Round trip ' + src + ' → ' + fmt.toUpperCase(), false, 'no download'); continue; }
      const back = (await loadPath(f)).an;
      let upright = null; if (src === 'tshape.stl' && fmt !== 'glb') upright = JSON.parse(execSync('python3 ' + TESTS + '/bbox.py ' + f).toString()).size[2];
      rec('Round trip ' + src + ' → ' + fmt.toUpperCase() + ' → back', same(back, o) && (upright === null || Math.abs(upright - 35) < 0.05), { original: { tris: o.tris, vol: o.vol, size: o.size }, back: back && { tris: back.tris, vol: back.vol, size: back.size, watertight: back.watertight }, fileZHeight: upright });
    }
  }
  // Long chain: one model through every format in turn, then back to STL.
  const o = (await load('tshape.stl')).an; let cur = null; const steps = [];
  for (const fmt of ['3mf', 'glb', 'obj', 'ply', 'stl', '3mf', 'stl']) { const f = await exp(fmt); cur = (await loadPath(f)).an; steps.push(fmt + ':' + (cur ? cur.tris + '▲ ' + cur.vol : 'none')); }
  rec('Round trip chain T-shape → 3MF → GLB → OBJ → PLY → STL → 3MF → STL', same(cur, o), { steps, original: { tris: o.tris, vol: o.vol, size: o.size } });
  // Edits survive export: twist then round trip through 3MF keeps the edited shape.
  await load('sphere.stl'); await ev(() => { document.getElementById('TWT').value = 60; window.applyTwist(); }); await new Promise(r => setTimeout(r, 500));
  const tw = await ev(() => window.__an()); const f3 = await exp('3mf'); const b3 = (await loadPath(f3)).an;
  rec('Twisted sphere survives a 3MF round trip', same(b3, tw), { edited: { tris: tw.tris, vol: tw.vol, size: tw.size }, back: b3 && { tris: b3.tris, vol: b3.vol, size: b3.size } });
};
