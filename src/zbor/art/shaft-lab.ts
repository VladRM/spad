/**
 * Workshop of the shaft (development only): zbor-shaft.html. The real rules, played by the bot, in the real stage, with the shaft put into it from outside; driven like zbor-look.html:
 *   LOOK=http://127.0.0.1:5240/zbor-shaft.html node scripts/zbor/look.mjs --part 2 --only --for 40 --every 1500 --shots DIR        (--mark stretch:clock, burst, crash … as there)
 *   drop=1   the pilot lets go in the clockwork with one heart left, until he has lost once: how it begins again there
 *   plain=1  without hero, dragons and effects        (the stage has its own shaft: it is used; only a stage without one gets it from here)
 */
import { FlightBot, GOOD, KID, SLOW } from '../bot.ts';
import { Flight } from '../sim.ts';
import type { Chapter, FlightEvent, FlightView } from '../types.ts';
import { FlightShow } from '../view/stage.ts';
import { makeShaft, type Shaft } from './shaft.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), STEP = 1 / 60, canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!;
function rules() { const seed = num('seed', 4), body = q.has('body'), f = new Flight({ seed, chapter: num('part', 2) as Chapter, only: true, body }), b = new FlightBot({ seed, skill: { good: GOOD, kid: KID, slow: SLOW }[q.get('skill') ?? 'good'] ?? GOOD, body }); let now = 1e6, lost = 0, drop = q.has('drop'); f.start(now); return { view: f.view as FlightView, tick(dt: number): FlightEvent[] { now += dt * 1000; const idle = q.has('bad') || drop && f.view.stretch === 'clock'; if (idle && drop) (f as any).f.hearts = Math.min(1, f.view.flyer.hearts); if (!idle) for (const i of b.poll(now, f.view)) f.push(i); f.tick(now); const e = f.drain(); if (f.view.state === 'lost' && (lost += dt) > 1.6) { lost = 0; drop = false; f.retry(now); } return e; } }; }
const show = new FlightShow(canvas), play = rules(); let shaft: Shaft | null = null, time = 0; const seen: { type: string; at: number; what: string }[] = [], most = { calls: 0, triangles: 0, part: {} as Record<string, [number, number]> }, frames: number[] = [], late: string[] = [], S = show as any;
const name = (x: any) => [x.type, x.what ?? x.act ?? x.kind ?? x.by ?? x.name ?? x.from ?? x.index, x.hp].filter((s) => s !== undefined && s !== null && s !== '').join(':');
function step(dt: number) {
  const e = play.tick(dt), t0 = S.air?.t ?? 0; time += dt; for (const x of e) seen.push({ type: x.type, at: time, what: name(x) }); show.step(play.view, e, dt);
  if (shaft) { for (const x of e) shaft.onEvent(x, play.view, S.air); shaft.update(play.view, S.air, S.air.t - t0); for (const k of ['world', 'blocks', 'pit', 'stub']) for (const o of (S[k] ?? S.parts.find((x: any) => x[0] === k)?.[1])?.root.children ?? []) if (!o.isLight) o.visible = o.visible && !shaft.shown; }
  if (q.has('plain')) for (const k of ['mount', 'hero', 'dragon', 'flock', 'fx']) if (S[k]?.root) S[k].root.visible = false;
}
const text = () => { const v = play.view, f = v.flyer; return `${time.toFixed(2)}s ${v.stretch} ${v.state} z${f.z.toFixed(0)} v${f.speed.toFixed(0)} x${f.x.toFixed(1)} y${f.y.toFixed(1)} ${v.dragon.act ?? ''} sc${v.scene.toFixed(2)} ${show.cost.calls}`; };
function count(root: any, n: string) { let c = 0, t = 0; root.traverseVisible((o: any) => { if (!o.isMesh || o.isInstancedMesh && !o.count) return; const g = o.geometry; c++; t += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.instanceCount && g.instanceCount !== Infinity ? g.instanceCount : 1); }); const w = most.part[n] ??= [0, 0]; w[0] = Math.max(w[0], c); w[1] = Math.max(w[1], Math.round(t)); most.calls = Math.max(most.calls, show.cost.calls); most.triangles = Math.max(most.triangles, show.cost.triangles); }
const tally = () => { const s = shaft ?? S.shaft; if (s) count(s.root, 'shaft'); };
function to(t: number) { while (time + 0.004 < t || !time) step(STEP); const was = new Set(show.renderer.info.programs?.map((p) => p.cacheKey)); show.renderer.render(show.scene, show.view.camera); tally(); for (const p of show.renderer.info.programs ?? []) if (!was.has(p.cacheKey)) late.push(`${time.toFixed(2)}s ${(p as any).name || (p as any).type}`); return text(); }
function find(mark: string, n: number) { const p = rules(); for (let t = STEP; t < 260; t += STEP) for (const x of p.tick(STEP)) if (name(x).startsWith(mark) && --n <= 0) return t; return -1; }
async function begin() {
  const at = performance.now(); await show.load({ rewards: [], hand: 'right', onProgress: (k) => { info.textContent = `${Math.round(k * 100)}%`; } }); info.textContent = '';
  if (!q.has('own') && !S.shaft) { shaft = makeShaft(show.world!.s); show.scene.add(shaft.root); S.dimmed(shaft.root); const t0 = performance.now(); shaft.warm(true); step(STEP); await show.renderer.compileAsync(show.scene, show.view.camera); show.renderer.render(show.scene, show.view.camera); shaft.warm(false); console.info(`shaft ready in ${Math.round(performance.now() - t0)} ms`); }
  const shaders = () => show.renderer.info.programs?.length ?? 0, first = shaders(); Object.assign(window, { __look: { to, find, late, seen, most, frames, loaded: performance.now() - at, show, shaft: shaft ?? S.shaft, get view() { return play.view; }, get time() { return time; }, shaders: () => [first, shaders()] } }); if (q.has('shots')) { show.renderer.setPixelRatio(1); show.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); return; }
  window.addEventListener('resize', () => show.resize()); let hold = false; window.addEventListener('keydown', (e) => { if (e.key === ' ') hold = !hold; }); for (const from = num('from', 0); time < from;) step(STEP); let was = performance.now(), n = 0;
  const loop = () => { requestAnimationFrame(loop); const p = performance.now(), ms = p - was; was = p; if (!hold) { frames.push(ms); step(Math.min(0.05, ms / 1000) * num('slow', 1)); } show.draw(); if (++n % 20 === 0) { tally(); const c = show.cost; info.textContent = `${text()}\n${c.calls} calls  ${c.triangles} triangles  gpu ${c.gpu?.toFixed(1) ?? '?'} ms`; } }; loop();
}
begin().then(() => { (window as any).__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); (window as any).__error = String(e?.stack ?? e); });
