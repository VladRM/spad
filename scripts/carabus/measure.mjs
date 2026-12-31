/** Plays the fight without a picture and prints how long it takes. node --experimental-strip-types scripts/carabus/measure.mjs [seeds] */
import { Beetle } from '../../src/carabus/sim.ts';
import { BeetleBot, GOOD, KID, SLOW } from '../../src/carabus/bot.ts';
const N = Number(process.argv[2] ?? 20), mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const body of [false, true]) for (const [name, skill] of [['good', GOOD], ['kid', KID], ['slow', SLOW]]) {
  const S = [], R = [[], [], []], H = [], T = [], stars = [0, 0, 0]; let gap = 9e9, warn = 9e9;
  for (let seed = 1; seed <= N; seed++) {
    const d = new Beetle({ seed, body }), b = new BeetleBot({ seed, skill, body }); let t = 1e6, at = 0, last = -1e9, r = 0; d.start(t);
    while (d.view.state !== 'won' && t < 1e6 + 5e5) { t += 1000 / 60; for (const i of b.poll(t, d.view)) d.push(i); d.tick(t); for (const e of d.drain()) { if (e.type === 'pass') { gap = Math.min(gap, t - last); last = t; } if (e.type === 'warn') warn = Math.min(warn, e.seconds); if (e.type === 'round' && e.index) { R[r].push((t - at - (r ? 0 : 1e6)) / 1000); at = t; r = e.index; } } if (d.view.state === 'lost') { t += 1500; d.retry(t); } }
    R[2].push((t - at) / 1000); S.push((t - 1e6) / 1000); H.push(d.view.stats.heartsLost); T.push(d.view.stats.retries); stars[d.view.stats.stars - 1]++;
  }
  console.log(`${body ? 'body' : 'keys'} ${name}: ${mid(S).toFixed(0)} s (${S[0].toFixed(0)}..${S.at(-1).toFixed(0)}), rounds ${R.map((x) => mid(x).toFixed(0)).join(' ')}, hearts lost ${mid(H)}, retries ${T.reduce((a, x) => a + x, 0)}, stars 1/2/3 ${stars.join('/')}, least gap ${(gap / 1000).toFixed(2)}, least warning ${warn.toFixed(2)}`);
}
