/**
 * The flight through FlightShow, for looking at it (development only): zbor-look.html, driven by scripts/zbor/look.mjs. The real rules played by the bot, with a clock of its own, so that the same address gives the same pictures.
 *   part=0|1|2  only=1  skill=good|kid|slow  seed=4  body=1  hide=world,hero  show=mount (only these)  slow=0.25  bad=1 (nobody flies)  fake=1 (chapter 2 by script: fake.ts)
 * Without `shots` it simply plays: space = stop, n = one picture.
 */
import { FakeFall } from './fake.ts';
import { FlightBot, GOOD, KID, SLOW } from './bot.ts';
import { Flight } from './sim.ts';
import type { Chapter, FlightEvent, FlightView } from './types.ts';
import { FlightShow } from './view/stage.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), STEP = 1 / 60, canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!;
function rules() { if (q.has('fake')) { const g = new FakeFall({ fail: q.has('fail'), crash: q.has('crash'), at: q.get('at') ?? '' }); let n = 1e6; g.start(n); return { view: g.view as FlightView, tick(dt: number): FlightEvent[] { n += dt * 1000; g.tick(n); return g.drain(); } }; } const seed = num('seed', 4), body = q.has('body'), f = new Flight({ seed, chapter: num('part', 0) as Chapter, only: q.has('only'), body }), b = new FlightBot({ seed, skill: { good: GOOD, kid: KID, slow: SLOW }[q.get('skill') ?? 'good'] ?? GOOD, body }); let now = 1e6, lost = 0; f.start(now); return { view: f.view as FlightView, tick(dt: number): FlightEvent[] { now += dt * 1000; if (!q.has('bad')) for (const i of b.poll(now, f.view)) f.push(i); f.tick(now); const e = f.drain(); if (f.view.state === 'lost' && (lost += dt) > 1.6) { lost = 0; f.retry(now); } return e; } }; }
const show = new FlightShow(canvas), play = rules(); let time = 0, last: string[] = [], hold = false, one = false; const seen: { type: string; at: number; what: string }[] = [], most = { calls: 0, triangles: 0, part: {} as Record<string, [number, number]> }, frames: number[] = [], late: string[] = [];
const roots = () => ({ world: show.world?.root, blocks: show.blocks?.root, mount: show.mount?.root, hero: show.hero?.root, dragon: show.dragon?.root, flock: show.flock?.root, pit: show.pit?.root, shaft: show.shaft?.root, sun: (show as any).parts?.find((x: any) => x[0] === 'sun')?.[1].root, fx: show.fx?.root }) as Record<string, any>;
/** What a part costs now: meshes that are drawn and their triangles (without the shadow). */
function count() { for (const [name, root] of Object.entries(roots())) { let n = 0, tri = 0; if (root?.visible) root.traverseVisible((o: any) => { if (!o.isMesh || !o.layers.isEnabled(0) || o.isInstancedMesh && !o.count) return; const g = o.geometry, c = Math.min(g.index ? g.index.count : g.attributes.position.count, g.drawRange.count); n++; tri += c / 3 * (o.isInstancedMesh ? o.count : g.instanceCount && g.instanceCount !== Infinity ? g.instanceCount : 1); }); const w = most.part[name] ??= [0, 0]; w[0] = Math.max(w[0], n); w[1] = Math.max(w[1], Math.round(tri)); } most.calls = Math.max(most.calls, show.cost.calls); most.triangles = Math.max(most.triangles, show.cost.triangles); }
function hide() { const r = roots(), only = q.get('show')?.split(','), no = q.get('hide')?.split(',') ?? []; for (const k in r) if (only ? !only.includes(k) : no.includes(k)) if (r[k]) r[k].visible = false; }
const name = (x: any) => [x.type, x.what ?? x.act ?? x.kind ?? x.by ?? x.index, x.hp].filter((s) => s !== undefined && s !== null && s !== '').join(':');
function step(dt: number) { const e = play.tick(dt); time += dt; for (const x of e) { if (x.type !== 'spark') last = [...last, name(x)].slice(-3); seen.push({ type: x.type, at: time, what: name(x) }); } show.step(play.view, e, dt); hide(); }
const text = () => { const v = play.view, f = v.flyer; return `${time.toFixed(2)}s ch${v.chapter} ${v.state} x${f.x.toFixed(1)} y${f.y.toFixed(1)} ${v.dragon.mood} ${v.dragon.act ?? ''} sc${v.scene.toFixed(2)} ${last.join(' ')}`; };
/** Runs on to `t` and draws. */
function to(t: number) { while (time + 0.004 < t || !time) step(STEP); const was = new Set(show.renderer.info.programs?.map((p) => p.cacheKey)); show.renderer.render(show.scene, show.view.camera); count(); for (const p of show.renderer.info.programs ?? []) if (!was.has(p.cacheKey)) late.push(`${time.toFixed(2)}s ${(p as any).name || (p as any).type} ${p.cacheKey.replace(/\s+/g, ' ').slice(0, 90)}…`); return text(); }
/** Time of the n-th event `mark` = the beginning of "type:what"; runs a second flight for it. */
function find(mark: string, n: number) { const p = rules(); for (let t = STEP; t < 260; t += STEP) for (const x of p.tick(STEP)) if (name(x).startsWith(mark) && --n <= 0) return t; return -1; }

async function begin() {
  const at = performance.now(); await show.load({ rewards: (q.get('wear') ?? '').split(',').filter(Boolean), hand: q.get('hand') === 'left' ? 'left' : 'right', onProgress: (k) => { info.textContent = `${Math.round(k * 100)}%`; } }); info.textContent = ''; if (q.has('bright')) show.bright = true; if (q.has('aside')) show.aside(true);
  const shaders = () => show.renderer.info.programs?.length ?? 0, first = shaders(); Object.assign(window, { __look: { to, find, late, seen, most, frames, loaded: performance.now() - at, show, get view() { return play.view; }, get time() { return time; }, shaders: () => [first, shaders()] } }); if (q.has('shots')) { show.renderer.setPixelRatio(1); show.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); return; }
  window.addEventListener('resize', () => show.resize()); window.addEventListener('keydown', (e) => { if (e.key === ' ') hold = !hold; if (e.key === 'n') one = true; }); for (const from = num('from', 0); time < from;) step(STEP); let was = performance.now(), n = 0;
  const loop = () => { requestAnimationFrame(loop); const p = performance.now(), ms = p - was; was = p; if (!hold || one) { frames.push(ms); step(one ? STEP : Math.min(0.05, ms / 1000) * num('slow', 1)); one = false; } show.draw(); if (++n % 20 === 0) { count(); const c = show.cost; info.textContent = `${text()}\n${c.calls} calls  ${c.triangles} triangles  gpu ${c.gpu?.toFixed(1) ?? '?'} ms`; } }; loop();
}
begin().then(() => { (window as any).__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); (window as any).__error = String(e?.stack ?? e); });
