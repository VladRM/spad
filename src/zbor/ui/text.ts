/** Every word of the flight that the page itself writes (what the dragons and the pups say comes from the rules). Romanian first, English second; short, warm, for children from about 8 up. */
import { getLang } from '../../comun/i18n.ts';
import { FLOCK, type Chapter, type FlightStats, type Text } from '../types.ts';

const L = (ro: string, en: string): Text => ({ ro, en });
/** What a hint may ask for. `up` with the body is a jump, `chain` = a slash that has to go across, `strike` = a slash at the jaws round the sun. */
export type Ask = 'left' | 'right' | 'up' | 'jump' | 'down' | 'slash' | 'chain' | 'strike' | 'raise';
/** The small word beside the picture: read in a blink, never shouted. */
export const WORDS: Record<Ask, Text> = {
  left: L('Stânga', 'Left'), right: L('Dreapta', 'Right'), up: L('Sus!', 'Up!'), jump: L('Sari!', 'Jump!'), down: L('Jos!', 'Down!'), slash: L('Taie!', 'Cut!'), chain: L('De-a curmezișul!', 'Cut across!'), strike: L('Lovește!', 'Strike!'), raise: L('Sabia sus!', 'Sword up!'),
};
export const CHAPTERS: Record<Chapter, Text> = { 0: L('Prin oraș', 'Through the city'), 1: L('Urmărirea', 'The chase'), 2: L('Turnul Soarelui', 'The Tower of the Sun') };
export const GOALS: Record<Chapter, Text> = { 0: L('Eliberează puii din colivii!', 'Free the pups from their cages!'), 1: L('Taie cele patru lanțuri!', 'Cut the four chains!'), 2: L('Prinde soarele înaintea Dragonului!', 'Catch the sun before the Dragon does!') };

const T = {
  title: ['Zborul', 'The flight'], place: ['Nivelul 5 · Pe spatele dragonului', 'Level 5 · On the dragon’s back'],
  intro: ['Un dragon tânăr, abia eliberat, te ia în spate. Dragonul cel mare fuge cu soarele, prins într-o plasă cu patru lanțuri. Ajunge-l din urmă și taie-le!', 'A young dragon, just set free, takes you on his back. The great Dragon is flying off with the sun, caught in a net of four chains. Catch up and cut them!'],
  loading: ['Dragonul își întinde aripile…', 'The dragon is stretching his wings…'],

  'menu.keys': ['Joacă de la tastatură', 'Play with the keyboard'], 'menu.camera': ['Cu camera și sabia', 'With camera and sword'], 'menu.watch': ['Privește', 'Watch'], 'menu.colours': ['Culorile sabiei', 'Colours of the sword'], 'menu.only': ['Doar un capitol:', 'Only one chapter:'],

  'do.fly': ['Zbori', 'Fly'], 'do.dive': ['Picaj', 'Dive'], 'do.flap': ['Bate din aripi', 'Beat your wings'], 'do.slash': ['Taie', 'Cut'], 'do.shield': ['Scut', 'Shield'], 'do.raise': ['Rază, când sabia e plină', 'Ray, when the sword is full'],
  'body.fly': ['Mută-te într-o parte', 'Move to the side'], 'body.dive': ['Ghemuiește-te', 'Duck'], 'body.flap': ['Sari', 'Jump'], 'body.slash': ['Dă cu sabia', 'Swing your sword'], 'body.shield': ['Brațele în X', 'Arms in an X'], 'body.raise': ['Sabia sus', 'Sword up'],
  'key.space': ['Spațiu', 'Space'], 'key.click': ['Clic', 'Click'], 'key.hold': ['ține', 'hold'], 'key.drag': ['trage cu mouse-ul', 'drag the mouse'],
  'story.go': ['Zburăm!', 'Let’s fly!'], 'story.watch': ['Privește', 'Watch'], 'story.skip': ['Direct la dragon', 'Straight to the dragon'],

  plate: ['Capitolul {n} din 3', 'Chapter {n} of 3'], 'big.clean': ['Dintr-o lovitură!', 'In one cut!'], 'big.caught': ['Soarele e liber!', 'The sun is free!'],
  'hud.light': ['Lumină în sabie: {n} din 100', 'Light in your sword: {n} of 100'], 'hud.flock': ['Pui care zboară cu tine: {n} din {of}', 'Pups flying with you: {n} of {of}'], 'hud.chains': ['Lanțuri rămase: {n}', 'Chains left: {n}'], 'hud.jaws': ['Lovituri până scapă soarele: {n}', 'Hits until the sun is free: {n}'], pause: ['Pauză', 'Pause'],

  'lost.title': ['Mai încerci?', 'Try again?'],
  'lost.0': ['Dragonul tău și-a tras sufletul și abia așteaptă să zboare din nou.', 'Your dragon has caught his breath and can’t wait to fly again.'],
  'lost.1': ['Soarele e încă în plasă și te așteaptă. Trage aer în piept!', 'The sun is still in the net, waiting for you. Take a deep breath!'],
  'lost.2': ['Soarele n-a ajuns încă la fundul turnului. Îl mai poți prinde!', 'The sun has not reached the bottom of the tower yet. You can still catch it!'],
  'lost.here': ['Reiei doar capitolul acesta', 'You only replay this chapter'], 'lost.hearts': ['Primești toate inimile înapoi', 'You get all your hearts back'], 'lost.go': ['Da, încă o dată!', 'Yes, once more!'],

  'won.title': ['Ai prins soarele!', 'You caught the sun!'], 'won.lead': ['Orașul strălucește din nou. Dar Dragonul te așteaptă pe terasă, foarte supărat…', 'The city is shining again. But the Dragon is waiting on the terrace, and he is very cross…'], 'won.go': ['La Dragon!', 'To the Dragon!'],
  'piece.title': ['Ce zbor frumos!', 'What a lovely flight!'], 'piece.0': ['Ai trecut prin oraș. Acum, după soare!', 'You made it through the city. Now, after the sun!'], 'piece.1': ['Lanțurile s-au rupt și soarele cade în turnul cu ceas. Repede, după el!', 'The chains are broken and the sun is falling into the clock tower. Quick, after it!'], 'piece.go': ['Mai departe!', 'Onwards!'],
} satisfies Record<string, [string, string]>;

