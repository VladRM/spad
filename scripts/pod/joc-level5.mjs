/**
 * Level 5 in the real game (joc.html): the bridge, then the dragon. node scripts/pod/joc-level5.mjs way|win|walk [--shots dir]      exit code 1: something is wrong
 *   way: the demo player from the last stretch of the bridge through the gate into the fight    win: the last phase of the dragon, played by the bot in the place of a person: the victory must be kept
 *   walk: map, story, pause, level 4 and back, straight to the dragon, the older game of ball
 * The three do not depend on each other and may run at the same time.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const what = process.argv[2] ?? 'walk', i = process.argv.indexOf('--shots'), dir = i < 0 ? '' : process.argv[i + 1], base = process.env.JOC ?? 'http://127.0.0.1:5240/joc.html', err = []; let bad = 0;
if (dir) mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(6000);
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning' && /stand-in/.test(m.text())) && err.push(m.text().slice(0, 300)));
const say = (ok, text, more = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', text, more); };
const now = () => p.evaluate(() => { const j = window.__joc, v = j?.view; return { part: j?.part, screen: j?.screen, state: v?.state, stretch: v?.part, at: v?.at, phase: v?.phase, hearts: v?.hero?.hearts, fps: j?.fps }; }).catch(() => ({}));
const shot = async (n) => { if (dir) await p.screenshot({ path: `${dir}/${what}-${n.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 80 }); };
const until = async (text, test, ms = 25000) => { const end = Date.now() + ms; let s; do { s = await now(); if (test(s)) { say(true, text, JSON.stringify(s)); if (s.screen) await p.waitForTimeout(900); await shot(text); return true; } await p.waitForTimeout(100); } while (Date.now() < end); say(false, text, JSON.stringify(s)); await shot(`bad ${text}`); return false; };
const open = (query) => p.goto(`${base}?lang=ro&${query}`), on = (part) => (s) => s.part === part && !s.screen && (s.state === 'play' || s.state === 'fight' || s.state === 'intro'), kept = () => p.evaluate(() => localStorage.getItem('cavaler.joc.v1'));

if (what === 'way') {
  await open('level=5&mode=demo&auto=1&phase=2&seed=4'); await until('the great bridge', on('bridge'));
  if (await until('the last mini-arena', (s) => s.at === 'fight', 90000) && await until('the gate', (s) => s.at === 'gate', 60000)) {
    for (let n = 0; n < 6; n++) { await p.waitForTimeout(500); await shot(`light ${n}`); }
    if (await until('the dragon, without a card', on('dawn'), 15000)) { await p.waitForTimeout(5000); const s = await now(); say(s.fps >= 50, 'frames a second', s.fps); await shot('the fight'); }
  }
} else if (what === 'win') {
  await open('level=5&mode=mouse'); await p.evaluate(async () => { const { DawnGame } = await import('/src/zori/game.ts'), { DawnBot, GOOD } = await import('/src/zori/bot.ts'), old = DawnGame.prototype.begin; DawnGame.prototype.begin = function (o) { const bot = new DawnBot({ seed: 4, skill: GOOD }); Object.defineProperty(bot, 'kind', { value: 'keys' }); old.call(this, { ...o, input: bot, part: 2 }); }; localStorage.setItem('cavaler.joc.v1', '{"version":1,"won":{},"bridge":true}'); });
  await p.keyboard.press('Escape'); await until('map', (s) => s.screen === 'map'); await p.locator('.j-map button, .j-cover button').filter({ hasText: 'Dragonul' }).first().click(); await until('story', (s) => s.part === 'bridge' && s.screen === 'story');
  await p.locator('button', { hasText: 'Direct la dragon' }).click();
  if (await until('straight to the dragon', on('dawn')) && await until('the last card', (s) => s.screen === 'won', 100000)) { const k = await kept(); say(k.includes('"dragon":{"stars"') && k.includes('"bridge":true'), 'victory kept', k); }
} else {
  const pick = async (n) => { await p.locator('.j-map button, .j-cover button').filter({ hasText: n }).first().click(); };
  await open('level=5&mode=mouse'); await until('story', (s) => s.part === 'bridge' && s.screen === 'story'); say(!(await p.locator('button', { hasText: 'Direct la dragon' }).count()), 'no short cut before the bridge was run once');
  await p.keyboard.press('Enter'); await until('on the bridge', on('bridge')); await p.waitForTimeout(1500);
  await p.keyboard.press('Escape'); await until('pause', (s) => s.screen === 'pause');
  await p.locator('button', { hasText: 'hart' }).first().click(); await until('map', (s) => s.screen === 'map');
  await pick('Scorpion'); await until('level 4 begins with its own road', (s) => s.part === 'road' && s.screen === 'story');
  await p.keyboard.press('Escape'); await until('map again', (s) => s.screen === 'map');
  await pick('Dragonul'); await until('back to level 5', (s) => s.part === 'bridge' && s.screen === 'story');
  await open('level=5&mode=demo&auto=1&boss=1&seed=4'); await until('boss=1', on('dawn'));
  await open('level=5&mode=demo&auto=1&boss=1&vechi=1&seed=4'); await until('the older fight', on('sun'));
  await open('level=5&mode=demo&auto=1&minge=1&seed=4'); await until('the older game of ball', on('ball'));
  await open('level=5&mode=demo&auto=1&clasic=1'); await until('first version', (s) => s.part === null && !!s.state && !s.screen);
}
say(!err.length, 'page errors', [...new Set(err)].slice(0, 5).join(' | ')); await b.close(); process.exitCode = bad ? 1 : 0;
