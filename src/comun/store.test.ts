import { beforeEach, expect, test } from 'vitest';
import { addPlayer, choosePlayer, currentPlayer, listPlayers, loadPlayer, LONGEST_NAME, MOST_PLAYERS, PLAYER_COLOURS, removePlayer, renamePlayer, savePlayer } from './store.ts';

const KEY = 'cavaler.players.v1', mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) };
beforeEach(() => mem.clear());
const names = () => listPlayers().map((s) => `${s.id} ${s.player.name}`);

test('a new browser has one player without a name', () => { expect(currentPlayer()).toBe('p1'); expect(names()).toEqual(['p1 ']); expect(loadPlayer()).toMatchObject({ hand: 'right', mode: 'saber', profile: null, moves: null, colour: PLAYER_COLOURS[0] }); });
test('a new player is chosen at once, and what is saved is only theirs', () => {
  renamePlayer('p1', '  Vlad   Ion ', PLAYER_COLOURS[2]); savePlayer({ ...loadPlayer(), hand: 'left' });
  expect(addPlayer('Ana', PLAYER_COLOURS[1])).toBe('p2'); expect(currentPlayer()).toBe('p2'); expect(loadPlayer()).toMatchObject({ name: 'Ana', hand: 'right', colour: PLAYER_COLOURS[1] });
  choosePlayer('p1'); expect(loadPlayer()).toMatchObject({ name: 'Vlad Ion', hand: 'left', colour: PLAYER_COLOURS[2] });
  choosePlayer('nobody'); expect(currentPlayer()).toBe('p1');
  renamePlayer('p1', 'Radu', PLAYER_COLOURS[3]); expect(loadPlayer()).toMatchObject({ name: 'Radu', hand: 'left' }); renamePlayer('nobody', 'x', PLAYER_COLOURS[0]); expect(names()).toEqual(['p1 Radu', 'p2 Ana']);
});
test('there is room for so many, with names so long', () => {
  for (let i = 2; i <= MOST_PLAYERS; i++) expect(addPlayer('x'.repeat(40), PLAYER_COLOURS[0])).toBe(`p${i}`);
  expect(loadPlayer().name).toHaveLength(LONGEST_NAME); expect(addPlayer('one more', PLAYER_COLOURS[0])).toBeNull(); expect(listPlayers()).toHaveLength(MOST_PLAYERS);
});
test('the last one cannot be removed; without the current one another plays', () => {
  expect(removePlayer('p1')).toBe(false); addPlayer('Ana', PLAYER_COLOURS[1]); expect(removePlayer('nobody')).toBe(false);
  expect(removePlayer('p2')).toBe(true); expect(currentPlayer()).toBe('p1'); addPlayer('Dan', PLAYER_COLOURS[1]); expect(removePlayer('p1')).toBe(true); expect(names()).toEqual(['p2 Dan']); expect(removePlayer('p2')).toBe(false);
});
test('damaged data is a fresh start', () => { for (const bad of ['{', 'null', '3', '[]', '{"version":2}', '{"version":1,"current":"p1"}', '{"version":1,"current":"p1","players":{}}']) { mem.set(KEY, bad); expect(names()).toEqual(['p1 ']); expect(loadPlayer().hand).toBe('right'); } });
test('a player stored before colours and moves still loads; moves that make no sense are dropped', () => {
  const old = { name: '', hand: 'left', mode: 'forearm', profile: null, outline: 2.1, updated: 5 }, put = (p: object) => mem.set(KEY, JSON.stringify({ version: 1, current: 'p1', players: { p1: p } }));
  put(old); expect(loadPlayer()).toEqual({ ...old, colour: PLAYER_COLOURS[0], moves: null });
  put({ ...old, colour: 'red;x', moves: { version: 1, side: 1, jump: -2, duck: 'x', done: true } }); expect(loadPlayer()).toMatchObject({ colour: PLAYER_COLOURS[0], moves: { version: 1, side: 1, done: false } });
  put({ ...old, moves: { version: 1, side: 1, jump: 2, duck: 0.4, slash: 9, done: false } }); expect(loadPlayer().moves?.done).toBe(true);
});
test('a damaged pointer goes to the first player and loses nobody', () => {
  mem.set(KEY, JSON.stringify({ version: 1, current: 'p9', players: { p1: { name: 'Ana' }, p2: { name: 'Dan' }, p3: null } }));
  expect(currentPlayer()).toBe('p1'); savePlayer(loadPlayer()); expect(names()).toEqual(['p1 Ana', 'p2 Dan']);
});
