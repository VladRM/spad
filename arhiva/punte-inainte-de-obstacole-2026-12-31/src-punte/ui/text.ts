/** Every word of the way to the gate that the page itself writes (what beetle and thief say comes from the rules, tuning.ts). Romanian first, English second; short, warm, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import type { BridgeStats, Part, Text, Word } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
export type Ask = Word;
export const WORDS: Record<Ask, Text> = { jump: L('Sari!', 'Jump!'), duck: L('Jos!', 'Down!'), left: L('Pas!', 'Step!'), right: L('Pas!', 'Step!'), side: L('Pas!', 'Step!'), shield: L('Scut!', 'Shield!'), slash: L('Lovește!', 'Strike!'), charge: L('Jos!', 'Down!'), up: L('Sus!', 'Up!') };
export const PARTS: Record<Part, Text> = { 0: L('Podul vechi', 'The old bridge'), 1: L('Dealul cu mori', 'The windmill hill'), 2: L('Drumul spre poartă', 'The road to the gate') };
export const GOALS: Record<Part, Text> = { 0: L('Se rupe! Nu te opri!', 'It is breaking! Keep running!'), 1: L('La vale, cu vântul în spate!', 'Downhill, with the wind behind you!'), 2: L('Cărăbușul te așteaptă dincolo de șanț.', 'The beetle is waiting beyond the moat.') };

const T = {
  title: ['Drumul spre poartă', 'The road to the gate'], place: ['Nivelul 3 · Poarta orașului', 'Level 3 · The city gate'],
  intro: ['Cărăbușul fuge spre poartă și strică drumul în urma lui. Lovește hoții, ocolește obiectele, iar la cercul de lumină ghemuiește-te și ridică-te: zbori peste prăpastie!', 'The beetle runs for the gate and wrecks the road behind him. Strike the thieves, dodge the things, and at the ring of light crouch and stand up: you fly over the gap!'],
  loading: ['Aprindem felinarele…', 'Lighting the lanterns…'],
  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o parte:', 'Only one part:'],
  'do.jump': ['Buștean: sari', 'Log: jump'], 'do.duck': ['Grindă: jos', 'Timber: down'], 'do.side': ['Bolovan, căruță: pas', 'Boulder, cart: step'], 'do.shield': ['Făclie: scutul', 'Torch: shield'], 'do.strike': ['Hoț: sabia', 'Thief: sword'], 'do.down': ['Cerc de lumină: jos, apoi sus!', 'Ring of light: down, then up!'],
  'body.jump': ['Sari pe loc', 'Jump up'], 'body.duck': ['Lasă-te în jos', 'Squat down'], 'body.side': ['Un pas lateral, apoi înapoi', 'One step aside, then back'], 'body.shield': ['Brațele în X', 'Arms in an X'], 'body.strike': ['Taie cu sabia', 'Swing the sword'], 'body.down': ['Ghemuiește-te și ridică-te brusc', 'Squat, then stand up fast'],
  'story.go': ['La drum!', 'Off we go!'], 'story.watch': ['Privește', 'Watch'],
  plate: ['Partea {n} din 3', 'Part {n} of 3'], 'hud.way': ['Partea {n} din 3, {k}%', 'Part {n} of 3, {k}%'], pause: ['Pauză', 'Pause'],
  'lost.title': ['Mai încerci?', 'Try again?'], 'lost.0': ['Podul mai ține puțin. Acum alergi mai încet.', 'The bridge will hold a little longer. Now you run slower.'], 'lost.1': ['Morile se învârt mai departe. Acum alergi mai încet.', 'The mills keep turning. Now you run slower.'], 'lost.2': ['Poarta se vede deja! Acum alergi mai încet.', 'You can already see the gate! Now you run slower.'],
  'lost.here': ['Reiei doar partea aceasta', 'You only replay this part'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Da, încă o dată!', 'Yes, once more!'],
  'won.title': ['Ai ajuns la poartă!', 'You reached the gate!'], 'won.lead': ['Ai aterizat chiar în fața Cărăbușului. Nu-i vine să creadă!', 'You landed right in front of the beetle. He cannot believe it!'], 'won.go': ['Mai departe!', 'Onwards!'],
  'piece.title': ['Ce salt!', 'What a leap!'], 'piece.0': ['Dincolo de pod încep morile de vânt…', 'Beyond the bridge the windmills begin…'], 'piece.1': ['Se văd steagurile orașului. Și poarta!', 'There are the banners of the city. And the gate!'], 'piece.go': ['Mai departe!', 'Onwards!'],
} satisfies Record<string, [string, string]>;
export type Key = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const st = (k: Key, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const fx = (x: Text) => nb(x[getLang()]);

export interface Fact { id: 'leaps' | 'torches' | 'hits' | 'dodged' | 'hearts'; value: string; text: string }
/** Three things to be proud of; what went wrong is not mentioned. */
export function facts(s: BridgeStats): Fact[] {
  const ro = getLang() === 'ro', of = ro ? 'din' : 'of', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) });
  if (s.leaps) add('leaps', String(s.leaps), s.leaps === 1 ? 'Salt epic' : 'Salturi epice', s.leaps === 1 ? 'Epic leap' : 'Epic leaps'); if (s.hits) add('hits', `${s.hits} ${of} ${s.hitsOf}`, 'Hoți loviți', 'Thieves struck');
  if (!s.heartsLost && !s.retries) add('hearts', '', 'Nicio inimă pierdută!', 'Not a single heart lost!'); else if (s.returned) add('torches', String(s.returned), 'Făclii întoarse', 'Torches sent back'); else if (s.dodged) add('dodged', `${s.dodged} ${of} ${s.dodgedOf}`, 'Obiecte ocolite', 'Things dodged'); return out;
}
