#!/usr/bin/env node
/**
 * The built page from start to report, at full speed (~2 min), with a simulated camera whose player obeys the screen.
 *   npm run build && node scripts/e2e.mjs [outDir] [url]        with a url, that running copy is tested instead
 * Two players side by side, both with a red grip: good light, green tip, yellow band, outline; evening light with a long
 * exposure, blue tip, pink band, calibrated by clicking. Fails on page errors or outside requests.
 * Synthetic: proves the page and the pipeline work together, not that a real sword is tracked well.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { chromiumPath } from './browser.mjs';

const root = resolve(import.meta.dirname, '..'), out = resolve(process.argv[2] ?? join(root, 'node_modules/.e2e')), port = 5233, base = process.argv[3] ?? `http://127.0.0.1:${port}/`;
mkdirSync(out, { recursive: true });
const person = `data:image/png;base64,${readFileSync(join(root, 'scripts/sim/person.png')).toString('base64')}`;
const PLAYERS = {
  day: { fps: 30, exposure: 1 / 100, clutter: 1, grip: [190, 40, 38], green: [245, 222, 40], pink: [85, 228, 62] },
  evening: { fps: 30, exposure: 1 / 30, clutter: 1, light: [0.75, 0.63, 0.46], noise: 7, grip: [190, 40, 38], green: [246, 58, 150], pink: [40, 110, 235] },
};
const server = process.argv[3] ? null : await preview({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'error', preview: { port, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = false;
try { await Promise.all(Object.keys(PLAYERS).map(play)); } catch (e) { bad = true; console.error(e); } finally { await browser.close(); await server?.close(); }
process.exit(bad ? 1 : 0);

async function play(name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage();
  const outside = [], errors = [];
  ctx.on('request', (r) => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((p) => { window.__simParams = p; }, { ...PLAYERS[name], person });
  await page.addInitScript({ path: join(root, 'scripts/sim/sim.js') });
  const shot = (n) => page.screenshot({ path: join(out, `${name}-${n}.png`) });
  const at = (step, timeout = 20_000) => page.waitForFunction((s) => window.__proba?.step === s, step, { timeout });
  await page.goto(base);
  await page.click('button.main'); await at('calIntro', 40_000);
  if (name === 'evening') {
    await page.getByText('Arăt eu benzile').click();
    await page.evaluate(() => window.__sim.pose({ fist: { x: 1.15, y: 0.5 }, angle: 70 }, 500));
    await at('clickPick'); await page.waitForTimeout(200);
    const v = await page.evaluate(() => { const q = [...window.__sim.truth.values()].at(-1); return [q.hilt, q.tip]; }); // it stands still
    for (const q of v) {
      const r = await page.locator('canvas.picture').boundingBox();
      await page.mouse.click(r.x + (q.x / (16 / 9)) * r.width, r.y + (1 - q.y) * r.height); await page.waitForTimeout(150);
    }
  } else {
    await page.evaluate(() => window.__sim.hide());
    await page.locator('button.main', { hasText: 'contur' }).click(); await at('calOutline', 30_000);
  }
  // The player looks at the screen and obeys.
  await page.evaluate(() => {
    let done = '';
    window.__steps = [];
    setInterval(() => {
      const s = window.__sim, p = window.__proba, key = `${p.step}/${p.phase}`;
      if (p.step === 'calOutline') { if (p.target && done !== JSON.stringify(p.target)) { done = JSON.stringify(p.target); s.show(); s.pose(p.target, 600); } return; }
      if (key === done || p.phase !== 'ready') return;
      done = key; window.__steps.push(key);
      if (typeof p.target === 'string') s.script([{ cut: p.target, ms: /fast/.test(p.step) || window.__steps.length > 7 ? 200 : 600, ready: 1500, hold: 200 }]);
      else if (p.target) s.pose(p.target, 700);
      else s.script([{ hide: 60_000 }]);
    }, 30);
  });
  await at('calResult', 30_000); await shot('1-calibrare');
  const verdict = await page.locator('.card').innerText();
  await page.locator('nav button, .card button').filter({ hasText: /Continuă/ }).first().click(); await at('free');
  await page.waitForTimeout(1200); await shot('2-liber');
  await page.locator('button.main').click();
  await page.waitForFunction(() => window.__proba.phase === 'go', null, { timeout: 60_000 }); await page.waitForTimeout(500); await shot('3-taietura');
  await at('report', 150_000); await page.waitForTimeout(300); await shot('4-raport');
  await page.evaluate(() => document.querySelectorAll('.card details').forEach((d) => { d.open = true; }));
  const r = await page.evaluate(() => ({ report: window.__proba.report, steps: window.__steps }));
  writeFileSync(join(out, `${name}.json`), JSON.stringify(r, null, 1));
  console.log(`\n=== ${name}\n${verdict.replace(/\n+/g, ' | ')}\n---\n${(await page.locator('.card').innerText()).split('\n').filter((l) => /cadre|corecte|abatere|inventat|rapide|ncredere|ntârziere/.test(l)).join('\n')}\nsteps ${r.steps.length}  page errors ${errors.length} ${errors.slice(0, 2)}  outside requests ${outside.length} ${outside.slice(0, 2)}`);
  if (errors.length || outside.length) bad = true;
}
