/** Every word the page itself writes about the fight with the beetle (what he says comes from the rules, tuning.ts). Romanian first, English second; short, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import type { Answer, BeetleStats, Round, Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
export type Ask = Answer | 'strike';
export const WORDS: Record<Ask, Text> = { jump: L('Sari!', 'Jump!'), duck: L('Jos!', 'Down!'), side: L('Pas!', 'Step!'), shield: L('Scut!', 'Shield!'), strike: L('Lovește!', 'Strike!') };
export const ROUNDS: Record<Round, Text> = { 0: L('Lăudărosul', 'The show-off'), 1: L('Supăratul', 'The sulker'), 2: L('Fără armură', 'Out of armour') };
export const GOALS: Record<Round, Text> = { 0: L('Ferește-te și lasă-l să se lovească singur!', 'Dodge, and let him hit himself!'), 1: L('Acum atacă de două ori la rând!', 'Now he attacks twice in a row!'), 2: L('E mic, iute și foarte încăpățânat!', 'He is small, quick and very stubborn!') };
const T = {
  title: ['Cărăbușul încăpățânat', 'The stubborn beetle'], place: ['Nivelul 3 · Poarta orașului', 'Level 3 · The city gate'],
  intro: ['Cărăbușul păzește poarta și dă cu capul în orice. Ferește-te, lasă-l să se lovească singur, apoi dă-i jos armura, bucată cu bucată!', 'The beetle guards the gate and rams everything with his head. Dodge, let him hit himself, then knock off his armour piece by piece!'],
  loading: ['Lustruim armura cărăbușului…', 'Polishing the beetle’s armour…'],
  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o rundă:', 'Only one round:'],
  'do.jump': ['Coarne pe jos: sari', 'Horns on the floor: jump'], 'do.duck': ['Coarne sus: ghemuiește-te', 'Horns up high: duck'], 'do.side': ['Vine în goană: fă un pas', 'He charges: step aside'], 'do.shield': ['Piatră: ridică scutul la timp', 'Stone: raise the shield in time'], 'do.strike': ['Amețit sau blocat: lovește', 'Dizzy or stuck: strike'],
  'key.click': ['clic', 'click'], 'key.right': ['clic dreapta', 'right click'], 'story.go': ['La luptă!', 'Let’s fight!'], 'story.watch': ['Privește', 'Watch'], plate: ['Runda {n} din 3', 'Round {n} of 3'], pause: ['Pauză', 'Pause'],
  'big.perfect': ['La fix!', 'Just in time!'], 'big.reflect': ['Înapoi la tine!', 'Right back at you!'], 'big.crash': ['Direct în poartă!', 'Straight into the gate!'], 'big.finale': ['Dă-i înainte!', 'Keep hitting!'], 'big.open': ['Poarta e deschisă!', 'The gate is open!'],
  'lost.title': ['Mai încerci?', 'Try again?'], 'lost.lead': ['Cărăbușul își freacă fruntea. Acum atacă puțin mai încet.', 'The beetle is rubbing his forehead. Now he attacks a little slower.'], 'lost.here': ['Continui de unde ai rămas', 'You go on where you were'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Da, încă o dată!', 'Yes, once more!'],
  'won.title': ['Coarnele cărăbușului!', 'The beetle’s horns!'], 'won.lead': ['Poarta e deschisă și orașul s-a aprins. Cărăbușul ți-a dat coarnele lui: ale lui cresc la loc!', 'The gate is open and the city is lit. The beetle gave you his horns: his own grow back!'], 'won.go': ['Mai departe!', 'Onwards!'],
  'piece.title': ['Runda e gata!', 'Round done!'], 'piece.0': ['Jumătate din armură a căzut, iar poarta are prima crăpătură. Acum e supărat!', 'Half of his armour is off and the gate has its first crack. Now he is angry!'], 'piece.1': ['A rămas în chiloți. Mai are un singur gând: poarta!', 'He is down to his shorts. He has only one thing in mind: the gate!'],
} satisfies Record<string, [string, string]>;
export type BeetleKey = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const wt = (k: BeetleKey, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const wx = (x: Text) => nb(x[getLang()]);

export interface Fact { id: 'dodges' | 'returned' | 'plates' | 'hearts'; value: string; text: string }
/** At most three, all of them praise. */
export function facts(s: BeetleStats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) });
  if (s.plates) add('plates', String(s.plates), s.plates === 1 ? 'Bucată de armură' : 'Bucăți de armură', s.plates === 1 ? 'Piece of armour' : 'Pieces of armour'); if (s.returned) add('returned', String(s.returned), s.returned === 1 ? 'Piatră trimisă înapoi' : 'Pietre trimise înapoi', s.returned === 1 ? 'Stone sent back' : 'Stones sent back');
  if (!s.heartsLost) add('hearts', '', 'Nicio inimă pierdută!', 'Not a single heart lost!'); else if (s.dodges) add('dodges', String(s.dodges), s.dodges === 1 ? 'Atac ocolit' : 'Atacuri ocolite', s.dodges === 1 ? 'Attack dodged' : 'Attacks dodged'); return out;
}
