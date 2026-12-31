import { expect, test, vi } from 'vitest';
import { addPlayer, choosePlayer, removePlayer } from './store.ts';
import { clean, clearProgress, forget, loadProgress, placeOf, progressOf, recordGuards, recordRoad, recordWin, rewardsIn, rewardsOf, starsOf } from './progress.ts';
import type { Level, Stats } from '../joc/types.ts';

const st = (x: Partial<Stats>): Stats => ({ blocks: 10, blocksOf: 10, cuts: 8, cutsMissed: 0, heartsLost: 0, retries: 0, ms: 60000, ...x });

test('stars: clean play three, some misses two, a hard fight still one', () => {
  expect(starsOf(st({}))).toBe(3);
  expect(starsOf(st({ blocks: 9, heartsLost: 1, cutsMissed: 1 }))).toBe(3);
  expect(starsOf(st({ blocks: 7, blocksOf: 7, cuts: 9, cutsMissed: 4 }))).toBe(3); // no heart lost, a few strokes in between
  expect(starsOf(st({ blocks: 8, heartsLost: 2 }))).toBe(2);
  expect(starsOf(st({ cuts: 9, cutsMissed: 12 }))).toBe(2);
  expect(starsOf(st({ retries: 1 }))).toBe(2);
  expect(starsOf(st({ retries: 2 }))).toBe(1);
  expect(starsOf(st({ blocks: 3, cutsMissed: 9, heartsLost: 7 }))).toBe(1);
  expect(starsOf(st({ blocks: 0, blocksOf: 0, cuts: 0 }))).toBe(1);
});
test('damaged progress never breaks', () => {
  for (const bad of [null, 1, 'x', [], {}, { won: 3 }, { won: [] }, { won: { crab: null, dragon: 5 } }]) expect(clean(bad).won).toEqual({});
  expect(clean({ won: { crab: { stars: 99 }, robot: { stars: 3 }, dummy: { stars: 3, reward: 'r' } } }).won)
    .toEqual({ crab: { stars: 1, reward: '' }, dummy: { stars: 3, reward: 'r' } });
});
test('the guards are remembered only when they were really beaten; older progress has nothing about them', () => {
  expect(clean({ won: {}, guards: true }).guards).toBe(true); for (const guards of [undefined, false, 1, 'true', {}]) expect(clean({ won: {}, guards }).guards).toBeUndefined();
});
test('road and guards are remembered apart from each other, and once is enough', () => {
  expect(clean({ road: true })).toEqual({ version: 1, won: {}, road: true }); expect(clean({ won: {}, guards: true }).road).toBeUndefined(); for (const road of [undefined, 1, 'true', {}]) expect('road' in clean({ road })).toBe(false);
  const kept = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  recordRoad(); expect(loadProgress()).toEqual({ version: 1, won: {}, road: true }); recordGuards(); recordRoad(); expect(loadProgress()).toEqual({ version: 1, won: {}, guards: true, road: true }); vi.unstubAllGlobals();
});
test('places and rewards follow the order of the levels', () => {
  const p = clean({ won: { crab: { stars: 2, reward: 'shield' }, dummy: { stars: 3, reward: 'belt' } } });
  expect(rewardsOf(p)).toEqual(['belt', 'shield']);
  expect((['dummy', 'crab', 'beetle', 'scorpion', 'dragon'] as const).map((id) => placeOf(p, id))).toEqual(['won', 'won', 'open', 'locked', 'locked']);
  expect(placeOf(clean(null), 'dummy')).toBe('open');
});
test('a level shows only the trophies of the levels before it, and saved progress stays as it was', () => {
  const won = { dummy: 'spark', crab: 'crabShield', beetle: 'beetleHorns', scorpion: 'scorpionTail', dragon: 'dragonWing' };
  const p = clean({ won: Object.fromEntries(Object.entries(won).map(([id, reward]) => [id, { stars: 3, reward }])) }), before = structuredClone(p);
  expect(rewardsIn(p, 'scorpion')).toEqual(['spark', 'crabShield', 'beetleHorns']);
  for (const id of ['dummy', 'crab', 'beetle', 'dragon'] as const) expect(rewardsIn(p, id)).toEqual(rewardsOf(p)); // everywhere else he wears all he has
  expect(rewardsIn(p, 'dragon')).toContain('scorpionTail');
  expect(p).toEqual(before);
  expect(rewardsIn(clean(null), 'dragon')).toEqual([]);
});
test('every player has their own progress; the first one keeps the old key', () => {
  const kept = new Map<string, string>([['cavaler.joc.v1', JSON.stringify({ version: 1, won: { dummy: { stars: 3, reward: 'spark' } }, road: true })]]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  const old = loadProgress(), crab = { id: 'crab', reward: { id: 'crabShield' } } as Level; expect(old).toMatchObject({ won: { dummy: { stars: 3 } }, road: true });
  const id = addPlayer('Ana', '#ff8a3d')!; expect(loadProgress()).toEqual({ version: 1, won: {} });
  recordWin(crab, 2); recordWin(crab, 1); recordGuards(); expect(JSON.parse(kept.get(`cavaler.joc.v1.${id}`)!)).toEqual({ version: 1, won: { crab: { stars: 2, reward: 'crabShield' } }, guards: true });
  expect(progressOf('p1')).toEqual(old); choosePlayer('p1'); expect(loadProgress()).toEqual(old); expect(progressOf(id).won.crab?.stars).toBe(2);
  clearProgress(); expect(loadProgress().won).toEqual({}); expect(progressOf(id).won.crab?.stars).toBe(2);
  // The number of a removed player is given again: nothing of the old one may be left.
  removePlayer(id); forget(id); expect(addPlayer('Dan', '#7ddc5a')).toBe(id); expect(loadProgress()).toEqual({ version: 1, won: {} });
  forget('p1'); expect(kept.has('cavaler.joc.v1')).toBe(false); vi.unstubAllGlobals();
});
