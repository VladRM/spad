/** Pictures of the platform of the Sun Dragon (solar-arena.html).   node scripts/solar/arena.mjs --out DIR [--at 0,45,...] [--t 2] [--query "phase=1&burn=1"] [--size 1280x720] [--cols 2] [--bench] */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const n = a[i + 1]; o[a[i].slice(2)] = n === undefined || n.startsWith('--') ? true : (i++, n); } }
const list = String(o.at ?? '180,225,270,315,0,45,90,135').split(',').map(Number), [width, height] = String(o.size ?? '1280x720').split('x').map(Number), dir = String(o.out ?? '/tmp/solar-arena'), err = [], queries = String(o.query ?? '').split(';'); mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 900))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !/favicon/.test(m.text()) && err.push(m.text().slice(0, 1800)));
  await p.goto(`${process.env.LOOK ?? 'http://127.0.0.1:5240/solar-arena.html'}?shots=1`); await p.waitForFunction(() => window.__ready, null, { timeout: 40000 });
  if (o.bench) { console.log('loaded in ms', await p.evaluate(() => Math.round(window.__arena.loaded))); for (const n of list) for (const q of queries) console.log(JSON.stringify(await p.evaluate(([n, q]) => window.__arena.bench(n, q), [n, q]))); }
  else {
    const shots = queries.flatMap((q) => list.map((n) => [n, q])), cols = Number(o.cols ?? 2), cw = Math.min(width, Number(o.cell ?? 960)), ch = Math.round(cw * height / width); await p.evaluate(([w, h]) => { const c = window.__sheet = document.createElement('canvas'); c.width = w; c.height = h; }, [cols * cw, Math.ceil(shots.length / cols) * ch]);
    for (const [i, [n, q]] of shots.entries()) { const [s, url] = await p.evaluate(([n, t, q, x, y, w, h]) => { const s = window.__arena.to(n, t, q), c = document.querySelector('#stage'); window.__sheet.getContext('2d').drawImage(c, x, y, w, h); return [s, c.toDataURL('image/jpeg', 0.92)]; }, [n, Number(o.t ?? 2), q, i % cols * cw, Math.floor(i / cols) * ch, cw, ch]); console.log(s); writeFileSync(`${dir}/${n}${q ? `_${q.replace(/[^a-z0-9]+/gi, '-')}` : ''}.jpg`, Buffer.from(url.split(',')[1], 'base64')); }
    writeFileSync(`${dir}/sheet.jpg`, Buffer.from((await p.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.9))).split(',')[1], 'base64'));
  }
} catch (e) { err.push(String(e.message ?? e)); } finally { await b.close(); }
console.log(`errors: ${err.length ? [...new Set(err)].slice(0, 5).join('\n  ') : 'none'}`); if (err.length) process.exitCode = 1;
