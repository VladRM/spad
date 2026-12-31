/** Players and their calibration, kept only in this browser. Shaped for several players, though this page uses one. */
import type { Hand, SaberProfile, TrackMode } from '../track/types.ts';

export interface Player { name: string; hand: Hand; mode: TrackMode; profile: SaberProfile | null; /** calibration outline, shoulder widths */ outline: number; /** how the colours were learned */ how?: 'outline' | 'click'; updated: number }
interface Store { version: 1; current: string; players: Record<string, Player> }
const KEY = 'cavaler.players.v1';
const fresh = (): Player => ({ name: '', hand: 'right', mode: 'saber', profile: null, outline: 1.7, updated: 0 });

const model = (m: unknown) => !!m && ['u', 'v', 'y', 'hueTol', 'chromaSeed', 'chromaJoin', 'yMin', 'yMax'].every((k) => Number.isFinite((m as Record<string, unknown>)[k]));
const valid = (p: SaberProfile | null | undefined) => !!p && p.version === 1 && model(p.hilt) && model(p.tip) && p.length > 0 && p.bandSize > 0 && (p.hand === 'left' || p.hand === 'right');

function read(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Store | null;
    if (s?.version === 1 && s.players?.[s.current]) return s;
  } catch { /* damaged or unavailable: start over */ }
  return { version: 1, current: 'p1', players: { p1: fresh() } };
}
export function loadPlayer(): Player {
  const s = read(), p = { ...fresh(), ...s.players[s.current] };
  if (!valid(p.profile)) p.profile = null;
  if (p.hand !== 'left') p.hand = 'right';
  if (p.mode !== 'forearm') p.mode = 'saber';
  if (!(p.outline >= 0.9 && p.outline <= 3)) p.outline = 1.7;
  return p;
}
export function savePlayer(p: Player) {
  const s = read();
  s.players[s.current] = { ...p, updated: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* works without, just forgets */ }
}
