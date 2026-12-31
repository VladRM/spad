import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIMIT, penta, RoadSounds } from './sounds.ts';
import type { RoadEvent, RoadView, Thing, ThingKind } from './types.ts';

const param = () => {
  const p = { value: 0, first: 0, set: false, setValueAtTime(x: number) { if (!p.set) { p.first = x; p.set = true; } return p; }, linearRampToValueAtTime: () => p, exponentialRampToValueAtTime: () => p, setTargetAtTime: () => p, cancelScheduledValues: () => p };
  return p;
};
class Node { gain = param(); frequency = param(); Q = param(); threshold = param(); ratio = param(); attack = param(); release = param(); type = ''; connect<T>(n: T) { return n; } disconnect() {} }
class Source extends Node {
  buffer: unknown = null; loop = false; begin = -1; end = Infinity; onended: (() => void) | null = null;
  constructor(private ctx: Fake, readonly noise: boolean) { super(); }
  start(t = this.ctx.currentTime) { this.begin = t; this.ctx.sources.push(this); }
  stop(t = this.ctx.currentTime) { this.end = t; }
}
class Fake {
  static last: Fake; currentTime = 0; sampleRate = 8000; state = 'running'; destination = new Node(); sources: Source[] = []; made: Source[] = [];
  constructor() { Fake.last = this; }
  resume() { return Promise.resolve(); }
  createGain() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createWaveShaper() { return new Node(); }
  createDynamicsCompressor() { return new Node(); }
  createOscillator() { const s = new Source(this, false); this.made.push(s); return s; }
  createBufferSource() { return new Source(this, true); }
  createBuffer(_c: number, n: number) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  advance(dt: number) { this.currentTime += dt; this.sources = this.sources.filter((s) => { if (s.end > this.currentTime) return true; s.onended?.(); return false; }); }
}

const thing = (kind: ThingKind, id: number, left = 1.5, extra: Partial<Thing> = {}): Thing => ({ id, kind, x: 0, y: 1, z: 8, places: [0], group: 0, left, k: 0.5, state: 'coming', since: 0, degrees: 0, ...extra });
const view = (c: Partial<RoadView> = {}): RoadView => ({ now: 1, time: 1, pace: 1, state: 'play', why: null, part: 0, at: 'run', progress: 0, hero: { z: 0 } as RoadView['hero'], things: [], lamps: [], recruits: [{ id: 7, act: 'warn', left: 1 } as RoadView['recruits'][number]], focus: 0, arenas: [0, 0, 0], end: 100, chance: null, light: 0, hint: null, sword: null, stats: {} as RoadView['stats'], ...c });
const KINDS: ThingKind[] = ['bolt', 'cable', 'blade', 'spark', 'globe', 'web', 'thief'];
const EVENTS: RoadEvent[] = [
  { type: 'part', index: 1 }, { type: 'arena', index: 1 }, { type: 'seen', id: 1, kind: 'bolt', ask: 'left', seconds: 3 }, { type: 'dash', dir: 1 }, { type: 'jump' }, { type: 'land' }, { type: 'duck' }, { type: 'shield', on: true }, { type: 'slash', degrees: 0 },
  ...KINDS.map((kind): RoadEvent => ({ type: 'strike', id: 1, kind })), ...KINDS.map((kind): RoadEvent => ({ type: 'cut', id: 1, kind, degrees: 0, nth: 1, of: 1 })),
  { type: 'evade', ask: 'jump', perfect: true }, { type: 'stumble', id: 1, kind: 'cable' }, { type: 'missed', id: 1, kind: 'globe' }, { type: 'lamp', index: 0 }, { type: 'enter', id: 7 }, { type: 'warn', id: 7, ask: 'shield', seconds: 2 }, { type: 'swing', id: 7 }, { type: 'open', id: 7 },
  { type: 'hit', id: 7, nth: 1, special: false }, { type: 'clang', id: 7 }, { type: 'beaten', id: 7 }, { type: 'ready' }, { type: 'raise' }, { type: 'special' }, { type: 'hurt', hearts: 2 }, { type: 'say', text: {} as never, ms: 1000 }, { type: 'won' }, { type: 'lost' }, { type: 'retry' }, { type: 'pause' }, { type: 'resume' },
];
const ready = () => { const s = new RoadSounds(); s.unlock(); return { s, ctx: Fake.last }; };

