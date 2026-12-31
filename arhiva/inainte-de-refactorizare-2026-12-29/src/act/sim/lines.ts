/** What is said during the fight, each line once at most. Short, warm, never in the way. No "left" or "right": nobody has time to think about it. */
import type { Text } from '../types.ts';
export type LineId = 'hello' | 'stuck' | 'armour' | 'hurt' | 'low' | 'reflect' | 'wall' | 'epicReady' | 'epic' | 'break1' | 'break2' | 'retry' | 'guess' | 'stand' | 'final' | 'bye';
type Line = { who: 'helper' | 'enemy'; ms: number; /** may talk over another line */ now?: boolean; text: Text };
export const LINES: Record<LineId, Line> = {
  hello: { who: 'enemy', ms: 2400, now: true, text: { ro: 'În sfârșit, public! Începe spectacolul!', en: 'An audience at last! Let the show begin!' } },
  stuck: { who: 'enemy', ms: 2100, text: { ro: 'Hopa! Cine a pus podeaua aici?', en: 'Oops! Who put a floor there?' } },
  armour: { who: 'helper', ms: 2300, text: { ro: 'În față are armură! Ocolește-l!', en: 'His front is all armour! Run around him!' } },
  hurt: { who: 'enemy', ms: 1900, text: { ro: 'Bzzz! Te-am gâdilat?', en: 'Bzzz! Did that tickle?' } },
  low: { who: 'helper', ms: 2100, text: { ro: 'Respiră. Privește-i coada!', en: 'Breathe. Watch his tail!' } },
  reflect: { who: 'enemy', ms: 2000, text: { ro: 'Ei! Fulgerul ăla era al meu!', en: 'Hey! That bolt was mine!' } },
  wall: { who: 'enemy', ms: 2100, text: { ro: 'Bara aia… era acolo și ieri?', en: 'That bumper… was it there yesterday?' } },
  epicReady: { who: 'helper', ms: 2300, text: { ro: 'Sabia e plină de lumină! Ridic-o sus!', en: 'Your sword is full of light! Raise it high!' } },
  epic: { who: 'enemy', ms: 1900, text: { ro: 'Uau! Mai fă o dată! Ba nu, nu!', en: 'Wow! Do it again! No, wait, don’t!' } },
  break1: { who: 'enemy', ms: 2400, now: true, text: { ro: 'Bateria mea preferată! Noroc că am două.', en: 'My favourite battery! Good thing I have two.' } },
  break2: { who: 'enemy', ms: 2400, now: true, text: { ro: 'Nicio baterie? Atunci merg pe entuziasm!', en: 'No batteries? Then I run on enthusiasm!' } },
  retry: { who: 'helper', ms: 2000, now: true, text: { ro: 'Încă o dată! Acum îi știi trucurile.', en: 'Once more! Now you know his tricks.' } },
  guess: { who: 'helper', ms: 2100, text: { ro: 'Ți-a ghicit drumul! Schimbă direcția!', en: 'He guessed your way! Turn around!' } },
  stand: { who: 'enemy', ms: 2000, now: true, text: { ro: 'Destul! Toată furtuna, deodată!', en: 'Enough! The whole storm at once!' } },
  final: { who: 'helper', ms: 2600, now: true, text: { ro: 'Acum! Ridică sabia și dă lovitura cea mare!', en: 'Now! Raise your sword and strike the big one!' } },
  bye: { who: 'enemy', ms: 3000, now: true, text: { ro: 'Bravo… Cel mai bun spectacol al meu!', en: 'Bravo… My best show ever!' } },
};
