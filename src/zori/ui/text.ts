/** Every word the page itself writes about level 5 (what the dragon says comes from the rules, tuning.ts). Romanian first, English second; short, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import type { Answer, DawnStats, Part, Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
export type Ask = Answer | 'strike';
export const WORDS: Record<Ask, Text> = { jump: L('Sari!', 'Jump!'), duck: L('Jos!', 'Down!'), shield: L('Scut!', 'Shield!'), strike: L('Taie!', 'Strike!') };
export const PARTS: Record<Part, Text> = { 0: L('Primele treceri', 'The first passes'), 1: L('Vânătoarea', 'The hunt'), 2: L('Pe spatele lui', 'On his back') };
export const GOALS: Record<Part, Text> = { 0: L('Te ferești și lovești dintr-un singur gest!', 'Dodge and strike in one single move!'), 1: L('Dă-i jos toată armura!', 'Knock off all his armour!'), 2: L('Rupe lanțurile soarelui!', 'Break the chains of the sun!') };
const T = {
  title: ['Dragonul Soarelui', 'The dragon of the sun'], place: ['Nivelul 5 · Podul din nori', 'Level 5 · The bridge in the clouds'],
  intro: ['Dragonul a închis soarele într-o colivie și nu stă locului o clipă. Îl atingi doar când trece pe lângă tine: ferește-te și lovește din aceeași mișcare!', 'The dragon has locked the sun in a cage and never keeps still. You can only reach him as he flies past: dodge and strike in one move!'],
  loading: ['Dragonul își lustruiește armura…', 'The dragon is polishing his armour…'],
  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o parte:', 'Only one part:'],
  'do.jump': ['Val de foc: sari și taie', 'Wave of fire: jump and strike'], 'do.duck': ['Trece pe sus: jos și taie', 'Flies overhead: duck and strike'], 'do.shield': ['Foc spre tine: scutul', 'Fire at you: the shield'],
  'key.click': ['clic', 'click'], 'story.go': ['La luptă!', 'Let’s fight!'], 'story.watch': ['Privește', 'Watch'], plate: ['Partea {n} din 3', 'Part {n} of 3'], pause: ['Pauză', 'Pause'],
  'big.first': ['Dintr-o mișcare!', 'All in one move!'], 'big.perfect': ['La fix!', 'Just in time!'], 'big.return': ['Înapoi la el!', 'Right back at him!'], 'big.chain': ['Un lanț mai puțin!', 'One chain less!'], 'big.free': ['Soarele e liber!', 'The sun is free!'],
  'lost.title': ['Mai încerci?', 'Try again?'], 'lost.lead': ['Dragonul s-a dus să-și tragă sufletul. Acum vine puțin mai încet.', 'The dragon went off to catch his breath. Now he comes a little slower.'], 'lost.here': ['Continui de unde ai rămas', 'You go on where you were'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Da, încă o dată!', 'Yes, once more!'],
  'won.title': ['S-a făcut dimineață!', 'Morning has come!'], 'won.lead': ['Soarele e din nou pe cer. Lui îi era doar frig și urât singur: acum vă încălziți împreună.', 'The sun is back in the sky. He was only cold and lonely: now you all warm yourselves together.'], 'won.go': ['Mai departe!', 'Onwards!'],
  'piece.title': ['Partea e gata!', 'Part done!'], 'piece.0': ['I-au sărit primele plăci. Acum vine cu foc!', 'His first plates are off. Now he comes with fire!'], 'piece.1': ['A rămas fără armură. Hai pe spatele lui!', 'His armour is gone. Up on his back!'],
} satisfies Record<string, [string, string]>;
export type DawnKey = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const wt = (k: DawnKey, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const wx = (x: Text) => nb(x[getLang()]);

export interface Fact { id: 'dodges' | 'strikes' | 'returned' | 'hearts'; value: string; text: string }
/** At most three, all of them praise. */
export function facts(s: DawnStats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) });
  if (s.strikes) add('strikes', String(s.strikes), s.strikes === 1 ? 'Lovitură din trecere' : 'Lovituri din trecere', s.strikes === 1 ? 'Strike in passing' : 'Strikes in passing'); if (s.dodges) add('dodges', String(s.dodges), s.dodges === 1 ? 'Ferire reușită' : 'Feriri reușite', s.dodges === 1 ? 'Good dodge' : 'Good dodges');
  if (!s.heartsLost) add('hearts', '', 'Nicio inimă pierdută!', 'Not a single heart lost!'); else if (s.returned) add('returned', String(s.returned), 'Foc trimis înapoi', 'Fire sent back'); return out;
}
