import { describe, expect, it } from 'vitest';
import { fakeView } from '../fake.ts';
import type { AttackId, BossAttack, SolarEvent } from '../types.ts';
import { bar, HUSH, knocks, levelOf, score, screenPan, sectionOf, SolarAudio, warnShape, type Section, type Shape, type Step } from './audio.ts';

const ATTACKS: AttackId[] = ['stab', 'sweep', 'wave', 'bolt', 'charge', 'claw', 'breath', 'scythe', 'rain'];
const st = (c: Partial<Step>): Step => ({ section: 'fight', bar: 0, s: 0, level: 2, phase: 0, half: false, fill: 0, open: false, ...c });
const notes = (c: Partial<Step>, bars = 16) => Array.from({ length: bars * 16 }, (_, i) => score(st({ ...c, bar: i >> 4, s: i % 16 }))).flat();
const attack = (c: Partial<BossAttack> = {}): BossAttack => ({ id: 'stab', stage: 'warn', k: 0.5, left: 0.7, len: 1.4, side: 'R', nth: 1, of: 1, x: 0, z: 7, locked: false, dir: 0, blocked: false, ...c });
const hit = (c: object = {}) => ({ type: 'hit', part: 'core', power: 0.6, n: 1, combo: 2, x: 0, y: 1, z: 3, fire: false, degrees: 40, deep: false, ...c }) as SolarEvent;
const EVENTS: SolarEvent[] = [
  ...ATTACKS.flatMap((id): SolarEvent[] => [{ type: 'warn', attack: id, seconds: 1.4, side: 'L', nth: 1 }, { type: 'lock', attack: id }, { type: 'strike', attack: id, nth: 1, x: 1, z: 5 }, { type: 'evade', attack: id, perfect: false }, { type: 'evade', attack: id, perfect: true }, { type: 'absorb', attack: id, energy: 0.5 }, { type: 'hurt', attack: id, hearts: 3 }]),
  ...(['batteryL', 'batteryR', 'core', 'tail', 'armour'] as const).flatMap((part) => [hit({ part }), hit({ part, n: 3, deep: true, power: 1.2 }), hit({ part, n: 2, fire: true }), hit({ part, n: 0, power: 1 })]),
  ...(['wall', 'reflect', 'epic', 'parry'] as const).map((why): SolarEvent => ({ type: 'stun', why })), { type: 'parry', side: 'L' }, { type: 'ignite' }, { type: 'fireOut' }, { type: 'takeoff' }, { type: 'touchdown', x: 1, z: 1 },
  { type: 'dash', dir: 1 }, { type: 'jump' }, { type: 'land' }, { type: 'duck' }, { type: 'shield', on: true }, { type: 'shield', on: false }, { type: 'reflect' }, { type: 'shieldBreak' }, ...([1, 2, 3] as const).map((n): SolarEvent => ({ type: 'slash', n, degrees: 90 })), { type: 'miss' },
  { type: 'epicReady' }, { type: 'raise' }, { type: 'epic' }, { type: 'stuck' }, { type: 'break', part: 'batteryL' }, { type: 'break', part: 'core' }, { type: 'heal', hearts: 4 }, { type: 'phase', index: 0 }, { type: 'phase', index: 2 },
  { type: 'say', who: 'enemy', text: { ro: 'Hei!', en: 'Hey!' }, ms: 1000 }, { type: 'final' }, { type: 'won' }, { type: 'lost' }, { type: 'retry' }, { type: 'pause' }, { type: 'resume' },
];

/** Stands for the sound card (as in src/duel/view/audio.test.ts): refuses what WebAudio refuses, ends sources when their time has passed, counts connected nodes until they are let go. */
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

describe('the song', () => {
  it('refuses a crooked bar; every section plays, inside a sensible range', () => {
    expect(() => bar('D4.4')).toThrow();
    for (const section of ['intro', 'fight', 'hero', 'storm', 'break', 'final', 'win', 'lost'] as Section[]) {
      const all = notes({ section, level: 4, phase: 2 }); expect(all.length).toBeGreaterThan(20);
      for (const n of all) { expect(n.g).toBeGreaterThan(0); expect(n.g).toBeLessThan(1.3); if (n.m) { expect(n.m).toBeGreaterThan(30); expect(n.m).toBeLessThan(96); } }
    }
  });
  it('gains layers with heat and follows the fight', () => {
    const count = [1, 2, 3, 4].map((level) => notes({ level }).length); for (let i = 1; i < 4; i++) expect(count[i]).toBeGreaterThan(count[i - 1]);
    expect(levelOf(1, 2, 1)).toBe(4); expect(sectionOf(null)).toBe('intro'); expect(sectionOf(fakeView())).toBe('fight'); expect(sectionOf(fakeView({ state: 'won' }))).toBe('win'); expect(sectionOf(fakeView({ boss: { act: 'break' } }))).toBe('break');
  });
});

