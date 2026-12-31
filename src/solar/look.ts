/**
 * Moments of the fight for the eye (solar-look.html; pictures: scripts/solar/look.mjs). window.__look = { to(what, t, query), show, seen() }.
 *   what  an attack id: warning from 0, touch at WARN seconds, then what follows (stuck, open, stunned), told by hand without the rules
 *         hits | fire | wing | core   the hero strikes him from the side again and again (fire: with the burning sword); the wing collector breaks at 2.5 s; the sun in the chest in phase 2
 *         idle intro parry final defeated won
 *         sim   the real rules played by the bot (t = seconds from the start)
 *   query theta=degrees (where the hero stands round him)  phase=0..2  side=L|R  answer=none|hurt|right  seed=n  skill=good|kid  cam=free&eye=x,y,z&at=x,y,z&fov=n  hands=left
 * Without shots=1 it runs live in a loop: ?at=stab
 */
import { Vector3 } from 'three';
import { ActBot, GOOD, KID } from './sim/bot.ts';
import { Fight } from './sim/sim.ts';
import { fakeView } from './fake.ts';
import { ARENA, FLY, HERO, JET } from './frame.ts';
import type { AttackId, BossAct, Hazard, SolarEvent, SolarView } from './types.ts';
import { SolarStage } from './view/stage.ts';

export const WARN = 1.6;
const HIT: Record<AttackId, number> = { stab: 0.16, sweep: 0.42, wave: 0.2, bolt: 0.12, charge: 0.95, claw: 0.18, breath: 1.2, scythe: 1.0, rain: 0.15 }, AFTER = 0.35, NEXT: Partial<Record<AttackId, BossAct>> = { stab: 'stuck', charge: 'stunned', claw: 'open' };
const c01 = (x: number) => Math.max(0, Math.min(1, x)), num = (q: URLSearchParams, k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), RAD = Math.PI / 180;
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!, show = new SolarStage(canvas); let log: string[] = [];

