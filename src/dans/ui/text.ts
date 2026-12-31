/** Every word of the dance that the page itself writes (what the beetle says comes from the rules). Romanian first, English second; short, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import type { Move, Part, Stats, Text } from '../types.ts';
const L = (ro: string, en: string): Text => ({ ro, en });
export const WORDS: Record<Move | 'still' | 'lead', Text> = { left: L('Pas!', 'Step!'), right: L('Pas!', 'Step!'), jump: L('Sari!', 'Jump!'), duck: L('Jos!', 'Down!'), shield: L('Scut!', 'Shield!'), raise: L('Sabia sus!', 'Sword up!'), slash: L('Lovește!', 'Strike!'), still: L('Nu mișca!', 'Don’t move!'), lead: L('Dansează cum vrei!', 'Dance your own way!') };
export const PARTS: Record<Part, Text> = { 0: L('Eu arăt, tu faci', 'I show, you do'), 1: L('Cu tot corpul', 'With your whole body'), 2: L('Acum conduci tu!', 'Now you lead!') };
export const GOALS: Record<Part, Text> = { 0: L('Privește, apoi repetă pe ritm', 'Watch, then repeat it on the beat'), 1: L('Sari, ghemuiește-te, ridică scutul', 'Jump, duck, raise your shield'), 2: L('Fă mișcări diferite și încurcă-l', 'Mix your moves and tangle him up') };
/** The key, and what the body does. */
export const KEYS: Record<Move, readonly string[]> = { left: ['A', '←'], right: ['D', '→'], jump: ['W', '@space'], duck: ['S', '↓'], shield: ['K'], raise: ['E'], slash: ['J', '@click'] };
const T = {
  title: ['Duelul de dans', 'The dance duel'], place: ['Nivelul 3 · Cărăbușul încăpățânat', 'Level 3 · The stubborn Beetle'],
  intro: ['Pe podul spre dealul cu mori stă un Cărăbuș care nu lasă pe nimeni să treacă. Dar burta lui e o tobă, și la o tobă bună nu rezistă nimeni. Repetă-i pașii pe ritm și împinge-l dansând de pe pod!', 'On the bridge to the windmill hill stands a Beetle who lets nobody pass. But his belly is a drum, and nobody can resist a good drum. Repeat his steps on the beat and dance him off the bridge!'],
  loading: ['Cărăbușul își acordează toba…', 'The Beetle is tuning his drum…'], stai: ['Când strigă STAI, nu te mișca deloc!', 'When he shouts FREEZE, do not move at all!'],
  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o parte:', 'Only one part:'],
  'do.step': ['Pas', 'Step'], 'do.jump': ['Săritură', 'Jump'], 'do.duck': ['Ghemuit', 'Duck'], 'do.shield': ['Scut', 'Shield'], 'do.raise': ['Sabia sus', 'Sword up'], 'do.slash': ['Lovitură', 'Strike'],
  'body.step': ['Mută-te într-o parte', 'Move to the side'], 'body.jump': ['Sari', 'Jump'], 'body.duck': ['Ghemuiește-te', 'Duck'], 'body.shield': ['Brațele în X', 'Arms in an X'], 'body.raise': ['Sabia deasupra capului', 'Sword above your head'], 'body.slash': ['Dă cu sabia', 'Swing your sword'],
  'key.space': ['Spațiu', 'Space'], 'key.click': ['Clic', 'Click'], 'story.go': ['Dansăm!', 'Let’s dance!'], 'story.watch': ['Privește', 'Watch'],
  plate: ['Partea {n} din 3', 'Part {n} of 3'], 'hud.bridge': ['Podul e al tău {n} din 100', 'The bridge is yours: {n} of 100'], pause: ['Pauză', 'Pause'],
  'cheer.perfect': ['Perfect!', 'Perfect!'], 'cheer.good': ['Bine!', 'Good!'], 'cheer.tangle': ['L-ai încurcat!', 'Tangled!'], 'cheer.still': ['Statuie!', 'Statue!'],
  'lost.title': ['În fân!', 'Into the hay!'], 'lost.lead': ['Fânul e moale, iar Cărăbușul râde. Uită-te bine la lămpile de pe pod: ele țin minte pașii.', 'The hay is soft and the Beetle is laughing. Watch the lamps on the bridge: they remember the steps.'], 'lost.2': ['Fânul e moale, iar Cărăbușul râde. Fă mișcări cât mai diferite: atunci i se încurcă picioarele!', 'The hay is soft and the Beetle is laughing. Make your moves as different as you can: that tangles his legs!'],
  'lost.here': ['Reiei doar partea aceasta', 'You only replay this part'], 'lost.help': ['Lămpile rămân aprinse mai mult', 'The lamps stay lit longer'], 'lost.go': ['Da, încă un dans!', 'Yes, one more dance!'],
  'won.title': ['Podul e liber!', 'The bridge is free!'], 'won.lead': ['„M-am gândit. Treci. Dar mâine repetăm.” Și ți-a dat coarnele lui de rezervă!', '“I thought about it. You may pass. But tomorrow we practise.” And he gave you his spare horns!'], 'won.go': ['Mai departe!', 'Onwards!'],
  'piece.title': ['Ce picioare iuți!', 'What quick feet!'], 'piece.0': ['Cărăbușul s-a încălzit. Acum vrea cu tot corpul!', 'The Beetle has warmed up. Now he wants the whole body!'], 'piece.1': ['A obosit să tot arate pașii. Acum conduci tu!', 'He is tired of showing the steps. Now you lead!'], 'piece.go': ['Mai departe!', 'Onwards!'],
} satisfies Record<string, [string, string]>;
export type DanceKey = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const dt = (k: DanceKey, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const dx = (x: Text) => nb(x[getLang()]);

export interface Fact { id: 'steps' | 'tangled' | 'still' | 'best' | 'time'; value: string; text: string }
const clock = (x: number) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** At most three things to be proud of; what went wrong is not mentioned. */
export function facts(s: Stats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', out: Fact[] = [], add = (id: Fact['id'], value: string | number, r: string, e: string) => out.push({ id, value: String(value), text: nb(ro ? r : e) });
  const n = s.perfect + s.good; if (n) add('steps', n, n === 1 ? 'Mișcare pe ritm' : 'Mișcări pe ritm', n === 1 ? 'Move on the beat' : 'Moves on the beat');
  if (s.tangled) add('tangled', s.tangled, s.tangled === 1 ? 'Dată l-ai încurcat' : 'Ori l-ai încurcat', s.tangled === 1 ? 'Time you tangled him' : 'Times you tangled him');
  if (s.still && !s.caught) add('still', '', 'Ai stat ca o statuie!', 'You stood like a statue!'); else if (s.best > 5) add('best', s.best, 'Mișcări bune la rând', 'Good moves in a row');
  if (out.length < 3 && s.seconds >= 1) add('time', clock(s.seconds), 'De dans', 'Of dancing');
  return out;
}
