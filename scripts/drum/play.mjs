/**
 * Plays the prototype (drum-simplu.html) or, with --frumos, the beautiful road (drum.html) in a real page. node scripts/drum/play.mjs [--how demo|keys|fake] [--part n] [--arena] [--only] [--seed n] [--skill kid] [--for 60] [--shots dir] [--every ms] [--kind web] [--bad] [--size 1280x720]
 * keys: real keyboard and mouse, a person who looks at the view and answers in time. Prints events, fps, draw calls, errors.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const how = o.how ?? 'demo', dir = o.shots, wait = (ms) => new Promise((r) => setTimeout(r, ms)), [width, height] = String(o.size ?? '1280x720').split('x').map(Number);
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width, height } }), err = [];
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('AudioContext') && err.push(m.text().slice(0, 300)));
const q = new URLSearchParams({ seed: o.seed ?? 4, skill: o.skill ?? 'good' }); if (how === 'fake') q.set('fake', o.kind ?? ''); else q.set('mode', how === 'keys' ? 'mouse' : 'demo'); if (o.frumos) q.set('auto', '1'); for (const k of ['part', 'arena', 'only', 'bad', 'nou']) if (o[k] !== undefined) q.set(k, o[k] === true ? '1' : o[k]);
await p.goto(`${process.env.DRUM ?? `http://127.0.0.1:5240/${o.frumos ? 'drum' : 'drum-simplu'}.html`}?${q}`);
if (how === 'keys') await p.mouse.move(width / 2, height / 2); // as a person who clicked in the menu: the first pointer on a page costs Chrome 20-50 ms once (macOS GetCurrentKeyModifiers), not while playing
if (how !== 'fake') await p.waitForFunction(() => window.__drum?.view, null, { timeout: 20000 }).catch(() => {});
if (dir) mkdirSync(dir, { recursive: true });
const end = Date.now() + Number(o.for ?? 60) * 1000; let n = 0, v = null, card = null, overAt = 0, calls = 0, run = true; const asked = new Set();
/** Pictures run beside the keys, so that they do not make the player late. */
const shots = (async () => { while (dir && run) { const at = Date.now(); await p.screenshot({ path: `${dir}/${String(n++).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 80 }).catch(() => {}); await wait(Math.max(5, Number(o.every ?? 1000) - (Date.now() - at))); } })();
const press = async (k, ms) => { await p.keyboard.down(k); await wait(ms); await p.keyboard.up(k); };
while (Date.now() < end) {
  const s = await p.evaluate(() => { const d = window.__drum, v = d.view, g = v?.recruits.find((g) => g.id === v.focus), t = v?.things.filter((t) => t.state === 'near' || (t.state === 'coming' && !['thief', 'dragon'].includes(t.kind))).sort((a, b) => a.left - b.left)[0]; return { card: d.card, cost: d.cost, v: v && { leap: v.leap && { phase: v.leap.phase, waited: v.leap.waited, ring: v.leap.at.ring }, state: v.state, at: v.at, part: v.part, light: v.light, hint: v.hint, time: v.time, chance: !!v.chance, stats: { ...v.stats }, t: t && { id: t.id, kind: t.kind, left: t.left, state: t.state, places: [...t.places] }, g: g && { act: g.act, blow: g.blow, left: g.left, id: g.id, armour: g.armour } } }; }).catch(() => ({}));
  v = s.v ?? v; card = s.card; calls = Math.max(calls, s.cost?.calls ?? 0); if (card) { overAt ||= Date.now(); if (Date.now() - overAt > 900) break; }
  if (how === 'keys' && s.v?.state === 'play') {
    const { t, g } = s.v, once = (key) => !asked.has(key) && !!asked.add(key);
    if (s.v.leap && ['near', 'gather'].includes(s.v.leap.phase)) { if (s.v.leap.waited > 0.05 && once(`leap${Math.round(s.v.leap.ring)}`)) await press('KeyS', 620); }   // the epic leap: down in the ring, up again
    else if (g && s.v.at === 'fight') {
      if (s.v.chance) { await p.mouse.click(700, 360); await wait(230); }
      else if (g.armour && s.v.light >= 0.99 && s.v.hint === 'special') { await press('KeyE', 480); await wait(300); }
      else if (g.act === 'warn' && g.left < (g.blow === 'arrow' ? 0.7 : 0.42) && once(`${g.id}:${Math.round((s.v.time + g.left) * 2)}`)) { const k = { low: 'Space', high: 'KeyS', thrust: 'KeyD', slam: 'KeyA', arrow: 'KeyK' }[g.blow]; await press(k, k === 'KeyS' || k === 'KeyK' ? 620 : 90); }
    } else if (t && !asked.has(t.id)) {
      if (t.state === 'near') { if (!['thief', 'dragon'].includes(t.kind)) asked.add(t.id); await p.mouse.click(700, 360); await wait(['thief', 'dragon'].includes(t.kind) ? 350 : 120); }
      else if ((t.kind === 'centipede' || t.kind === 'log' || t.kind === 'column') && t.left < 0.33) { asked.add(t.id); await press('Space', 80); } else if ((t.kind === 'moth' || t.kind === 'beam' || t.kind === 'girder' || t.kind === 'blaze' || t.kind === 'ladder' || t.kind === 'loot') && t.left < 0.36) { asked.add(t.id); await press(t.kind === 'loot' || t.kind === 'blaze' ? 'KeyK' : 'KeyS', 620); }
      else if ((t.kind === 'ball' || t.kind === 'barrel' || t.kind === 'cart' || t.kind === 'wheel' || t.kind === 'trolley') && t.left < 0.5) { asked.add(t.id); if (t.places.includes(0)) await press(t.places.includes(-1) ? 'KeyD' : 'KeyA', 650); }
    }
  }
  await wait(25);
}
run = false; await shots;
const r = await p.evaluate(() => { const c = {}; for (const e of window.__drum.events) c[e.type] = (c[e.type] ?? 0) + 1; const f = window.__drum.frames.slice(30).sort((a, b) => a - b); return { c, fps: 1000 / f[f.length >> 1], p99: f[Math.floor(f.length * 0.99)], worst: f.at(-1), slow: window.__drum.frames.map((x, i, a) => [x, i]).filter(([x, i]) => i >= 30 && x > 30).slice(0, 12).map(([x, i]) => { let t = 0; for (let j = 0; j < i; j++) t += window.__drum.frames[j]; return `${Math.round(x)}@${(t / 1000).toFixed(1)}s`; }) }; });
console.log(`${how} ${v?.state} part ${v?.part} at ${v?.at} card ${card}\n  ${JSON.stringify(v?.stats)}\n  ${JSON.stringify(r.c)}\n  fps ${r.fps?.toFixed(1)}, 99% ${r.p99?.toFixed(1)} ms, longest ${Math.round(r.worst)} ms, over 30 ms: ${r.slow.join(' ') || 'none'}, draw calls up to ${calls}; errors: ${err.length ? [...new Set(err)].slice(0, 6).join(' | ') : 'none'}`);
await b.close(); if (err.length) process.exitCode = 1;
