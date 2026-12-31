/**
 * Plays the dance duel (dans.html) in a real page. node scripts/dans/play.mjs [--how demo|keys] [--part 0..2] [--only] [--seed n] [--skill good|kid|slow] [--body] [--for 180] [--retry] [--shots dir] [--every ms] [--from s] [--size 1280x720] [--lang ro|en] [--idle [first]] [--fidget] [--hand left]
 *   --cards  with --shots: first the menu, the story and the pause card, at the end the lost and the won card (their numbers are those of the moment)
 *   --on act:left,poc,…  with --shots: only a few pictures right after these events (type or type:move / type:flub)
 *   --retry  goes on after losing (at most 5 times);  --idle  presses nothing at all (first: only until he has lost once);  --fidget  jumps in the middle of STAI;  --hand left  a left-handed player
 * keys: real keyboard and mouse. A simple dancer in the page reads window.__dans.view: answers every lamp on its beat, stands still in STAI, strikes at the sneeze, leads with moves of his own.
 * Prints how it ended, stats, events, how far from the beat the presses fell, fps, draw calls, time of the graphics card, errors. Exit code 1: errors in the page.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const how = o.how ?? 'demo', dir = o.shots, wait = (ms) => new Promise((r) => setTimeout(r, ms)), [width, height] = String(o.size ?? '1280x720').split('x').map(Number), mode = how === 'keys' ? 'mouse' : 'demo';
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
process.on('SIGTERM', () => void b.close().then(() => process.exit(1)));
const p = await b.newPage({ viewport: { width, height } }), err = [];
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 500))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('AudioContext') && err.push(m.text().slice(0, 500)));
const q = new URLSearchParams({ seed: o.seed ?? 4, skill: o.skill ?? 'good', lang: o.lang ?? 'ro' }); for (const k of ['part', 'only', 'body', 'rewards']) if (o[k] !== undefined) q.set(k, o[k] === true ? '1' : o[k]);
const page = process.env.DANS ?? 'http://127.0.0.1:5240/dans.html', fail = async (why) => { console.log(`${why}; errors: ${[...new Set(err)].slice(0, 8).join(' | ') || 'none'}`); await b.close(); process.exit(1); }, built = () => p.waitForFunction(() => window.__dans?.info.ready, null, { timeout: 60000 }).catch(() => fail('the page was not ready in 60 s'));
if (o.hand === 'left') await p.addInitScript(() => localStorage.setItem('cavaler.players.v1', JSON.stringify({ version: 1, current: 'p1', players: { p1: { name: '', hand: 'left', mode: 'saber', profile: null, outline: 1.7, updated: 0 } } })));
if (dir) mkdirSync(dir, { recursive: true });
const shot = (name) => p.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 85 }).catch(() => {});
if (dir && o.cards) {
  await p.goto(`${page}?${q}`); await built(); await wait(900); await shot('card-1-menu');
  await p.goto(`${page}?${q}&mode=mouse`); await built(); await wait(900); await shot('card-2-story');
  await p.keyboard.press('Enter'); await wait(1500); await p.keyboard.press('Escape'); await wait(600); await shot('card-3-pause');
}
await p.goto(`${page}?${q}&mode=${mode}&auto=1`);
if (how === 'keys') await p.mouse.move(width / 2, height / 2);
await p.waitForFunction(() => window.__dans?.view, null, { timeout: 60000 }).catch(() => fail('the dance did not begin in 60 s'));
if (o.fidget) await p.evaluate(() => { window.__fidget = true; });
const began = Date.now(), end = began + Number(o.for ?? 180) * 1000, reached = new Set(), down = new Set(), KEY = { left: 'KeyA', right: 'KeyD', jump: 'Space', duck: 'KeyS', shield: 'KeyK', raise: 'KeyE' };
let n = 0, v = null, card = null, overAt = 0, calls = 0, gpu = 0, tries = 0, run = true, seen = 0, playing = false;
const want = o.on ? new Set(String(o.on).split(',')) : null;
const shots = (async () => { while (dir && run) { const t = Date.now(); if (want) { const hit = await p.evaluate((from) => { const l = window.__dans.events; return [l.length, l.slice(from).map((e) => [e.type, `${e.type}:${e.did ?? e.move ?? e.kind ?? ''}`, `${e.type}:${e.flub ?? ''}`])]; }, seen).catch(() => [seen, []]); seen = hit[0]; const m = hit[1].flat().find((x) => want.has(x)); if (m) { for (let i = 0; i < 3; i++) await shot(`${String(n).padStart(3, '0')}-${m.replace(':', '-')}-${i}`); n++; } await wait(8); } else { if (t - began > Number(o.from ?? 0) * 1000) await shot(String(n++).padStart(3, '0')); await wait(Math.max(5, Number(o.every ?? 1000) - (Date.now() - t))); } } })();
/** What the dancer wants to do and when, by the clock of the page. */
const look = () => {
  const d = window.__dans, v = d.view, out = { card: d.card, calls: d.cost?.calls ?? 0, gpu: d.cost?.gpu ?? 0 }; if (!v) return out;
  const s = v.seg, w = (window.__dancer ??= { done: new Set(), idea: 0 }), bps = v.bpm / 60, due = [], add = (id, at, move) => { if (!w.done.has(id) && at - v.beat < 0.5 * bps && at - v.beat > -0.3 * bps) { w.done.add(id); due.push({ in: Math.max(0, (at - v.beat) / bps * 1000), move }); } };
  if (v.state === 'play') {
    for (const x of [s, v.next]) if (x && x.kind !== 'lead' && x.kind !== 'hold') for (const q of x.notes) if (!(x.kind === 'freeze' && q.at === x.poc)) add(`${x.id}:${q.at}`, q.at, q.move);
    if (s.kind === 'freeze' && v.mood === 'sneeze') add(`${s.id}:poc`, Math.max(v.beat + 0.1, s.poc), 'slash');
    if (window.__fidget && s.kind === 'freeze' && v.mood === 'still') add(`${s.id}:fidget`, s.cut + 1.2, 'jump');
    const all = ['left', 'jump', 'slash', 'duck', 'right', 'raise', 'shield']; if (s.kind === 'lead') for (let i = 0; i < 4; i++) { const id = `${s.id}:${i}`; if (!w.done.has(id) && s.at + i * s.step - v.beat < 0.5 * bps) add(id, s.at + i * s.step + (i ? 0 : 0.08), all[(w.idea++ * 3 + s.id) % 7]); } if (s.kind === 'hold') add(`${s.id}:h`, s.at + 2, 'raise');
  }
  return { ...out, due, v: { state: v.state, part: v.part, pos: v.pos, beat: v.beat, time: v.time, stats: { ...v.stats } } };
};
const press = async (m) => { if (m === 'slash') { await p.mouse.click(width / 2, height / 2); return; } const k = KEY[m]; if (down.has(k)) await p.keyboard.up(k); down.add(k); await p.keyboard.down(k); setTimeout(() => { down.delete(k); void p.keyboard.up(k).catch(() => {}); }, m === 'raise' || m === 'duck' || m === 'shield' ? 170 : 90); };
while (Date.now() < end) {
  const s = await p.evaluate(look).catch(() => ({})); v = s.v ?? v; card = s.card ?? null; calls = Math.max(calls, s.calls ?? 0); gpu = Math.max(gpu, s.gpu ?? 0); if (s.v) reached.add(s.v.part); playing = s.v?.state === 'play';
  if (card === 'lost' && o.retry && tries < 5) { tries++; await wait(500); await p.keyboard.press('Enter'); await wait(300); continue; }
  if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 900) break; } else overAt = 0;
  if (how === 'keys' && !(o.idle === 'first' ? !tries : o.idle) && playing) for (const x of s.due ?? []) setTimeout(() => void press(x.move), Math.max(0, x.in - 12));
  await wait(20);
}
run = false; await shots; if (dir) await shot('end');
const r = await p.evaluate(() => { const c = {}, off = []; for (const e of window.__dans.events) { const k = e.type + (e.type === 'hit' ? `:${e.grade}` : e.type === 'act' && e.flub ? `:${e.flub}` : ''); c[k] = (c[k] ?? 0) + 1; if (e.type === 'hit' && typeof e.off === 'number') off.push(Math.abs(e.off)); } const all = window.__dans.frames, f = all.slice(30).sort((a, b) => a - b); let t = 0; const slow = []; all.forEach((x, i) => { t += x; if (i >= 30 && x > 30 && slow.length < 12) slow.push(`${Math.round(x)}@${(t / 1000).toFixed(1)}s`); }); return { c, slow, off: off.sort((a, b) => a - b), fps: 1000 / f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], worst: f.at(-1) }; });
if (dir && o.cards) { if (!(await p.evaluate(() => window.__dans.view))) { await p.evaluate(() => window.__dans.start('demo', { part: 1 })); await wait(1500); } for (const k of ['lost', 'won']) { await p.evaluate((k) => window.__dans.end(k), k); await wait(700); await shot(`card-${k === 'lost' ? 4 : 5}-${k}`); } }
console.log(`${how}: ${v?.state ?? 'never began'}, parts ${[...reached].map((x) => x + 1).join(' ')}, place ${v?.pos?.toFixed(2)}, ${v?.time?.toFixed?.(0)} s, card ${card}, tries ${tries + 1}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  off the beat (middle) ${r.off.length ? r.off[r.off.length >> 1].toFixed(3) : '-'}\n  fps ${r.fps?.toFixed(1)}, 99% ${r.p99?.toFixed(1)} ms, longest ${Math.round(r.worst ?? 0)} ms, over 30 ms: ${r.slow.join(' ') || 'none'}, draw calls up to ${calls}, gpu up to ${gpu.toFixed(1)} ms; errors: ${err.length ? [...new Set(err)].slice(0, 6).join(' | ') : 'none'}`);
await b.close(); if (err.length) process.exitCode = 1;
