/** Every word of the eclipse that the page itself writes (what the dragon and the pups say comes from the rules). Romanian first, English second; short, playful, warm, for children of about 8. Sibling of src/zbor/ui/text.ts. */
import { getLang } from '../../comun/i18n.ts';
import type { Act, EclipseView, Stats, Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
export type Ask = NonNullable<EclipseView['hint']>;
/** The small word beside the picture: with keys and mouse, and with a body before the camera. */
export const WORDS: Record<Ask, { keys: Text; body: Text }> = {
  aim: { keys: L('Ține raza pe el', 'Keep the beam on him'), body: L('Ține raza pe el', 'Keep the beam on him') },
  mirror: { keys: L('Raza în oglindă', 'Beam on the mirror'), body: L('Sabia spre oglindă', 'Point at the mirror') },
  slash: { keys: L('Lovește cu sabia!', 'Swing your sword!'), body: L('Dă cu sabia!', 'Swing your sword!') },
  sweep: { keys: L('Mătură umbrele!', 'Sweep the shadows!'), body: L('Mătură umbrele!', 'Sweep the shadows!') },
  eyes: { keys: L('Caută-i ochii!', 'Find his eyes!'), body: L('Caută-i ochii!', 'Find his eyes!') },
  shield: { keys: L('Scut!', 'Shield!'), body: L('Brațele în X!', 'Arms in an X!') },
  raise: { keys: L('Sabia sus!', 'Sword up!'), body: L('Sabia sus!', 'Sword up!') },
  left: { keys: L('La stânga', 'Go left'), body: L('Pas la stânga', 'Step left') },
  right: { keys: L('La dreapta', 'Go right'), body: L('Pas la dreapta', 'Step right') },
};
export const ACTS: Record<Act, Text> = { 0: L('Prima lumină', 'First light'), 1: L('Oglinzile', 'The mirrors'), 2: L('Bezna', 'The dark'), 3: L('Răsăritul', 'Sunrise') };
export const GOALS: Record<Act, Text> = { 0: L('Colorează-l cu raza!', 'Paint him with your beam!'), 1: L('Trimite raza din oglinzi!', 'Send the beam by the mirrors!'), 2: L('Caută-i ochii în întuneric!', 'Find his eyes in the dark!'), 3: L('Adu soarele înapoi!', 'Bring the sun back!') };

const T = {
  title: ['Eclipsa', 'The eclipse'], place: ['Nivelul 5 · Turnul în noapte', 'Level 5 · The tower at night'],
  intro: ['Dragonul a suflat noapte peste soare. În sabia ta e ultima lumină: pictează-l înapoi în culori!', 'The Dragon has blown night over the sun. Your sword holds the last light: paint him back into colour!'],
  loading: ['Aprindem sabia…', 'Lighting the sword…'],

  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o parte:', 'Only one part:'],

  'do.move': ['Zbori', 'Fly'], 'do.aim': ['Luminează', 'Shine'], 'do.slash': ['Lovește', 'Swing'], 'do.shield': ['Scut', 'Shield'], 'do.raise': ['Sabia sus', 'Sword up'],
  'body.move': ['Mută-te încet', 'Move around'], 'body.aim': ['Îndreaptă sabia', 'Point your sword'], 'body.slash': ['Dă cu sabia', 'Swing your sword'], 'body.shield': ['Brațele în X', 'Arms in an X'], 'body.raise': ['Sabia sus', 'Sword up'],
  'key.space': ['Spațiu', 'Space'], 'key.click': ['Clic', 'Click'], 'key.hold': ['ține', 'hold'], 'key.mouse': ['Mouse', 'Mouse'],
  'story.go': ['La lumină!', 'Into the light!'], 'story.watch': ['Privește', 'Watch'],

  plate: ['Partea {n} din 4', 'Part {n} of 4'], pause: ['Pauză', 'Pause'],
  'hud.flock': ['Pui care sunt cu tine: {n} din {of}', 'Pups with you: {n} of {of}'],

  'lost.title': ['Aproape!', 'So close!'], 'lost.0': ['Dragonul abia a prins puțină culoare.', 'The Dragon has only a touch of colour.'], 'lost.1': ['Se văd deja primele lui culori!', 'His first colours are showing!'],
  'lost.2': ['Dragonul e pe jumătate colorat!', 'The Dragon is half painted!'], 'lost.3': ['Mai mult de jumătate din el strălucește!', 'More than half of him is shining!'], 'lost.4': ['Mai era foarte puțin!', 'Only a tiny bit was left!'],
  'lost.here': ['Reiei doar partea aceasta, cu toate inimile.', 'You only replay this part, with all your hearts.'], 'lost.go': ['Încă o dată!', 'Once more!'],

  'won.title': ['Răsare soarele!', 'The sun is up!'], 'won.lead': ['Dragonul e iar roșu și auriu. Și își cere scuze!', 'The Dragon is red and gold again. And he says he is sorry!'],
  'part.title': ['Ce lumină frumoasă!', 'What lovely light!'], 'part.lead': ['Ai terminat partea aceasta.', 'You finished this part.'], 'won.go': ['La hartă', 'To the map'],
} satisfies Record<string, [string, string]>;

export type EclipseKey = keyof typeof T;
/** Words like „de-a” are not broken at the hyphen. */
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const ft = (k: EclipseKey, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const fx = (x: Text) => nb(x[getLang()]);

// ───────────────────────── the cards at the end
/** What the lost card says about how far he came: 0..4 from `dragon.lit`. No numbers: the half painted dragon behind the card shows the rest. */
export const howFar = (lit: number): EclipseKey => (['lost.0', 'lost.1', 'lost.2', 'lost.3', 'lost.4'] as const)[lit < 0.12 ? 0 : lit < 0.38 ? 1 : lit < 0.62 ? 2 : lit < 0.85 ? 3 : 4];
export interface Fact { id: 'time' | 'shades' | 'clashes' | 'hearts'; value: string; text: string }
const clock = (x: number) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Seconds, shadows swept, clashes won, hearts kept; what is zero is not mentioned. */
export function facts(s: Stats, hearts: number, lang = getLang()): Fact[] {
  const ro = lang === 'ro', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) });
  if (s.seconds >= 1) add('time', clock(s.seconds), 'Timpul luptei', 'Time of the fight');
  if (s.shades) add('shades', String(s.shades), s.shades === 1 ? 'Umbră măturată' : 'Umbre măturate', s.shades === 1 ? 'Shadow swept away' : 'Shadows swept away');
  if (s.clashes) add('clashes', String(s.clashes), s.clashes === 1 ? 'Rază câștigată' : 'Raze câștigate', s.clashes === 1 ? 'Clash won' : 'Clashes won');
  if (hearts) add('hearts', String(hearts), hearts === 1 ? 'Inimă păstrată' : 'Inimi păstrate', hearts === 1 ? 'Heart kept' : 'Hearts kept');
  return out;
}
