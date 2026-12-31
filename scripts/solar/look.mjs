/**
 * Pictures of the fight with the dragon (solar-look.html; what can be shown: src/solar/look.ts).
 *   node scripts/solar/look.mjs --out DIR [--at stab:1.2,breath:2] [--query "theta=90&side=L"] [--size 1280x720] [--cols 4] [--cell 640] [--sheet NAME (only the sheet)]
 *   --strip breath:1.5-2.7/0.1 consecutive pictures of one moment    --strip sim:10-20/0.5 the real rules played by the bot; --events lists what happened
 *   --live breath  runs 6 s: frames per second and graphics time
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const n = a[i + 1]; o[a[i].slice(2)] = n === undefined || n.startsWith('--') ? true : (i++, n); } }
if (o.strip) { const [n, r] = String(o.strip).split(':'), [r1, d] = r.split('/'), [a, b] = r1.split(/(?<=\d)-/).map(Number); o.at = Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => `${n}:${(a + i * d).toFixed(3)}`).join(','); }
const list = String(o.at ?? 'idle:1,stab:1.2,stab:1.7,stab:2.6,sweep:1.2,sweep:1.8,wave:1.3,wave:2.4,bolt:1.2,bolt:2,charge:1.3,charge:2,charge:2.8,claw:0.8,claw:1.1,breath:1.4,breath:2.2,breath:2.7,scythe:1.3,scythe:2.1,rain:1.6,rain:2.5,rain:4.8,hits:1.4,fire:1.4,wing:2.7,wing:4,core:1.4,final:2,defeated:2').split(',').map((s) => { const i = s.indexOf(':'); return [s.slice(0, i), Number(s.slice(i + 1))]; });
const [width, height] = String(o.size ?? '1280x720').split('x').map(Number), dir = String(o.out ?? '/tmp/solar-look'), b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), err = []; mkdirSync(dir, { recursive: true });
try {
  const p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 600))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !/favicon|Failed to load/.test(m.text()) && err.push(m.text().slice(0, 900)));
  const q = String(o.query ?? ''); await p.goto(`${process.env.LOOK ?? 'http://127.0.0.1:5240/solar-look.html'}?${o.live ? `what=${o.live}` : 'shots=1'}&${q}`); await p.waitForFunction(() => window.__ready || window.__error, null, { timeout: 60000 }); const bad = await p.evaluate(() => window.__error); if (bad) throw new Error(bad);
  if (o.live) { await p.waitForTimeout(6000); console.log(await p.evaluate(() => { const l = window.__look, f = l.frames.slice(30).sort((a, b) => a - b); return { fps: 1000 / f[f.length >> 1], longest: f.at(-1), ...l.show.cost }; })); }
  else {
    const cell = Math.min(width, Number(o.cell ?? 640)), ch = Math.round(cell * height / width), cols = Number(o.cols ?? Math.min(4, Math.ceil(Math.sqrt(list.length)))); await p.evaluate(([w, h]) => { const c = window.__sheet = document.createElement('canvas'); c.width = w; c.height = h; }, [cols * cell, Math.ceil(list.length / cols) * ch]);
    for (const [i, [at, t]] of list.entries()) { const url = await p.evaluate(([at, t, q, x, y, w, h]) => { const s = window.__look.to(at, t, `?${q}`), c = document.querySelector('#stage'), g = window.__sheet.getContext('2d'); g.drawImage(c, x, y, w, h); g.font = '13px monospace'; g.fillStyle = '#000a'; g.fillRect(x, y + h - 18, 9 + 8 * s.length, 18); g.fillStyle = '#fff'; g.fillText(s, x + 4, y + h - 5); return c.toDataURL('image/jpeg', 0.9); }, [at, t, q, i % cols * cell, Math.floor(i / cols) * ch, cell, ch]); if (!o.sheet) writeFileSync(`${dir}/${at}-${t.toFixed(2)}.jpg`, Buffer.from(url.split(',')[1], 'base64')); }
    writeFileSync(`${dir}/${typeof o.sheet === 'string' ? o.sheet : 'sheet'}.jpg`, Buffer.from((await p.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.88))).split(',')[1], 'base64')); if (o.events) console.log((await p.evaluate(() => window.__look.seen())).join('\n')); console.log(`${list.length} pictures in ${dir}`, await p.evaluate(() => window.__look.show.cost));
  }
} catch (e) { err.push(String(e.message ?? e)); } finally { await b.close(); }
console.log(`errors: ${err.length ? [...new Set(err)].slice(0, 6).join('\n  ') : 'none'}`); if (err.length) process.exitCode = 1;