/** One whole attack told from its clock. */
function attackAt(id: AttackId, t: number, q: URLSearchParams): SolarView {
  const side = q.get('side') === 'L' ? 'L' as const : 'R' as const, s = side === 'R' ? 1 : -1, phase = num(q, 'phase', id === 'rain' ? 2 : id === 'charge' || id === 'scythe' ? 1 : 0) as 0 | 1 | 2, theta0 = num(q, 'theta', 0) * RAD, right = q.get('answer') !== 'none' && q.get('answer') !== 'hurt';
  const warn = id === 'claw' ? 1.0 : WARN, r0 = id === 'claw' ? HERO.close : HERO.ring, hit = HIT[id], T = t - warn, stage = T < 0 ? 'warn' : T < hit ? 'hit' : 'after', len = stage === 'warn' ? warn : stage === 'hit' ? hit : AFTER, k = c01(stage === 'warn' ? t / warn : stage === 'hit' ? T / hit : (T - hit) / AFTER), over = T >= hit + AFTER;
  const step = right && (id === 'stab' || id === 'charge' || id === 'rain') ? 0.5 * c01((T + 0.42) / 0.32) : 0, theta = theta0 + step, hazards: Hazard[] = [];
  const v = fakeView({ time: t + 1, now: (t + 1) * 1000, phase, heat: 0.5, hero: { theta, r: r0, v: step > 0 && step < 0.5 ? 9 : 0, act: step > 0 && step < 0.5 ? 'dash' : 'move', since: Math.max(0, T + 0.42), k: c01((T + 0.42) / 0.32) }, boss: { yaw: theta0, act: 'attack', since: t, k: 0, hp: 1 - phase * 0.33, parts: { batteryL: phase ? 0 : 1, batteryR: phase === 2 ? 0 : 1, core: 1 } } }), b = v.boss, h = v.hero;
  const ax = r0 * Math.sin(theta0), az = r0 * Math.cos(theta0); let dir = theta0;
  if (id === 'charge') { const far = ARENA.boss; const up = c01(t / 0.7), back = c01((t - 0.3) / 0.9) * 4.5, run = stage === 'warn' ? 0 : c01(T / hit); b.y = FLY.dive * (stage === 'warn' ? up * up * (3 - 2 * up) : 1 - c01(run / 0.3)); const d = -back + (far + 4.5) * run; b.x = d * Math.sin(theta0); b.z = d * Math.cos(theta0); if (T > hit) { b.x = far * Math.sin(theta0); b.z = far * Math.cos(theta0); b.y = 0; } const hx = r0 * Math.sin(theta), hz = r0 * Math.cos(theta); h.x = hx; h.z = hz; h.r = Math.hypot(hx - b.x, hz - b.z); h.theta = Math.atan2(hx - b.x, hz - b.z); }
  if (id === 'rain') { const up = c01(t / 0.8), down = c01((T - 2.6) / 0.5); b.y = FLY.rain * (up * up * (3 - 2 * up)) * (1 - down * down); for (let i = 0; i < 3; i++) { const m = (T + 0.9 - i * 0.8) / 0.9; if (m > 0 && m < 1) hazards.push({ kind: 'meteor', id: i, x: r0 * Math.sin(theta0 + i * 0.5), z: r0 * Math.cos(theta0 + i * 0.5), k: m }); } }
  if (id === 'scythe') dir = theta0 + s * 1.7 * (stage === 'warn' ? 1 : stage === 'hit' ? 1 - 2 * k : -1);
  if (id === 'wave' && T > 0 && T < 2.2) hazards.push({ kind: 'ring', id: 1, x: 0, z: 0, r: 1.6 + 6 * T, max: 15.5, h: 0.5 });
  if (id === 'bolt') for (let i = 0; i < 3; i++) { const m = (T - i * 0.6) / 0.56; if (m > 0 && m < 1) hazards.push({ kind: 'bolt', id: i, x: 2.2 * Math.sin(theta0) * (1 - m) + ax * m, y: 3.4 * (1 - m) + 1.2 * m, z: 2.2 * Math.cos(theta0) * (1 - m) + az * m, mine: false }); }
  v.hazards = hazards; const falls = hazards.filter((z) => z.kind === 'meteor');
  const jump = (at: number) => { const j = (T - at + 0.36) / HERO.airtime; if (right && j > 0 && j < 1) { h.act = 'jump'; h.k = j; h.since = j * HERO.airtime; h.y = 4 * HERO.jump * j * (1 - j); } };
  if (id === 'wave') jump((HERO.ring - 1.6) / 6); if (id === 'scythe') jump(hit / 2);
  if (id === 'sweep' && right && T > -0.45 && T < 0.6) { h.act = 'duck'; h.since = T + 0.45; h.k = c01((T + 0.45) / 0.15); }
  if ((id === 'bolt' || id === 'breath') && right && T > -0.4 && T < (id === 'bolt' ? 1.9 : 1.4)) h.shield = { on: true, since: T + 0.4, energy: 0.9 - 0.1 * c01(T), broken: false };
  if (id === 'breath' && right && T > 0.75) h.fire = c01(1 - (T - 0.75) / 6);
  if (id === 'claw' && right && T > -0.18 && T < 0.3) { h.act = 'slash'; h.since = T + 0.18; h.k = c01((T + 0.18) / 0.5); h.slash = { n: 1, degrees: -40 }; }
  const busy = id === 'rain' ? T < 3 : id === 'bolt' ? T < 2 : !over;
  if (busy) b.attack = { id, stage: id === 'rain' && T > 0 && T < 2.6 ? 'warn' : stage, k, left: Math.max(0, stage === 'warn' ? -T : stage === 'hit' ? hit - T : hit + AFTER - T), len, side, nth: id === 'rain' ? 1 + Math.floor(c01((T + 0.1) / 2) * 2) : 1, of: id === 'rain' || id === 'bolt' ? 3 : 1, x: id === 'charge' ? ARENA.boss * Math.sin(theta0) : falls.at(-1)?.x ?? ax, z: id === 'charge' ? ARENA.boss * Math.cos(theta0) : falls.at(-1)?.z ?? az, locked: T > -0.5, dir, blocked: id === 'breath' && right && stage === 'hit' };
  else { const from = id === 'rain' ? 3 : id === 'bolt' ? 2 : hit + AFTER; b.act = id === 'claw' && right ? 'stunned' : NEXT[id] ?? 'open'; b.since = T - from; b.k = c01(b.since / 3); }
  return v;
}
const crossing = (a: number, b: number, at: number) => a < at && b >= at;
function attackEvents(id: AttackId, a: number, b: number, v: SolarView, q: URLSearchParams): SolarEvent[] {
  const e: SolarEvent[] = [], w = id === 'claw' ? 1 : WARN, at = (t: number, x: SolarEvent) => { if (crossing(a, b, t)) e.push(x); }, side = q.get('side') === 'L' ? 'L' as const : 'R' as const, right = q.get('answer') !== 'none' && q.get('answer') !== 'hurt', r = id === 'claw' ? HERO.close : HERO.ring, th = num(q, 'theta', 0) * RAD, hx = r * Math.sin(th), hz = r * Math.cos(th), T = w + (id === 'wave' ? 0.93 : id === 'scythe' ? 0.5 : id === 'charge' ? 0.55 : 0);
  at(0.001, { type: 'warn', attack: id, seconds: w, side, nth: 1 }); if (id === 'charge' || id === 'rain') at(0.1, { type: 'takeoff' });
  if (id === 'rain') { for (let i = 0; i < 3; i++) at(w + 0.8 * i, { type: 'strike', attack: id, nth: i + 1, x: r * Math.sin(th + i * 0.5), z: r * Math.cos(th + i * 0.5) }); at(w + 3.1, { type: 'touchdown', x: 0, z: 0 }); }
  else if (id === 'charge') { at(w + 0.3, { type: 'touchdown', x: v.boss.x, z: v.boss.z }); at(w + HIT.charge, { type: 'strike', attack: id, nth: 1, x: (ARENA.boss + 2) * Math.sin(th), z: (ARENA.boss + 2) * Math.cos(th) }); at(w + HIT.charge + AFTER, { type: 'stun', why: 'wall' }); }
  else at(w, { type: 'strike', attack: id, nth: 1, x: id === 'wave' || id === 'sweep' ? 0 : hx, z: id === 'wave' || id === 'sweep' ? 0 : hz });
  if (!right) at(T, { type: 'hurt', attack: id, hearts: 4 }); else if (id === 'breath') { at(w + 0.1, { type: 'absorb', attack: id, energy: 0.9 }); at(w + 0.75, { type: 'ignite' }); } else if (id === 'claw') { at(w - 0.18, { type: 'slash', n: 1, degrees: -40 }); at(w, { type: 'parry', side }); at(w + 0.02, { type: 'stun', why: 'parry' }); } else if (id === 'bolt') { for (let i = 0; i < 3; i++) at(w + 0.56 + 0.6 * i, { type: 'absorb', attack: id, energy: 0.8 - 0.1 * i }); } else at(T, { type: 'evade', attack: id, perfect: true });
  if (id === 'stab') at(w + 0.5, { type: 'stuck' }); return e;
}
/** Blow after blow, 0.4 s apart. */
const EVERY = 0.4, BREAK = 2.5;
function hitsAt(kind: string, t: number, q: URLSearchParams): SolarView {
  const side = q.get('side') === 'L' ? -1 : 1, front = kind === 'core', theta = q.has('theta') ? num(q, 'theta', 0) * RAD : front ? 0 : side * 1.4, broken = kind === 'wing' && t > BREAK, phase = num(q, 'phase', front ? 2 : broken ? 1 : 0) as 0 | 1 | 2, i = Math.floor(t / EVERY), s = t - i * EVERY, on = t > 0 && !(kind === 'wing' && t > BREAK);
  return fakeView({ time: t + 1, now: (t + 1) * 1000, phase: phase, combo: on ? i : 0, heat: 0.7, hero: { theta, r: HERO.close, act: on ? 'slash' : 'move', since: on ? s : 1, k: c01(s / EVERY), slash: on ? { n: (i % 3 + 1) as 1, degrees: [-40, -140, 90][i % 3] } : null, fire: kind === 'fire' ? 0.8 : 0 },
    boss: { act: broken ? 'break' : 'stunned', since: broken ? t - BREAK : t, k: broken ? c01((t - BREAK) / 2) : c01(t / 5), exposed: broken ? null : front ? 'core' : side > 0 ? 'batteryR' : 'batteryL', hp: 0.7, parts: { batteryL: phase === 2 || side < 0 && broken ? 0 : 0.8, batteryR: phase === 2 || side > 0 && broken ? 0 : 0.8, core: 1 }, hurt: { since: t > 0.12 ? ((t - 0.12) % EVERY) * 1000 : 9999, power: 0.8, part: front ? 'core' : side > 0 ? 'batteryR' : 'batteryL' } } });
}
function hitEvents(kind: string, a: number, b: number, v: SolarView): SolarEvent[] {
  const e: SolarEvent[] = [], part = kind === 'core' ? 'core' as const : v.hero.theta > 0 ? 'batteryR' as const : 'batteryL' as const; if (kind === 'wing' && crossing(a, b, BREAK)) e.push({ type: 'break', part }); if (kind === 'wing' && b >= BREAK) return e;
  for (let i = Math.max(0, Math.floor(a / EVERY) - 1); i <= b / EVERY; i++) { const n = (i % 3 + 1) as 1, degrees = [-40, -140, 90][i % 3]; if (crossing(a, b, i * EVERY + 1e-4)) e.push({ type: 'slash', n, degrees }); if (crossing(a, b, i * EVERY + 0.12)) e.push({ type: 'hit', part, power: 0.45 + 0.2 * n, n, combo: i + 1, x: v.boss.x + 2.6 * Math.sin(v.hero.theta), y: 1.8, z: v.boss.z + 2.6 * Math.cos(v.hero.theta), fire: kind === 'fire', degrees, deep: true }); }
  return e;
}
const PLAIN: Record<string, (t: number) => SolarView> = {
  idle: (t) => fakeView({ time: t + 1 }), intro: (t) => fakeView({ time: t + 0.01, state: 'intro', boss: { act: 'intro', since: t, k: c01(t / 2.2) }, hero: { act: 'intro', since: t } }), final: (t) => fakeView({ time: t + 1, phase: 2, pace: 0.55, boss: { act: 'final', since: t, hp: 0, parts: { batteryL: 0, batteryR: 0, core: 0 } }, hero: { act: t > 1 ? 'raise' : 'move', since: Math.max(0, t - 1), epic: { charge: 1, ready: true, raised: c01(t - 1) } } }),
  defeated: (t) => fakeView({ time: t + 1, phase: 2, boss: { act: 'defeated', since: t, hp: 0, parts: { batteryL: 0, batteryR: 0, core: 0 } }, hero: { act: t > 1.4 ? 'won' : 'move', since: Math.max(0, t - 1.4) } }),
};
let fight: Fight | null = null, bot: ActBot | null = null, simT = 0, lastQ = '', lastWhat = '', lastT = 0;
function step(what: string, a: number, b: number, q: URLSearchParams) {
  let v: SolarView, e: SolarEvent[] = [];
  if (what === 'sim') { if (!fight || !bot) { fight = new Fight({ seed: num(q, 'seed', 4), hand: 'right', phase: num(q, 'phase', 0) as 0 }); bot = new ActBot({ seed: num(q, 'seed', 4), skill: q.get('skill') === 'kid' ? KID : GOOD, camera: q.has('body') } as ConstructorParameters<typeof ActBot>[0]); fight.start(1e6); simT = 0; } simT = b; const now = 1e6 + b * 1000; for (const i of bot.poll(now, fight.view)) fight.push(i); fight.tick(now); v = fight.view; e = fight.drain(); }
  else if (what in HIT) { v = attackAt(what as AttackId, b, q); e = attackEvents(what as AttackId, a, b, v, q); } else if (PLAIN[what]) v = PLAIN[what](b); else { v = hitsAt(what, b, q); e = hitEvents(what, a, b, v); }
  for (const x of e) log.push(`${b.toFixed(2)} ${JSON.stringify(x)}`); show.step(v, e, b - a);
  if (q.has('eye')) { const c = show.camera, p = (k: string) => new Vector3(...(q.get(k)!.split(',').map(Number) as [number, number, number])); c.position.copy(p('eye')); c.lookAt(q.has('at') ? p('at') : new Vector3(0, 2, 0)); c.fov = num(q, 'fov', 50); c.updateProjectionMatrix(); c.updateMatrixWorld(); }
}
/** Draws `what` at the moment t; pictures of one row (same query, growing t) go on from the last one. */
function to(what: string, t: number, query = '') {
  const q = new URLSearchParams(query), F = 1 / 60; if (what !== lastWhat || query !== lastQ || t < lastT) { show.reset(); fight = bot = null; log = []; lastWhat = what; lastQ = query; lastT = what === 'sim' ? 0 : Math.min(-0.5, t - 1); if (what in PLAIN) lastT = 0; }
  while (lastT < t - 1e-6) { const n = Math.min(t, lastT + F); step(what, lastT, n, q); lastT = n; } show.draw(); return `${what} ${t.toFixed(2)}${what === 'sim' ? ` ${fight?.view.boss.act} ${fight?.view.boss.attack?.id ?? ''} ${fight?.view.boss.attack?.stage ?? ''}` : ''}`;
}
const frames: number[] = [], url = new URLSearchParams(location.search);
addEventListener('resize', () => show.resize());
try {
  await show.load({ rewards: ['crabShield'], hand: url.get('hands') === 'left' ? 'left' : 'right' } as Parameters<SolarStage['load']>[0]);
  Object.assign(window, { __look: { to, show, frames, seen: () => log }, __ready: true });
  if (!url.has('shots')) { const what = url.get('at0') ?? url.get('what') ?? 'stab', long = what === 'sim' ? 1e9 : num(url, 'long', 5); let t = -0.4, last = performance.now(); show.reset(); const run = (now: number) => { const dt = Math.min(0.1, (now - last) / 1000); frames.push(now - last); last = now; if (t > long) { t = -0.4; show.reset(); } step(what, t, t + dt, url); t += dt; show.draw(); requestAnimationFrame(run); }; requestAnimationFrame(run); }
} catch (e) { Object.assign(window, { __error: String((e as Error).stack ?? e) }); throw e; }
void JET;
