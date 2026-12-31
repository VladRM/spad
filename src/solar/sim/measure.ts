/** Plays whole fights without a picture and says how they went. For tests and for tuning. */
import type { SolarEvent, SolarStats, AttackId } from '../types.ts';
import { ActBot, type ActSkill } from './bot.ts';
import { Fight } from './sim.ts';

export interface Report extends SolarStats {
  state: string; phaseSeconds: number[]; attacks: Record<string, number>; order: AttackId[]; perMinute: number;
  /** Share of the time with something to do: an attack, something in the air, an opening. */
  busy: number; /** share of blows on the armour */ clang: number; /** blows that landed on something soft per opening */ perOpening: number;
  hurtBy: Record<string, number>; evades: number; /** `at`: seconds since the start */ events: (SolarEvent & { at: number })[];
}
export interface PlayOptions { seconds?: number; phase?: 0 | 1 | 2; retry?: boolean; camera?: boolean; fps?: number }
export function play(skill: ActSkill, seed: number, o: PlayOptions = {}): Report {
  const f = new Fight({ seed, hand: 'right', phase: o.phase }), bot = new ActBot({ seed, skill, camera: o.camera }), v = f.view, dt = 1000 / (o.fps ?? 60);
  let now = 1e6, busy = 0, all = 0, soft = 0, hard = 0, opens = 0, inOpen = 0, evades = 0, lostAt = 0; const attacks: Record<string, number> = {}, hurtBy: Record<string, number> = {}, order: AttackId[] = [], phaseSeconds = [0, 0, 0], events: Report['events'] = [];
  f.start(now); const end = now + (o.seconds ?? 900) * 1000;
  while (v.state !== 'won' && now < end) {
    now += dt; for (const i of bot.poll(now, v)) f.push(i); f.tick(now);
    const open = v.boss.act === 'stuck' || v.boss.act === 'open' || v.boss.act === 'stunned';
    if (v.state === 'fight') { all++; phaseSeconds[v.phase] += dt / 1000; if (v.boss.attack || v.hazards.length || open || v.boss.exposed || v.hero.epic.ready || v.boss.act === 'final') busy++; }
    for (const e of f.drain()) {
      events.push({ ...e, at: (now - 1e6) / 1000 });
      if (e.type === 'warn') { if (e.nth === 1) { attacks[e.attack] = (attacks[e.attack] ?? 0) + 1; order.push(e.attack); } }
      else if (e.type === 'hit' && e.n) { if (e.part === 'armour') hard++; else { soft++; if (open) inOpen++; } }
      else if (e.type === 'hurt') hurtBy[e.attack] = (hurtBy[e.attack] ?? 0) + 1;
      else if (e.type === 'evade') evades++;
      else if (e.type === 'stuck' || e.type === 'stun') opens++;
      else if (e.type === 'lost') lostAt = now;
    }
    if (v.state === 'lost') { if (o.retry === false) break; if (now - lostAt > 1500) f.retry(now); }
  }
  const n = Object.values(attacks).reduce((a, b) => a + b, 0);
  return { ...v.stats, state: v.state, phaseSeconds: phaseSeconds.map(Math.round), attacks, order, perMinute: n / (v.stats.seconds / 60), busy: busy / all, clang: hard / Math.max(1, hard + soft), perOpening: inOpen / Math.max(1, opens), hurtBy, evades, events };
}
