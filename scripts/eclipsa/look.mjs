/**
 * Film strips of the eclipse (EclipseShow with the real rules and the bot; same arguments = same pictures).
 *   node scripts/eclipsa/look.mjs --act 0 --for 20 --shots DIR --every 700            pictures DIR/000.jpg … and all of them on DIR/sheet.jpg
 *   --act 0..3  --only  --bot good|kid|slow  --seed 4  --body  --bad (nobody plays)
 *   --from 12 (begin at second 12)  --mark clash --n 1 (begin round an event "type:what", e.g. mood:shield, lit:tail, swarm, clashWon, eyes, scene:sunrise; --from is then relative, e.g. -0.4)  --for seconds  --every ms
 *   --size 1280x720  --cols 4  --cell 640 (width on the sheet)  --hide place,foes  --show dragon  --bright  --aside  --events (list of all events)  --check (numbers: rules against picture, for each picture)
 *   everything else goes to the page: --stance air|top|sun|tour --px --py --size1 …(see the head of src/eclipsa/look.ts; its `size` is --size there and the picture here, so give it as --dsize)
 *   --live (plays in real time for --for seconds: frames per second, longest frame, shaders made too late)
 * Always prints draw calls and triangles, whole and by part, and errors.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const next = a[i + 1]; o[a[i].slice(2)] = next === undefined || next.startsWith('--') ? true : (i++, next); } }
const [width, height] = String(o.size ?? '1280x720').split('x').map(Number), live = !!o.live, q = new URLSearchParams(), dir = typeof o.shots === 'string' ? o.shots : null;
// what is not an option of this script goes to the page as it is (src/eclipsa/look.ts)
const MINE = ['for', 'shots', 'every', 'from', 'mark', 'n', 'size', 'cols', 'cell', 'events', 'check', 'live']; for (const k in o) if (!MINE.includes(k)) q.set(k, o[k] === true ? '1' : o[k]); if (!live) q.set('shots', '1'); else if (o.from) q.set('from', o.from);
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), err = [];
try {
  const p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 500))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !/Failed to load resource|favicon/.test(m.text()) && err.push(m.text().slice(0, 500)));
  await p.goto(`${process.env.LOOK ?? 'http://127.0.0.1:5240/eclipsa-look.html'}?${q}`); await p.waitForFunction(() => window.__ready || window.__error, null, { timeout: 60000 }); const bad = await p.evaluate(() => window.__error); if (bad) throw new Error(bad);
  if (live) await p.waitForTimeout(Number(o.for ?? 20) * 1000);
  else {
    let from = Number(o.from ?? 0); if (o.mark) { const at = await p.evaluate(([m, n]) => window.__look.find(m, n), [String(o.mark), Number(o.n ?? 1)]); if (at < 0) throw new Error(`no event ${o.mark}`); from = Math.max(0, at + Number(o.from ?? -0.4)); }
    const every = Number(o.every ?? 700) / 1000, n = Math.max(1, Math.round(Number(o.for ?? 10) / every)), cell = Math.min(width, Number(o.cell ?? 640)), ch = Math.round(cell * height / width), cols = Number(o.cols ?? Math.min(4, Math.ceil(Math.sqrt(n)))); if (dir) mkdirSync(dir, { recursive: true });
    await p.evaluate(([w, h]) => { const c = window.__sheet = document.createElement('canvas'); c.width = w; c.height = h; }, [cols * cell, Math.ceil(n / cols) * ch]);
    for (let i = 0; i < n; i++) { const url = await p.evaluate(([t, x, y, w, h, full]) => { const s = window.__look.to(t), c = document.querySelector('#stage'), g = window.__sheet.getContext('2d'); g.drawImage(c, x, y, w, h); if (w > 330) { g.font = '13px monospace'; g.fillStyle = '#000a'; g.fillRect(x, y + h - 18, w, 18); g.fillStyle = '#fff'; g.fillText(s, x + 4, y + h - 5); } return full ? c.toDataURL('image/jpeg', 0.88) : ''; }, [from + i * every, i % cols * cell, Math.floor(i / cols) * ch, cell, ch, !!dir]); if (dir) writeFileSync(`${dir}/${String(i).padStart(3, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64')); if (o.check) console.log(JSON.stringify(await p.evaluate(() => window.__look.check()))); }
    if (dir) { const url = await p.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.88)); writeFileSync(`${dir}/sheet.jpg`, Buffer.from(url.split(',')[1], 'base64')); }
  }
  const r = await p.evaluate(() => { const l = window.__look, f = l.frames.slice(20).sort((a, b) => a - b); return { most: l.most, loaded: l.loaded, shaders: l.shaders(), late: l.late, seen: l.seen, gpu: l.show.cost.gpu, f: f.length ? { fps: 1000 / f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], worst: f.at(-1), slow: f.filter((x) => x > 30).length } : null }; });
  if (r.late.length) console.log(`shaders made too late:\n  ${r.late.join('\n  ')}`);
  if (o.events) console.log(r.seen.map((e) => `${e.at.toFixed(2)} ${e.what}`).join('\n'));
  console.log(`most: ${r.most.calls} draw calls, ${r.most.triangles} triangles (with shadow); ${Object.entries(r.most.part).map(([k, [n, t]]) => `${k} ${n}/${(t / 1000).toFixed(1)}k`).join(', ')}\nloaded in ${(r.loaded / 1000).toFixed(1)} s, shaders ${r.shaders.join(' -> ')}${r.f ? `, fps ${r.f.fps.toFixed(1)}, 99% ${r.f.p99.toFixed(1)} ms, longest ${Math.round(r.f.worst)} ms, over 30 ms: ${r.f.slow}, gpu ${r.gpu?.toFixed(1) ?? '?'} ms` : ''}`);
} catch (e) { err.push(String(e.message ?? e)); } finally { await b.close(); }
console.log(`errors: ${err.length ? [...new Set(err)].slice(0, 6).join('\n  ') : 'none'}`); if (err.length) process.exitCode = 1;
