import { describe, expect, it } from 'vitest';
import { BodyReader, type BodyFrame } from './body.ts';
import type { Intent } from './types.ts';
import { LIST, POSES } from './poses.fixture.ts';
import { DARK_GRIP, DARK_X, play } from './dark.fixture.ts';
import { LM } from './body.ts';
import { ADULT, ARM, type ArmPose, CHILD, film, Script, type Shot, type Who } from './player.synth.ts';

interface Ev { name: string; t: number; ago: number; degrees?: number }
/** What the game would get out of a film: edges, beginnings and ends. */
export function read(frames: Iterable<BodyFrame>, r = new BodyReader()) {
  const evs: Ev[] = [], all: Intent[] = [];
  let was: Intent | null = null;
  for (const f of frames) {
    const i = r.push(f), t = (f.t - 1.7e12) / 1000, add = (name: string, ago = 0, degrees?: number) => evs.push({ name, t, ago, degrees });
    if (i.dash) add(i.dash.dir > 0 ? 'right' : 'left', i.dash.ago);
    if (i.jump) add('jump', i.jump.ago);
    if (i.slash) add('slash', i.slash.ago, i.slash.degrees);
    for (const k of ['duck', 'shield', 'raise'] as const) if (i[k] !== (was?.[k] ?? false)) add(i[k] ? k : `${k}End`);
    if (was?.move && !i.move) add('stop');
    was = i; all.push(i);
  }
  return { evs, all, reader: r };
}
type Make = (s: Script, who: Who, n: number) => void;
/** `want`: [name, second it really begins, for a slash its true direction]; `free`: events that do no harm here. */
interface Case { make: Make; want: [string, number, number?][]; free?: string[]; shot?: Shot; hand?: 'left' | 'right'; reader?: (r: BodyReader) => void; rate?: number; /** what the model makes of the picture */ edit?: (f: BodyFrame, n: number) => void }
function* edited(frames: Iterable<BodyFrame>, edit?: Case['edit']) { let n = 0; for (const f of frames) { edit?.(f, n++); yield f; } }
/** The hidden wrist is taken for the one before it: crossed wrists come out side by side, each on its own side. */
const uncross = (f: BodyFrame) => { const l = f.lm; if (!l || l[LM.lWr * 4] >= l[LM.rWr * 4]) return; for (const [a, b] of [[LM.lWr, LM.rWr], [LM.lPinky, LM.rPinky], [LM.lIndex, LM.rIndex]]) { const m = l[a * 4]; l[a * 4] = l[b * 4]; l[b * 4] = m; } };
const LOUD = 3;
const rows: string[] = [];
function trial(name: string, c: Case) {
  let runs = 0, wanted = 0, got = 0, extra = 0, harmless = 0; const delays: Record<string, number[]> = {}, agos: number[] = [], bad: string[] = [];
  for (const who of [CHILD, ADULT]) for (const dist of who === CHILD ? [1.8, 3.2] : [2.3, 3.6]) for (const fps of [15, 24, 30]) for (const seed of [1, 2, 3]) {
    runs++;
    const s = new Script(c.hand ?? 'right'); c.make(s, who, seed - 1);
    const { evs } = read(edited(film(s, { who, dist, fps, seed: seed + runs, ...c.shot }), c.edit)), left = [...evs], miss: string[] = [];
    for (const [w, at, deg] of c.want) {
      wanted++;
      const i = left.findIndex((e) => e.name === w && e.t > at - (w === 'slash' ? 0.25 : 0.05) && e.t < at + 0.75 && (deg === undefined || Math.cos((e.degrees! - deg) * Math.PI / 180) > 0.64)); // 50 degrees
      if (i < 0) { miss.push(`-${w}`); continue; }
      const e = left.splice(i, 1)[0]; got++;
      (delays[w] ??= []).push((e.t - at) * 1000);
      if (e.ago) agos.push((e.t - at) * 1000 - e.ago);
    }
    const over = left.filter((e) => !(c.free ?? []).includes(e.name) && !e.name.endsWith('End') && e.name !== 'stop');
    extra += over.length; harmless += left.filter((e) => (c.free ?? []).includes(e.name)).length;
    if (miss.length || over.length) bad.push(`${who.name} ${dist}m ${fps}fps #${seed}: ${miss.join(' ')} ${over.map((e) => `+${e.name}@${e.t.toFixed(2)}`).join(' ')}`);
  }
  const med = (v: number[], q = 0.5) => Math.round([...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * q))]);
  rows.push(`${name.padEnd(38)} ${c.want.length ? `${(100 * got / wanted).toFixed(0).padStart(3)} %` : '    -'}  ${Object.entries(delays).map(([k, v]) => `${k} ${med(v)}/${med(v, 0.95)}`).join('  ').padEnd(48)} ${String(extra).padStart(3)} in ${runs}${harmless ? `  (+${harmless} wind-ups, returns)` : ''}`);
  if (bad.length) rows.push(...bad.slice(0, LOUD).map((b) => `      ${b}`));
  return { rate: wanted ? got / wanted : 1, extra: extra / runs, bad };
}
const check = (name: string, c: Case, most = 0.03) => it(name, () => {
  const r = trial(name, c);
  expect.soft(r.rate, r.bad.join('\n')).toBeGreaterThanOrEqual(c.rate ?? 0.97);
  expect.soft(r.extra, r.bad.join('\n')).toBeLessThanOrEqual(most);
});
const k = (who: Who) => who.u / 0.27;
const A = 2.2;

