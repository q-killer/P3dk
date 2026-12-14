// Bed fit: the printer-bed setting and "split to fit bed" in the Occam Cleaver panel.
import { execSync } from 'child_process'; import fs from 'fs'; import path from 'path';
// The app writes a stored (uncompressed) ZIP; read its entries back out
const unzip = (file, dir) => {
  const b = fs.readFileSync(file), out = []; let o = 0; fs.mkdirSync(dir, { recursive: true });
  while (o + 30 <= b.length && b.readUInt32LE(o) === 0x04034b50) {
    const size = b.readUInt32LE(o + 18), nl = b.readUInt16LE(o + 26), xl = b.readUInt16LE(o + 28);
    const name = b.toString('utf8', o + 30, o + 30 + nl), data = b.subarray(o + 30 + nl + xl, o + 30 + nl + xl + size);
    const f = path.join(dir, path.basename(name)); fs.writeFileSync(f, data); out.push(f); o += 30 + nl + xl + size;
  }
  return out;
};
export default async ({ rec, load, ev, page, downloads, TESTS, DL }) => {
  const setBed = (w, d, h, g, pins, n = 2) => ev(([w, d, h, g, pins, n]) => {
    const s = (id, v) => { document.getElementById(id).value = v; };
    s('BED_W', w); s('BED_D', d); s('BED_H', h); s('BED_G', g); s('PIN_N', n); s('PIN_D', 4);
    document.getElementById('cbPins').checked = pins; window.bedSet();
  }, [w, d, h, g, pins, n]);
  const fit = async () => { const k = downloads.length; await ev(() => window.fitBed()); for (let i = 0; i < 100 && downloads.length === k; i++) await page.waitForTimeout(200); await page.waitForTimeout(300);
    return { zip: downloads.length > k ? downloads[downloads.length - 1] : null, last: await ev(() => window.__fitLast), sts: await ev(() => window.__sts()) }; };
  const bbox = f => JSON.parse(execSync('python3 ' + TESTS + '/bbox.py ' + f).toString());

  // Defaults: a bed most printers can take
  await ev(() => { try { localStorage.removeItem('p3dk.bed'); } catch (e) {} });
  const def = await ev(() => ({ w: +document.getElementById('BED_W').value, d: +document.getElementById('BED_D').value, h: +document.getElementById('BED_H').value, g: +document.getElementById('BED_G').value, pr: document.getElementById('BED_PR').value, label: document.getElementById('bedV').textContent }));
  rec('Bed fit: default bed is 220×220×250 with a 5 mm edge gap', def.w === 220 && def.d === 220 && def.h === 250 && def.g === 5 && def.pr === '220,220,250', def);

  // Presets fill the size, and a typed size shows as CUSTOM and is remembered
  await ev(() => { const s = document.getElementById('BED_PR'); s.value = '256,256,256'; s.dispatchEvent(new Event('change')); });
  let st = await ev(() => ({ w: +document.getElementById('BED_W').value, label: document.getElementById('bedV').textContent, saved: localStorage.getItem('p3dk.bed') }));
  rec('Bed fit: printer preset sets the bed size and saves it', st.w === 256 && /256×256×256/.test(st.label) && /256/.test(st.saved || ''), st);
  await ev(() => { const e = document.getElementById('BED_W'); e.value = 300; e.dispatchEvent(new Event('input')); });
  st = await ev(() => ({ pr: document.getElementById('BED_PR').value, saved: JSON.parse(localStorage.getItem('p3dk.bed') || '{}') }));
  rec('Bed fit: a typed size shows as CUSTOM and is saved', st.pr === 'custom' && st.saved.w === 300, st);

  // A part that already fits makes no cuts and no download
  await load('cube40.stl'); await setBed(220, 220, 250, 5, true);
  let r = await fit();
  rec('Bed fit: a part that fits needs no cuts', !r.zip && /ALREADY FITS/.test(r.sts), { sts: r.sts });

  // 40 mm cube on a 30 mm bed, no pins: 2×2×2 = 8 pieces, each at most 26 mm
  await load('cube40.stl'); await setBed(30, 30, 30, 2, false);
  const prv = await ev(() => document.getElementById('bedSt').textContent);
  rec('Bed fit: preview counts the pieces before splitting', /2×2×2 = 8 PIECES/.test(prv), { prv });
  r = await fit();
  const vol8 = r.last ? r.last.pieces.reduce((a, p) => a + p.vol, 0) : 0;
  rec('Bed fit: 40 mm cube on a 30 mm bed makes 8 pieces that fit', !!r.zip && r.last?.pieces.length === 8 && r.last.fits && Math.abs(vol8 - 64000) < 64, { sts: r.sts, grid: r.last?.grid, vol: vol8 });
  if (r.zip) {
    const files = unzip(r.zip, path.join(DL, 'fit8'));
    const sizes = files.map(f => bbox(f)); const big = sizes.filter(s => (s.size || s).some?.(v => v > 26.01));
    rec('Bed fit: ZIP holds 8 STL pieces, none over 26 mm', files.length === 8 && files.every(f => f.endsWith('.stl')) && big.length === 0, { files: files.map(f => path.basename(f)), sizes: sizes.slice(0, 3) });
    let ok = 0, det = []; for (const f of files) { await page.setInputFiles('#F', f); await page.waitForTimeout(500); const h = await ev(() => window.__an()); if (h.watertight && h.manifold?.ok) ok++; else det.push({ f: path.basename(f), open: h.open, nonman: h.nonman }); }
    rec('Bed fit: every piece is watertight', ok === files.length, { ok, det });
  }

  // With pins: 40 mm cube on a 60×30×60 bed cuts only the depth, into 3 pieces with 4 pins
  await load('cube40.stl'); await setBed(60, 30, 60, 2, true, 2);
  r = await fit();
  const volP = r.last ? r.last.pieces.reduce((a, p) => a + p.vol, 0) : 0;
  rec('Bed fit: pins on each cut, pieces still fit', !!r.zip && r.last?.pieces.length === 3 && r.last.grid.join() === '1,3,1' && r.last.pins === 4 && r.last.skipped === 0 && r.last.fits && Math.abs(volP - 64000) < 640,
    { sts: r.sts, grid: r.last?.grid, pins: r.last?.pins, skipped: r.last?.skipped, sizes: r.last?.pieces.map(p => p.size), vol: volP });
  if (r.zip) {
    const files = unzip(r.zip, path.join(DL, 'fitpins'));
    let ok = 0, det = []; for (const f of files) { await page.setInputFiles('#F', f); await page.waitForTimeout(500); const h = await ev(() => window.__an()); if (h.watertight && h.manifold?.ok) ok++; else det.push({ f: path.basename(f), open: h.open, nonman: h.nonman }); }
    rec('Bed fit: pinned pieces are watertight', files.length === 3 && ok === 3, { ok, det });
  }

  // Many pins on a split in two directions don't collide with each other
  await load('cube40.stl'); await setBed(30, 30, 60, 2, true, 2);
  r = await fit();
  rec('Bed fit: pins on cuts in two directions', !!r.zip && r.last?.pieces.length >= 4 && r.last.fits && r.last.pins > 0, { sts: r.sts, grid: r.last?.grid, pins: r.last?.pins, skipped: r.last?.skipped });

  // A bed too small for the gap and pins is refused, and a huge piece count is refused
  await load('cube40.stl'); await setBed(20, 20, 20, 8, true);
  r = await fit(); let note = await ev(() => document.getElementById('bedSt').textContent);
  rec('Bed fit: bed too small for gap and pins is refused', !r.zip && /too small/i.test(r.sts + note), { sts: r.sts, note });
  await setBed(20, 20, 20, 0, false); await ev(() => window.upS(1000, 'x'));
  r = await fit(); note = await ev(() => document.getElementById('bedSt').textContent); // the status line can read SAVED after the resize
  rec('Bed fit: more than 64 pieces is refused', !r.zip && /max 64/i.test(r.sts + note), { sts: r.sts, note });

  // Leave the shared pin settings as other suites expect them
  await setBed(220, 220, 250, 5, false, 2); await ev(() => { try { localStorage.removeItem('p3dk.bed'); } catch (e) {} });
};
