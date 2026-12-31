/**
 * The road through RoadShow, for looking at it (development only): drum-look.html, driven by scripts/drum/look.mjs. The real rules played by the bot, with a clock of its own, so that the same address gives the same pictures.
 *   part=0|1|2  arena=1  skill=good|kid|slow  seed=4   fake=web (one kind of thing, without rules)   wear=a,b  hand=left
 *   hide=town,hero (parts left out)   only=things   light: slow=0.25
 * Without `shots` it simply plays: space = stop, n = one picture.
 */
import { GOOD, KID, RoadBot, SLOW } from '../bot.ts';
import { fakeEvents, fakeRoad } from '../fake.ts';
import { Road } from '../sim.ts';
import type { Part, RoadEvent, RoadView, ThingKind } from '../types.ts';
import { missing, RoadShow } from './stage.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), STEP = 1 / 60, canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!;
interface Play { readonly view: RoadView; tick(dt: number): RoadEvent[] }
function rules(): Play { const seed = num('seed', 4), skill = { good: GOOD, kid: KID, slow: SLOW }[q.get('skill') ?? 'good'] ?? GOOD, r = new Road({ seed, part: num('part', 0) as Part, arena: q.has('arena'), only: q.has('only1'), body: skill.camera }), b = new RoadBot({ seed, skill }); let now = 1e6; r.start(now); b.poll(now, r.view); return { view: r.view, tick(dt) { now += dt * 1000; for (const i of b.poll(now, r.view)) r.push(i); r.tick(now); const e = r.drain(); if (r.view.state === 'lost' && r.view.hero.since > 1.6) r.retry(now); return e; } }; }
function fake(): Play { const o = { only: (q.get('fake') || undefined) as ThingKind | undefined, good: !q.has('bad'), fight: q.has('arena') }, p = { view: fakeRoad(0, o), tick(dt: number) { const v = fakeRoad(p.view.time + dt, o), e = fakeEvents(p.view, v); p.view = v; return e; } }; return p; }
const show = new RoadShow(canvas), play = q.has('fake') ? fake() : rules(); let time = 0, last: string[] = [], hold = false, one = false; const seen: { type: string; at: number; what: string }[] = [], most = { calls: 0, triangles: 0, part: {} as Record<string, [number, number]> }, frames: number[] = [], late: string[] = [];
const roots = () => ({ town: show.town?.root, things: show.things?.root, thief: show.thief?.root, hero: show.hero?.root, recruits: show.seats.map((s) => s.rig.root), fx: show.fx.root });
/** What a part costs now: meshes that are drawn and their triangles (without the shadow). */
function count() { for (const [name, r] of Object.entries(roots())) { let n = 0, tri = 0; for (const root of [r ?? []].flat()) if (root.visible) root.traverseVisible((o) => { const m = o as any; if (!m.isMesh || m.isInstancedMesh && !m.count) return; const g = m.geometry, c = Math.min(g.index ? g.index.count : g.attributes.position.count, g.drawRange.count); n += Array.isArray(m.material) ? g.groups.length : 1; tri += c / 3 * (m.isInstancedMesh ? m.count : g.instanceCount && g.instanceCount !== Infinity ? g.instanceCount : 1); }); const w = most.part[name] ??= [0, 0]; w[0] = Math.max(w[0], n); w[1] = Math.max(w[1], Math.round(tri)); } most.calls = Math.max(most.calls, show.cost.calls); most.triangles = Math.max(most.triangles, show.cost.triangles); }
function hide() { const r = roots() as Record<string, any>, only = q.get('only')?.split(','), no = q.get('hide')?.split(',') ?? []; for (const k in r) if (only ? !only.includes(k) : no.includes(k)) for (const x of [r[k]].flat()) if (x) x.visible = false; }
function step(dt: number) { const e = play.tick(dt); time += dt; for (const x of e) { const w = x as any, what = [x.type, w.kind, w.ask, w.special ? 'special' : w.nth].filter((s) => s !== undefined && s !== null && s !== '').join(':'); if (x.type !== 'lamp') last = [...last, what].slice(-3); seen.push({ type: x.type, at: time, what }); } show.step(play.view, e, dt); hide(); }
const text = () => { const v = play.view, g = v.recruits.find((x) => x.id === v.focus); return `${time.toFixed(2)}s ${v.at} ${v.hero.act}${g ? ` / ${g.act} ${g.blow ?? ''}` : ''}  ${last.join(' ')}`; };
/** Runs on to `t` and draws. */
function to(t: number) { while (time + 0.004 < t || !time) step(STEP); const was = new Set(show.renderer.info.programs?.map((p) => p.cacheKey)); show.renderer.render(show.scene, show.view.camera); count(); for (const p of show.renderer.info.programs ?? []) if (!was.has(p.cacheKey)) late.push(`${time.toFixed(2)}s ${(p as any).name || (p as any).type} ${p.cacheKey.replace(/\s+/g, ' ').slice(0, 90)}…${p.cacheKey.slice(-60)}`); return text(); }
/** Time of the n-th event `mark` = type or a longer beginning of "type:kind:ask:nth"; runs a second road for it. */
function find(mark: string, n: number) { const p = q.has('fake') ? fake() : rules(); for (let t = STEP; t < 200; t += STEP) for (const x of p.tick(STEP)) { const w = x as any, what = [x.type, w.kind, w.ask, w.special ? 'special' : w.nth].filter((s) => s !== undefined && s !== null && s !== '').join(':'); if (what.startsWith(mark) && --n <= 0) return t; } return -1; }

async function begin() {
  const at = performance.now(); await show.load({ rewards: (q.get('wear') ?? '').split(',').filter(Boolean), hand: q.get('hand') === 'left' ? 'left' : 'right', onProgress: (k) => { info.textContent = `${Math.round(k * 100)}%`; } }); info.textContent = ''; if (q.has('bright')) show.bright = true; if (q.has('aside')) show.aside(true);
  const shaders = () => show.renderer.info.programs?.length ?? 0, first = shaders(); Object.assign(window, { __look: { to, find, late, seen, most, frames, loaded: performance.now() - at, missing: [...missing], show, get view() { return play.view; }, get time() { return time; }, shaders: () => [first, shaders()] } }); if (q.has('shots')) { show.renderer.setPixelRatio(1); show.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); return; }
  window.addEventListener('resize', () => show.resize()); window.addEventListener('keydown', (e) => { if (e.key === ' ') hold = !hold; if (e.key === 'n') one = true; }); for (const from = num('from', 0); time < from;) step(STEP); let was = performance.now(), n = 0;
  const loop = () => { requestAnimationFrame(loop); const p = performance.now(), ms = p - was; was = p; if (!hold || one) { frames.push(ms); step(one ? STEP : Math.min(0.05, ms / 1000) * num('slow', 1)); one = false; } show.draw(); if (++n % 20 === 0) { count(); const c = show.cost; info.textContent = `${text()}\n${c.calls} calls  ${c.triangles} triangles  gpu ${c.gpu?.toFixed(1) ?? '?'} ms${missing.size ? `  stand-ins: ${[...missing].join(' ')}` : ''}`; } }; loop();
}
begin().then(() => { (window as any).__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); (window as any).__error = String(e?.stack ?? e); });