describe('one movement', () => {
  check('step right, back, left, back', { make: (s, w, n) => { const m = [0.35, 0.5, 0.65][n] * k(w); s.to(A, m).to(A + 1.3, 0).to(A + 2.6, -m).to(A + 3.9, 0); }, want: [['right', A], ['stop', A + 1.3], ['left', A + 2.6], ['stop', A + 3.9]] });
  check('small quick step, slow big step', { make: (s, w) => { s.to(A, 0.24 * k(w), 0.3).to(A + 1.3, 0, 0.3).to(A + 2.6, -0.6 * k(w), 0.8).to(A + 4.2, 0, 0.8); }, want: [['right', A], ['stop', A + 1.3], ['left', A + 2.6], ['stop', A + 4.2]] });
  check('not coming back exactly, 4 times', { make: (s, w) => { const m = 0.55 * k(w); let x = 0; for (let i = 0; i < 4; i++) { s.to(A + i * 2.4, x + m); x += m * 0.45; s.to(A + i * 2.4 + 1.1, x); } }, want: [0, 1, 2, 3].flatMap((i): [string, number][] => [['right', A + i * 2.4], ['stop', A + i * 2.4 + 1.1]]), shot: { x: -0.3 } });
  check('from right straight to left', { make: (s, w) => { const m = 0.5 * k(w); s.to(A, m).to(A + 1, -m, 0.55).to(A + 2.2, m, 0.55); }, want: [['right', A], ['left', A + 1], ['right', A + 2.2]] });
  check('two steps the same way', { make: (s, w) => { const m = 0.42 * k(w); s.to(A, m).to(A + 0.9, 2 * m); }, want: [['right', A], ['right', A + 0.9]] });
  check('jump 8 / 13 / 20 cm', { make: (s, _w, n) => { const h = [0.08, 0.13, 0.2][n]; s.jump(A, h).jump(A + 1.8, h); }, want: [['jump', A + 0.2], ['jump', A + 2]] });
  check('duck, held 1 s', { make: (s, w, n) => { const m = [0.22, 0.28, 0.36][n] * k(w); s.squat(A, m).squat(A + 1.3, 0, 0.4).squat(A + 2.6, m, 0.28).squat(A + 3.4, 0, 0.3); }, want: [['duck', A], ['duckEnd', A + 1.3], ['duck', A + 2.6], ['duckEnd', A + 3.4]] });
  const X = (s: Script, at: number, dur: number, p = ARM.cross) => s.both(at, dur, p).turn(at, dur, 120);
  const down = (s: Script, at: number) => s.arm('left', at, 0.35, ARM.hang).arm('right', at, 0.35, ARM.ready).turn(at, 0.35, 75);
  check('shield, held 1 s', { make: (s, _w, n) => { const d = [0.2, 0.3, 0.4][n]; X(s, A, d); down(s, A + 1.2); X(s, A + 2.4, d); down(s, A + 3.6); }, want: [['shield', A], ['shieldEnd', A + 1.2], ['shield', A + 2.4], ['shieldEnd', A + 3.6]], free: [] });
  check('shield, only the wrists touch', { make: (s, _w, n) => { X(s, A, [0.2, 0.3, 0.4][n], ARM.touch); down(s, A + 1.2); }, want: [['shield', A]] });
  check('shield, one wrist hidden', { make: (s, _w, n) => { X(s, A, 0.25); down(s, A + 1.9); s.hidden.push({ hand: n % 2 ? 'left' : 'right', from: A + 0.2, to: A + 1.9, vis: n === 2 ? 0.05 : 0.25 }); }, want: [['shield', A]], rate: 0.6, free: ['shield'] });
  check('raise, then strike', { make: (s, _w, n) => { s.arm('right', A, 0.4, n === 1 ? ARM.brow : ARM.over).turn(A, 0.4, 95); if (n === 2) s.arm('left', A, 0.4, ARM.over); s.swing(A + 1.4, -90, 0.24); }, want: [['raise', A], ['slash', A + 1.4]] }, 0.1 /* the hand that comes down to where the blow begins */);
  for (const [n, a] of [['down', -90], ['down-left', -135], ['down-right', -45], ['left', 180], ['right', 0], ['up-left', 135], ['up-right', 45]] as const)
    check(`slash ${n}`, { make: (s, _w, i) => { s.swing(A, a, [0.18, 0.24, 0.32][i]).swing(A + 1.6, a, [0.18, 0.24, 0.32][i]); }, want: [['slash', A, a], ['slash', A + 1.6, a]], free: ['raise'], rate: a > 0 && a < 180 ? 0.5 /* known limit: the way down before a blow upwards is still often taken for one from above */ : 0.93 }, a > 0 && a < 180 ? 1.7 : 0.15);
});

