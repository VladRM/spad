#!/usr/bin/env node
/**
 * Sword tracking against a simulated webcam (scripts/sim), compared with the truth frame by frame.
 *   node scripts/bench.mjs [scenario ...] [--parallel] [--shot dir] [--dump file.json] [--rvfc] [--cpu] [--headed] [--url http://...]
 * --parallel: all scenarios at once; only the accuracy numbers mean something then.
 * --shot: pictures of what was found; taking them stalls the page, so timings and even cuts suffer (60 fps most).
 * It says nothing about a real sword, real light, or the delay of a real camera (sensor + driver, add about 30-60 ms).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { chromiumPath } from './browser.mjs';

const SCENARIOS = {
  normal: { fps: 30, exposure: 1 / 100, clutter: 1 },
  dim: { fps: 30, exposure: 1 / 60, clutter: 1, light: [0.6, 0.48, 0.32], noise: 9 },
  blur: { fps: 30, exposure: 1 / 30, clutter: 1 },
  clutter: { fps: 30, exposure: 1 / 100, clutter: 2 },
  fps60: { fps: 60, exposure: 1 / 120, clutter: 1 },
};
/** Only by name: so dark that calibration is expected to refuse ('dull'). */
const EXTRA = { dark: { ...SCENARIOS.dim, light: [0.5, 0.4, 0.27] } };
const ALL = { ...SCENARIOS, ...EXTRA };
const CONF_OK = 0.5; // types.ts
const argv = process.argv.slice(2), root = resolve(import.meta.dirname, '..');
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i < 0 ? undefined : argv[i + 1]; };
const has = (n) => argv.includes(`--${n}`);
const values = new Set(['shot', 'dump', 'url'].map(opt).filter(Boolean));
const names = argv.filter((a) => !a.startsWith('--') && !values.has(a));
for (const n of names) if (!ALL[n]) { console.error(`unknown scenario ${n}; there are: ${Object.keys(ALL).join(' ')}`); process.exit(2); }
const list = names.length ? names : Object.keys(SCENARIOS);
if (opt('shot')) mkdirSync(opt('shot'), { recursive: true });

// Player: middle at x = 0.889, shoulders at y = 0.55, shoulder width 0.2 (all in picture heights).
const OUTLINE = { hilt: { x: 1.08, y: 0.5 }, tip: { x: 1.13, y: 0.78 }, r: 0.09 };
const stillAt = (angle) => {
  const r = (angle * Math.PI) / 180, m = { x: 1.0, y: 0.62 };
  return { hilt: { x: m.x - Math.cos(r) * 0.14, y: m.y - Math.sin(r) * 0.14 }, tip: { x: m.x + Math.cos(r) * 0.14, y: m.y + Math.sin(r) * 0.14 } };
};
const DIRS = ['down', 'up', 'right', 'left', 'down-right', 'up-left', 'down-left', 'up-right'];
const PERFORMANCE = [
  ...[90, 45, 0, 135, 180].map((a) => ({ to: stillAt(a), ms: 450, hold: 450 })),
  ...DIRS.map((cut) => ({ cut, ms: 350 })),
  ...DIRS.map((cut) => ({ cut, ms: 180 })),
  { hide: 5000 },
];

