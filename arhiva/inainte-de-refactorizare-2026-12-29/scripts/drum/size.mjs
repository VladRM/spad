/**
 * Proof that nothing on the road is drawn larger far away: follows every single thing from first sight to the touch in the real page (real rules, bot, real camera) and compares sizes.
 *   node scripts/drum/size.mjs            all parts, seeds 4 and 11, a good player, a child, and a parade of the kinds the rules seldom or never send (a cart over two lanes, thrown ones)
 *   --part 2  --seeds 4,11,44  --skill good,kid,slow   --kind barrel (only what begins so)   --worst (the item with the largest drop of each kind, moment by moment)   --json FILE
 *   LOOK=http://127.0.0.1:5298/drum-look.html   another server
 * scale   = what the matrix of the drawn body really holds. Dead things: each axis by itself, the worst one counts (they have no squash). Bug: across (x), the axis that never breathes. Spider: across, averaged over
 *           one breath (1.5 s); its raw value may differ by BREATH more. Big thief: cube root of z*z*y of his core, in which his squash cancels out exactly. `squash` = how much height/width changes, only told.
 * height  = pixels at 1280x720 of an upright box as tall as the body at that scale, where the body is, but always 1 unit above the road: turning, rolling, bobbing, rising do not touch it.
 *           `placed` (only told, never judged) = the same at its true height: the camera looks down a little, so who sinks by some units goes a little away from the lens.
 * drop    = how much smaller it is than at any earlier moment of the same approach at which it was farther away. `real`: through the camera of the game; `item`: through a camera that stands still behind the hero with one lens, so
 *           this is the thing's own fault; `camera` = what the same thing with the scale 1 all the way loses through the real camera (it moves back, rises, or its lens changes).
 * Exit code 1: scale varies by more than 2 %, or the real height drops by more than 3 % while the distance shrinks, or a kind was never seen.
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import { chromiumPath } from '../browser.mjs';
const o = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const n = a[i + 1]; o[a[i].slice(2)] = n === undefined || n.startsWith('--') ? true : (i++, n); } }
const SCALE = 0.02, DROP = 0.03, BREATH = 0.04, list = (x, d) => String(x ?? d).split(','), url = process.env.LOOK ?? 'http://127.0.0.1:5240/drum-look.html', parts = list(o.part, '0,1,2'), seeds = list(o.seeds, '4,11'), skills = list(o.skill, 'good,kid');
/** What a full run must have seen. */
const ALL = ['barrel 1', 'barrel 2', 'cart 1', 'cart 2', 'log', 'beam', 'barrel 1 thrown', 'barrel 2 thrown', 'cart 1 thrown', 'cart 2 thrown', 'log thrown', 'beam thrown', 'bug', 'bug from the thief', 'spider', 'thief', 'thief beaten', 'thief cameo'];

