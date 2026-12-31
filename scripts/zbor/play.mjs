/**
 * Plays the flight (zbor.html) in a real page. node scripts/zbor/play.mjs [--how demo|keys] [--part 0..2] [--only] [--seed n] [--skill good|kid|slow] [--body] [--for 150] [--retry] [--shots dir] [--every ms] [--size 1280x720] [--lang ro|en]
 *   --cards  with --shots: first a picture of the menu, the story and the pause card, and at the end of the lost and the won card (their numbers are those of the moment)
 *   --retry  goes on after losing (at most 5 times)
 * keys: real keyboard and mouse. A simple pilot reads window.__zbor.view: it flies to the next opening, away from blocks and from the jet, else to the sparks; clicks when a slash would hit something, cuts chains across, holds E when the sword is full.
 * Prints how it ended, the chapters reached, stats, events, fps, draw calls, time of the graphics card, errors. Exit code 1: errors in the page.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const how = o.how ?? 'demo', dir = o.shots, wait = (ms) => new Promise((r) => setTimeout(r, ms)), [width, height] = String(o.size ?? '1280x720').split('x').map(Number), mode = how === 'keys' ? 'mouse' : 'demo';
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width, height } }), err = [];
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('AudioContext') && err.push(m.text().slice(0, 300)));
const q = new URLSearchParams({ seed: o.seed ?? 4, skill: o.skill ?? 'good', lang: o.lang ?? 'ro' }); for (const k of ['part', 'only', 'body']) if (o[k] !== undefined) q.set(k, o[k] === true ? '1' : o[k]);
const page = process.env.ZBOR ?? 'http://127.0.0.1:5240/zbor.html', fail = async (why) => { console.log(`${why}; errors: ${[...new Set(err)].slice(0, 8).join(' | ') || 'none'}`); await b.close(); process.exit(1); }, built = () => p.waitForFunction(() => window.__zbor?.info.ready, null, { timeout: 60000 }).catch(() => fail('the page was not ready in 60 s'));
if (dir) mkdirSync(dir, { recursive: true });
const shot = (name) => p.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 85 }).catch(() => {});
if (dir && o.cards) {
  await p.goto(`${page}?${q}`); await built(); await wait(900); await shot('card-1-menu');
  await p.goto(`${page}?${q}&mode=mouse`); await built(); await wait(900); await shot('card-2-story');
  await p.keyboard.press('Enter'); await wait(1500); await p.keyboard.press('Escape'); await wait(600); await shot('card-3-pause');
}
await p.goto(`${page}?${q}&mode=${mode}&auto=1`);
if (how === 'keys') await p.mouse.move(width / 2, height / 2); // as a person who clicked in the menu: the first pointer on a page costs Chrome 20-50 ms once, not while playing
await p.waitForFunction(() => window.__zbor?.view, null, { timeout: 60000 }).catch(() => fail('the flight did not begin in 60 s'));
const end = Date.now() + Number(o.for ?? 150) * 1000, reached = new Set(), down = new Set(); let n = 0, v = null, card = null, overAt = 0, calls = 0, gpu = 0, tries = 0, run = true, struck = 0, beat = 0, rayAt = 0;
/** Pictures run beside the keys, so that they do not make the player late. */
const shots = (async () => { while (dir && run) { const t = Date.now(); await shot(String(n++).padStart(3, '0')); await wait(Math.max(5, Number(o.every ?? 1000) - (Date.now() - t))); } })();
const hold = async (k, on) => { if (on !== down.has(k)) { on ? down.add(k) : down.delete(k); await (on ? p.keyboard.down(k) : p.keyboard.up(k)); } };
const loose = async () => { for (const k of [...down]) await hold(k, false); };

