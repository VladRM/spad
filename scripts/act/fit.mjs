#!/usr/bin/env node
/**
 * Do the rules and the picture say the same? Plays the fight with a bot through the real models and camera, without drawing, and measures at the moment of every blow:
 * where the tail, the claws, the nose and the sword are, what they should touch, and whether the hero and the danger were inside the picture during the warning.
 *   node scripts/act/fit.mjs [--seeds 3] [--skill good|kid|clumsy]
 */
import { chromium } from 'playwright';
import { chromiumPath } from '../browser.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const browser = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
await page.goto('http://127.0.0.1:5240/act-fx.html?t=1', { timeout: 30_000 }); await page.waitForTimeout(500);
const out = await page.evaluate(async ({ seeds, skill }) => {
  const [{ Fight }, bots, { ActStage }, { Vector3 }] = await Promise.all([import('/src/act/sim/sim.ts'), import('/src/act/sim/bot.ts'), import('/src/act/view/stage.ts'), import('/node_modules/.vite/deps/three.js').catch(() => import('three'))]);
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:1280px;height:720px'; document.body.append(c);
  const stage = new ActStage(c); await stage.load({ hand: 'right' });
  const V = () => stage.hero.chest.clone(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rows = {}, put = (k, o) => { const r = rows[k] ??= {}; for (const [n, x] of Object.entries(o)) (r[n] ??= []).push(x); };
  const seen = (p, m = 1) => { const q = p.clone().project(stage.view.camera); return q.z < 1 && Math.abs(q.x) < m && Math.abs(q.y) < m; };
  for (let seed = 1; seed <= seeds; seed++) {
    const f = new Fight({ seed, hand: 'right' }), bot = new bots.ActBot({ seed, skill: bots[skill.toUpperCase()] }), v = f.view; let t = 1e6; f.start(t);
    const feet = V(), pt = V(), spot = V(), past = [], open = [];
    for (let i = 0; i < 60 * 260 && v.state !== 'won'; i++) {
      t += 1000 / 60; for (const q of bot.poll(t, v)) f.push(q); f.tick(t); if (v.state === 'lost') f.retry(t);
      const ev = f.drain(); stage.step(v, ev, 1 / 60); stage.boss.root.updateMatrixWorld(true);
      const b = v.boss, h = v.hero, a = b.attack, P = (w) => stage.boss.point(w, V()), bear = (p) => wrap(Math.atan2(p.x - b.x, p.z - b.z) - h.theta);
      feet.set(h.x, 0.1, h.z);
      if (a && a.stage === 'warn' && v.state === 'fight') { spot.set(a.x, 0, a.z); put(`warn ${a.id}`, { heroSeen: +seen(feet, 0.97), headSeen: +seen(P('head')), ...(a.id === 'stab' && { spotSeen: +seen(spot, 0.95) }) }); }
      for (const h2 of v.hazards) if (h2.kind === 'barrel' || h2.kind === 'bolt') { pt.set(h2.x, h2.kind === 'bolt' ? h2.y : 0.4, h2.z); const near = (h.x - h2.x) * Math.sin(h2.dir ?? h.theta + Math.PI) + (h.z - h2.z) * Math.cos(h2.dir ?? h.theta + Math.PI); if (near > 0.5) put(`flying ${h2.kind}`, { seen: +seen(pt) }); }
      for (const e of ev) {
        if (e.type === 'strike' && e.attack === 'stab') { const p = P('stinger'); put('stab lands', { off: Math.hypot(p.x - e.x, p.z - e.z), height: p.y }); }
        const who = e.type === 'evade' || e.type === 'absorb' || e.type === 'hurt' ? e.attack : null;
        if (who === 'sweep') { const p = P('stinger'), q = P('tail'); put(`sweep passes (${e.type})`, { angle: Math.abs(bear(p)), height: p.y, reach: Math.hypot(p.x - b.x, p.z - b.z) - h.r }); }
        if (who === 'claw') { const l = P('clawL'), r = P('clawR'), hp = V().set(h.x, 1, h.z); put(`claw (${e.type})`, { near: Math.min(l.distanceTo(hp), r.distanceTo(hp)) }); }
        if (who === 'charge') { const p = P('head'); put(`charge (${e.type})`, { nose: Math.hypot(p.x - h.x, p.z - h.z), r: h.r }); }
        if (who === 'bolt') { const o = v.hazards.find((x) => x.kind === 'bolt' && !x.mine); if (o) put(`bolt (${e.type})`, { off: Math.hypot(o.x - h.x, o.z - h.z, o.y - 1) }); }
        if (who === 'roll') { let m = 99; for (const o of v.hazards) if (o.kind === 'barrel') m = Math.min(m, Math.abs((h.x - o.x) * Math.sin(o.dir) + (h.z - o.z) * Math.cos(o.dir))); put(`barrel (${e.type})`, { off: m, feet: h.y }); }
        if (who === 'wave') { let m = 99; for (const o of v.hazards) if (o.kind === 'ring') m = Math.min(m, Math.abs(Math.hypot(h.x - o.x, h.z - o.z) - o.r)); put(`ring (${e.type})`, { off: m, feet: h.y }); }
        if (e.type === 'hit' && e.n > 0) { const hit = V().set(e.x, e.y, e.z), a0 = stage.hero.hilt, b0 = stage.hero.tip, d = b0.clone().sub(a0), k = Math.min(1, Math.max(0, hit.clone().sub(a0).dot(d) / d.lengthSq())); put(`hit ${e.part}`, { n: e.n, heroR: h.r, y: e.y, pointToMiddle: Math.hypot(e.x - b.x, e.z - b.z), blade: d.length(), bladeToPoint: a0.clone().addScaledVector(d, k).distanceTo(hit), seen: +seen(hit), ...(e.part !== 'armour' && { partToPoint: P(e.part).distanceTo(hit) }) }); }
      }
      // How far the blade is from the place of the hit, in the pictures before and after it.
      const blade = (hit, a0, b0) => { const d = b0.clone().sub(a0), k = Math.min(1, Math.max(0, hit.clone().sub(a0).dot(d) / d.lengthSq())); return a0.clone().addScaledVector(d, k).distanceTo(hit); };
      past.push([stage.hero.hilt.clone(), stage.hero.tip.clone()]); if (past.length > 12) past.shift();
      for (const o of open) put(`blade ${o.n}`, { [`+${o.i++}`]: blade(o.at, stage.hero.hilt, stage.hero.tip) }); while (open[0]?.i > 5) open.shift();
      for (const e of ev) if (e.type === 'hit' && e.n) { const at = V().set(e.x, e.y, e.z); for (let j = 6; j >= 0; j--) if (past.at(-1 - j)) put(`blade ${e.n}`, { [`-${j}`]: blade(at, ...past.at(-1 - j)) }); open.push({ at, n: e.n, i: 1 }); }
      if (!seen(stage.hero.chest) && v.state === 'fight') { const q = stage.hero.chest.clone().project(stage.view.camera); put('hero out of the picture', { act: `${h.act} ${b.act} ${a?.id ?? ''} ${Math.abs(q.x) > 1 ? 'side' : q.y < -1 ? 'below' : 'above'}` }); }
      if (i % 600 === 0) await new Promise((r) => setTimeout(r));
    }
    put('fights', { won: +(v.state === 'won'), seconds: v.stats.seconds, lost: v.stats.heartsLost });
  }
  return rows;
}, { seeds: +arg('seeds', 3), skill: arg('skill', 'good') });
for (const [k, r] of Object.entries(out).sort()) console.log(k.padEnd(30), Object.entries(r).map(([n, a]) => typeof a[0] === 'string' ? `${a.length}: ${[...new Set(a)].join(', ')}` : `${n} ${(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2)} (max ${Math.max(...a).toFixed(2)}, min ${Math.min(...a).toFixed(2)})`).join('   '), ` n=${Object.values(r)[0].length}`);
await browser.close();
