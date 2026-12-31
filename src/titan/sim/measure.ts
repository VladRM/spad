/** Plays Spinarea without a picture and says how it went. For tests and for tuning. */
import type { Part, TitanEvent, TitanStats } from '../types.ts';
import { TitanBot, type TitanSkill } from './bot.ts';
import { Titan } from './sim.ts';
import { TILT } from './tuning.ts';

export interface Report extends TitanStats {
  state: string; partSeconds: number[]; threats: Record<string, number>; order: string[]; cutOf: Record<string, number>; hurtBy: Record<string, number>; evades: number; throws: number[]; loadingHits: number; hits: number;
  /** Longest time in play with nothing to do or to choose: no threat, empty sky and sword, a floor that neither leans nor creaks; and the share of such time. */
  quiet: number; idle: number; fallsCut: number; /** `at`: seconds since the start */ events: (TitanEvent & { at: number })[];
}
export interface PlayOptions { seconds?: number; part?: Part; retry?: boolean; camera?: boolean; fps?: number }
export function play(skill: TitanSkill, seed: number, o: PlayOptions = {}): Report {
  const f = new Titan({ seed, hand: 'right', part: o.part }), bot = new TitanBot({ seed, skill, camera: o.camera }), v = f.view, dt = 1000 / (o.fps ?? 60);
  let now = 1e6, lostAt = 0, quiet = 0, still = 0, all = 0, none = 0, evades = 0, loadingHits = 0, hits = 0, fallsCut = 0;
  const threats: Report['threats'] = {}, hurtBy: Report['hurtBy'] = {}, cutOf: Report['cutOf'] = {}, order: string[] = [], partSeconds = [0, 0, 0], throws = [0, 0, 0], events: Report['events'] = [], add = (r: Record<string, number>, k: string) => { r[k] = (r[k] ?? 0) + 1; };
  f.start(now); const end = now + (o.seconds ?? 900) * 1000;
  while (v.state !== 'won' && now < end) {
    now += dt; for (const i of bot.poll(now, v)) f.push(i); f.tick(now);
    if (v.state === 'play') {
      partSeconds[v.part] += dt / 1000; all++;
      const busy = v.threats.some(q => q.stage !== 'after') || v.storm.sky >= 1 || v.storm.held > 0 || v.hero.act === 'raise' || Math.max(Math.abs(v.tilt), Math.abs(v.coming)) > TILT.sway * 2 || v.lurch !== null || !v.masts.some(m => m.state === 'awake' || m.state === 'stunned');
      if (busy) still = 0; else { none++; still += dt / 1000; quiet = Math.max(quiet, still); }
    }
    for (const e of f.drain()) {
      events.push({ ...e, at: (now - 1e6) / 1000 });
      if (e.type === 'warn') { add(threats, e.threat); order.push(e.threat); } else if (e.type === 'cut') { add(cutOf, e.what); if (e.what === 'mast') fallsCut++; } else if (e.type === 'hurt') add(hurtBy, e.threat);
      else if (e.type === 'evade') evades++; else if (e.type === 'throw') throws[e.power - 1]++; else if (e.type === 'mastHit') { hits++; if (e.loading) loadingHits++; } else if (e.type === 'lost') lostAt = now;
    }
    if (v.state === 'lost') { if (o.retry === false) break; if (now - lostAt > 1500) f.retry(now); }
  }
  return { ...v.stats, state: v.state, partSeconds: partSeconds.map(Math.round), threats, order, cutOf, hurtBy, evades, throws, loadingHits, hits, quiet, idle: none / Math.max(1, all), fallsCut, events };
}
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1], one = (n: number) => Math.round(n * 10) / 10;
/** Many plays in a few lines. */
export function table(name: string, skill: TitanSkill, seeds: number, o: PlayOptions = {}) {
  const all = Array.from({ length: seeds }, (_, i) => play(skill, 101 + i, o)), mean = (f: (r: Report) => number) => one(all.reduce((a, r) => a + f(r), 0) / all.length), s = all.map(r => r.seconds).sort((a, b) => a - b);
  const sum = (f: (r: Report) => Record<string, number>) => { const m: Record<string, number> = {}; for (const r of all) for (const [k, n] of Object.entries(f(r))) m[k] = (m[k] ?? 0) + n / all.length; return Object.entries(m).map(([k, n]) => `${k} ${one(n)}`).join(', '); };
  return `${name}: won ${all.filter(r => r.state === 'won').length}/${seeds}; ${one(s[0])}-${one(median(s))}-${one(s[s.length - 1])} s, parts ${[0, 1, 2].map(p => median(all.map(r => r.partSeconds[p]))).join('/')}; hearts lost ${median(all.map(r => r.heartsLost))} (mean ${mean(r => r.heartsLost)}, max ${Math.max(...all.map(r => r.heartsLost))}); with retry ${all.filter(r => r.retries).length}, retries ${mean(r => r.retries)}\n`
    + `  threats: ${sum(r => r.threats)}\n  hurt by: ${sum(r => r.hurtBy)}\n  cut: ${sum(r => r.cutOf)}; caught ${mean(r => r.caught)}, stolen ${mean(r => r.stolen)}, triples ${mean(r => r.triples)}, reflected ${mean(r => r.reflected)}, perfect ${mean(r => r.perfect)}; throws ${[0, 1, 2].map(i => mean(r => r.throws[i])).join('/')}, hits ${mean(r => r.hits)} of them loading ${mean(r => r.loadingHits)}\n`
    + `  jumps ${mean(r => r.jumps)}, ducks ${mean(r => r.ducks)}, dashes ${mean(r => r.dashes)}; quiet at most ${one(Math.max(...all.map(r => r.quiet)))} s, ${Math.round(100 * mean(r => r.idle * 10) / 10)}% of the time`;
}
