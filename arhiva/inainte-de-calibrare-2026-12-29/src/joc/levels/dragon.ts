/**
 * Level 5, the finale. New: the HOLD, a ribbon of fire that presses on the sword and slowly turns.
 * Where the sword is after each beat (right hand): a guard leaning to the free side (line 45) falls into 'down-right', one leaning
 * to the sword side (line 135) or upright (line 0) into 'down-left', a flat one (line 90, tip to the free side) opens into 'right'.
 * No upward cuts, never more than two swings in a row before the last chain. The feint and the double blow are old friends, not lessons. Texts name no side: the core mirrors for the left hand.
 */
import type { AttackId, Beat, CutDir, Level } from '../types.ts';

const block = (attack: AttackId, line: number, windup: number): Beat => ({ kind: 'block', attack, line, windup });
const hold = (line: number, windup: number, ms: number, sweep: number): Beat => ({ kind: 'hold', attack: 'fire', line, windup, hold: ms, sweep });
const cut = (window: number, ...dirs: CutDir[]): Beat => ({ kind: 'cut', dirs, window });
const rest = (ms: number): Beat => ({ kind: 'rest', ms });
const say = (who: 'helper' | 'enemy', ms: number, ro: string, en: string): Beat => ({ kind: 'say', who, text: { ro, en }, ms });

const dragon: Level = {
  id: 'dragon', n: 5, arena: 'bridge',
  title: { ro: 'Dragonul Soarelui', en: 'The Sun Dragon' },
  place: { ro: 'Podul de bronz, la apus', en: 'The bronze bridge at sunset' },
  teaches: { ro: 'Focul apasă mult timp. Ține sabia în calea lui și rotește-o odată cu el.', en: 'The fire keeps pushing. Hold your sword across it, and turn it as the fire turns.' },
  intro: {
    ro: 'Dragonul Soarelui a luat lumina ca să vină cineva până la el. Acum ești aici: arată-i că nu l-am uitat!',
    en: 'The Sun Dragon took the light so that someone would come to see him. Now you are here: show him he is not forgotten!',
  },
  outro: {
    ro: 'Dragonul face o plecăciune și dă lumina înapoi. De azi, orașul din nori are un prieten uriaș.',
    en: 'The Dragon bows and gives the light back. From today, the cloud city has a giant friend.',
  },
  hearts: 3, blockTol: 25, cutTol: 37, ghost: 'afterMiss',
  phases: [
    { // The hold: first still, then leaning one way, then the other; the cut goes on where the fire left the sword.
      id: 'ribbon', title: { ro: 'Panglica de foc', en: 'The ribbon of fire' },
      beats: [
        say('enemy', 2900, 'Ai urcat până aici? Hm! Ce cavaler mititel!', 'You climbed all this way? Hm! What a tiny knight!'),
        say('helper', 3100, 'Focul lui nu se oprește repede. Ține sabia acolo!', 'His fire keeps pushing. Hold your sword right there!'),
        hold(0, 2200, 1700, 0),
        say('helper', 2700, 'Acum focul se rotește. Rotește și sabia!', 'Now the fire turns. Turn your sword with it!'),
        hold(0, 1900, 2500, 45),
        cut(3000, 'down-right'),
        rest(700),
        hold(0, 1800, 2500, -45),
        cut(2800, 'down-left', 'right'),
      ],
    },
    { // Old friend, new rhythm: two wings one after the other, then both ideas together.
      id: 'wings', title: { ro: 'Două aripi', en: 'Two wings' },
      beats: [
        say('helper', 2400, 'Două aripi, două lovituri: pac, pac!', 'Two wings, two knocks: clack, clack!'),
        block('wing', 45, 1900), block('wing', 135, 1600),
        cut(2700, 'down-left'),
        rest(600),
        block('wing', 135, 1700), block('wing', 45, 1500),
        cut(2700, 'down-right'),
        say('enemy', 2600, 'Nu-i rău pentru cineva cât gheara mea!', 'Not bad for someone the size of my claw!'),
        block('wing', 0, 1700), hold(90, 1700, 2000, 0),
        cut(2600, 'right', 'left'),
      ],
    },
    { // One feint (ending flat: a sword held up must not pass it), then the longest chain of guards.
      id: 'trick', title: { ro: 'Focul poznaș', en: 'The tricky fire' },
      beats: [
        say('enemy', 2800, 'Știu și eu o păcăleală. Ups, n-am zis nimic!', 'I know a trick, too. Oops, I said nothing!'),
        { kind: 'block', attack: 'fire', line: 0, windup: 2400, turn: { line: 90, at: 0.5 } },
        cut(2600, 'right'),
        rest(700),
        block('fire', 0, 1600), block('wing', 45, 1500), block('wing', 135, 1500),
        say('enemy', 2500, 'Eu, obosit? Așa respiră dragonii!', 'Me, tired? This is how dragons breathe!'),
        hold(135, 1700, 3400, 90),
        cut(2600, 'down-right'),
      ],
    },
    { // Calm before the end: the long hold lifts the flat sword upright like a rising sun, then the great cut.
      id: 'sunrise', title: { ro: 'Răsăritul', en: 'The sunrise' },
      beats: [
        say('enemy', 2500, 'Credeam că m-ați uitat cu toții…', 'I thought you had all forgotten me…'),
        say('helper', 2900, 'Nu te-am uitat! Hai să ridicăm soarele împreună!', 'We never did! Let’s raise the sun together!'),
        block('wing', 0, 1700),
        rest(500),
        hold(90, 2100, 4800, -90),
        say('helper', 2700, 'Ultimele cinci plăci! Taie-le pe rând!', 'The last five plates! Cut them one by one!'),
        cut(2800, 'down-left', 'right', 'left', 'down-right', 'down'),
      ],
    },
  ],
  reward: {
    id: 'dragonWing',
    name: { ro: 'Aripa de dragon', en: 'The dragon wing' },
    does: { ro: 'Îți strălucește pe umeri ca un răsărit.', en: 'It glows on your shoulders like a sunrise.' },
  },
};
export default dragon;
