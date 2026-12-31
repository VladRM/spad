/** The five levels, in the order of the story. */
import type { EnemyId, Level } from '../types.ts';
import dummy from './dummy.ts';
import crab from './crab.ts';
import beetle from './beetle.ts';
import scorpion from './scorpion.ts';
import dragon from './dragon.ts';
import { both } from '../../act/ui/text.ts';
import { ALL as SUN } from '../../dragon/ui/text.ts';

export const LEVELS: Level[] = [dummy, crab, beetle, scorpion, dragon];
export function levelById(id: EnemyId): Level {
  const l = LEVELS.find(x => x.id === id);
  if (!l) throw new Error(`no level ${id}`);
  return l;
}
/** Levels 4 and 5 are played as action games made of parts (src/joc/parts.ts). `clasic` brings back their first versions, the ones written in scorpion.ts and dragon.ts. */
export const isAct = (l: Level, clasic: boolean) => (l.id === 'scorpion' || l.id === 'dragon') && !clasic;
const sun = (k: 'title' | 'intro' | 'won.lead') => ({ ro: SUN[k][0], en: SUN[k][1] });
/** What the map and the cards say about an action level instead of the words of its first version. */
const acted = (l: Level): Partial<Level> => (l.id === 'dragon' ? { title: sun('title'), intro: sun('intro'), outro: sun('won.lead') } : { title: both('title'), intro: both('intro'), outro: both('outro') });
/** The levels as the map shows them. */
export const levelsFor = (clasic: boolean): Level[] => LEVELS.map((l) => (isAct(l, clasic) ? { ...l, ...acted(l) } : l));
