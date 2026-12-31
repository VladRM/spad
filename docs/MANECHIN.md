# Nivelul 1: Manechinul scăpat de sub control

Pagina: `manechin.html` · cod: `src/manechin` · stare: jucabil cap-coadă și legat în jocul principal. Vlad l-a jucat pe 2026-12-31: „prea greu pentru începutul jocului”; ușurat considerabil în aceeași zi, **varianta nouă nejucată încă de Vlad**. Varianta grea: `arhiva/manechin-greu-2026-12-31`.

**Regula:** ferește-te; brațul care te ratează se înțepenește lângă tine; o lovitură rupe din el o bucată. Un singur lucru odată. Brațele lui sunt obstacolele și le scoți unul câte unul.

| Ce vine | Cum se vede | Ce faci | Taste |
|---|---|---|---|
| braț pe podea | mănușa roșie se aprinde și se trage în lateral, jos; bandă lată cu săgeți pe podea, din partea din care vine | sari | W |
| braț la cap | la fel, la înălțimea capului; bandă aurie în aer, cu marginea de jos la cap | te ghemuiești | S |
| piston din tavan | cerc roșu care se umple sub tine, săgeți albastre spre ieșire în ambele părți, capul presei sus | un pas, în orice parte | A / D |
| braț blocat | tremură lângă tine, cu abur la umăr și semn albastru | lovești, din orice direcție | J / clic |

Fără scut și fără atac special. Sabia nu întoarce nimic, lovește numai robotul.

## Părțile
1. **Încălzirea** (3 cereri): numai brațul de jos: sari, apoi lovești. Greșelile nu costă inimi, robotul doar te împinge.
2. **Pe jos, pe sus** (3 cereri): sus, jos, sus, fiecare separat, cu lovitura lui.
3. **Caruselul** (6 cereri, apoi 6 lovituri): își înfige în umeri o mătură, o umbrelă și o tigaie. Două pistoane, fiecare singur; presa îl zguduie și îi cade o bucată de braț. Apoi sus, jos și singura legătură de două: piston, pauză mare, sus. Se învârte doar între cereri. Rămas fără brațe, încasează lovituri până i se oprește motorul (se oprește și singur), apoi se trezește prietenos.

## Ce îl face ușor
- **Timpul așteaptă** (`WAIT`): la primele trei apariții ale fiecărei mișcări, și de fiecare dată după o greșeală, timpul aproape stă cu 0,5 s înainte de atingere până faci mișcarea. Cine se mișcă la vreme nu observă nimic.
- **Cine răspunde devreme nu așteaptă** (`answer` în `sim.ts`): brațul vine imediat și mișcarea contează, oricât de devreme a fost, dacă semnul era deja acolo. Între două atingeri rămân cel puțin 1,7 s (corp) / 1,3 s (taste).
- **Avertismente**: corp 3,2 s la prima întâlnire, minimum 2,4 s apoi; taste 2,6 s și 1,8 s. După o greșeală, aceeași cerere vine mai lent (2,9 s la corp, 2,3 s la taste, plus 0,3 s la fiecare greșeală în plus), cu semn.
- **Semnul mișcării** apare la fiecare cerere din părțile 1 și 2, apoi pentru mișcările noi sau greșite.
- **Fereastra de lovit**: corp 5,5 s la început, apoi 4,2 s; taste 5 s și 3,6 s. După două ferestre ratate la rând, bucata cade singură.
- 5 inimi, pline din nou la fiecare parte. La pierdere continui exact de la cererea la care ai căzut, cu toate inimile și mai lent; ce ai rupt rămâne rupt.

Premiul de pe card: scutul de lumină (doar text și desen).

## Camera la sărit și ghemuit
Totul e în `tuning.ts`, `MOVES`. Săritura: camera urcă cu 30% din înălțimea eroului, 200 ms la 84% viteză la vârf, o zguduitură mică la aterizare. Ghemuitul: camera coboară 0,42, aer și scântei pe deasupra capului, apoi un impuls scurt înainte. Încetinirea pornește numai după ce ferirea a fost judecată, deci nu schimbă judecata și nici nu apropie două cereri.

## Fișiere
- `tuning.ts`: toate numerele, traseul (`COURSE`) și replicile; `sim.ts`: regulile; `bot.ts`: jucătorii GOOD, KID, SLOW, WEAK.
- `art/`: robotul, pistonul, sala, adaptorul pentru eroul din `src/garzi`; `view/`: scena, camera, lumina, sunetul; `ui/`: textele de pe ecran și cardurile.
- Modele: `blender/manechin_robot.py`, `blender/manechin_hall.py` → `public/models/joc/manechin/`.
- `node scripts/manechin/play.mjs` joacă pagina; `node --experimental-strip-types scripts/manechin/measure.mjs` măsoară fără imagine.
- Pagina: `?mode=demo|mouse|camera`, `&auto=1`, `&part=0..2`, `&only=1`, `&body=1`, `&skill=good|kid|slow`, `&hand=left`, `&lang=en`.

## Măsurat (40 de jocuri simulate de fiecare)
| | din prima | inimi pierdute (medie) | durată (mediană) |
|---|---|---|---|
| corp, bun | 100% | 0,1 | 79 s |
| corp, copil | 100% | 0,2 | 98 s |
| corp, lent | 100% | 1,0 | 115 s |
| corp, cel mai slab | 100% | 1,9 | 151 s |
| taste, bun | 100% | 0,1 | 64 s |
| taste, copil | 100% | 0,5 | 81 s |
| taste, lent | 100% | 1,1 | 99 s |
| taste, cel mai slab | 100% | 2,3 | 126 s |

Cea mai mică distanță între două cereri, măsurată: 2,87 s la corp, 2,20 s la taste.

Înainte de ușurare, la corp: copil 75%, 4,8 inimi, 133 s; lent 20%, 10,6 inimi, 189 s; cel mai slab 0%, 23,8 inimi, 275 s.

## Neîncercat
Camera reală, un om la taste, sunetul ascultat cu urechea.
