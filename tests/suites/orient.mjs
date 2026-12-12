import { execSync } from 'child_process';
export default async ({ rec, load, ev, page, downloads, TESTS }) => {
  const exp = async (fmt) => { const n = downloads.length; await ev(f => window.doX(f), fmt); for (let i=0;i<30 && downloads.length===n;i++) await page.waitForTimeout(200); await page.waitForTimeout(300); return downloads[downloads.length-1]; };
  const r = await load('tshape.stl');
  rec('T-shape (35 mm tall, Z-up) shows upright in the viewer', r.an.size[1] === 35, r.an);
  for (const fmt of ['stl','ply','obj','3mf']) { await load('tshape.stl'); const f = await exp(fmt); const b = JSON.parse(execSync('python3 ' + TESTS + '/bbox.py ' + f).toString());
    rec('Export ' + fmt.toUpperCase() + ' keeps the model upright for slicers (Z height 35)', Math.abs(b.size[2]-35) < 0.1, b); }
  const g = await load('cube.glb');
};
