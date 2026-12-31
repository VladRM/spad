/** The five levels, in the order of the story. */
import type { EnemyId, Level } from '../types.ts';
import dummy from './dummy.ts';
import crab from './crab.ts';
import beetle from './beetle.ts';
import scorpion from './scorpion.ts';
import dragon from './dragon.ts';
import { both } from '../../act/ui/text.ts';

export const LEVELS: Level[] = [dummy, crab, beetle, scorpion, dragon];
export function levelById(id: EnemyId): Level {
  const l = LEVELS.find(x => x.id === id);
  if (!l) throw new Error(`no level ${id}`);
  return l;
}
/** Level 4 is played as the action fight of src/act. `clasic` brings back its first version, the one written in scorpion.ts. */
export const isAct = (l: Level, clasic: boolean) => l.id === 'scorpion' && !clasic;
/** The levels as the map shows them. */
export const levelsFor = (clasic: boolean): Level[] => LEVELS.map((l) => (isAct(l, clasic) ? { ...l, title: both('title'), intro: both('intro'), outro: both('outro') } : l));
