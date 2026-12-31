/**
 * Level 3. New: a second ram right after the first, so the sword stays up. The chains of cuts grow slowly to three.
 *
 * Where the sword is decides what comes next (right-handed; the core mirrors it all for the left hand, so no
 * line of speech may say "left" or "right"):
 *   line  45 -> guard 135, tip up-left    -> a cut down-right starts right there
 *   line 135 -> guard  45, tip up-right   -> a cut down-left starts right there
 *   line  90 -> guard   0, tip to the left -> a cut to the right starts right there (a chop down needs only a small lift)
 * and in a chain each cut starts where the last one ended.
 */
import type { Beat, CutDir, Level } from '../types.ts';

const horn = (line: number, windup: number): Beat => ({ kind: 'block', attack: 'horn', line, windup });
/** Rams that end with the tip up-right / up-left. The second follows the first knock at once (TIMES.pair), so its windup is all the time there is. */
const pairUpRight = (first: number, second = first): Beat[] => [horn(45, first), horn(135, second)];
const pairUpLeft = (first: number, second = first): Beat[] => [horn(135, first), horn(45, second)];
const cut = (window: number, ...dirs: CutDir[]): Beat => ({ kind: 'cut', dirs, window });
const say = (who: 'helper' | 'enemy', ms: number, ro: string, en: string): Beat => ({ kind: 'say', who, ms, text: { ro, en } });
const rest = (ms: number): Beat => ({ kind: 'rest', ms });

const beetle: Level = {
  id: 'beetle', n: 3, arena: 'hill',
  title: { ro: 'Cărăbușul încăpățânat', en: 'The Stubborn Beetle' },
  place: { ro: 'Dealul de piatră, la apus', en: 'The rocky hill at sunset' },
  teaches: { ro: 'Oprești două lovituri la rând. După prima, nu lăsa sabia jos!', en: 'Stop two knocks in a row. After the first one, keep your sword up!' },
  intro: {
    ro: 'Drumul spre Dragonul Soarelui trece peste deal. Acolo stă un cărăbuș care întâi împinge și abia apoi gândește.',
    en: 'The road to the Sun Dragon goes over the hill. A beetle lives there who pushes first and thinks later.',
  },
  outro: {
    ro: 'Cărăbușul se așază și, în sfârșit, se gândește. „Dragonul nu e rău”, spune el. „Crede că l-am uitat.”',
    en: 'The beetle sits down and, at last, has a think. “The Dragon isn’t bad,” he says. “He thinks we forgot him.”',
  },
  hearts: 4, blockTol: 27, cutTol: 39, ghost: 'afterMiss',
  phases: [
    { // The new thing: a second ram right after the first, on the mirrored diagonal. First slowly, then in rhythm.
      id: 'horns', title: { ro: 'Poc-poc!', en: 'Knock-knock!' },
      beats: [
        say('enemy', 2600, 'Eu întâi împing. Pe urmă mă gândesc!', 'I push first. I think later!'),
        ...pairUpRight(2300, 2300), cut(3000, 'down-left'),
        say('helper', 3000, 'Are două coarne: după poc vine încă un poc!', 'Two horns: after one knock comes another!'),
        ...pairUpLeft(2000, 2100), cut(3000, 'down-right'),
      ],
    },
    { // Twist: two cuts in one flow.
      id: 'zigzag', title: { ro: 'Zig și zag', en: 'Zig and zag' },
      beats: [
        say('helper', 2700, 'Două plăci: taie zig, apoi zag. Fără grabă!', 'Two plates: cut zig, then zag. No rush!'),
        ...pairUpRight(1900, 1900), cut(3000, 'down-left', 'right'),
        rest(1000),
        // Not the same pair again: the second ram comes from above.
        horn(135, 1800), horn(90, 1900), cut(3000, 'right', 'down-left'),
      ],
    },
    { // Twist: three cuts that draw a shape. Its upward side is the easy one, on the side of the sword hand.
      id: 'triangle', title: { ro: 'Triunghiul', en: 'The triangle' },
      beats: [
        say('enemy', 2600, 'M-am gândit! Împing și mai tare!', 'I had a think! I’ll push even harder!'),
        ...pairUpLeft(1800, 1800),
        cut(2900, 'down-right', 'left', 'up-right'),
        say('enemy', 2500, 'Un triunghi? Mie îmi plac triunghiurile!', 'A triangle? I like triangles!'),
      ],
    },
    { // Climax: one ram from above to show it, then the pair with that ram right after it.
      id: 'both', title: { ro: 'Cu amândouă coarnele', en: 'With both horns' },
      beats: [
        horn(90, 1700), cut(2800, 'down'),
        say('helper', 3400, 'Poc, poc și POC de sus! La sfârșit, ține sabia culcată.', 'Knock, knock, KNOCK from above! End with the sword flat.'),
        ...pairUpRight(1800, 1800), horn(90, 1800),
        cut(2800, 'right', 'left', 'down-right'),
      ],
    },
  ],
  reward: {
    id: 'beetleHorns',
    name: { ro: 'Coarnele de cărăbuș', en: 'The Beetle Horns' },
    does: { ro: 'Stau pe coif și îți dau curaj să mai încerci o dată.', en: 'They sit on your helmet and give you the courage to try once more.' },
  },
};
export default beetle;
