/** Level 4 in the real game, from the road into the guards, played by the demo player. node scripts/drum/joc-level4.mjs [--shots dir] [--for 200] */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; }, dir = arg('shots', ''), end = Date.now() + Number(arg('for', 200)) * 1000, err = [];
if (dir) mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('AudioContext') && err.push(m.text().slice(0, 300)));
await p.goto((process.env.JOC ?? 'http://127.0.0.1:5240/joc.html') + '?level=4&mode=demo&auto=1&lang=ro&seed=4');
let was = '', n = 0, inGuards = 0, last = null;
while (Date.now() < end) {
  const s = await p.evaluate(() => { const j = window.__joc, v = j?.view; return j && { part: j.part, screen: String(j.screen), state: v?.state, stretch: v?.part, at: v?.at, light: v?.light, stats: v?.stats && { ...v.stats }, fps: j.fps }; }).catch(() => null);
  if (s) { last = s; const now = [s.part, s.screen, s.state, s.stretch, s.at].join(' '); if (now !== was) { was = now; console.log(((Date.now() - end) / 1000 + Number(arg('for', 200))).toFixed(1), now, s.at || s.state === 'won' ? JSON.stringify(s.stats ?? {}) : ''); if (dir) await p.screenshot({ path: `${dir}/${String(n++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 }); } if (s.part === 'guards' && s.state === 'play') { inGuards ||= Date.now(); if (Date.now() - inGuards > 6000) break; } }
  await new Promise((r) => setTimeout(r, 200));
}
if (dir) await p.screenshot({ path: `${dir}/end.jpg`, type: 'jpeg', quality: 80 });
console.log(inGuards ? 'reached the guards' : 'did NOT reach the guards', JSON.stringify(last?.fps), 'errors:', err.length ? [...new Set(err)].slice(0, 6).join(' | ') : 'none'); await b.close(); process.exitCode = inGuards && !err.length ? 0 : 1;
