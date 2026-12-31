/** Every word of the duel that the page itself writes (the lines of the dragon come with the `say` events). Romanian first, English second. */
import { getLang } from '../../comun/i18n.ts';
import type { DuelStats, Text } from '../types.ts';

const T = {
  title: ['Dragonul Soarelui', 'The Sun Dragon'],
  place: ['Ultimul drum', 'The last road'],
  loop: ['Răspunde bine și i se deschide o placă.', 'Answer well and one of his plates opens.'],
  'rule.gold': ['Margine de aur? Lovește!', 'Golden edge? Strike!'], 'rule.rest': ['Restul? Ferește-te!', 'Anything else? Get out of the way!'],
  'thing.claw': ['Gheara', 'His claw'], 'thing.sun': ['Soarele scăpat', 'The loose sun'], 'thing.plate': ['Placa deschisă', 'The open plate'],
  'thing.coal': ['Bolovan: pas', 'Boulder: step'], 'thing.wave': ['Val de foc: sari', 'Wave of fire: jump'], 'thing.tail': ['Coada: jos', 'His tail: duck'], 'thing.breath': ['Foc: scut', 'Fire: shield'],
  'key.space': ['Spațiu', 'Space'], 'key.click': ['Clic', 'Click'],
  'story.go': ['Hai la joacă!', 'Let’s play!'], 'story.watch': ['Privește joaca', 'Watch the game'],
  'story.stand': ['Stai la 2–3 metri de ecran. Ai loc și în stânga, și în dreapta?', 'Stand 2–3 metres from the screen. Is there room on your left and on your right?'],

  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Sword colours'],
  loading: ['Se aprind cuptoarele…', 'Lighting the furnaces…'],

  'hint.strike': ['LOVEȘTE!', 'STRIKE!'], 'hint.side': ['PAS!', 'STEP!'], 'hint.jump': ['SARI!', 'JUMP!'], 'hint.duck': ['JOS!', 'DUCK!'], 'hint.shield': ['SCUT!', 'SHIELD!'],
  'hint.counter': ['ACUM!', 'NOW!'], 'hint.throw': ['ARUNCĂ!', 'THROW!'], 'hint.raise': ['SABIA SUS!', 'SWORD UP!'],

  'act.0': ['Terasa cuptoarelor', 'The furnace terrace'], 'act.1': ['Podul colectoarelor', 'The collector bridge'], 'act.2': ['Coroana', 'The crown'], great: ['Zorii', 'The dawn'],
  'hud.plates': ['Lovituri reușite: {n} din {of}', 'Blows landed: {n} of {of}'],
  pause: ['Pauză', 'Paused'],

  'lost.title': ['Încă o dată!', 'One more time!'], 'lost.lead': ['Dragonul te așteaptă. Trage aer în piept!', 'The dragon is waiting for you. Take a deep breath!'],
  'lost.plates': ['Plăcile sparte rămân sparte', 'Broken plates stay broken'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Încă o rundă!', 'One more round!'],

  'won.over': ['Soarele s-a întors!', 'The sun is back!'], 'won.title': ['Dragonul are un prieten!', 'The dragon has a friend!'],
  'won.lead': ['E din nou lumină peste tot, iar mâine vă jucați iar.', 'There is light everywhere again, and tomorrow you will play once more.'],
} satisfies Record<string, [string, string]>;

export type DuelKey = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export function dt(k: DuelKey, v: Record<string, string | number> = {}): string {
  return nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
}
export const dx = (x: Text) => nb(x[getLang()]);
export const ALL = T;

// ───────────────────────── the card at the end
export interface Fact { id: 'hearts' | 'plates' | 'parries' | 'thrown' | 'perfect' | 'time'; /** big on the card */ value: string; text: string }
const clock = (x: number) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Armour plates on him; the other blows are the loose sun and the thrown fires (PLATES in tuning.ts). */
const ARMOUR = 7;
/** Three things to be proud of. */
export function facts(s: DuelStats, lang = getLang()): Fact[] {
  const out: Fact[] = [], add = (id: Fact['id'], value: string | number, ro: string, en: string) => { if (out.length < 3) out.push({ id, value: String(value), text: nb(lang === 'ro' ? ro : en) }); };
  const plates = Math.min(ARMOUR, s.counters - s.thrown);
  if (!s.heartsLost && !s.retries) add('hearts', 0, 'Nu te-ai lovit nici măcar o dată!', 'Not a single scratch!');
  if (plates > 0) add('plates', plates, plates === 1 ? 'Placă spartă' : 'Plăci sparte', plates === 1 ? 'Plate broken' : 'Plates broken');
  if (s.parries) add('parries', s.parries, s.parries === 1 ? 'Gheară parată' : 'Gheare parate', s.parries === 1 ? 'Claw parried' : 'Claws parried');
  if (s.thrown) add('thrown', s.thrown, s.thrown === 1 ? 'Foc aruncat înapoi' : 'Focuri aruncate înapoi', s.thrown === 1 ? 'Fire thrown back' : 'Fires thrown back');
  if (s.perfect) add('perfect', s.perfect, s.perfect === 1 ? 'Lovitură perfectă' : 'Lovituri perfecte', s.perfect === 1 ? 'Perfect blow' : 'Perfect blows');
  add('time', clock(s.seconds), 'Atât a ținut joaca', 'That is how long you played');
  return out;
}
/** Winning is always one star. Speed never counts. */
export const duelStars = (s: DuelStats): 1 | 2 | 3 => (s.retries === 0 && s.heartsLost <= 4 ? 3 : s.retries <= 2 ? 2 : 1);
