/**
 * Level 4: the feint. The bolt may change its line on the way: watch, do not guess.
 * Written for the right hand. Guards: line 0 = sword up, 90 = flat (tip to the left), 45 = tip up-left, 135 = tip up-right.
 * A feint always ends on line 90 or 45: a sword simply held up covers 0 and 135, so there the trick would teach nothing. Its two
 * guards are a right angle apart, so no pose in between stops both. The first line stays a riddle: 0 and 135 also come honest.
 * Every cut starts where the last guard left the sword: up -> down, up-left -> down-right, up-right -> down-left, flat -> right.
 */
import type { Beat, CutDir, Level } from '../types.ts';

const bolt = (line: number, windup: number): Beat => ({ kind: 'block', attack: 'bolt', line, windup });
/** The bolt shows `line`, then after the share `at` of the windup jumps to `to`. */
const feint = (line: number, to: number, windup: number, at: number): Beat => ({ kind: 'block', attack: 'bolt', line, windup, turn: { line: to, at } });
const cut = (window: number, ...dirs: CutDir[]): Beat => ({ kind: 'cut', dirs, window });
const rest = (ms: number): Beat => ({ kind: 'rest', ms });
const say = (who: 'helper' | 'enemy', ms: number, ro: string, en: string): Beat => ({ kind: 'say', who, text: { ro, en }, ms });

const scorpion: Level = {
  id: 'scorpion', n: 4, arena: 'storm',
  title: { ro: 'Scorpionul electric', en: 'The Electric Scorpion' },
  place: { ro: 'Platforma furtunii', en: 'The Storm Deck' },
  teaches: { ro: 'Fulgerul se poate răzgândi. Urmărește-l până la capăt!', en: 'The bolt can change its mind. Watch it to the very end!' },
  intro: {
    ro: 'Scorpionul electric păzește drumul spre Dragonul Soarelui. Știe multe trucuri, dar nimeni nu-l mai aplaudă.',
    en: 'The Electric Scorpion guards the way to the Sun Dragon. He knows many tricks, but nobody claps for him any more.',
  },
  outro: {
    ro: 'Scorpionul și-a făcut coada nod și râde cu tine. „Dragonul așteaptă musafiri pe podul de bronz”, îți șoptește.',
    en: 'The Scorpion has tied his own tail in a knot, and he laughs with you. “The Dragon is waiting for visitors on the bronze bridge,” he whispers.',
  },
  hearts: 3, blockTol: 26, cutTol: 38, ghost: 'afterMiss',
  phases: [
    // The trick in slow motion, on two different lines, after one bolt that keeps its word.
    { id: 'trick', title: { ro: 'Fulgerul șiret', en: 'The sly bolt' }, beats: [
      say('enemy', 2200, 'Bine ai venit la spectacolul meu!', 'Welcome to my show!'),
      bolt(0, 2400),
      say('helper', 2900, 'Atenție! Acum linia se răsucește pe drum.', 'Careful! This time the line turns on its way.'),
      feint(0, 90, 4000, 0.5),
      feint(135, 45, 3600, 0.5),
      cut(3500, 'down-right'),
    ] },
    // The same first line, honest and not. No rhythm to learn by heart: honest, turn | turn, honest.
    { id: 'maybe', title: { ro: 'Se răzgândește sau nu?', en: 'Will it turn or not?' }, beats: [
      say('enemy', 2400, 'Acum mă răzgândesc… sau poate nu!', 'Now I change my mind… or maybe not!'),
      bolt(0, 2600),
      feint(0, 90, 3000, 0.45),
      cut(3200, 'right'),
      say('helper', 2600, 'Nu ghici! Ține ochii pe linie!', 'Don’t guess. Keep your eyes on the line!'),
      feint(135, 45, 3000, 0.5),
      bolt(135, 2500),
      cut(3200, 'down-left'),
    ] },
    // Three in a row, the turn at another moment each time; then the first two linked cuts.
    { id: 'three', title: { ro: 'Trei la rând', en: 'Three in a row' }, beats: [
      feint(135, 45, 2700, 0.4),
      bolt(0, 2000),
      feint(0, 90, 2900, 0.55),
      cut(3000, 'right', 'left'),
      say('enemy', 2300, 'Stai așa… unde mi-e coada?', 'Hang on… where is my tail?'),
    ] },
    // The same riddle, quicker, and one honest bolt on a line that never came first before. The tail is nearly a knot. The last cuts, right / down-left / right, draw a lightning bolt.
    { id: 'knot', title: { ro: 'Marele truc', en: 'The grand trick' }, beats: [
      bolt(135, 1800),
      feint(135, 45, 2700, 0.5),
      cut(3000, 'down-right'),
      rest(600),
      say('helper', 3100, 'I se înnoadă coada! Fă și tu un fulger cu sabia!', 'His tail is in a tangle! Now cut a bolt of your own!'),
      bolt(45, 1700),
      feint(0, 90, 2700, 0.45),
      cut(3000, 'right', 'down-left', 'right'),
    ] },
  ],
  reward: {
    id: 'scorpionTail', name: { ro: 'Coada scorpionului', en: 'The Scorpion’s tail' },
    does: { ro: 'Îți amintește: întâi privești, apoi miști sabia.', en: 'It reminds you: first look, then move your sword.' },
  },
};
export default scorpion;
