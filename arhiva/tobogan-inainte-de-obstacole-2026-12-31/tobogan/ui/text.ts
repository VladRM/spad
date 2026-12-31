/** Every word of the water slide that the page itself writes (what the crab says comes from the rules, tuning.ts). Romanian first, English second; short, warm, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import type { Part, SlideStats, SlideView, Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
export type Ask = NonNullable<SlideView['hint']>;
export const WORDS: Record<Ask, Text> = { jump: L('Sari!', 'Jump!'), duck: L('Jos!', 'Down!'), side: L('Pas!', 'Step!'), shield: L('Scut!', 'Shield!'), strike: L('Lovește!', 'Strike!') };
export const PARTS: Record<Part, Text> = { 0: L('Toboganul', 'The slide'), 1: L('Pragurile', 'The steps'), 2: L('Bazinul', 'The basin') };
export const GOALS: Record<Part, Text> = { 0: L('Întoarce-i perla cu scutul!', 'Send his pearl back with the shield!'), 1: L('Apa cade în trepte. Ține-te bine!', 'The water falls in steps. Hold on!'), 2: L('Tenis cu perla lui!', 'Tennis with his pearl!') };

const T = {
  title: ['Crabul de smarald', 'The emerald crab'], place: ['Nivelul 2 · Orașul Cascadelor', 'Level 2 · The City of Waterfalls'],
  intro: ['Crabul fuge pe toboganul de apă și strică totul în urma lui. Ferește-te de ce aruncă, iar când îți trimite perla, ridică scutul chiar atunci: perla se întoarce la el!', 'The crab races down the water slide and wrecks it behind him. Dodge what he throws, and when he sends his pearl, raise your shield just then: it flies back at him!'],
  loading: ['Apa se pornește…', 'The water is rising…'],
  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o parte:', 'Only one part:'],
  'do.jump': ['Val: sari', 'Wave: jump'], 'do.duck': ['Clește: jos', 'Claw: down'], 'do.side': ['Trunchi: pas', 'Trunk: step'], 'do.shield': ['Perlă: scutul', 'Pearl: shield'], 'do.strike': ['Amețit: sabia', 'Dizzy: sword'],
  'body.jump': ['Sari pe loc', 'Jump up'], 'body.duck': ['Lasă-te în jos', 'Squat down'], 'body.side': ['Un pas lateral, apoi înapoi', 'One step aside, then back'], 'body.shield': ['Brațele în X', 'Arms in an X'], 'body.strike': ['Taie cu sabia', 'Swing the sword'],
  'key.space': ['Spațiu', 'Space'],
  'story.go': ['Hai pe tobogan!', 'Down we go!'], 'story.watch': ['Privește', 'Watch'],
  plate: ['Partea {n} din 3', 'Part {n} of 3'], 'hud.way': ['Partea {n} din 3, {k}%', 'Part {n} of 3, {k}%'], 'hud.rally': ['Perla întoarsă: {n} din 3', 'Pearl returned: {n} of 3'], pause: ['Pauză', 'Pause'],
  'lost.title': ['Mai încerci?', 'Try again?'], 'lost.0': ['Te-a udat puțin. Toboganul te așteaptă!', 'You got a little wet. The slide is waiting!'], 'lost.1': ['Crabul face cu cleștele. Arată-i tu lui!', 'The crab is waving his claw. You show him!'], 'lost.2': ['Mai ai puțin și perla îl ia în nas!', 'A little more and that pearl hits his nose!'],
  'lost.here': ['Reiei doar partea aceasta', 'You only replay this part'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Da, încă o dată!', 'Yes, once more!'],
  'won.title': ['Punctul e al tău!', 'Game, set, pearl!'], 'won.lead': ['Crabul râde cu lacrimi și îți dă un clește lustruit. De acum îl porți pe scut.', 'The crab is laughing till he cries and gives you a polished claw. From now on you wear it on your shield.'], 'won.go': ['Mai departe!', 'Onwards!'],
  'piece.title': ['Ce alunecare!', 'What a slide!'], 'piece.0': ['Mai jos, apa cade în trepte…', 'Further down, the water falls in steps…'], 'piece.1': ['Se aude un bazin. Și un crab care se laudă.', 'There is a basin ahead. And a crab who is boasting.'], 'piece.go': ['Mai departe!', 'Onwards!'],
} satisfies Record<string, [string, string]>;
export type Key = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const st = (k: Key, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const fx = (x: Text) => nb(x[getLang()]);

export interface Fact { id: 'pearls' | 'dodged' | 'hearts' | 'hits'; value: string; text: string }
/** Three things to be proud of; what went wrong is not mentioned. */
export function facts(s: SlideStats): Fact[] {
  const ro = getLang() === 'ro', of = ro ? 'din' : 'of', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) });
  if (s.returned) add('pearls', String(s.returned), 'Perle întoarse', 'Pearls sent back'); if (s.dodgedOf) add('dodged', `${s.dodged} ${of} ${s.dodgedOf}`, 'Pericole ocolite', 'Dangers dodged');
  if (!s.heartsLost && !s.retries) add('hearts', '', 'Nicio inimă pierdută!', 'Not a single heart lost!'); else if (s.hits) add('hits', String(s.hits), 'Lovituri în armură', 'Blows on his armour'); return out;
}
