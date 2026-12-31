/** Plays level 1 without a picture. node --experimental-strip-types scripts/manechin/measure.mjs [seeds = 40]   prints for each player and tempo: won without falling, hearts lost, length, of each part, retries, moves, pieces, shortest time between two things to dodge. */
import { Dummy } from '../../src/manechin/sim.ts';
import { DummyBot, GOOD, KID, SLOW, WEAK } from '../../src/manechin/bot.ts';
const N = Number(process.argv[2] ?? 40), mid = (a) => a.sort((x, y) => x - y)[a.length >> 1], mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const body of [true, false]) for (const [name, skill] of Object.entries({ GOOD, KID, SLOW, WEAK })) {
  const all = [], parts = [[], [], []], lost = [], again = [], dodges = [], hits = [], gaps = [], warns = []; let won = 0;
  for (let seed = 1; seed <= N; seed++) {
    const d = new Dummy({ seed, body }), b = new DummyBot({ seed, skill, body }); let t = 1e6, part = 0, from = 0, last = NaN; d.start(t);
    while (d.view.state !== 'won' && t < 1.6e6) { t += 1000 / 60; for (const i of b.poll(t, d.view)) d.push(i); d.tick(t); for (const e of d.drain()) { if (e.type === 'part' && e.index > part) { parts[part].push((t - 1e6 - from) / 1000); from = t - 1e6; part = e.index; } if (e.type === 'warn') warns.push(e.seconds); if (e.type === 'pass') { if (t - last < 9000) gaps.push((t - last) / 1000); last = t; } } if (d.view.state === 'lost') { t += 1500; d.retry(t); } }
    if (d.view.state === 'won') won++; parts[2].push((t - 1e6 - from) / 1000); all.push((t - 1e6) / 1000); const s = d.view.stats; lost.push(s.heartsLost); again.push(s.retries); dodges.push(s.dodges); hits.push(s.pieces + s.cracks);
  }
  console.log(`${body ? 'body' : 'keys'} ${name}: first go ${Math.round(100 * again.filter((x) => !x).length / N)}% (finished ${won}/${N}), hearts lost ${mean(lost).toFixed(2)} (max ${Math.max(...lost)}), ${mid(all).toFixed(0)} s (${Math.min(...all).toFixed(0)}-${Math.max(...all).toFixed(0)}), parts ${parts.map((p) => mid(p).toFixed(0)).join(' + ')}, retries max ${Math.max(...again)}, dodges ${mid(dodges)}, blows ${mid(hits)}, shortest gap ${Math.min(...gaps).toFixed(2)} s, shortest warning ${Math.min(...warns).toFixed(2)} s`);
}
