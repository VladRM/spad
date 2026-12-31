/**
 * Plays level 1 (manechin.html) in a real page. node scripts/manechin/play.mjs [--how demo|keys] [--part 0..2] [--only] [--seed n] [--skill good|kid|slow] [--body] [--click] [--hand left] [--for 150] [--retry] [--shots dir] [--every ms] [--size 1280x720] [--lang ro|en]
 *   --cards  with --shots: also the menu, the story, the pause, the lost and the won card      --moments [warn,pass,tear,...]  with --shots: a short row of pictures at every such event, instead of one every so often
 * keys: real keyboard: it reads from window.__manechin.view what comes and presses W, S, A/D and J. --click: strikes with the mouse.
 * Prints how it ended, stats, events, fps, draw calls, time of the graphics card, errors. Exit code 1: errors in the page, or it did not end well.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const how = o.how ?? 'demo', dir = o.shots, wait = (ms) => new Promise((r) => setTimeout(r, ms)), [width, height] = String(o.size ?? '1280x720').split('x').map(Number), mode = how === 'keys' ? 'mouse' : 'demo';
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width, height } }), err = [];
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 500))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('AudioContext') && err.push(m.text().slice(0, 700)));
const q = new URLSearchParams({ seed: o.seed ?? 4, skill: o.skill ?? 'good', lang: o.lang ?? 'ro' }); for (const k of ['part', 'only', 'body', 'hand']) if (o[k] !== undefined) q.set(k, o[k] === true ? '1' : o[k]);
const page = process.env.MANECHIN ?? 'http://127.0.0.1:5240/manechin.html', fail = async (why) => { console.log(`${why}; errors: ${[...new Set(err)].slice(0, 8).join(' | ') || 'none'}`); await b.close(); process.exit(1); }, built = () => p.waitForFunction(() => window.__manechin?.info.ready, null, { timeout: 60000 }).catch(() => fail('the page was not ready in 60 s'));
if (dir) mkdirSync(dir, { recursive: true });
const shot = (name) => p.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 85 }).catch(() => {});
if (dir && o.cards) {
  await p.goto(`${page}?${q}`); await built(); await wait(900); await shot('card-1-menu');
  await p.goto(`${page}?${q}&mode=mouse`); await built(); await wait(900); await shot('card-2-story'); await p.keyboard.press('Enter'); await wait(1500); await p.keyboard.press('Escape'); await wait(600); await shot('card-3-pause');
}
await p.goto(`${page}?${q}&mode=${mode}&auto=1`); if (how === 'keys') await p.mouse.move(width / 2, height / 2);
await p.waitForFunction(() => window.__manechin?.view, null, { timeout: 60000 }).catch(() => fail('it did not begin in 60 s'));
if (typeof o.moments === 'string') await p.evaluate((x) => { window.__want = x; }, o.moments);
const end = Date.now() + Number(o.for ?? 150) * 1000; let n = 0, v = null, card = null, overAt = 0, calls = 0, gpu = 0, tries = 0, run = true, struck = 0, up = false, seen = 0;
const shots = (async () => { while (dir && run) { const t = Date.now(); if (!o.moments) await shot(String(n++).padStart(3, '0')); else { const e = await p.evaluate((s) => { const all = window.__manechin.events; const i = all.findIndex((e) => e.at > s && (s0 => s0 ? s0.split(',') : ['warn', 'pass', 'stuck', 'tear', 'junk', 'crack', 'stop', 'friend', 'hurt'])(window.__want).includes(e.type)); return i < 0 ? null : { type: all[i].type, at: all[i].at }; }, seen).catch(() => null); if (e) { for (let i = 0; i < 4; i++) await shot(`${String(n).padStart(3, '0')}-${e.type}-${i}`); n++; seen = await p.evaluate(() => window.__manechin.events.at(-1)?.at ?? 0).catch(() => seen); } } await wait(Math.max(5, (o.moments ? 15 : Number(o.every ?? 1000)) - (Date.now() - t))); } })();
/** In the page: what comes, and whether to strike. */
const look = () => { const d = window.__manechin, v = d.view, out = { card: d.card, calls: d.cost?.calls ?? 0, gpu: d.cost?.gpu ?? 0 }; if (!v) return out; const a = v.arms.filter((x) => x.act === 'warn' || x.act === 'sweep' && x.left > 0).sort((p, q) => p.left - q.left)[0], p = v.piston.act === 'warn' ? v.piston : null, first = p && (!a || p.left < a.left); return { ...out, v: { state: v.state, scene: v.scene, part: v.part, progress: v.progress, hearts: v.hero.hearts, stats: { ...v.stats }, ask: first ? 'piston' : a?.ask ?? null, left: first ? p.left : a?.left ?? 9, x: v.piston.x, chance: !!v.chance } }; };
let asked = '', wasLeft = 0;
while (Date.now() < end) {
  const s = await p.evaluate(look).catch(() => ({})); v = s.v ?? v; card = s.card ?? null; calls = Math.max(calls, s.calls ?? 0); gpu = Math.max(gpu, s.gpu ?? 0);
  if (card === 'lost' && o.retry && tries < 5) { tries++; await wait(500); await p.keyboard.press('Enter'); await wait(300); continue; }
  if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 1500) break; } else overAt = 0;
  if (how === 'keys' && s.v?.state === 'play') {
    const t = Date.now(), { ask, left, x, chance } = s.v, key = ask ?? ''; if (key !== asked || left > wasLeft + 0.2) { asked = key; up = false; } wasLeft = left;
    if (ask && !up && left < 0.7) { up = true; if (ask === 'low') await p.keyboard.press('KeyW'); else if (ask === 'piston') await p.keyboard.press(x > 0 ? 'KeyA' : 'KeyD', { delay: 60 }); else { await p.keyboard.down('KeyS'); setTimeout(() => p.keyboard.up('KeyS').catch(() => {}), left * 1000 + 260); } }
    else if (chance && t - struck > 420) { struck = t; if (o.click) await p.mouse.click(width / 2, height / 2); else await p.keyboard.press('KeyJ'); }
  }
  await wait(16);
}
run = false; if (how === 'keys') await p.keyboard.up('KeyS'); await shots; if (dir) await shot('end');
const r = await p.evaluate(() => { const c = {}; for (const e of window.__manechin.events) c[e.type] = (c[e.type] ?? 0) + 1; const all = window.__manechin.frames, f = all.slice(30).sort((a, b) => a - b); let t = 0; const slow = []; all.forEach((x, i) => { t += x; if (i >= 30 && x > 30 && slow.length < 12) slow.push(`${Math.round(x)}@${(t / 1000).toFixed(1)}s`); }); return { c, slow, fps: 1000 / f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], worst: f.at(-1) }; });
if (dir && o.cards) { if (!(await p.evaluate(() => window.__manechin.view))) { await p.evaluate(() => window.__manechin.start('demo', { part: 1 })); await wait(1500); } for (const k of ['lost', 'won']) { await p.evaluate((k) => window.__manechin.end(k), k); await wait(700); await shot(`card-${k === 'lost' ? 4 : 5}-${k}`); } }
console.log(`${how}: ${v?.state ?? 'never began'}, part ${(v?.part ?? 0) + 1} ${v?.scene} at ${Math.round((v?.progress ?? 0) * 100)}%, hearts ${v?.hearts}, card ${card}, tries ${tries + 1}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  fps ${r.fps?.toFixed(1)}, 99% ${r.p99?.toFixed(1)} ms, longest ${Math.round(r.worst ?? 0)} ms, over 30 ms: ${r.slow.join(' ') || 'none'}, draw calls up to ${calls}, gpu up to ${gpu.toFixed(1)} ms; errors: ${err.length ? [...new Set(err)].slice(0, 6).join(' | ') : 'none'}`);
await b.close(); if (err.length || (v?.state !== 'won' && card !== 'won')) process.exitCode = 1;
