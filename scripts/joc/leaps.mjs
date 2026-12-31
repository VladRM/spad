/** Which leaps happen on the road of level 5 (or 4) in the real game, from a part on. node scripts/joc/leaps.mjs level part seconds */
import { chromium } from 'playwright';
import { chromiumPath } from '../browser.mjs';
const [l, k, sec] = process.argv.slice(2), b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }), end = Date.now() + sec * 1000; let was = '';
await p.goto(`http://127.0.0.1:5240/joc.html?lang=ro&mode=demo&auto=1&seed=4&level=${l}&phase=${k}`);
while (Date.now() < end) { const s = await p.evaluate(() => { const v = window.__joc?.view; return v ? `${window.__joc.part} part ${v.part} ${v.at ?? ''} leap ${v.leap?.phase ?? '-'} ${v.leap?.kind ?? ''}` : ''; }).catch(() => ''); if (s !== was) console.log((sec - (end - Date.now()) / 1000).toFixed(1), was = s); await p.waitForTimeout(60); }
await b.close();
