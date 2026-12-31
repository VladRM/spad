/** Every word of the action level that the page itself writes (what the fighters say comes from the fight). Romanian first, English second. */
import { getLang } from '../../comun/i18n.ts';
import type { SolarView, Text } from '../types.ts';

type Stats = SolarView['stats'];

const T = {
  title: ['Dragonul Soarelui', 'The Sun Dragon'],
  place: ['Nivelul 5 · Terasa Soarelui', 'Level 5 · The Sun Terrace'],
  boss: ['Dragonul Soarelui', 'The Sun Dragon'],
  intro: ['Ferește-te, fugi pe lângă el și lovește-i sorii de pe umeri! Ține scutul în focul lui și sabia ta ia foc.', 'Dodge, dash around him and hit the suns on his shoulders! Hold your shield in his fire and your sword catches fire.'],
  outro: ['Dragonul își strânge aripile și îți face loc lângă el, la soare. „Data viitoare zburăm împreună”, îți spune.', 'The Dragon folds his wings and makes room for you in the sun. “Next time we fly together,” he says.'],

  'phase.0': ['Dragonul se trezește', 'The Dragon wakes up'],
  'phase.1': ['Pe aripi', 'On the wing'],
  'phase.2': ['Ploaia de sori', 'The rain of suns'],

  'move.step': ['Pas', 'Step'],
  'move.jump': ['Sari', 'Jump'],
  'move.duck': ['Ghemuiește-te', 'Duck'],
  'move.shield': ['X = scut', 'X = shield'],
  'move.slash': ['Taie', 'Slash'],
  'move.epic': ['Sabia sus = atac epic', 'Sword up = epic strike'],
  'key.space': ['Spațiu', 'Space'],
  'key.click': ['Clic', 'Click'],
  'key.right': ['Clic dreapta', 'Right click'],
  'key.or': ['sau', 'or'],

  'story.go': ['La luptă!', 'Let’s fight!'],
  'story.watch': ['Privește lupta', 'Watch the fight'],
  'story.stand': ['Stai la 2–3 metri de ecran. Ai loc și în stânga, și în dreapta?', 'Stand 2–3 metres from the screen. Is there room on your left and on your right?'],

  'hint.left': ['Stânga!', 'Left!'],
  'hint.right': ['Dreapta!', 'Right!'],
  'hint.side': ['Fugi!', 'Dodge!'],
  'hint.jump': ['Sari!', 'Jump!'],
  'hint.duck': ['Jos!', 'Duck!'],
  'hint.shield': ['Scut!', 'Shield!'],
  'hint.epic': ['Sabia sus!', 'Sword up!'],
  'hint.finish': ['Sabia sus!', 'Sword up!'],
  'hint.slash': ['Lovește!', 'Strike!'],

  'big.perfect': ['PERFECT!', 'PERFECT!'],
  'big.reflect': ['Scut perfect!', 'Perfect shield!'],
  'big.battery': ['Un soare spart!', 'A sun is broken!'],
  'big.core': ['Inima s-a stins!', 'The heart is out!'],
  'big.epic': ['Atac epic!', 'Epic strike!'],
  'big.dizzy': ['E amețit!', 'He’s dizzy!'],
  'big.parry': ['Contra!', 'Parried!'],
  'big.ignite': ['Sabie de foc!', 'Sword of fire!'],
  'big.final': ['Ultima lovitură!', 'The final blow!'],
  'big.won': ['Ai învins dragonul!', 'You beat the dragon!'],

  combo: ['la rând', 'in a row'],
  'epic.ready': ['Sabia sus!', 'Sword up!'],
  'epic.label': ['Atac epic: {n}%', 'Epic strike: {n}%'],
  'boss.label': ['Energia dragonului: {n}%', 'The dragon’s energy: {n}%'],
  user: ['Pauză', 'Paused'],

  'rank.3': ['Stăpânul Soarelui', 'Master of the Sun'],
  'rank.2': ['Cavaler de foc', 'Fire Knight'],
  'rank.1': ['Cavaler curajos', 'Brave Knight'],
  'won.over': ['Dragonul s-a predat!', 'The Dragon gives up!'],
  'lost.title': ['Aproape l-ai avut!', 'You almost had him!'],
  'lost.sub.0': ['Trage aer în piept. El e mare, iar tu ești iute!', 'Take a deep breath. He is big, and you are quick!'],
  'lost.sub.1': ['Un soare e deja spart și așa rămâne. Continui de aici, cu toate inimile!', 'One sun is already broken, and it stays broken. Go on from here, with all your hearts!'],
  'lost.sub.2': ['Ambii sori de pe umeri sunt sparți! A mai rămas doar cel din piept, iar tu ai din nou toate inimile.', 'Both suns on his shoulders are broken! Only the one in his chest is left, and you have all your hearts again.'],
  'lost.go': ['Încă o rundă!', 'One more round!'],

  'menu.keys': ['Joacă', 'Play'],
  'menu.camera': ['Joacă la cameră', 'Play with the camera'],
  'menu.watch': ['Privește lupta', 'Watch the fight'],
  'menu.colours': ['Culorile sabiei', 'Colours of the sword'],
  'menu.loading': ['Dragonul se trezește…', 'The Dragon is waking up…'],
  'pause.go': ['Continuă', 'Go on'],
  'pause.again': ['De la început', 'From the start'],
} satisfies Record<string, [string, string]>;