describe('mixtures and things that mean nothing', () => {
  check('left hand: slash, shield, raise', { hand: 'left', make: (s) => { s.swing(A, -45); s.both(A + 1.6, 0.25, ARM.cross).turn(A + 1.6, 0.25, 60).arm('right', A + 2.6, 0.35, ARM.hang).arm('left', A + 2.6, 0.35, ARM.ready).turn(A + 2.6, 0.35, 105); s.arm('left', A + 3.6, 0.4, ARM.over); }, want: [['slash', A], ['shield', A + 1.6], ['raise', A + 3.6]], free: ['slash'] });
  check('no toy: the forearm cuts', { shot: { mode: 'forearm' }, make: (s) => { s.swing(A, -135).swing(A + 1.6, 0).swing(A + 3.2, -90); }, want: [['slash', A], ['slash', A + 1.6], ['slash', A + 3.2]], free: ['slash', 'raise'] });
  check('both hands on the sword, idle and cuts', { make: (s) => { s.both(-7, 0.1, ARM.grip).turn(A, 0.4, 100).both(A, 0.4, ARM.gripUp); s.swing(A + 1.6, -90, 0.24, { two: true }).swing(A + 3.2, -135, 0.24, { two: true }).swing(A + 4.8, 0, 0.24, { two: true }); }, want: [['slash', A + 1.6], ['slash', A + 3.2], ['slash', A + 4.8]], free: ['slash', 'raise'] });
  check('swings with the free hand at the chest', { make: (s) => { s.arm('left', -7, 0.1, ARM.chest); s.swing(A, 180).swing(A + 1.5, -135).swing(A + 3, 0).swing(A + 4.5, 135); }, want: [['slash', A], ['slash', A + 1.5], ['slash', A + 3]], free: ['slash', 'raise'] });
  check('step with a slash', { make: (s, w) => { s.to(A, 0.5 * k(w)).swing(A + 0.25, -135).to(A + 1.8, 0).swing(A + 2, -45); }, want: [['right', A], ['slash', A + 0.25], ['stop', A + 1.8], ['slash', A + 2]], free: ['slash', 'raise'], rate: 0.95 });
  check('steps, jumps, squats without a cut', { make: (s, w) => { s.to(A, 0.6 * k(w), 0.35).to(A + 1.2, 0, 0.35).jump(A + 2.4, 0.2).squat(A + 4, 0.35 * k(w), 0.28).squat(A + 5, 0, 0.3); }, want: [['right', A], ['jump', A + 2.6], ['duck', A + 4]] });
  check('duck with a slash', { make: (s, w) => { s.squat(A, 0.32 * k(w)).swing(A + 0.7, 0).squat(A + 1.6, 0); }, want: [['duck', A], ['slash', A + 0.7], ['duckEnd', A + 1.6]], free: ['slash'] });
  check('duck under, jump out of it', { make: (s, w) => { s.squat(A, 0.3 * k(w)).squat(A + 0.8, 0, 0.25).jump(A + 1.15, 0.15, 0.06); }, want: [['duck', A], ['jump', A + 1.35]] });
  check('jump with the sword thrown up', { make: (s) => { for (const a of [A, A + 1.8]) s.jump(a, 0.15).both(a + 0.12, 0.25, ARM.over).both(a + 0.62, 0.3, ARM.ready); }, want: [['jump', A + 0.2], ['jump', A + 2]], free: ['slash'] });
  check('shield, step in it, slash out of it', { make: (s, w) => { s.both(A, 0.25, ARM.cross).turn(A, 0.25, 120).to(A + 0.8, 0.5 * k(w)).to(A + 1.8, 0); s.arm('left', A + 2.6, 0.3, ARM.hang).swing(A + 3, 0); }, want: [['shield', A], ['right', A + 0.8], ['stop', A + 1.8], ['slash', A + 3]], free: ['slash'] });
  check('sway, shallow dips, fidgeting', { make: (s, w) => { for (let i = 0; i < 6; i++) s.to(A + i * 0.7, (i % 2 ? -0.06 : 0.06) * k(w), 0.65).squat(A + i * 0.7, i % 2 ? 0 : 0.07 * k(w), 0.35); s.to(A + 4.4, 0, 0.6); }, want: [] });
  check('creeping sideways, 10 cm/s', { make: (s) => { s.to(A, 0.9, 16); }, want: [], shot: { x: -0.25 } });
  check('standing up fast is no jump', { make: (s, w) => { for (const a of [A, A + 1.8, A + 3.6]) s.squat(a, 0.42 * k(w), 0.35).squat(a + 0.9, 0, 0.24); }, want: [['duck', A], ['duck', A + 1.8], ['duck', A + 3.6]] });
  check('half squat, fast up', { make: (s, w) => { for (const a of [A, A + 1.5]) s.squat(a, 0.13 * k(w), 0.3).squat(a + 0.35, 0, 0.2); }, want: [] });
  check('arms folded, hands at the chest', { make: (s) => { s.both(A, 0.4, ARM.folded).both(A + 1.2, 0.4, ARM.chest).both(A + 2.4, 0.4, ARM.hang); }, want: [], free: ['slash'] });
  check('lifting the sword is no cut', { make: (s) => { s.arm('right', A, 0.3, ARM.over).turn(A, 0.3, 95); }, want: [['raise', A]] });
  check('only the upper body in view', { shot: { hips: false }, make: (s, w) => { const b = 5; s.to(b, 0.5 * k(w)).to(b + 1.2, 0).jump(b + 2.4, 0.15).squat(b + 4, 0.3 * k(w)).squat(b + 5, 0).swing(b + 6.4, -135); }, want: [['right', 5], ['stop', 6.2], ['jump', 7.6], ['duck', 9], ['slash', 11.4]], free: ['slash', 'raise'], rate: 0.95 });
  check('crossed arms, wrists seen side by side', { edit: uncross, make: (s) => { s.both(A, 0.25, ARM.cross).turn(A, 0.25, 125).both(A + 1.2, 0.25, ARM.ready).turn(A + 1.2, 0.25, 75).swing(A + 2.2, -140); }, want: [['shield', A], ['slash', A + 2.2]], free: ['slash'], rate: 0.95 }, 0.12);
  // A guard that sticks out beside the other wrist pushes the two wrists of the model apart: seen side by side, about 0.58 shoulder widths from each other.
  check('crossed arms, wrists pushed 0.58 apart by the guard', { edit: uncross, make: (s) => { const X: ArmPose = { w: [-0.29, -0.18], e: [0.5, -0.58] }; s.both(A, 0.25, X).turn(A, 0.25, 125).both(A + 1.2, 0.25, ARM.ready).turn(A + 1.2, 0.25, 75); }, want: [['shield', A]], rate: 0.95 }, 0.12);
  check('arms before the chest, wrists well apart, are no shield', { make: (s) => { const apart: ArmPose = { w: [0.36, -0.2], e: [0.7, -0.65] }; s.both(A, 0.3, apart).turn(A, 0.3, 125).both(A + 1.5, 0.3, ARM.hang); }, want: [], free: ['slash'] });
  check('hands parting after a two-handed grip are no shield', { make: (s) => { s.both(A, 0.4, ARM.gripUp).turn(A, 0.4, 95).both(A + 1.2, 0.25, { w: [0.38, -0.3], e: [0.7, -0.7] }).turn(A + 1.2, 0.25, 120).both(A + 2.6, 0.4, ARM.hang); }, want: [], free: ['slash', 'raise'] });
  // Real children often teach the game the grip as the first colour: its middle lies in the fist, not above it.
  const grip = (f: BodyFrame) => { uncross(f); const q = f.saber!, a = Math.atan2(q.tip.y - q.hilt.y, q.tip.x - q.hilt.x); q.hilt.x -= Math.cos(a) * 0.12 * q.u; q.hilt.y -= Math.sin(a) * 0.12 * q.u; };
  for (const low of [-0.18, -0.4]) check(`crossed arms at ${low}, the grip learned as the handle`, { edit: grip, make: (s) => { const X: ArmPose = { w: [-0.24, low], e: [0.5, low - 0.35] }; s.both(A, 0.25, X).turn(A, 0.25, 125).arm('left', A + 1.2, 0.33, ARM.hang).arm('right', A + 1.2, 0.33, ARM.ready).turn(A + 1.2, 0.33, 75); }, want: [['shield', A]], rate: 0.95 }, 0.12);
  check('both hands on the sword, the grip learned as the handle', { edit: grip, make: (s) => { s.both(A, 0.4, ARM.grip).turn(A, 0.4, 88); s.swing(A + 1.6, -90, 0.24, { two: true }).swing(A + 3.2, -140, 0.24, { two: true }); }, want: [['slash', A + 1.6], ['slash', A + 3.2]], free: ['slash', 'raise'] });
  check('somebody walks past in front, the tracker goes along', { shot: { fps: 30 }, make: (s) => { s.to(A + 6, 0.01); }, want: [],
    edit: (f) => { const t = (f.t - 1.7e12) / 1000 - A, far = -0.25 + t * 0.55; if (f.lm && t > 0 && t < 2.2) for (let i = 0; i < 33; i++) f.lm[i * 4] -= far / f.aspect; } }, 0.06);
  it('a dark room, no colours: crossed arms are the shield and strike no blow; two hands on the sword are none', () => {
    const run = (m: typeof DARK_X) => { const none = { source: 'none', confidence: 0, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, angle: 0, omega: 0, tipV: { x: 0, y: 0 }, flat: 0, hand: null, u: 0 } as const; return read(function* () { for (const { t, lm } of play(m, LIST)) yield { t: 1.7e12 + t, aspect: 16 / 9, lm, saber: { ...none, hilt: { x: 0, y: 0 }, tip: { x: 0, y: 0 }, tipV: { x: 0, y: 0 }, t: 1.7e12 + t } }; }()).evs; };
    const x = run(DARK_X), grip = run(DARK_GRIP), on = x.filter((e) => e.name === 'shield');
    for (const [, t] of DARK_X.truth) expect(on.some((e) => e.t * 1000 > t && e.t * 1000 < t + 900), `${t}`).toBe(true);
    expect(on.length).toBeLessThanOrEqual(DARK_X.truth.length + 1); expect(x.filter((e) => e.name === 'slash').length).toBeLessThanOrEqual(1);
    expect(grip.filter((e) => e.name === 'shield')).toEqual([]); expect(grip.filter((e) => e.name === 'slash').length).toBeGreaterThanOrEqual(3);
  });
  check('back in a hurry, a little past the middle', { make: (s, w) => { for (let i = 0; i < 4; i++) s.to(A + i * 2, 0.45 * k(w), 0.28).to(A + i * 2 + 0.6, -0.05 * k(w), 0.28); }, want: [0, 1, 2, 3].flatMap((i): [string, number][] => [['right', A + i * 2], ['stop', A + i * 2 + 0.6]]) }, 0.06);
  check('one slipped frame is no step', { edit: (f, n) => { if (f.lm && n % 41 === 40) for (let i = 0; i < 33; i++) f.lm[i * 4] += 0.05; }, make: (s) => { s.to(A + 5, 0.01); }, want: [], shot: { fps: 30 } }, 0.12);
  it('a sword that is no longer seen: the forearm strikes', () => {
    const s = new Script(); for (const t of [5, 6.5, 8]) s.swing(t, -140);
    const { evs } = read(edited(film(s), (f) => { if (f.saber && f.t - 1.7e12 > 2000) { f.saber.source = 'none'; f.saber.confidence = 0; } }));
    expect(evs.filter((e) => e.name === 'slash').length).toBeGreaterThanOrEqual(3); expect(evs.filter((e) => !['slash', 'raise', 'raiseEnd'].includes(e.name))).toEqual([]);
  });
  check('much noise, many lost frames', { shot: { noise: 0.004, drop: 0.12 }, make: (s, w) => { s.to(A, 0.5 * k(w)).to(A + 1.3, 0).jump(A + 2.6, 0.15).squat(A + 4.2, 0.3 * k(w)).squat(A + 5.2, 0).both(A + 6.4, 0.25, ARM.cross).turn(A + 6.4, 0.25, 120); }, want: [['right', A], ['stop', A + 1.3], ['jump', A + 2.8], ['duck', A + 4.2], ['shield', A + 6.4]], rate: 0.94 }, 0.12);
  it('a very long squat becomes the usual height, standing up again is no jump and the next jump counts', () => {
    const s = new Script(); s.squat(2, 0.28).squat(9, 0, 0.4).jump(11, 0.15);
    const { evs } = read(film(s)); expect(evs.map((e) => e.name)).toEqual(['duck', 'duckEnd', 'jump']);
  });
  it('waiting at the side for long ends the run, and the way back is one step', () => {
    const { evs, reader } = read(film(new Script().to(2, 0.4).to(20, 0.42, 0.5))); expect(evs.map((e) => e.name)).toEqual(['right', 'stop']); expect(evs[1].t).toBeGreaterThan(7); expect(Math.abs(reader.debug.x)).toBeLessThan(0.2);
  });
  it('the standing pose is known after about a second', () => {
    let t = 0; const r = new BodyReader(); for (const f of film(new Script().to(3, 0.01))) { r.push(f); if (r.stance.done) { t = (f.t - 1.7e12) / 1000; break; } }
    expect(t).toBeGreaterThan(0.9); expect(t).toBeLessThan(1.4);
  });
  it('real model output: crossed arms are the shield; guard, hands at the chest, clasped hands and a punch are not', () => {
    const count: Record<string, number> = {}, delays: number[] = [];
    for (const name of ['shield', 'guard', 'chest', 'clasp', 'punch']) for (let i = 0; i < 6; i++) for (const fps of [15, 24, 30]) for (const dur of [0.18, 0.3, 0.45]) {
      const r = new BodyReader(), a = POSES.person[i], b = POSES[name][i]; let seed = i + 1, from = NaN;
      for (let t = 0; t < 3.4; t += 1 / fps) {
        // Rest, into the pose at 2, back at 2.9. The joints go straight from one to the other.
        const e = (s: number) => { const k = Math.min(1, Math.max(0, s / dur)); return k * k * (3 - 2 * k); }, k = e(t - 2) * (1 - e(t - 2.9)), lm = new Float32Array(132);
        LIST.forEach((j, n) => { for (let q = 0; q < 3; q++) { seed = (seed * 16807) % 2147483647; lm[j * 4 + (q === 2 ? 3 : q)] = a[n * 3 + q] + (b[n * 3 + q] - a[n * 3 + q]) * k + (q < 2 ? (seed / 2147483647 - 0.5) * 0.005 : 0); } });
        const o = r.push({ t: 1.7e12 + t * 1000, aspect: 4 / 3, lm, saber: null });
        if (o.shield && Number.isNaN(from)) { from = t; if (name === 'shield') delays.push((t - 2 - dur) * 1000); }
        if (o.dash || o.jump || o.duck || o.raise) count[`${name} other`] = (count[`${name} other`] ?? 0) + 1;
      }
      if (!Number.isNaN(from)) count[name] = (count[name] ?? 0) + 1;
    }
    delays.sort((p, q) => p - q);
    rows.push(`real poses, shields seen of 54 each: ${JSON.stringify(count)}; ms after the pose is reached: ${Math.round(delays[27])}, at most ${Math.round(delays.at(-1)!)}`);
    expect(count).toEqual({ shield: 54 });
  });
});

