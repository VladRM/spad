/**
 * Level 2: the vain emerald crab. New: no ghost sword any more, so the child reads the line and picks the guard alone.
 * Always ONE claw, then a cut: two blocks in a row are the surprise of level 3.
 *
 * Every cut starts where the guard before it left the sword (right hand; the core mirrors it for the left):
 * upright guard -> 'left' / 'down-left'; flat guard, tip away from the hand -> 'down' / 'right';
 * slanted guard -> 'right' / 'down-right'. 'right' otherwise only follows a cut that left the sword on that side. No upward cuts here.
 * The rests are the lines of speech and the titles of the phases.
 * Speech never says left or right: it would be wrong for the other hand.
 */
import type { Beat, CutDir, Level, Text } from '../types.ts';

const t = (ro: string, en: string): Text => ({ ro, en });
const say = (who: 'helper' | 'enemy', ms: number, ro: string, en: string): Beat => ({ kind: 'say', who, ms, text: t(ro, en) });
const claw = (line: number, windup: number): Beat => ({ kind: 'block', attack: 'claw', line, windup });
const cut = (window: number, ...dirs: CutDir[]): Beat => ({ kind: 'cut', dirs, window });
/** Lines of the claw: a side swipe wants an upright sword, a clap from above a flat one, a slanted one the other slant. */
const SIDE = 0, ABOVE = 90, SLANT = 45;

const level: Level = {
  id: 'crab', n: 2, arena: 'falls',
  title: t('Crabul de smarald', 'The Emerald Crab'),
  place: t('Cascadele', 'The Waterfalls'),
  teaches: t('Te uiți de unde vine cleștele și întorci sabia ca să-l oprești.', 'Look where the claw is coming from, and turn your sword to stop it.'),
  intro: t(
    'Urmele de lumină trec pe la cascade. Acolo, un crab uriaș își lustruiește cleștii.',
    'The trail of light runs past the waterfalls. There, a giant crab is polishing his claws.'),
  outro: t(
    'Crabul râde și îți dă o bucată de clește: e noul tău scut! „Dragonul părea tare singur când a trecut pe aici”, îți șoptește.',
    'The crab laughs and gives you a piece of his claw: your new shield! “The Dragon looked so lonely when he passed by,” he whispers.'),
  hearts: 4, blockTol: 28, cutTol: 40, ghost: 'afterMiss',
  phases: [
    { id: 'claw', title: t('Cleștele lustruit', 'The Shiny Claw'), beats: [
      say('enemy', 2900, 'Ia uite ce clești frumoși am! I-am lustruit azi!', 'Look at my lovely claws! I polished them today!'),
      say('helper', 2700, 'Oprește cleștele, apoi taie placa aurie!', 'Stop the claw, then cut the golden plate!'),
      claw(SIDE, 2600), cut(3600, 'down-left'),
      claw(SIDE, 2300), cut(3300, 'left'),
    ] },
    { id: 'above', title: t('Vine de sus!', 'From Above!'), beats: [
      say('helper', 2700, 'Vine de sus? Ține sabia culcată!', 'Coming from above? Hold your sword flat!'),
      claw(ABOVE, 2500), cut(3300, 'down'),
      say('enemy', 2400, 'Hei! Asta era placa mea preferată!', 'Hey! That was my favourite plate!'),
      claw(ABOVE, 2200), cut(3200, 'right'),
    ] },
    { id: 'where', title: t('De unde vine?', 'Where from?'), beats: [
      say('helper', 2600, 'De unde vine acum? Uită-te la linie!', 'Where is it coming from now? Watch the line!'),
      claw(SIDE, 2200), cut(3000, 'left', 'right'),
      say('enemy', 2200, 'Uiuiui! Mă învârt ca un titirez!', 'Whoa! I’m spinning like a top!'),
      claw(ABOVE, 2100), cut(3000, 'down'),
    ] },
    // The slanted claw, then all three in turn: three different guards, three different cuts.
    { id: 'dance', title: t('Dansul cleștilor', 'The Claw Dance'), beats: [
      say('helper', 3100, 'Linia e aplecată? Apleacă sabia în partea cealaltă!', 'Is the line leaning? Lean your sword the other way!'),
      claw(SLANT, 2500), cut(3000, 'right'),
      say('enemy', 1900, 'Și acum, marele meu dans!', 'And now, my grand dance!'),
      claw(SIDE, 2000), cut(3000, 'down-left'),
      claw(SLANT, 2000), cut(3000, 'down-right'),
      claw(ABOVE, 1900), cut(3000, 'down'),
    ] },
  ],
  reward: {
    id: 'crabShield',
    name: t('Scutul de smarald', 'The Emerald Shield'),
    does: t('Un scut verde pe brațul tău, făcut din cleștele crabului.', 'A green shield on your arm, made from the crab’s claw.'),
  },
};
export default level;
