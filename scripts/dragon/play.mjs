/**
 * Plays dragon.html in a real page. node scripts/dragon/play.mjs [--how demo|keys] [--phase n] [--seed n] [--skill kid] [--for 60] [--shots dir] [--every ms] [--body] [--delay ms]
 * keys: real keyboard, a person who reads the view, strikes the suns and gets out of the way of the things, `delay` ms late (--delay 60: from the best moment).
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
import { keysPlayer } from './player.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const how = o.how ?? 'demo', dir = o.shots, delay = Number(o.delay ?? 60), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), err = [];
p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await p.goto(`${process.env.DRAGON ?? 'http://127.0.0.1:5240/dragon.html'}?mode=${how === 'keys' ? 'mouse' : 'demo'}&auto=1&seed=${o.seed ?? 4}&phase=${o.phase ?? 0}&skill=${o.skill ?? 'good'}${o.body ? '&body=1' : ''}`);
await p.waitForFunction(() => window.__dragon?.view, null, { timeout: 30000 });
if (dir) mkdirSync(dir, { recursive: true });
// The keyboard player lives in the page, so that its moment is not blurred by the way to the browser and back.
if (how === 'keys') await p.evaluate(keysPlayer, { delay, page: '__dragon' });
const end = Date.now() + Number(o.for ?? 60) * 1000;
let n = 0, lastShot = 0, v = null, card = null, overAt = 0;
while (Date.now() < end) {
  const s = await p.evaluate(() => { const v = window.__dragon.view; return { card: window.__dragon.card, v: v && { state: v.state, phase: v.phase, hearts: v.hero.hearts, freed: v.freed, all: v.all, stats: v.stats } }; });
  v = s.v ?? v; card = s.card;
  if (dir && Date.now() - lastShot > Number(o.every ?? 2000)) { lastShot = Date.now(); await p.screenshot({ path: `${dir}/${String(n++).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 80 }); }
  if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 700) { if (dir) await p.screenshot({ path: `${dir}/${card}.jpg`, type: 'jpeg', quality: 80 }); break; } }
  await wait(50);
}
const r = await p.evaluate(() => { const c = {}; for (const e of window.__dragon.events) c[e.type] = (c[e.type] ?? 0) + 1; const f = window.__dragon.frames.slice(30).sort((a, b) => a - b); return { c, fps: 1000 / f[f.length >> 1], worst: f.at(-1) }; });
console.log(`${how} ${v?.state} phase ${v?.phase} hearts ${v?.hearts} suns ${v?.freed}/${v?.all} card ${card}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  fps ${r.fps.toFixed(1)}, longest ${Math.round(r.worst)} ms; errors: ${err.length ? [...new Set(err)].slice(0, 5).join(' | ') : 'none'}`);
await b.close(); if (err.length) process.exitCode = 1;
