/**
 * Plays the fight of the eclipse (eclipsa.html) in a real page. node scripts/eclipsa/play.mjs [--how demo|keys] [--act 0..3] [--only] [--seed n] [--skill good|kid|slow] [--body] [--for 150] [--retry] [--shots dir] [--every ms] [--size 1280x720] [--lang ro|en]
 *   --cards  with --shots: first a picture of the menu, the story and the pause card, and at the end of the lost and the won card (their numbers are those of the moment)
 *   --retry  goes on after losing (at most 5 times)
 * keys: real keyboard and mouse. A simple pilot reads window.__eclipsa.view: the pointer goes to what the rules mark as wanted (view.aim), without a mark to the nearest shadow, else the dark fire, a mirror that points nowhere or the darkest open patch;
 * he drifts below it, clicks in a clash and at a shadow, holds K under the rain and E when the sword must go up.
 * Prints how it ended, the parts reached, stats, events, fps, draw calls, time of the graphics card, errors. Exit code 1: errors in the page.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const how = o.how ?? 'demo', dir = o.shots, wait = (ms) => new Promise((r) => setTimeout(r, ms)), [width, height] = String(o.size ?? '1280x720').split('x').map(Number), mode = how === 'keys' ? 'mouse' : 'demo';
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width, height } }), err = [];
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('AudioContext') && err.push(m.text().slice(0, 300)));
const q = new URLSearchParams({ seed: o.seed ?? 4, bot: o.skill ?? 'good', lang: o.lang ?? 'ro' }); for (const k of ['act', 'only', 'body']) if (o[k] !== undefined) q.set(k, o[k] === true ? '1' : o[k]);
const page = process.env.ECLIPSA ?? 'http://127.0.0.1:5240/eclipsa.html', fail = async (why) => { console.log(`${why}; errors: ${[...new Set(err)].slice(0, 8).join(' | ') || 'none'}`); await b.close(); process.exit(1); }, built = () => p.waitForFunction(() => window.__eclipsa?.info.ready, null, { timeout: 60000 }).catch(() => fail('the page was not ready in 60 s'));
if (dir) mkdirSync(dir, { recursive: true });
const shot = (name) => p.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 85 }).catch(() => {});
if (dir && o.cards) {
  await p.goto(`${page}?${q}`); await built(); await wait(900); await shot('card-1-menu');
  await p.goto(`${page}?${q}&mode=mouse`); await built(); await wait(900); await shot('card-2-story');
  await p.keyboard.press('Enter'); await wait(1500); await p.keyboard.press('Escape'); await wait(600); await shot('card-3-pause');
}
await p.goto(`${page}?${q}&mode=${mode}&auto=1`);
if (how === 'keys') await p.mouse.move(width / 2, height / 2);
await p.waitForFunction(() => window.__eclipsa?.view, null, { timeout: 60000 }).catch(() => fail('the fight did not begin in 60 s'));
const end = Date.now() + Number(o.for ?? 150) * 1000, reached = new Set(), down = new Set(); let n = 0, v = null, card = null, overAt = 0, calls = 0, gpu = 0, tries = 0, run = true, struck = 0;
/** Pictures run beside the keys, so that they do not make the player late. */
const shots = (async () => { while (dir && run) { const t = Date.now(); await shot(String(n++).padStart(3, '0')); await wait(Math.max(5, Number(o.every ?? 1000) - (Date.now() - t))); } })();
const hold = async (k, on) => { if (on !== down.has(k)) { on ? down.add(k) : down.delete(k); await (on ? p.keyboard.down(k) : p.keyboard.up(k)); } };
const loose = async () => { for (const k of [...down]) await hold(k, false); };

