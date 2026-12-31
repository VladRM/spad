/** Nobody plays: he must lose, get the card, and the same part must go on with all hearts. node scripts/zori/lose.mjs [part] */
import { chromium } from 'playwright';
import { chromiumPath } from '../browser.mjs';
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), err = [];
p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
const look = () => p.evaluate(() => { const d = window.__zori, v = d.view; return { card: d.card, part: v?.part, hearts: v?.hearts, state: v?.state, scene: v?.scene, plates: v?.dragon.plates, progress: v?.progress }; });
await p.goto(`http://127.0.0.1:5240/zori.html?mode=mouse&auto=1&seed=4&part=${process.argv[2] ?? 1}`); const t = Date.now();
await p.waitForFunction(() => window.__zori?.card === 'lost', null, { timeout: 90000 }); console.log('lost after', ((Date.now() - t) / 1000).toFixed(1), 's', JSON.stringify(await look()));
await p.waitForTimeout(700); await p.keyboard.press('Enter'); await p.waitForTimeout(1500); const s = await look(); console.log('again', JSON.stringify(s), 'errors:', err.join(' | ') || 'none'); await b.close(); if (err.length || s.state !== 'play' || s.hearts !== 5) process.exitCode = 1;
