import { describe, expect, it } from 'vitest';
import { PATCHES, type EclipseEvent, type EclipseView, type Mood } from '../types.ts';
import { FX } from './audio-fx.ts';
import { EclipseAudio, layerOf, score, sectionOf, type Section } from './audio.ts';

const SECTIONS: Section[] = ['calm', 'wonder', 'mirrors', 'dark', 'clash', 'sunrise', 'lost'];
function view(c: Partial<EclipseView> = {}): EclipseView {
  return {
    now: 1, time: 1, pace: 1, state: 'play', why: null, act: 0, progress: 0, scene: null, orbit: 0, height: 0, gloom: 0, eclipse: 1,
    hero: { x: 0, y: -4, vx: 0, vy: 0, bank: 0, dive: 0, flap: 0, hurt: 0, hearts: 3, shield: false, raise: false, slash: 0, degrees: 90, mates: 3 },
    beam: { on: true, degrees: 90, path: [{ x: 0, y: -3 }, { x: 2, y: 4 }], power: 1, half: 0.5, hits: 'sky' },
    dragon: { mood: 'cling', k: 0, since: 0, a: 0, h: 0, x: 2, y: 4, front: true, look: { x: 0, y: 0 }, lit: 0.3 },
    patches: PATCHES.map((name) => ({ name, a: 0, h: 0, r: 7, x: 1, y: 1, size: 1, front: true, covered: false, lit: 0.5, glow: 1 })),
    mirrors: [], shades: [], shards: [], clash: null, hint: null, sword: null, stats: { seconds: 0, painted: 0, shades: 0, clashes: 0, mirrors: 0, heartsLost: 0, retries: 0 }, ...c,
  };
}

/** Stands for the sound card (as in src/pod/view/audio.test.ts). */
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

const MOODS: Mood[] = ['inhale', 'breath', 'startled', 'friend'];
const EVENTS: EclipseEvent[] = [
  { type: 'act', index: 1 }, ...(['eclipse', 'mirrors', 'dark', 'last', 'sunrise'] as const).map((what): EclipseEvent => ({ type: 'scene', what })), ...MOODS.map((mood): EclipseEvent => ({ type: 'mood', mood, seconds: 2 })),
  { type: 'lit', patch: 'tail', x: 1, y: 1 }, { type: 'dimmed', patch: 'tail' }, { type: 'mirror', id: 1, on: true }, { type: 'mirror', id: 1, on: false }, { type: 'turn', id: 1 }, { type: 'behind' },
  { type: 'swarm', count: 5, from: 'left' }, { type: 'shade', id: 1, x: 1, y: 1 }, { type: 'bitten' }, { type: 'clash', big: true }, { type: 'push', at: 0.5 }, { type: 'clashWon', x: 0, y: 0 }, { type: 'clashLost' }, { type: 'eyes' }, { type: 'rain', seconds: 2 }, { type: 'blocked' }, { type: 'hurt', hearts: 2 },
  { type: 'mate', lost: 1 }, { type: 'mate', lost: 0 }, { type: 'slash', degrees: 40 }, { type: 'flap' }, ...(['breath', 'swarm', 'rain'] as const).map((what): EclipseEvent => ({ type: 'warn', what, seconds: 1.8 })), { type: 'raise' }, { type: 'sunrise' },
  { type: 'scene', what: 'ascend' }, ...(['air', 'sun', 'top', 'coil'] as const).map((to): EclipseEvent => ({ type: 'leap', to })), { type: 'pass', side: 'left' }, { type: 'pass', side: 'right' }, ...[0, 1, 2, 3].map((step): EclipseEvent => ({ type: 'step', step })), { type: 'warn', what: 'breath', seconds: 1.8, from: 'left' },
  { type: 'won' }, { type: 'lost' }, { type: 'retry' }, { type: 'pause' }, { type: 'resume' },
];

