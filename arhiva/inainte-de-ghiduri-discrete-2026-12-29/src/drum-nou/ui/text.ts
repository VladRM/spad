/** Every word of the road that the page itself writes (the jokes of the thief and of the recruits come from the rules). Romanian first, English second. */
import { getLang } from '../../proba/i18n.ts';
import type { RoadWords } from '../look.ts';
import type { Ask, Part, RoadStats, Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
/** The big word: read from 3 m in a blink. */
export const WORDS: RoadWords = {
  jump: L('SARI!', 'JUMP!'), duck: L('JOS!', 'DUCK!'), left: L('PAS!', 'STEP!'), right: L('PAS!', 'STEP!'), side: L('PAS!', 'STEP!'),
  shield: L('SCUT!', 'SHIELD!'), slash: L('LOVEȘTE!', 'HIT!'), special: L('SABIA SUS!', 'SWORD UP!'),
} satisfies Record<Ask, Text>;
export const PARTS: Record<Part, Text> = { 0: L('Hoții de lumină', 'The Light Thieves'), 1: L('Păianjenii', 'The Spiders'), 2: L('Hoțul cel mare', 'The Big Thief') };
export const ARENAS: Record<Part, Text> = { 0: L('Micul Felinar', 'Little Lantern'), 1: L('Frații Felinar', 'Lantern Brothers'), 2: L('Ultimii doi!', 'The last two!') };

const T = {
  title: ['Drumul spre gărzi', 'The road to the guards'],
  place: ['Orașul fără lumină', 'The city without light'],
  intro: ['Hoții au furat lumina orașului! Lovește hoții cu sabia și ferește-te de lucrurile pe care le răstoarnă.', 'Thieves have stolen the city’s light! Hit the thieves with your sword and get out of the way of the things they tip over.'],

  'do.side': ['Fă un pas', 'Step aside'], 'do.jump': ['Sari', 'Jump'], 'do.duck': ['Ghemuiește-te', 'Duck'], 'do.shield': ['Brațele în X', 'Arms in an X'], 'do.shieldKeys': ['Scut', 'Shield'],
  'do.slash': ['Dă cu sabia!', 'Swing your sword!'], 'do.special': ['Sabia sus, apoi jos!', 'Sword up, then down!'],
  'key.space': ['Spațiu', 'Space'], 'key.click': ['Clic', 'Click'], 'key.hold': ['ține, apoi lasă', 'hold, then let go'],
  'story.go': ['La drum!', 'Let’s go!'], 'story.watch': ['Privește', 'Watch'], 'story.skip': ['Direct la gărzi', 'Straight to the guards'],

  'plate.part': ['Partea {n} din 3', 'Part {n} of 3'], 'plate.arena': ['Arena {n} din 3', 'Arena {n} of 3'],
  'part.0': ['Are ochi și lumină? Lovește-l!', 'Eyes and a light? Hit him!'], 'part.1': ['E un lucru? Ferește-te!', 'Just a thing? Get out of its way!'], 'part.2': ['Când se apropie, lovește-l!', 'When he comes near, hit him!'],
  'arena.0': ['recrut, prima zi', 'a recruit, first day'], 'arena.1': ['unul lovește jos, altul sus', 'one strikes low, one strikes high'], 'arena.2': ['un greieraș și un cărăbuș cu oală', 'a small cricket and a beetle in a pot'],

  'big.perfect': ['Perfect!', 'Perfect!'], 'big.chain': ['Ce șir!', 'What a streak!'], 'big.thief': ['Lovit! Încă 2!', 'Hit! 2 more!'], 'big.thief2': ['Lovit! Încă 1!', 'Hit! 1 more!'], 'big.free': ['Lumina e liberă!', 'The light is free!'], 'big.beaten': ['Hop, peste zid!', 'Over the wall!'], 'big.won': ['Ai reușit!', 'You did it!'],
  ready: ['Sabia e plină!', 'Your sword is full!'], 'hud.light': ['Lumină în sabie: {n} din 100', 'Light in your sword: {n} of 100'], pause: ['Pauză', 'Pause'],

  'lost.title': ['Mai încerci?', 'Try again?'],
  'lost.0': ['Nici Micului Felinar nu-i vine să creadă. Trage aer în piept!', 'Even Little Lantern can’t believe it. Take a deep breath!'],
  'lost.1': ['Frații Felinar se ceartă al cui e meritul. Trage aer în piept!', 'The Lantern Brothers are arguing over who did it. Take a deep breath!'],
  'lost.2': ['Cei doi repetă deja dansul victoriei. Trage aer în piept!', 'Those two are already practising their victory dance. Take a deep breath!'],
  'lost.here': ['Reiei doar lupta asta', 'You only replay this fight'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'],
  'lost.go': ['Da, încă o dată!', 'Yes, once more!'],

  'won.title': ['Drumul e luminat!', 'The road is bright!'],
  'won.lead': ['Orașul strălucește din nou, iar poarta gărzilor s-a deschis.', 'The city shines again, and the gate of the guards is open.'],
  'won.go': ['Spre gărzi!', 'To the guards!'],
} satisfies Record<string, [string, string]>;

export type RoadKey = keyof typeof T;
export const ALL: Record<string, [string, string]> = T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export function rt(k: RoadKey, v: Record<string, string | number> = {}): string {
  return nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
}
export const rx = (x: Text) => nb(x[getLang()]);

// ───────────────────────── who may speak
/** Words over the road, the most important first. `say` = the speech bubble, the only one that may stand beside the big word. */
export const TEXTS = ['word', 'title', 'say', 'cheer', 'ready'] as const;
export type Spoken = (typeof TEXTS)[number];
export const bit = (w: Spoken) => 1 << TEXTS.indexOf(w);
/** One big text at a time: of the wanted ones (a sum of bits) the first; the bubble also beside the word. */
export function pick(want: number): number {
  const say = want & bit('say');
  if (want & bit('word')) return bit('word') | say;
  return want & -want;
}

// ───────────────────────── the card at the end
export interface Fact { id: 'light' | 'time' | 'hearts' | 'perfect' | 'clean' | 'end'; /** big on the card, '' = only a picture */ value: string; text: string }
const clock = (x: number) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Light, one thing to be proud of, time. Nothing is ever judged: what went wrong is not mentioned. */
export function facts(s: RoadStats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) });
  if (s.lightOf > 0 && s.light > 0) add('light', ro ? `${s.light} din ${s.lightOf}` : `${s.light} of ${s.lightOf}`, s.light >= s.lightOf ? 'Ai eliberat toată lumina!' : 'Lumini eliberate cu sabia', s.light >= s.lightOf ? 'You set all the light free!' : 'Lights set free with your sword');
  if (!s.heartsLost && !s.retries) add('hearts', '', 'Recruții nu te-au atins deloc!', 'The recruits never touched you!');
  else if (s.perfect) add('perfect', String(s.perfect), s.perfect === 1 ? 'Mișcare perfectă, exact la timp!' : 'Mișcări perfecte, exact la timp!', s.perfect === 1 ? 'Perfect move, right on time!' : 'Perfect moves, right on time!');
  else if (s.clean) add('clean', String(s.clean), s.clean === 1 ? 'Ferire reușită' : 'Feriri reușite', s.clean === 1 ? 'Good dodge' : 'Good dodges');
  else add('end', '', 'Ai ajuns până la capăt!', 'You made it all the way!');
  if (s.seconds >= 1) add('time', clock(s.seconds), 'De la întuneric la lumină', 'From darkness to light');
  return out;
}