export type FlightKey = keyof typeof T;
/** Words like „de-a” are not broken at the hyphen. */
const nb = (s: string) => s.replace(/(\p{L})-(?=\p{L})/gu, '$1\u2011');
export const ft = (k: FlightKey, v: Record<string, string | number> = {}): string => nb(T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? '')));
export const fx = (x: Text) => nb(x[getLang()]);

// ───────────────────────── the card at the end
export interface Fact { id: 'pups' | 'sparks' | 'hearts' | 'returned' | 'chains' | 'time'; /** big on the card, '' = only a picture */ value: string; text: string }
const clock = (x: number) => { const s = Math.round(x); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** At most three: his friends, the light, one more thing to be proud of. Nothing is ever judged: what went wrong is not mentioned. */
export function facts(s: FlightStats, lang = getLang()): Fact[] {
  const ro = lang === 'ro', of = ro ? 'din' : 'of', out: Fact[] = [], add = (id: Fact['id'], value: string, r: string, e: string) => out.push({ id, value, text: nb(ro ? r : e) });
  if (s.freed) add('pups', String(s.freed), s.freed === 1 ? 'Pui eliberat' : s.freed >= FLOCK ? 'Pui eliberați: un stol întreg!' : 'Pui eliberați', s.freed === 1 ? 'Pup set free' : s.freed >= FLOCK ? 'Pups set free: a whole flock!' : 'Pups set free');
  if (s.sparks) add('sparks', s.sparksOf ? `${s.sparks} ${of} ${s.sparksOf}` : String(s.sparks), 'Scântei de lumină', 'Sparks of light');
  if (!s.heartsLost && !s.retries) add('hearts', '', 'Nicio inimă pierdută!', 'Not a single heart lost!');
  else if (s.returned) add('returned', String(s.returned), s.returned === 1 ? 'Minge de foc trimisă înapoi' : 'Mingi de foc trimise înapoi', s.returned === 1 ? 'Fireball sent back' : 'Fireballs sent back');
  else if (s.chains) add('chains', String(s.chains), s.chains === 1 ? 'Lanț tăiat' : 'Lanțuri tăiate', s.chains === 1 ? 'Chain cut' : 'Chains cut');
  if (out.length < 3 && s.seconds >= 1) add('time', clock(s.seconds), 'În aer', 'In the air');
  return out;
}
