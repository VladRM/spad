/** Every word the page itself writes about level 1 (what the helper and the robot say comes from the rules). Romanian first, English second; short, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import type { Ask, AtelierStats, Part, Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
export const WORDS: Record<Ask, Text> = { line: L('Pe linie!', 'On the line!'), any: L('Taie!', 'Cut!'), wait: L('Așteaptă…', 'Wait…'), raise: L('Sabia sus!', 'Sword up!') };
export const PARTS: Record<Part, Text> = { 0: L('Banda de lucru', 'The workbench'), 1: L('Banda o ia razna', 'The machine goes wild'), 2: L('S-a trezit!', 'He’s awake!') };
export const GOALS: Record<Part, Text> = { 0: L('Taie pe liniile albe!', 'Cut along the white lines!'), 1: L('Ai grijă pe cine tai!', 'Mind who you cut!'), 2: L('Taie tot ce aruncă!', 'Cut everything he throws!') };
const T = {
  title: ['Prima scânteie', 'The first spark'], place: ['Nivelul 1 · Atelierul lui Șurubel', 'Level 1 · Bolty’s workshop'],
  intro: ['Lumina a dispărut, iar în atelier piesele stau închise în cristal. Taie-le și construiți împreună un prieten. Cum tai, așa rămâne!', 'The light is gone, and in the workshop the parts are locked in crystal. Cut them free and build a friend together. The way you cut is the way he stays!'],
  loading: ['Șurubel dă drumul la mașină…', 'Bolty is starting the machine…'],
  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o parte:', 'Only one part:'],
  'do.line': ['Taie pe linie', 'Cut along the line'], 'do.wait': ['Nu tăia prietenii', 'Don’t cut your friends'], 'do.raise': ['Dă scânteia', 'Give the spark'],
  'key.drag': ['trage cu mouse-ul', 'drag the mouse'], 'key.quick': ['repede, dar strâmb', 'quick but crooked'], 'key.click': ['Clic', 'Click'], 'key.hold': ['ține', 'hold'], 'key.wait': ['așteaptă o clipă', 'wait a moment'], 'body.line': ['Dă cu sabia pe direcția liniei', 'Swing the sword the way the line goes'], 'body.wait': ['Așteaptă o clipă', 'Wait a moment'], 'body.raise': ['Ține sabia sus', 'Hold the sword up'],
  'story.go': ['La treabă!', 'Let’s build!'], 'story.watch': ['Privește', 'Watch'], plate: ['Partea {n} din 3', 'Part {n} of 3'], pause: ['Pauză', 'Pause'],
  'big.breath': ['Dintr-o suflare!', 'In one breath!'], 'big.back': ['Înapoi la tine!', 'Right back at you!'], 'big.clean': ['Drept!', 'Straight!'], 'big.spark': ['Trăiește!', 'He’s alive!'],
  'lost.title': ['Mai încerci?', 'Try again?'], 'lost.lead': ['Robotul abia s-a trezit și vrea să se mai joace. Acum aruncă puțin mai încet!', 'The robot has only just woken up and wants to play some more. This time he throws a little slower!'], 'lost.here': ['Reiei doar partea aceasta', 'You only replay this part'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Da, încă o dată!', 'Yes, once more!'],
  'won.title': ['Robotul tău', 'Your robot'], 'won.3': ['Drept ca o riglă! Șurubel nu-și crede ochilor.', 'Straight as a ruler! Bolty can’t believe his eyes.'], 'won.2': ['Puțin strâmb, exact cum l-ai tăiat. Nu mai e altul ca el!', 'A little crooked, just as you cut him. There is no other like him!'], 'won.1': ['Strâmb, dar al vostru. Și dansează cel mai bine!', 'Crooked, but yours. And he dances best of all!'], 'won.go': ['Mai departe!', 'Onwards!'],
  'piece.title': ['Prinde viață!', 'It’s taking shape!'], 'piece.0': ['Are picioare, burtă și brațe. Îi lipsește capul!', 'He has feet, a belly and arms. Now he needs a head!'], 'piece.1': ['E întreg! Stai… parcă a clipit?', 'He is all there! Wait… did he just blink?'], 'hud.hearts': ['Inimi', 'Hearts'], 'hud.block': ['Linii tăiate: {n} din {of}', 'Lines cut: {n} of {of}'],
} satisfies Record<string, [string, string]>;
export type AtelierKey = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const wt = (k: AtelierKey, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const wx = (x: Text) => nb(x[getLang()]);

export interface Fact { id: 'clean' | 'breath' | 'returned' | 'hearts' | 'snips'; value: string; text: string }
/** At most three, all of them praise; what went wrong is seen on the robot, not written. */
export function facts(s: AtelierStats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', of = ro ? 'din' : 'of', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) }); if (s.clean) add('clean', `${s.clean} ${of} ${s.lines}`, 'Tăieturi drepte', 'Straight cuts'); if (s.breaths) add('breath', String(s.breaths), s.breaths === 1 ? 'Piesă dintr-o suflare' : 'Piese dintr-o suflare', s.breaths === 1 ? 'Part in one breath' : 'Parts in one breath');
  if (s.returned) add('returned', String(s.returned), 'Trimise înapoi la robot', 'Sent back to the robot'); if (out.length < 3 && !s.heartsLost && s.snips) add('hearts', '', 'Nicio inimă pierdută!', 'Not a single heart lost!'); if (out.length < 3 && s.snips) add('snips', String(s.snips), 'Tăiate din zbor', 'Cut in mid-air'); return out.slice(0, 3);
}
