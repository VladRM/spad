#!/usr/bin/env node
/**
 * Plays level 4 with real key presses and mouse clicks: reads what a player sees (window.__joc.view) and answers with the keyboard. Prints the result, the longest wait between key and move, and page errors.
 *   --style novice (evades, then stays in front and swings; default) | learner (the same, after 20 s one tap to the side in every opening) | good (that tap from the start) | word (only what the word beside the hero says, once, 350 ms after it appears; then it swings)
 *   --strips dir   the first runs to a battery as a sheet of pictures each (from the frames Chromium sends: the game does not stop for them)
 *   node scripts/act/keys.mjs [--style s] [--strips dir] [--phase 0..2] [--seed n] [--lang ro|en] [--for seconds] [--idle 1 (does nothing: loses, tries again)] [--shots dir]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { chromiumPath } from '../browser.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const browser = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [], dir = arg('shots'); if (dir) mkdirSync(dir, { recursive: true });
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`${process.env.JOC ?? 'http://127.0.0.1:5240/joc.html'}?level=4&boss=1&mode=mouse&auto=1&phase=${arg('phase', 0)}&seed=${arg('seed', 5)}&lang=${arg('lang', 'ro')}`);
await page.waitForFunction(() => window.__joc?.view, null, { timeout: 30_000 });
const style = arg('style', 'novice'), sheets = arg('strips'), frames = [], marks = [], keep = sheets ? mkdtempSync(join(tmpdir(), 'keys-')) : ''; if (!['novice', 'learner', 'good', 'word'].includes(style)) { console.error('--style novice | learner | good | word'); process.exit(2); }
if (sheets) {
  const cdp = await page.context().newCDPSession(page); cdp.on('Page.screencastFrame', (f) => { void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); const p = { at: f.metadata.timestamp * 1000, data: f.data }; if (frames.push(p) > 90) frames.shift(); for (const m of marks) if (p.at < m.at + 1700) m.all.push(p); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
}
const look = () => page.evaluate(() => { const j = window.__joc, v = j.view; if (!v) return null; const h = v.hero, b = v.boss, a = b.attack;
  const near = (k) => Math.min(99, ...v.hazards.filter((x) => x.kind === k && !x.mine).map((x) => k === 'ring' ? Math.hypot(h.x - x.x, h.z - x.z) - x.r : k === 'barrel' ? (h.x - x.x) * Math.sin(x.dir) + (h.z - x.z) * Math.cos(x.dir) : Math.hypot(h.x - x.x, h.z - x.z)).filter((d) => d > -0.2));
  return { state: v.state, screen: j.screen, id: a?.id, stage: a?.stage, left: a?.left ?? 9, ring: near('ring'), barrel: near('barrel'), bolt: near('bolt'), ready: h.epic.ready, act: b.act, hero: h.act, exposed: b.exposed, way: v.phase === 1 ? (b.parts.batteryR > 0 ? 1 : -1) : Math.sin(h.theta - b.yaw) < 0 ? -1 : 1, time: v.stats.seconds, hint: v.hint, fps: j.fps, hearts: h.hearts, phase: v.phase, hp: b.hp, n: v.stats }; });
const k = page.keyboard, held = new Set(), hold = async (c, on) => { if (on !== held.has(c)) { on ? held.add(c) : held.delete(c); await (on ? k.down(c) : k.up(c)); } };
const end = Date.now() + 1000 * arg('for', 420), open = ['stuck', 'open', 'stunned'], count = { runs: 0 }; let went = false, s, blow = 0, key = '', raised = 0, side = 'KeyD', shot = 0; const seen = new Set(), fps = [];
let word = null, wordAt = 0, obeyed = false, lost = 0, meant = 0, gone = 0; const told = {};
while (Date.now() < end) {
  s = await look(); if (!s) continue; if (s.fps) fps.push(s.fps);
  if (dir && !seen.has(s.act + s.id + s.stage)) { seen.add(s.act + s.id + s.stage); await page.screenshot({ path: `${dir}/${String(shot++).padStart(3, '0')}-${s.act}-${s.id ?? ''}-${s.stage ?? ''}.jpg`, type: 'jpeg' }); }
  if (s.state === 'won' && s.screen) break; if (arg('idle')) { if (s.n.retries) break; await page.waitForTimeout(100); continue; }
  if (!open.includes(s.act)) went = false;
  if (style === 'word') {
    if (s.n.heartsLost > lost) { lost = s.n.heartsLost; if (word || Date.now() - gone < 400) meant++; }
    if (word) gone = Date.now();
    const w = s.state === 'fight' ? s.hint : null; if (w !== word) { word = w; wordAt = Date.now(); obeyed = false; if (w) told[w] = (told[w] ?? 0) + 1; }
    const act = word && Date.now() - wordAt >= 350; await hold('KeyS', act && word === 'duck'); await hold('KeyK', act && word === 'shield'); await hold('KeyE', act && (word === 'epic' || word === 'finish') && Date.now() - wordAt < 1200);
    if (act && !obeyed) { obeyed = true; if (word === 'jump') await k.press('Space'); else if (['left', 'right', 'side'].includes(word)) { await k.press(word === 'left' ? 'KeyA' : word === 'right' ? 'KeyD' : side, { delay: 60 }); side = side === 'KeyD' ? 'KeyA' : 'KeyD'; } }
    if (!word && open.includes(s.act) && Date.now() - blow > 450) { blow = Date.now(); if (!s.exposed && !went) { went = true; await k.press(s.way > 0 ? 'KeyD' : 'KeyA', { delay: 60 }); } else await k.press('KeyJ'); }
    await page.waitForTimeout(15); continue;
  }
  const danger = s.stage && s.stage !== 'after' && s.left < 0.45;
  await hold('KeyS', (s.id === 'sweep' || s.id === 'claw') && (danger || s.stage === 'hit')); await hold('KeyK', s.bolt < 5 || (s.id === 'bolt' && danger));
  if (s.ring < 1.9 || s.barrel < 2.1) { if (key !== 'jump') await k.press('Space'); key = 'jump'; }
  else if (danger && (s.id === 'stab' || s.id === 'charge')) { if (key !== 'dash') { await hold(side, false); await k.press(side, { delay: 60 }); side = side === 'KeyD' ? 'KeyA' : 'KeyD'; } key = 'dash'; }
  else if (style !== 'novice' && (style === 'good' || s.time > 20) && open.includes(s.act) && !s.exposed && !went) { went = true; key = ''; await hold(side, false); await k.press(s.way > 0 ? 'KeyD' : 'KeyA', { delay: 60 }); if (count.runs++ < 6) marks.push({ at: Date.now() - 60, all: [...frames] }); }
  else {
    key = '';
    if (s.ready && ['stuck', 'open', 'stunned', 'final'].includes(s.act)) { if (!raised) { raised = Date.now(); await hold('KeyE', true); } else if (Date.now() - raised > 800) { raised = 0; await hold('KeyE', false); await page.waitForTimeout(250); } }
    else { if (raised) { raised = 0; await hold('KeyE', false); }
      await hold(side, s.act === 'idle' && !s.exposed?.startsWith('battery'));
      if (Date.now() - blow > 380 && !held.has('KeyK') && !held.has('KeyS') && (!s.stage || s.stage === 'after' || s.left > 0.7)) { blow = Date.now(); if (blow % 2) await k.press('KeyJ'); else { await page.mouse.move(500 + blow % 300, 300); await page.mouse.down(); await page.mouse.move(700, 420, { steps: 3 }); await page.mouse.up(); } } }
  }
  await page.waitForTimeout(15);
}
fps.sort((a, b) => a - b);
if (sheets) {
  mkdirSync(sheets, { recursive: true });
  marks.forEach((m, n) => { const pick = Array.from({ length: 12 }, (_, i) => m.at - 100 + i * 130).map((at) => m.all.reduce((a, b) => (Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a))); pick.forEach((f, i) => writeFileSync(join(keep, `${String(i).padStart(2, '0')}.jpg`), Buffer.from(f.data, 'base64')));
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(keep, '%02d.jpg'), '-vf', 'scale=640:-1,tile=3x4', '-frames:v', '1', resolve(sheets, `run-${n + 1}.jpg`)], { stdio: 'inherit' }); });
  rmSync(keep, { recursive: true, force: true });
}
console.log(style, s.state, 'phase', s.phase, 'hearts', s.hearts, 'hp', s.hp.toFixed(2), 'runs', count.runs, JSON.stringify(s.n), 'fps median', fps[fps.length >> 1], 'low', fps[Math.floor(fps.length / 100)]); if (style === 'word') console.log('words', JSON.stringify(told), 'hearts lost with a word on', meant, 'of', lost, 'evaded / hurt', JSON.stringify(await page.evaluate(() => { const n = {}; for (const e of window.__joc.events ?? []) if (e.type === 'evade' || e.type === 'hurt' || e.type === 'absorb') (n[e.attack] ??= [0, 0])[e.type === 'hurt' ? 1 : 0]++; return n; })));
console.log('errors', errors.length ? errors : 'none');
await browser.close();
