/**
 * Pictures of the places of the duel (duel-place.html).   node scripts/duel/place.mjs --out DIR [--at terrace,crown:3] [--query "alone=1"] [--size 1280x720] [--cols 2] [--bench]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const n = a[i + 1]; o[a[i].slice(2)] = n === undefined || n.startsWith('--') ? true : (i++, n); } }
const list = String(o.at ?? 'terrace,terrace-wide,bridge,bridge-2,bridge-wide,crown,crown-wide,lift,dawn-wide').split(',').map((s) => { const [n, t] = s.split(':'); return [n, Number(t ?? 2)]; }), [width, height] = String(o.size ?? '1280x720').split('x').map(Number), dir = String(o.out ?? '/tmp/duel-place'), err = []; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 900))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !/favicon/.test(m.text()) && err.push(m.text().slice(0, 1500)));
  await p.goto(`${process.env.LOOK ?? 'http://127.0.0.1:5240/duel-place.html'}?shots=1`); await p.waitForFunction(() => window.__ready, null, { timeout: 40000 }); const query = String(o.query ?? '');
  if (o.bench) { console.log('loaded in ms', await p.evaluate(() => Math.round(window.__place.loaded))); for (const [n] of list) for (const q of [query, `${query}&mirror=0`, `${query}&alone=1`]) console.log(q, JSON.stringify(await p.evaluate(([n, q]) => window.__place.bench(n, q), [n, q]))); }
  else {
    const cols = Number(o.cols ?? Math.min(3, Math.ceil(Math.sqrt(list.length)))), cw = Math.min(width, Number(o.cell ?? 960)), ch = Math.round(cw * height / width); await p.evaluate(([w, h]) => { const c = window.__sheet = document.createElement('canvas'); c.width = w; c.height = h; }, [cols * cw, Math.ceil(list.length / cols) * ch]);
    for (const [i, [n, t]] of list.entries()) { const [s, url] = await p.evaluate(([n, t, q, x, y, w, h]) => { const s = window.__place.to(n, t, q), c = document.querySelector('#stage'); window.__sheet.getContext('2d').drawImage(c, x, y, w, h); return [s, c.toDataURL('image/jpeg', 0.92)]; }, [n, t, query, i % cols * cw, Math.floor(i / cols) * ch, cw, ch]); console.log(s); writeFileSync(`${dir}/${n}.jpg`, Buffer.from(url.split(',')[1], 'base64')); }
    writeFileSync(`${dir}/sheet.jpg`, Buffer.from((await p.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.9))).split(',')[1], 'base64'));
  }
} catch (e) { err.push(String(e.message ?? e)); } finally { await b.close(); }
console.log(`errors: ${err.length ? [...new Set(err)].slice(0, 5).join('\n  ') : 'none'}`); if (err.length) process.exitCode = 1;
