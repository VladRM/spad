/**
 * Plays garzi.html in a real page. node scripts/garzi/play.mjs [--how demo|keys] [--round n] [--seed n] [--skill kid] [--for 60] [--shots dir] [--every ms] [--simplu] [--body]
 * keys: real keyboard, a person who answers `delay` ms (--delay 350) after a warning begins and strikes when there is a chance.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const how = o.how ?? 'demo', dir = o.shots, delay = Number(o.delay ?? 350), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), err = [];
p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
await p.goto(`${process.env.GARZI ?? 'http://127.0.0.1:5240/garzi.html'}?mode=${how === 'keys' ? 'mouse' : 'demo'}&seed=${o.seed ?? 4}&round=${o.round ?? 0}&skill=${o.skill ?? 'good'}${o.simplu ? '&simplu=1' : '&auto=1'}${o.body ? '&body=1' : ''}`);
await p.waitForFunction(() => window.__garzi?.view, null, { timeout: 20000 });
if (dir) mkdirSync(dir, { recursive: true });
const end = Date.now() + Number(o.for ?? 60) * 1000, ANS = { low: 'Space', quake: 'Space', high: 'KeyS', spin: 'KeyS', thrust: 'KeyD', slam: 'KeyA', heavy: 'KeyD', arrow: 'KeyK' };
let seen = '', n = 0, lastShot = 0, v = null, card = null, overAt = 0;
while (Date.now() < end) {
  const s = await p.evaluate(() => { const v = window.__garzi.view, g = v?.guards.find((g) => g.id === v.focus); return { card: window.__garzi.card, v: v && { state: v.state, round: v.round, hearts: v.hero.hearts, chance: v.chance?.what ?? null, charge: v.charge, stats: v.stats, act: g?.act, blow: g?.blow, left: g?.left, key: g && `${v.round}${g.id}${g.nth}${g.blow}${Math.round((v.time + g.left) * 4)}` } }; });
  v = s.v ?? v; card = s.card;
  if (dir && Date.now() - lastShot > Number(o.every ?? 2000)) { lastShot = Date.now(); await p.screenshot({ path: `${dir}/${String(n++).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 80 }); }
  if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 700) break; }
  if (how === 'keys' && s.v?.state === 'play') {
    if (s.v.charge >= 3 && s.v.act !== 'warn') { await p.keyboard.down('KeyE'); await wait(450); await p.keyboard.up('KeyE'); await wait(200); }
    else if (s.v.act === 'warn' && s.v.blow && s.v.key !== seen) {
      seen = s.v.key; await wait(Math.max(delay, (s.v.left - 0.42) * 1000)); const k = ANS[s.v.blow];
      await p.keyboard.down(k); await wait(k === 'KeyS' || k === 'KeyK' ? 560 : 90); await p.keyboard.up(k);
    } else if (s.v.chance) { await wait(160); await p.keyboard.press('KeyJ'); await wait(140); }
  }
  await wait(30);
}
const r = await p.evaluate(() => { const c = {}; for (const e of window.__garzi.events) c[e.type] = (c[e.type] ?? 0) + 1; const f = window.__garzi.frames.slice(30).sort((a, b) => a - b); return { c, fps: 1000 / f[f.length >> 1], worst: f.at(-1) }; });
console.log(`${how} ${v?.state} round ${v?.round} hearts ${v?.hearts} card ${card}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  fps ${r.fps.toFixed(1)}, longest ${Math.round(r.worst)} ms; errors: ${err.length ? [...new Set(err)].slice(0, 5).join(' | ') : 'none'}`);
await b.close(); if (err.length) process.exitCode = 1;
