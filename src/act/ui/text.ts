/** Every word of the action level that the page itself writes (what the fighters say comes from the fight). Romanian first, English second. */
import { getLang } from '../../comun/i18n.ts';
import type { ActStats, Text } from '../types.ts';

const T = {
  title: ['Furtuna scorpionului', 'The Scorpion’s Storm'],
  place: ['Nivelul 4 · Platforma furtunii', 'Level 4 · The Storm Deck'],
  boss: ['Scorpionul electric', 'The Electric Scorpion'],
  intro: ['Din față e tot numai armură. Fă-l să greșească, fugi pe lângă el și lovește-i bateriile!', 'From the front he is all armour. Trick him into a miss, dash around him and hit his batteries!'],
  outro: ['Scorpionul și-a făcut coada fundă și îți face cu ochiul. „Dragonul tot întreabă de tine”, îți șoptește.', 'The Scorpion has tied his tail in a bow, and he winks at you. “The Dragon keeps asking about you,” he whispers.'],

  'phase.0': ['Furtuna se trezește', 'The storm wakes up'],
  'phase.1': ['Scurtcircuit', 'Short circuit'],
  'phase.2': ['Suprasarcină', 'Overload'],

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
  'big.battery': ['Baterie spartă!', 'Battery popped!'],
  'big.core': ['Miezul s-a stins!', 'The core is out!'],
  'big.epic': ['Atac epic!', 'Epic strike!'],
  'big.dizzy': ['E amețit!', 'He’s dizzy!'],
  'big.stand': ['Marea furtună!', 'The big storm!'],
  'big.final': ['Ultima lovitură!', 'The final blow!'],
  'big.won': ['Ai învins furtuna!', 'You beat the storm!'],

  combo: ['la rând', 'in a row'],
  'epic.ready': ['Sabia sus!', 'Sword up!'],
  'epic.label': ['Atac epic: {n}%', 'Epic strike: {n}%'],
  'boss.label': ['Energia scorpionului: {n}%', 'The scorpion’s energy: {n}%'],
  user: ['Pauză', 'Paused'],

  'rank.3': ['Stăpânul furtunii', 'Master of the Storm'],
  'rank.2': ['Cavaler-fulger', 'Lightning Knight'],
  'rank.1': ['Cavaler curajos', 'Brave Knight'],
  'won.over': ['Scorpionul s-a predat!', 'The Scorpion gives up!'],
  'lost.title': ['Aproape l-ai avut!', 'You almost had him!'],
  'lost.sub.0': ['Trage aer în piept. El tot încet se întoarce, iar tu ești iute!', 'Take a deep breath. He still turns slowly, and you are quick!'],
  'lost.sub.1': ['O baterie e deja spartă și așa rămâne. Continui de aici, cu toate inimile!', 'One battery is already popped, and it stays popped. Go on from here, with all your hearts!'],
  'lost.sub.2': ['Ambele baterii sunt praf! A mai rămas doar miezul, iar tu ai din nou toate inimile.', 'Both batteries are done for! Only the core is left, and you have all your hearts again.'],
  'lost.go': ['Încă o rundă!', 'One more round!'],

  'stance.title': ['Intră în contur', 'Step into the outline'],
  'stance.nobody': ['Nu te văd. Vino în fața camerei!', 'I can’t see you. Step in front of the camera!'],
  'stance.center': ['Vino mai spre mijloc.', 'Come closer to the middle.'],
  'stance.closer': ['Ești cam departe. Fă un pas în față.', 'You are a bit far away. Take one step forward.'],
  'stance.back': ['Fă un pas înapoi, să te văd până la genunchi.', 'Take a step back, so I can see you down to your knees.'],
  'stance.still': ['Aproape! Stai drept și nemișcat.', 'Almost! Stand tall and still.'],
  'stance.ok': ['Perfect! Nu te mișca…', 'Perfect! Hold still…'],
  'stance.seen': ['Te văd!', 'I see you!'],
  'stance.try': ['Încearcă mișcările', 'Try the moves'],
  'stance.trySub': ['Fiecare se aprinde când\u00a0o\u00a0faci.', 'Each one lights up when you\u00a0do\u00a0it.'],
  'stance.own': ['Arată-mi cum te miști', 'Show me how you move'],
  'stance.ownSub': ['Fiecare mișcare de două ori, în\u00a0felul\u00a0tău.', 'Each move twice, your\u00a0own\u00a0way.'],
  'stance.known': ['Gata, te cunosc!', 'Got it, I know you now!'],
  'stance.x': ['Mâinile mai sus, ca\u00a0un\u00a0X\u00a0mare!', 'Hands higher, like a\u00a0big\u00a0X!'],
  'stance.soon': ['Începem!', 'Here we go!'],
  'stance.all': ['Le știi pe toate!', 'You know them all!'],
  'step.place': ['Locul tău', 'Your place'],
  'step.moves': ['Mișcările', 'The moves'],
  'step.fight': ['Lupta', 'The fight'],
  'try.side': ['Fă un pas mare într-o parte!', 'Take one big step to the side!'],
  'own.side': ['Fă un pas într-o parte, apoi înapoi!', 'Step to the side, then back!'],
  'own.slash': ['Taie cu sabia!', 'Cut with your sword!'],
  'try.jump': ['Sari în sus!', 'Jump up!'],
  'try.duck': ['Lasă-te jos, apoi ridică-te!', 'Go down low, then stand up!'],
  'try.shield': ['Încrucișează brațele la piept!', 'Cross your arms at your chest!'],
  'try.slash': ['Taie o dată cu sabia!', 'Cut once with your sword!'],
  'try.epic': ['Ridică sabia deasupra capului!', 'Raise your sword over your head!'],
} satisfies Record<string, [string, string]>;

