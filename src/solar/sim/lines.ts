/** What is said during the fight, each line once at most. Short, warm, never in the way. No "left" or "right": nobody has time to think about it. */
import type { Text } from '../types.ts';
export type LineId = 'hello' | 'stuck' | 'armour' | 'hurt' | 'low' | 'reflect' | 'wall' | 'parry' | 'fire' | 'rain' | 'epicReady' | 'epic' | 'break1' | 'break2' | 'retry' | 'guess' | 'stand' | 'final' | 'bye';
type Line = { who: 'helper' | 'enemy'; ms: number; /** may talk over another line */ now?: boolean; text: Text };
export const LINES: Record<LineId, Line> = {
  hello: { who: 'enemy', ms: 2400, now: true, text: { ro: 'Bună seara! Sper că ai cremă de soare!', en: 'Good evening! I hope you brought sunscreen!' } },
  stuck: { who: 'enemy', ms: 2100, text: { ro: 'Mi-a rămas gheara în podea. Iar.', en: 'My claw is stuck in the floor. Again.' } },
  armour: { who: 'helper', ms: 2300, text: { ro: 'În față are armură! Ocolește-l!', en: 'His front is all armour! Run around him!' } },
  hurt: { who: 'enemy', ms: 1900, text: { ro: 'Hopa! Te-am pârlit un pic?', en: 'Oops! Did I toast you a little?' } },
  low: { who: 'helper', ms: 2100, text: { ro: 'Respiră. Privește semnele de pe podea!', en: 'Breathe. Watch the signs on the floor!' } },
  reflect: { who: 'enemy', ms: 2000, text: { ro: 'Ei! Soarele ăla era al meu!', en: 'Hey! That sun was mine!' } },
  wall: { who: 'enemy', ms: 2100, text: { ro: 'Cine a mutat marginea mai aproape?', en: 'Who moved the edge closer?' } },
  parry: { who: 'enemy', ms: 1900, text: { ro: 'Au! Abia îmi făcusem unghiile!', en: 'Ow! I had just done my nails!' } },
  fire: { who: 'helper', ms: 2300, text: { ro: 'Ai prins focul! Lovește cât arde sabia!', en: 'You caught the fire! Strike while it burns!' } },
  rain: { who: 'enemy', ms: 2000, text: { ro: 'Prognoza meteo: plouă cu sori!', en: 'Weather forecast: it is raining suns!' } },
  epicReady: { who: 'helper', ms: 2300, text: { ro: 'Sabia e plină de lumină! Ridic-o sus!', en: 'Your sword is full of light! Raise it high!' } },
  epic: { who: 'enemy', ms: 1900, text: { ro: 'Ce lumină! Unde-mi sunt ochelarii de soare?', en: 'So bright! Where are my sunglasses?' } },
  break1: { who: 'enemy', ms: 2400, now: true, text: { ro: 'Aripa mea de duminică! Noroc că am două.', en: 'My Sunday wing! Good thing I have two.' } },
  break2: { who: 'enemy', ms: 2400, now: true, text: { ro: 'Și cealaltă? Bine, trec pe soarele din piept!', en: 'The other one, too? Then I run on my own sun!' } },
  retry: { who: 'helper', ms: 2000, now: true, text: { ro: 'Încă o dată! Acum îi știi trucurile.', en: 'Once more! Now you know his tricks.' } },
  guess: { who: 'helper', ms: 2100, text: { ro: 'Ți-a ghicit drumul! Schimbă direcția!', en: 'He guessed your way! Turn around!' } },
  stand: { who: 'enemy', ms: 2000, now: true, text: { ro: 'Gata cu gluma! Vine marele foc!', en: 'No more jokes! Here comes the great fire!' } },
  final: { who: 'helper', ms: 2600, now: true, text: { ro: 'Acum! Ridică sabia și dă lovitura cea mare!', en: 'Now! Raise your sword and strike the big one!' } },
  bye: { who: 'enemy', ms: 3000, now: true, text: { ro: 'Bravo… Cel mai frumos apus al meu!', en: 'Bravo… My most beautiful sunset ever!' } },
};
