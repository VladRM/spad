/**
 * Pictures of the duel with the dragon (duel-look.html).  node scripts/duel/look.mjs --out DIR [--at 0claw:2.2,1wave] [--query "from=-1&still=1&hero=left"] [--size 1280x720] [--cols 4] [--cell 640] [--sheet NAME (only the sheet)]
 *   --strip 0claw:1.9-2.7/0.05  consecutive pictures of one moment      --sim 10-20/0.2 --query "act=1"  the real rules played by the bot; --events lists what happened
 *   --live 0claw|sim  (runs for 6 s: frames per second and graphics time)
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const n = a[i + 1]; o[a[i].slice(2)] = n === undefined || n.startsWith('--') ? true : (i++, n); } }
const ALL = '0idle:1,0arrive:0.7,0arrive:1.1,0arrive:2.2,0claw:1.4,0claw:2.2,0claw:2.3,0claw:3,0claw:3.65,0coal:1.2,0coal:2.4,0tail:1.6,0tail:2.24,0fall:1,1idle:1,1coal:1.6,1coal:2.3,1wave:1.9,1wave:2.5,1claw:1.7,1claw:2.24,1claw:3.2,1sun:2.6,1fall:1,2idle:1,2breath:1.6,2breath:2.6,2breath:4.4,2great:2.5,2won:3';
/** --strip 0claw:1.9-2.7/0.05: consecutive pictures */
if (o.strip) { const [n, r] = String(o.strip).split(':'), [a, b, d] = r.split(/[-/]/).map(Number); o.at = Array.from({ length: Math.round((b - a) / d) }, (_, i) => `${n}:${(a + i * d).toFixed(3)}`).join(','); }
const span = typeof o.sim === 'string' ? o.sim.split(/[-/]/).map(Number) : null;
const list = span ? Array.from({ length: Math.round((span[1] - span[0]) / span[2]) }, (_, i) => ['sim', span[0] + i * span[2]]) : String(o.at ?? ALL).split(',').map((s) => { const [at, t] = s.split(':'); return t ? [[at, Number(t)]] : ALL.split(',').filter((x) => x.startsWith(`${at}:`)).map((x) => [at, Number(x.split(':')[1])]); }).flat();
const [width, height] = String(o.size ?? '1280x720').split('x').map(Number), dir = String(o.out ?? '/tmp/duel-look'), b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), err = []; mkdirSync(dir, { recursive: true });
try {
  const p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 600))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !/favicon|Failed to load/.test(m.text()) && err.push(m.text().slice(0, 900)));
  const q = String(o.query ?? ''); await p.goto(`${process.env.LOOK ?? 'http://127.0.0.1:5240/duel-look.html'}?${o.live ? `at=${o.live}` : 'shots=1'}&${q}`); await p.waitForFunction(() => window.__ready || window.__error, null, { timeout: 60000 }); const bad = await p.evaluate(() => window.__error); if (bad) throw new Error(bad);
  if (o.live) { await p.waitForTimeout(6000); console.log(await p.evaluate(() => { const l = window.__look, f = l.frames.slice(30).sort((a, b) => a - b); return { fps: 1000 / f[f.length >> 1], longest: f.at(-1), ...l.show.cost }; })); }
  else {
    const cell = Math.min(width, Number(o.cell ?? 640)), ch = Math.round(cell * height / width), cols = Number(o.cols ?? Math.min(4, Math.ceil(Math.sqrt(list.length)))); await p.evaluate(([w, h]) => { const c = window.__sheet = document.createElement('canvas'); c.width = w; c.height = h; }, [cols * cell, Math.ceil(list.length / cols) * ch]);
    for (const [i, [at, t]] of list.entries()) { const url = await p.evaluate(([at, t, q, x, y, w, h]) => { const s = window.__look.to(at, t, `?${q}`), c = document.querySelector('#stage'), g = window.__sheet.getContext('2d'); g.drawImage(c, x, y, w, h); g.font = '13px monospace'; g.fillStyle = '#000a'; g.fillRect(x, y + h - 18, 9 + 8 * s.length, 18); g.fillStyle = '#fff'; g.fillText(s, x + 4, y + h - 5); return c.toDataURL('image/jpeg', 0.9); }, [at, t, q, i % cols * cell, Math.floor(i / cols) * ch, cell, ch]); if (!o.sheet) writeFileSync(`${dir}/${at}-${t.toFixed(2)}.jpg`, Buffer.from(url.split(',')[1], 'base64')); }
    writeFileSync(`${dir}/${typeof o.sheet === 'string' ? o.sheet : 'sheet'}.jpg`, Buffer.from((await p.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.88))).split(',')[1], 'base64')); if (o.events) console.log((await p.evaluate(() => window.__look.seen())).join('\n')); console.log(`${list.length} pictures in ${dir}`, await p.evaluate(() => window.__look.show.cost));
  }
} catch (e) { err.push(String(e.message ?? e)); } finally { await b.close(); }
console.log(`errors: ${err.length ? [...new Set(err)].slice(0, 6).join('\n  ') : 'none'}`); if (err.length) process.exitCode = 1;
