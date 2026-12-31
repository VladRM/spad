import { describe, expect, it } from 'vitest';
import type { AttackId } from '../types.ts';
import { ANSWER } from './director.ts';
import { BEGINNER, CLUMSY, EVADER, GOOD, HACKER, KID, LEARNER, PASSIVE, RANDOM, SPAMMER } from './bot.ts';
import { play, type Report } from './measure.ts';
import { ATTACK, DIRECTOR } from './tuning.ts';

const seeds = (n: number, from = 101) => Array.from({ length: n }, (_, i) => from + i), median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
const good = seeds(24).map(s => play(GOOD, s)), kid = seeds(24).map(s => play(KID, s));
const strip = ({ events: _, ...r }: Report) => r;

/** The user played it (December 2026): "make the scorpion easier, it is too hard now". So the fight is short, slow enough for a body before a camera, and hardly anybody has to begin again. */
describe('whole fights', () => {
  const go = (k: typeof GOOD, camera: boolean, n = 24) => seeds(n).map(s => play(k, s, { camera })), time = (all: Report[]) => median(all.map(r => r.seconds)), lost = (all: Report[]) => median(all.map(r => r.heartsLost));
  const share = (all: Report[], retries: number) => all.filter(r => r.state === 'won' && r.retries <= retries).length / all.length;
  for (const camera of [true, false]) describe(camera ? 'before the camera' : 'with keys', () => {
    it('a good player wins in about 1:45 to 2:30 with hardly a scratch', () => {
      const all = camera ? good : go(GOOD, false); expect(share(all, 0)).toBe(1); expect(time(all)).toBeGreaterThan(95); expect(time(all)).toBeLessThan(150); expect(lost(all)).toBeLessThanOrEqual(1);
    });
    it('a child wins in about 2 to 3 minutes, loses two hearts and does not begin again', () => {
      /* about 60% of the fights cost two hearts or fewer: 24 of them would leave the median to chance */ const all = go(KID, camera, 96); for (const r of all) expect(r.state).toBe('won'); expect(share(all, 0)).toBeGreaterThanOrEqual(0.9); expect(time(all)).toBeGreaterThan(110); expect(time(all)).toBeLessThan(180); expect(lost(all)).toBeLessThanOrEqual(2);
    });
    it('a clumsy one wins, usually at the first try', () => { const all = go(CLUMSY, camera); for (const r of all) expect(r.state).toBe('won'); expect(median(all.map(r => r.retries))).toBe(0); });
    it('a child who has never seen it, reads the words and moves slowly, wins in less than 4 minutes, beginning again at most once', () => {
      const all = go(BEGINNER, camera); for (const r of all) expect(r.state).toBe('won'); expect(share(all, 1)).toBeGreaterThanOrEqual(0.85); expect(time(all)).toBeLessThan(240);
    });
    it('who does nothing still loses, but only after about a minute', () => { for (const s of seeds(12)) { const r = play(PASSIVE, s, { retry: false, camera }); expect(r.state).toBe('lost'); expect(r.seconds).toBeGreaterThan(54); expect(r.seconds).toBeLessThan(80); } });
    it('from the front it works, too, but the flank is clearly better; who learns it soon is as good as a child; even flailing wins; hopping about is no short cut', () => {
      const n = 48, best = time(go(GOOD, camera, n)), front = time(go({ ...GOOD, flank: 0 }, camera, n)), evader = time(go(EVADER, camera, n)); expect(front).toBeGreaterThan(best * 1.2); expect(evader).toBeGreaterThan(best * 1.3); expect(evader).toBeLessThan(200);
      for (const [k, most] of [[LEARNER, 150], [HACKER, 240], [RANDOM, 330]] as const) { const all = go(k, camera, 12); for (const r of all) expect(r.state).toBe('won'); expect(time(all)).toBeLessThan(most); }
      expect(time(go(SPAMMER, camera, n))).toBeGreaterThan(best);
    }, 30000);
  });
  it('hacking at the front is much worse than flanking; only shielding does not win', () => {
    for (const s of seeds(6)) { const r = play({ ...GOOD, only: 'front' }, s, { seconds: 300 }); expect(r.retries).toBeGreaterThan(0); expect(r.heartsLost).toBeGreaterThan(8); expect(play({ ...GOOD, only: 'shield' }, s, { seconds: 200, retry: false }).state).toBe('lost'); }
  });
  it('there is always something to do, and it varies', () => {
    for (const r of [...good, ...kid]) {
      expect(r.busy).toBeGreaterThan(0.7); expect(r.perMinute).toBeGreaterThan(5); expect(r.perMinute).toBeLessThan(10); /* a short fight has 12 to 18 attacks: one of the six kinds may be missing */ expect(Object.keys(r.attacks).length).toBeGreaterThanOrEqual(5);
      for (let i = 1; i < r.order.length; i++) expect(r.order[i]).not.toBe(r.order[i - 1]);
      expect(Math.max(...Object.values(r.attacks))).toBeLessThan(r.order.length * 0.4);
    }
  });
  it('effort: at most 9 jumps and 9 squats a minute, 3 of a kind in a row', () => {
    for (const r of [...good, ...kid]) {
      let last = '', n = 0; const at: Record<string, number[]> = { jump: [], duck: [] };
      for (const e of r.events) if (e.type === 'warn' && e.attack !== 'claw' && (e.nth === 1 || e.attack !== 'bolt')) { const m = ANSWER[e.attack as AttackId]; n = m === last ? n + 1 : 1; last = m; expect(n, 'in a row').toBeLessThanOrEqual(DIRECTOR.sameMove); at[m]?.push(e.at); }
      for (const a of Object.values(at)) for (let i = 0; i + 9 < a.length; i++) expect(a[i + 9] - a[i], 'ten within a minute').toBeGreaterThan(57);
    }
  });
  it('is warned long enough every time', () => { for (const r of good) for (const e of r.events) if (e.type === 'warn' && e.nth === 1) expect(e.seconds).toBeGreaterThanOrEqual(ATTACK.least); });
  it('is repeatable, and hardly depends on the picture rate', () => {
    expect(strip(play(KID, 7))).toEqual(strip(play(KID, 7))); expect(play(GOOD, 7, { fps: 30 }).state).toBe('won'); expect(play(GOOD, 7, { fps: 144 }).state).toBe('won'); expect(play(GOOD, 7, { camera: false }).state).toBe('won');
  });
});
