import { describe, expect, it } from 'vitest';
import type { Attack, AttackView, DuelEvent, DuelView } from '../types.ts';
import { BOUNCES, DuelAudio, HUSH, moodOf, score, type Mood } from './audio.ts';

const attack = (c: Partial<AttackView> = {}) => ({ id: 2, kind: 'claw', stage: 'warn', left: 1, total: 2, from: 1, lane: 0, x: 0, ...c }) as AttackView;
const view = (c: Partial<DuelView> = {}, a: AttackView | null = null) => ({ state: 'play', pace: 1, time: 3, act: 0, hero: { x: 0, shield: false, lit: false, act: 'stand' }, dragon: { act: 'attack', attack: a }, great: null, ...c }) as unknown as DuelView;
const KINDS: Attack[] = ['claw', 'coal', 'wave', 'tail', 'breath', 'sun'];
const EVENTS: DuelEvent[] = [
  { type: 'act', index: 0 }, { type: 'act', index: 2 },
  ...KINDS.flatMap((kind): DuelEvent[] => [{ type: 'warn', id: 2, kind, seconds: 2, from: -1, nth: 1, of: 1 }, { type: 'come', id: 2, kind }, { type: 'touch', id: 2, kind }, { type: 'over', id: 2, kind }, { type: 'hurt', kind, hearts: 3 }]),
  { type: 'dash', dir: 1 }, { type: 'jump' }, { type: 'land' }, { type: 'duck' }, { type: 'shield', on: true }, { type: 'shield', on: false }, { type: 'slash', degrees: 90 },
  { type: 'parry', from: 1, perfect: true }, { type: 'evade', kind: 'tail', answer: 'duck', perfect: true }, { type: 'evade', kind: 'sun', answer: 'strike', perfect: false }, { type: 'block' }, { type: 'lit' },
  { type: 'open', what: 'plate', plate: 0, side: 1, seconds: 1.4 }, ...(['plate', 'sun', 'throw', 'core'] as const).map((what): DuelEvent => ({ type: 'counter', what, plate: 1, power: 0.8 })), { type: 'close' },
  { type: 'fall' }, { type: 'advance' }, { type: 'great' }, { type: 'raise' }, { type: 'launch' }, { type: 'say', text: { ro: 'Hei!', en: 'Hey!' }, ms: 2000 },
  { type: 'won' }, { type: 'lost' }, { type: 'retry' }, { type: 'pause' }, { type: 'resume' },
];
/** Events that are allowed to be silent. */
const QUIET = new Set(['say', 'over']);

/** Stands for the sound card: values that WebAudio refuses are refused, sources end when their time has passed, and every connected node is counted until it is let go. */
function fake() {
  const ok = (x: number) => { if (!Number.isFinite(x)) throw new Error('not finite'); };
  const made = { sources: 0 }, wired = new Set<object>(), sources = new Set<{ end: number; onended?: () => void }>();
  const param = () => ({ value: 0, setValueAtTime: ok, setTargetAtTime: ok, linearRampToValueAtTime: ok, cancelScheduledValues: ok, exponentialRampToValueAtTime: (x: number) => { ok(x); if (x <= 0) throw new Error('ramp to zero'); } });
  const node = () => {
    const n = {
      gain: param(), frequency: param(), detune: param(), Q: param(), pan: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), offset: param(), playbackRate: param(), end: Infinity, onended: undefined as (() => void) | undefined,
      connect() { wired.add(n); }, disconnect() { wired.delete(n); }, start() { made.sources++; sources.add(n); }, stop(t: number) { ok(t); n.end = Math.min(n.end, t); },
    };
    return n;
  };
  const ctx = new Proxy({ currentTime: 1, sampleRate: 800, state: 'running', destination: {}, createBuffer: (_: number, len: number) => { const d = new Float32Array(len); return { getChannelData: () => d }; } } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? node });
  const raw = ctx as unknown as { currentTime: number };
  const pass = (s: number) => { raw.currentTime += s; for (const n of [...sources]) if (n.end <= raw.currentTime) { sources.delete(n); n.onended?.(); } };
  return { ctx: ctx as unknown as BaseAudioContext, made, wired, pass };
}

