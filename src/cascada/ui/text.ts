/** Every word of the waterfall that the page itself writes (what the crab says comes from the rules, tuning.ts). Romanian first, English second; short, warm, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import type { CascadeStats, Hint, Part, Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
export type Ask = NonNullable<Hint>;
/** The small word beside the picture. No word names a side: what is meant is shown by the line itself. */
export const WORDS: Record<Ask, Text> = { draw: L('Desenează!', 'Draw!'), roof: L('Acoperiș!', 'A roof!'), aside: L('Fugi de clește!', 'Dodge the claw!'), under: L('Sub picioarele lui!', 'Under his feet!'), again: L('Încă una!', 'One more!') };
export const PARTS: Record<Part, Text> = { 0: L('Primele linii', 'The first lines'), 1: L('Cleștele', 'The claw'), 2: L('Toboganul', 'The slide') };
export const GOALS: Record<Part, Text> = { 0: L('Desenează-ți drumul în sus!', 'Draw your way up!'), 1: L('Ferește-te de ce vine din apă!', 'Mind what comes out of the water!'), 2: L('Fă-i crabului un tobogan!', 'Make the crab a slide!') };

const T = {
  title: ['Crabul de smarald', 'The emerald crab'], place: ['Nivelul 2 · Orașul Cascadelor', 'Level 2 · The City of Waterfalls'],
  intro: ['Crabul stă în vârful cascadei și ține în loc roata cea mare, iar orașul a rămas fără lumină. Sabia ta îngheață apa: orice linie desenezi devine o rampă pe care urci.', 'The crab sits on top of the waterfall and holds the great wheel still, so the city has no light. Your sword freezes water: every line you draw becomes a ramp you can climb.'],
  loading: ['Cascada prinde glas…', 'The waterfall is waking…'],
  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar o parte:', 'Only one part:'],
  'do.ramp': ['Rampă: urci pe ea', 'Ramp: you run up it'], 'do.back': ['Și înapoi', 'And back again'], 'do.jet': ['Jet: te aruncă sus', 'Jet: throws you up'], 'do.roof': ['Acoperiș deasupra ta', 'A roof over you'],
  'body.ramp': ['Taie oblic', 'Cut at a slant'], 'body.back': ['Taie oblic, invers', 'The other slant'], 'body.jet': ['Taie drept în sus', 'Cut straight up'], 'body.roof': ['Taie culcat', 'Cut level'],
  'key.space': ['Spațiu', 'Space'], 'key.drag': ['trage cu mouse-ul', 'drag the mouse'], free: ['Sau trage cu mouse-ul: linia iese exact cum o desenezi.', 'Or drag the mouse: the line comes out just as you draw it.'],
  'story.go': ['Hai sus!', 'Up we go!'], 'story.watch': ['Privește', 'Watch'],
  plate: ['Partea {n} din 3', 'Part {n} of 3'], 'hud.height': ['Urcat: {n} din 100', 'Climbed: {n} of 100'], 'hud.wheels': ['Roți aprinse: {n} din {of}', 'Wheels turning: {n} of {of}'], 'hud.needs': ['Rampe legate: {n} din {of}', 'Ramps in a row: {n} of {of}'], pause: ['Pauză', 'Pause'],
  'lost.title': ['Mai încerci?', 'Try again?'], 'lost.0': ['Apa e rece, dar tu ești tare. Cascada te așteaptă!', 'The water is cold, but you are tough. The waterfall is waiting!'], 'lost.1': ['Crabul râde pe înfundate. Arată-i tu lui!', 'The crab is giggling. You show him!'], 'lost.2': ['Roata mai scârțâie. Încă un tobogan și e a ta!', 'The wheel is still creaking. One more slide and it is yours!'],
  'lost.here': ['Reiei doar partea aceasta', 'You only replay this part'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Da, încă o dată!', 'Yes, once more!'],
  'won.title': ['Roata se învârte!', 'The wheel is turning!'], 'won.lead': ['Cascada curge aurie și orașul s-a luminat. Iar crabul ți-a dat un clește: scutul tău cel nou.', 'The waterfall runs golden and the city is bright again. And the crab gave you a claw: your new shield.'], 'won.go': ['Mai departe!', 'Onwards!'],
  'piece.title': ['Ce linii frumoase!', 'What lovely lines!'], 'piece.0': ['Mai sus, apa tulbură bușteni. Și un clește…', 'Higher up, the water brings logs. And a claw…'], 'piece.1': ['Ai ajuns sus! Dar crabul urcă spre roata cea mare.', 'You made it to the top! But the crab is climbing to the great wheel.'], 'piece.go': ['Mai departe!', 'Onwards!'],
} satisfies Record<string, [string, string]>;
export type Key = keyof typeof T;
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const ct = (k: Key, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const fx = (x: Text) => nb(x[getLang()]);

export interface Fact { id: 'wheels' | 'sparks' | 'row' | 'hearts' | 'bonks'; value: string; text: string }
/** Three things to be proud of; what went wrong is not mentioned. */
export function facts(s: CascadeStats): Fact[] {
  const ro = getLang() === 'ro', of = ro ? 'din' : 'of', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) });
  if (s.wheels) add('wheels', `${s.wheels} ${of} ${s.wheelsOf}`, 'Roți puse în mișcare', 'Wheels set turning'); if (s.sparks) add('sparks', `${s.sparks} ${of} ${s.sparksOf}`, 'Scântei de lumină', 'Sparks of light');
  if (!s.heartsLost && !s.retries) add('hearts', '', 'Nicio inimă pierdută!', 'Not a single heart lost!'); else if (s.bestRow > 4) add('row', String(s.bestRow), 'Linii fără oprire', 'Lines without a stop'); else if (s.bonks) add('bonks', String(s.bonks), 'Bușteni în capul crabului', 'Logs on the crab’s head');
  return out;
}
