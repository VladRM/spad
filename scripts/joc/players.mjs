#!/usr/bin/env node
/**
 * Players and the measuring of their moves, through the real pages with a simulated body instead of the camera:
 *   UI=http://127.0.0.1:5240/ node scripts/joc/players.mjs [outDir]      exit code 1: something is wrong
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { chromiumPath } from '../browser.mjs';
const base = process.env.UI ?? 'http://127.0.0.1:5230/', out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('PAGEERROR', e.message); });
const ok = (what, x) => { console.log(x ? 'ok  ' : 'FAIL', what); if (!x) bad++; };
const until = (s, t = 30000) => p.waitForFunction(s, null, { timeout: t }), shot = (n) => out && p.screenshot({ path: `${out}/${n}.png` });
const kept = (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), k), main = () => p.locator('.j-cover:not([hidden]) .j-main').first().click();
/** A body before the camera: stands, then every move twice. */
const body = () => p.evaluate(async () => {
  const { ARM, CHILD, film, Script } = await import('/src/comun/input/player.synth.ts'), src = window.__joc.camera.sword.source; clearInterval(src.timer);
  const s = new Script('right'), A = 3;
  for (const i of [0, 1]) { const a = A + i * 15; s.to(a, i ? -0.3 : 0.3).to(a + 1.2, 0).jump(a + 2.6, 0.12).squat(a + 5, 0.27).squat(a + 6, 0); s.both(a + 7.2, 0.25, ARM.cross).both(a + 8.4, 0.3, ARM.ready).swing(a + 10, -135).arm('right', a + 12, 0.4, ARM.over).arm('right', a + 13.2, 0.5, ARM.ready); }
  s.to(60, 0);
  const all = [...film(s, { who: CHILD, mode: 'forearm', drop: 0 })], t0 = performance.now(), pic = await createImageBitmap(new ImageData(64, 36)); let i = 0;
  window.__body = setInterval(async () => {
    const sec = (performance.now() - t0) / 1000; let f; while (i < all.length && (all[i].t - 1.7e12) / 1000 <= sec) f = all[i++]; if (!f) return;
    const t = performance.timeOrigin + performance.now() - 40, frame = await createImageBitmap(pic); f.saber.t = t;
    src.onTrack({ type: 'track', capture: t, captureKnown: true, media: t, arrival: t, posted: t, inferMs: 1, readMs: 1, saberMs: 1, aspect: f.aspect, luma: 100, lm: f.lm, saber: f.saber, cut: null, cal: null, skipped: 0, delegate: 'GPU', frame });
  }, 15);
});
try {
  await p.addInitScript(() => { if (!localStorage.getItem('cavaler.players.v1')) { localStorage.setItem('cavaler.players.v1', JSON.stringify({ version: 1, current: 'p1', players: { p1: { name: '', hand: 'right', mode: 'forearm', profile: null, outline: 1.7, updated: 0 } } })); localStorage.setItem('cavaler.joc.v1', JSON.stringify({ version: 1, won: { dummy: { stars: 3, reward: 'spark' } } })); } });
  const open = async () => { await p.goto(`${base}joc.html?fake=1&lang=ro`); await until('window.__joc?.screen==="title"'); };
  await open(); await p.locator('.j-pick').nth(0).click(); await until('window.__joc.screen==="who"'); await shot('1-name');
  await p.locator('.j-cover input').fill('Ana'); await p.keyboard.press('Enter'); await until('window.__joc.screen==="safety"'); await main();
  await until('document.querySelector(".a-stance")'); ok('a new player is measured at the start', true); await body();
  await until('document.querySelector(".a-stance.trying")'); await p.waitForTimeout(6500); await shot('2-moves');
  await until('window.__joc.screen==="map"', 130000); await p.waitForTimeout(500); await shot('3-map');
  const a = (await kept('cavaler.players.v1')).players.p1; console.log('     ', JSON.stringify(a.moves)); ok('all four sizes are kept', a.name === 'Ana' && a.moves?.done);
  ok('old progress stays with the first player', (await kept('cavaler.joc.v1')).won.dummy.stars === 3);
  await p.getByText('Recalibrează mișcările').click(); await until('document.querySelector(".a-stance .a-try")'); await p.keyboard.press('Escape'); await until('window.__joc.screen==="map"');
  ok('going back keeps what was known', (await kept('cavaler.players.v1')).players.p1.moves?.done);
  await open(); await p.locator('.j-pick').nth(0).click(); await until('window.__joc.screen==="safety"'); await main(); await until('window.__joc.screen==="map"'); ok('a known player goes straight to the map', !(await p.locator('.a-stance').count()));
  await p.locator('.j-spot').nth(3).click(); await until('window.__joc.screen==="story"'); await p.waitForTimeout(1500); await main(); await until('document.querySelector(".a-stance")', 60000); ok('before level 4 only the place is checked', !(await p.locator('.a-stance .a-try').count()));
  await open(); await p.getByText('Schimbă').click(); await until('window.__joc.screen==="who"'); await shot('4-who'); await p.getByText('Jucător nou').click(); await p.locator('.j-cover input').fill('Dan'); await p.keyboard.press('Enter'); await until('window.__joc.screen==="title"');
  await p.locator('.j-pick').nth(1).click(); await until('window.__joc.screen==="map"'); await shot('5-map-new'); ok('the new player starts with nothing', !(await p.locator('.j-spot.won').count()));
  await open(); await p.locator('.j-pick').nth(1).click(); await until('window.__joc.screen==="who"'); ok('two players: it asks who plays', true);
  await p.getByText('Ana', { exact: true }).click(); await until('window.__joc.screen==="map"'); ok('Ana has her star back', (await p.locator('.j-spot.won').count()) === 1);
} catch (e) { bad++; console.log(String(e).slice(0, 500)); await shot('error'); }
await b.close(); process.exit(bad ? 1 : 0);