/** In the page: where to fly now. Right on the screen is -x. */
const look = () => {
  const d = window.__zbor, v = d.view, out = { card: d.card, calls: d.cost?.calls ?? 0, gpu: d.cost?.gpu ?? 0 }; if (!v) return out;
  const f = v.flyer, ahead = (z) => z - f.z; let x = null, y = null, why = '';
  const near = v.blocks.filter((b) => ahead(b.z + b.hz) > -1 && ahead(b.z) < f.speed * 1.5).sort((a, b) => a.z - b.z), free = (x, y) => near.every((b) => b.kind === 'arch' || Math.abs(x - b.x) > b.hx + 1 || Math.abs(y - b.y) > b.hy + 0.9);
  // the tower: through the middle of the molten hole; past what turns, where it will not be when he is there
  const next = v.blocks.filter((b) => ['floor', 'arm', 'gear', 'tail'].includes(b.kind) && ahead(b.z) > -0.5 && ahead(b.z) < f.speed * 1.6).sort((a, b) => a.z - b.z)[0];
  if (next?.kind === 'floor') { x = next.x; y = next.y < -2 ? next.y : null; why = 'floor'; }
  else if (next) {
    const group = v.blocks.filter((b) => Math.abs(b.z - next.z) < 3 && b.kind !== 'floor'), t = ahead(next.z) / f.speed, room = (x) => Math.min(...group.map((b) => { const rx = x - b.x, ry = f.y - b.y, a = ((b.turn ?? 0) + (b.spin ?? 0) * t) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return b.kind === 'gear' ? Math.hypot(rx, ry) - b.hx - 0.5 : Math.max(Math.abs(-rx * c + ry * n) - b.hx, Math.abs(rx * n + ry * c) - b.hy) - 0.5; }));
    let best = -1e9; for (let q = -7; q <= 7; q += 0.5) { const k = Math.min(1.6, room(q)) * 4 - Math.abs(q - f.x) * 0.4; if (k > best) { best = k; x = q; } } why = 'wheel';
  }
  if (!next) for (const b of near) {
    if (b.kind === 'arch') { x = b.x; y = b.y; why = 'arch'; break; }
    if (Math.abs(f.x - b.x) > b.hx + 1.3 || Math.abs(f.y - b.y) > b.hy + 1.1) continue;
    const ways = [[b.x - b.hx - 1.8, f.y], [b.x + b.hx + 1.8, f.y], [f.x, b.y - b.hy - 1.6], [f.x, b.y + b.hy + 1.6]].filter(([x, y]) => Math.abs(x) < 8.6 && y > -4.4 && y < 4.6).map((w) => [...w, Math.hypot(w[0] - f.x, (w[1] - f.y) * 1.6) + (free(w[0], w[1]) ? 0 : 20)]).sort((a, b) => a[2] - b[2]);
    if (ways[0]) { [x, y] = ways[0]; why = b.kind; } break;
  }
  if (why !== 'arch' && why !== 'floor' && v.beam && v.beam.k > 0.25) { const a = v.beam.degrees * Math.PI / 180, ax = Math.sin(a), ay = Math.cos(a), off = (f.x - v.beam.x) * ax + (f.y - v.beam.y) * ay; if (Math.abs(off) < v.beam.half + 1.4) { const s = (off < 0 ? -1 : 1) * (v.beam.half + 2.2); let nx = v.beam.x + ax * s, ny = v.beam.y + ay * s; if (Math.abs(ay) < 0.5) ny = f.y; if (Math.abs(ax) < 0.5) nx = f.x; if (Math.abs(nx) > 8.6 || ny > 4.6 || ny < -4.4) { nx = v.beam.x - ax * s; ny = v.beam.y - ay * s; } x = nx; y = ny; why = 'beam'; } }
  if (x === null && v.chapter === 2 && v.stretch === 'dive') { x = 0; y = -4; why = 'sun'; }
  if (x === null && v.stretch !== 'rise') { const s = v.sparks.filter((s) => !s.got && ahead(s.z) > 3 && ahead(s.z) < 34).sort((a, b) => a.z - b.z)[0]; if (s) { x = s.x; y = s.y; why = 'spark'; } }
  const hot = v.chains.find((c) => c.hot > 0 && c.hp), ball = v.balls.some((b) => !b.back && ahead(b.z) > 0 && ahead(b.z) < 24);
  return { ...out, v: { state: v.state, chapter: v.chapter, progress: v.progress, light: v.light, ray: f.ray, scene: v.scene, hint: v.hint, hearts: f.hearts, mates: v.mates.filter((m) => m.state !== 'lost').length, dx: x === null ? 0 : f.x - x, dy: y === null ? -f.y * 0 : y, y: f.y, why, aim: v.aim?.kind ?? (ball ? 'ball' : null), degrees: hot && v.aim?.kind === 'chain' ? hot.degrees : null, sun: v.stretch === 'dive' && v.sun.state === 'falling' && v.sun.z - f.z < 14, stats: { ...v.stats } } };
};
while (Date.now() < end) {
  const s = await p.evaluate(look).catch(() => ({})); v = s.v ?? v; card = s.card ?? null; calls = Math.max(calls, s.calls ?? 0); gpu = Math.max(gpu, s.gpu ?? 0); if (s.v) reached.add(s.v.chapter);
  if (card === 'lost' && o.retry && tries < 5) { await loose(); tries++; await wait(500); await p.keyboard.press('Enter'); await wait(300); continue; }
  if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 900) break; } else overAt = 0;
  if (how === 'keys' && s.v?.state === 'play') {
    const { dx, dy, y, aim, degrees, light, sun, hint, ray } = s.v, t = Date.now();
    await hold('KeyD', dx > 0.7); await hold('KeyA', dx < -0.7);
    await hold('KeyS', dy < -1.4 && y > dy - 0.4); if (dy > 1.5 && y < dy - 0.8 && t - beat > 620) { beat = t; await p.keyboard.press('Space'); }
    if (sun || hint === 'raise' || (light >= 0.99 && !ray)) { if (!down.has('KeyE') && t - rayAt > 900) { rayAt = t; await hold('KeyE', true); } } if (down.has('KeyE') && t - rayAt > (sun ? 2500 : 650)) { rayAt = t; await hold('KeyE', false); }
    else if (aim && !down.has('KeyE') && t - struck > 330) {
      struck = t;
      if (degrees === null) await p.mouse.click(width / 2, height / 2);
      else { const a = (degrees + 90) * Math.PI / 180, c = Math.cos(a) * 70, q = -Math.sin(a) * 70; await p.mouse.move(width / 2 - c, height / 2 - q); await p.mouse.down(); await p.mouse.move(width / 2 + c, height / 2 + q, { steps: 2 }); await p.mouse.up(); }
    }
  } else if (down.size) await loose();
  await wait(25);
}
run = false; await loose(); await shots; if (dir) await shot('end');
const r = await p.evaluate(() => { const c = {}; for (const e of window.__zbor.events) { const k = e.type + (e.type === 'hurt' ? `:${e.by}` : ''); c[k] = (c[k] ?? 0) + 1; } const all = window.__zbor.frames, f = all.slice(30).sort((a, b) => a - b); let t = 0; const slow = []; all.forEach((x, i) => { t += x; if (i >= 30 && x > 30 && slow.length < 12) slow.push(`${Math.round(x)}@${(t / 1000).toFixed(1)}s`); }); return { c, slow, fps: 1000 / f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], worst: f.at(-1) }; });
if (dir && o.cards) { // the cards of the end, whatever happened
  if (!(await p.evaluate(() => window.__zbor.view))) { await p.evaluate(() => window.__zbor.start('demo', { chapter: 1 })); await wait(1500); }
  for (const k of ['lost', 'won']) { await p.evaluate((k) => window.__zbor.end(k), k); await wait(700); await shot(`card-${k === 'lost' ? 4 : 5}-${k}`); }
}
console.log(`${how}: ${v?.state ?? 'never began'}, chapters ${[...reached].map((x) => x + 1).join(' ')}, at ${Math.round((v?.progress ?? 0) * 100)}% of chapter ${(v?.chapter ?? 0) + 1}, hearts ${v?.hearts}, flock ${v?.mates}, card ${card}, tries ${tries + 1}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  fps ${r.fps?.toFixed(1)}, 99% ${r.p99?.toFixed(1)} ms, longest ${Math.round(r.worst ?? 0)} ms, over 30 ms: ${r.slow.join(' ') || 'none'}, draw calls up to ${calls}, gpu up to ${gpu.toFixed(1)} ms; errors: ${err.length ? [...new Set(err)].slice(0, 6).join(' | ') : 'none'}`);
await b.close(); if (err.length) process.exitCode = 1;
