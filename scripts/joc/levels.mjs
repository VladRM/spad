/**
 * Levels 1 to 3 in the real game (joc.html). node scripts/joc/levels.mjs 1|2|3|3a [--shots dir]      exit code 1: something is wrong
 *   map, story, first keys, pause and back, the lost card and trying again, the victory of a player (kept, and on to the next level), the demo, the first version (?clasic=1)
 * 3 is the fight with the beetle, 3a the road before it, up to the seam between them.
 * The four do not depend on each other and may run at the same time.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const which = process.argv[2] ?? '1', n = parseInt(which), i = process.argv.indexOf('--shots'), dir = i < 0 ? '' : process.argv[i + 1], base = process.env.JOC ?? 'http://127.0.0.1:5240/joc.html', err = []; let bad = 0;
const L = { 1: { part: 'wild', id: 'dummy', game: ['manechin', 'DummyGame', 'DummyBot'], key: 'KeyJ' }, 2: { part: 'slide', id: 'crab', game: ['tobogan', 'SlideGame', 'SlideBot'], key: 'KeyD' }, 3: { part: 'ram', id: 'beetle', game: ['carabus', 'BeetleGame', 'BeetleBot'], key: 'KeyA', more: '&boss=1' }, '3a': { part: 'stone', id: 'beetle', game: ['punte', 'BridgeGame', 'BridgeBot'], key: 'KeyJ', seam: 'ram' } }, l = L[which], next = { 1: 'slide', 2: 'stone', 3: 'boss' /* because of &boss=1; without it 'road' */ }[n];
if (dir) mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(6000);
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => m.type() === 'error' && err.push(m.text().slice(0, 300)));
const say = (ok, text, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', n, text, more); };
const now = () => p.evaluate(() => { const j = window.__joc, v = j?.view; return { part: j?.part, screen: j?.screen, state: v?.state, at: v?.part, hearts: v?.hero?.hearts ?? v?.hearts, t: v?.t, fps: j?.fps }; }).catch(() => ({}));
const shot = async (x) => { if (dir) await p.screenshot({ path: `${dir}/${n}-${x.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 80 }); };
const until = async (text, test, ms = 25000) => { const end = Date.now() + ms; let s; do { s = await now(); if (test(s)) { say(true, text, JSON.stringify(s)); if (s.screen) await p.waitForTimeout(900); await shot(text); return true; } await p.waitForTimeout(100); } while (Date.now() < end); say(false, text, JSON.stringify(s)); await shot(`bad ${text}`); return false; };
const open = (query) => p.goto(`${base}?lang=ro&${query}${l.more ?? ''}`), playing = (s) => s.part === l.part && !s.screen && !!s.state && !['won', 'lost'].includes(s.state), kept = () => p.evaluate(() => localStorage.getItem('cavaler.joc.v1'));
/** A player without hands (`good` false), or the bot in the place of a person, from the last part on. */
const seat = (good) => p.evaluate(async ([[dirName, game, bot], good]) => {
  const { [game]: G } = await import(`/src/${dirName}/game.ts`), { [bot]: B, GOOD } = await import(`/src/${dirName}/bot.ts`), old = window.__begin ??= G.prototype.begin;
  G.prototype.begin = function (o) { const x = good ? new B({ seed: 4, skill: GOOD }) : { start: async () => {}, stop() {}, poll: () => [] }; Object.defineProperty(x, 'kind', { value: 'keys' }); old.call(this, { ...o, input: x, part: 2 }); };
}, [l.game, good]);

await open('mode=mouse'); await until('map', (s) => s.screen === 'map');
await p.evaluate(() => localStorage.setItem('cavaler.joc.v1', '{"version":1,"won":{"dummy":{"stars":1},"crab":{"stars":1}}}')); await open(`level=${n}&mode=mouse`);
if (await until('story', (s) => s.part === l.part && s.screen === 'story')) {
  await p.locator('.k-main:visible, button.j-main:visible, button:visible').first().focus().catch(() => {}); await p.keyboard.press('Enter');
  if (!await until('playing', playing)) { console.log(await p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => `${x.className}: ${x.textContent}`))); }
  else { await p.waitForTimeout(2500); for (let k = 0; k < 4; k++) { await p.keyboard.press(l.key); await p.waitForTimeout(500); } await shot('keys'); await p.keyboard.press('Escape'); await until('pause', (s) => s.screen === 'pause'); await p.keyboard.press('Escape'); await p.waitForTimeout(400); if ((await now()).screen === 'pause') await p.locator('button:visible').first().click(); await until('goes on', playing); }
}
await open(`level=${n}&mode=mouse`); await until('story again', (s) => s.screen === 'story'); await seat(false); await p.keyboard.press('Enter');
if (n === 1) { await until('idle: time waits for him', playing); await p.waitForTimeout(20000); const s = await now(); say(playing(s) && s.hearts === 5, 'still waiting after 20 s, no heart lost', JSON.stringify(s)); }
else if (l.seam) await until('idle waits at the ring and does not fall', (s) => s.state === 'play' && s.hearts < 5 && s.at === 2, 60000);
else if (await until('idle loses', (s) => s.screen === 'lost', 120000)) { await p.keyboard.press('Enter'); await until('tries again', playing); }
await open(`level=${n}&mode=mouse`); await until('story, third time', (s) => s.screen === 'story'); await seat(true); await p.keyboard.press('Enter');
if (l.seam) { const begun = Date.now(); if (await until('the fight goes on', (s) => s.part === l.seam && !s.screen && !!s.state, 150000)) { say(true, 'seconds', (Date.now() - begun) / 1000); for (let k = 0; k < 6; k++) { await shot(`seam ${k}`); await p.waitForTimeout(150); } } }
else if (await until('victory', (s) => s.screen === 'won', 150000)) { const k = await kept(); say(k.includes(`"${l.id}":{"stars"`), 'victory kept', k); await p.keyboard.press('Enter'); await until('the next level', (s) => s.part === next && s.screen === 'story'); }
await open(`level=${n}&mode=demo&auto=1&seed=4`); if (await until('demo', playing)) { await p.waitForTimeout(5000); const s = await now(); say(s.fps >= 50, 'frames a second', s.fps); await shot('demo'); }
await open(`level=${n}&mode=demo&auto=1&clasic=1`); await until('first version', (s) => s.part === null && !!s.state && !s.screen);
say(!err.length, 'no errors', err.slice(0, 5).join('\n')); await b.close(); process.exit(bad ? 1 : 0);
