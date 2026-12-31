/**
 * Level 1: from zero to block-and-cut, one idea at a time. Lines speak of shapes ("like a bridge"), never of left and
 * right: the core mirrors the moves for a left-handed child, not the words.
 * A failed guard comes again (core, twice at most) and then the level goes on, so no line may praise a block: it may have failed.
 * Notes on the moves are for the right hand.
 */
import type { Beat, CutDir, Level } from '../types.ts';

const helper = (ro: string, en: string, ms: number): Beat => ({ kind: 'say', who: 'helper', text: { ro, en }, ms });
const dummy = (ro: string, en: string, ms: number): Beat => ({ kind: 'say', who: 'enemy', text: { ro, en }, ms });
/** Named by how the SWORD is held (the line comes at a right angle to it). */
const guard = (deg: 0 | 45 | 90 | 135, windup: number): Beat => ({ kind: 'block', attack: 'beam', line: (deg + 90) % 180, windup });
const cut = (window: number, ...dirs: CutDir[]): Beat => ({ kind: 'cut', dirs, window });

const level: Level = {
  id: 'dummy', n: 1, arena: 'workshop',
  title: { ro: 'Prima scânteie', en: 'The First Spark' },
  place: { ro: 'Atelierul lui Șurubel', en: 'Bolty’s workshop' },
  teaches: { ro: 'Ții sabia de-a curmezișul luminii, ca o barieră. Apoi tai pe linia albă.', en: 'Hold your sword across the light, like a gate. Then cut along the white line.' },
  intro: {
    ro: 'Dragonul Soarelui a luat lumina orașului din nori. Ia sabia făcută de Șurubel și hai să aflăm de ce!',
    en: 'The Sun Dragon took the light of the cloud city. Take the sword Bolty made, and let’s find out why!',
  },
  outro: {
    ro: 'Sabia ta a prins prima scânteie! Urmele de lumină duc spre cascade.',
    en: 'Your sword has caught its first spark! A trail of light leads to the waterfalls.',
  },
  hearts: 5, blockTol: 30, cutTol: 42, ghost: 'always',
  phases: [
    { id: 'hold', title: { ro: 'Oprește lumina', en: 'Stop the light' }, beats: [
      helper('Ține sabia în sus, ca o lumânare!', 'Hold your sword up straight, like a candle!', 2800),
      guard(90, 3200),
      helper('Acum ține-o culcată, ca un pod.', 'Now hold it flat, like a bridge.', 2200),
      guard(0, 3200),
    ] },
    { id: 'lean', title: { ro: 'Sabia aplecată', en: 'The leaning sword' }, beats: [
      helper('Acum apleac-o, ca un copac în vânt.', 'Now lean it, like a tree in the wind.', 2400),
      // Tip over the other shoulder first: the hand stays on its own side. Then only the wrist turns.
      guard(135, 3000), guard(45, 2800),
      dummy('Și eu mă legăn: stau pe un arc!', 'I sway too: I stand on a spring!', 1900),
    ] },
    { id: 'cut', title: { ro: 'Taie pe linia albă', en: 'Cut the white line' }, beats: [
      helper('Sabia sus… și taie pe linia albă!', 'Sword up high… and cut the white line!', 2500),
      cut(4000, 'down'),
      dummy('Hi-hi, mă gâdili!', 'Hee-hee, that tickles!', 1500),
      // There and back like a wiper; it ends on the sword side, one lift away from the easy diagonal.
      cut(3600, 'left', 'right'),
      cut(3600, 'down-left', 'right'),
    ] },
    { id: 'both', title: { ro: 'Oprești, apoi tai', en: 'Stop it, then cut' }, beats: [
      helper('Și acum împreună: oprești, apoi tai.', 'And now both together: stop it, then cut.', 2500),
      // Every guard leaves the sword where its cut begins. Never more than two plates in one go; the last is the big easy one.
      guard(0, 2600), cut(3400, 'right', 'left'),
      guard(45, 2600), cut(3400, 'down-left'),
      guard(90, 2600), cut(3400, 'down'),
    ] },
  ],
  reward: {
    id: 'spark', name: { ro: 'Scânteia sabiei', en: 'The sword’s spark' },
    does: { ro: 'Miezul sabiei tale se aprinde.', en: 'The core of your sword lights up.' },
  },
};
export default level;
