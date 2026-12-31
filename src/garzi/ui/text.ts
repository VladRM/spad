/** Every word of the duels that the page itself writes (the lines of the guards come from the fight). Romanian first, English second. Names: look.ts. */
import { getLang } from '../../comun/i18n.ts';
import { NAMES } from '../look.ts';
import type { GuardStats, Kind, Text } from '../types.ts';

const T = {
  title: ['Gărzile Scorpionului', 'The Scorpion’s Guards'],
  place: ['Drumul spre Scorpion', 'The road to the Scorpion'],
  intro: ['Întâi te ferești, apoi lovești imediat!', 'First get out of the way, then strike at once!'],

  'do.jump': ['Sari', 'Jump'], 'then.jump': ['Lovești de sus', 'Strike from above'],
  'do.duck': ['Ghemuiește-te', 'Duck'], 'then.duck': ['Lovești la picioare', 'Strike his legs'],
  'do.side': ['Fă un pas', 'Step aside'], 'then.side': ['Lovești din lateral', 'Strike his side'],
  'do.shield': ['Brațele în X', 'Arms in an X'], 'do.shieldKeys': ['Scut', 'Shield'], 'then.shield': ['Săgeata se întoarce', 'The arrow flies back'],
  'do.special': ['Strânge 3 lumini', 'Collect 3 lights'], 'then.special': ['Sabia sus, apoi jos!', 'Sword up, then down!'],
  'key.space': ['Spațiu', 'Space'], 'key.click': ['Clic', 'Click'], 'key.hold': ['ține, apoi lasă', 'hold, then let go'],
  'story.go': ['La luptă!', 'Let’s fight!'], 'story.watch': ['Privește lupta', 'Watch the fight'], 'story.boss': ['Direct la Scorpion', 'Straight to the Scorpion'],
  'menu.colours': ['Culorile sabiei', 'Sword colours'],
  'story.stand': ['Stai la 2–3 metri de ecran. Ai loc și în stânga, și în dreapta?', 'Stand 2–3 metres from the screen. Is there room on your left and on your right?'],

  'hint.jump': ['SARI!', 'JUMP!'], 'hint.duck': ['JOS!', 'DUCK!'], 'hint.side': ['PAS!', 'STEP!'], 'hint.shield': ['SCUT!', 'SHIELD!'],
  'hint.strike': ['LOVEȘTE!', 'STRIKE!'], 'hint.special': ['SABIA SUS!', 'SWORD UP!'], 'hint.down': ['LOVEȘTE!', 'STRIKE!'],

  'big.perfect': ['Perfect!', 'Perfect!'], 'big.friend': ['Hopa! Între ei!', 'Oops! Own goal!'], 'big.beaten': ['Învins!', 'Beaten!'], 'big.won': ['Drum liber!', 'All clear!'],
  special: ['SPECIAL!', 'SPECIAL!'],
  'chain.2': ['Bravo!', 'Nice!'], 'chain.3': ['Ce serie!', 'On fire!'], 'chain.4': ['Legendar!', 'Legendary!'],

  'plate.n': ['Garda {n} din 4', 'Guard {n} of 4'], 'plate.last': ['Ultima poartă', 'The last gate'],
  'joke.0': ['paznicul porții', 'keeper of the gate'], 'joke.1': ['campion la bătut cuie', 'champion nail-banger'], 'joke.2': ['cântă fals, trage drept', 'sings badly, shoots well'],
  'name.3': ['Doi odată!', 'Two at once!'], 'joke.3': ['mai mult se încurcă', 'mostly in each other’s way'],

  'hud.energy': ['{who}: plăci de armură {n} din 3', '{who}: armour plates {n} of 3'], 'hud.charge': ['Lumini pentru atacul special: {n} din 3', 'Lights for the special strike: {n} of 3'],
  pause: ['Pauză', 'Paused'],

  'lost.title': ['Încă o dată!', 'One more time!'], 'lost.title3': ['Încă o dată!', 'One more time!'],
  'lost.0': ['Felinarul se laudă că i-a crescut flacăra. Trage aer în piept și arată-i!', 'The Lantern is bragging that his flame has grown. Take a deep breath and show him!'],
  'lost.1': ['Cărăbușul își caută ciocanul. Trage aer în piept!', 'The Beetle is looking for his hammer. Take a deep breath!'],
  'lost.2': ['Greierele și-a rupt o coardă. Trage aer în piept!', 'The Cricket has snapped a string. Take a deep breath!'],
  'lost.3': ['Cei doi încă se ceartă cine a nimerit. Trage aer în piept!', 'Those two are still arguing about who hit you. Take a deep breath!'],
  'lost.armour': ['Ce armură spargi rămâne spartă', 'The armour you break stays broken'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'],
  'lost.go': ['Încă o rundă!', 'One more round!'],

  'won.over': ['Gărzile s-au dat bătute!', 'The guards give up!'], 'won.title': ['Drumul e liber!', 'The road is clear!'],
  'won.lead': ['Felinarul îți luminează poarta, Cărăbușul te aplaudă, iar Greierele cântă deja despre tine.', 'The Lantern lights up the gate for you, the Beetle claps, and the Cricket is already singing about you.'],
  'won.go': ['Spre Scorpion!', 'To the Scorpion!'],
} satisfies Record<string, [string, string]>;

export type GuardsKey = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export function gt(k: GuardsKey, v: Record<string, string | number> = {}): string {
  return nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
}
export const gx = (x: Text) => nb(x[getLang()]);
export const named = (k: Kind) => NAMES[k][getLang()];
export const ALL = T;

// ───────────────────────── who may speak
/** Everything over the fight that is words and not a gauge, the most important first. */
export const WORDS = ['danger', 'strike', 'praise', 'title', 'say', 'special', 'chain'] as const;
export type Word = (typeof WORDS)[number];
export const bit = (w: Word) => 1 << WORDS.indexOf(w);
/** At most two at once: of the wanted ones (a sum of bits) the two that matter most. */
export function pick(want: number): number {
  let out = 0, n = 0;
  for (let i = 0; i < WORDS.length && n < 2; i++) if (want & 1 << i) { out |= 1 << i; n++; }
  return out;
}
/** The look of a chain: 0 = none yet, 1 from two links, then 4, 7 and 10. */
export const tier = (n: number): 0 | 1 | 2 | 3 | 4 => (n < 2 ? 0 : n < 4 ? 1 : n < 7 ? 2 : n < 10 ? 3 : 4);

// ───────────────────────── the card at the end
export interface Fact { id: 'hearts' | 'friends' | 'best' | 'perfect' | 'specials' | 'links' | 'time'; /** big on the card */ value: string; text: string }
const clock = (x: number) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Three things to be proud of. */
export function facts(s: GuardStats, lang = getLang()): Fact[] {
  const out: Fact[] = [], add = (id: Fact['id'], value: string | number, ro: string, en: string) => { if (out.length < 3) out.push({ id, value: String(value), text: nb(lang === 'ro' ? ro : en) }); };
  if (!s.heartsLost && !s.retries) add('hearts', 0, 'Nu te-au atins nici măcar o dată!', 'They never touched you, not even once!');
  if (s.best >= 3) add('best', `×${s.best}`, 'Cel mai lung lanț de lovituri', 'Your longest chain of blows');
  if (s.friends) add('friends', s.friends, s.friends === 1 ? 'Lovitură între ei. Hopa!' : 'Lovituri între ei. Hopa!', s.friends === 1 ? 'Time they hit each other. Oops!' : 'Times they hit each other. Oops!');
  if (s.perfect) add('perfect', s.perfect, s.perfect === 1 ? 'Ferire perfectă, în ultima clipă' : 'Feriri perfecte, în ultima clipă', s.perfect === 1 ? 'Perfect dodge, at the very last moment' : 'Perfect dodges, at the very last moment');
  if (s.specials) add('specials', s.specials, s.specials === 1 ? 'Atac special' : 'Atacuri speciale', s.specials === 1 ? 'Special strike' : 'Special strikes');
  add('time', clock(s.seconds), 'Atât au rezistat gărzile', 'That is how long the guards lasted');
  if (s.links) add('links', s.links, s.links === 1 ? 'Ferire urmată de lovitură' : 'Feriri urmate de lovitură', s.links === 1 ? 'Dodge followed by a blow' : 'Dodges followed by a blow');
  return out;
}
/** Winning is always one star. Speed never counts. */
export const guardStars = (s: GuardStats): 1 | 2 | 3 => (s.retries === 0 && s.heartsLost <= 5 ? 3 : s.retries <= 2 && s.heartsLost <= 14 ? 2 : 1);