/** Slouching, turned a little, arms flying, loose clothes, hips at the edge of the picture, noise, lost frames: all at once. */
const MESS: Shot = { twist: 20, slouch: 0.15, flail: 0.2, cloth: 0.045, knees: true, noise: 0.0032, drop: 0.05 }, B = 4.5;
describe('real children', () => {
  const X = (s: Script, at: number, p = ARM.cross) => { const l = s.swordHand === 'left'; s.both(at, 0.27, p).turn(at, 0.27, l ? 60 : 120).arm(l ? 'right' : 'left', at + 1.2, 0.35, ARM.hang).arm(s.swordHand, at + 1.2, 0.35, ARM.ready).turn(at + 1.2, 0.35, l ? 105 : 75); };
  check('messy: steps', { shot: MESS, make: (s, w, n) => { const m = [0.35, 0.45, 0.6][n] * k(w); s.to(B, m).to(B + 1.3, 0).to(B + 2.6, -m).to(B + 3.9, 0); }, want: [['right', B], ['stop', B + 1.3], ['left', B + 2.6], ['stop', B + 3.9]], free: ['slash'], rate: 0.95 });
  check('messy: jumps and ducks', { shot: MESS, make: (s, w) => { s.jump(B, 0.15).squat(B + 2, 0.3 * k(w), 0.3).squat(B + 3, 0, 0.3).jump(B + 4.4, 0.13); }, want: [['jump', B + 0.2], ['duck', B + 2], ['jump', B + 4.6]], free: ['slash'], rate: 0.93 });
  for (const hand of ['right', 'left'] as const) for (const [name, o] of [['all at once', MESS], ['turned right 30', { twist: 30 }], ['turned left 30, face to the screen', { twist: -30, face: true }]] as const) {
    check(`shield, ${hand} hand, ${name}`, { hand, shot: o, make: (s) => { X(s, B); X(s, B + 2.4, ARM.touch); }, want: [['shield', B], ['shield', B + 2.4]], free: ['slash'], rate: 0.9 }, 0.06);
    check(`shield, ${hand} hand, a wrist hidden, ${name}`, { hand, shot: o, make: (s, _w, n) => { X(s, B); X(s, B + 2.4); s.hidden.push({ hand: n % 2 ? 'left' : 'right', from: B + 0.2, to: B + 1.2, vis: 0.1 }, { hand: n % 2 ? 'right' : 'left', from: B + 2.6, to: B + 3.6, vis: 0.25 }); }, want: [['shield', B], ['shield', B + 2.4]], free: ['slash'], rate: 0.9 }, 0.12);
  }
  check('messy: both hands on the sword are no shield', { shot: MESS, make: (s) => { s.both(2.5, 0.4, ARM.grip).turn(2.5, 0.4, 95).both(B, 0.4, ARM.gripUp).both(B + 1.2, 0.4, ARM.grip).swing(B + 3, -90, 0.24, { two: true }).swing(B + 4.7, -140, 0.24, { two: true }); }, want: [['slash', B + 3, -90], ['slash', B + 4.7, -140]], free: ['slash', 'raise'], rate: 0.9 });
  check('messy: the direction of the cut', { shot: MESS, make: (s, _w, n) => { [-140, -40, -90, 180].forEach((d, i) => s.swing(B + i * 1.6, d, [0.2, 0.26, 0.32][(n + i) % 3], { up: [0.2, 0.3, 0.38][(n + i) % 3], wind: [1, 0.8, 0.65][i % 3] })); }, want: [['slash', B, -140], ['slash', B + 1.6, -40], ['slash', B + 3.2, -90], ['slash', B + 4.8, 180]], rate: 0.85 }, 0.4);
  check('blows without a wind-up', { make: (s) => { [-140, -90, 180].forEach((d, i) => s.swing(B + i * 1.6, d, 0.24, { up: 0 })); }, want: [['slash', B, -140], ['slash', B + 1.6, -90], ['slash', B + 3.2, 180]], rate: 0.9 }, 0.4);
  it('back from a long stay at the side: never a step the other way, and the next real one counts', () => {
    for (const shot of [{}, { noise: 0.0032, cloth: 0.03 }]) for (const stay of [5, 7, 8, 10, 14, 20]) for (const seed of [1, 2, 3]) {
      const s = new Script(); s.to(3, 0.45).to(3 + stay, (seed - 2) * 0.05, 0.45).to(6 + stay, -0.45).to(7.3 + stay, 0);
      expect(read(film(s, { seed, x: -0.2, ...shot })).evs.filter((e) => e.name === 'left' || e.name === 'right').map((e) => [e.name, Math.round(e.t - e.ago / 1000)]), `${stay} s`).toEqual([['right', 3], ['left', 6 + stay]]);
    }
  });
});
it('table', () => { console.log(`gesture                                 found  delay from onset, ms: median/95 %                 false\n${rows.join('\n')}`); });
