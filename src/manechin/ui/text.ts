/** Every word the page itself writes about level 1 (what the robot says comes from the rules, tuning.ts). Romanian first, English second; short, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import type { Answer, DummyStats, Part, Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
export type Ask = Answer | 'strike';
export const WORDS: Record<Ask, Text> = { jump: L('Sari!', 'Jump!'), duck: L('Jos!', 'Down!'), side: L('Pas!', 'Step!'), strike: L('Lovește!', 'Strike!') };
export const PARTS: Record<Part, Text> = { 0: L('Încălzirea', 'The warm-up'), 1: L('Pe jos, pe sus', 'Low and high'), 2: L('Caruselul', 'The carousel') };
export const GOALS: Record<Part, Text> = { 0: L('Sari peste braț, apoi lovește-l!', 'Jump over the arm, then strike it!'), 1: L('Vine la cap? Ghemuiește-te!', 'Coming at your head? Duck!'), 2: L('Umbră sub tine? Fă un pas!', 'A shadow under you? Step aside!') };
const T = {
  title: ['Manechinul scăpat de sub control', 'The dummy that ran wild'], place: ['Nivelul 1 · Atelierul', 'Level 1 · The workshop'],
  intro: ['Robotul de antrenament s-a blocat pe nivelul MAXIM. Ferește-te de brațele lui: când unul se înțepenește, lovește-l!', 'The training robot is stuck on level MAXIMUM. Dodge his arms: when one of them jams, strike it!'],
  loading: ['Încălzim robotul…', 'Warming up the robot…'],
  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o parte:', 'Only one part:'],
  'do.jump': ['Braț pe jos: sari', 'Arm on the floor: jump'], 'do.duck': ['Braț sus: ghemuiește-te', 'Arm up high: duck'], 'do.side': ['Piston: fă un pas', 'Piston: step aside'], 'do.strike': ['Braț blocat: lovește', 'Arm stuck: strike'],
  'key.click': ['clic', 'click'], 'story.go': ['La luptă!', 'Let’s fight!'], 'story.watch': ['Privește', 'Watch'], plate: ['Partea {n} din 3', 'Part {n} of 3'], pause: ['Pauză', 'Pause'],
  'big.arm': ['Un braț mai puțin!', 'One arm less!'], 'big.perfect': ['La fix!', 'Just in time!'], 'big.bare': ['Dă-i înainte!', 'Keep hitting!'], 'big.stop': ['L-ai oprit!', 'You stopped him!'],
  'lost.title': ['Mai încerci?', 'Try again?'], 'lost.lead': ['Robotul e încă pe MAXIM, dar acum se mișcă puțin mai încet.', 'The robot is still on MAXIMUM, but now he moves a little slower.'], 'lost.here': ['Continui exact de unde ai rămas', 'You go on exactly where you were'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Da, încă o dată!', 'Yes, once more!'],
  'won.title': ['Scutul de lumină!', 'The shield of light!'], 'won.lead': ['Robotul s-a trezit și îți mulțumește. Iar scânteia din sabie se aprinde acum și când îți încrucișezi brațele!', 'The robot is awake and thanks you. And the spark in your sword now lights up when you cross your arms, too!'], 'won.go': ['Mai departe!', 'Onwards!'],
  'piece.title': ['Partea e gata!', 'Part done!'], 'piece.0': ['A rămas fără un braț. Acum lovește și pe sus!', 'He has lost an arm. Now he strikes high, too!'], 'piece.1': ['Abia se mai ține. Urmează tavanul!', 'He is falling apart. Next: the ceiling!'],
} satisfies Record<string, [string, string]>;
export type DummyKey = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const wt = (k: DummyKey, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const wx = (x: Text) => nb(x[getLang()]);

export interface Fact { id: 'dodges' | 'perfect' | 'pieces' | 'hearts'; value: string; text: string }
/** At most three, all of them praise. */
export function facts(s: DummyStats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) }), hits = s.pieces + s.cracks;
  if (s.dodges) add('dodges', String(s.dodges), s.dodges === 1 ? 'Lovitură ocolită' : 'Lovituri ocolite', s.dodges === 1 ? 'Blow dodged' : 'Blows dodged'); if (hits) add('pieces', String(hits), hits === 1 ? 'Piesă desprinsă' : 'Piese desprinse', hits === 1 ? 'Piece knocked off' : 'Pieces knocked off');
  if (!s.heartsLost) add('hearts', '', 'Nicio inimă pierdută!', 'Not a single heart lost!'); else if (s.perfect) add('perfect', String(s.perfect), 'Feriri la fix', 'Dodged just in time'); return out;
}
