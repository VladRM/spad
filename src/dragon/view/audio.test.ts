import { describe, expect, it } from 'vitest';
import { MUSIC } from '../../joc/view/audio.ts';
import type { SunEvent, SunGameView, SunView } from '../types.ts';
import { incoming, SunAudio, tempo, tockMidi } from './audio.ts';

const sun = (c: Partial<SunView> = {}): SunView => ({ id: 1, x: 0, y: 1, z: -3, state: 'in', since: 0, k: 0, left: 0.5, lob: false, hits: 0, ...c });
const view = (c: Partial<SunGameView> = {}) => ({ state: 'play', pace: 1, phase: 0, hero: { x: 0, shield: false }, suns: [], great: null, ...c }) as unknown as SunGameView;
const EVENTS: SunEvent[] = [
  { type: 'phase', index: 2 }, { type: 'serve', id: 1 }, { type: 'throw', id: 1, lob: false }, { type: 'throw', id: 1, lob: true }, { type: 'bat', id: 1, lob: true },
  ...(['coal', 'wave', 'tail', 'fire'] as const).flatMap((kind): SunEvent[] => [{ type: 'warn', id: 2, kind, seconds: 2 }, { type: 'come', id: 2, kind }, { type: 'touch', id: 2, kind }, { type: 'evade', kind, perfect: true }, { type: 'hurt', kind, hearts: 3 }]),
  { type: 'slash', degrees: 90 }, { type: 'return', id: 1, perfect: true, n: 20, last: true }, { type: 'miss', id: 1 }, { type: 'struck', id: 1 }, { type: 'open', seconds: 3 }, { type: 'hit', power: 1, n: 6 }, { type: 'free', n: 30 }, { type: 'close' },
  { type: 'dash', dir: 1 }, { type: 'jump' }, { type: 'land' }, { type: 'duck' }, { type: 'shield', on: true }, { type: 'great' }, { type: 'raise' }, { type: 'launch' }, { type: 'won' }, { type: 'lost' }, { type: 'retry' }, { type: 'pause' }, { type: 'resume' },
];

/** Stands for the sound card: every node does nothing, but values that WebAudio refuses are refused. */
function fake() {
  const ok = (x: number) => { if (!Number.isFinite(x)) throw new Error('not finite'); };
  const made = { sources: 0 };
  const param = () => ({ value: 0, setValueAtTime: ok, setTargetAtTime: ok, linearRampToValueAtTime: ok, cancelScheduledValues: ok, exponentialRampToValueAtTime: (x: number) => { ok(x); if (x <= 0) throw new Error('ramp to zero'); } });
  const node = () => ({ gain: param(), frequency: param(), detune: param(), Q: param(), pan: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), offset: param(), playbackRate: param(), connect() {}, disconnect() {}, start() { made.sources++; }, stop() {} });
  const ctx = new Proxy({ currentTime: 1, sampleRate: 800, state: 'running', destination: {}, createBuffer: (_: number, len: number) => { const d = new Float32Array(len); return { getChannelData: () => d }; } } as Record<string, unknown>, { get: (o, k: string) => o[k] ?? node });
  return { ctx: ctx as unknown as BaseAudioContext, made };
}

describe('the blow back', () => {
  it('climbs a scale with every blow of the rally, then stays', () => {
    for (let n = 2; n <= 12; n++) expect(tockMidi(n)).toBeGreaterThan(tockMidi(n - 1));
    expect(tockMidi(30)).toBe(tockMidi(12)); expect(tockMidi(1) % 12).toBe(MUSIC.dragon.root % 12);
  });
  it('is announced by the sun that arrives first', () => {
    expect(incoming([sun({ left: 0.8 }), sun({ id: 2, left: 0.3 })])?.id).toBe(2);
    expect(incoming([sun({ state: 'out' }), sun({ left: 3 }), sun({ left: -0.1 })])).toBeNull();
  });
  it('the music hurries a little with every phase', () => { expect(tempo(0)).toBe(MUSIC.dragon.bpm); expect(tempo(2)).toBeGreaterThan(tempo(1)); expect(tempo(2)).toBeLessThan(tempo(0) * 1.15); });
});

it('makes a sound for every event and every moment without asking for anything impossible', () => {
  for (const e of EVENTS) {
    const { ctx, made } = fake(), a = new SunAudio(ctx), v = view({ suns: [sun()] }), before = made.sources;
    a.onEvent(e, v); if (e.type !== 'touch' || e.kind === 'fire') expect(made.sources, e.type).toBeGreaterThan(before);
  }
  const { ctx, made } = fake(), a = new SunAudio(ctx); a.setMusic('dragon');
  for (const left of [0.9, 0.4, 0.04, 0.01]) a.update(view({ suns: [sun({ left })] }), 0.016);
  a.update(view({ great: { lift: 0.5, ready: false }, hero: { x: 1, shield: true } as SunGameView['hero'] }), 0.016); a.update(view({ state: 'paused' }), 0.016);
  expect(made.sources).toBeGreaterThan(0); a.setMusic(null); a.dispose();
});

it('is silent and safe without WebAudio', () => {
  const a = new SunAudio(), v = view({ suns: [sun()] }); a.setMusic('dragon'); a.unlock(); a.update(v, 0.016);
  for (const e of EVENTS) a.onEvent(e, v);
  a.muted = true; expect(a.muted).toBe(true); expect(a.live).toBe(0); a.setMusic(null); a.dispose();
});
