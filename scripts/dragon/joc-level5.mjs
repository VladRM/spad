/**
 * The older game of ball of level 5 in the real game (joc.html?level=5&minge=1; the level itself: scripts/pod/joc-level5.mjs). node scripts/dragon/joc-level5.mjs win|lose|walk [--shots dir]      exit code 1: something is wrong
 *   win: a keyboard player from phase 3 to the last card, the victory must be kept    lose: nobody plays, then one more round, in the same phase
 *   walk: map, story, pause, over to level 4 and back, the demo, the first version (?clasic=1)
 * The three do not depend on each other and may run at the same time.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
import { keysPlayer } from './player.mjs';
const what = process.argv[2] ?? 'walk', i = process.argv.indexOf('--shots'), dir = i < 0 ? '' : process.argv[i + 1], base = process.env.JOC ?? 'http://127.0.0.1:5240/joc.html', err = []; let bad = 0;
if (dir) mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => m.type() === 'error' && err.push(m.text().slice(0, 300)));
const say = (ok, text, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', text, more); };
const now = () => p.evaluate(() => { const j = window.__joc, v = j?.view; return { part: j?.part, screen: j?.screen, state: v?.state, phase: v?.phase, hearts: v?.hero?.hearts, fps: j?.fps, stats: v?.stats }; });
const until = async (text, test, ms = 20000) => { const end = Date.now() + ms; let s; do { s = await now(); if (test(s)) { say(true, text, JSON.stringify(s)); await shot(text); return true; } await p.waitForTimeout(100); } while (Date.now() < end); say(false, text, JSON.stringify(s)); await shot(`BAD ${text}`); return false; };
const shot = async (n) => { if (dir && (await now()).screen) await p.waitForTimeout(1200); if (dir) await p.screenshot({ path: `${dir}/${what}-${n.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 80 }); };
const playing = (s) => s.part === 'ball' && s.state === 'play' && !s.screen, open = (query) => p.goto(`${base}?lang=ro&${query}`);
const kept = () => p.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('cavaler.joc')).map(([, v]) => v).join(' '));

if (what === 'win') {
  await open('level=5&minge=1&mode=mouse&auto=1&phase=2&seed=4');
  if (await until('playing', playing)) { await p.evaluate(keysPlayer, { delay: 60, page: '__joc' }); await until('won card', (s) => s.screen === 'won', 100000); const k = await kept(); say(k.includes('"dragon"'), 'victory kept', k); }
} else if (what === 'lose') {
  await open('level=5&minge=1&mode=mouse&auto=1&seed=4&body=0'); await until('playing', playing);
  if (await until('lost card', (s) => s.screen === 'lost', 100000)) { await p.keyboard.press('Enter'); await until('one more round', (s) => playing(s) && s.hearts === 5); }
  say(!(await kept()).includes('"dragon"'), 'no victory kept');
} else {
  const pick = async (n) => { await p.locator('.j-map button, .j-cover button').filter({ hasText: n }).first().click(); };
  await open('level=5&minge=1&mode=mouse'); await until('story', (s) => s.part === 'ball' && s.screen === 'story');
  await p.keyboard.press('Enter'); await until('playing', playing);
  await p.keyboard.press('Escape'); await until('pause', (s) => s.screen === 'pause');
  await p.locator('button', { hasText: 'hart' }).first().click(); await until('map', (s) => s.screen === 'map');
  await open('minge=1&level=4&mode=mouse&rewards=all'); await until('level 4 still begins with the road', (s) => s.part === 'road' && s.screen === 'story');
  await p.keyboard.press('Escape'); await until('map from level 4', (s) => s.screen === 'map');
  await pick('Dragonul Soarelui'); await until('from the map to level 5', (s) => s.part === 'ball' && s.screen === 'story');
  await p.keyboard.press('Escape'); await until('map again', (s) => s.screen === 'map');
  await pick('Scorpion'); await until('back to level 4', (s) => s.part === 'road' && s.screen === 'story');
  await open('level=5&minge=1&mode=demo&auto=1&seed=4'); await until('demo', playing); await p.waitForTimeout(4000); const s = await now(); say(s.fps >= 50, 'frames a second', s.fps); await shot('demo later');
  await open('level=5&minge=1&mode=demo&auto=1&clasic=1'); await until('first version', (x) => x.part === null && !!x.state && !x.screen);
}
say(!err.length, 'page errors', [...new Set(err)].slice(0, 5).join(' | ')); await b.close(); process.exitCode = bad ? 1 : 0;
