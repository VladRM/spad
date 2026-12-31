/**
 * dragon-look.html: one moment of the ball game, frozen or running.
 *   ?at=serve|in|out|lob|coal|wave|tail|fire|twin|past|struck|dizzy|great|won|idle  &t=1.2 (frozen at this second; without: runs again and again)  &hero=left  &from=-1 (tail)  &lane=0  &still=1 (he does not answer)  &freed=8  &deg=30  &wear=crabShield,…
 *   ?at=sim … only through __look: the real rules played by the bot (&phase=0..2 &seed= &kid &body).
 *   window.__look.to(at, t, options) draws another moment (scripts/dragon/look.mjs).
 */
import { FakeGame, type FakeOptions, type Moment } from './fake.ts';
import { GOOD, KID, SunBot } from '../bot.ts';
import { SunGame } from '../sim.ts';
import { SunShow } from './stage.ts';

const q = new URLSearchParams(location.search), canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!, show = new SunShow(canvas), STEP = 1 / 60;
const options = (p: URLSearchParams): FakeOptions => ({ still: p.has('still'), from: p.get('from') === '-1' ? -1 : 1, lane: Number(p.get('lane') ?? 0), freed: Number(p.get('freed') ?? 8), deg: Number(p.get('deg') ?? 25) });
const LONG: Record<Moment, number> = { idle: 9, serve: 1.6, in: 2.6, out: 2.6, lob: 3.5, coal: 2.9, wave: 2.6, tail: 2.3, fire: 2.9, twin: 3.3, past: 2.6, struck: 3.2, dizzy: 3, great: 5, won: 7 };
/** Plays a moment up to `t` without drawing, after a second of standing still; then one picture. */
function to(at: Moment, t: number, search = location.search) {
  const o = options(new URLSearchParams(search)); show.reset(); const calm = new FakeGame('idle', at === 'great' || at === 'won' ? { ...o, freed: 50 } : o); for (let i = 0; i < 50; i++) show.step(calm.view, calm.tick(STEP), STEP);
  const g = new FakeGame(at, o); g.view.time = calm.view.time; const start = g.view.time; let sum = 0; const run = shifted(g, start); while (sum < t - 1e-6) { const d = Math.min(STEP, t - sum); sum += d; show.step(run.view, run.tick(d), d); } show.draw(); return `${at} ${t.toFixed(2)}`;
}
/** The fake begins at 0, the stage has been running: same moment, later clock. */
function shifted(g: FakeGame, by: number) { g.view.time = 0; const view = { ...g.view }; return { view, tick(dt: number) { const e = g.tick(dt); Object.assign(view, g.view); view.time = g.view.time + by; return e; } }; }
/** The real rules with the bot, from the beginning of a phase to second t; goes on from the last picture when it can. */
let real: { key: string; game: SunGame; bot: SunBot; now: number; t: number; seen: string[] } | null = null;
function sim(t: number, search = location.search) {
  const p = new URLSearchParams(search), key = search; if (!real || real.key !== key || real.t > t) { show.reset(); const game = new SunGame({ seed: Number(p.get('seed') ?? 4), phase: Number(p.get('phase') ?? 0) as 0 | 1 | 2, body: p.has('body') }); real = { key, game, bot: new SunBot({ seed: 3, skill: p.has('kid') ? KID : GOOD, camera: false }), now: 1e6, t: 0, seen: [] }; game.start(real.now); void real.bot.start(); }
  const r = real; while (r.t < t - 1e-6) { r.now += STEP * 1000; r.t += STEP; for (const i of r.bot.poll(r.now, r.game.view)) r.game.push(i); r.game.tick(r.now); const e = r.game.drain(); for (const x of e) r.seen.push(`${r.t.toFixed(2)} ${x.type}${'kind' in x ? `:${x.kind}` : ''}`); show.step(r.game.view, e, STEP); } show.draw(); const v = r.game.view; return `${t.toFixed(2)} ${v.dragon.act} ${v.dragon.doing ?? ''} ${v.hero.act}`;
}
declare global { interface Window { __ready?: boolean; __error?: string; __look?: unknown } }
try {
  await show.load({ rewards: q.get('wear')?.split(',') ?? ['crabShield', 'beetleHorns'], hand: q.get('hero') === 'left' ? 'left' : 'right' }); const at = (q.get('at') ?? 'in') as Moment; window.__look = { to: (at: string, t: number, s?: string) => at === 'sim' ? sim(t, s) : to(at as Moment, t, s), seen: () => real?.seen, show, frames: [] as number[] };
  if (q.has('t')) info.textContent = to(at, Number(q.get('t')));
  else if (!q.has('shots')) { let g = shifted(new FakeGame(at, options(q)), 0), sum = 0, was = performance.now(), by = 0; const frames = (window.__look as { frames: number[] }).frames; const go = (now: number) => { const dt = Math.min(0.05, (now - was) / 1000); frames.push(now - was); was = now; sum += dt; if (sum > LONG[at]) { by += sum; sum = 0; if (at === 'great' || at === 'won') { show.reset(); } g = shifted(new FakeGame(at, options(q)), by); } show.render(g.view, g.tick(dt), dt); info.textContent = `${at} ${sum.toFixed(2)}  gpu ${show.cost.gpu?.toFixed(1) ?? '?'} ms  ${show.cost.calls} calls  ${(show.cost.triangles / 1000).toFixed(0)}k`; requestAnimationFrame(go); }; requestAnimationFrame(go); }
  addEventListener('resize', () => show.resize()); window.__ready = true;
} catch (e) { window.__error = String((e as Error).stack ?? e); console.error(e); }
export {};