describe('road sounds', () => {
  beforeEach(() => vi.stubGlobal('AudioContext', Fake));
  afterEach(() => vi.unstubAllGlobals());

  it('is safe without AudioContext and before unlock', () => {
    vi.stubGlobal('AudioContext', undefined);
    const s = new RoadSounds(); s.render(view(), EVENTS, 0.016); s.quiet(); s.unlock(); s.render(view(), EVENTS, 0.016); s.quiet(); expect(s.live).toBe(0);
  });
  it('takes every event', () => {
    const { s, ctx } = ready();
    for (const e of EVENTS) { expect(() => s.render(view(), [e], 0.016), e.type).not.toThrow(); ctx.advance(0.5); }
  });
  it('says nothing for `say`', () => {
    const { s } = ready(), v = view({ at: 'gate', recruits: [] }); s.render(v, [{ type: 'say', text: {} as never, ms: 1 }], 0.016); expect(s.live).toBe(0);
  });
  it('holds one warning per obstacle and lets it go at the touch', () => {
    const { s, ctx } = ready(), v = view({ at: 'gate', recruits: [], things: [thing('bolt', 1), thing('blade', 2)] });
    s.render(v, [], 0.016); s.render(v, [], 0.016); expect(s.live).toBe(4);
    s.render({ ...v, things: [thing('bolt', 1, 0), thing('blade', 2, -0.1)] }, [], 0.016); ctx.advance(0.1); expect(s.live).toBe(0);
  });
  it('never exceeds the source limit', () => {
    const { s, ctx } = ready(), things = [...KINDS, ...KINDS, ...KINDS].map((k, i) => thing(k, i));
    for (let i = 0; i < 200; i++) { s.render(view({ part: 2, things }), EVENTS, 0.016); expect(s.live).toBeLessThanOrEqual(LIMIT.warn); ctx.advance(0.016); }
    s.quiet(); ctx.advance(0.1); expect(s.live).toBe(0); expect(ctx.sources).toHaveLength(0);
  });
  it('is silent after quiet and at pause', () => {
    const { s, ctx } = ready(), v = view({ things: [thing('thief', 1, 5, { mood: 'flee' }), thing('cable', 2)] });
    s.render(v, EVENTS, 0.016); expect(s.live).toBeGreaterThan(0); s.quiet(); ctx.advance(0.1); expect(s.live).toBe(0);
    s.render(v, [], 0.016); s.render({ ...v, state: 'paused' }, [], 0.016); ctx.advance(0.1); expect(s.live).toBe(0);
  });
  it('raises each link of the chain, one after another', () => {
    const { s, ctx } = ready(), v = view({ at: 'gate', recruits: [] });
    s.render(v, [1, 2, 3, 4, 5, 6].map((nth): RoadEvent => ({ type: 'cut', id: nth, kind: 'globe', degrees: 0, nth, of: 6 })), 0.016);
    const rings = ctx.made.filter((o) => [0, 1, 2, 3, 4, 5].some((n) => Math.abs(o.frequency.first - penta(880, n)) < 0.01));
    expect(rings).toHaveLength(6);
    for (let i = 1; i < rings.length; i++) { expect(rings[i].frequency.first).toBeGreaterThan(rings[i - 1].frequency.first); expect(rings[i].begin).toBeGreaterThan(rings[i - 1].begin); }
  });
  it('rings the lamps no more than six times a second', () => {
    const { s, ctx } = ready(), v = view({ at: 'gate', recruits: [] });
    for (let i = 0; i < 100; i++) { s.render(v, [{ type: 'lamp', index: i }], 0.01); ctx.advance(0.01); }
    expect(ctx.made.length / 2).toBeLessThanOrEqual(6);
  });
});