/** In the page: installs window.__size. Reads only what is drawn. */
async function install() {
  const L = window.__look, show = L.show, src = '/src/drum-nou/', { loadModel } = await import('/src/joc/art/load.ts'), { piece } = await import(`${src}art/thief-enamel.ts`), [things, hoti] = await Promise.all([loadModel('drum/cast-obiecte'), loadModel('drum/cast-hoti')]);
  show.renderer.setPixelRatio(0.2);
  // Which drawn mesh is which node of the models: by the number of its points and its first ones.
  const sign = (g) => { const p = g.getAttribute('position'), s = []; for (let i = 0; i < Math.min(40, p.count); i++) s.push(p.getX(i).toFixed(3), p.getY(i).toFixed(3), p.getZ(i).toFixed(3)); return `${p.count}:${s}`; };
  const names = new Map(); for (const [m, ns] of [[things, ['boulder', 'giant', 'cart', 'wagon', 'log', 'trunk']], [hoti, ['ladybird', 'moth', 'cricket', 'bumble', 'spider']]]) for (const n of ns) names.set(sign(m === hoti ? piece(m, n) : m.part(n).geometry), n);
  const mesh = {}, box = {}; show.things.root.traverse((x) => { if (!x.isInstancedMesh) return; const n = names.get(sign(x.geometry)); if (n) { mesh[n] = x; x.geometry.computeBoundingBox(); box[n] = [x.geometry.boundingBox.min.y, x.geometry.boundingBox.max.y]; } });
  const lost = [...names.values()].filter((n) => !mesh[n]); if (lost.length) throw new Error(`not found in the scene: ${lost}`);
  box.trunk = [0, 0.6]; /* without its ropes */ box.thief = [-0.6, 1];
  const core = show.thief.root.getObjectByName('thief_body').parent, V3 = core.position.constructor, nodes = (t) => t.kind === 'barrel' ? [t.places.length > 1 ? 'giant' : 'boulder'] : t.kind === 'cart' ? [t.places.length > 1 ? 'wagon' : 'cart'] : t.kind === 'log' ? ['log'] : t.kind === 'beam' ? ['trunk'] : t.kind === 'spider' ? ['spider'] : [['ladybird', 'bumble', 'moth', 'cricket'][(t.skin ? 2 : 0) + ((t.id >> 1) & 1)]]; /* the bugs: whoOf() in art/cast/bug.ts */
  const still = show.view.camera.clone(); still.clearViewOffset(); still.aspect = 16 / 9; still.fov = 62; still.updateProjectionMatrix(); const A = new V3(), B = new V3();
  const tall = (c, x, y, z, b, k) => { A.set(x, y + b[0] * k, z).project(c); B.set(x, y + b[1] * k, z).project(c); return Math.abs(A.y - B.y) * 360; };
  const items = new Map(), axes = (m, i) => [0, 4, 8].map((j) => Math.hypot(m[i + j], m[i + j + 1], m[i + j + 2]));
  const note = (key, kind, v, t, m, i, node, live) => {
    const s = axes(m, i), x = m[i + 12], y = m[i + 13], z = m[i + 14], dead = 'barrel cart log beam'.includes(t.kind), size = dead ? s[1] : t.kind === 'thief' ? Math.cbrt(s[2] * s[2] * s[1]) : s[0];
    let it = items.get(key); if (!it) items.set(key, it = { kind, rows: [] }); const h = v.hero; still.position.set(0, 2.72, h.z - 3.75); still.up.set(0, 1, 0); still.lookAt(0, 1.2, h.z + 8); still.updateMatrixWorld();
    const c = show.view.camera, b = box[node]; it.rows.push({ t: +v.time.toFixed(3), left: t.left, d: z - h.z, x, y, s, size, squash: dead ? 1 : s[1] / s[0], real: tall(c, x, 1, z, b, size), item: tall(still, x, 1, z, b, size), camera: tall(c, x, 1, z, b, 1), placed: tall(c, x, y, z, b, size), fov: c.fov, back: h.z - c.position.z, live });
  };
  const sample = (v, run, clock, cameo = false) => {
    // every thing takes the nearest body that is drawn of its kind, the nearest pairs first; those already decided take theirs, too, and are not measured
    const pairs = [], taken = new Set(), had = new Set(); for (const t of v.things) if (t.kind !== 'thief') for (const n of nodes(t)) { const m = mesh[n]; if (m.visible) for (let i = 0; i < m.count; i++) { const e = m.instanceMatrix.array, dx = e[i * 16 + 12] - (t.kind === 'beam' ? e[i * 16 + 12] : t.x), dz = e[i * 16 + 14] - t.z; if (Math.abs(dz) < 26) pairs.push([Math.abs(dz) + 0.3 * Math.abs(dx), t, n, i]); } }
    const boss = v.things.find((t) => t.kind === 'thief'); pairs.sort((a, b) => a[0] - b[0]); for (const [, t, n, i] of pairs) { if (taken.has(n + i) || had.has(t.id)) continue; taken.add(n + i); had.add(t.id); const key = `${run} #${t.id}`, lane = t.kind === 'barrel' || t.kind === 'cart' ? ` ${t.places.length}` : ''; if ((t.state !== 'coming' && t.state !== 'near') || t.left <= 0) continue; note(key, items.get(key)?.kind ?? t.kind + lane + (t.thrown ? ' thrown' : t.kind === 'bug' && boss && Math.abs(t.z - boss.z) < 4 && t.k < 0.12 ? ' from the thief' : ''), v, t, mesh[n].instanceMatrix.array, i * 16, n, true); }
    if (!show.thief.root.visible) return; const down = show.thief.act === 'down', t = boss ?? (down ? { kind: 'thief', left: 0 } : cameo || v.part === 0 ? { kind: 'thief', left: 0, cameo: true } : null); if (!t || Math.hypot(...axes(core.matrixWorld.elements, 0)) < 0.01) return;
    note(`${run} ${down ? 'beaten' : t.cameo ? 'cameo' : 'thief'}`, down ? 'thief beaten' : t.cameo ? 'thief cameo' : 'thief', v, t, core.matrixWorld.elements, 0, 'thief', !down);
  };
  const play = (run, until) => { let quiet = 0; for (let t = 0.05; t < until; t += 0.05) { L.to(t); const v = L.view; sample(v, run); if (v.at === 'run') quiet = 0; else if (++quiet > 30) break; } };
  /** One of each dead thing by hand, also what the rules never send: thrown or not, one lane or two. The camera of the game behind him, who steps aside, jumps, squats. */
  const parade = async () => {
    const { fakeRoad } = await import(`${src}fake.ts`), { LANDS, LANE } = await import(`${src}types.ts`), { HIGH, ROLL, ARC } = await import(`${src}tuning.ts`); let id = 9000;
    for (const [kind, two] of [['barrel', 0], ['barrel', 1], ['cart', 0], ['cart', 1], ['log', 0], ['beam', 0]]) for (const thrown of [false, true]) {
      show.reset(); const SPEED = 7, SEEN = 3.3, touch = 3.6, lane = kind === 'barrel' || kind === 'cart', x = two ? -LANE / 2 : 0, one = { id: ++id, kind, places: lane ? (two ? [0, 1] : [0]) : [-1, 0, 1], group: 1, degrees: 0, thrown: thrown || undefined };
      for (let n = 0, t = 0; t < touch; t = ++n / 60) {
        const v = fakeRoad(t), left = touch - t, h = v.hero, k = 1 - left / SEEN; v.part = thrown ? 2 : 1; v.things = []; h.z = 60 + t * SPEED; h.speed = SPEED; h.x = lane ? LANE * Math.min(1, Math.max(0, (0.6 - left) / 0.2)) * (two ? -1 : 1) * -1 : 0; h.y = kind === 'log' && left < 0.36 ? 1.3 * (1 - (left / 0.36) ** 2) : 0; h.act = h.y > 0 ? 'jump' : kind === 'beam' && left < 0.4 ? 'duck' : 'move';
        if (left <= SEEN) { Object.assign(one, { x, y: HIGH[kind], z: 60 + touch * SPEED + (lane ? left * ROLL : 0), left, k, state: 'coming', since: SEEN - left }); if (thrown && k < LANDS) { const u = k / LANDS, from = h.z + 15; one.x = x * u; one.y = 2.2 + (HIGH[kind] - 2.2) * u + 4 * ARC * u * (1 - u); one.z = from + (one.z - from) * u; } v.things = [one]; }
        show.step(v, [], 1 / 60); if (n % 3 === 0) sample(v, 'parade');
      }
    }
  };
  window.__size = { play, parade, items: () => [...items] };
}

