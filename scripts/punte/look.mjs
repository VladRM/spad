/**
 * Pictures of the things on the way to the gate, always at the same instants, so that before and after can be laid side by side. node scripts/punte/look.mjs --out dir [--parts 0,1,2] [--at 2.4,1.2,.45] [--after .15] [--seed 4] [--hit] [--kinds log,beam,barrel,cart,torch] [--size 1280x720] [--gaps]
 *   at: game seconds before the touch; after: since it was decided. --hit: a player who never dodges. --gaps: also the end of every road, .5 s before the leap and in the middle of it. No server is started: the page must be there (PUNTE=address).
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; })), nums = (s, d) => String(s ?? d).split(',').map(Number), [width, height] = String(o.size ?? '1280x720').split('x').map(Number), dir = o.out; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width, height } }), err = [];
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => m.type() === 'error' && err.push(m.text().slice(0, 600)));
await p.goto(`${process.env.PUNTE ?? 'http://127.0.0.1:5240/punte.html'}?lang=ro`); await p.waitForFunction(() => window.__punte?.info.ready, null, { timeout: 60000 });
const out = await p.evaluate(async (o) => {
  const [{ Bridge }, bot] = await Promise.all([import('/src/punte/sim.ts'), import('/src/punte/bot.ts')]), show = window.__punte.show, pics = [], canvas = show.renderer.domElement; let calls = 0, tris = 0;
  for (const part of o.parts) {
    const g = new Bridge({ seed: o.seed, part, only: true }), pilot = new bot.BridgeBot({ seed: o.seed, skill: o.hit ? { ...bot.GOOD, only: 'slash' } : bot.GOOD }); let now = 1e6, n = {}, names = new Map(), done = new Set(), gap = 0; g.start(now); show.reset();
    const snap = (name) => { show.draw(); const c = show.renderer.info.render; calls = Math.max(calls, c.calls); tris = Math.max(tris, c.triangles); pics.push([name, canvas.toDataURL('image/jpeg', 0.9)]); };
    for (let i = 0; i < 60 * 60 && g.view.state === 'play'; i++) {
      now += 1000 / 60; for (const x of pilot.poll(now, g.view)) g.push(x); g.tick(now); const v = g.view; show.step(v, g.drain(), 1 / 60);
      const all = [...v.things]; if (v.shot) all.push({ id: 1e6 + v.shot.id, kind: 'torch', left: v.shot.left, state: 'coming', since: 0 });
      for (const t of all) { if (!o.kinds.includes(t.kind)) continue; if (!names.has(t.id)) names.set(t.id, `p${part}-${t.kind}${(n[t.kind] = (n[t.kind] ?? 0) + 1)}`); const name = names.get(t.id), over = t.state === 'passed' || t.state === 'hit';
        const go = (k, on) => { const key = `${name}-${k}`; if (on && !done.has(key)) { done.add(key); snap(key); } }; if (!over) for (const a of o.at) go(`b${a.toFixed(2)}`, t.left <= a && t.left > a - 0.12); else for (const a of o.after) go(`c${a.toFixed(2)}`, t.since >= a && t.since < a + 0.1); }
      if (o.gaps) { const G = v.gaps[part], z = v.hero.z; if (gap === 0 && z > G.edge - 9) { gap = 1; snap(`p${part}-gap-a`); } if (gap === 1 && z > G.edge - 3) { gap = 2; snap(`p${part}-gap-b`); } if (gap === 2 && z > (G.edge + G.far) / 2) { gap = 3; snap(`p${part}-gap-c`); } if (gap === 3 && z > G.far - 1) { gap = 4; snap(`p${part}-gap-d`); } }
      if (i % 240 === 0) await new Promise((r) => setTimeout(r, 0));
    }
  }
  return { pics, calls, tris };
}, { parts: nums(o.parts, '0,1,2'), at: nums(o.at, '2.4,1.2,.45'), after: nums(o.after, '.15'), seed: Number(o.seed ?? 4), hit: !!o.hit, gaps: !!o.gaps, kinds: String(o.kinds ?? 'log,beam,barrel,cart,torch').split(',') });
for (const [n, d] of out.pics) writeFileSync(`${dir}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log(`${out.pics.length} pictures, draw calls up to ${out.calls}, triangles ${out.tris}, errors: ${[...new Set(err)].slice(0, 6).join('\n') || 'none'}`); await b.close();