describe('warnings', () => {
  const at = (id: AttackId, k: number, left = 1) => ({ ...warnShape(id, k, 1, false, left, {} as Shape) }), loud = (s: Shape) => s.tone + s.wind;
  it('grow until the touch and stay in range', () => {
    for (const id of ATTACKS) {
      expect(loud(at(id, 1)), id).toBeGreaterThan(loud(at(id, 0)) * 1.3);
      for (let k = 0; k <= 1; k += 0.05) { const s = at(id, k); expect(Object.values(s).every(Number.isFinite)).toBe(true); expect(s.air).toBeLessThan(4500); expect(s.cut).toBeLessThan(4500); expect(Math.abs(s.pan)).toBeLessThanOrEqual(1); }
    }
  });
  it('the breath holds its silence, the others count evenly into the touch', () => {
    expect(loud(at('breath', 0.95, HUSH - 0.01))).toBe(0); expect(knocks('breath', 1.4)).toEqual([]);
    for (const id of ATTACKS) if (id !== 'breath') for (const sec of [0.5, 1, 1.7]) { const [a, b, c] = knocks(id, sec).filter((k) => k.pip).map((k) => k.before); expect(a - b).toBeCloseTo(c); expect(b - c).toBeCloseTo(c); expect(a).toBeLessThan(sec); }
  });
});

it('puts sounds on the side where they are seen', () => { expect(screenPan(fakeView(), 3, 0)).toBeGreaterThan(0.3); expect(screenPan(fakeView({ hero: { theta: Math.PI } }), 3, 0)).toBeLessThan(-0.3); });

it('sounds for every event, and lets every node go', () => {
  for (const e of EVENTS) {
    const { ctx, made, wired, pass } = fake(), a = new SolarAudio(ctx), rest = wired.size, before = made.sources;
    a.onEvent(e, fakeView({ boss: { attack: attack() } }));
    if (e.type !== 'say') expect(made.sources, JSON.stringify(e)).toBeGreaterThan(before);
    a.setMusic(null); pass(30); expect(a.live, JSON.stringify(e)).toBe(0); expect(wired.size, JSON.stringify(e)).toBe(rest); a.dispose();
  }
});

it('plays every stage of every attack; a hit-stop holds the voice, a broken off attack ends it', () => {
  const { ctx, pass } = fake(), a = new SolarAudio(ctx); let t = 0;
  for (const id of ATTACKS) for (const stage of ['warn', 'hit', 'after'] as const) for (let k = 0; k < 1; k += 0.04) {
    const v = fakeView({ time: t += 0.04, hazards: id === 'rain' ? [{ kind: 'meteor', id: 1, x: 1, z: 6, k }] : id === 'bolt' && stage === 'hit' ? [{ kind: 'bolt', id: 2, x: 0, y: 1, z: 3, mine: false }] : id === 'wave' && stage !== 'warn' ? [{ kind: 'ring', id: 3, x: 0, z: 0, r: 2 + 8 * k, max: 14, h: 0.5 }] : [], boss: { y: id === 'rain' ? 7 : 0, act: 'attack', attack: attack({ id, stage, k, left: (1 - k) * 1.2, len: 1.2, dir: k - 0.5, blocked: k > 0.5 }) }, hero: { fire: 0.5 * k } });
    a.update(v, 0.04); pass(0.04);
  }
  a.update(fakeView()); pass(3); a.update(fakeView()); pass(3); expect(a.live).toBe(0);
  const still = fakeView({ pace: 0, boss: { act: 'attack', attack: attack({ k: 0.2, left: 1.12 }) } });
  a.update(still); pass(1); const n = a.live; expect(n).toBeGreaterThan(0); for (let i = 0; i < 20; i++) { a.update(still); pass(0.05); } expect(a.live).toBe(n);
  for (let i = 0; i < 4; i++) { a.update(fakeView()); pass(0.05); } pass(1); expect(a.live).toBe(0); a.dispose();
});

it('leaves nothing behind when the music is switched off in the middle of everything', () => {
  const { ctx, wired, pass } = fake(), a = new SolarAudio(ctx), rest = wired.size; a.setMusic('fight');
  for (let i = 0; i < 200; i++) { a.update(fakeView({ time: i * 0.05, phase: Math.min(2, i >> 6) as 0 | 1 | 2, heat: 0.9, boss: { act: 'attack', attack: attack({ id: 'breath', stage: 'hit', blocked: true }) }, hero: { fire: 1, shield: { on: true, since: 1, energy: 0.6, broken: false } } }), 0.05); a.onEvent(EVENTS[(i * 7) % EVENTS.length], fakeView()); pass(0.05); }
  expect(a.peak).toBeLessThan(190); a.setMusic(null); pass(5); expect(a.live).toBe(0); expect(wired.size).toBe(rest); a.dispose();
});

it('is silent and safe without WebAudio', () => {
  const a = new SolarAudio(), v = fakeView(); a.setMusic('fight'); a.unlock(); a.update(v, 0.016); for (const e of EVENTS) a.onEvent(e, v);
  a.muted = true; expect(a.muted).toBe(true); a.setMusic(null); a.dispose();
});
