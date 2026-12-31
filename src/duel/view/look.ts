/**
 * duel-look.html: one moment of the duel, frozen or running.
 *   ?at=0claw|1wave|2breath|0open|0arrive|1fall|2great|2won ...  &t=1.2 (frozen; without: runs again and again)  &from=-1  &lane=0  &plate=2  &still=1 (he does not answer)  &hero=left  &deg=60
 *   ?at=sim  the real rules played by the bot, live (&act=0..2 &seed= &kid &body).
 *   window.__look.to(at, t, options) draws another moment, 'sim' too (scripts/duel/look.mjs).
 */
import { DuelBot, GOOD, KID } from '../bot.ts';
import { Duel } from '../sim.ts';
import type { Act } from '../types.ts';
import { FakeGame, LONG, type FakeOptions } from './fake.ts';
import { DuelShow } from './stage.ts';

const q = new URLSearchParams(location.search), canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!, show = new DuelShow(canvas), STEP = 1 / 60;
const sign = (s: string | null, or: number) => (s === null ? or : Math.sign(Number(s))) as -1 | 0 | 1;
const options = (p: URLSearchParams): FakeOptions => ({ still: p.has('still'), from: (sign(p.get('from'), 1) || 1) as -1 | 1, lane: sign(p.get('lane'), 0), plate: Number(p.get('plate') ?? 0), deg: Number(p.get('deg') ?? 55) });
/** Later on the same clock. */
function shifted(g: FakeGame, by: number) { g.view.time = 0; const view = { ...g.view }; return { view, tick(dt: number) { const e = g.tick(dt); Object.assign(view, g.view); view.time = g.view.time + by; return e; } }; }
let fake: { key: string; run: ReturnType<typeof shifted>; t: number } | null = null;
function to(at: string, t: number, search = location.search) {
  const o = options(new URLSearchParams(search)), key = `${at}|${search}`; if (!fake || fake.key !== key || fake.t > t) { show.reset(); let by = 0; if (!/arrive|fall/.test(at)) { const calm = new FakeGame(`${at[0]}${/great|won/.test(at) ? 'great' : 'idle'}`, o); for (let i = 0; i < 60; i++) show.step(calm.view, calm.tick(STEP), STEP); by = calm.view.time; } else if (at.endsWith('fall')) { const calm = new FakeGame(`${at[0]}idle`, o); for (let i = 0; i < 60; i++) show.step(calm.view, calm.tick(STEP), STEP); by = calm.view.time; } fake = { key, run: shifted(new FakeGame(at, o), by), t: 0 }; }
  while (fake.t < t - 1e-6) { const d = Math.min(STEP, t - fake.t); fake.t += d; show.step(fake.run.view, fake.run.tick(d), d); } show.draw(); return `${at} ${t.toFixed(2)} ${fake.run.view.dragon.act}`;
}
let real: { key: string; game: Duel; bot: DuelBot; now: number; t: number; seen: string[] } | null = null;
function begin(p: URLSearchParams, key: string) { show.reset(); const game = new Duel({ seed: Number(p.get('seed') ?? 4), act: Number(p.get('act') ?? 0) as Act, body: p.has('body') }); real = { key, game, bot: new DuelBot({ seed: 3, skill: p.has('kid') ? KID : GOOD, camera: false }), now: 1e6, t: 0, seen: [] }; game.start(real.now); void real.bot.start(); return real; }
function forward(r: NonNullable<typeof real>, dt: number) { r.now += dt * 1000; r.t += dt; for (const i of r.bot.poll(r.now, r.game.view)) r.game.push(i); r.game.tick(r.now); const e = r.game.drain(); for (const x of e) r.seen.push(`${r.t.toFixed(2)} ${x.type}${'kind' in x ? `:${x.kind}` : ''}${'from' in x ? ` ${x.from}` : ''}${'plate' in x ? ` ${x.plate}` : ''}`); return e; }
function sim(t: number, search = location.search) { const p = new URLSearchParams(search); let r = real; if (!r || r.key !== search || r.t > t) r = begin(p, search); while (r.t < t - 1e-6) show.step(r.game.view, forward(r, STEP), STEP); show.draw(); const v = r.game.view; return `${t.toFixed(2)} ${v.act} ${v.dragon.act} ${v.dragon.attack?.kind ?? ''} ${v.hero.act}`; }
declare global { interface Window { __ready?: boolean; __error?: string; __look?: unknown } }
try {
  await show.load({ rewards: q.get('wear')?.split(',') ?? ['crabShield', 'beetleHorns'], hand: q.get('hero') === 'left' ? 'left' : 'right' }); const at = q.get('at') ?? '0claw', frames: number[] = []; window.__look = { to: (a: string, t: number, s?: string) => a === 'sim' ? sim(t, s) : to(a, t, s), seen: () => real?.seen, show, frames };
  if (q.has('t')) info.textContent = to(at, Number(q.get('t')));
  else if (!q.has('shots')) {
    let g = at === 'sim' ? null : shifted(new FakeGame(at, options(q)), 0), sum = 0, was = performance.now(), by = 0; if (!g) begin(q, 'live');
    const go = (now: number) => { const dt = Math.min(0.05, (now - was) / 1000); frames.push(now - was); was = now; sum += dt; if (g && sum > (LONG[at.slice(1)] ?? 4)) { by += sum; sum = 0; if (/arrive|fall|won|great/.test(at)) { show.reset(); } g = shifted(new FakeGame(at, options(q)), by); } if (g) show.render(g.view, g.tick(dt), dt); else show.render(real!.game.view, forward(real!, dt), dt); info.textContent = `${at} ${sum.toFixed(2)}  gpu ${show.cost.gpu?.toFixed(1) ?? '?'} ms  ${show.cost.calls} calls  ${(show.cost.triangles / 1000).toFixed(0)}k`; requestAnimationFrame(go); }; requestAnimationFrame(go);
  }
  addEventListener('resize', () => show.resize()); window.__ready = true;
} catch (e) { window.__error = String((e as Error).stack ?? e); console.error(e); }
export {};
