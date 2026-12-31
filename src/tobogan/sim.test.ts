import { describe, expect, it } from 'vitest';
import { GOOD, KID, SLOW, SlideBot, type SlideSkill } from './bot.ts';
import { Slide } from './sim.ts';
import { BODY, KEYS } from './tuning.ts';
import type { Intent, Part, SlideEvent, SlideOptions, SlideView } from './types.ts';

const none = (t: number): Intent => ({ t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null });
type Seen = SlideEvent & { at: number };
/** Plays with a person; `retry` after a loss. */
function play(o: SlideOptions, skill: SlideSkill, limit = 400) {
  const s = new Slide(o), b = new SlideBot({ seed: o.seed, skill, body: o.body }), all: Seen[] = []; let now = 1e6; s.start(now);
  while (s.view.state !== 'won' && now < 1e6 + limit * 1000) { now += 1000 / 60; for (const i of b.poll(now, s.view)) s.push(i); s.tick(now); for (const e of s.drain()) all.push({ ...e, at: s.view.time }); if (s.view.state === 'lost') { b.stop(); s.retry(now); } }
  return { s, all, v: s.view };
}
/** By hand: `at` says what the player does in this picture. */
function hand(o: SlideOptions, seconds: number, at: (v: SlideView, i: Intent) => void) { const s = new Slide(o), all: SlideEvent[] = []; let now = 1e6; s.start(now); for (let n = 0; n < seconds * 60 && s.view.state === 'play'; n++) { now += 1000 / 60; const i = none(now); at(s.view, i); s.push(i); s.tick(now); all.push(...s.drain()); } return { s, all, v: s.view }; }
const pearl = (v: SlideView) => v.things.find((o) => o.what === 'pearl' && o.state !== 'back' && o.state !== 'sunk' && o.state !== 'past');
const dodge = (v: SlideView, i: Intent) => { for (const o of v.things) { if (o.what === 'wave' && o.left < 0.35 && o.left > 0.25) i.jump = { ago: 0 }; if (o.what === 'claw' && o.left < 0.4) i.duck = true; if (o.what === 'log' && o.left < 0.4) i.move = -o.side as -1 | 1; } };

describe('the water slide', () => {
  it('is won by everybody, in the promised time, in both tempos', () => {
    for (const body of [false, true]) for (const [name, skill] of [['good', GOOD], ['kid', KID], ['slow', SLOW]] as const) for (let seed = 1; seed <= 6; seed++) {
      const { v } = play({ seed, body }, skill); expect(v.state, `${name} ${seed} ${body}`).toBe('won'); if (name === 'good') { expect(v.stats.seconds).toBeGreaterThan(75); expect(v.stats.seconds).toBeLessThan(140); expect(v.stats.heartsLost).toBeLessThanOrEqual(3); } expect(v.crab.off).toBe(11);
    }
  });
  it('only a shield raised in time sends the pearl back; too early it is stopped; the sword does nothing', () => {
    const run = (at: (v: SlideView, i: Intent) => void) => hand({ seed: 2, part: 2 }, 9, (v, i) => { dodge(v, i); at(v, i); }).all.map((e) => e.type);
    const good = run((v, i) => { const p = pearl(v); i.shield = !!p && p.left < 0.5; }); expect(good).toContain('reflect'); expect(good).not.toContain('hurt');
    const early = run((_, i) => { i.shield = true; }); expect(early).toContain('stop'); expect(early).not.toContain('reflect'); expect(early).not.toContain('hurt');
    const cut = run((v, i) => { const p = pearl(v); if (p && p.left < 0.3) i.slash = { degrees: -40, power: 1, ago: 0 }; }); expect(cut).not.toContain('reflect'); expect(cut).toContain('hurt');
  });
  it('leaves a body time between two moves, and more between two shields', () => {
    for (const body of [true, false]) { const n = body ? BODY : KEYS, { all } = play({ seed: 3, body }, GOOD), touch: number[] = [], shield: number[] = []; for (const e of all) if (e.type === 'warn') { touch.push(e.at + e.seconds); if (e.what === 'pearl') shield.push(e.at + e.seconds); }
      const least = (a: number[]) => Math.min(...a.slice(1).map((x, i) => x - a[i])); expect(least(touch)).toBeGreaterThanOrEqual(body ? 1.5 : 1.1); expect(least(shield)).toBeGreaterThanOrEqual(n.shields - 0.01); }
  });
  it('cannot be missed at the end, and does not hurt there', () => {
    let quiet = false; const { all, v } = hand({ seed: 4, part: 2 }, 90, (v, i) => { if (v.chance?.last) quiet = true; if (quiet) return; dodge(v, i); const p = pearl(v); i.shield = !!p && p.left < 0.4; }); expect(quiet).toBe(true); expect(v.state).toBe('won'); expect(all.filter((e) => e.type === 'hit').length).toBe(6);
  });
  it('a lost part begins again with all hearts and what is broken stays broken', () => {
    const { s, v } = hand({ seed: 5, part: 1 }, 60, () => {}); expect(v.state).toBe('lost'); const off = v.crab.off; s.retry(9e6); expect(v.state).toBe('play'); expect(v.hero.hearts).toBe(5); expect(v.crab.off).toBe(off); expect(v.part).toBe(1 as Part);
  });
  it('time runs a little slower at the top of a jump, never faster, and a dodged claw gives a push', () => {
    const { all } = play({ seed: 3, part: 0, only: true }, GOOD); expect(all.some((e) => e.type === 'evade' && e.what === 'claw')).toBe(true);
    let least = 1, most = 0, speed = 0; hand({ seed: 3, part: 0 }, 16, (v, i) => { dodge(v, i); if (v.pace > 0) least = Math.min(least, v.pace); most = Math.max(most, v.pace); speed = Math.max(speed, v.speed); });
    expect(least).toBeGreaterThanOrEqual(0.8); expect(least).toBeLessThanOrEqual(0.9); expect(most).toBe(1); expect(speed).toBeGreaterThan(15);
  });
});
