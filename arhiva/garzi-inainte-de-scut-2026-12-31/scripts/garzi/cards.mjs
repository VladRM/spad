/** Goes through all cards of the beautiful guards. node scripts/garzi/cards.mjs dir [WxH] [lang] */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const [dir, size = '1280x720', lang = 'ro'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), wait = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width, height } }), err = [];
p.on('pageerror', (e) => err.push(String(e))); p.on('console', (m) => m.type() === 'error' && err.push(m.text()));
const url = 'http://127.0.0.1:5240/garzi.html?seed=4&lang=' + lang, card = () => p.evaluate(() => window.__garzi?.card ?? null), shot = (n) => p.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 80 });
const until = async (want, ms = 45000) => { const t = Date.now(); while (Date.now() - t < ms) { if ((await card()) === want) return true; await wait(100); } err.push(`no card ${want}, but ${await card()}`); return false; };
await p.goto(url); await p.waitForFunction(() => window.__garzi?.info?.ready, null, { timeout: 30000 }); await wait(500); await shot('0-menu');
await p.keyboard.press('Enter'); await wait(300); if ((await card()) !== 'story') await p.locator('.j-main').first().click(); await until('story'); await wait(700); await shot('1-story');
await p.keyboard.press('Enter'); await until(null); await wait(1500); await p.keyboard.press('Escape'); await until('pause'); await wait(600); await shot('2-pause');
await p.keyboard.press('Enter'); await until(null); if (await until('lost', 60000)) { await wait(800); await shot('3-lost'); await p.keyboard.press('Enter'); await until(null); await wait(1200); await shot('4-again'); }
await p.goto(url + '&mode=demo&auto=1&round=3&skill=good'); await p.waitForFunction(() => window.__garzi?.view, null, { timeout: 30000 });
const t = Date.now(); while (Date.now() - t < 70000 && (await card()) !== 'won') { if (await p.evaluate(() => window.__garzi.view?.state === 'won')) { await wait(1200); await shot('5-end'); await until('won', 8000); break; } await wait(200); }
await wait(1200); await shot('6-won'); console.log('card', await card(), 'errors', err.length ? err : 'none'); await b.close(); if (err.length) process.exitCode = 1;