export const ALL: Record<string, [string, string]> = T;
export type SolarKey = keyof typeof T;
export function at(k: SolarKey, v: Record<string, string | number> = {}): string {
  return nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
}
export const ax = (x: Text) => nb(x[getLang()]);
/** The same pair for whoever wants a Text (title of the level, ...). */
export const both = (k: SolarKey): Text => ({ ro: T[k][0], en: T[k][1] });
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');

// ───────────────────────── the proud facts of the win card
/** "o dată", "de 12 ori", "de 20 de ori" / "once", "12 times". */
export function times(n: number, lang = getLang()): string {
  if (lang === 'en') return n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
  const r = n % 100;
  return n === 1 ? 'o dată' : n > 0 && r >= 1 && r <= 19 ? `de ${n} ori` : `de ${n} de ori`;
}
const clock = (x: number) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export interface Fact { id: 'jumps' | 'ducks' | 'dashes' | 'best' | 'perfect' | 'reflected' | 'hearts' | 'epics' | 'time'; /** big on the card */ value: string; text: string }
/** Three things to be proud of: the best of the skill, always one about the body, and the time if there is nothing better. */
export function facts(s: Stats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', f = (id: Fact['id'], value: string | number, r: string, e: string): Fact => ({ id, value: String(value), text: nb(ro ? r : e) });
  const body = ([['jumps', s.jumps], ['ducks', s.ducks], ['dashes', s.dashes]] as const).reduce((a, b) => (b[1] > a[1] ? b : a)), n = body[1], t = times(n, lang), out: Fact[] = [];
  if (s.heartsLost === 0 && s.retries === 0) out.push(f('hearts', '0', 'Nu te-a atins nici măcar o dată!', 'He never touched you, not even once!'));
  if (s.perfect > 0) out.push(f('perfect', s.perfect, s.perfect === 1 ? 'O eschivă perfectă, în ultima clipă!' : 'Eschive perfecte, în ultima clipă!', s.perfect === 1 ? 'One perfect dodge, at the very last moment!' : 'Perfect dodges, at the very last moment!'));
  if (s.best >= 3) out.push(f('best', s.best, 'Lovituri una după alta!', 'Hits in a row!'));
  if (s.reflected > 0) out.push(f('reflected', s.reflected, s.reflected === 1 ? 'I-ai întors focul înapoi!' : 'I-ai întors sorii înapoi!', s.reflected === 1 ? 'You sent his fire right back!' : 'You sent his fire right back, again and again!'));
  if (s.epics > 0) out.push(f('epics', s.epics, s.epics === 1 ? 'Un atac epic!' : 'Atacuri epice!', s.epics === 1 ? 'One epic strike!' : 'Epic strikes!'));
  out.push(f('time', clock(s.seconds), 'Atât a ținut lupta!', 'That is how long the fight lasted!'));
  out.length = Math.min(out.length, n > 0 ? 2 : 3);
  if (n > 0) out.push(body[0] === 'jumps' ? f('jumps', n, `Ai sărit ${t}!`, `You jumped ${t}!`) : body[0] === 'ducks' ? f('ducks', n, `Te-ai ghemuit ${t}!`, `You ducked ${t}!`) : f('dashes', n, `Ai țâșnit în lateral ${t}!`, `You dashed aside ${t}!`));
  return out;
}
/** Winning is always one star. Speed never counts. */
export function solarStars(s: Stats): 1 | 2 | 3 {
  return s.retries === 0 && s.heartsLost <= 2 ? 3 : s.retries <= 1 && s.heartsLost <= 8 ? 2 : 1;
}