const b = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), err = [], items = [];
const work = []; for (const part of parts) for (const seed of seeds) for (const skill of skills) work.push({ part, seed, skill }); work.push({ part: '1', seed: '4', skill: 'good', parade: true });
async function one({ part, seed, skill, parade }) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), run = parade ? 'parade' : `part ${part} seed ${seed} ${skill}`; p.on('pageerror', (e) => err.push(`${run}: ${String(e.stack ?? e).slice(0, 300)}`)); p.on('console', (m) => /drum (cast|stage)/.test(m.text()) && err.push(`${run}: ${m.text().slice(0, 300)}`));
  try { await p.goto(`${url}?${new URLSearchParams({ part, seed, skill, shots: '1', only1: '1' })}`); await p.waitForFunction(() => window.__ready || window.__error, null, { timeout: 90000 }); const bad = await p.evaluate(() => window.__error); if (bad) throw new Error(bad); await p.evaluate(install); await p.evaluate(([y, r]) => y ? window.__size.parade() : window.__size.play(r, 75), [!!parade, run]); for (const [key, it] of await p.evaluate(() => window.__size.items())) items.push({ key, ...it }); }
  catch (e) { err.push(`${run}: ${e.message ?? e}`); } finally { await p.close(); }
}
await Promise.all([0, 1, 2].map(async () => { for (let w; (w = work.shift());) await one(w); })); await b.close();

