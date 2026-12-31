/** The five levels, in the order of the story. */
import type { EnemyId, Level, Text } from '../types.ts';
import dummy from './dummy.ts';
import crab from './crab.ts';
import beetle from './beetle.ts';
import scorpion from './scorpion.ts';
import dragon from './dragon.ts';
import { both } from '../../act/ui/text.ts';
import { ALL as SUN } from '../../solar/ui/text.ts';

export const LEVELS: Level[] = [dummy, crab, beetle, scorpion, dragon];
export function levelById(id: EnemyId): Level {
  const l = LEVELS.find(x => x.id === id);
  if (!l) throw new Error(`no level ${id}`);
  return l;
}
/** Every level is an action game made of parts (src/joc/parts.ts). `clasic` brings back their first versions with the lines, the ones written in dummy.ts … dragon.ts. */
export const isAct = (_l: Level, clasic: boolean) => !clasic;
const sun = (k: 'title' | 'intro' | 'outro') => ({ ro: SUN[k][0], en: SUN[k][1] });
const say = (ro: string, en: string): Text => ({ ro, en });
/** Levels 1 to 3: their own story card says the rest (src/atelier, src/cascada, src/dans: ui/text.ts). */
const FIRST: Partial<Record<EnemyId, Partial<Level>>> = {
  dummy: { place: say('Atelierul lui Șurubel', 'Bolty’s workshop'), teaches: say('Tai cristalul pe linia albă și construiești un robot.', 'Cut the crystal along the white line and build a robot.'),
    intro: say('Taie piesele din cristal și construiți împreună un prieten. Cum tai, așa rămâne!', 'Cut the parts out of the crystal and build a friend together. The way you cut is the way he stays!') },
  crab: { place: say('Orașul Cascadelor', 'The City of Waterfalls'), teaches: say('Îngheți apa cu sabia și urci pe liniile pe care le desenezi.', 'Freeze the water with your sword and climb the lines you draw.'),
    intro: say('Crabul ține în loc roata cea mare. Desenează-ți drumul până în vârful cascadei!', 'The crab holds the great wheel still. Draw your way to the top of the waterfall!'),
    outro: say('Roata se învârte și orașul s-a luminat. Crabul ți-a dat un clește: scutul tău cel nou.', 'The wheel is turning and the city is bright again. The crab gave you a claw: your new shield.') },
  beetle: { title: say('Duelul de dans', 'The dance duel'), place: say('Podul spre dealul cu mori', 'The bridge to the windmill hill'), teaches: say('Repeți pașii Cărăbușului pe ritm, apoi conduci tu dansul.', 'Repeat the Beetle’s steps on the beat, then lead the dance yourself.'),
    intro: say('Cărăbușul nu lasă pe nimeni să treacă podul. Împinge-l înapoi dansând!', 'The Beetle lets nobody cross the bridge. Dance him back across it!') },
};
/** Levels 1 to 3 and the dragon of 31 December 2026 (src/manechin, src/tobogan, src/punte + src/carabus, src/zori). */
const NOW: Partial<Record<EnemyId, Partial<Level>>> = {
  dummy: { title: say('Manechinul scăpat', 'The runaway dummy'), place: say('Atelierul lui Șurubel', 'Bolty’s workshop'), teaches: say('Te ferești de brațele lui, apoi lovești brațul care s-a blocat.', 'Dodge his arms, then strike the one that got stuck.'),
    intro: say('Manechinul de antrenament a luat-o razna. Ferește-te și oprește-l!', 'The training dummy has run wild. Dodge him and stop him!'),
    reward: { id: 'spark', name: say('Scutul de lumină', 'The shield of light'), does: say('Îți încrucișezi brațele și scânteia sabiei se aprinde în fața ta.', 'Cross your arms and the spark of your sword lights up in front of you.') } },
  crab: { title: say('Crabul de smarald', 'The Emerald Crab'), place: say('Orașul Cascadelor', 'The City of Waterfalls'), teaches: say('Te ferești pe toboganul de apă și întorci perlele cu scutul.', 'Dodge down the water slide and send the pearls back with your shield.'),
    intro: say('Crabul fuge pe toboganul de apă și aruncă perle. Întoarce-i-le cu scutul!', 'The crab flees down the water slide and throws pearls. Send them back with your shield!'),
    outro: say('Crabul râde și îți dă un clește lustruit, pentru scutul tău.', 'The crab laughs and gives you a polished claw for your shield.') },
  beetle: { title: say('Cărăbușul încăpățânat', 'The stubborn beetle'), place: say('Podul vechi și poarta orașului', 'The old bridge and the city gate'), teaches: say('Saltul epic peste goluri, apoi îl lași să se lovească singur.', 'The epic leap over wide gaps; then let him run into things by himself.'),
    intro: say('Cărăbușul nu lasă pe nimeni să intre în oraș. Lasă-l să se izbească de poartă!', 'The Beetle lets nobody into the city. Let him crash into the gate!'),
    outro: say('Cărăbușul a deschis poarta cu capul. Ți-a dat coarnele lui și sunteți prieteni.', 'The Beetle opened the gate with his head. He gave you his horns, and now you are friends.') },
  dragon: { title: say('Dragonul Soarelui', 'The dragon of the sun'), teaches: say('Te ferești și lovești din aceeași mișcare.', 'Dodge and strike in one move.'),
    intro: say('Dragonul a închis soarele într-o colivie. Aleargă pe podul din nori și oprește-l!', 'The dragon has locked the sun in a cage. Run along the bridge in the clouds and stop him!'),
    outro: say('Soarele e din nou pe cer, iar Dragonul are un prieten.', 'The sun is back in the sky, and the dragon has a friend.') },
};
/** What the map and the cards say about an action level instead of the words of its first version. */
const acted = (l: Level, old: boolean): Partial<Level> => (old ? undefined : NOW[l.id]) ?? FIRST[l.id] ?? (l.id === 'dragon' ? { title: sun('title'), intro: sun('intro'), outro: sun('outro') } : { title: both('title'), intro: both('intro'), outro: both('outro') });
/** The levels as the map shows them. */
export const levelsFor = (clasic: boolean, old = false): Level[] => LEVELS.map((l) => (isAct(l, clasic) ? { ...l, ...acted(l, old) } : l));
