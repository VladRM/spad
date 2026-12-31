/** Players and what the game knows about each: sword, hand, how they move. Kept only in this browser. What they have won: progress.ts. */
import type { Hand, SaberProfile, TrackMode } from '../track/types.ts';

/** The usual size of this player's own moves, measured once by src/comun/input/moves.ts: shoulder widths (jump, slash: per second). A move that was not measured is missing. */
export interface Moves { version: 1; side?: number; jump?: number; duck?: number; slash?: number; /** all four are measured: not asked again */ done: boolean }
/** Colours of the players; the first free one is offered. */
export const PLAYER_COLOURS = ['#58dcf5', '#ff8a3d', '#7ddc5a', '#ff6fa8', '#ffd23f', '#a98bff'] as const;
export const MOST_PLAYERS = 6, LONGEST_NAME = 14;
export interface Player { colour?: string; moves?: Moves | null; name: string; hand: Hand; mode: TrackMode; profile: SaberProfile | null; /** calibration outline, shoulder widths */ outline: number; /** how the colours were learned */ how?: 'outline' | 'click'; updated: number }
interface Store { version: 1; current: string; players: Record<string, Player> }
const KEY = 'cavaler.players.v1';
const fresh = (): Player => ({ name: '', hand: 'right', mode: 'saber', profile: null, outline: 1.7, updated: 0 });

const model = (m: unknown) => !!m && ['u', 'v', 'y', 'hueTol', 'chromaSeed', 'chromaJoin', 'yMin', 'yMax'].every((k) => Number.isFinite((m as Record<string, unknown>)[k]));
const valid = (p: SaberProfile | null | undefined) => !!p && p.version === 1 && model(p.hilt) && model(p.tip) && p.length > 0 && p.bandSize > 0 && (p.hand === 'left' || p.hand === 'right');

const size = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : undefined);
function moves(m: Moves | null | undefined): Moves | null {
  if (!m || m.version !== 1) return null;
  const r: Moves = { version: 1, done: false };
  for (const k of ['side', 'jump', 'duck', 'slash'] as const) { const x = size(m[k]); if (x) r[k] = x; }
  r.done = !!(r.side && r.jump && r.duck && r.slash);
  return r;
}
function read(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Store | null;
    if (s?.version === 1 && s.players && typeof s.players === 'object') {
      // A lost pointer must not cost the others their colours and moves.
      for (const [id, p] of Object.entries(s.players)) if (!p || typeof p !== 'object') delete s.players[id];
      const ids = Object.keys(s.players);
      if (ids.length) { if (!Object.hasOwn(s.players, s.current)) s.current = ids[0]; return s; }
    }
  } catch { /* damaged or unavailable: start over */ }
  return { version: 1, current: 'p1', players: { p1: fresh() } };
}
function write(s: Store) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* works without, just forgets */ } }
function tidy(raw: Player): Player {
  const p = { ...fresh(), ...raw };
  p.name = typeof p.name === 'string' ? p.name : ''; p.moves = moves(p.moves);
  if (!/^#[0-9a-f]{6}$/i.test(p.colour ?? '')) p.colour = PLAYER_COLOURS[0];
  if (!valid(p.profile)) p.profile = null;
  if (p.hand !== 'left') p.hand = 'right';
  if (p.mode !== 'forearm') p.mode = 'saber';
  if (!(p.outline >= 0.9 && p.outline <= 3)) p.outline = 1.7;
  return p;
}
export function loadPlayer(): Player { const s = read(); return tidy(s.players[s.current]); }
export function savePlayer(p: Player) { const s = read(); s.players[s.current] = { ...p, updated: Date.now() }; write(s); }

// ───────────────────────── several players
export interface Seat { id: string; player: Player }
export const currentPlayer = () => read().current;
/** In the order in which they came. */
export const listPlayers = (): Seat[] => Object.entries(read().players).map(([id, p]) => ({ id, player: tidy(p) }));
/** From now on everything is loaded and kept for this one. */
export function choosePlayer(id: string) { const s = read(); if (!Object.hasOwn(s.players, id)) return; s.current = id; write(s); }
export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, LONGEST_NAME).trim();
/** A new one, chosen at once. Null: no more room. */
export function addPlayer(name: string, colour: string): string | null {
  const s = read(), ids = Object.keys(s.players);
  if (ids.length >= MOST_PLAYERS) return null;
  // The highest number plus one; removing a player also clears what was won under that number (progress.ts, forget).
  const id = `p${Math.max(0, ...ids.map((x) => Number(x.slice(1)) || 0)) + 1}`;
  s.players[id] = { ...fresh(), name: cleanName(name), colour, updated: Date.now() }; s.current = id; write(s);
  return id;
}
export function renamePlayer(id: string, name: string, colour: string) { const s = read(); if (!Object.hasOwn(s.players, id)) return; s.players[id] = { ...s.players[id], name: cleanName(name), colour }; write(s); }
/** The last one cannot go. */
export function removePlayer(id: string): boolean {
  const s = read(), rest = Object.keys(s.players).filter((x) => x !== id);
  if (!rest.length || !Object.hasOwn(s.players, id)) return false;
  delete s.players[id]; if (s.current === id) s.current = rest[0]; write(s);
  return true;
}
