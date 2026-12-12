import fs from 'fs';
export default async ({ rec, load, loadPath, ev, near, page, downloads, DL }) => {
  const exp = async (fmt) => { const n = downloads.length; await ev(f => window.doX(f), fmt); for (let i=0;i<30 && downloads.length===n;i++) await page.waitForTimeout(200); await page.waitForTimeout(300); return downloads[downloads.length-1]; };
  for (const fmt of ['stl','ply','3mf','glb','obj']) {
    await load('cube.stl');
    const f = await exp(fmt);
    if (!f) { rec('Export ' + fmt.toUpperCase(), false, 'no download'); continue; }
    const r = await loadPath(f);
    rec('Export ' + fmt.toUpperCase() + ' and re-import', /LOADED/.test(r.sts) && !!r.an && r.an.tris === 12 && r.an.watertight && near(Math.abs(r.an.vol), 8000), { file: f.split('/').pop(), bytes: fs.statSync(f).size, back: r.an, sts: r.sts });
  }
  // 3MF package structure
  const f3 = fs.readdirSync(DL).find(x => x.endsWith('.3mf'));
  if (f3) { const { execSync } = await import('child_process'); let ls; try { ls = execSync(`python3 -c "import zipfile,sys;print(zipfile.ZipFile(sys.argv[1]).namelist())" ${DL}/${f3} 2>&1`).toString().trim(); } catch (e) { ls = 'ZIP READ ERROR: ' + e.stdout.toString().trim().split('\n').pop(); }
    rec('3MF export has the files slicers expect ([Content_Types].xml, _rels/.rels)', ls.includes('Content_Types') && ls.includes('.rels'), { contents: ls }); }
  // Scale then export each format
  for (const fmt of ['stl','ply','3mf','glb','obj']) {
    await load('cube.stl');
    await ev(() => { const x=document.getElementById('X'); x.value=200; x.dispatchEvent(new Event('input')); });
    await page.waitForTimeout(600); const sc = await ev(() => window.__an().scale);
    const f = await exp(fmt); let glbNode=null; if (fmt==='glb') { const b=fs.readFileSync(f); const jl=b.readUInt32LE(12); glbNode=JSON.parse(b.slice(20,20+jl).toString()).nodes; } const r = await loadPath(f);
    if (fmt==='glb') rec('GLB export carries the 200% size in the file', JSON.stringify(glbNode).includes('2'), { nodes: glbNode });
    rec('Resize to 200% then export ' + fmt.toUpperCase() + ' keeps the new size', /LOADED|SAVED/.test(r.sts) && !!r.an && Math.max(...r.an.size) > 39, { scaleInApp: sc, exportedSize: r.an?.size, sts: r.sts });
  }
};
