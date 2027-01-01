// How-to pages: each page's claims are checked against the app itself, so a guide can't drift from the real controls.
import fs from 'fs'; import path from 'path';
export default async ({ rec, ev, page, TESTS }) => {
  const REPO = path.resolve(TESTS, '..');
  const read = f => { try { return fs.readFileSync(path.join(REPO, f), 'utf8'); } catch { return ''; } };
  const safe = async (name, fn) => { try { await fn(); } catch (e) { rec(name, false, { threw: e.message }); } };
  const app = read('index.html'), gear = read('gear.html'), map = read('sitemap.xml');
  const URL_ = 'https://p3dk.com/how-to/split-stl-to-fit-print-bed', FILE = 'how-to/split-stl-to-fit-print-bed.html';

  await safe('Split guide', async () => {
    const p = await page.context().newPage(); await p.goto('http://app.local/' + FILE, { waitUntil: 'load' });
    const g = await p.evaluate(() => ({
      title: document.title, desc: document.querySelector('meta[name=description]')?.content || '',
      canon: document.querySelector('link[rel=canonical]')?.href || '', h1: document.querySelector('h1')?.textContent || '',
      ld: document.querySelector('script[type="application/ld+json"]')?.textContent || '',
      bold: [...document.querySelectorAll('main b')].map(b => b.textContent.trim()),
      links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')),
      text: document.querySelector('main').innerText, scripts: document.querySelectorAll('script:not([type="application/ld+json"])').length }));
    await p.close();
    rec('Split guide: has a search title, a description and a canonical address', /split an stl/i.test(g.title) && /print bed/i.test(g.title) && g.desc.length > 80 && g.desc.length < 170 && g.canon === URL_ && /SPLIT AN STL/.test(g.h1), { title: g.title, descLen: g.desc.length, canon: g.canon });
    let ld = null; try { ld = JSON.parse(g.ld); } catch {}
    rec('Split guide: HowTo structured data parses and lists the steps', ld && ld['@type'] === 'HowTo' && Array.isArray(ld.step) && ld.step.length >= 5 && ld.step.every(s => s.text && s.name), { steps: ld?.step?.length });
    rec('Split guide: runs no scripts', g.scripts === 0, { scripts: g.scripts });
    const labels = [...new Set(g.bold)].filter(b => /[A-Z]/.test(b));
    const plain = app.replace(/&amp;/g, '&').replace(/&times;/g, '×');
    const missing = labels.filter(l => !plain.includes(l));
    rec('Split guide: every control it names is a real label in the app', labels.length >= 10 && missing.length === 0, { labels, missing });
    const presets = [...app.matchAll(/<option value="[\d,]+"[^>]*>([^<]+)<\/option>/g)].map(m => m[1].replace(/&times;/g, '×'));
    const named = ['Bambu Lab A1 / P1 / X1 / P2S', 'Prusa CORE One', 'Prusa MK4 / MK4S', 'Elegoo Neptune 4 / 4 Pro'];
    rec('Split guide: every printer it names is a bed preset in the app', named.every(n => presets.includes(n) && g.text.includes(n)), { presets });
    const facts = {
      maxPieces: /FIT_MAX=64\b/.test(app) && /up to 64 pieces/.test(g.text),
      fit: /id=CONN_F[^>]*value=0\.2\b/.test(app) && /0\.2 mm suits most printers/.test(g.text),
      gap: /id=BED_G[^>]*value=5\b/.test(app) && /starts at 5 mm/.test(g.text),
      magnet: /magnet:\{name:'MAGNET',d:6,l:3/.test(app) && /6×3 mm disc magnets/.test(g.text),
      tenons: /The tenons print separately, lying flat, in their own STL/.test(app) && /lying flat, in their own STL/.test(g.text),
      zip: /SPLIT TO FIT BED &#x2192; ZIP/.test(app) && /one ZIP of STL files/.test(g.text) };
    rec('Split guide: its numbers match the app (64 pieces, 0.2 mm fit, 5 mm edge gap, 6×3 mm magnets, tenon STL, ZIP)', Object.values(facts).every(Boolean), facts);
    const ids = new Set([...gear.matchAll(/\bid=["']?([\w-]+)/g)].map(m => m[1]));
    const bad = g.links.filter(h => { if (h === '/') return false; const m = h.match(/^\/gear#([\w-]+)$/); if (m) return !ids.has(m[1]); return !/^https:\/\/p3dk\.com\//.test(h); });
    rec('Split guide: every link goes to the workbench or to a section that exists on the gear page', g.links.includes('/') && g.links.some(h => h.startsWith('/gear#')) && bad.length === 0, { links: g.links, bad });
  });

  await safe('Guide links', async () => {
    rec('Site: sitemap.xml lists the split guide', map.includes('<loc>' + URL_ + '</loc>'), {});
    rec('Gear page: links to the split guide, and the magnets card sits under its own anchor', gear.includes('href="/how-to/split-stl-to-fit-print-bed"') && /<li class=card id=magnets>/.test(gear), {});
    const help = await ev(() => { const d = document.getElementById('bedHelp'); return d ? [...d.querySelectorAll('a')].map(a => ({ href: a.getAttribute('href'), target: a.target, rel: a.rel })) : null; });
    rec('Occam Cleaver: bed fit links to the split guide and the gear for split parts, in a new tab so the work stays open', !!help && help.some(a => a.href === '/how-to/split-stl-to-fit-print-bed') && help.some(a => a.href === '/gear#magnets') && help.every(a => a.target === '_blank' && /noopener/.test(a.rel)), { help });
  });
};