/** In the page: what to point at (in pixels) and where to fly. */
const look = () => {
  const d = window.__eclipsa, v = d.view, out = { card: d.card, calls: d.cost?.calls ?? 0, gpu: d.cost?.gpu ?? 0 }; if (!v) return out;
  const f = v.hero, shade = v.shades.filter((s) => s.state === 'flying').sort((a, b) => b.near - a.near)[0], dish = v.mirrors.find((m) => m.front && m.to.kind === 'none');
  const patch = v.patches.filter((p) => p.front && !p.covered && p.lit < 1).sort((a, b) => a.lit - b.lit)[0], behind = v.dragon.mood === 'hide' ? v.mirrors.find((m) => m.front) : null;
  const aim = v.aim ?? v.clash ?? shade ?? (v.dragon.mood === 'dark' ? v.dragon : null) ?? behind ?? patch ?? dish ?? v.dragon;
  // the pointer simply goes onto it
  const spot = d.show.spots.hero, w = d.show.onPlate(aim.x, aim.y, {}), x = Math.min(innerWidth - 2, Math.max(2, w.x)), y = Math.min(innerHeight - 2, Math.max(2, w.y));
  return { ...out, v: { state: v.state, act: v.act, progress: v.progress, hint: v.hint, hearts: f.hearts, mates: f.mates, lit: v.dragon.lit, x, y, dx: Math.max(-9, Math.min(9, aim.x * 0.6)) - f.x, strike: !!v.clash || !!shade || v.hint === 'slash', shield: v.shards.length > 0 || v.hint === 'shield', raise: v.hint === 'raise', spot, stats: { ...v.stats } } };
};
while (Date.now() < end) {
  const s = await p.evaluate(look).catch(() => ({})); v = s.v ?? v; card = s.card ?? null; calls = Math.max(calls, s.calls ?? 0); gpu = Math.max(gpu, s.gpu ?? 0); if (s.v) reached.add(s.v.act);
  if (card === 'lost' && o.retry && tries < 5) { await loose(); tries++; await wait(500); await p.keyboard.press('Enter'); await wait(300); continue; }
  if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 900) break; } else overAt = 0;
  if (how === 'keys' && s.v?.state === 'play') {
    const { x, y, dx, strike, shield, raise, hint } = s.v, t = Date.now();
    await p.mouse.move(x, y, { steps: 2 });
    await hold('KeyD', dx > 1 || hint === 'right'); await hold('KeyA', dx < -1 || hint === 'left');
    await hold('KeyK', shield); await hold('KeyE', raise);
    if (strike && !shield && t - struck > 330) { struck = t; await p.keyboard.press('KeyJ'); }
  } else if (down.size) await loose();
  await wait(40);
}
run = false; await loose(); await shots; if (dir) await shot('end');
const r = await p.evaluate(() => { const c = {}; for (const e of window.__eclipsa.events) c[e.type] = (c[e.type] ?? 0) + 1; const all = window.__eclipsa.frames, f = all.slice(30).sort((a, b) => a - b); let t = 0; const slow = []; all.forEach((x, i) => { t += x; if (i >= 30 && x > 30 && slow.length < 12) slow.push(`${Math.round(x)}@${(t / 1000).toFixed(1)}s`); }); return { c, slow, fps: 1000 / f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], worst: f.at(-1) }; });
if (dir && o.cards) { // the cards of the end, whatever happened
  if (!(await p.evaluate(() => window.__eclipsa.view))) { await p.evaluate(() => window.__eclipsa.start('demo', { act: 1 })); await wait(1500); }
  for (const k of ['lost', 'won']) { await p.evaluate((k) => window.__eclipsa.end(k), k); await wait(700); await shot(`card-${k === 'lost' ? 4 : 5}-${k}`); }
}
console.log(`${how}: ${v?.state ?? 'never began'}, parts ${[...reached].map((x) => x + 1).join(' ')}, at ${Math.round((v?.progress ?? 0) * 100)}% of part ${(v?.act ?? 0) + 1}, dragon lit ${Math.round((v?.lit ?? 0) * 100)}%, hearts ${v?.hearts}, pups ${v?.mates}, card ${card}, tries ${tries + 1}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  fps ${r.fps?.toFixed(1)}, 99% ${r.p99?.toFixed(1)} ms, longest ${Math.round(r.worst ?? 0)} ms, over 30 ms: ${r.slow.join(' ') || 'none'}, draw calls up to ${calls}, gpu up to ${gpu.toFixed(1)} ms; errors: ${err.length ? [...new Set(err)].slice(0, 6).join(' | ') : 'none'}`);
await b.close(); if (err.length) process.exitCode = 1;
