/** A short film of the five levels of 31 December 2026, played by the demo player in the real game. node scripts/joc/clips.mjs dir out.mp4   [3a,4,5a: film only these again]   (about two minutes; three pages at a time) */
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const [dir, out, only] = process.argv.slice(2), base = process.env.JOC ?? 'http://127.0.0.1:5240/joc.html'; mkdirSync(dir, { recursive: true });
/** name, query, what begins the piece ('leap', or seconds after the first picture of play), its length */
const CLIPS = [['1', 'level=1&phase=1', 6, 11], ['2', 'level=2&phase=1', 8, 12], ['3a', 'level=3&phase=0', 'leap', 8], ['3b', 'level=3&boss=1&phase=1', 3, 13], ['4', 'level=4&phase=1', 'leap', 8], ['5a', 'level=5&phase=1', 'leap', 8], ['5b', 'level=5&boss=1&phase=1', 1, 16]];
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function clip([name, query, from, len]) {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } }), t0 = Date.now(), p = await c.newPage(); await p.addInitScript(() => addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', '<style>.k-demo,.j-demo,[class*=demobar]{display:none!important}</style>'))); await p.goto(`${base}?lang=ro&mode=demo&auto=1&seed=4&${query}`);
  const wait = (f, ms) => p.waitForFunction(f, null, { timeout: ms, polling: 50 }); let at = 0;
  try { await wait(() => { const j = window.__joc; return j && !j.screen && ['play', 'fight'].includes(j.view?.state); }, 40000); if (from === 'leap') { await wait(() => { const l = window.__joc.view?.leap; return l && ['gather', 'air'].includes(l.phase); }, 95000); at = -2.5; } else at = from; at += (Date.now() - t0) / 1000; await p.waitForTimeout((from === 'leap' ? len : from + len) * 1000 + 500); } catch (e) { console.log(name, 'not found', String(e).slice(0, 120), await p.evaluate(() => JSON.stringify(window.__joc?.view?.leap ?? null))); }
  const v = p.video(); await c.close(); const cut = `${dir}/${name}.mp4`; spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', await v.path(), '-ss', String(Math.max(0, at)), '-t', String(len), '-an', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30', cut], { stdio: 'inherit' }); console.log(name, 'from', at.toFixed(1)); return cut;
}
const now = CLIPS.filter(([n]) => !only || only.split(',').includes(n)), cuts = CLIPS.map(([n]) => `${dir}/${n}.mp4`); for (let k = 0; k < now.length; k += 3) await Promise.all(now.slice(k, k + 3).map(clip)); await b.close();
const n = cuts.length; spawnSync('ffmpeg', ['-v', 'error', '-y', ...cuts.flatMap((x) => ['-i', x]), '-filter_complex', `${cuts.map((_, k) => `[${k}:v]`).join('')}concat=n=${n}:v=1:a=0`, '-c:v', 'libx264', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' });
