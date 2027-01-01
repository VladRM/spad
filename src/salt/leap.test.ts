import { describe, expect, it } from 'vitest';
import { ADULT, CHILD, film, Script } from '../comun/input/player.synth.ts';
import { BodyReader } from '../comun/input/body.ts';
import type { Intent } from '../comun/input/types.ts';
import { WalkBot } from './bot.ts';
import { Leap, LEAP, misread, type LeapEvent } from './leap.ts';
import { course, SPEED, Walk, type WalkEvent } from './walk.ts';

const AT = { ring: 20, edge: 21.5, far: 36.5, land: 39 }, I = (t: number, duck = false, jump = false): Intent => ({ t, lean: 0, move: 0, duck, shield: false, raise: false, dash: null, jump: jump ? { ago: 0 } : null, slash: null, sword: null, trouble: null });
/** From 3 s before the ring; the player as a function of the seconds. Returns events with their second, and the highest and furthest he was. */
function play(who: (t: number, l: Leap) => { duck?: boolean; jump?: boolean; missing?: boolean }, secs = 14) {
  const l = new Leap(AT, { speed: 6 }), log: (LeapEvent & { at: number })[] = []; let z = 2, taken = 0, fell = false, jumped = false;
  for (let n = 0; n < secs * 60; n++) {
    const t = n / 60, p = who(t, l), i = I(t * 1000, p.duck, !!p.jump && !jumped); jumped ||= !!p.jump; if (p.missing) { i.duck = false; i.trouble = 'missing'; }
    if (l.push(i) && (i.duck || i.jump)) taken++; l.tick(1 / 60, z); if (l.holds) z = l.z; else z += 0.1; if (l.holds && !l.flying && l.phase !== 'hang' && l.phase !== 'climb' && z > AT.edge && z < AT.far) fell = true; for (const e of l.drain()) log.push({ ...e, at: t });
  }
  return { l, log, z, taken, fell, at: (type: string) => log.find((e) => e.type === type)?.at ?? NaN, report: log.find((e) => e.type === 'report') as Extract<LeapEvent, { type: 'report' }> | undefined };
}
describe('the epic leap', () => {
  it('starts in the very picture in which the crouch ends, without a jump, and is over the gap in less than 2 s', () => {
    const r = play((t) => ({ duck: t > 5 && t < 5.7 })); expect(r.at('gather')).toBeCloseTo(5, 1); expect(r.at('launch') - 5.7).toBeLessThan(0.04); const len = r.at('touch') - r.at('launch'); expect(len).toBeGreaterThan(1.5); expect(len).toBeLessThan(2); expect(r.report!.report).toMatchObject({ kind: 'epic', from: 'rise', early: 0, again: 0, knees: 0 }); expect(r.report!.report.squatMs).toBeGreaterThan(650);
  });
  it('waits at the ring for ever, asks discreetly, and nobody falls', () => { const r = play(() => ({}), 40); expect(r.l.phase).toBe('near'); expect(r.z).toBeLessThanOrEqual(AT.ring); expect(r.l.ask).toBe('duck'); expect(r.fell).toBe(false); });
  it('a crouch from before the ring gathers when he gets there; one that is over before does not count', () => {
    const r = play((t) => ({ duck: t > 1 && t < 3.4 })); expect(r.log.find((e) => e.type === 'launch')).toMatchObject({ kind: 'epic' }); const e = play((t) => ({ duck: (t > 0.3 && t < 0.9) || (t > 5 && t < 5.6) })); expect(e.report!.report).toMatchObject({ kind: 'epic', early: 1 });
  });
  it('a short crouch starts anyway, after the least time', () => { const r = play((t) => ({ duck: t > 5 && t < 5.15 })); expect(r.at('launch') - r.at('gather')).toBeGreaterThan(LEAP.least - 0.02); expect(r.at('launch') - r.at('gather')).toBeLessThan(LEAP.least + 0.06); });
  it('a jump after the crouch is thrown away; bent knees in the air and after the landing are no slide', () => {
    const r = play((t) => ({ duck: (t > 5 && t < 5.7) || (t > 6.3 && t < 6.5) || (t > 7.8 && t < 8.2), jump: t > 5.87 })); expect(r.log.filter((e) => e.type === 'launch')).toHaveLength(1); expect(r.report!.report).toMatchObject({ kind: 'epic', again: 1, knees: 1 }); expect(r.report!.report.jumpMs).toBeGreaterThan(100); expect(misread(r.report!.report)).toBe(2);
    expect(r.taken).toBeGreaterThan(40);
  });
  it('a jump alone just gets there: he catches the edge, climbs and goes on', () => { const r = play((t) => ({ jump: t > 5 })); expect(r.log.map((e) => e.type)).toEqual(['near', 'launch', 'top', 'grab', 'climb', 'touch', 'report']); expect(r.z).toBeGreaterThan(AT.far + 5); expect(r.report!.report).toMatchObject({ kind: 'short', from: 'jump' }); });
  it('whoever leaves the picture while down has not stood up', () => { const r = play((t) => ({ duck: t > 5 && t < 6.5, missing: t > 5.5 && t < 6 })); expect(r.at('launch')).toBeGreaterThan(6.4); });
});
describe('the way', () => {
  it('leaves 1.5 s between two demands, 3 s before a ring, 2 s after a landing', () => {
    const { bars, gaps } = course(); for (let i = 1; i < bars.length; i++) expect((bars[i].z - bars[i - 1].z) / SPEED).toBeGreaterThanOrEqual(1.5);
    for (const g of gaps) for (const b of bars) { if (b.z < g.ring) expect((g.ring - b.z) / SPEED).toBeGreaterThanOrEqual(3); else expect((b.z - g.land) / SPEED).toBeGreaterThanOrEqual(2); }
  });
  for (const direct of [false, true]) it(`the bot gets to the end${direct ? ', once without a crouch' : ''}`, () => {
    const w = new Walk(), b = new WalkBot({ direct }), all: WalkEvent[] = []; let now = 1e6; w.start(now); for (let n = 0; n < 60 * 150 && w.view.state !== 'won'; n++) { now += 1000 / 60; for (const i of b.poll(now, w.view)) w.push(i); w.tick(now); all.push(...w.drain()); }
    expect(w.view.state).toBe('won'); expect(w.view.stumbles).toBe(0); expect(w.view.log.map((r) => r.kind)).toEqual(['epic', direct ? 'short' : 'epic', 'epic']); const s = (now - 1e6) / 1000; expect(s).toBeGreaterThan(54); expect(s).toBeLessThan(80);
  });
});
describe('a body before the camera', () => {
  for (const [who, dist] of [[CHILD, 2.6], [ADULT, 3]] as const) it(`${who.name}: down, up with or without a real jump`, () => {
    for (const jump of [0, 0.1]) {
      const A = 5, R = 5.95, s = new Script('right'), k = who.u / 0.27; s.squat(A, 0.32 * k, 0.3).squat(R, 0, 0.25); if (jump) s.jump(R + 0.02, jump, 0); const b = new BodyReader(), l = new Leap(AT, { speed: 6 }); let z = 2, last = NaN, at = NaN; const got: LeapEvent[] = [];
      for (const f of film(s, { who, dist, fps: 24, seed: 3 })) { const i = b.push(f), t = (f.t - 1.7e12) / 1000; l.push(i); const dt = Number.isNaN(last) ? 0 : t - last; last = t; l.tick(dt, z); z = l.holds ? l.z : z + 6 * dt; for (const e of l.drain()) { got.push(e); if (e.type === 'launch') at = t; } }
      expect(got.find((e) => e.type === 'launch')).toMatchObject({ kind: 'epic' }); expect(at - R).toBeLessThan(0.3); expect(at).toBeGreaterThan(R);
    }
  });
  // The flight is short: a high jump, or a second hop for joy, may come down after the hero did. Deep knees must not become a slide of the road.
  for (const [who, dist] of [[CHILD, 2.6], [ADULT, 3]] as const) it(`${who.name}: deep knees at the landing are never a slide, whenever they come`, () => {
    for (const late of [0.7, 1.1, 1.6, 2.2, 2.8]) for (const fps of [15, 30]) {
      const A = 5, R = 5.75, k = who.u / 0.27, s = new Script('right'); s.squat(A, 0.32 * k, 0.3).squat(R, 0, 0.2); s.jump(R + late - 0.45, 0.25, 0); s.squat(R + late, 0.32 * k, 0.15).squat(R + late + 0.35, 0, 0.3);
      const b = new BodyReader(), l = new Leap(AT, { speed: 6 }); let z = 2, last = NaN, stray = 0, downs = 0, was = false;
      for (const f of film(s, { who, dist, fps, seed: 5 })) { const i = b.push(f), t = (f.t - 1.7e12) / 1000; if (t > 14) break; const mine = l.push(i); if (i.duck && !was) downs++; was = i.duck; if (i.duck && !mine) stray++; const dt = Number.isNaN(last) ? 0 : t - last; last = t; l.tick(dt, z); z = l.holds ? l.z : z + 6 * dt; }
      expect(['air', 'down', 'done']).toContain(l.phase); expect({ late, fps, stray, downs }).toEqual({ late, fps, stray: 0, downs: 2 });
    }
  });
});
