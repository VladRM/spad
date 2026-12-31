/** The picture from the road to the fight, level 3 or 5: six pictures around the seam. node scripts/joc/seam.mjs 3|5 dir */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const n = Number(process.argv[2] ?? 3), dir = process.argv[3], to = { 3: 'ram', 5: 'dawn' }[n], base = process.env.JOC ?? 'http://127.0.0.1:5240/joc.html'; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), err = [];
p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await p.goto(`${base}?lang=ro&level=${n}&mode=demo&auto=1&seed=4&phase=2`);
const now = () => p.evaluate(() => ({ part: window.__joc?.part, screen: window.__joc?.screen, state: window.__joc?.view?.state })), t0 = Date.now(), ring = []; let after = 0;
while (Date.now() - t0 < 110000 && after < 6) { const s = await now(), pic = await p.screenshot({ type: 'jpeg', quality: 75 }); if (s.part === to) after++; ring.push([s, pic]); if (ring.length > 9) ring.shift(); }
const { writeFileSync } = await import('node:fs'); ring.forEach(([s, pic], k) => { console.log(k, JSON.stringify(s)); writeFileSync(`${dir}/${k}.jpg`, pic); });
console.log('seconds', (Date.now() - t0) / 1000, 'errors', err.length, err.slice(0, 3)); await b.close();
