/** Every word of "Spinarea" that the page itself writes (what is said on the way comes from the rules). Romanian first, English second. Shared words come from src/act/ui/text.ts. */
import { getLang } from '../../comun/i18n.ts';
import { ax, times } from '../../act/ui/text.ts';
import type { Text, TitanStats } from '../types.ts';

const T = {
  title: ['Titanul furtunii', 'The Storm Titan'],
  place: ['Drumul spre Scorpion', 'The way to the Scorpion'],
  intro: ['Un scorpion cât un munte merge prin nori, iar tu ești chiar pe spinarea lui!', 'A scorpion as big as a mountain is walking through the clouds, and you are right on its back!'],

  'part.0': ['Umărul', 'The Shoulder'],
  'part.1': ['Spinarea', 'The Back'],
  'part.2': ['Ceafa', 'The Neck'],
  'way.label': ['Drumul pe titan, partea {n} din 3: {name}', 'The way over the Titan, part {n} of 3: {name}'],
  'mast.label': ['Energia catargului: {n}%', 'The mast’s energy: {n}%'],
  'storm.label': ['Fulgere în sabie: {n} din 3', 'Lightning in the sword: {n} of 3'],

  'new.raise': ['Ridici sabia', 'Raise your sword'],
  'new.raiseSub': ['și prinzi fulgerul!', 'and catch the lightning!'],
  'new.throw': ['Lovești', 'Strike'],
  'new.throwSub': ['și îl arunci în catarg!', 'and throw it at a mast!'],
  'new.cut': ['Tai', 'Slice'],
  'new.cutSub': ['tot ce sare la tine!', 'whatever jumps at you!'],
  'known': ['Și te ferești așa:', 'And stay safe like this:'],
  'key.hold': ['ții apăsat', 'hold'],
  'key.free': ['dai drumul la', 'let go of'],

  'story.go': ['Sus pe titan!', 'Climb on!'],
  'story.watch': ['Privește drumul', 'Watch the way'],

  'hint.raise': ['Sabia sus!', 'Sword up!'],
  'hint.throw': ['Lovește!', 'Strike!'],
  'hint.cut': ['Taie!', 'Slice!'],

  'big.caught': ['Prins!', 'Caught it!'],
  'big.caught2': ['Încă unul!', 'One more!'],
  'big.caught3': ['Sabia e plină!', 'Fully charged!'],
  'big.stolen': ['Furat!', 'Stolen!'],
  'big.cut': ['Tăiat!', 'Sliced!'],
  'big.triple': ['Fulger triplu!', 'Triple lightning!'],
  'big.mast': ['Catarg stins!', 'Mast is out!'],
  'big.lurch': ['Ține-te bine!', 'Hold on tight!'],
  'big.won': ['Drumul e liber!', 'The way is clear!'],

  'won.over': ['Ai trecut de titan!', 'You made it across the Titan!'],
  'won.title': ['Prinzător de fulgere', 'Lightning Catcher'],
  'won.sub': ['Titanul te-a dus până la Scorpion, care își lustruiește cleștii și te așteaptă!', 'The Titan carried you all the way to the Scorpion. He is polishing his claws and waiting for you!'],
  'won.next': ['Spre Scorpion!', 'To the Scorpion!'],
  'lost.title': ['Titanul te-a scuturat!', 'The Titan shook you off!'],
  'lost.sub.0': ['Nu-i nimic, te cațeri la loc! Ai grijă la cercul auriu: acolo cade fulgerul.', 'Never mind, up you go again! Watch the golden circle: that is where the lightning lands.'],
  'lost.sub.1': ['Umărul l-ai trecut deja! Continui de pe Spinare, cu toate inimile.', 'The Shoulder is already behind you! Go on from the Back, with all your hearts.'],
  'lost.sub.2': ['A mai rămas un singur catarg! Continui de pe Ceafă, cu toate inimile.', 'Only one mast is left! Go on from the Neck, with all your hearts.'],
  'lost.go': ['Urc din nou!', 'Up again!'],
} satisfies Record<string, [string, string]>;

export type TitanKey = keyof typeof T;
export const both = (k: TitanKey): Text => ({ ro: T[k][0], en: T[k][1] });
export const wt = (k: TitanKey, v: Record<string, string | number> = {}) => ax(both(k)).replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? ''));

export interface TitanFact { id: 'hearts' | 'triples' | 'stolen' | 'reflected' | 'cuts' | 'perfect' | 'caught' | 'jumps' | 'ducks' | 'dashes'; value: string; text: string }
/** Two or three things to be proud of: the two rarest, then one about the body. */
export function titanFacts(s: TitanStats, lang = getLang()): TitanFact[] {
  const out: TitanFact[] = [], f = (id: TitanFact['id'], n: number, one: [string, string], many: [string, string] = one) => { if (n > 0 || id === 'hearts') out.push({ id, value: String(n), text: (n === 1 ? one : many)[lang === 'ro' ? 0 : 1] }); };
  if (s.heartsLost === 0 && s.retries === 0) f('hearts', 0, ['Nu te-a atins nimic, nici măcar o dată!', 'Nothing touched you, not even once!']);
  f('triples', s.triples, ['Un fulger triplu!', 'One triple lightning!'], ['Fulgere triple!', 'Triple lightning strikes!']);
  f('stolen', s.stolen, ['Ai furat un fulger auriu!', 'You stole a golden bolt!'], ['Fulgere aurii furate!', 'Golden bolts stolen!']);
  f('reflected', s.reflected, ['Ai trimis un fulger înapoi!', 'You sent a bolt right back!'], ['Fulgere trimise înapoi!', 'Bolts sent right back!']);
  f('cuts', s.cuts, ['Ai tăiat ceva drept în două!', 'You sliced something clean in two!'], ['Tăieturi drept în două!', 'Sliced clean in two!']);
  f('caught', s.caught, ['Ai prins un fulger cu sabia!', 'You caught lightning with your sword!'], ['Fulgere prinse cu sabia!', 'Bolts caught with your sword!']);
  f('perfect', s.perfect, ['O eschivă perfectă, în ultima clipă!', 'One perfect dodge, at the very last moment!'], ['Eschive perfecte, în ultima clipă!', 'Perfect dodges, at the very last moment!']);
  const body = ([['jumps', s.jumps], ['ducks', s.ducks], ['dashes', s.dashes]] as const).reduce((a, b) => (b[1] > a[1] ? b : a)), n = body[1], t = times(n, lang);
  out.length = Math.min(out.length, n > 0 ? 2 : 3);
  if (n > 0) f(body[0], n, body[0] === 'jumps' ? [`Ai sărit ${t}!`, `You jumped ${t}!`] : body[0] === 'ducks' ? [`Te-ai ghemuit ${t}!`, `You ducked ${t}!`] : [`Ai țâșnit în lateral ${t}!`, `You dashed aside ${t}!`], undefined);
  return out;
}
