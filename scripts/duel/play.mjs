/**
 * Plays duel.html in a real page. node scripts/duel/play.mjs [--how demo|keys] [--act n] [--seed n] [--skill kid] [--for 60] [--shots dir] [--every ms] [--body] [--delay ms]
 * keys: real keyboard, a person who reads the view, strikes claws, suns and open plates and gets out of the way of the rest, `delay` ms late (--delay 60: from the best moment).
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
await p.goto(`${process.env.DUEL ?? 'http://127.0.0.1:5240/duel.html'}?mode=${how === 'keys' ? 'mouse' : 'demo'}&auto=1&seed=${o.seed ?? 4}&act=${o.act ?? 0}&skill=${o.skill ?? 'good'}${o.body ? '&body=1' : ''}`);
await p.waitForFunction(() => window.__duel?.view, null, { timeout: 30000 });
if (dir) mkdirSync(dir, { recursive: true });
// The keyboard player lives in the page, so that its moment is not blurred by the way to the browser and back.
if (how === 'keys') await p.evaluate(keysPlayer, { delay, page: '__duel' });
const end = Date.now() + Number(o.for ?? 60) * 1000;
let n = 0, lastShot = 0, v = null, card = null, overAt = 0;
while (Date.now() < end) {
  const s = await p.evaluate(() => { const v = window.__duel.view; return { card: window.__duel.card, v: v && { state: v.state, act: v.act, got: v.got, need: v.need, off: v.dragon.off, hearts: v.hero.hearts, stats: v.stats } }; });
  v = s.v ?? v; card = s.card;
  if (dir && Date.now() - lastShot > Number(o.every ?? 2000)) { lastShot = Date.now(); await p.screenshot({ path: `${dir}/${String(n++).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 80 }); }
  if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 700) { if (dir) await p.screenshot({ path: `${dir}/${card}.jpg`, type: 'jpeg', quality: 80 }); break; } }
  await wait(50);
}
const r = await p.evaluate(() => { const c = {}; for (const e of window.__duel.events) c[e.type] = (c[e.type] ?? 0) + 1; const f = window.__duel.frames.slice(30).sort((a, b) => a - b); return { c, fps: 1000 / f[f.length >> 1], worst: f.at(-1) }; });
console.log(`${how} ${v?.state} act ${v?.act} hearts ${v?.hearts} blows ${v?.got}/${v?.need} plates off ${v?.off} card ${card}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  fps ${r.fps.toFixed(1)}, longest ${Math.round(r.worst)} ms; errors: ${err.length ? [...new Set(err)].slice(0, 5).join(' | ') : 'none'}`);
await b.close(); if (err.length) process.exitCode = 1;