describe('the music', () => {
  it('has a mood for every act, and the sunrise at the end', () => {
    expect(([0, 1, 2] as const).map((act) => moodOf(view({ act })))).toEqual(['terrace', 'bridge', 'crown']);
    expect(moodOf(view({ great: { lift: 0.3, ready: false } }))).toBe('great');
    expect(moodOf(view({ state: 'won' }))).toBe('dawn'); expect(moodOf(view({ state: 'lost' }))).toBe('lost');
  });
  it('does not repeat one bar over and over', () => {
    for (const mood of ['terrace', 'bridge', 'crown'] as Mood[]) {
      const bars = Array.from({ length: 32 }, (_, b) => JSON.stringify(Array.from({ length: 16 }, (__, s) => score(mood, b * 16 + s))));
      expect(new Set(bars).size, mood).toBeGreaterThanOrEqual(16);
      for (let n = 0; n < 512; n++) for (const x of score(mood, n)) { expect(Number.isFinite(x.m)).toBe(true); expect(x.len).toBeGreaterThan(0); }
    }
  });
  it('carries one theme through the acts', () => {
    const tune = (mood: Mood, lane: string) => Array.from({ length: 64 }, (_, n) => score(mood, n).filter((x) => x.v === lane).map((x) => x.m % 12)).flat();
    expect(tune('bridge', 'lead')).toEqual(tune('terrace', 'brass')); expect(tune('crown', 'strings')).toEqual(tune('terrace', 'brass'));
  });
});

it('sounds for every event, and lets every node go', () => {
  for (const e of EVENTS) {
    const { ctx, made, wired, pass } = fake(), a = new DuelAudio(ctx), rest = wired.size, before = made.sources;
    a.onEvent(e, view({}, attack()));
    if (!QUIET.has(e.type) && !(e.type === 'come' && e.kind === 'breath')) expect(made.sources, JSON.stringify(e)).toBeGreaterThan(before);
    pass(30); expect(a.live, e.type).toBe(0); expect(wired.size, e.type).toBe(rest);
    a.dispose();
  }
});

it('follows the tells: held voices end with them, the coal bounces, the breath holds its silence', () => {
  const { ctx, made, pass } = fake(), a = new DuelAudio(ctx);
  for (const kind of KINDS) for (let left = 2; left > -0.05; left -= 0.05) { a.update(view({}, attack({ id: KINDS.indexOf(kind) + 10, kind, left, stage: left > 1 ? 'warn' : left > 0 ? 'come' : 'now' }))); pass(0.05); }
  a.update(view()); pass(2); expect(a.live).toBe(0);
  const count = (id: number, kind: Attack, left: number) => { const before = made.sources; a.update(view({}, attack({ id, kind, left, stage: 'come' }))); return made.sources - before; };
  expect(count(30, 'coal', 1.2)).toBe(0); for (const at of BOUNCES) expect(count(30, 'coal', at - 0.01)).toBeGreaterThan(0); expect(count(30, 'coal', 0.01)).toBe(0);
  expect(count(31, 'breath', 0.8)).toBeGreaterThan(0); pass(0.5); expect(count(31, 'breath', HUSH - 0.05)).toBe(0); pass(1); expect(a.live).toBe(0);
  a.dispose();
});

it('lasts through three long fights without piling anything up', () => {
  const { ctx, wired, pass } = fake(), a = new DuelAudio(ctx), rest = wired.size; a.setMusic('dragon');
  let worst = 0, n = 0;
  for (let t = 0; t < 600; t += 0.05, n++) {
    const act = (Math.floor(t / 70) % 3) as 0 | 1 | 2, v = view({ act, time: t, hero: { x: 1, shield: n % 90 < 30, lit: n % 90 > 70, act: 'stand' } as DuelView['hero'], great: t % 210 > 200 ? { lift: 0.6, ready: false } : null }, attack({ id: n >> 6, kind: KINDS[(n >> 6) % 6], left: 2 - (n % 64) * 0.035, stage: n % 64 < 40 ? 'warn' : n % 64 < 57 ? 'come' : 'now' }));
    if (n % 7 === 0) a.onEvent(EVENTS[(n / 7) % EVENTS.length], v);
    a.update(v); pass(0.05); worst = Math.max(worst, a.live);
  }
  expect(worst).toBeLessThan(220);
  a.setMusic(null); a.update(view()); pass(30); expect(a.live).toBe(0); expect(wired.size).toBeLessThanOrEqual(rest);
  a.dispose();
});

it('is silent and safe without WebAudio', () => {
  const a = new DuelAudio(), v = view({}, attack()); a.setMusic('dragon'); a.unlock(); a.update(v, 0.016);
  for (const e of EVENTS) a.onEvent(e, v);
  a.muted = true; expect(a.muted).toBe(true); expect(a.live).toBe(0); a.muted = false; a.setMusic(null); a.dispose();
});
