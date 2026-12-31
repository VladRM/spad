#!/usr/bin/env node
/**
 * Pictures of titan-lab.html (see src/titan/lab.ts for the query).
 *   node scripts/titan/shot.mjs "enemy=crab&mood=windup&k=.6" a.png ["hero=1" b.png ...] [width height]
 *   node scripts/titan/shot.mjs --sheet all.png "enemy=crab&mood=idle" "enemy=crab&mood=windup" ... [width height]     many small pictures in one
 * Adds t=1.2 when the query has no t. Prints the stats and every page error; exit code 1 if any picture failed.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';
import { chromiumPath } from '../browser.mjs';

const base = process.env.LAB ?? 'http://127.0.0.1:5240/titan-lab.html', args = process.argv.slice(2);
const sheet = args[0] === '--sheet' ? (args.shift(), resolve(args.shift() ?? '')) : null, size = sheet ? [480, 360] : [1280, 720], tiles = [];
if (args.length > 1 && args.slice(-2).every((a) => /^\d+$/.test(a))) { const [w, h] = args.splice(-2); size[0] = +w; size[1] = +h; }
if (sheet) args.splice(0, args.length, ...args.flatMap((a) => [a, '']));
if (args.length < 2 || args.length % 2) { console.error('usage: shot.mjs "<query>" out.png ["<query>" out.png ...] [w h]\n       shot.mjs --sheet out.png "<query>" ... [w h]'); process.exit(2); }
const browser = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = false;
try {
  for (let i = 0; i < args.length; i += 2) {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } }), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' || /model "/.test(m.text())) errors.push(m.text()); });
    page.on('requestfailed', (r) => errors.push(`${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
    const query = args[i].replace(/^\?/, ''), out = resolve(args[i + 1]);
    try {
      await page.goto(`${base}?${/(^|&)t=/.test(query) ? query : `${query}&t=1.2`}`, { timeout: 30_000 });
      await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 40_000 });
      const err = await page.evaluate(() => window.__error);
      if (err) throw new Error(err);
      const png = await page.screenshot();
      if (sheet) tiles.push([query, png]); else { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, png); }
      console.log(`${query} -> ${sheet ?? out}\n  ${(await page.evaluate(() => window.__stats)).replaceAll('\n', '\n  ')}`);
    } catch (e) { bad = true; console.error(`FAILED ${query}: ${e.message}`); }
    const real = errors.filter((e) => !/favicon/.test(e));
    if (real.length) { bad = true; console.error(`  page errors:\n  ${[...new Set(real)].slice(0, 8).join('\n  ')}`); }
    await page.close();
  }
  if (sheet && tiles.length) {
    const cols = Math.ceil(Math.sqrt(tiles.length)), page = await browser.newPage({ viewport: { width: cols * size[0], height: Math.ceil(tiles.length / cols) * size[1] } });
    await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${size[0]}px);font:12px monospace;color:#fff">${tiles.map(([q, b]) => `<div style="position:relative;height:${size[1]}px"><img src="data:image/png;base64,${b.toString('base64')}" style="width:100%"><span style="position:absolute;left:4px;bottom:4px;background:#0009">${q.replaceAll('&', '&amp;')}</span></div>`).join('')}`);
    mkdirSync(dirname(sheet), { recursive: true }); await page.screenshot({ path: sheet });
  }
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
