# Nivelul 5, versiunea a treia: lupta cu Dragonul Soarelui

Vlad, 2026-12-30, despre duel (`docs/DUEL.md`): perspectiva e din lateral, nu din spatele jucătorului; semnele de mișcare nu sunt cele din nivelul 4; „mult prea slow-paced”; atacurile dragonului nu sunt destul de spectaculoase; interacțiunea cu dragonul nu e la fel de interesantă ca în nivelul 4, „ar trebui ceva mai drăguț de atât”; efecte vizuale pe dragon când e lovit.

Deci: **lupta din nivelul 4 (`docs/LUPTA.md`, `src/act`), cu alt adversar, mai rapidă și mai spectaculoasă.** Te miști liber în jurul dragonului, lovești când vrei, serii de trei, flancuri, atac epic, camera drept din spatele eroului, exact aceleași semne și cuvinte. Cod: `src/solar`, pagina `solar.html`. Contracte: `types.ts`, dimensiuni: `frame.ts`.

## Ce e în plus față de nivelul 4
- **Focul furat**: ții scutul în jetul cel mare, focul se desparte în două și sare pe sabie. Câteva secunde fiecare lovitură e de foc: de două ori mai tare, cu explozii pe dragon.
- **Parada**: când stai lipit de el, vine o gheară scurtă; dacă dai cu sabia la timp, o arunci înapoi și e amețit o clipă.
- **Zboară**: picaj în flăcări de-a lungul arenei, ploaie de sori.
- **Îl vezi stricându-se**: fiecare lovitură lasă o tăietură încinsă pe corp, plăci sar, colectorul spart arde, aripa ruptă atârnă și fumegă, soarele din piept rămâne descoperit.

## Atacuri
| Atac | Se vede | Răspuns | Câștig |
|---|---|---|---|
| `stab` gheara izbită | ridică gheara, cerc pe podea | pas | gheara rămâne înfiptă |
| `sweep` coada | coada se trage lateral, bandă în aer | jos | descoperit |
| `wave` unda de foc | se ridică pe două picioare, inele | săritură | descoperit |
| `bolt` trei sori mici | gura strânge lumină, linii spre piept | scut; perfect = se întorc | amețit |
| `charge` picajul | decolează, dungă lată | pas | se izbește de margine, amețit |
| `breath` focul cel mare | trage aer, gâtul se aprinde, dungă îngustă | scut (sau pas) | sabia arde; descoperit |
| `scythe` coasa de foc | capul jos într-o parte, evantai pe podea | săritură când ajunge | descoperit |
| `rain` ploaia de sori (faza 3) | zboară sus, cercuri pe rând | pas, pas, pas | aterizează obosit |
| `claw` gheara scurtă | doar lipit de el | sabia la timp, sau pleacă | amețit o clipă |

## Faze
1. Colectoarele aripilor întregi: atacuri câte unul, repede și variat. Se sparge un colector.
2. O aripă rănită: picaj, coasă, serii de două.
3. Soarele din piept descoperit: ploaia, serii de două și trei. La capăt „marele foc”, apoi lovitura finală.

## Ritm
Vlad: duelul e mult prea lent. Pauze scurte, descoperiri care ajung pentru o serie sau două de trei, mereu ceva de făcut. Mai iute ca nivelul 4 cu tastele; cu camera rămân marjele de acolo, pentru că un corp se mișcă mai greu. Un copil trebuie să câștige.

## Imaginea
Ținta: `references/02-solar-dragon.png`, `docs/GHID-VIZUAL.md`. O platformă rotundă, coroana colectorului cel mare, sus deasupra orașului, la apus; se vede bine de jur împrejur, fiindcă te învârți în cerc. Mărimi constante, fără voci, semne discrete.

## Starea, 2026-12-30
Gata și verificat cu jucătorul automat: 40 din 40 de lupte câștigate la fiecare nivel de îndemânare, durată tipică 101 s (bun, taste), 121 s (copil, taste), 139 s (copil, cameră); cam 11 atacuri pe minut față de 7 în nivelul 4. 60 de imagini pe secundă la 1280x720. Film: `docs/demo/solar/dragon.mp4` (`JOC=http://127.0.0.1:5240/solar.html node scripts/act/play.mjs --page __solar --seed 4 --video F.mp4`).
Neîncercat: jucat de om, camera reală, sunetul ascultat. Slab: sorii mici (`bolt`) se văd cel mai puțin; când focul îl prinde pe erou fără scut, îl acoperă în parte; capul sau brațul dragonului trece uneori prin fața eroului de aproape.