const port = 5231, base = opt('url') ?? `http://127.0.0.1:${port}`;
// Its own server inside this process, without file watching: an edit during the run must not reload the page.
const vite = opt('url') ? null : await createServer({
  root, configFile: join(root, 'vite.config.ts'), cacheDir: join(root, 'node_modules/.vite-bench'), logLevel: 'error',
  server: { port, host: '127.0.0.1', strictPort: true, hmr: false, watch: null },
});
let browser, bad = false;
const dump = {};
try {
  await vite?.listen();
  browser = await chromium.launch({
    executablePath: chromiumPath(), headless: !has('headed'),
    args: ['--use-fake-ui-for-media-stream', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  const warm = await browser.newPage(); // the first visit may make Vite bundle MediaPipe and reload
  await warm.goto(`${base}/scripts/sim/bench.html`); await warm.waitForTimeout(1500); await warm.close();
  if (has('parallel')) await Promise.all(list.map(one)); else for (const n of list) await one(n);
} catch (e) { bad = true; console.error(e); } finally { await browser?.close(); await vite?.close(); }
if (opt('dump')) writeFileSync(opt('dump'), JSON.stringify(dump));
process.exit(bad ? 1 : 0);

async function one(name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage();
  const outside = [];
  page.on('request', (r) => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  page.on('pageerror', (e) => console.log(`  [${name} pageerror]`, e.message));
  const q = new URLSearchParams({ sim: JSON.stringify(ALL[name]) });
  if (opt('shot')) q.set('draw', '1');
  if (has('rvfc')) q.set('rvfc', '1');
  if (has('cpu')) q.set('delegate', 'CPU');
  await page.goto(`${base}/scripts/sim/bench.html?${q}`);
  await page.waitForFunction(() => window.__bench?.ready, null, { timeout: 20_000 });
  const info = await page.evaluate(() => window.__bench.start());
  await page.waitForTimeout(800);
  const cal = await page.evaluate((o) => window.__bench.calibrate(o), OUTLINE);
  if (opt('shot')) await page.screenshot({ path: join(opt('shot'), `${name}-cal.png`) });
  const plan = await page.evaluate((steps) => { const b = window.__bench; b.msgs.length = 0; window.__sim.clear(); return window.__sim.script(steps); }, PERFORMANCE);
  const shots = opt('shot') ? [1100, 5200, 8300, 19000] : [];
  const from = Date.now();
  for (const [i, ms] of shots.entries()) { await page.waitForTimeout(Math.max(0, ms - (Date.now() - from))); await page.screenshot({ path: join(opt('shot'), `${name}-${i}.png`) }); }
  await page.waitForTimeout(Math.max(0, plan.end - plan.start - (Date.now() - from) + 300));
  const r = await page.evaluate(() => { const b = window.__bench, s = window.__sim; return { msgs: b.msgs, truth: [...s.truth.values()], events: s.events, faults: b.faults, lost: b.lost, info: b.source.info }; });
  await page.evaluate(() => window.__bench.source.stop());
  await ctx.close();
  dump[name] = { ...r, cal };
  report(name, { ...r, cal, outside, start: info });
}

function pct(a, p) { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; }
function report(name, { msgs, truth, events, faults, lost, info, cal, outside, start }) {
  const say = (...a) => out.push(a.join('')), out = [];
  const by = new Map(truth.map((t) => [t.n, t]));
  const rows = msgs.map((m) => ({ m, t: by.get(m.probe) })).filter((r) => r.t);
  const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-'), mp = (a) => `${f1(pct(a, 0.5))} / ${f1(pct(a, 0.95))}`;
  say(`\n=== ${name}${has('parallel') || opt('shot') ? ' (parallel / --shot: timings not valid)' : ''}   ${JSON.stringify(info ?? start)}`);
  const res = cal.result;
  say(`calibration: background ${cal.bg ? 'ok' : 'NOT DONE'} ${(cal.bgMs / 1000).toFixed(1)} s, sword ${cal.ok ? 'ok' : `NOT DONE (hint ${cal.hint}, progress ${cal.progress})`} ${(cal.outlineMs / 1000).toFixed(1)} s`,
    res ? `; length ${res.profile.length.toFixed(2)} u, hand ${res.profile.hand}, hilt ${res.hilt.name}${res.hilt.conflict ? ' CONFLICT' : ''} clutter ${res.hilt.clutter.toFixed(2)}, tip ${res.tip.name}${res.tip.conflict ? ' CONFLICT' : ''} clutter ${res.tip.clutter.toFixed(2)}, suggest ${res.suggest.slice(0, 3).join('/')}` : '');
  if (faults.length) say(`FAULTS ${faults.length}: ${faults[0].split('\n').slice(0, 3).join(' | ')}`);
  if (lost) say(`LOST: ${lost}`);
  if (outside.length) say(`OUTSIDE REQUESTS: ${[...new Set(outside)].join(' ')}`);
  if (!rows.length) { say(`no frame matched the truth (${msgs.length} results)`); console.log(out.join('\n')); return; }

  // pose
  const wrist = rows.filter((r) => r.m.pose), side = 'rw';
  say(`pose found ${((100 * wrist.length) / rows.length).toFixed(1)} %   shoulder width ${f1(pct(wrist.map((r) => Math.hypot(r.m.pose.ls[0] - r.m.pose.rs[0], r.m.pose.ls[1] - r.m.pose.rs[1])), 0.5) * 100)} % of height   sword wrist -> hilt band, median ${f1(pct(wrist.filter((r) => r.t.visible).map((r) => Math.hypot(r.m.pose[side][0] - r.t.hilt.x, r.m.pose[side][1] - r.t.hilt.y)), 0.5) * 100)} %`);

  // sword
  const seen = rows.filter((r) => r.t.visible), good = seen.filter((r) => r.m.saber.confidence >= CONF_OK);
  const err = (r) => Math.abs(((((r.m.saber.angle - r.t.angle) % 360) + 540) % 360) - 180);
  const part = (label, set) => {
    const ok = set.filter((r) => r.m.saber.confidence >= CONF_OK), any = set.filter((r) => r.m.saber.source !== 'none');
    const tip = ok.map((r) => Math.hypot(r.m.saber.tip.x - r.t.tip.x, r.m.saber.tip.y - r.t.tip.y) * 100);
    say(`${label.padEnd(9)} found ${((100 * ok.length) / set.length).toFixed(1)} % (any source ${((100 * any.length) / set.length).toFixed(1)} %) of ${set.length}   angle error median/p95 ${mp(ok.map(err))} deg   tip error ${mp(tip)} % of height`);
  };
  part('sword', seen); part('  still', seen.filter((r) => !r.t.moving)); part('  moving', seen.filter((r) => r.t.moving));
  const src = {};
  for (const r of seen) src[r.m.saber.source] = (src[r.m.saber.source] ?? 0) + 1;
  say(`sources ${Object.entries(src).map(([k, v]) => `${k} ${v}`).join('  ')}   worst angles ${[...good].sort((a, b) => err(b) - err(a)).slice(0, 4).map((r) => `#${r.t.n} ${err(r).toFixed(0)}° ${r.m.saber.source}${r.t.tag ? ` in ${r.t.tag}` : ''} flat ${r.t.flat.toFixed(2)}`).join(', ')}`);

  // cuts, matched by the truth time of the frame that decided
  const got = rows.filter((r) => r.m.cut).map((r) => ({ at: r.t.at, dir: r.m.cut.dir, received: r.m.received, used: false }));
  const cuts = events.filter((e) => e.kind === 'cut').map((e) => { const g = got.find((c) => !c.used && c.at >= e.t0 && c.at <= e.t1 + 250); if (g) g.used = true; return { ...e, g }; });
  for (const [label, slow] of [['normal', true], ['fast', false]]) {
    const c = cuts.filter((e) => (e.ms > 250) === slow), right = c.filter((e) => e.g?.dir === e.dir);
    say(`cuts ${label.padEnd(7)} ${right.length}/${c.length} correct   missed ${c.filter((e) => !e.g).map((e) => e.dir).join(' ') || '-'}   wrong ${c.filter((e) => e.g && e.g.dir !== e.dir).map((e) => `${e.dir}->${e.g.dir}`).join(' ') || '-'}   start of cut -> result ${mp(c.filter((e) => e.g).map((e) => e.g.received - e.t0))} ms, end of cut -> result ${mp(c.filter((e) => e.g).map((e) => e.g.received - e.t1))} ms`);
  }
  const extra = got.filter((c) => !c.used);
  // Moving between two positions can be a swing too: show how fast the tip really was just before.
  const quick = (at) => Math.max(0, ...truth.map((t, i) => [t, truth[i + 1]]).filter(([a, b]) => b && a.at > at - 400 && b.at <= at + 1).map(([a, b]) => Math.hypot(b.tip.x - a.tip.x, b.tip.y - a.tip.y) / 0.2 / ((b.at - a.at) / 1000)));
  const planned = pct(cuts.filter((e) => e.ms > 250).map((e) => quick(e.t1)), 0.5);
  say(`extra cuts ${extra.length}${extra.length ? `: ${extra.map((c) => `${c.dir}@${((c.at - rows[0].t.at) / 1000).toFixed(1)}s ${quick(c.at).toFixed(1)} u/s`).join(', ')}` : ''}   (planned normal cuts ${f1(planned)} u/s)`);

  // sword away
  const gone = events.filter((e) => e.kind === 'hide').flatMap((e) => rows.filter((r) => r.t.at >= e.t0 && r.t.at < e.t1).map((r) => ({ ...r, age: r.t.at - e.t0 })));
  const ghosts = gone.filter((r) => r.m.saber.source !== 'none'), late = ghosts.filter((r) => r.age > 300);
  say(`sword away: ${gone.length} frames, invented (after the first 300 ms) ${late.length}, of them confident ${late.filter((r) => r.m.saber.confidence >= CONF_OK).length}   last trace after ${f1(Math.max(0, ...ghosts.map((r) => r.age)))} ms`);

  // speed
  const secs = (msgs.at(-1).received - msgs[0].received) / 1000;
  say(`results/s ${(msgs.length / secs).toFixed(1)}   camera frames/s ${((truth.length - 1) / ((truth.at(-1).t - truth[0].t) / 1000)).toFixed(1)}   reported as skipped ${msgs.reduce((n, m) => n + m.skipped, 0)}, never analysed ${truth.filter((t) => t.n > rows[0].t.n && t.n < rows.at(-1).t.n).length + 2 - rows.length}   frames without picture ${msgs.filter((m) => !m.hasFrame).length}   on GPU ${msgs.filter((m) => m.delegate === 'GPU').length}/${msgs.length}`);
  say(`ms, median / p95:  drawn -> received ${mp(rows.map((r) => r.m.received - r.t.t))}   drawn -> in worker ${mp(rows.map((r) => r.m.arrival - r.t.t))}   read ${mp(msgs.map((m) => m.readMs))}   pose ${mp(msgs.map((m) => m.inferMs))}   saber ${mp(msgs.map((m) => m.saberMs))}`);
  console.log(out.join('\n'));
}