describe('the eclipse sounds', () => {
  it('has notes in range in every section, more with more paint', () => {
    for (const section of SECTIONS) for (let layer = 0; layer < 4; layer++) for (let i = 0; i < 256; i++) for (const n of score({ section, layer, bar: i >> 4, s: i % 16 })) { expect(n.len).toBeGreaterThan(0); if (!['kick', 'snare', 'hat', 'crash', 'heart'].includes(n.v)) { expect(n.m).toBeGreaterThan(30); expect(n.m).toBeLessThan(101); } }
    expect([0, 0.3, 0.6, 1].map(layerOf)).toEqual([0, 1, 2, 3]);
    expect(sectionOf(view({ act: 2 }))).toBe('dark'); expect(sectionOf(view({ act: 3, scene: { what: 'sunrise', k: 0 } }))).toBe('sunrise');
  });
  it('sounds for every event and lets every node go', () => {
    for (const e of EVENTS) {
      const { ctx, made, wired, pass } = fake(), a = new EclipseAudio(ctx), rest = wired.size, before = made.sources;
      a.onEvent(e, view()); expect(made.sources, JSON.stringify(e)).toBeGreaterThan(before);
      for (let i = 0; i < 120; i++) pass(0.05); a.update(view({ state: 'paused' }), 0.05); a.setMusic(null); pass(30); expect(a.live, JSON.stringify(e)).toBe(0); expect(wired.size).toBeLessThanOrEqual(rest + 1); a.dispose();
    }
    expect(Object.keys(FX).length).toBeGreaterThan(30);
  });
  it('beats his wings only in the dark while he is in the air, and lets go', () => {
    const { ctx, made, wired, pass } = fake(), a = new EclipseAudio(ctx), rest = wired.size, v = view({ gloom: 1 }); v.beam.on = false;
    a.update(v, 0.05); expect(made.sources).toBe(1); // the clock bend of the desk
    v.dragon.stance = 'air'; v.dragon.px = -8; v.dragon.size = 1.4; a.update(v, 0.05); const n = made.sources; expect(n).toBeGreaterThan(1); a.update(v, 0.05); expect(made.sources).toBe(n);
    v.gloom = 0; a.update(v, 0.05); pass(30); expect(a.live).toBe(0); expect(wired.size).toBeLessThanOrEqual(rest + 1); a.dispose();
  });
  it('plays a long fight within its limit of voices and leaves nothing', () => {
    const { ctx, wired, pass } = fake(), a = new EclipseAudio(ctx), rest = wired.size; a.setMusic('eclipse');
    const hits = ['sky', 'tower', 'patch', 'mirror', 'shade', 'breath'] as const;
    for (let i = 0; i < 2000; i++) {
      const v = view({ time: i / 20, act: Math.floor(i / 500) as 0 | 1 | 2 | 3, clash: i % 300 > 200 ? { at: (i % 100) / 100, x: 0, y: 0, push: 0.5, left: 1, big: false } : null });
      v.beam = { ...v.beam, hits: hits[Math.floor(i / 40) % 6] }; v.dragon.lit = i / 2000; v.hero.shield = i % 200 < 20; v.hero.raise = i % 250 < 20;
      a.update(v, 0.05); if (i % 3 === 0) a.onEvent(EVENTS[(i / 3) % EVENTS.length], v); pass(0.05);
    }
    expect(a.peak).toBeLessThan(180); a.setMusic(null); a.update(view({ state: 'paused' }), 0.05); pass(30); expect(a.live).toBe(0); expect(wired.size).toBeLessThanOrEqual(rest + 1); a.dispose();
  });
  it('is silent and safe without WebAudio', () => {
    const a = new EclipseAudio(), v = view(); a.setMusic('eclipse'); a.unlock(); a.update(v, 0.016); for (const e of EVENTS) a.onEvent(e, v); a.muted = true; expect(a.live).toBe(0); a.setMusic(null); a.dispose();
  });
});
