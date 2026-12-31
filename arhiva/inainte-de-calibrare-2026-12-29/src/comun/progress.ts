/** What the player has already won; kept only in this browser. Damaged or missing data = a fresh start. */
import type { EnemyId, Level, Stats } from '../joc/types.ts';

export type Stars = 1 | 2 | 3;
export interface Won { stars: Stars; reward: string }
export interface Progress { version: 1; won: Partial<Record<EnemyId, Won>>; /** has beaten the guards before the scorpion at least once */ guards?: true; /** has run the whole road to the guards at least once */ road?: true }
const KEY = 'cavaler.joc.v1';
const IDS: EnemyId[] = ['dummy', 'crab', 'beetle', 'scorpion', 'dragon'];

/** Reads anything, keeps only what makes sense. */
export function clean(raw: unknown): Progress {
  const p: Progress = { version: 1, won: {} };
  const from = raw as { won?: Record<string, unknown>; guards?: unknown; road?: unknown } | null, won = from?.won;
  if (from?.guards === true) p.guards = true;
  if (from?.road === true) p.road = true;
  if (!won || typeof won !== 'object') return p;
  for (const id of IDS) {
    const w = Object.hasOwn(won, id) ? won[id] as Partial<Won> | null : null;
    if (!w || typeof w !== 'object') continue;
    const s = Math.round(Number(w.stars));
    p.won[id] = { stars: s === 2 || s === 3 ? s : 1, reward: typeof w.reward === 'string' ? w.reward : '' };
  }
  return p;
}
export function loadProgress(): Progress {
  try { return clean(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return clean(null); }
}
function save(p: Progress) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* works without, just forgets */ } }
/** Keeps the best result. Returns the new state. */
export function recordWin(level: Level, stars: Stars): Progress {
  const p = loadProgress();
  p.won[level.id] = { stars: Math.max(stars, p.won[level.id]?.stars ?? 1) as Stars, reward: level.reward.id };
  save(p);
  return p;
}
/** The guards are beaten: from now on level 4 may be entered at the scorpion. */
export function recordGuards() { const p = loadProgress(); if (p.guards) return; p.guards = true; save(p); }
/** The road is bright to its end: from now on level 4 may be entered at the guards. */
export function recordRoad() { const p = loadProgress(); if (p.road) return; p.road = true; save(p); }
export function clearProgress() { save(clean(null)); }
/** Reward ids in the order of the levels, for HeroRig.wear(). */
export const rewardsOf = (p: Progress) => IDS.flatMap((id) => p.won[id]?.reward || []);
/** What he wears in a level: everything he has won; but on the way to the Scorpion (level 4: road, guards, the Scorpion itself) only what was won before it, never the Scorpion's own tail. */
export const rewardsIn = (p: Progress, level: EnemyId) => (level === 'scorpion' ? IDS.slice(0, IDS.indexOf(level)) : IDS).flatMap((id) => p.won[id]?.reward || []);
export type Place = 'won' | 'open' | 'locked';
/** 'locked' is only a look: every level can be opened. */
export function placeOf(p: Progress, id: EnemyId): Place {
  const i = IDS.indexOf(id);
  return p.won[id] ? 'won' : i <= 0 || p.won[IDS[i - 1]] ? 'open' : 'locked';
}

/** Winning is always one star. Mostly clean = two, nearly perfect in one go = three. Speed never counts. A missed cut costs nothing in the fight and may be only
 *  the sword going back for the next swing, so it weighs half. */
export function starsOf(s: Stats): Stars {
  const tries = s.blocksOf + s.cuts + s.cutsMissed / 2;
  const good = tries > 0 ? (s.blocks + s.cuts) / tries : 0;
  if (s.retries === 0 && s.heartsLost <= 1 && good >= 0.85) return 3;
  return s.retries <= 1 && good >= 0.6 ? 2 : 1;
}
