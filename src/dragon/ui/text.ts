/** Every word of the game of ball that the page itself writes (the lines of the fight come with the `say` events). Romanian first, English second. */
import { getLang } from '../../comun/i18n.ts';
import type { SunStats, Text } from '../types.ts';

const T = {
  title: ['Dragonul Soarelui', 'The Sun Dragon'],
  place: ['Ultimul drum', 'The last road'],
  intro: ['Dragonul Soarelui a luat lumina ca să vină cineva până la el. Vrea doar să se joace!', 'The Sun Dragon took the light so that somebody would come to him. All he wants is to play!'],
  'rule.sun': ['Are ochi și lumină? Lovește!', 'Eyes and light? Strike!'], 'rule.thing': ['E un lucru? Ferește-te!', 'Just a thing? Get out of the way!'],
  'thing.coal': ['Cărbune: pas', 'Coal: step aside'], 'thing.wave': ['Val de foc: sari', 'Wave of fire: jump'], 'thing.tail': ['Coada: jos', 'His tail: duck'], 'thing.fire': ['Jet de foc: scut', 'Stream of fire: shield'],
  'key.space': ['Spațiu', 'Space'], 'key.click': ['Clic', 'Click'], 'key.sun': ['când soarele ajunge la tine', 'when the sun reaches you'],
  'story.go': ['Hai la joacă!', 'Let’s play!'], 'story.watch': ['Privește joaca', 'Watch the game'],
  'story.stand': ['Stai la 2–3 metri de ecran. Ai loc și în stânga, și în dreapta?', 'Stand 2–3 metres from the screen. Is there room on your left and on your right?'],

  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Sword colours'],
  loading: ['Se aprinde cerul…', 'Lighting up the sky…'],

  'hint.strike': ['LOVEȘTE!', 'STRIKE!'], 'hint.side': ['PAS!', 'STEP!'], 'hint.jump': ['SARI!', 'JUMP!'], 'hint.duck': ['JOS!', 'DUCK!'], 'hint.shield': ['SCUT!', 'SHIELD!'], 'hint.raise': ['SABIA SUS!', 'SWORD UP!'],
  perfect: ['Perfect!', 'Perfect!'], won: ['Soarele e sus!', 'The sun is up!'],

  'phase.n': ['Faza {n} din 3', 'Part {n} of 3'], 'phase.0': ['Hai la joacă!', 'Let’s play!'], 'phase.1': ['Mai cu foc!', 'Heating up!'], 'phase.2': ['Gemenii!', 'The twins!'], great: ['Marele soare', 'The great sun'],
  'hud.suns': ['Sori eliberați: {n} din {of}', 'Suns set free: {n} of {of}'], rally: ['{n} din {of}', '{n} of {of}'], 'hud.rally': ['Lovituri în schimbul acesta: {n} din {of}', 'Blows in this rally: {n} of {of}'],
  pause: ['Pauză', 'Paused'],

  'lost.title': ['Încă o dată!', 'One more time!'], 'lost.lead': ['Dragonul te așteaptă. Trage aer în piept!', 'The dragon is waiting for you. Take a deep breath!'],
  'lost.suns': ['Cei mai mulți sori rămân liberi', 'Most of the suns stay free'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Încă o rundă!', 'One more round!'],

  'won.over': ['Soarele s-a întors!', 'The sun is back!'], 'won.title': ['Dragonul are un prieten!', 'The dragon has a friend!'],
  'won.lead': ['E din nou lumină peste tot, iar mâine vă jucați iar.', 'There is light everywhere again, and tomorrow you will play once more.'],
} satisfies Record<string, [string, string]>;

export type SunKey = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export function dt(k: SunKey, v: Record<string, string | number> = {}): string {
  return nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
}
export const dx = (x: Text) => nb(x[getLang()]);
export const ALL = T;

// ───────────────────────── the card at the end
export interface Fact { id: 'hearts' | 'best' | 'perfect' | 'returns' | 'evaded' | 'time'; /** big on the card */ value: string; text: string }
const clock = (x: number) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Three things to be proud of. */
export function facts(s: SunStats, lang = getLang()): Fact[] {
  const out: Fact[] = [], add = (id: Fact['id'], value: string | number, ro: string, en: string) => { if (out.length < 3) out.push({ id, value: String(value), text: nb(lang === 'ro' ? ro : en) }); };
  if (!s.heartsLost && !s.retries) add('hearts', 0, 'Nu te-ai lovit nici măcar o dată!', 'Not a single scratch!');
  if (s.best >= 3) add('best', `×${s.best}`, 'Cel mai lung schimb', 'Your longest rally');
  if (s.perfect) add('perfect', s.perfect, s.perfect === 1 ? 'Lovitură perfectă' : 'Lovituri perfecte', s.perfect === 1 ? 'Perfect blow' : 'Perfect blows');
  if (s.returns) add('returns', s.returns, s.returns === 1 ? 'Soare trimis înapoi' : 'Sori trimiși înapoi', s.returns === 1 ? 'Sun sent back' : 'Suns sent back');
  if (s.evaded) add('evaded', s.evaded, s.evaded === 1 ? 'Ferire reușită' : 'Feriri reușite', s.evaded === 1 ? 'Clean dodge' : 'Clean dodges');
  add('time', clock(s.seconds), 'Atât a ținut joaca', 'That is how long you played');
  return out;
}
/** Winning is always one star. Speed never counts. */
export const sunStars = (s: SunStats): 1 | 2 | 3 => (s.retries === 0 && s.heartsLost <= 4 ? 3 : s.retries <= 2 ? 2 : 1);