export type ActKey = keyof typeof T;
export function at(k: ActKey, v: Record<string, string | number> = {}): string {
  return nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
}
export const ax = (x: Text) => nb(x[getLang()]);
/** The same pair for whoever wants a Text (title of the level, ...). */
export const both = (k: ActKey): Text => ({ ro: T[k][0], en: T[k][1] });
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
export function facts(s: ActStats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', f = (id: Fact['id'], value: string | number, r: string, e: string): Fact => ({ id, value: String(value), text: nb(ro ? r : e) });
  const body = ([['jumps', s.jumps], ['ducks', s.ducks], ['dashes', s.dashes]] as const).reduce((a, b) => (b[1] > a[1] ? b : a)), n = body[1], t = times(n, lang), out: Fact[] = [];
  if (s.heartsLost === 0 && s.retries === 0) out.push(f('hearts', '0', 'Nu te-a atins nici măcar o dată!', 'He never touched you, not even once!'));
  if (s.perfect > 0) out.push(f('perfect', s.perfect, s.perfect === 1 ? 'O eschivă perfectă, în ultima clipă!' : 'Eschive perfecte, în ultima clipă!', s.perfect === 1 ? 'One perfect dodge, at the very last moment!' : 'Perfect dodges, at the very last moment!'));
  if (s.best >= 3) out.push(f('best', s.best, 'Lovituri una după alta!', 'Hits in a row!'));
  if (s.reflected > 0) out.push(f('reflected', s.reflected, s.reflected === 1 ? 'I-ai întors fulgerul înapoi!' : 'I-ai întors fulgerele înapoi!', s.reflected === 1 ? 'You sent his lightning right back!' : 'You sent his lightning right back, again and again!'));
  if (s.epics > 0) out.push(f('epics', s.epics, s.epics === 1 ? 'Un atac epic!' : 'Atacuri epice!', s.epics === 1 ? 'One epic strike!' : 'Epic strikes!'));
  out.push(f('time', clock(s.seconds), 'Atât a ținut furtuna!', 'That is how long the storm lasted!'));
  out.length = Math.min(out.length, n > 0 ? 2 : 3);
  if (n > 0) out.push(body[0] === 'jumps' ? f('jumps', n, `Ai sărit ${t}!`, `You jumped ${t}!`) : body[0] === 'ducks' ? f('ducks', n, `Te-ai ghemuit ${t}!`, `You ducked ${t}!`) : f('dashes', n, `Ai țâșnit în lateral ${t}!`, `You dashed aside ${t}!`));
  return out;
}
/** Winning is always one star. Speed never counts. */
export function actStars(s: ActStats): 1 | 2 | 3 {
  return s.retries === 0 && s.heartsLost <= 2 ? 3 : s.retries <= 1 && s.heartsLost <= 8 ? 2 : 1;
}
