/**
 * Plays the water slide (tobogan.html) in a real page. node scripts/tobogan/play.mjs [--how demo|keys] [--part 0..2] [--only] [--seed n] [--skill good|kid|slow] [--body] [--for 150] [--retry] [--shots dir] [--every ms] [--size 1280x720] [--lang ro|en]
 *   --cards  with --shots: first a picture of the menu, the story and the pause card, and at the end of the lost and the won card
 *   --retry  goes on after losing (at most 5 times)      --on type[,type]  with --shots: a picture shortly after each event of these types   --after ms[,ms]
 * keys: the real keyboard. The wits are those of the bot (src/tobogan/bot.ts, loaded into the page), but every move goes through a key: A D step, W jump, S down, K shield, J sword.
 * Prints how it ended, the parts reached, stats, events, fps, draw calls, time of the graphics card, errors. Exit code 1: errors in the page.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const how = o.how ?? 'demo', dir = o.shots, wait = (ms) => new Promise((r) => setTimeout(r, ms)), [width, height] = String(o.size ?? '1280x720').split('x').map(Number), mode = how === 'demo' ? 'demo' : 'mouse';
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width, height } }), err = [];
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('AudioContext') && err.push(m.text().slice(0, 700)));
const q = new URLSearchParams({ seed: o.seed ?? 4, skill: o.skill ?? 'good', lang: o.lang ?? 'ro' }); for (const k of ['part', 'only', 'body']) if (o[k] !== undefined) q.set(k, o[k] === true ? '1' : o[k]);
const page = process.env.TOBOGAN ?? 'http://127.0.0.1:5240/tobogan.html', fail = async (why) => { console.log(`${why}; errors: ${[...new Set(err)].slice(0, 8).join(' | ') || 'none'}`); await b.close(); process.exit(1); }, built = () => p.waitForFunction(() => window.__tobogan?.info.ready, null, { timeout: 60000 }).catch(() => fail('the page was not ready in 60 s'));
if (dir) mkdirSync(dir, { recursive: true }); const shot = (name) => p.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 85 }).catch(() => {});
if (dir && o.cards) {
  await p.goto(`${page}?${q}`); await built(); await wait(900); await shot('card-1-menu'); await p.goto(`${page}?${q}&mode=mouse`); await built(); await wait(900); await shot('card-2-story');
  await p.keyboard.press('Enter'); await wait(1500); await p.keyboard.press('Escape'); await wait(600); await shot('card-3-pause');
}
await p.goto(`${page}?${q}&mode=${mode}&auto=1`); if (mode === 'mouse') await p.mouse.move(width / 2, height / 2);
await p.waitForFunction(() => window.__tobogan?.view, null, { timeout: 60000 }).catch(() => fail('the slide did not begin in 60 s'));
const CODE = { duck: 'KeyS', shield: 'KeyK', left: 'KeyA', right: 'KeyD', jump: 'KeyW', slash: 'KeyJ' };
if (mode === 'mouse') await p.evaluate(async ([seed, skill]) => { const m = await import('/src/tobogan/bot.ts'); window.__pilot = new m.SlideBot({ seed, skill: { good: m.GOOD, kid: m.KID, slow: m.SLOW }[skill] }); window.__asks = []; const was = {}; const hold = (k, on) => { if (!!was[k] !== on) { was[k] = on; window.__asks.push([k, on]); } }; const go = () => { const v = window.__tobogan.view; if (v) for (const i of window.__pilot.poll(performance.timeOrigin + performance.now(), v)) { hold('duck', i.duck); hold('shield', i.shield); hold('left', i.move < 0); hold('right', i.move > 0); if (i.jump) window.__asks.push(['jump']); if (i.slash) window.__asks.push(['slash']); } requestAnimationFrame(go); }; go(); }, [Number(o.seed ?? 4), o.skill ?? 'good']);
const end = Date.now() + Number(o.for ?? 150) * 1000, reached = new Set(), marks = String(o.on ?? '').split(',').filter(Boolean); let n = 0, v = null, card = null, overAt = 0, calls = 0, gpu = 0, tries = 0, run = true, strokes = 0, seen = 0;
/** Pictures run beside the keys, so that they do not make the player late. */
const shots = (async () => { while (dir && run && !marks.length) { const t = Date.now(); await shot(String(n++).padStart(3, '0')); await wait(Math.max(5, Number(o.every ?? 1000) - (Date.now() - t))); } })();
const draw = async ([k, on]) => { if (on !== false) strokes++; return on === undefined ? p.keyboard.press(CODE[k]) : on ? p.keyboard.down(CODE[k]) : p.keyboard.up(CODE[k]); };
while (Date.now() < end) {
  const s = await p.evaluate(() => { const d = window.__tobogan, v = d.view, asks = window.__asks?.splice(0) ?? []; return { card: d.card, calls: d.cost?.calls ?? 0, gpu: d.cost?.gpu ?? 0, asks, events: d.events.map((e) => e.type), v: v && { state: v.state, part: v.part, progress: v.progress, hearts: v.hero.hearts, stats: { ...v.stats } } }; }).catch(() => ({}));
  v = s.v ?? v; card = s.card ?? null; calls = Math.max(calls, s.calls ?? 0); gpu = Math.max(gpu, s.gpu ?? 0); if (s.v) reached.add(s.v.part);
  if (dir && marks.length && s.events) { const fresh = s.events.slice(seen).filter((e) => marks.includes(e)); seen = s.events.length; if (fresh.length) { for (const d of String(o.after ?? '40,160').split(',').map(Number)) { await wait(d); await shot(`${String(n++).padStart(3, '0')}-${fresh[0]}`); } } }
  if (card === 'lost' && o.retry && tries < 5) { tries++; await wait(500); await p.keyboard.press('Enter'); await wait(300); continue; }
  if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 900) break; } else overAt = 0;
  for (const d of s.asks ?? []) await draw(d); await wait(12);
}
run = false; await shots; if (dir) await shot('end');
const r = await p.evaluate(() => { const c = {}; for (const e of window.__tobogan.events) { const k = e.type + (e.type === 'hurt' ? `:${e.what}` : ''); c[k] = (c[k] ?? 0) + 1; } const all = window.__tobogan.frames, f = all.slice(30).sort((a, b) => a - b); let t = 0; const slow = []; all.forEach((x, i) => { t += x; if (i >= 30 && x > 30 && slow.length < 12) slow.push(`${Math.round(x)}@${(t / 1000).toFixed(1)}s`); }); return { c, slow, fps: 1000 / f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], worst: f.at(-1), info: window.__tobogan.info }; });
if (dir && o.cards) { if (!(await p.evaluate(() => window.__tobogan.view))) { await p.evaluate(() => window.__tobogan.start('demo', { part: 1 })); await wait(1500); } for (const k of ['lost', 'won']) { await p.evaluate((k) => window.__tobogan.end(k), k); await wait(700); await shot(`card-${k === 'lost' ? 4 : 5}-${k}`); } }
console.log(`${how}: ${v?.state ?? 'never began'}, parts ${[...reached].map((x) => x + 1).join(' ')}, at ${Math.round((v?.progress ?? 0) * 100)}% of part ${(v?.part ?? 0) + 1}, hearts ${v?.hearts}, card ${card}, tries ${tries + 1}, keys pressed ${strokes}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  fps ${r.fps?.toFixed(1)}, 99% ${r.p99?.toFixed(1)} ms, longest ${Math.round(r.worst ?? 0)} ms, over 30 ms: ${r.slow.join(' ') || 'none'}, draw calls up to ${calls}, triangles ${r.info.triangles}, gpu up to ${gpu.toFixed(1)} ms, errors: ${[...new Set(err)].slice(0, 6).join('\n   ') || 'none'}`);
await b.close(); if (err.length) process.exitCode = 1;