/** Largest loss against any earlier moment of the same approach at which it was farther away by NEARER units (hanging in the same place it may rise or sink, or the camera may step back: that is no approach). An approach ends where it goes away again by more than AWAY units (the big thief does, many times). */
const AWAY = 0.5, NEARER = 0.25, drop = (rows, k) => { let best = { part: 0, px: 0, at: null }; for (let i = 1; i < rows.length; i++) { let most = null, far = rows[i].d; for (let j = i - 1; j >= 0 && rows[j].d >= far - AWAY; j--) { far = Math.max(far, rows[j].d); if (rows[j].d >= rows[i].d + NEARER && (!most || rows[j][k] > most[k])) most = rows[j]; } if (!most) continue; const part = 1 - rows[i][k] / most[k]; if (part > best.part) best = { part, px: most[k] - rows[i][k], at: rows[i], was: most }; } return best; };
const span = (a) => { const lo = Math.min(...a), hi = Math.max(...a); return { lo, hi, by: hi / Math.max(1e-6, lo) - 1 }; };
const calm = (rows) => rows.map((r) => { const w = rows.filter((q) => Math.abs(q.t - r.t) <= 0.75); return w.reduce((s, q) => s + q.size, 0) / w.length; }).filter((_, i) => rows[i].t - rows[0].t >= 0.7 && rows.at(-1).t - rows[i].t >= 0.7);
const kinds = new Map();
for (const it of items) {
  if (o.kind && !it.kind.startsWith(o.kind) || it.rows.length < 4) continue; const R = it.rows, dead = /^(barrel|cart|log|beam)/.test(it.kind), raw = dead ? [0, 1, 2].map((a) => span(R.map((r) => r.s[a]))).sort((a, b) => b.by - a.by)[0] : span(R.map((r) => r.size)), spider = it.kind === 'spider', smooth = spider ? calm(R) : null, slow = spider ? (smooth.length ? span(smooth).by : 0) : 0;
  const gone = it.kind === 'thief beaten' || it.kind === 'thief cameo', real = drop(R, 'real'), k = kinds.get(it.kind) ?? { n: 0, lo: Infinity, hi: 0, by: 0, slow: 0, squash: 0, far: 0, near: Infinity, real: { part: 0, px: 0 }, item: { part: 0, px: 0 }, camera: { part: 0, px: 0 }, placed: { part: 0, px: 0 }, worst: null, bad: 0 }; kinds.set(it.kind, k);
  k.n++; k.lo = Math.min(k.lo, raw.lo); k.hi = Math.max(k.hi, raw.hi); k.by = Math.max(k.by, raw.by); k.slow = Math.max(k.slow, slow); k.squash = Math.max(k.squash, span(R.map((r) => r.squash)).by); k.far = Math.max(k.far, ...R.map((r) => r.d)); k.near = Math.min(k.near, ...R.map((r) => r.d));
  for (const c of ['item', 'camera', 'placed']) { const d = drop(R, c); if (d.part > k[c].part) k[c] = d; } if (real.part >= k.real.part) { k.real = real; k.worst = it; }
  const wrong = [(spider ? raw.by > SCALE + BREATH || slow > SCALE : raw.by > SCALE) && 'scale', !gone && real.part > DROP && 'height'].filter(Boolean); if (wrong.length) k.bad++; for (const w of wrong) (k.why ??= new Set()).add(w);
}
const pc = (x) => `${(x * 100).toFixed(1)}%`, dp = (d) => `${pc(d.part)} ${d.px.toFixed(0)}px`.padStart(12); let fail = false;
console.log(`${'kind'.padEnd(20)} items   distance     scale from..to   within one item   drop on screen: real   of the item   of the camera     (placed)   squash`);
for (const [name, k] of [...kinds].sort((a, b) => (ALL.indexOf(a[0]) + 99) - (ALL.indexOf(b[0]) + 99))) { fail ||= k.bad > 0; console.log(`${name.padEnd(20)} ${String(k.n).padStart(5)} ${`${k.far.toFixed(0)}..${k.near.toFixed(1)}`.padStart(10)} ${`${k.lo.toFixed(3)}..${k.hi.toFixed(3)}`.padStart(18)} ${(pc(k.by) + (name === 'spider' ? ` (${pc(k.slow)} calm)` : '')).padStart(17)} ${dp(k.real).padStart(22)} ${dp(k.item).padStart(13)} ${dp(k.camera).padStart(15)} ${dp(k.placed)} ${pc(k.squash).padStart(8)}   ${k.bad ? `BAD ${[...k.why].join('+')} (${k.bad} of ${k.n})` : 'ok'}`); }
if (o.worst) for (const [name, k] of kinds) { console.log(`\n${name}: ${k.worst.key}, worst at t=${k.real.at?.t}, against t=${k.real.was?.t}\n   time   left   dist  scale   real px  item px  camera px   lens  camera behind`); k.worst.rows.forEach((r, i, a) => (a.length < 30 || i % Math.ceil(a.length / 30) === 0 || r === k.real.at || r === k.real.was) && console.log([r.t.toFixed(2), r.left.toFixed(2), r.d.toFixed(2), r.size.toFixed(3), r.real.toFixed(1), r.item.toFixed(1), r.camera.toFixed(1), r.fov.toFixed(1), r.back.toFixed(2)].map((x) => x.padStart(8)).join(''))); }
if (typeof o.json === 'string') writeFileSync(o.json, JSON.stringify(items));
const never = o.kind || o.part || o.skill || o.seeds ? [] : ALL.filter((k) => !kinds.has(k)); if (never.length) { fail = true; console.log(`never seen: ${never.join(', ')}`); }
console.log(`errors: ${err.length ? [...new Set(err)].slice(0, 6).join('\n  ') : 'none'}`); console.log(fail || err.length ? 'FAILED: something changes its size on the way' : 'ok: everything keeps its size, and grows on the screen as it comes'); if (fail || err.length) process.exitCode = 1;
